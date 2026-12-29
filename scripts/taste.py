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

from detect_hits import find, level, place_kick, snares

ROOT = Path(__file__).resolve().parent.parent
RATE, HOP = 44100, 441  # frames of 10 ms
MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
NOTES = "C C# D Eb E F F# G Ab A Bb B".split()
SCALES = {"major": [0, 2, 4, 5, 7, 9, 11], "minor": [0, 2, 3, 5, 7, 8, 10]}  # for scripts/import_test.py
MISSED, SLIDE = 0.2, 0.15  # past these the bars would be cut in the wrong place; steady songs stay under 0.16 and 0.1
HUSH = 12  # dB under the bars before it that counts as silence before a drop
PUMP = 6  # dB the tones dip after a kick when they clearly pump; a smaller dip proves nothing either way
SURE = 0.2  # how far ahead the best key must be; closer calls were often wrong
BANDS = {"sub": (20, 60), "bass": (60, 200), "low_mid": (200, 800), "mid": (800, 3000), "high": (3000, 8000), "air": (8000, 15000)}  # MP3s often stop at 15 or 16 kHz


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


def repeats(onsets):
    """How alike the onsets are to themselves after a given number of frames, 1 = the same."""
    x = uniform_filter1d(onsets, 3) - onsets.mean()
    same = np.fft.irfft(np.abs(np.fft.rfft(x, 2 * len(x))) ** 2)[: len(x)]
    same = same / same[0] * len(x) / (len(x) - np.arange(len(x)))
    return lambda lag: float(same[max(int(lag) - 3, 0): int(lag) + 4].max(initial=0))


def tempo(onsets, alike=None):
    """Steady tempo: the pulse whose multiples explain the onsets, and whose bar of four beats repeats."""
    alike = alike or repeats(onsets)
    size = 2 ** int(np.ceil(np.log2(len(onsets) * 16)))
    wave = np.abs(np.fft.rfft(onsets - onsets.mean(), size))
    wave = wave / wave.max() + 0.01
    bpm = np.arange(65, 200, 0.02)
    at = lambda k: wave[np.round(bpm / 60 * k * size * HOP / RATE).astype(int)]
    # People tap most dance music between 100 and 180.
    score = (at(1) + at(2) + 0.7 * at(4)) * at(4) ** 0.5 * np.exp(-0.5 * (np.log2(bpm / 132) / 0.42) ** 2)
    peaks, _ = find_peaks(score, distance=100)
    peaks = peaks[np.argsort(-score[peaks])][:8]
    bar = 240 / bpm[peaks] * RATE / HOP
    score = score[peaks] * [max(alike(b), 0.02) + max(alike(2 * b), 0.02) for b in bar]
    best = int(np.argmax(score))
    away = np.abs(np.log2(bpm[peaks] / bpm[peaks[best]])) > 0.03
    return float(bpm[peaks[best]]), float(score[best] / max(score[away].max(initial=0), 1e-9))


def odd_meter(alike, beat, claps):
    """The bar length in beats when it is clearly not four, or None."""
    # The onsets repeat better after that many beats than after one more or one less.
    gain = {m: alike(m * beat) - (alike((m - 1) * beat) + alike((m + 1) * beat)) / 2 for m in (3, 5, 7)}
    best = max(gain, key=gain.get)
    if gain[best] > 0.1 and alike(best * beat) > alike(4 * beat) + 0.05:
        return best
    # Under an even kick only the snare tells: how much of where it falls does each bar length explain?
    at = np.round((np.array(claps) * RATE / HOP - claps[0] * RATE / HOP) / beat).astype(int) if len(claps) >= 8 else np.zeros(1, int)
    hit = np.zeros(at.max() + 1)
    hit[at] = 1
    if len(hit) < 24 or hit.std() == 0:
        return None
    explained = {m: sum(len(hit[k::m]) * (hit[k::m].mean() - hit.mean()) ** 2 for k in range(m)) / (len(hit) * hit.var()) for m in (3, 4, 5, 7)}
    best = max(explained, key=explained.get)
    return best if best != 4 and explained[best] > explained[4] + 0.25 else None


def off_grid(hits, line, bar):
    """How badly the kicks miss a steady grid of sixteenths: the share that do, and how far they slide along the song."""
    at = (np.array(hits) * RATE / HOP - line) / bar
    if len(at) < 8:
        return 1.0, 1.0
    miss = at * 16 - np.round(at * 16)
    turn = np.exp(2j * np.pi * miss)
    pieces = [turn[(at >= b) & (at < b + 6)] for b in np.arange(0, at.max() - 3, 3)]
    pieces = [p.mean() for p in pieces if len(p) >= 8]
    slide = float(np.ptp(np.unwrap(np.angle(pieces)))) / (2 * np.pi) if pieces else 0.0
    return float((np.abs(miss) > 0.17).mean()), slide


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
    """The mean between each two edges. The first bar of a song can start before its audio: only the part that exists counts."""
    at = np.clip(np.asarray(edges).astype(int), 0, None)
    return np.array([values[min(a, len(values) - 1): max(b, a + 1)].mean(0) for a, b in zip(at[:-1], at[1:])])


def grid(kick, all_onsets, loud, hits, claps, bpm):
    """First bar line and bar length, in frames of 10 ms. Assumes 4/4 and a steady tempo."""
    beat = 60 / bpm * RATE / HOP
    kicks, claps = np.array(hits) * RATE / HOP, np.array(claps) * RATE / HOP
    # The beat is where kicks and, above all, snares fall; the other onsets only settle ties.
    shifts = np.arange(0, beat, 0.5)
    pulse = uniform_filter1d(3 * kick / kick.mean() + all_onsets / all_onsets.mean(), 3)
    pulse = np.array([comb(pulse, s, beat) for s in shifts])
    near = lambda t, s: np.exp(-0.5 * (((t - s + beat / 2) % beat - beat / 2) / 3) ** 2).sum()
    on = np.array([near(kicks, s) + 2 * near(claps, s) for s in shifts]) / max(len(kicks) + 2 * len(claps), 1)
    fit = on + 0.3 * pulse / pulse.max()
    first = shifts[int(np.argmax(fit))]
    # Sharpen the tempo and the phase on the exact kick times.
    for tight in (0.12, 0.06):
        if len(kicks) < 8:
            break
        n = np.round((kicks - first) / (beat / 4))
        close = np.abs((kicks - first) / (beat / 4) - n) < tight * 4
        if close.sum() >= 8 and np.ptp(n[close]) > 32:
            slope, start = np.polyfit(n[close], kicks[close], 1)
            if abs(slope * 4 / beat - 1) < 0.004:
                beat, first = slope * 4, start % (slope * 4)
    # The bar line has the most kicks, no snare, and the biggest jumps in level. Off-beat kicks can
    # pull the beat half a beat away, so that place competes too.
    if len(loud) - first < 16 * beat:
        return first, 4 * beat
    best, line = -np.inf, first
    for start in (first, (first + beat / 2) % beat):
        level = db(by_bar(loud, np.arange(start, len(loud), beat)))
        # Near silence is all the same. If not, one sound after the end of a song is its biggest jump, and it need not be on a bar line.
        level = np.maximum(level, np.percentile(level, 90) - 15)
        jump = np.array([level[i: i + 4].mean() - level[max(i - 4, 0): i].mean() if i else 0 for i in range(len(level) - 3)])
        votes = np.array([np.sort(jump[k::4])[-2:].mean() for k in range(4)]) / 6
        for t, weight in ((kicks, 1), (claps, -1)):
            n = (t - start) / beat
            n = np.round(n[np.abs(n - np.round(n)) < 0.12]).astype(int) % 4
            votes += weight * np.bincount(n, minlength=4) / max(len(t), 1) * 2
        votes += 2 * np.interp(start, shifts, fit)
        if votes.max() > best:
            best, line = votes.max(), start + int(np.argmax(votes)) * beat
    return line - 4 * beat * np.floor(line / (4 * beat) + 0.1), 4 * beat


def key_of(tones, bass):
    """Best fitting scale; the bass, which leans on the home note, breaks ties between relatives."""
    mean, low = tones.mean(0), bass.mean(0)
    fits = [(np.corrcoef(mean, np.roll(p, r))[0, 1] + 0.5 * np.corrcoef(low, np.roll(p, r))[0, 1], NOTES[r], m) for m, p in (("major", MAJOR), ("minor", MINOR)) for r in range(12)]
    fits.sort(reverse=True)
    fit, note, mode = fits[0]
    return {"key": f"{note} {mode}", "sure": bool(fit - fits[1][0] >= SURE), "margin": round(float(fit - fits[1][0]), 3), "runner_up": f"{fits[1][1]} {fits[1][2]}"}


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
    if isinstance(value, (float, np.floating)) and not np.isfinite(value):
        return None  # "cannot tell": NaN is no JSON, and Node refuses the whole file
    return round(float(value), digits) if isinstance(value, (float, np.floating)) else int(value) if isinstance(value, np.integer) else value


def read(audio, stems, path="", lenient=False, bar_at=None):
    """`lenient` accepts a slide of a third of a sixteenth when nearly every kick is on the grid: a muffled kick that
    takes turns with a clear one does that, and the bars are still cut in the right place.
    `bar_at` is a second where the owner says that a bar begins: the closest half beat to it is the bar line."""
    mono = {k: v.mean(0) for k, v in stems.items()} | {"mix": audio.mean(0)}
    drums, tonal = mono["drums"], mono["bass"] + mono["other"] + mono["vocals"]
    kicks, claps = find(drums, RATE, 35, 110, 0.12, 0.3, place_kick), snares(drums, RATE)

    hz, mix = spectrum(mono["mix"])
    _, drum_power = spectrum(drums)
    frames = len(mix)
    loud = np.array([(audio[:, i * HOP: (i + 1) * HOP] ** 2).mean() if (i + 1) * HOP <= audio.shape[1] else 0 for i in range(frames)])
    tones = chroma(tonal)
    tones = tones[:frames] if len(tones) >= frames else np.pad(tones, ((0, frames - len(tones)), (0, 0)), "edge")
    low, every, beats = flux(drum_power, hz, 30, 150), flux(mix, hz, 30, 12000), flux(drum_power, hz, 30, 12000)
    if min(low.mean(), beats.mean()) < 1e-6:
        sys.exit(f"{path}: no drums found, so there is no grid to measure on")
    alike = repeats(beats / beats.std() + low / low.std())
    bpm, clear = tempo(every + low, alike)
    line, bar = grid(low, every, loud, kicks, claps, bpm)
    if bar_at is not None:
        line += np.round((bar_at * RATE / HOP - line) / (bar / 8)) * bar / 8
        line -= bar * np.floor(line / bar + 0.1)
    bpm = 240 * RATE / HOP / bar
    meter, (missed, slide) = odd_meter(alike, bar / 4, claps), off_grid(kicks, line, bar)

    env = {k: np.array([(v[i * HOP: (i + 1) * HOP] ** 2).mean() if (i + 1) * HOP <= len(v) else 0 for i in range(frames)]) for k, v in mono.items()}
    bands = np.stack([mix[:, (hz >= a) & (hz < b)].sum(1) for a, b in BANDS.values()], 1)
    side = ((audio[0] - audio[1]) / 2) ** 2
    side = np.array([side[i * HOP: (i + 1) * HOP].mean() if (i + 1) * HOP <= len(side) else 0 for i in range(frames)])

    def texture(use):
        share = db(bands[use].mean(0)) - db(bands[use].mean(0).sum())
        power = {k: env[k][use].mean() for k in stems}
        rms = db(loud[use].mean())
        return {"bands_db": dict(zip(BANDS, share)), "width_db": float(db(side[use].mean()) - rms),
                "crest_db": float(20 * np.log10(np.percentile(np.abs(audio), 99.95) + 1e-9) - rms),
                "stems": {k: float(v / sum(power.values())) for k, v in power.items()}}

    out = {"seconds": audio.shape[1] / RATE, "tempo": {"bpm": bpm, "clearness": clear}, "problems": []}
    low_tones = chroma(mono["bass"])
    if meter:
        out["problems"].append(f"it repeats every {meter} beats, not every 4: not in 4/4")
    if missed > MISSED or slide > (0.35 if lenient and missed <= 0.1 else SLIDE):
        out["problems"].append(f"{missed:.0%} of its kicks miss a steady grid and they slide {slide:.2f} sixteenths: the tempo drifts, or there is no clear pulse")
    if out["problems"]:
        # Bars would be cut in the wrong place, so only what needs no grid is measured.
        near = db(uniform_filter1d(loud, 200))
        return rounded(out | {"harmony": key_of(tones, low_tones), "texture": texture(near > np.percentile(near, 90) - 4)}, 3)

    edges = np.arange(line, frames, bar)
    if len(edges) > 1 and frames - edges[-1] < 0.9 * bar:
        edges = edges[:-1]
    edges = np.append(edges, min(edges[-1] + bar, frames))  # n bars have n + 1 edges
    if len(edges) < 5:
        sys.exit(f"{path}: too short, it needs at least four bars")
    edges[0], bars = max(edges[0], 0), len(edges) - 1
    bar_loud, bar_bands = db(by_bar(loud, edges)), db(by_bar(bands, edges))
    bar_stems = {k: db(by_bar(env[k], edges)) for k in stems}
    top = np.percentile(bar_loud, 90)
    look = np.column_stack([np.maximum(bar_loud, top - 30), np.maximum(bar_bands, bar_bands.max(0) - 30)] + [np.maximum(v, top - 30) for v in bar_stems.values()])
    heavy = np.maximum(bar_bands[:, 0], bar_bands[:, 1])
    # A finished song can be as loud in a break as in a drop: what tells a drop is the kick under it.
    bar_kick = db(by_bar(drum_power[:, (hz >= 30) & (hz < 150)].sum(1), edges))
    full = (bar_loud > top - 4) & (heavy > np.percentile(heavy, 90) - 6) & (bar_kick > np.percentile(bar_kick, 90) - 8)
    for i in range(1, bars - 1):
        if full[i - 1] and full[i + 1] and bar_loud[i] > top - 4:
            full[i] = True  # one loud bar without a kick is a fill, not the end of the drop
        elif full[i] and not full[i - 1] and not full[i + 1]:
            full[i] = False  # and one hit alone is not a drop
    # A bare beat for mixing, at the very start or end, is not a drop either: it has clearly less on top.
    beat = np.zeros(bars, bool)
    tops = db(by_bar(mix[:, (hz >= 2000) & (hz < 14000)].sum(1), edges))
    on = np.flatnonzero(full)
    if len(on):
        thin = np.percentile(tops[on], 75) - 2
        runs = np.split(on, np.flatnonzero(np.diff(on) > 1) + 1)
        if len(runs) > 1 and on[0] <= 1 and tops[runs[0]].mean() < thin:
            beat[runs[0]] = True
        end = runs[-1][::-1]
        for n in range(4, len(end)):
            if tops[end[n - 1]] < thin and tops[end[:n]].mean() < thin:
                beat[end[:n]] = True
    full &= ~beat

    parts = []
    for a, b in sections(full + 2 * beat, look):
        is_full = bool(full[a])
        climb = np.polyfit(range(b - a), bar_loud[a:b], 1)[0] * (b - a) if b - a > 1 else 0.0
        parts.append({"kind": "beat" if beat[a] else "full" if is_full else "rising" if climb > 3 else "light", "from_bar": a, "to_bar": b})
    for p in parts:
        p["bars"] = p["to_bar"] - p["from_bar"]
        p["level_db"] = bar_loud[p["from_bar"]: p["to_bar"]].mean() - top
    drops = [p for p in parts if p["kind"] == "full"]
    inside = {i for p in drops for i in range(p["from_bar"], p["to_bar"])} or set(np.flatnonzero(full).tolist())
    chosen = np.zeros(frames, bool)
    for i in inside:
        chosen[int(edges[i]): int(edges[i + 1])] = True

    # Groove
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

    # Snare line: what is left of 1-4 kHz from 25 to 80 ms after each sixteenth, once a kick's click has gone.
    middle = level(sosfiltfilt(butter(4, [1000, 4000], "bandpass", fs=RATE, output="sos"), drums), RATE) ** 2
    starts = ((line + np.arange(bars * 16) * bar / 16) * HOP / RATE * 1000).astype(int)
    snap = np.array([middle[max(i + 25, 0): max(i + 80, 1)].mean() if i + 80 < len(middle) else 0 for i in starts]).reshape(bars, 16)
    snap = np.nan_to_num(snap)

    def groove(wanted):
        body = np.sqrt(snap[sorted(wanted) or slice(None)].mean(0))
        body = (body - body.min()) / (np.ptp(body) + 1e-9)
        return {"kick_steps": steps(kicks, line, bar, wanted), "snap_steps": body, "half_time": float(body[8] - (body[4] + body[12]) / 2)}

    per_drop = [groove(set(range(p["from_bar"], p["to_bar"]))) for p in drops[:2]] or [groove(inside)]
    kick_steps = steps(kicks, line, bar, inside)

    # Holes: sixteenths of a drop where lows, middle and highs are all well under their usual level
    count = bars * 16
    slots = np.clip(line + np.arange(count + 1) * bar / 16, 0, frames)
    whole = by_bar(mix[:, hz >= 20].sum(1), slots)
    slot_in = np.array([i // 16 in inside for i in range(count)])
    parted = np.stack([db(by_bar(mix[:, (hz >= lo) & (hz < hi)].sum(1), slots))[slot_in] for lo, hi in ((30, 200), (200, 2000), (2000, 14000))], 1)
    gaps = (parted - np.median(parted, 0)).max(1) < -8 if len(parted) else np.zeros(0)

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
    pairs = [float(np.corrcoef(rows[i], rows[i + 1])[0, 1]) for i in sorted(inside) if i + 1 in inside]
    second = None
    if len(drops) >= 2:
        shapes = [np.mean([rows[i] for i in range(p["from_bar"], p["to_bar"])], 0) for p in drops[:2]]
        second = float(np.corrcoef(*shapes)[0, 1])

    bar_tones = by_bar(tones, edges)
    half_tones = by_bar(tones, np.arange(line, frames, bar / 2))
    moves = 0.5 * np.abs(np.diff(half_tones, axis=0)).sum(1)
    before = [p for p in parts if p["to_bar"] in {d["from_bar"] for d in drops}]
    lifts = [float(bar_loud[d["from_bar"]: d["to_bar"]].mean() - bar_loud[max(d["from_bar"] - 2, 0): d["from_bar"]].mean()) for d in drops if d["from_bar"] > 0]
    # Beats of near silence before a drop, against the loud part of the two bars that lead to it
    hush, slot_db = [], db(whole)
    for i in (d["from_bar"] * 16 for d in drops if d["from_bar"]):
        lead_in = slot_db[max(i - 32, 0): i]
        quiet = lead_in < np.percentile(lead_in, 75) - HUSH
        quiet[-1] |= quiet[-2]  # the drop itself leaks into the last sixteenth
        hush.append(int(np.argmin(quiet[::-1])) / 4)
    return rounded(out | {
        "bars": bars, "first_bar_at": line * HOP / RATE,
        "harmony": key_of(bar_tones, by_bar(low_tones, edges)) | {"movement": float(moves.mean())},
        "form": {"parts": parts, "drops": len(drops), "drop_bars": float(np.mean([p["bars"] for p in drops])) if drops else 0.0,
                 "first_drop_at": drops[0]["from_bar"] / bars if drops else None, "share_full": len(inside) / bars,
                 "lift_db": float(np.mean(lifts)) if lifts else None, "hush_beats": max(hush, default=0.0),
                 "built_by": [p["kind"] for p in before]},
        "groove": {"drops": per_drop, "half_time": per_drop[0]["half_time"], "kicks_per_bar": kick_steps.sum(),
                   "offbeat_kicks": float(kick_steps[[i for i in range(16) if i % 4]].sum() / max(kick_steps.sum(), 0.01)), "swing": swing},
        "space": {"gap_share": float(gaps.mean()) if len(gaps) else 0.0, "pumps": 1 if len(dips) >= 6 and np.median(dips) >= PUMP else None},
        "change": {"like_last_bar": float(np.mean(pairs)) if pairs else None, "second_drop_like_first": second},
        "texture": texture(chosen if chosen.any() else np.ones(frames, bool)),
    }, 3)


# Every number worth aiming at: where it lives, how to say it, and how close counts as the same.
TRAITS = [
    ("tempo.bpm", "Speed (bpm)", 4), ("form.first_drop_at", "First drop, as a share of the song", 0.1), ("form.share_full", "Share of the song at full force", 0.12),
    ("form.drop_bars", "Bars per full part", 4), ("form.lift_db", "Jump in level into a drop (dB)", 2), ("form.hush_beats", "Quiet beats right before a drop", 0.75),
    ("groove.kicks_per_bar", "Kicks per bar", 1), ("groove.offbeat_kicks", "Share of kicks off the beat", 0.15), ("groove.half_time", "First drop: snare on beat 3 (above 0) or on 2 and 4 (below 0)", 0.4),
    ("groove.swing", "Swing (0 straight, 0.33 triplet)", 0.06),
    ("space.gap_share", "Share of a drop that is a hole", 0.05), ("space.pumps", "Everything clearly pumps with the kick (1 = yes, – = cannot tell)", 0), ("change.like_last_bar", "Bar like the one before (1 = same)", 0.12), ("change.second_drop_like_first", "Second drop like the first", 0.15),
    ("harmony.movement", "How much harmony moves", 0.06),
    ("texture.width_db", "Stereo width (dB, higher is wider)", 3), ("texture.crest_db", "Punch: peaks over average (dB)", 2),
    ("texture.bands_db.sub", "Sub, under 60 Hz (dB of total)", 3), ("texture.bands_db.bass", "Bass, 60-200 Hz", 3), ("texture.bands_db.low_mid", "Low mids, 200-800 Hz", 3),
    ("texture.bands_db.mid", "Mids, 0.8-3 kHz", 3), ("texture.bands_db.high", "Highs, 3-8 kHz", 3), ("texture.bands_db.air", "Air, 8-15 kHz", 3), ("texture.stems.vocals", "Share that is voice", 0.1),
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
    out = [f"# Taste: {name}", "", "Estimated from audio. No melody or chord sequence is stored. Aim at the traits, write new notes.",
           "Bars assume 4/4: an odd meter is not always noticed, so check by ear.", ""]
    out += [f"- {l}: {s['tempo']['bpm']:.1f} bpm (clearness {s['tempo']['clearness']}), {s['harmony']['key']} ({'clear' if s['harmony']['sure'] else 'unsure, or ' + s['harmony']['runner_up']}), {s['bars'] if 'bars' in s else 'unknown'} bars" for l, s in zip(labels, songs)]
    for l, s in zip(labels, songs):
        out += [f"- **{l} was not measured on a grid**: {p}. Its speed is a guess and its groove, form and changes are left out." for p in s["problems"]]
    gridded = [(l, s) for l, s in zip(labels, songs) if not s["problems"]]
    rows = [(text, [pick(s, path) for s in songs], close) for path, text, close in TRAITS]
    for title, want in (("Shared by all" if len(songs) > 1 else "Traits", True), ("They differ: choose one side", False)):
        chosen = [r for r in rows if (None not in r[1] and max(r[1]) - min(r[1]) <= r[2]) == want] if len(songs) > 1 else rows if want else []
        if chosen:
            out += ["", f"## {title}", "", "| Trait | " + " | ".join(labels) + " |", "| --- |" + " --- |" * len(songs)]
            out += [f"| {t} | " + " | ".join(number(v) for v in vals) + " |" for t, vals, _ in chosen]
    out += ["", "## Groove of the first two drops", "", "One bar in sixteenths: `#` strong, `+` some, `.` little. `kick` counts kicks; `snap` is how much\nof a snare or clap is there, against its strongest hit.", "", "```"]
    for l, s in gridded:
        for n, drop in enumerate(s["groove"]["drops"]):
            for part in ("kick", "snap"):
                line = drawn(drop[f"{part}_steps"])
                out.append(f"{l} drop {n + 1} {part:<4} " + " ".join(line[i: i + 4] for i in range(0, 16, 4)))
    out += ["```", "", "## Shape", ""]
    out += [f"- {l}: " + ", ".join(f"{p['kind']} {p['bars']}" for p in s["form"]["parts"]) + " (bars)" for l, s in gridded]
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
    for p in songs[0]["problems"]:
        print(f"Not measured on a grid: {p}")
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
