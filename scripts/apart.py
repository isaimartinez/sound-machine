"""Takes one finished song apart: the four parts that htdemucs separates, the drums split again, and the hits, notes,
chords, bars and sections that can be estimated. `sm apart` runs this and makes the page. Method and proof: docs/take-apart.md.

  apart.py song.mp3 --out out/apart/ref-1     writes a WAV for each row, and apart.json
      --voice also writes two files to use in another program: the voice alone, and the song without it
      --not-voice 1-10,94-103 moves the voice of those bars to the rest, because nobody sings there; the folder remembers it
      --bar-at 68.07 says that a bar begins at that second, when the bar line came out wrong; the folder remembers it too

Two kinds of row, and the page says which is which: `separated` is what the model gives; `split` is our own division and is less
certain: of the drums, by hits and by bands, and of the rest, by following the note of the tune. The rows of each add up to the
separated part, sample by sample.
Everything is an estimate. It runs on the CPU and never downloads the model. The folder is private study: it stays in out/.
Run it with .engines/demucs/venv/bin/python after `. .engines/env.sh`.
"""
import argparse, hashlib, json, os, re, subprocess, sys
from pathlib import Path

os.environ.setdefault("HF_HUB_OFFLINE", "1")  # the weights are on disk, or it stops: nothing is downloaded without asking

import numpy as np
from scipy.ndimage import binary_closing, binary_opening, maximum_filter1d, median_filter, minimum_filter1d, percentile_filter, uniform_filter1d
from scipy.signal import butter, find_peaks, istft, resample_poly, sosfiltfilt, stft

import grade, style, taste
from detect_hits import find, level, place_kick, snares
from taste import HOP, NOTES, RATE, db

SIZE, STEP = 2048, 512  # of the spectra that split the drums
WIDE, HOP_WIDE = 4096, 1024  # of those that take the tune out of the chords
LOWEST, NOTE_COUNT = 52, 48  # the notes that a tune may have, as MIDI numbers
CHORD_LOWEST, CHORD_COUNT = 45, 52  # and those of the chords
TAIL = 24  # frames (0.28 s) that the sound of one hit may last
DRUMS = ("kick", "low", "snare", "hats")  # low: another low drum, only when there is one
EMPTY = -30  # dB under the whole song: a part this quiet may be only what leaks from the others. Measured, see the docs


# ---- Drums

def bands(count=110):
    """Triangles that share out the bins of a spectrum, narrow in the lows and wide in the highs. Each bin adds up to 1."""
    hz = np.fft.rfftfreq(SIZE, 1 / RATE)
    scale = lambda f: np.log2(1 + f / 150)
    at = scale(hz) / scale(hz[-1]) * (count - 1)
    low = np.minimum(at.astype(int), count - 2)
    out = np.zeros((count, len(hz)), "float32")
    out[low, np.arange(len(hz))] = 1 - (at - low)
    out[low + 1, np.arange(len(hz))] += at - low
    return out


def ticks(drums, kicks, claps):
    """When something high sounds: hi-hats, cymbals, shakers. The click of a kick or a snare is high too, so on top of one
    of those it only counts when the highs are clearly louder than that drum gives by itself."""
    highs = level(sosfiltfilt(butter(4, 7000, "highpass", fs=RATE, output="sos"), drums), RATE, window=0.006)
    log = 20 * np.log10(np.maximum(highs, highs.max() * 0.005) + 1e-12)
    rise = np.zeros(len(log))
    rise[8:-8] = np.maximum(log[16:] - log[:-16], 0)
    peaks, _ = find_peaks(rise, height=5, distance=45)
    after = lambda p: float(log[p: p + 25].max()) if p < len(log) else -200.0
    loud = np.array([after(p) for p in peaks])
    if not len(peaks):
        return []
    usual = np.percentile(loud, 90)
    out = []
    for others, extra in ((np.array(kicks), 3), (np.array(claps), 4)):
        near = [after(int(t * 1000)) for t in others]
        out.append((others, np.percentile(near, 25) + extra if len(near) else 0))
    kept = []
    for p, v in zip(peaks, loud):
        covered = any(len(o) and np.abs(o * 1000 - p).min() < 25 and v < least for o, least in out)
        if v > usual - 26 and not covered:
            kept.append(round(max(p - 5, 0) / 1000, 3))
    return kept


def low_drums(drums, kicks):
    """Kicks, and the hits of another low drum: at least 8 that sound a third or more above the usual pitch of the kicks."""
    size, wide = int(0.18 * RATE), 16384
    freqs = np.fft.rfftfreq(wide, 1 / RATE)
    low = (freqs > 30) & (freqs < 200)
    pieces = [drums[int((t + 0.02) * RATE):][:size] for t in kicks]
    pitch = np.array([freqs[low][np.abs(np.fft.rfft(p * np.hanning(len(p)), wide))[low].argmax()] for p in pieces])
    above = pitch > 1.3 * np.median(pitch) if len(pitch) else pitch > 0
    if above.sum() < 8:
        return list(kicks), []
    return [t for t, a in zip(kicks, above) if not a], [t for t, a in zip(kicks, above) if a]


def two_kinds(shapes):
    """The hits of one drum in at most two groups that sound alike, without chance: from the two that differ most."""
    unit = shapes / (np.linalg.norm(shapes, axis=1, keepdims=True) + 1e-9)
    first = int(np.argmin(unit @ unit.mean(0)))
    second = int(np.argmin(unit @ unit[first]))
    middle = unit[[first, second]]
    for _ in range(12):
        of = np.argmax(unit @ middle.T, 1)
        if len(set(of)) < 2:
            return np.zeros(len(unit), int)
        middle = np.stack([unit[of == k].mean(0) for k in (0, 1)])
        middle /= np.linalg.norm(middle, axis=1, keepdims=True) + 1e-9
    return of if min(np.bincount(of, minlength=2)) >= 4 and float(middle[0] @ middle[1]) < 0.9 else np.zeros(len(unit), int)


def split_drums(drums, hits, rounds=30):
    """Kick, another low drum, snare, hats and the rest of the drums. Each drum has one or two sounds (a spectrum that changes along TAIL),
    placed only where its hits are; what no hit explains is the rest. Together they add up to the drums."""
    shares = bands()
    _, _, z = stft(drums, RATE, nperseg=SIZE, noverlap=SIZE - STEP, boundary="zeros")
    size = np.abs(z).astype("float32")
    v = shares @ size
    frames = v.shape[1]
    padded = np.pad(v, ((0, 0), (0, TAIL)))
    sounds, plays, owner = [], [], []
    names = [name for name in DRUMS if name in hits]
    places = {name: np.unique(np.clip(np.round(np.array(hits[name]) * RATE / STEP).astype(int), 0, frames - 1)) for name in names if len(hits[name])}
    crowd = {name: np.min([np.abs(at[:, None] - other).min(1) for k, other in places.items() if k != name] or [np.full(len(at), 99)], 0) for name, at in places.items()}
    left = padded.copy()  # what the drums already learnt do not explain
    # First the drum that sounds alone most often: from those moments, its sound is learnt with nothing on top.
    for name in sorted(places, key=lambda k: -min((crowd[k] > 3).sum(), 20)):
        at = places[name]
        clean = at[crowd[name] > 3] if (crowd[name] > 3).sum() >= 4 else at
        pieces = np.stack([left[:, a: a + TAIL] for a in clean])
        kind = two_kinds(pieces[:, :, :10].reshape(len(clean), -1))
        shapes = [np.median(pieces[kind == k], 0) + 1e-6 for k in sorted(set(kind))]
        unit = [s[:, :10].ravel() / np.linalg.norm(s[:, :10]) for s in shapes]
        near = np.array([int(np.argmax([left[:, a: a + 10].ravel() @ u for u in unit])) for a in at])
        for k, shape in enumerate(shapes):
            h = np.zeros(frames, "float32")
            h[at[near == k]] = 1
            sounds.append(shape)
            plays.append(np.maximum(h, 0.3 * maximum_filter1d(h, 3)))  # a hit can start one frame before or after
            owner.append(name)
        for a, k in zip(at, near):
            left[:, a: a + TAIL] = np.maximum(left[:, a: a + TAIL] - shapes[k], 0)
    empty = np.zeros_like(v)
    made = {name: empty.copy() for name in names}
    if sounds:
        w, h = np.stack(sounds), np.stack(plays)  # sounds, bands, tail / sounds, frames
        shift = lambda x, n: np.pad(x, [(0, 0)] * (x.ndim - 1) + [(n, 0)])[..., : x.shape[-1]]
        back = lambda x, n: np.pad(x, [(0, 0)] * (x.ndim - 1) + [(0, n)])[..., n:]
        each = lambda: [sum(w[k, :, n: n + 1] * shift(h[k], n) for n in range(TAIL)) for k in range(len(w))]
        for _ in range(rounds):
            total = sum(each()) + 1e-6
            # What the model cannot explain belongs to other drums: it must not pull the sounds towards itself.
            ratio = np.minimum(v / total, 3)
            up = np.stack([sum(w[k, :, n] @ back(ratio, n) for n in range(TAIL)) for k in range(len(w))])
            h = h * up / (w.sum((1, 2))[:, None] + 1e-6)
            total = sum(each()) + 1e-6
            ratio = np.minimum(v / total, 3)
            for n in range(TAIL):
                moved = shift(h, n)
                w[:, :, n] *= (ratio @ moved.T).T / (moved.sum(1)[:, None] + 1e-6)
        for name, part in zip(owner, each()):
            made[name] += part
    rest = np.maximum(v - sum(made.values()), 0)
    total = sum(p ** 2 for p in made.values()) + rest ** 2 + 1e-12
    out = {}
    for name in names:
        mask = (made[name] ** 2 / total).T @ (shares / (shares.sum(0) + 1e-9))
        _, x = istft(z * mask.T, RATE, nperseg=SIZE, noverlap=SIZE - STEP, boundary=True)
        out[name] = np.pad(x, (0, max(len(drums) - len(x), 0)))[: len(drums)].astype("float32")
    out["percussion"] = drums - sum(out.values())
    return out


# ---- Notes

def bass_notes(bass, jump=5):
    """The notes of the bass: { t, d, note, force }. A new note starts when the pitch moves or the level jumps."""
    tune, sure = style.pitch(bass)
    loud = 20 * np.log10(level(bass, RATE, window=0.02)[::10] + 1e-7)
    n = min(len(tune), len(loud))
    tune, sure, loud = median_filter(tune[:n], 7), sure[:n], loud[:n]
    usual = np.percentile(loud, 90)
    on = (loud > usual - 20) & (median_filter(sure, 5) > 0.55)
    rise = np.zeros(n)
    rise[3:-1] = loud[4:] - loud[:-4]
    jumps, _ = find_peaks(rise, height=jump, distance=7)
    cuts = np.zeros(n, bool)
    cuts[jumps] = True
    near = np.round(tune)
    out = []
    for a, b in style.runs(on):
        start = a
        for i in range(a + 1, b + 1):
            moved = i < b and i + 5 <= b and abs(np.median(tune[i: i + 5]) - np.median(tune[start: i])) > 0.7 and near[i] != near[i - 1]
            if i == b or cuts[i] and i - start >= 5 or moved and i - start >= 5:
                if i - start >= 6:
                    out.append((start, i, float(np.median(tune[start + min(2, (i - start) // 3): i])), float(loud[start: i].max())))
                start = i
    if not out:
        return []
    top = max(o[3] for o in out)
    return [{"t": round(a / 100, 3), "d": round((b - a) / 100, 3), "note": int(round(p)), "force": round(float(10 ** ((l - top) / 40)), 2)} for a, b, p, l in out]


def phrases(voice, whole):
    """The stretches where the voice part sounds, joined over the breaths."""
    env = uniform_filter1d(db(uniform_filter1d(voice.astype("float64") ** 2, 2048)[::HOP]), 5)
    song = db(np.percentile(uniform_filter1d(whole.astype("float64") ** 2, 2048)[::HOP], 75))
    on = env > max(np.percentile(env, 95) - 22, song - 32)
    out = []
    for a, b in style.runs(on):
        if out and a - out[-1][1] < 25:
            out[-1][1] = b
        else:
            out.append([a, b])
    # 24 dB or more under everything that sounds with it, it is what the model left there of the others
    power = lambda x, a, b: float((x[a * HOP: b * HOP].astype("float64") ** 2).mean()) + 1e-12
    return [{"t": round(a / 100, 3), "d": round((b - a) / 100, 3), "force": 1} for a, b in out
            if b - a >= 15 and db(power(voice, a, b)) - db(power(whole, a, b)) > -24]


def no_voice(stems, first, bpm, bars):
    """The voice part of these bars goes to the rest: the owner says that nobody sings there. A model takes some synths for a voice."""
    fade, keep = int(0.02 * RATE), np.ones(stems["vocals"].shape[1], "float32")
    at = lambda b: int(max(first + (b - 1) * 240 / bpm, 0) * RATE)
    for a, b in bars:
        keep[at(a): at(b + 1)] = 0
    keep = uniform_filter1d(keep, fade)
    return stems | {"vocals": stems["vocals"] * keep, "other": stems["other"] + stems["vocals"] * (1 - keep)}


# ---- The tune

def even(size, seconds=4, most=12):
    """Each passage against its own loudness, so that a soft one is heard like a loud one, also right before a loud one: of the
    seconds before and after, the softer ones count. At most `most` times louder."""
    loud = uniform_filter1d(size.sum(0), 5)
    k = max(int(seconds * RATE / HOP_WIDE / 8), 3) | 1
    before, after = (percentile_filter(loud[::8], 90, size=k, origin=side * (k // 2)) for side in (1, -1))
    around = np.interp(np.arange(len(loud)), np.arange(len(before)) * 8, np.minimum(before, after))
    around = np.maximum(around, uniform_filter1d(loud, int(0.5 * RATE / HOP_WIDE)))
    return size / np.maximum(around, np.percentile(loud, 95) / most + 1e-9)


def moving(size, seconds=1):
    """What is over the usual level of each frequency in the second around it: notes that come and go, without the pad that stays."""
    slow = uniform_filter1d(size, 4, axis=1)[:, ::4]
    stays = np.repeat(median_filter(slow, (1, int(seconds * RATE / HOP_WIDE / 4) | 1)), 4, axis=1)[:, : size.shape[1]]
    return np.maximum(size - stays, 0)


def heard(size, lowest=LOWEST, count=NOTE_COUNT):
    """How clearly each note is heard in each frame, by itself and by its overtones."""
    log = np.log1p(50 * size / (np.percentile(size.max(0), 90) + 1e-9))
    log = np.maximum(log - uniform_filter1d(log, 31, axis=0), 0)
    out = np.zeros((count, size.shape[1]), "float32")
    for n in range(count):
        for k in range(1, 7):
            i = 440 * 2 ** ((n + lowest - 69) / 12) * k * WIDE / RATE
            out[n] += 0.8 ** (k - 1) * log[int(i - 0.5): int(i + 1.5) + 1].max(0)
    return out


def clearness(size, *notes):
    size = even(size)
    return heard(size, *notes) + 0.25 * heard(moving(size), *notes)


def follow(clear, lowest=LOWEST):
    """The note of the tune in each frame, as a MIDI number, and how clear it is. The line prefers to stay or to move little."""
    notes = np.arange(len(clear))
    cost = np.minimum(np.abs(notes[:, None] - notes), 6) * 0.1 * clear.max(0).mean()
    score, back = clear[:, 0].copy(), np.zeros(clear.shape, int)
    for i in range(1, clear.shape[1]):
        ways = score - cost
        back[:, i] = ways.argmax(1)
        score = ways.max(1) + clear[:, i]
    line = np.zeros(clear.shape[1], int)
    line[-1] = score.argmax()
    for i in range(len(line) - 1, 0, -1):
        line[i - 1] = back[line[i], i]
    clear = clear[line, np.arange(len(line))]
    return line + lowest, clear / (np.percentile(clear, 80) + 1e-9)


def follow_two(clear):
    """Two lines at once, the upper and the lower, each preferring to stay or to move little, and how clear each one is. They are never
    the same note, nor one an overtone of the other: that would be one sound counted twice."""
    seen = clear[:, : clear.shape[1] // 2 * 2].reshape(NOTE_COUNT, -1, 2).mean(2)  # every other frame, which is enough
    notes, count = np.arange(NOTE_COUNT), seen.shape[1]
    cost = (np.minimum(np.abs(notes[:, None] - notes), 12) * 0.1 * seen.max(0).mean()).astype("float32")
    apart = notes[:, None] - notes
    never = (apart <= 2) | np.isin(apart, (12, 19, 24, 28, 31))
    score = np.where(never, -1e9, seen[:, None, 0] + seen[None, :, 0]).astype("float32")
    ups, lows = np.zeros((2, count, NOTE_COUNT, NOTE_COUNT), "uint8")
    for i in range(1, count):
        ways = score[:, None, :] - cost[:, :, None]
        ups[i] = ways.argmax(0)
        ways = ways.max(0)[:, None, :] - cost[None]
        lows[i] = ways.argmax(2)
        score = np.where(never, -1e9, ways.max(2) + seen[:, None, i] + seen[None, :, i])
    up, low = np.unravel_index(score.argmax(), score.shape)
    path = [(up, low)]
    for i in range(count - 1, 0, -1):
        low = lows[i, up, low]
        up = ups[i, up, low]
        path.append((up, low))
    both = np.pad(np.repeat(np.array(path[::-1], int).T, 2, axis=1), ((0, 0), (0, clear.shape[1] - 2 * count)), mode="edge")
    usual = np.percentile(clear.max(0), 80) + 1e-9
    return [(line + LOWEST, clear[line, np.arange(len(line))] / usual) for line in both]


def same_note(line):
    """From where to where a line stays on each note."""
    cuts = np.flatnonzero(np.diff(line)) + 1
    return list(zip([0, *cuts], [*cuts, len(line)]))


def where_two(line, clear, pair):
    """Where two tunes sound at once. Followed as one, they show as a line that leaps ten semitones or more all the time: once in
    0.6 s, and near there once in 1.2 s. When that is a quarter of the song, and 20 s, two lines are looked for in all of it."""
    second = RATE / HOP_WIDE
    held = [(a, b) for a, b in same_note(line) if b - a >= 4 and clear[a:b].max() > 0.5]
    leaps = np.zeros(len(line))
    for (a, b), (c, _) in zip(held, held[1:]):
        leaps[c] = abs(int(line[c]) - int(line[a])) >= 10 and c - b < 0.5 * second
    often = uniform_filter1d(leaps, int(4 * second) | 1) * second
    two = np.zeros(len(line), bool)
    for a, b in style.runs(binary_closing(often > 0.8, np.ones(int(2 * second)))):
        two[a:b] = b - a >= 3 * second and often[a:b].max() > 1.7
    if two.sum() >= max(20 * second, len(line) / 4):
        also = uniform_filter1d(np.minimum(pair[0][1], pair[1][1]), int(2 * second) | 1) > 0.4
        two = binary_opening(binary_closing(two | also, np.ones(int(2 * second))), np.ones(int(3 * second)))
    return two


def leads(seen, line, least=1.35):
    """Where the note of the line is a tune and not the top or the root of a chord: it is heard `least` times as clearly as any other note
    that is not beside it or one of its overtones, and it is not nine semitones or more under the others that lead within 4 s."""
    notes, at = np.arange(NOTE_COUNT)[:, None] + LOWEST, np.arange(len(line))
    others = np.where(np.isin(np.abs(notes - line), (0, 1, 2, 12, 19, 24)), 0, seen).max(0)
    over, out = seen[line - LOWEST, at] / (others + 1e-9), np.zeros(len(line), bool)
    found = [(a, b) for a, b in same_note(line) if b - a >= 4 and np.median(over[a:b]) >= least]
    for a, b in found:
        near = np.concatenate([line[c:d] for c, d in found if c < b + 4 * RATE / HOP_WIDE and d > a - 4 * RATE / HOP_WIDE])
        out[a:b] = np.median(near) - line[a] < 9
    return out


def lowest_tone(x, a, b):
    """The pitch that is loudest from 45 to 53.5 between two frames, read finely. Down there the overtones of a long note confuse."""
    from_, long = max(a * HOP_WIDE, 0), max((b - a) * HOP_WIDE, int(0.2 * RATE))
    piece = x[from_: from_ + long]
    size, pitch = np.abs(np.fft.rfft(piece * np.hanning(len(piece)), 1 << 17)), 69 + 12 * np.log2(np.maximum(np.fft.rfftfreq(1 << 17, 1 / RATE), 1) / 440)
    use = (pitch > 45) & (pitch < 53.5)
    return int(round(pitch[use][size[use].argmax()]))


def where_held(x, size):
    """Where one long note sounds over an arpeggio, as horns do: two tunes that a leap does not give away, because they are close. What
    stays for half a second is followed apart from what comes and goes. Gives where, both lines, and the level of the long one.
    One note has to be most of what stays, or it is a chord; and the notes that move, a good part of what moves, or it is a leftover."""
    second, notes = RATE / HOP_WIDE, (CHORD_LOWEST, LOWEST + NOTE_COUNT - CHORD_LOWEST)
    around = lambda x, s: uniform_filter1d(np.asarray(x, "float64"), int(s * second) | 1)
    moves = moving(size, 0.5)
    stays = size - moves
    long, sure = follow(clearness(stays, *notes), CHORD_LOWEST)
    spans = same_note(long)
    for (_, b), (c, d), (e, _) in zip(spans, spans[1:], spans[2:]):  # a note of the arpeggio does not break the long one
        if long[b - 1] == long[e] and d - c < 0.5 * second:
            long[c:d] = long[e]
    lasts = np.zeros(len(long), bool)
    for a, b in same_note(long):
        lasts[a:b] = b - a >= 0.8 * second and sure[a:b].mean() > 0.7
    clear = clearness(moves, *notes)
    same = np.isin(np.abs(np.arange(len(clear))[:, None] + CHORD_LOWEST - long), (0, 1, 12, 19, 24))
    quick, seen = follow(clear * np.where(lasts & same, 0.3, 1), CHORD_LOWEST)  # the pulse of the long note is not another one
    starts = np.zeros(len(quick))
    for a, b in same_note(quick):
        starts[a] = 4 <= b - a < 0.45 * second and seen[a:b].max() > 0.6
        if b - a >= 4 and quick[a] <= 52:
            quick[a:b] = lowest_tone(x, a, b)
    power, held, played = lambda x: around((x[8:700] ** 2).sum(0), 2) + 1e-9, own(stays, long), own(moves, quick)
    on = (around(lasts, 2) > 0.5) & (around(held, 1) > around(played, 1)) & (around(starts, 2) * second > 2.5)
    two = np.zeros(len(on), bool)
    for a, b in style.runs(binary_opening(binary_closing(on, np.ones(int(1.5 * second))), np.ones(int(1.5 * second)))):
        two[a:b] = np.median((around(held, 2) / power(stays))[a:b]) > 0.75 and np.median((around(played, 2) / power(moves))[a:b]) > 0.4
    return two, [(long, sure), (quick, 0.8 * seen)], held  # less sure of what is under another


def own(size, line, overtones=8):
    """The energy of the note of the line and its overtones, in each frame."""
    at, out = np.arange(len(line)), np.zeros(len(line))
    for k in range(1, overtones + 1):
        i = np.clip((440 * 2 ** ((line - 69) / 12) * k * WIDE / RATE).round().astype(int), 1, len(size) - 2)
        out += size[i - 1, at] ** 2 + size[i, at] ** 2 + size[i + 1, at] ** 2
    return out


def comb(pitch, note):
    """The place of a note and its overtones in the spectrum."""
    out = np.zeros(len(pitch))
    for k in range(1, 25):
        if 440 * 2 ** ((note - 69) / 12) * k < 16000:
            out = np.maximum(out, np.exp(-0.5 * ((pitch - note - 12 * np.log2(k)) / 0.4) ** 2))
    return out


PITCH = 69 + 12 * np.log2(np.maximum(np.fft.rfftfreq(WIDE, 1 / RATE), 20) / 440)


def tails(loud, fall=6, seconds=2):
    """Where nothing new sounds: the level only goes down, and it is `fall` dB or more under what sounded in the seconds before."""
    db = 10 * np.log10(uniform_filter1d(loud, 5) + 1e-12)
    k, near = int(seconds * RATE / HOP_WIDE), int(0.35 * RATE / HOP_WIDE)
    before = maximum_filter1d(db, k, origin=(k - 1) // 2)
    risen = maximum_filter1d(db - minimum_filter1d(db, near, origin=(near - 1) // 2), 2 * near + 1)
    return (before - db > fall) & (risen < 3)


def strokes(level, a, b, dip=4):
    """Where the same note is played again: its level has gone down `dip` dB or more and comes back as much."""
    db, cuts = 10 * np.log10(uniform_filter1d(level, 3)[a:b] + 1e-12), [a]
    top = low = db[0] if b > a else 0
    where = 0
    for i, v in enumerate(db):
        if v < low:
            low, where = v, i
        if top - low >= dip and v - low >= dip and where - (cuts[-1] - a) >= 4 and b - a - where >= 4:
            cuts.append(a + where)
            top = low = v
        top = max(top, v)
        if v == top:
            low = v
    return list(zip(cuts, cuts[1:] + [b]))


def split_tune(x):
    """The tune, a second one where two sound at once, the rest, and the notes of both. In each frame a tune gets the bins around its
    note and its overtones. Of two, the first is the upper one, so that they do not change places."""
    _, _, z = stft(x, RATE, nperseg=WIDE, noverlap=WIDE - HOP_WIDE, boundary="zeros")
    size = np.abs(z).astype("float32")
    seen = clearness(size)
    line, clear = follow(seen)
    pair = follow_two(seen)
    two = where_two(line, clear, pair)
    held, apart, calm = where_held(x, size)  # the long note is the main one there, and the arpeggio the second
    pair = [tuple(np.where(held, a, b) for a, b in zip(*both)) for both in zip(apart, pair)]
    mixed, two = two & ~held, two | held
    second = int(2 * RATE / HOP_WIDE)
    up, low = (two & binary_opening(uniform_filter1d(gate(size, *of, two, least)[0].astype("float32"), second) > 0.3, np.ones(second // 2)) if two.any() else two
               for of, least in ((pair[0], 0.2), (pair[1], 0.08)))
    two = up & low
    # Where only one of them really sounds, it takes turns with the chords, and those are not the tune.
    clear = np.where(mixed & ~leads(seen, line), 0, clear)
    alone = held & ~two
    pick = lambda k: np.select([two, alone & up, alone & low], [pair[0][k], pair[0][k], pair[1][k]], (line, clear)[k])
    tune, notes, mask = tune_of(z, size, pick(0), pick(1), np.ones(len(two), bool), 0.2, len(x), np.where(held & up, calm, 0))
    second, others, _ = tune_of(z * (1 - mask), size, *pair[1], two, 0.08, len(x)) if two.any() else (np.zeros_like(tune), [], None)
    return tune, second, x - tune - second, notes, others


def gate(size, line, clear, where, least):
    """Where a line that has been followed is really heard, and its level. `least` is its share of what sounds."""
    sounds, level = uniform_filter1d(size.sum(0), 5), own(size, line)
    share = uniform_filter1d(level / ((size[8:700] ** 2).sum(0) + 1e-12), 9)  # of what sounds, how much is the line
    on = where & (clear > 0.35) & (share > least) & (even(size).sum(0) > 0.05) & (sounds > np.percentile(sounds, 95) / 100) & ~tails((size ** 2).sum(0))
    whole = [part for a, b in style.runs(on) for part in np.split(np.arange(a, b), np.flatnonzero(np.diff(line[a:b])) + 1)]
    sure = np.zeros(len(on))
    for part in whole:
        sure[part] = clear[part].max() >= 0.7
    near = maximum_filter1d(sure, 2 * int(0.3 * RATE / HOP_WIDE) + 1)
    for part in whole:  # a doubtful note stays beside a clear one. Alone, it is what is left of a chord that dies away
        on[part] = near[part].any() and (clear[part].max() >= 0.6 or (share[part].max() >= 0.5 and clear[part].max() >= 0.42))
    return on, level


def tune_of(z, size, line, clear, where, least, length, calm=0):
    """The audio and the notes of a line that has been followed, and what it takes of the spectrum. `calm` is its level where another
    one plays over it, which would cut it in pieces."""
    on, level = gate(size, line, clear, where, least)
    level = np.where(calm, calm, level)
    mask = np.zeros(size.shape, "float32")
    for note in np.unique(line):
        mask[:, (line == note) & on] = comb(PITCH, note)[:, None]
    _, y = istft(z * mask, RATE, nperseg=WIDE, noverlap=WIDE - HOP_WIDE, boundary=True)
    tune = np.pad(y, (0, max(length - len(y), 0)))[:length].astype("float32")
    step, notes, top = HOP_WIDE / RATE, [], np.sqrt(np.percentile(level[on], 95)) + 1e-9 if on.any() else 1
    for a, b in style.runs(on):
        for part in np.split(np.arange(a, b), np.flatnonzero(np.diff(line[a:b])) + 1):
            for i, j in strokes(level, part[0], part[-1] + 1):
                if j - i >= 4:  # 0.09 s: less is a slide
                    notes.append({"t": round(float(i * step), 3), "d": round(float((j - i) * step), 3), "note": int(line[i]), "force": round(float(min(np.sqrt(level[i:j].mean()) / top, 1)), 2)})
    return tune, notes, mask


def split_back(rest, notes, line):
    """The chords, the background, and what the tune still gets: together they are `rest`. What stands out of the frequencies around
    it goes to the notes, and what is spread, to the background: air, noise, the tail of a reverb. Where only the tune plays, what
    stands out is its shine."""
    _, _, z = stft(rest, RATE, nperseg=WIDE, noverlap=WIDE - HOP_WIDE, boundary="zeros")
    size, mask = np.abs(z).astype("float32"), np.zeros(z.shape, "float32")
    spread = np.repeat(uniform_filter1d(median_filter(size[:, ::4], (25, 1)), 2, axis=1), 4, axis=1)[:, : size.shape[1]]
    spread = np.minimum(2 * spread / (size + 1e-9), 1) ** 2
    plays, alone = np.zeros(size.shape[1], "float32"), np.zeros(size.shape[1], "float32")
    frames = lambda h: slice(int(h["t"] * RATE / HOP_WIDE), int((h["t"] + h["d"]) * RATE / HOP_WIDE) + 1)
    for h in notes:
        mask[:, frames(h)] = np.maximum(mask[:, frames(h)], comb(PITCH, h["note"])[:, None])
        plays[frames(h)] = 1
    for h in line:
        alone[frames(h)] = 1
    alone = uniform_filter1d(alone * (1 - plays), 3)
    mask = np.maximum(uniform_filter1d(mask, 3, axis=1), (1 - spread) * uniform_filter1d(plays, 3))
    parts = []
    for m in (mask, (1 - np.maximum(mask, spread)) * alone):
        _, y = istft(z * m, RATE, nperseg=WIDE, noverlap=WIDE - HOP_WIDE, boundary=True)
        parts.append(np.pad(y, (0, max(len(rest) - len(y), 0)))[: len(rest)].astype("float32"))
    chords, shine = parts
    return chords, rest - chords - shine, shine


# ---- The notes of everything that is neither drums, bass nor voice

def chord_notes(x, line, least=0.42):
    """All the notes that sound at once, chords and arpeggios. Each note is one sound that never changes, itself and its overtones, each
    softer than the one before; the spectrum is explained as a sum of them. A note counts when it has `least` of the loudest of its
    moment. Those of the line that has its own row are left out."""
    hz, _, z = stft(x, RATE, nperseg=WIDE, noverlap=WIDE - HOP_WIDE, boundary="zeros")
    use = (hz > 90) & (hz < 7000)
    hz, size = hz[use], np.abs(z[use]).astype("float32")
    sounds = np.zeros((len(hz), CHORD_COUNT), "float32")
    for n in range(CHORD_COUNT):
        for k in range(1, 25):
            f = k * 440 * 2 ** ((n + CHORD_LOWEST - 69) / 12)
            if f < 7000:
                sounds[:, n] += np.exp(-0.5 * ((hz - f) / max(hz[1] - hz[0], 0.006 * f)) ** 2) / k / np.sqrt(1 + (f / 2500) ** 4)
        sounds[:, n] /= sounds[:, n].sum()
    whole = size.sum(0)
    size = even(size)
    flat = size ** 0.8  # the loud ones do not hide the soft ones
    plays = np.full((CHORD_COUNT, size.shape[1]), flat.sum(0).mean() / CHORD_COUNT, "float32")
    for _ in range(50):
        plays *= sounds.T @ (flat / (sounds @ plays + 1e-6))
    plays = median_filter(plays, (1, 5))
    top = plays.max(0)
    on = (plays > least * np.maximum(top, 0.3 * np.percentile(top, 90))) & (whole > np.percentile(whole, 95) / 100) & ~tails(whole ** 2)
    on |= binary_closing(on, np.ones((1, 7)))  # a kick that ducks the chord does not end it
    step, loudest, out = HOP_WIDE / RATE, np.percentile(plays[on], 95) if on.any() else 1, []
    for n in range(CHORD_COUNT):
        for a, b in style.runs(on[n]):
            t, d, note = a * step, (b - a) * step, n + CHORD_LOWEST
            covered = sum(max(0, min(t + d, h["t"] + h["d"]) - max(t, h["t"])) for h in line if h["note"] == note)
            if b - a >= 4 and covered < d / 2:
                out.append({"t": round(float(t), 3), "d": round(float(d), 3), "note": note, "force": round(float(min(plays[n, a:b].mean() / loudest, 1)), 2)})
    return without_dots(sorted(out, key=lambda h: (h["t"], h["note"])))


def without_dots(notes, short=0.13, soft=0.4):
    """Without the very short notes that come two or more at once, which are the attack of a sound and no chord, or that are soft."""
    brief = [h for h in notes if h["d"] < short]
    return [h for h in notes if h["d"] >= short or (h["force"] >= soft and sum(abs(k["t"] - h["t"]) < 0.05 for k in brief) < 2)]


# ---- Chords

def chords(tones, bass, edges):
    """The major or minor chord that fits best between each pair of edges (frames), or None. The bass leans on the root."""
    major, minor = np.zeros(12), np.zeros(12)
    major[[0, 4, 7]], minor[[0, 3, 7]] = 1, 1
    shapes = np.stack([np.roll(s, r) for s in (major, minor) for r in range(12)])
    shapes = shapes - shapes.mean(1, keepdims=True)
    shapes /= np.linalg.norm(shapes, axis=1, keepdims=True)
    high, low = taste.by_bar(tones, edges), taste.by_bar(bass, edges)
    strong = high.sum(1) > 0.5
    high = high - high.mean(1, keepdims=True)
    high /= np.linalg.norm(high, axis=1, keepdims=True) + 1e-9
    fit = high @ shapes.T + 0.5 * np.concatenate([low, low], 1)
    # The best path: changing chord costs a little, so one odd beat does not make a chord.
    cost, best, back = 0.15, fit[0], []
    for row in fit[1:]:
        stay, jump = best, best.max() - cost
        back.append(np.where(stay >= jump, np.arange(24), int(best.argmax())))
        best = np.maximum(stay, jump) + row
    path = [int(best.argmax())]
    for step in reversed(back):
        path.append(int(step[path[-1]]))
    path.reverse()
    return [NOTES[p % 12] + ("m" if p >= 12 else "") if ok else None for p, ok in zip(path, strong)]


def settled(harmony, found):
    """A key and its relative have the same notes (C minor, Eb major). It is sure only when the chord of its home lasts half as long again as that of the other."""
    note, mode = harmony["key"].split()
    other = NOTES[(NOTES.index(note) + (3 if mode == "minor" else 9)) % 12]
    lasts = lambda name: sum(c["to"] - c["from"] for c in found if c["name"] == name)
    if 1.5 * lasts(other + ("m" if mode == "major" else "")) <= lasts(note + ("m" if mode == "minor" else "")):
        return harmony
    return harmony | {"sure": False, "runner_up": f"{other} {'major' if mode == 'minor' else 'minor'}"}


# ---- The song

def whole(folder, saved, sha):
    """Is this song separated here, with all its parts? To make room, somebody may delete them and leave the list of what there was."""
    return saved.get("sha256") == sha and all((folder / f"{n}.flac").exists() for n in saved["parts"])


def separated(file, folder):
    """The parts that the model gives, kept in the folder so that a second run does not separate again."""
    import soundfile as sf
    from demucs.pretrained import get_model
    audio, sha = taste.load(file), hashlib.sha256(Path(file).read_bytes()).hexdigest()
    kept = folder / "separated.json"
    before = json.loads(kept.read_text()) if kept.exists() else {}
    if not whole(folder, before, sha):
        stems = taste.separate(audio, get_model("htdemucs").eval(), "cpu")
        folder.mkdir(parents=True, exist_ok=True)
        keep(folder, stems, sha)
        by_hand = {k: before[k] for k in ("not_voice", "bar_at") if k in before and before["sha256"] == sha}
        kept.write_text(json.dumps(json.loads(kept.read_text()) | by_hand) + "\n")
    saved = json.loads(kept.read_text())
    return audio, {n: sf.read(folder / f"{n}.flac", dtype="float32", always_2d=True)[0].T * saved["scale"] for n in saved["parts"]}, sha


def keep(folder, stems, sha):
    """In FLAC of 24 bits, which takes less than half of a WAV with decimals. A part can go over 1, so the scale is written too."""
    import soundfile as sf
    scale = max(1.0, *(float(np.abs(x).max()) * 1.0001 for x in stems.values()))
    for name, x in stems.items():
        sf.write(folder / f"{name}.flac", x.T / scale, RATE, subtype="PCM_24")
    (folder / "separated.json").write_text(json.dumps({"sha256": sha, "model": "htdemucs", "parts": list(stems), "scale": scale}) + "\n")


# ---- The voice alone, and the song without it

def original(file):
    """The song as it is in its file, at its own rate."""
    rate = int(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=sample_rate", "-of", "csv=p=0", str(file)],
                              capture_output=True, check=True, text=True).stdout.split()[0].strip(","))
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(file), "-vn", "-ac", "2", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").reshape(-1, 2).T.copy(), rate


def fitted(x, rate, length):
    """A part at the rate and the length of the original, starting at the same sample."""
    if rate != RATE:
        x = resample_poly(x, rate, RATE, axis=1).astype("float32")
    return np.pad(x, ((0, 0), (0, max(length - x.shape[1], 0))))[:, :length]


def worst(errors, sings, count=5):
    """The seconds with the highest number among those where somebody sings, in order of time, with neighbours joined."""
    seconds = np.flatnonzero(sings[: len(errors)])
    out = []
    for i in sorted(seconds[np.argsort(errors[seconds])[::-1][:count]]):
        if out and i == out[-1][1]:
            out[-1][1] = int(i) + 1
        else:
            out.append([int(i), int(i) + 1])
    return out


def voice_files(file, folder, audio, stems, found):
    """The song without the voice is the original minus the voice, so the two files add up to the original. Why, and what stays of one
    in the other: docs/take-apart.md. Where they may sound worst is a guess: for the voice, where it is lowest against the song;
    for the song, where a second model hears another voice."""
    import soundfile as sf
    from demucs.pretrained import get_model
    song, rate = original(file)
    voice = fitted(stems["vocals"], rate, song.shape[1])
    without = song - voice
    scale = min(1.0, 0.999 / max(float(np.abs(voice).max()), float(np.abs(without).max())))
    names = {"voice": f"{folder.name}-voz.wav", "without": f"{folder.name}-sin-voz.wav"}
    sf.write(folder / names["voice"], voice.T * scale, rate, subtype="PCM_24")
    sf.write(folder / names["without"], without.T * scale, rate, subtype="PCM_24")
    power = lambda x: (x[:, : x.shape[1] // RATE * RATE].reshape(2, -1, RATE) ** 2).sum((0, 2)) + 1e-9
    other = taste.separate(audio, get_model("htdemucs_6s").eval(), "cpu")["vocals"]
    sings, rest = np.zeros(int(found["seconds"]) + 1, bool), power(audio - stems["vocals"])
    for phrase in next(r["hits"] for r in found["rows"] if r["name"] == "vocals"):
        sings[int(phrase["t"]): int(np.ceil(phrase["t"] + phrase["d"]))] = True
    return names | {"rate": rate, "gain_db": round(float(20 * np.log10(scale)), 2), "sings": round(float(sings.mean()), 2),
                    "worst_voice": worst(rest / power(stems["vocals"]), sings), "worst_without": worst(power(stems["vocals"] - other) / rest, sings)}


def grid(audio, stems, bar_at=None):
    """What taste.py says of the song, or why its bars cannot be trusted."""
    try:
        song = taste.read(audio, stems, "This song", lenient=True, bar_at=bar_at)
        return song, song["problems"]
    except SystemExit as stopped:  # no drums, or under four bars
        return None, [str(stopped).removeprefix("This song: ")]


def forced(times, x, low, high):
    """Marks for a drum: when, and how loud its band is there against its loudest."""
    if not len(times):
        return []
    env = level(sosfiltfilt(butter(4, [low, high], "bandpass", fs=RATE, output="sos"), x), RATE, window=0.01)
    loud = np.array([env[int(t * 1000): int(t * 1000) + 60].max(initial=1e-6) for t in times])
    return [{"t": round(float(t), 3), "d": 0.05, "force": round(float((v / loud.max()) ** 0.5), 2)} for t, v in zip(times, loud)]


def find_hits(drums):
    # Softer limits than detect_hits.py uses to cut a video: a loud snare under a ride was missed by 1 dB. Only the loud ones pass.
    kicks, claps = find(drums, RATE, 35, 110, 0.12, 0.3, place_kick), snares(drums, RATE, rise=14, highs=-16, softest=12)
    kicks = sorted({max(t, 0.0) for t in kicks})  # a kick on the first sample is placed a little before it
    own, low = low_drums(drums, kicks)
    return {"kick": own, "low": low, "snare": claps, "hats": ticks(drums, kicks, claps)}


def take(audio, stems, silent=(), bar_at=None):
    """Everything the page draws, and the audio of each row. In the bars of `silent` nobody sings, whatever the model says. A bar begins at `bar_at`."""
    song, problems = grid(audio, stems, bar_at)
    if bar_at is not None and problems:
        sys.exit("--bar-at needs a steady beat, and it could not be found.")
    if silent and problems:
        sys.exit("--not-voice needs the bars of the song, and they could not be found.")
    if silent:
        stems = no_voice(stems, song["first_bar_at"], song["tempo"]["bpm"], silent)
    mono = {k: v.mean(0) for k, v in stems.items()}
    whole = db((audio.mean(0) ** 2).mean())
    share = lambda x: round(float(db((x ** 2).mean()) - whole), 1)
    hits = find_hits(mono["drums"]) if share(mono["drums"]) > EMPTY else {k: [] for k in DRUMS}
    drums = split_drums(mono["drums"], hits)
    tonal = sum(v for k, v in mono.items() if k != "drums")
    rows = [
        {"name": "kick", "group": "drums", "kind": "split", "audio": drums["kick"], "hits": forced(hits["kick"], drums["kick"], 35, 150)},
        {"name": "low", "group": "drums", "kind": "split", "audio": drums["low"], "hits": forced(hits["low"], drums["low"], 35, 250)},
        {"name": "snare", "group": "drums", "kind": "split", "audio": drums["snare"], "hits": forced(hits["snare"], drums["snare"], 1000, 6000)},
        {"name": "hats", "group": "drums", "kind": "split", "audio": drums["hats"], "hits": forced(hits["hats"], drums["hats"], 6000, 16000)},
        {"name": "percussion", "group": "drums", "kind": "split", "audio": drums["percussion"], "hits": []},
        {"name": "bass", "group": "bass", "kind": "separated", "audio": mono["bass"], "hits": bass_notes(mono["bass"]) if share(mono["bass"]) > EMPTY else []},
        {"name": "vocals", "group": "voice", "kind": "separated", "audio": mono["vocals"], "hits": phrases(mono["vocals"], audio.mean(0)) if share(mono["vocals"]) > EMPTY else []},
    ]
    if share(mono["other"]) > EMPTY:
        tune, second, rest, notes, others = split_tune(mono["other"])
        played = chord_notes(mono["other"], notes + others)
        back, air, shine = split_back(rest, played, notes + others)
        rows += [{"name": "tune", "group": "other", "kind": "split", "audio": tune + shine, "hits": notes},
                 *([{"name": "second", "group": "other", "kind": "split", "audio": second, "hits": others}] if others else []),
                 {"name": "back", "group": "other", "kind": "split", "audio": back, "hits": played},
                 {"name": "air", "group": "other", "kind": "split", "audio": air, "hits": []}]
    else:
        rows.append({"name": "other", "group": "other", "kind": "separated", "audio": mono["other"], "hits": []})
    rows = [row for row in rows if row["name"] != "low" or row["hits"]]
    for row in rows:
        row["share_db"] = share(row["audio"])
        row["faint"] = row["share_db"] <= EMPTY
    seconds = audio.shape[1] / RATE
    tones, low = taste.chroma(tonal), taste.chroma(mono["bass"])
    out = {"seconds": round(seconds, 3), "problems": problems, "rows": rows, "not_voice": [list(b) for b in silent], "bar_at": bar_at}
    if problems:
        return out | {"bpm": None, "bar": None, "first": 0, "harmony": (song or {}).get("harmony") or taste.key_of(tones, low), "sections": [], "chords": []}
    bar, first = 240 / song["tempo"]["bpm"], song["first_bar_at"]
    edge = lambda b: 0.0 if b == 0 else round(seconds, 4) if b == song["bars"] else round(first + b * bar, 4)
    beats = np.arange(first * 100, (first + song["bars"] * bar) * 100 + 1, bar * 25)
    beats = np.clip(beats, 0, len(tones) - 1)
    named, found = chords(tones, low, beats), []
    for i, name in enumerate(named):
        if found and found[-1]["name"] == name:
            found[-1]["to"] = round(float(beats[i + 1]) / 100, 3)
        else:
            found.append({"name": name, "from": round(float(beats[i]) / 100, 3), "to": round(float(beats[i + 1]) / 100, 3)})
    song["harmony"] = settled(song["harmony"], found)
    return out | {"bpm": song["tempo"]["bpm"], "bar": round(bar, 6), "first": first, "harmony": song["harmony"], "chords": [c for c in found if c["name"]],
                  "sections": [{"name": p["kind"], "from": edge(p["from_bar"]), "to": edge(p["to_bar"])} for p in song["form"]["parts"]]}


def bars_of(text):
    """"1-10,94" is [[1, 10], [94, 94]], and "none" is []."""
    if text == "none":
        return []
    if not re.fullmatch(r"\d+(-\d+)?(,\d+(-\d+)?)*", text):
        sys.exit("--not-voice takes bars, as 1-10,94-103, or none.")
    pairs = [[int(n) for n in part.split("-")] for part in text.split(",")]
    return [[p[0], p[-1]] for p in pairs]


def second_of(text):
    """"68.07" is 68.07, and "none" is None."""
    if text == "none":
        return None
    if not re.fullmatch(r"\d+(\.\d+)?", text):
        sys.exit("--bar-at takes a second of the song, as 68.07, or none.")
    return float(text)


def main():
    import soundfile as sf
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("file")
    args.add_argument("--out", required=True)
    args.add_argument("--voice", action="store_true")
    args.add_argument("--not-voice", help="bars where nobody sings, as 1-10,94-103; kept for the next time, and none forgets them")
    args.add_argument("--bar-at", help="a second where a bar begins, when the bar line came out wrong; kept for the next time, and none forgets it")
    args = args.parse_args()
    folder = Path(args.out)
    audio, stems, sha = separated(args.file, folder)
    kept = json.loads((folder / "separated.json").read_text())
    if args.not_voice:
        kept["not_voice"] = bars_of(args.not_voice)
        (folder / "separated.json").write_text(json.dumps(kept) + "\n")
    if args.bar_at:
        kept["bar_at"] = second_of(args.bar_at)
        (folder / "separated.json").write_text(json.dumps(kept) + "\n")
    found = take(audio, stems, kept.get("not_voice", ()), kept.get("bar_at"))
    for row in found["rows"]:
        x = row.pop("audio")
        row["file"] = f"row-{row['name']}.wav"
        sf.write(folder / row["file"], np.stack([x, x], 1), RATE, subtype="FLOAT")
    if args.voice:
        stems = no_voice(stems, found["first"], found["bpm"], found["not_voice"]) if found["not_voice"] else stems
        found["voice"] = voice_files(args.file, folder, audio, stems, found)
    checked = grade.grade(args.file)
    quality = {"codec": checked["file"]["codec"], "kbps": checked["file"]["kbps"], "faults": [f"{grade.FAULTS[k][0]} ({why})" for k, why in checked["faults"].items()]}
    (folder / "apart.json").write_text(json.dumps({"version": 1, "source": "estimated", "sha256": sha, "quality": quality} | found, indent=1) + "\n")
    print(folder / "apart.json")


if __name__ == "__main__":
    main()
