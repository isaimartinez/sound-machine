"""Reads the character of one to three finished songs, to write a new one with the same taste.

It measures how a song behaves: speed, groove, gaps, energy, texture, how often harmony moves, how
much a drop changes. On purpose it never writes down a melody, a chord sequence or a sound, so a
profile cannot be used to copy the song. Everything here is estimated from audio.

  taste.py read song1.mp3 [song2 song3] --name NAME     writes out/taste/NAME/{profile.json,brief.md}
  taste.py compare new.wav --name NAME                  is the new song inside the references' range?

Run it with .engines/demucs/venv/bin/python after `. .engines/env.sh`. Method: docs/taste.md.
"""
import argparse, hashlib, json, subprocess, sys
from pathlib import Path

import numpy as np
import torch
from demucs.apply import apply_model
from demucs.pretrained import get_model
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, find_peaks, sosfiltfilt, stft

from detect_hits import find, level, place_kick

ROOT = Path(__file__).resolve().parent.parent
RATE, HOP = 44100, 441  # frames of 10 ms
MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
NOTES = "C C# D Eb E F F# G Ab A Bb B".split()
SCALES = {"major": [0, 2, 4, 5, 7, 9, 11], "minor": [0, 2, 3, 5, 7, 8, 10]}
BANDS = {"sub": (20, 60), "bass": (60, 200), "low_mid": (200, 800), "mid": (800, 3000), "high": (3000, 8000), "air": (8000, 18000)}


def db(power):
    return 10 * np.log10(np.asarray(power, dtype="float64") + 1e-12)


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(path), "-vn", "-ac", "2", "-ar", str(RATE), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").reshape(-1, 2).T.copy()


def separate(audio, model, device):
    mix = torch.from_numpy(audio)
    mean, std = mix.mean(), mix.std()
    out = apply_model(model, ((mix - mean) / std)[None], device=device, shifts=0, split=True, overlap=0.25)[0]
    return {name: out[i].cpu().numpy() * float(std) for i, name in enumerate(model.sources)}


def spectrum(x):
    """Power per frame and frequency."""
    hz, _, z = stft(x, RATE, nperseg=4096, noverlap=4096 - HOP, boundary="zeros")
    return hz, (np.abs(z) ** 2).T.astype("float32")


def flux(power, hz, low, high):
    log = np.log1p(1e6 * power[:, (hz >= low) & (hz < high)])
    rise = np.maximum(log[2:] - log[:-2], 0).mean(1)
    rise = np.concatenate([[0], rise, [0]])
    return np.maximum(rise - uniform_filter1d(rise, 100), 0)


def tempo(onsets):
    """Steady tempo: the pulse whose multiples explain the onsets best."""
    size = 2 ** int(np.ceil(np.log2(len(onsets) * 16)))
    wave = np.abs(np.fft.rfft(onsets - onsets.mean(), size))
    bpm = np.arange(65, 200, 0.02)
    at = lambda k: wave[np.round(bpm / 60 * k * size * HOP / RATE).astype(int)]
    # People tap most dance music between 100 and 180.
    score = (at(1) + at(2) + 0.7 * at(4)) * np.exp(-0.5 * (np.log2(bpm / 132) / 0.42) ** 2)
    best = int(np.argmax(score))
    away = np.abs(np.log2(bpm / bpm[best])) > 0.03
    return float(bpm[best]), float(score[best] / score[away].max())


def comb(env, first, step):
    at = np.arange(first, len(env) - 1, step)
    return float(np.interp(at, np.arange(len(env)), env).mean())


def chroma(x):
    """How present each of the 12 notes is, per frame. Only clear peaks count, so noise does not."""
    hz, _, z = stft(x, RATE, nperseg=16384, noverlap=16384 - 10 * HOP, boundary="zeros")
    size = np.abs(z)
    peak = np.zeros_like(size)
    around = uniform_filter1d(size, 25, axis=0)
    peak[1:-1] = np.where((size[1:-1] > size[:-2]) & (size[1:-1] >= size[2:]) & (size[1:-1] > 2 * around[1:-1]), size[1:-1], 0)
    use = (hz > 50) & (hz < 1500)
    pitch = np.round(69 + 12 * np.log2(hz[use] / 440)).astype(int) % 12
    out = np.stack([np.sqrt(peak[use])[pitch == p].sum(0) for p in range(12)], 1)
    return np.repeat(out / (out.sum(1, keepdims=True) + 1e-9), 10, axis=0)


def by_bar(values, edges):
    return np.array([values[min(int(a), len(values) - 1): max(int(b), int(a) + 1)].mean(0) for a, b in zip(edges[:-1], edges[1:])])


def grid(kick, all_onsets, tones, loud, hits):
    """Tempo, first bar line and bar edges, in frames of 10 ms. Assumes 4/4 and a steady tempo."""
    bpm, clear = tempo(all_onsets + kick)
    beat = 60 / bpm * RATE / HOP
    # Sharpen the tempo and the phase on the exact kick times.
    shifts = np.arange(0, beat, 0.5)
    pulse = uniform_filter1d(3 * kick / kick.mean() + all_onsets / all_onsets.mean(), 3)
    first = shifts[int(np.argmax([comb(pulse, s, beat) for s in shifts]))]
    for tight in (0.12, 0.06):
        t = np.array(hits) * RATE / HOP
        if len(t) < 8:
            break
        n = np.round((t - first) / (beat / 4))
        near = np.abs((t - first) / (beat / 4) - n) < tight * 4
        if near.sum() >= 8 and np.ptp(n[near]) > 32:
            slope, start = np.polyfit(n[near], t[near], 1)
            if abs(slope * 4 / beat - 1) < 0.004:
                beat, first = slope * 4, start % (slope * 4)
    # The bar line is where chords and loudness change.
    best, line = -1, 0
    for k in range(4):
        edges = np.arange(first + k * beat, len(loud), 4 * beat)
        if len(edges) < 4:
            continue
        c, l = by_bar(tones, edges), by_bar(loud, edges)
        half = by_bar(tones, np.arange(first + k * beat, len(loud), beat))
        inside = np.abs(np.diff(half, axis=0)).sum(1)
        score = np.mean(inside[3::4]) / (np.mean(inside) + 1e-9) + 0.05 * np.abs(np.diff(db(l))).mean()
        if score > best:
            best, line = score, first + k * beat
    line -= 4 * beat * np.floor(line / (4 * beat) + 0.1)
    return 60 * RATE / HOP / beat, clear, line, 4 * beat


def key_of(tones, bass):
    """Best fitting scale; the bass, which leans on the home note, breaks ties between relatives."""
    mean, low = tones.mean(0), bass.mean(0)
    fits = [(np.corrcoef(mean, np.roll(p, r))[0, 1] + 0.5 * np.corrcoef(low, np.roll(p, r))[0, 1], NOTES[r], m, r) for m, p in (("major", MAJOR), ("minor", MINOR)) for r in range(12)]
    fits.sort(reverse=True)
    fit, note, mode, root = fits[0]
    outside = float(mean[[(root + s) % 12 for s in range(12) if s not in SCALES[mode]]].sum())
    return {"key": f"{note} {mode}", "sure": bool(fit - fits[1][0] >= 0.1), "margin": round(float(fit - fits[1][0]), 3), "runner_up": f"{fits[1][1]} {fits[1][2]}", "outside_scale": round(outside, 3)}


def sections(full, features):
    """Runs of bars that are at full force or not; a full run is also cut where its sound clearly turns."""
    n = len(full)
    x = (features - features.mean(0)) / (features.std(0) + 1e-6)
    cuts = {0, n} | {i for i in range(1, n) if full[i] != full[i - 1]}
    turn = np.array([np.linalg.norm(x[max(0, i - 4): i].mean(0) - x[i: i + 4].mean(0)) if i else 0 for i in range(n)])
    for i in np.argsort(-turn):
        if full[i] and turn[i] > 0.5 * x.shape[1] ** 0.5 * 1.6 and min(abs(i - c) for c in cuts) >= 4:
            cuts.add(int(i))
    cuts = sorted(cuts)
    return list(zip(cuts[:-1], cuts[1:]))


def steps(times, line, bar, wanted):
    """How often each sixteenth of the bar has a hit, 0 to 1, over the wanted bars."""
    out = np.zeros(16)
    for t in times:
        pos = (t * RATE / HOP - line) / bar
        s = int(np.round(pos * 16))
        if s // 16 in wanted:
            out[s % 16] += 1
    return np.minimum(out / max(len(wanted), 1), 1)


def rounded(value, digits=2):
    if isinstance(value, dict):
        return {k: rounded(v, digits) for k, v in value.items()}
    if isinstance(value, (list, tuple, np.ndarray)):
        return [rounded(v, digits) for v in value]
    return round(float(value), digits) if isinstance(value, (float, np.floating)) else int(value) if isinstance(value, np.integer) else value


def read(audio, stems, path=""):
    mono = {k: v.mean(0) for k, v in stems.items()} | {"mix": audio.mean(0)}
    drums, tonal = mono["drums"], mono["bass"] + mono["other"] + mono["vocals"]
    kicks = find(drums, RATE, 35, 110, 0.12, 0.3, place_kick)

    hz, mix = spectrum(mono["mix"])
    _, drum_power = spectrum(drums)
    _, tone_power = spectrum(tonal)
    frames = len(mix)
    loud = np.array([(audio[:, i * HOP: (i + 1) * HOP] ** 2).mean() if (i + 1) * HOP <= audio.shape[1] else 0 for i in range(frames)])
    tones = chroma(tonal)
    tones = tones[:frames] if len(tones) >= frames else np.pad(tones, ((0, frames - len(tones)), (0, 0)), "edge")
    bpm, clear, line, bar = grid(flux(drum_power, hz, 30, 150), flux(mix, hz, 30, 12000), tones, loud, kicks)

    edges = np.arange(line, frames, bar)
    if len(edges) > 1 and frames - edges[-1] < 0.9 * bar:
        edges = edges[:-1]
    edges = np.append(edges, min(edges[-1] + bar, frames))  # n bars have n + 1 edges
    if len(edges) < 5:
        sys.exit(f"{path}: too short, it needs at least four bars")
    edges[0], bars = max(edges[0], 0), len(edges) - 1
    env = {k: np.array([(v[i * HOP: (i + 1) * HOP] ** 2).mean() if (i + 1) * HOP <= len(v) else 0 for i in range(frames)]) for k, v in mono.items()}
    bands = np.stack([mix[:, (hz >= a) & (hz < b)].sum(1) for a, b in BANDS.values()], 1)
    side = ((audio[0] - audio[1]) / 2) ** 2
    side = np.array([side[i * HOP: (i + 1) * HOP].mean() if (i + 1) * HOP <= len(side) else 0 for i in range(frames)])

    bar_loud, bar_bands = db(by_bar(loud, edges)), db(by_bar(bands, edges))
    bar_stems = {k: db(by_bar(env[k], edges)) for k in stems}
    top = np.percentile(bar_loud, 90)
    look = np.column_stack([np.maximum(bar_loud, top - 30), np.maximum(bar_bands, bar_bands.max(0) - 30)] + [np.maximum(v, top - 30) for v in bar_stems.values()])
    heavy = np.maximum(bar_bands[:, 0], bar_bands[:, 1])
    full = (bar_loud > top - 4) & (heavy > np.percentile(heavy, 90) - 6) & (bar_stems["drums"] > np.percentile(bar_stems["drums"], 90) - 7)

    parts = []
    for a, b in sections(full, look):
        is_full = bool(full[a])
        climb = np.polyfit(range(b - a), bar_loud[a:b], 1)[0] * (b - a) if b - a > 1 else 0.0
        parts.append({"kind": "full" if is_full else "rising" if climb > 3 else "light", "from_bar": a, "to_bar": b})
    for p in parts:
        p["bars"] = p["to_bar"] - p["from_bar"]
        p["level_db"] = bar_loud[p["from_bar"]: p["to_bar"]].mean() - top
    drops = [p for p in parts if p["kind"] == "full"]
    inside = {i for p in drops for i in range(p["from_bar"], p["to_bar"])} or set(np.flatnonzero(full).tolist())
    chosen = np.zeros(frames, bool)
    for i in inside:
        chosen[int(edges[i]): int(edges[i + 1])] = True

    # Groove
    kick_steps = steps(kicks, line, bar, inside)
    hat_band = level(sosfiltfilt(butter(4, 6000, "highpass", fs=RATE, output="sos"), drums), RATE, window=0.004)
    hat_db = 20 * np.log10(np.maximum(hat_band, hat_band.max() * 0.01))
    peaks, _ = find_peaks(np.maximum(hat_db[8:] - hat_db[:-8], 0), height=5, distance=35)
    ticks = (peaks + 6) / 1000
    pos = (ticks * RATE / HOP - line) / bar * 16
    near = pos - np.round(pos)
    in_drop = np.isin(np.round(pos).astype(int) // 16, list(inside))
    odd, even = (np.round(pos).astype(int) % 2 == r for r in (1, 0))
    enough = (in_drop & odd).sum() >= 8 and (in_drop & even).sum() >= 8
    swing = float(np.median(near[in_drop & odd]) - np.median(near[in_drop & even])) if enough else None
    sixteenth_ms = bar / 16 * HOP / RATE * 1000

    snap = flux(drum_power, hz, 1000, 4000)
    slots = np.clip(line + (np.arange(bars * 16 + 1) - 0.4) * bar / 16, 0, frames)
    snap = np.array([snap[int(a): max(int(b), int(a) + 1)].max(initial=0) for a, b in zip(slots[:-1], slots[1:])]).reshape(bars, 16)
    snap = snap[sorted(inside)].mean(0) if inside else snap.mean(0)
    snap = snap / (snap.max() + 1e-9)

    # How the parts move: activity per sixteenth
    count = bars * 16
    slots = line + np.arange(count + 1) * bar / 16
    slots = np.clip(slots, 0, frames)
    act = {k: by_bar(env[k], slots) for k in ("bass", "other", "mix", "vocals")}
    slot_in = np.array([i // 16 in inside for i in range(count)])
    lead = by_bar(mix[:, (hz >= 800) & (hz < 5000)].sum(1), slots)
    gaps = act["mix"][slot_in]
    gaps = db(gaps) < np.median(db(gaps)) - 10
    split = lambda x: uniform_filter1d(db(x), 4)[slot_in]
    a, b = split(act["bass"]), split(act["other"])
    answer = float(np.corrcoef(a, b)[0, 1]) if len(a) > 16 and a.std() > 0.5 and b.std() > 0.5 else 0.0
    other_flux = flux(tone_power, hz, 200, 6000)
    notes, _ = find_peaks(other_flux, height=np.percentile(other_flux[chosen], 75) if chosen.any() else 1, distance=6)
    notes_per_bar = float(chosen[notes].sum() / max(len(inside), 1))

    # Pumping: how far the tones dip right after a kick
    pump = level(tonal, RATE, window=0.02)
    dips = []
    for t in kicks:
        i = int(t * 1000)
        if i + 260 < len(pump) and chosen[min(int(t * RATE / HOP), frames - 1)]:
            dips.append(20 * np.log10((pump[i + 160: i + 260].mean() + 1e-6) / (pump[i + 15: i + 70].min() + 1e-6)))
    # Change inside the drops: how unlike each bar is to the one before, and drop to drop
    rows = db(np.stack([by_bar(mix[:, (hz >= lo) & (hz < hi)].sum(1), slots) for lo, hi in ((30, 150), (150, 1200), (1200, 14000))], 1))
    rows = np.maximum(rows, rows.max(0) - 40).reshape(bars, -1)
    alike = lambda i, j: float(np.corrcoef(rows[i], rows[j])[0, 1])
    pairs = lambda gap: [alike(i, i + gap) for i in sorted(inside) if i + gap in inside]
    same = {gap: float(np.mean(pairs(gap))) if pairs(gap) else None for gap in (1, 2, 4)}
    second = None
    if len(drops) >= 2:
        shapes = [np.mean([rows[i] for i in range(p["from_bar"], p["to_bar"])], 0) for p in drops[:2]]
        second = float(np.corrcoef(*shapes)[0, 1])

    bar_tones = by_bar(tones, edges)
    half_tones = by_bar(tones, np.arange(line, frames, bar / 2))
    moves = 0.5 * np.abs(np.diff(half_tones, axis=0)).sum(1)
    before = [p for p in parts if p["to_bar"] in {d["from_bar"] for d in drops}]
    lifts = [float(bar_loud[d["from_bar"]: d["to_bar"]].mean() - bar_loud[max(d["from_bar"] - 2, 0): d["from_bar"]].mean()) for d in drops if d["from_bar"] > 0]
    hush = []
    for d in drops:
        i, n = d["from_bar"] * 16, 0
        while d["from_bar"] and i - n - 1 >= 0 and db(act["mix"][i - n - 1]) < top - 12:
            n += 1
        hush.append(n / 4)
    use = chosen if chosen.any() else np.ones(frames, bool)
    share = db(bands[use].mean(0)) - db(bands[use].mean(0).sum())
    stem_power = {k: env[k][use].mean() for k in stems}
    total = sum(stem_power.values())
    rms = db(loud[use].mean())
    crest = 20 * np.log10(np.percentile(np.abs(audio), 99.95) + 1e-9) - rms

    return rounded({
        "seconds": audio.shape[1] / RATE, "bars": bars, "first_bar_at": line * HOP / RATE,
        "tempo": {"bpm": bpm, "clearness": clear},
        "harmony": key_of(bar_tones, by_bar(chroma(mono["bass"]), edges)) | {"movement": float(moves.mean())},
        "form": {"parts": parts, "drops": len(drops), "drop_bars": float(np.mean([p["bars"] for p in drops])) if drops else 0.0,
                 "first_drop_at": drops[0]["from_bar"] / bars if drops else None, "share_full": len(inside) / bars,
                 "lift_db": float(np.mean(lifts)) if lifts else None, "hush_beats": max(hush, default=0.0),
                 "built_by": [p["kind"] for p in before]},
        "groove": {"kick_steps": kick_steps, "snap_steps": snap, "half_time": float(snap[8] - (snap[4] + snap[12]) / 2), "kicks_per_bar": kick_steps.sum(), 
                   "offbeat_kicks": float(kick_steps[[i for i in range(16) if i % 4]].sum() / max(kick_steps.sum(), 0.01)),
                   "ticks_per_bar": float(in_drop.sum() / max(len(inside), 1)), "swing": swing},
        "space": {"gap_share": float(gaps.mean()) if len(gaps) else 0.0, "notes_per_bar": notes_per_bar, "bass_answers": answer,
                  "pump_db": float(np.median(dips)) if len(dips) >= 6 else None},
        "change": {"like_last_bar": same[1], "like_two_back": same[2], "like_four_back": same[4], "second_drop_like_first": second},
        "texture": {"bands_db": dict(zip(BANDS, share)), "width_db": float(db(side[use].mean()) - rms), "crest_db": float(crest),
                    "stems": {k: float(v / total) for k, v in stem_power.items()}, "lead_db": float(db(lead[slot_in].mean()) - db(mix[use].sum(1).mean())) if slot_in.any() else None},
    }, 3)


# Every number worth aiming at: where it lives, how to say it, and how close counts as the same.
TRAITS = [
    ("tempo.bpm", "Speed (bpm)", 4), ("form.first_drop_at", "First drop, as a share of the song", 0.1), ("form.share_full", "Share of the song at full force", 0.12),
    ("form.drop_bars", "Bars per full part", 4), ("form.lift_db", "Jump in level into a drop (dB)", 2), ("form.hush_beats", "Quiet beats right before a drop", 0.75),
    ("groove.kicks_per_bar", "Kicks per bar", 1), ("groove.offbeat_kicks", "Share of kicks off the beat", 0.15), ("groove.half_time", "Snare on beat 3 (above 0) or on 2 and 4 (below 0)", 0.4),
    ("groove.ticks_per_bar", "High drum hits per bar", 3), ("groove.swing", "Swing (0 straight, 0.33 triplet)", 0.06),
    ("space.gap_share", "Share of a drop that is a hole", 0.05), ("space.notes_per_bar", "New notes per bar", 3), ("space.bass_answers", "Bass and tune: -1 take turns, 1 move together", 0.25),
    ("space.pump_db", "Dip after each kick (dB)", 2.5), ("change.like_last_bar", "Bar like the one before (1 = same)", 0.12), ("change.second_drop_like_first", "Second drop like the first", 0.15),
    ("harmony.movement", "How much harmony moves", 0.06), ("harmony.outside_scale", "Notes outside the scale", 0.06),
    ("texture.width_db", "Stereo width (dB, higher is wider)", 3), ("texture.crest_db", "Punch: peaks over average (dB)", 2),
    ("texture.bands_db.sub", "Sub, under 60 Hz (dB of total)", 3), ("texture.bands_db.bass", "Bass, 60-200 Hz", 3), ("texture.bands_db.low_mid", "Low mids, 200-800 Hz", 3),
    ("texture.bands_db.mid", "Mids, 0.8-3 kHz", 3), ("texture.bands_db.high", "Highs, 3-8 kHz", 3), ("texture.bands_db.air", "Air, over 8 kHz", 3), ("texture.stems.vocals", "Share that is voice", 0.1),
]


def pick(profile, path):
    for part in path.split("."):
        profile = profile.get(part) if isinstance(profile, dict) else None
    return profile


def drawn(values):
    return "".join("#" if v >= 0.6 else "+" if v >= 0.25 else "." for v in values)


def number(v):
    return "–" if v is None else f"{v:.2f}".rstrip("0").rstrip(".")


def brief(name, songs):
    labels = [f"S{i + 1}" for i in range(len(songs))]
    out = [f"# Taste: {name}", "", "Estimated from audio. No melody or chord sequence is stored. Aim at the traits, write new notes.", ""]
    out += [f"- {l}: {s['tempo']['bpm']:.1f} bpm (clearness {s['tempo']['clearness']}), {s['harmony']['key']} ({'clear' if s['harmony']['sure'] else 'unsure, or ' + s['harmony']['runner_up']}), {s['bars']} bars" for l, s in zip(labels, songs)]
    rows = [(text, [pick(s, path) for s in songs], close) for path, text, close in TRAITS]
    for title, want in (("Shared by all" if len(songs) > 1 else "Traits", True), ("They differ: choose one side", False)):
        chosen = [r for r in rows if (None not in r[1] and max(r[1]) - min(r[1]) <= r[2]) == want] if len(songs) > 1 else rows if want else []
        if chosen:
            out += ["", f"## {title}", "", "| Trait | " + " | ".join(labels) + " |", "| --- |" + " --- |" * len(songs)]
            out += [f"| {t} | " + " | ".join(number(v) for v in vals) + " |" for t, vals, _ in chosen]
    out += ["", "## Groove in the full parts", "", "One bar in sixteenths: `#` strong, `+` some, `.` little. `kick` counts kicks; `snap` is how hard the\nsnare, clap and click range hits.", "", "```"]
    for l, s in zip(labels, songs):
        for part in ("kick", "snap"):
            line = drawn(s["groove"][f"{part}_steps"])
            out.append(f"{l} {part:<4} " + " ".join(line[i: i + 4] for i in range(0, 16, 4)))
    out += ["```", "", "## Shape", ""]
    out += [f"- {l}: " + ", ".join(f"{p['kind']} {p['bars']}" for p in s["form"]["parts"]) + " (bars)" for l, s in zip(labels, songs)]
    return "\n".join(out) + "\n"


def main():
    args = argparse.ArgumentParser()
    args.add_argument("action", choices=["read", "compare"])
    args.add_argument("files", nargs="+")
    args.add_argument("--name", required=True)
    args = args.parse_args()
    if len(args.files) > 3 or (args.action == "compare" and len(args.files) != 1):
        sys.exit("read takes one to three songs; compare takes one")
    folder = ROOT / "out" / "taste" / args.name
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    if args.action == "compare" and not (folder / "profile.json").exists():
        sys.exit(f"no profile called {args.name}; run read first")
    model = get_model("htdemucs").eval()
    songs = []
    for f in args.files:
        audio = load(f)
        songs.append(read(audio, separate(audio, model, device), f))
    if args.action == "read":
        folder.mkdir(parents=True, exist_ok=True)
        for f, s in zip(args.files, songs):
            s["sha256"] = hashlib.sha256(Path(f).read_bytes()).hexdigest()
        (folder / "profile.json").write_text(json.dumps({"version": 1, "source": "estimated", "songs": songs}, indent=1) + "\n")
        text = brief(args.name, songs)
        (folder / "brief.md").write_text(text)
        print(text)
        return
    refs = json.loads((folder / "profile.json").read_text())["songs"]
    print(f"key {songs[0]['harmony']['key']}\n| Trait | References | New | |\n| --- | --- | --- | --- |")
    inside = total = 0
    for path, text, close in TRAITS:
        want, got = [v for v in (pick(r, path) for r in refs) if v is not None], pick(songs[0], path)
        if not want or got is None:
            continue
        ok = min(want) - close / 2 <= got <= max(want) + close / 2
        inside, total = inside + ok, total + 1
        span = number(min(want)) if len(want) == 1 else f"{number(min(want))} to {number(max(want))}"
        print(f"| {text} | {span} | {number(got)} | {'in' if ok else 'OUT'} |")
    print(f"\n{inside} of {total} traits inside the references' range. This does not say whether it sounds good.")


if __name__ == "__main__":
    main()
