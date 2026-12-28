"""Reads how a song is built: what sounds in each bar, what the bass does, what is held, how it opens, how it holds back.

Works on what scripts/taste.py already gives: the four separated parts and the bars. It never writes down notes.
Only what agreed with songs whose score we have is here; the rest is in QUESTIONS, to be judged by ear. docs/taste.md.
"""
import numpy as np
from scipy.ndimage import median_filter
from scipy.signal import butter, sosfiltfilt

from detect_hits import level
from taste import BANDS, HOP, RATE, by_bar, db, spectrum

ROLES = ("kick", "bass", "tones", "tops")
UNDER = {"kick": 12, "bass": 16, "tones": 22, "tops": 20}  # dB under its usual level at which a part counts as gone


def slots(profile, frames, per_bar=16):
    """The edges of each sixteenth, in frames of 10 ms."""
    bar = 240 / profile["tempo"]["bpm"] * RATE / HOP
    line = profile["first_bar_at"] * RATE / HOP
    return np.clip(line + np.arange(profile["bars"] * per_bar + 1) * bar / per_bar, 0, frames - 1)


def runs(mask):
    edges = np.flatnonzero(np.diff(np.concatenate([[0], mask.astype(int), [0]])))
    return list(zip(edges[::2], edges[1::2]))


def steady(mask):
    """Without the changes that last a single bar: those are fills, not layers."""
    return median_filter(mask.astype(int), 3, mode="nearest").astype(bool)


def pitch(x, low=30, high=260):
    """The pitch of a bass in semitones, every 10 ms, and how sure it is (0 to 1)."""
    step, size = 20, 512  # 2205 Hz is plenty for a bass
    x = sosfiltfilt(butter(4, 450, "lowpass", fs=RATE, output="sos"), x)[::step]
    rate = RATE / step
    frames = int(len(x) * step / HOP)
    x = np.pad(x, size)
    at = (np.arange(frames) * HOP / step).astype(int) + size // 2
    lags = np.arange(int(rate / high), int(rate / low) + 1)
    out, sure = np.zeros(frames), np.zeros(frames)
    for a in range(0, frames, 4000):
        w = x[at[a: a + 4000, None] + np.arange(size)]
        w = w - w.mean(1, keepdims=True)
        same = np.fft.irfft(np.abs(np.fft.rfft(w, 2 * size)) ** 2)[:, :size] / (np.arange(size, 0, -1) / size)
        same = same / (same[:, :1] + 1e-12)
        top = same[:, lags].max(1, keepdims=True)
        first = np.argmax(same[:, lags] > 0.9 * top, axis=1)  # the shortest period that explains it: no octave below
        first = np.array([f + int(np.argmax(row[f: f + 6])) for f, row in zip(first, same[:, lags])])
        lag = lags[first]
        row = np.arange(len(lag))
        a0, a1, a2 = same[row, lag - 1], same[row, lag], same[row, np.minimum(lag + 1, size - 1)]
        lag = lag + np.clip((a0 - a2) / (2 * (a0 - 2 * a1 + a2) - 1e-9), -0.5, 0.5)  # between two samples
        out[a: a + 4000], sure[a: a + 4000] = 69 + 12 * np.log2(rate / lag / 440), top[:, 0]
    return out, sure


def centre(power, hz, low, high):
    """The middle of the sound: half of the energy, counted per octave, is above it. In Hz, per row."""
    use = (hz >= low) & (hz < high)
    weight = np.cumsum(power[:, use] / hz[use], 1)
    return hz[use][np.argmax(weight >= weight[:, -1:] / 2, axis=1)]


def rolloff(power, hz, share=0.95):
    use = (hz >= 250) & (hz < 15000)
    total = np.cumsum(power[:, use], 1)
    return hz[use][np.argmax(total >= share * total[:, -1:], axis=1)]


def read(audio, stems, profile):
    """Needs a song that taste.read could cut into bars."""
    mono = {k: v.mean(0) for k, v in stems.items()} | {"mix": audio.mean(0)}
    tonal = mono["other"] + mono["vocals"]
    # A short bass often ends up with the other tones when a song is separated, so their lows count as bass too.
    deep = mono["bass"] + sosfiltfilt(butter(6, 140, "lowpass", fs=RATE, output="sos"), tonal)
    hz, tone_power = spectrum(tonal)
    _, drum_power = spectrum(mono["drums"])
    _, mix_power = spectrum(mono["mix"])
    frames = min(len(tone_power), len(drum_power), len(mix_power))
    grid = slots(profile, frames)
    bars, edges = profile["bars"], grid[::16]
    env = {k: level(v, RATE, window=0.02)[::10] ** 2 for k, v in (("bass", deep), ("tones", tonal))}
    env = {k: np.pad(v, (0, max(frames - len(v), 0)))[:frames] for k, v in env.items()}
    band = lambda power, a, b: power[:frames, (hz >= a) & (hz < b)].sum(1)
    top = lambda power: np.array([np.percentile(power[int(a): max(int(b), int(a) + 1)], 90) for a, b in zip(edges[:-1], edges[1:])])  # the loud moments of a bar, so ducking does not hide a part

    # Who plays in each bar
    parts = {"kick": top(band(drum_power, 30, 120)), "bass": top(env["bass"]), "tones": top(env["tones"]), "tops": top(band(drum_power, 5000, 14000))}
    loudest = max(np.percentile(top(env["tones"]), 90), np.percentile(top(env["bass"]), 90))
    plays = {}
    for role, power in parts.items():
        usual = np.percentile(power, 85)
        plays[role] = steady(db(power) > db(usual) - UNDER[role]) & bool(role not in env or db(usual) > db(loudest) - 25)
    changes = [{"bar": int(i), "part": role, "enters": bool(on[i])} for role, on in plays.items() for i in range(1, bars) if on[i] != on[i - 1]]
    changes.sort(key=lambda c: c["bar"])
    drops = [p for p in profile["form"]["parts"] if p["kind"] == "full"]
    first = drops[0]["from_bar"] if drops else bars

    # The bass: how much of the time it sounds, how long a note lasts, how much it walks
    sounding = by_bar(env["bass"], grid)
    peak = np.array([np.percentile(env["bass"][int(a): max(int(b), int(a) + 1)], 90) for a, b in zip(grid[:-1], grid[1:])])
    with_bass = np.repeat(plays["bass"], 16)
    usual = np.percentile(peak[with_bass], 75) if with_bass.any() else 1
    held = db(peak) > db(usual) - 12
    tune, sure = pitch(deep)
    notes = np.array([np.median(tune[int(a): max(int(b), int(a) + 1)]) for a, b in zip(grid[:-1], grid[1:])])
    clear = np.array([np.median(sure[int(a): max(int(b), int(a) + 1)]) for a, b in zip(grid[:-1], grid[1:])]) > 0.6
    lengths = []
    for a, b in runs(held & with_bass):
        start = a
        for i in range(a + 1, b):
            if clear[i] and clear[i - 1] and abs(notes[i] - notes[i - 1]) > 0.6:
                lengths.append(i - start)
                start = i
        lengths.append(b - start)
    walks = sum(1 for i in range(1, len(notes)) if with_bass[i] and held[i] and held[i - 1] and clear[i] and clear[i - 1] and abs(notes[i] - notes[i - 1]) > 0.6)
    n_bass = max(int(plays["bass"].sum()), 1)
    bass = {"share_of_bars": float(plays["bass"].mean()), "sounds": float(held[with_bass].mean()) if with_bass.any() else 0.0,
            "note_beats": float(np.average(lengths, weights=lengths)) / 4 if lengths else 0.0, "moves_per_bar": walks / n_bass}

    # The tones: held or struck. Under a chord that is held the level hardly falls between its loud moments.
    wet = np.repeat(plays["tones"], 16)
    tone_slot = db(by_bar(env["tones"], grid))
    rows = tone_slot.reshape(bars, 16)[plays["tones"]]
    dip = np.percentile(rows, 90, axis=1) - np.percentile(rows, 15, axis=1) if len(rows) else np.zeros(1)
    fall = []
    for i in np.flatnonzero(wet[1:-2]) + 1:
        if tone_slot[i] - tone_slot[i - 1] > 2:
            fall.append(tone_slot[i] - tone_slot[i + 2])
    # How bright, bar by bar, and how it opens towards the first drop
    bright = rolloff(by_bar(tone_power[:frames], edges), hz)
    bright = np.where(plays["tones"], bright, np.nan)
    before = bright[:first][~np.isnan(bright[:first])] if first >= 4 else np.array([])
    opens = None
    if len(before) >= 4:
        opens = float(np.log2(np.median(before[-2:]) / np.median(before[:2])))
    inside = np.zeros(bars, bool)
    for p in drops:
        inside[p["from_bar"]: p["to_bar"]] = True
    chosen = inside if inside.any() else np.ones(bars, bool)

    # Space: how wide each region is
    side = spectrum(((audio[0] - audio[1]) / 2))[1][:frames]
    use = np.repeat(chosen, 16)
    in_drop = np.zeros(frames, bool)
    for i in np.flatnonzero(chosen):
        in_drop[int(edges[i]): int(edges[i + 1])] = True
    width = lambda a, b: float(db(band(side, a, b)[in_drop].mean()) - db(band(mix_power, a, b)[in_drop].mean()))

    # Space: what is left in the upper middle a moment after each loud hit of the drums
    snap = level(sosfiltfilt(butter(4, [900, 3500], "bandpass", fs=RATE, output="sos"), mono["drums"]), RATE, window=0.01)
    tails = []
    beat = 60 / profile["tempo"]["bpm"]
    for b in np.flatnonzero(chosen):
        for q in (1, 3):
            i = int((profile["first_bar_at"] + (b * 4 + q) * beat) * 1000)
            if i + 400 < len(snap):
                tails.append(20 * np.log10((snap[i + 170: i + 230].mean() + 1e-6) / (snap[i: i + 60].max() + 1e-6)))

    # Tension: what is taken away and what climbs in the four bars before a drop
    highs = db(by_bar(band(mix_power, 4000, 14000), edges))
    lows = db(by_bar(band(mix_power, 30, 150), edges))
    climbs, emptied = [], []
    for p in drops:
        d = p["from_bar"]
        if d < 4:
            continue
        climbs.append(highs[d - 1] - highs[d - 4])
        emptied.append(int(np.argmax(np.append((lows[max(d - 16, 0): d] > np.median(lows[p["from_bar"]: p["to_bar"]]) - 8)[::-1], True))))
    layers = np.array([plays[r] for r in ROLES]).sum(0)
    return {
        "plays": {k: "".join("#" if v else "." for v in on) for k, on in plays.items()}, "changes": changes,
        "bass": bass,
        "tones": {"dip_db": float(np.median(dip)), "fall_db": float(np.median(fall)) if fall else None, "alone_bars": int(((layers == 1) & plays["tones"]).sum())},
        "light": {"start_hz": float(np.median(before[:2])) if len(before) >= 4 else None, "drop_hz": float(np.nanmedian(bright[chosen])) if (~np.isnan(bright[chosen])).any() else None, "opens_octaves": opens,
                  "by_bar_hz": [None if np.isnan(v) else round(float(v)) for v in bright]},
        "space": {"wide_low_db": width(*BANDS["bass"]), "wide_mid_db": width(300, 3000), "wide_high_db": width(4000, 12000), "tail_db": float(np.median(tails)) if tails else None},
        "tension": {"highs_climb_db": float(np.mean(climbs)) if climbs else None, "bars_without_lows": float(np.mean(emptied)) if emptied else None,
                    "change_every_bars": bars / max(len({c["bar"] for c in changes}), 1), "exits_in_drops": sum(1 for c in changes if not c["enters"] and inside[c["bar"]] and inside[max(c["bar"] - 1, 0)])},
    }


# What can be aimed at: where it lives, how to say it, and how close counts as the same.
TRAITS = [
    ("style.bass.share_of_bars", "Share of the song with bass", 0.15), ("style.bass.sounds", "Bass: share of the time it sounds", 0.2), ("style.bass.note_beats", "Bass: beats a note lasts", 0.75),
    ("style.bass.moves_per_bar", "Bass: changes of note per bar", 1),
    ("style.tones.dip_db", "Tones: how far they fall inside a bar (dB)", 5), ("style.tones.fall_db", "Tones: how fast a hit dies (dB in an eighth)", 4),
    ("style.light.start_hz", "Top of the tones at the start (Hz)", 600), ("style.light.drop_hz", "Top of the tones in the drop (Hz)", 1200), ("style.light.opens_octaves", "How far it opens before the first drop (octaves)", 0.7),
    ("style.space.wide_low_db", "Width of the bass (dB)", 5), ("style.space.wide_mid_db", "Width of the middle (dB)", 3), ("style.space.wide_high_db", "Width of the highs (dB)", 3), ("style.space.tail_db", "What is left after a snare (dB)", 5),
    ("style.tension.highs_climb_db", "Climb of the highs into a drop (dB)", 4), ("style.tension.bars_without_lows", "Bars without lows before a drop", 1.5), ("style.tension.change_every_bars", "Bars between one change of layers and the next", 2),
]
