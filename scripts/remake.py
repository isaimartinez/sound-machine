"""Measures a remake against its song, so that what is missing is found before the owner listens. Method: docs/remake-method.md.

  remake.py look ref-9                          reads the song BEFORE writing a note: who enters first, what rings, what slides, which bars
                                                come back, how the drums take turns. Writes look.json and look/*.png, eight bars in each
  remake.py again ref-9 1                       takes the sound of bar 1 (a bar where the main sound plays alone) and finds by its waveform every
                                                place where the same recording comes back: whole, cut, moved or pumped, and how loud
  remake.py under ref-9 19-24 [--row rest]      is the line of bars 19-24 already there before, soft and under the others? By its rhythm, band by band
  remake.py voices ref-9                        the separated voice in two: the main one and the second one
  remake.py check ref-9 [--parts parts]         every check of the method, ours against the song. Writes check.json and prints the worst of each
  remake.py bands ref-9 5-8 --row tune [--ours hook,pull] [--parts try]   while a sound is made: theirs and ours, by band and by sixteenth
  remake.py put ref-9 hook sung.wav             our audio (scripts/vowel.py) in the place of a component, and the mix again with it
  remake.py picture ref-9 12-19 [--row tune]    notes against time, the song on top and ours below: --row all, drums, bass, rest, voice, or a row
  remake.py keep ref-9 BEFORE --bars 10-11,36-51   are the approved bars still the same? BEFORE is a folder with the parts of the approved version

It says where to look, not whether something sounds good: only the ear of the owner says that. Bars count from 1. Everything stays in
out/remake/<id>/. Run it with .engines/demucs/venv/bin/python after `. .engines/env.sh`.
"""
import argparse, json, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import binary_closing, label, maximum_filter, maximum_filter1d, median_filter, uniform_filter, uniform_filter1d
from scipy.signal import butter, fftconvolve, istft, resample_poly, sosfiltfilt, stft

ROOT = Path(__file__).resolve().parent.parent
RATE = 44100
STEPS, FINE = 16, 32  # of a bar: a sixteenth, and half of one for the pictures
LOW, HIGH, PER = 28, 108, 3  # the notes of a picture, and how many lines each semitone has
NAMES = "C C# D D# E F F# G G# A A# B".split()
GROUPS = {"drums": ("kick", "low", "snare", "hats", "percussion"), "bass": ("bass",), "rest": ("tune", "second", "back", "air"), "voice": ("vocals",)}
STEMS = {"drums": "drums", "bass": "bass", "rest": "other", "voice": "vocals"}
BANDS = ((30, 60), (60, 130), (130, 300), (300, 700), (700, 1500), (1500, 3500), (3500, 8000), (8000, 16000))
JOIN = {"back": ("back", "air"), "hats": ("hats", "snare", "percussion")}  # as the page joins them


def db(power):
    return 10 * np.log10(np.asarray(power, dtype="float64") + 1e-12)


def name_of(note):
    n = int(round(note))
    return f"{NAMES[n % 12]}{n // 12 - 1}"


def spans(bars):
    """[1, 2, 3, 7] is "1-3, 7"."""
    out = []
    for b in sorted(set(bars)):
        if out and out[-1][1] == b - 1:
            out[-1][1] = b
        else:
            out.append([b, b])
    return ", ".join(f"{a}-{b}" if a != b else f"{a}" for a, b in out)


def bars_of(text):
    """"10-11,36" is [10, 11, 36]."""
    out = []
    for piece in text.split(","):
        a, _, b = piece.partition("-")
        out += range(int(a), int(b or a) + 1)
    return out


def runs(on):
    edge = np.flatnonzero(np.diff(np.concatenate([[0], np.asarray(on, int), [0]])))
    return list(zip(edge[::2], edge[1::2]))


# ---- Sound to numbers. `first` is where bar 1 begins, in seconds

def read(file):
    x, rate = sf.read(file, dtype="float32", always_2d=True)
    return x if rate == RATE else resample_poly(x, 147, 160, axis=0).astype("float32") if rate == 48000 else sys.exit(f"{file}: {rate} Hz")


def steps(x, first, bar, bars, per=STEPS):
    """The power of each piece of a bar: bars × per."""
    power = np.concatenate([[0], np.cumsum((x.astype("float64") ** 2).mean(1))])
    at = np.clip(((first + np.arange(bars * per + 1) * bar / per) * RATE).astype(int), 0, len(x))
    return (np.diff(power[at]) / np.maximum(np.diff(at), 1)).reshape(bars, per)


def by_band(x, first, bar, bars, per=1, bands=BANDS):
    """The power of each band in each piece of a bar: bands × bars × per."""
    one = lambda band: steps(sosfiltfilt(butter(3, band, "bandpass", fs=RATE, output="sos"), x, axis=0), first, bar, bars, per)
    with ThreadPoolExecutor(4) as pool:
        return np.stack(list(pool.map(one, bands)))


def picture(x, first, bar, bars, start=0):
    """How loud each note is along the time, in dB: lines (PER for each semitone, from LOW) × FINE for each bar. Low notes get a longer window."""
    notes = np.arange(LOW * PER, HIGH * PER) / PER
    hz = 440 * 2 ** ((notes - 69) / 12)
    middle = ((first + (start + (np.arange(bars * FINE) + 0.5) / FINE) * bar) * RATE).astype(int)
    out = np.zeros((len(notes), len(middle)))
    for size, use in ((16384, notes < 52), (8192, (notes >= 52) & (notes < 67)), (4096, notes >= 67)):
        window, full = np.hanning(size), max(size, 16384)
        grid = np.fft.rfftfreq(full, 1 / RATE)
        for side in range(x.shape[1]):
            y = np.pad(x[:, side], (size, size))
            for a in range(0, len(middle), 256):
                at = np.clip(middle[a: a + 256] + size // 2, 0, len(y) - size)
                f = np.abs(np.fft.rfft(y[at[:, None] + np.arange(size)] * window, full)) * 2 / window.sum()
                i = np.searchsorted(grid, hz[use])
                part = (hz[use] - grid[i - 1]) / (grid[i] - grid[i - 1])
                out[use, a: a + 256] += ((f[:, i - 1] * (1 - part) + f[:, i] * part) ** 2).T / x.shape[1]
    return db(out)


def ridges(image, depth=22):
    """The lines that are really notes: louder than what is a semitone and more away, and not far under the loudest of their moment."""
    top = maximum_filter(image, (2 * PER + 1, 1))
    loudest = maximum_filter(image.max(0), 9)
    around = np.maximum(np.roll(image, 2 * PER, 0), np.roll(image, -2 * PER, 0))
    return (image >= top - 0.01) & (image > loudest - depth) & (image > around + 3)


# ---- The two songs

class Song:
    """What the checks need of one version: its groups and its rows, on its own bars."""
    def __init__(self, groups, rows, mix, first, bar, bars):
        self.groups, self.rows, self.mix, self.first, self.bar, self.bars = groups, rows, mix, first, bar, bars
        self.grid = (first, bar, bars)


def folder_of(name):
    folder = ROOT / "out" / "remake" / name
    if not (folder / "original" / "apart.json").exists():
        sys.exit(f"Nothing in {folder}. First: npx sm apart <song>, then node scripts/remake.mjs start <song>")
    return folder


def theirs(folder, rows=True):
    at = folder / "original"
    found, saved = json.loads((at / "apart.json").read_text()), json.loads((at / "separated.json").read_text())
    if not found["bar"]:
        sys.exit("sm apart found no bars in this song: these checks go by bars.")
    first, bar = found["first"], found["bar"]
    names = [row["name"] for row in found["rows"]] if rows else []
    with ThreadPoolExecutor(6) as pool:
        groups = dict(zip(STEMS, pool.map(lambda stem: read(at / f"{stem}.flac") * saved["scale"], STEMS.values())))
        parts = dict(zip(names, pool.map(lambda name: read(at / f"row-{name}.flac")[:, :1], names)))
    # What the owner said that nobody sings belongs to the rest
    for a, b in found.get("not_voice") or []:
        i, j = max(0, int((first + (a - 1) * bar) * RATE)) if a > 1 else 0, int((first + b * bar) * RATE)
        groups["rest"][i:j] += groups["voice"][i:j]
        groups["voice"][i:j] = 0
    bars = int((found["seconds"] - first) / bar)
    return Song(groups, parts, sum(groups.values()), first, bar, bars), found


def ours(folder, parts, bar, bars, rows="rows.json"):
    """Our components as the page plays them: a component can be in one row in some bars and in another in the rest."""
    listed = json.loads((folder / rows).read_text())["rows"]
    files = {p.stem: p for p in (folder / parts).glob("*.wav")}
    if "mix" not in files:
        sys.exit(f"No {folder / parts}/mix.wav. First: node scripts/remake.mjs render {folder.name}")
    pieces = {row: [p if isinstance(p, dict) else {"name": p} for p in list_] for row, list_ in listed.items()}
    wanted = sorted({p["name"] for list_ in pieces.values() for p in list_ if p["name"] in files} | {"mix"})
    with ThreadPoolExecutor(6) as pool:
        sound = dict(zip(wanted, pool.map(lambda name: read(files[name]), wanted)))
    size = len(sound["mix"])
    def row(list_):
        out = np.zeros((size, 2), "float32")
        for p in list_:
            if p["name"] not in sound:
                continue
            x = sound[p["name"]][:size]
            for a, b in p.get("bars", [[1, bars]]):
                i, j = int((a - 1) * bar * RATE), int(b * bar * RATE) if p.get("bars") else size
                out[i:j][: len(x[i:j])] += x[i:j]
        return out
    rows = {name: row(list_) for name, list_ in pieces.items()}
    groups = {g: sum((rows[r] for r in names if r in rows), np.zeros((size, 2), "float32")) for g, names in GROUPS.items()}
    return Song(groups, rows, sound["mix"], 0.0, bar, bars)


# ---- The checks. Each one gives a list of faults { bars, text, size }, the biggest first

def place(frame, per=FINE):
    """A frame of a picture as "bar.step", with steps from 1 to 16."""
    return f"{frame // per + 1}.{frame % per * STEPS // per + 1}"


def areas(here, there, least=4, over=10):
    """Sounds that `here` has and `there` does not: joined lines that stand out in one picture and are `over` dB weaker in the other."""
    near = maximum_filter(there, (2 * PER - 1, 3))  # a note a little out of tune or a little late is there
    mask = maximum_filter(ridges(here), (3, 1)) & (here > near + over)
    found, count = label(binary_closing(np.pad(mask, 3), np.ones((3, 4)))[3:-3, 3:-3], np.ones((3, 3)))
    out = []
    for k, (lines, frames) in enumerate(_boxes(found), 1):
        if frames.stop - frames.start < least:
            continue
        piece = np.where(found[lines, frames] == k, here[lines, frames], -200)
        sounding = piece.max(0) > -199
        path = (lines.start + piece.argmax(0)) / PER + LOW
        gap = np.where(sounding, here[lines, frames].max(0) - near[lines, frames].max(0), 0)
        out.append({"from": frames.start, "to": frames.stop, "level": float(np.median(piece.max(0)[sounding])), "less": float(np.median(gap[sounding])),
                    "start": float(np.median(path[sounding][:3])), "end": float(np.median(path[sounding][-3:]))})
    # The overtones of one sound come and go with it: only its loudest line stays
    out.sort(key=lambda a: -a["level"])
    kept = []
    for a in out:
        if not any(min(a["to"], b["to"]) - max(a["from"], b["from"]) > 0.6 * (a["to"] - a["from"]) for b in kept):
            kept.append(a)
    return kept


def _boxes(found):
    from scipy.ndimage import find_objects
    return find_objects(found)


def told(a):
    move = a["end"] - a["start"]
    note = name_of(a["start"]) if abs(move) < 1.5 else f"{name_of(a['start'])} slides to {name_of(a['end'])}"
    return note


def alike(found):
    """The same sound at the same place of other bars is one fault, with all its bars: it has to be mended in every one."""
    groups = []
    for a in sorted(found, key=lambda a: -(a["to"] - a["from"]) * 10 ** ((a["level"] + 60) / 40)):
        for g in groups:
            b = g[0]
            if abs(a["from"] % FINE - b["from"] % FINE) <= 2 and abs(a["start"] - b["start"]) < 1 and abs(a["end"] - b["end"]) < 1.5:
                g.append(a)
                break
        else:
            groups.append([a])
    return groups


def sounds(theirs_, ours_, gain):
    """Sounds that are missing in ours, and sounds that only ours has: slides, held notes, calls, a gesture written once too often."""
    shot = lambda song, group: picture(song.groups[group], *song.grid)
    with ThreadPoolExecutor(4) as pool:
        other, voice, bass, my_rest, my_voice, my_bass = pool.map(lambda a: shot(*a), [(s, g) for s in (theirs_, ours_) for g in ("rest", "voice", "bass")])
    my_rest, my_voice, my_bass = my_rest + gain, my_voice + gain, my_bass + gain
    loud = np.percentile(np.maximum(other, voice).max(0), 95) - 36  # what is under this is a leftover
    add = np.logaddexp  # of dB: close enough for a mask
    total, mine = np.maximum(other, voice), np.maximum(my_rest, my_voice)
    out = []
    for kind, here, there, text in (("missing", total, mine, "only in the song"), ("extra", mine, total, "only in ours")):
        for group in alike([a for a in areas(here, there) if a["level"] > loud]):
            a = group[0]
            where = slice(a["from"], a["to"])
            of = "voice" if (voice if kind == "missing" else my_voice)[:, where].max() > (other if kind == "missing" else my_rest)[:, where].max() else "rest"
            bars = [b["from"] // FINE + 1 for b in group]
            out.append({"kind": kind, "bars": bars, "size": sum((b["to"] - b["from"]) / FINE * 10 ** ((b["level"] - loud) / 20) for b in group),
                        "text": f"{place(a['from'])} to {place(a['to'] - 1)}, {told(a)}, {text} ({of}; {a['less']:.0f} dB)" + (f"; the same in bars {spans(bars)}" if len(set(bars)) > 1 else "")})
    return sorted(out, key=lambda f: -f["size"]), {"covered": covered(total, mine, loud), "bass": covered(bass, my_bass, np.percentile(bass.max(0), 95) - 30)}


def covered(here, there, loud):
    """For each bar, how much of the notes that stand out in one picture is in the other within 10 dB. 1 is all of it, and None is a silent bar."""
    near, on = maximum_filter(there, (2 * PER - 1, 3)), ridges(here) & (here > loud)
    weight = np.where(on, here - loud, 0)
    have = (weight * (here <= near + 10)).reshape(len(here), -1, FINE).sum((0, 2))
    whole = weight.reshape(len(here), -1, FINE).sum((0, 2))
    return [round(float(h / w), 2) if w > 0 else None for h, w in zip(have, whole)]


def levels(theirs_, ours_, gain, least=4):
    """Row against row, band by band. Two bars together, so that one stroke does not decide."""
    out = []
    names = [r for r in ours_.rows if r != "vocals"]
    for name in names:
        listed = [r for r in JOIN.get(name, (name,)) if r in theirs_.rows]
        if not listed:
            continue
        a, b = by_band(sum(theirs_.rows[r] for r in listed), *theirs_.grid)[:, :, 0], by_band(ours_.rows[name], *ours_.grid)[:, :, 0]
        if name == "hats":
            a[:4], b[:4] = 0, 0  # the division of the drums leaves part of the kick there
        two = lambda v: db(uniform_filter1d(v, 2, axis=1, origin=-1))
        x, y = two(a.sum(0, keepdims=True))[0], two(b.sum(0, keepdims=True))[0] + gain
        sounds_ = np.maximum(x, y) > np.percentile(x, 90) - 24
        silent = {"ours is silent": sounds_ & (y < x - 30), "only ours sounds": sounds_ & (x < y - 30)}
        for word, on in silent.items():
            for i, j in runs(on):
                out.append({"kind": "level", "row": name, "bars": list(range(i + 1, j + 1)), "size": 30 * (j - i) ** 0.5, "text": f"{name}, bars {i + 1}-{j}: {word}"})
        said = silent["ours is silent"] | silent["only ours sounds"]
        a, b = two(a), two(b) + gain
        loud = np.percentile(a.max(0), 90)
        for k, band in enumerate(BANDS):
            counts = (np.maximum(a[k], b[k]) > loud - 26) & (np.maximum(a[k], b[k]) > np.maximum(a.max(0), b.max(0)) - 18)
            far = np.where(counts & ~said, b[k] - a[k], 0)
            for sign, word in ((1, "louder"), (-1, "softer")):
                for i, j in runs(far * sign > least):
                    if j - i < 2:
                        continue
                    much = float(np.median(np.abs(far[i:j])))
                    out.append({"kind": "level", "row": name, "bars": list(range(i + 1, j + 1)), "size": (much - least / 2) * (j - i) ** 0.5,
                                "text": f"{name}, {band[0]}-{band[1]} Hz, bars {i + 1}-{j}: ours is {much:.0f} dB {word}"})
    return sorted(out, key=lambda f: -f["size"])


def to_tell(faults):
    """The rows that are empty in ours and not in the song: the owner sees them on the page, so they are told before. The separator can move one
    sound from row to row, so the rows where only ours sounds in those bars are named: it may be the same sound."""
    empty, extra = ([f for f in faults if f["text"].endswith(word)] for word in ("ours is silent", "only ours sounds"))
    out = []
    for row in dict.fromkeys(f["row"] for f in empty):
        bars = sorted({b for f in empty if f["row"] == row for b in f["bars"]})
        other = {f["row"]: spans(set(f["bars"]) & set(bars)) for f in extra if f["row"] != row and len(set(f["bars"]) & set(bars)) > 1}
        out.append(f"{row}, bars {spans(bars)}" + (f"; only ours sounds in {', '.join(f'{r} ({b})' for r, b in other.items())}: the same sound in another row?" if other else ""))
    return out


def holes(theirs_, ours_, gain):
    """Stretches of two sixteenths or more where one of the two sounds and the other is silent: cut tails, broken phrases, notes too long."""
    out = []
    for group in GROUPS:
        a, b = db(steps(theirs_.groups[group], *theirs_.grid)).ravel(), db(steps(ours_.groups[group], *ours_.grid)).ravel() + gain
        loud = np.percentile(a, 90)
        if loud < -55:
            continue
        for on, off, word in ((a, b, "ours is silent"), (b, a, "only ours sounds")):
            for i, j in runs((on > loud - 26) & (off < on - 14)):
                if j - i >= 2:
                    out.append({"kind": "hole", "bars": list(range(i // STEPS + 1, (j - 1) // STEPS + 2)), "size": float((j - i) ** 0.5 * (on[i:j].mean() - loud + 30)),
                                "text": f"{group}, {place(i, STEPS)} to {place(j - 1, STEPS)}: {word} ({(on[i:j] - off[i:j]).mean():.0f} dB)"})
    return sorted(out, key=lambda f: -f["size"])


def enters(song, bars, floor=-32):
    """{ bar: { group: step } }: in which sixteenth of the bar each group comes in, after half a bar in which it was 12 dB softer or more."""
    out = {b: {} for b in bars}
    for group, x in song.groups.items():
        level = db(steps(x, *song.grid)).ravel()
        loud = np.percentile(level, 95)
        for b in bars:
            i = (b - 1) * STEPS
            before, after = level[max(0, i - STEPS // 2): i], level[i: i + STEPS]
            if loud < -55 or len(after) < STEPS or after.max() < loud + floor / 2:
                continue
            was = np.median(before) if len(before) else -120
            if after.max() < was + 12:
                continue
            out[b][group] = int(np.argmax(after > max(was + 9, after[: STEPS // 2].max() - 5.5)))
    return {b: v for b, v in out.items() if v}


def changes(song):
    """The bars where something can enter: after the whole song goes down, and every four bars where the level or the colour moves."""
    level = db(np.stack([steps(x, *song.grid, per=2) for x in song.groups.values()])).reshape(len(song.groups), -1)
    out = [1]
    for b in range(2, song.bars + 1):
        i = (b - 1) * 2
        if np.any((level[:, i] > level[:, i - 1] + 12) & (level[:, i] > np.percentile(level, 95, axis=1) - 16)):
            out.append(b)
    return out


def entries(theirs_, ours_):
    out = []
    a = enters(theirs_, changes(theirs_))
    b = enters(ours_, a)
    for bar, groups in a.items():
        mine = b.get(bar, {})
        wrong = {g: (s, mine[g]) for g, s in groups.items() if g in mine and g != "voice" and mine[g] != s}
        if wrong:
            out.append({"kind": "entry", "bars": [bar], "size": sum(abs(s - m) for s, m in wrong.values()),
                        "text": f"bar {bar}: " + ", ".join(f"{g} comes in on step {s + 1}, ours on step {m + 1}" for g, (s, m) in wrong.items())})
    return sorted(out, key=lambda f: -f["size"])


def strokes(x, first, bar, bars, band):
    """Which sixteenths of each bar have a stroke in this band, and how strong it is against the strongest."""
    fine = db(by_band(x, first, bar, bars, STEPS * 4, (band,))[0]).ravel()
    before = np.stack([np.roll(fine, k) for k in (1, 2, 3)]).min(0)
    rise = np.where(np.arange(len(fine)) < 3, 0, fine - before)
    loud = np.percentile(fine, 98)
    hit = (rise > 5) & (fine > loud - 24)
    grid = np.zeros(bars * STEPS, bool)
    grid[np.minimum((np.flatnonzero(hit) + 1) // 4, bars * STEPS - 1)] = True
    return grid.reshape(bars, STEPS)


DRUM_BANDS = {"low": (35, 130), "middle": (200, 2500), "high": (6000, 15000)}


def beats(theirs_, ours_):
    """Do the drums strike on the same sixteenths? This is what tells an engine of two drums from one kick on each beat."""
    out = []
    for name, band in DRUM_BANDS.items():
        a, b = (strokes(s.groups["drums"], *s.grid, band) for s in (theirs_, ours_))
        hit, miss, extra = (a & b).sum(1), (a & ~b).sum(1), (b & ~a).sum(1)
        far = (miss + extra >= 3) & (hit < 2 * (miss + extra))
        far = median_filter(far.astype(int), 3) > 0
        for i, j in runs(far):
            if j - i < 2:
                continue
            row = lambda v: "".join("x" if q >= 0.5 else "." for q in v[i:j].mean(0))
            out.append({"kind": "drums", "bars": list(range(i + 1, j + 1)), "size": float((miss + extra)[i:j].mean() * (j - i) ** 0.5),
                        "text": f"{name} drums, bars {i + 1}-{j}: the song {row(a)}, ours {row(b)}"})
    return sorted(out, key=lambda f: -f["size"])


def whole(theirs_, ours_, sections, gain):
    """The mix by section: balance of the bands and width."""
    out, a, b = [], by_band(theirs_.mix, *theirs_.grid)[:, :, 0], by_band(ours_.mix, *ours_.grid)[:, :, 0]
    side = lambda s: steps(s.mix[:, :1] - s.mix[:, 1:], *s.grid, per=1)[:, 0] / 4
    wide = lambda s: db(side(s)) - db(steps(s.mix.sum(1, keepdims=True) / 2, *s.grid, per=1)[:, 0])
    wa, wb = wide(theirs_), wide(ours_)
    for word, i, j in sections:
        x, y = db(a[:, i:j].mean(1)), db(b[:, i:j].mean(1)) + gain
        far = {f"{lo}-{hi} Hz": y[k] - x[k] for k, (lo, hi) in enumerate(BANDS) if abs(y[k] - x[k]) > 3 and x[k] > x.max() - 30}
        narrow = float(np.median(wb[i:j]) - np.median(wa[i:j]))
        text = [f"{band} {v:+.0f} dB" for band, v in far.items()] + ([f"width {narrow:+.0f} dB"] if abs(narrow) > 3 else [])
        if text:
            out.append({"kind": "mix", "bars": list(range(i + 1, j + 1)), "size": float(sum(abs(v) for v in far.values()) + abs(narrow)), "text": f"bars {i + 1}-{j} ({word}): ours against the song: {', '.join(text)}"})
    return sorted(out, key=lambda f: -f["size"])


def equal(theirs_, ours_):
    """The gain that makes ours as loud as the song: the median of its bars."""
    a, b = db(steps(theirs_.mix, *theirs_.grid, per=1)[:, 0]), db(steps(ours_.mix, *ours_.grid, per=1)[:, 0])
    on = (a > np.percentile(a, 90) - 20) & (b > -90)
    return float(np.median((a - b)[on]))


CHECKS = {
    "sounds": "Sounds that are missing, or that only ours has (slides, held notes, calls, a gesture too many)",
    "entries": "Who comes in first where a section starts",
    "holes": "Silence where the other one sounds (tails, phrases cut in pieces)",
    "beats": "Strokes of the drums",
    "levels": "Level of each row, by band",
    "whole": "The mix, by section",
}


def sections_of(found, bars):
    at = lambda t: int(np.clip(round((t - found["first"]) / found["bar"]), 0, bars))
    return [(s["name"], at(s["from"]), at(s["to"])) for s in found["sections"] if at(s["to"]) > at(s["from"])]


def compare(a, b, found):
    gain = equal(a, b)
    heard, likeness = sounds(a, b, gain)
    faults = {"sounds": heard, "entries": entries(a, b), "holes": holes(a, b, gain), "beats": beats(a, b), "levels": levels(a, b, gain), "whole": whole(a, b, sections_of(found, a.bars), gain)}
    return {"gain_db": round(gain, 1), "alike": likeness, "faults": faults}


def tempo_of(folder, found):
    """The bar of the score, in seconds, from the tempo that it writes. The score is ours and can round the tempo of the song."""
    import re
    text = (folder / "score.js").read_text()
    bpm = re.search(r"\bBPM = ([\d.]+)", text) or re.search(r"\bbpm\(([\d.]+)", text)
    return 240 / float(bpm.group(1)) if bpm else found["bar"]


def check(args):
    folder = folder_of(args.song)
    a, found = theirs(folder)
    b = ours(folder, args.parts, tempo_of(folder, found), a.bars, args.rows)
    made = compare(a, b, found)
    target = folder / ("check.json" if args.parts == "parts" else f"check-{args.parts}.json")
    target.write_text(json.dumps(made, indent=1, default=float) + "\n")
    print(f"Ours got {made['gain_db']:+.1f} dB to be as loud as the song. Bars count from 1, steps from 1 to 16.")
    for name, title in CHECKS.items():
        faults = made["faults"][name]
        print(f"\n{title}: {len(faults) or 'none'}")
        for f in faults[: args.show]:
            print(f"  {f['text']}")
    print("\nRows that are empty in ours and not in the song. Mend each one, or tell the owner when the page is sent:")
    print("\n".join(f"  {line}" for line in to_tell(made["faults"]["levels"])) or "  none")
    for name, title in (("covered", "lines, chords and voice"), ("bass", "bass")):
        far = [(v, i + 1) for i, v in enumerate(made["alike"][name]) if v is not None and v < 0.6]
        print(f"\nBars where under 60 % of the notes of the song are in ours, {title}: {spans([b for _, b in far]) or 'none'}")
    print(f"\n{target}. A number close to the song does not say that it sounds like it: look at the pictures, and let the owner listen.")


# ---- Before writing: what the song does

def slides(image, least=2.0, most=FINE):
    """Where the loudest note moves without a step: [(from, to, start, end)] in frames and notes."""
    notes, on = ridges(image, 10), image.max(0) > np.percentile(image.max(0), 90) - 24
    path = np.where(on, np.where(notes, image, -200).argmax(0) / PER + LOW, np.nan)
    out, i = [], 0
    while i < len(path) - 1:
        j, way = i, 0
        while j + 1 < len(path) and np.isfinite(path[j]) and np.isfinite(path[j + 1]) and abs(path[j + 1] - path[j]) <= 1.7 and (way == 0 or (path[j + 1] - path[j]) * way >= 0):
            way = way or np.sign(path[j + 1] - path[j])
            j += 1
        between = len({round(p, 2) for p in path[i: j + 1]}) if np.isfinite(path[i]) else 0
        if j > i and abs(path[j] - path[i]) >= least and between >= 4 and j - i <= most:
            out.append((i, j, float(path[i]), float(path[j])))
        i = max(j, i + 1)
    return out


def repeats(x, song, per=STEPS):
    """For each bar, the earlier bar that is most like it, by its notes and its level: { bar: (earlier, likeness) }."""
    image = picture(x, *song.grid)
    bars = np.maximum(image - image.max() + 45, 0).reshape(len(image), song.bars, FINE)
    bars = uniform_filter(bars, (1, 1, 3))[:, :, ::2].transpose(1, 0, 2).reshape(song.bars, -1)
    size = np.linalg.norm(bars, axis=1)
    unit = bars / (size[:, None] + 1e-9)
    same, out = unit @ unit.T, {}
    for b in range(1, song.bars):
        if size[b] > 1:
            k = int(np.argmax(same[b, :b]))
            out[b + 1] = (k + 1, float(same[b, k]))
    return out


def alone(song, floor=8):
    """Bars where one group plays by itself: there its sound can be learned without the others. { group: [bars] }."""
    level = {g: db(steps(x, *song.grid, per=1)[:, 0]) for g, x in song.groups.items()}
    out = {}
    for g, mine in level.items():
        others = np.max([v for name, v in level.items() if name != g], axis=0)
        out[g] = [int(b) + 1 for b in np.flatnonzero((mine > others + floor) & (mine > np.percentile(mine, 90) - 24))]
    return out


def comes_back(x, first, bar, bars, source, band=(350, 3500), late=0.012):
    """Each sixteenth of the bar `source` (from 1) looked for in each sixteenth of the song, by its own waveform and `late` seconds around the grid.
    Gives pieces × bars × steps × (likeness, gain). A synth that plays the same note again is not the same recording: its phase is another one."""
    y = sosfiltfilt(butter(4, band, "bandpass", fs=RATE, output="sos"), x.mean(1) if x.ndim > 1 else x)
    at = lambda b, k: int((first + b * bar + k * bar / STEPS) * RATE)
    n, m = int(bar / STEPS * RATE), max(1, int(late * RATE))
    energy = np.convolve(y ** 2, np.ones(n), "valid")

    def one(j):
        out = np.zeros((bars, STEPS, 2))
        i = at(source - 1, j)
        piece = y[max(0, i): max(0, i) + n]
        own = (piece ** 2).sum()
        if i < 0 or own < 1e-9 * n:
            return out
        both = fftconvolve(y, piece[::-1], "valid")
        same = both / (np.sqrt(own * np.maximum(energy, 1e-9)) + 1e-9)
        for b in range(bars):
            for k in range(STEPS):
                a = max(0, at(b, k) - m)
                near = same[a: at(b, k) + m + 1]
                if len(near):
                    q = a + int(np.argmax(near))
                    out[b, k] = same[q], both[q] / own
        return out
    with ThreadPoolExecutor(6) as pool:
        return np.stack(list(pool.map(one, range(STEPS))))


def returns(found, sure=0.6, least=2):
    """The pieces that come back in their order, joined: [{ bar, step, piece, long, db, likeness }], steps and pieces from 1. A piece by itself can be chance."""
    pieces, bars, _, _ = found.shape
    flat = found.reshape(pieces, bars * STEPS, 2)
    out = []
    for shift in range(-(pieces - 1), bars * STEPS):
        js = np.arange(max(0, -shift), min(pieces, bars * STEPS - shift))
        for i, j in runs(flat[js, js + shift, 0] > sure):
            if j - i >= least:
                got = flat[js[i:j], js[i:j] + shift]
                at = int(js[i] + shift)
                out.append({"bar": at // STEPS + 1, "step": at % STEPS + 1, "piece": int(js[i]) + 1, "long": int(j - i),
                            "db": round(float(np.median(20 * np.log10(np.maximum(got[:, 1], 1e-3)))), 1), "likeness": round(float(np.median(got[:, 0])), 2)})
    # Two readings of one place: the longer one, and the more alike
    out.sort(key=lambda r: (-r["long"], -r["likeness"]))
    taken, kept_ = np.zeros(bars * STEPS + pieces, bool), []
    for r in out:
        a = (r["bar"] - 1) * STEPS + r["step"] - 1
        if taken[a: a + r["long"]].mean() < 0.5:
            taken[a: a + r["long"]] = True
            kept_.append(r)
    return sorted(kept_, key=lambda r: (r["bar"], r["step"]))


def again(args):
    folder = folder_of(args.song)
    song, _ = theirs(folder, rows=False)
    x = song.groups["rest"] + song.groups["voice"] if args.row == "all" else song.groups[args.row] if args.row in GROUPS else sys.exit(f"No group {args.row}")
    found = returns(comes_back(x, *song.grid, args.bar))
    (folder / f"again-{args.bar}.json").write_text(json.dumps(found) + "\n")
    print(f"The sound of bar {args.bar} ({args.row}) comes back here. Steps from 1 to 16; the level is against bar {args.bar}:")
    for bar in sorted({r["bar"] for r in found} - {args.bar}):
        print(f"  bar {bar}: " + "; ".join(f"steps {r['step']}-{r['step'] + r['long'] - 1}" + ("" if r["piece"] == r["step"] else f" (its steps {r['piece']}-{r['piece'] + r['long'] - 1})") + f" {r['db']:+.0f} dB" for r in found if r["bar"] == bar))
    print("In those places write the same sound, with its slides, and not a list of flat notes. What is not here can still be the same sound at another pitch.")


# ---- A line under the others, before it seems to come in

SHAPE = ((150, 400), (400, 1200), (1200, 2500), (2500, 6000))


def under(x, first, bar, bars, clear, unit=1, per=STEPS * 4):
    """Looks for the rhythm of the bars `clear` (from 1) in every bar before them, band by band: [{ bar, bands, likeness, db }].
    A band counts only when the bar fits the pattern better as it is than moved by any other number of sixteenths: a pulse that is the same on every
    beat fits as well moved, and does not count. `db` is how loud the pattern is there, against the clear bars."""
    power = by_band(x, first, bar, bars, per, SHAPE)
    level = db(np.maximum(power, power.max((1, 2), keepdims=True) * 1e-7))
    flat = lambda v: v - v.mean()
    take = lambda v, b: v[b - 1: b - 1 + unit].ravel()
    move = per // STEPS
    starts = list(range(clear[0], clear[-1] + 2 - unit, unit))
    out = []
    for b in range(clear[0] - unit, 0, -unit):
        fits = {}
        for k, band in enumerate(SHAPE):
            shape, strokes_ = np.mean([flat(take(level[k], s)) for s in starts], 0), np.mean([take(power[k], s) for s in starts], 0)
            here = take(level[k], b)
            if shape.std() < 1 or here.std() < 0.5:
                continue
            same = np.corrcoef(here, shape)[0, 1]
            moved = max(np.corrcoef(np.roll(here, move * n), shape)[0, 1] for n in range(1, STEPS * unit))
            if same > 0.3 and same > moved:
                own = flat(strokes_)
                much = (flat(take(power[k], b)) * own).sum() / (own ** 2).sum()
                fits[k] = (float(same), float(db(max(much, 1e-6))))
        if fits:
            out.append({"bar": b, "bands": [SHAPE[k] for k in fits], "likeness": round(max(s for s, _ in fits.values()), 2), "db": round(float(np.median([d for _, d in fits.values()])), 1)})
    return out[::-1]


def sure(found, unit=1, bands_=3, likeness=0.5, least=3):
    """What is hardly chance: three bands, and three bars that are near each other. With the lines of one song looked for in another, where they cannot
    be, this rule answers in 3 of 264 searches; two bands and two bars answered in 113."""
    out = []
    for f in (f for f in found if len(f["bands"]) >= bands_ and f["likeness"] >= likeness):
        if out and f["bar"] - out[-1][-1]["bar"] <= 2 * unit:
            out[-1].append(f)
        else:
            out.append([f])
    return [f for near in out if len(near) >= least for f in near]


def before(args):
    folder = folder_of(args.song)
    song, _ = theirs(folder, rows=args.row not in GROUPS)
    x = song.groups[args.row] if args.row in GROUPS else song.rows.get(args.row)
    if x is None:
        sys.exit(f"No row {args.row}")
    clear = bars_of(args.bars)
    found = under(x, *song.grid, clear, args.unit)
    good = sure(found, args.unit)
    say = lambda f: f"  bar {f['bar']}: {', '.join(f'{a}-{b}' for a, b in f['bands'])} Hz, likeness {f['likeness']}, {f['db']:+.0f} dB against bars {args.bars}"
    print(f"The rhythm of bars {args.bars} ({args.row}) before bar {clear[0]}:")
    print("\n".join(map(say, good)) or "  not found. That does not prove that it is not there: a tune whose rhythm changes is not seen")
    if rest := [f["bar"] for f in found if f not in good]:
        print(f"Weaker, and often chance: bars {spans(rest)}")
    print("It hears a rhythm and not an instrument: another sound with the same rhythm looks the same. Look at `picture` of those bars.")


def rings(song, bars):
    """How long each group takes to go down 30 dB where it stops: [(group, bar, sixteenths)]."""
    out = []
    for group, x in song.groups.items():
        level = db(steps(x, *song.grid)).ravel()
        loud = np.percentile(level, 90)
        i = STEPS
        while i < len(level) - STEPS:
            ahead = level[i: i + 4 * STEPS]
            if level[i - 4: i].max() > loud - 6 and ahead[: STEPS // 2].max() < level[i - 4: i].max() - 5 and (ahead < loud - 30).any():
                out.append((group, i // STEPS + 1, int(np.argmax(ahead < loud - 30))))
                i += 4 * STEPS
            else:
                i += 1
    return out


def draw(images, target, start):
    """One picture under the other, with a line for each bar and each beat, and the name of each C at the left."""
    width, tall, strips, labels, top = 1280, 3, [], [], 0
    for text, image in images:
        lift = np.clip((image - np.percentile(image, 99.7) + 45) / 45, 0, 1)[::-1]
        lift = np.repeat(lift, tall, 0)
        rgb = np.stack([np.clip(lift * 1.6, 0, 1), np.clip(lift * 1.6 - 0.6, 0, 1), np.clip(0.35 * lift + np.where(lift > 0.9, 0.6, 0), 0, 1)], 2)[:, (np.arange(width) * lift.shape[1] / width).astype(int)]
        bars = image.shape[1] // FINE
        for i in range(bars * 4):
            c, k = int(i * width / bars / 4), 0.55 if i % 4 == 0 else 0.18
            rgb[:, c] = rgb[:, c] * (1 - k) + k
        for i in range(bars):
            labels.append((str(start + i), int(i * width / bars) + 4, top + 3))
        for n in range(LOW, HIGH):
            if n % 12 == 0:
                labels.append((name_of(n), 2, top + (HIGH - n) * PER * tall - 14))
        labels.append((text, width - 9 * len(text) - 8, top + 3))
        strips += [(rgb * 255).astype("uint8"), np.full((8, width, 3), 255, "uint8")]
        top += len(rgb) + 8
    whole_ = np.concatenate(strips)
    whole_ = whole_[: len(whole_) // 2 * 2]
    text = ",".join(f"drawtext=fontfile=/System/Library/Fonts/Menlo.ttc:text='{t}':x={x}:y={y}:fontsize=12:fontcolor=0x88ffaa:box=1:boxcolor=0x00000080" for t, x, y in labels)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{width}x{len(whole_)}", "-i", "-", "-vf", text, str(target)], input=whole_.tobytes(), check=True)


def look(args):
    folder = folder_of(args.song)
    song, found = theirs(folder, rows=False)
    images = {g: picture(song.groups[g], *song.grid) for g in ("rest", "voice", "bass")}
    first = enters(song, changes(song))
    moves = {g: slides(images[g]) for g in ("rest", "voice", "bass")}
    same = {g: repeats(song.groups[g], song) for g in ("rest", "bass")}
    drum = {name: strokes(song.groups["drums"], *song.grid, band) for name, band in DRUM_BANDS.items()}
    ring, lonely = rings(song, song.bars), alone(song)
    (folder / "look.json").write_text(json.dumps({"enters": first, "slides": moves, "repeats": same, "rings": ring, "alone": lonely, "strokes": {k: v.astype(int).tolist() for k, v in drum.items()}}, default=float) + "\n")
    print("Who comes in, and on which sixteenth (1 is the bar line). One group alone, or one a step before the others, is the start of the section:")
    for bar, groups in first.items():
        print(f"  bar {bar}: " + ", ".join(f"{g} {s + 1}" for g, s in sorted(groups.items(), key=lambda q: q[1])))
    print("\nBars where one group plays alone. Learn the main sound there, and look for it in the whole song (again):")
    print("  " + ("; ".join(f"{g}: {spans(b)}" for g, b in lonely.items() if b) or "none"))
    print("\nWhat rings when it stops, in sixteenths until it is 30 dB under the loud parts:")
    print("  " + ("; ".join(f"{g} at bar {b}: {n}" for g, b, n in ring) or "nothing"))
    print("\nBars where the loudest note slides, so a list of notes will be wrong there:")
    for g, list_ in moves.items():
        print(f"  {g}: {spans([i // FINE + 1 for i, *_ in list_]) or 'none'}")
    print("\nHow the drums strike, by stretches of bars that are alike:")
    for name, grid in drum.items():
        i = 0
        while i < len(grid):
            j = i + 1
            while j < len(grid) and (grid[i] != grid[j]).sum() <= 2:
                j += 1
            if j - i >= 2 and grid[i:j].any():
                print(f"  {name}, bars {i + 1}-{j}: " + "".join("x" if v >= 0.5 else "." for v in grid[i:j].mean(0)))
            i = j
    print("\nBars that are not like any earlier one (under 0.8), so each needs its own notes:")
    for g, list_ in same.items():
        print(f"  {g}: {spans([1] + [b for b, (_, v) in list_.items() if v < 0.8])}")
    pictures = folder / "look"
    pictures.mkdir(exist_ok=True)
    for old in pictures.glob("*.png"):
        old.unlink()
    def one(start):
        cut = lambda image: image[:, (start - 1) * FINE: (start + 7) * FINE]
        draw([(g, cut(images[g])) for g in ("rest", "voice")], pictures / f"{start:03}.png", start)
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(one, range(1, song.bars + 1, 8)))
    print(f"\nLook at every picture in {pictures}: what is written above is a help to read them, not the reading.")


def show(args):
    folder = folder_of(args.song)
    bars = bars_of(args.bars)
    a, found = theirs(folder)
    b = ours(folder, args.parts, tempo_of(folder, found), a.bars) if (folder / args.parts / "mix.wav").exists() else None
    def sound(song):
        if args.row == "all":
            return song.groups["rest"] + song.groups["voice"]
        if args.row in GROUPS:
            return song.groups[args.row]
        listed = [r for r in JOIN.get(args.row, (args.row,)) if r in song.rows]
        return sum(song.rows[r] for r in listed) if listed else sys.exit(f"No row {args.row}")
    of = lambda song: picture(sound(song), song.first, song.bar, len(bars), bars[0] - 1)
    target = Path(args.out) if args.out else folder / f"picture-{bars[0]}-{bars[-1]}-{args.row}.png"
    draw([("the song", of(a))] + ([("ours", of(b))] if b else []), target, bars[0])
    print(target)


# ---- While a sound is made

def bands(args):
    """Median of the bars, so that one stroke of another sound does not decide; in each sixteenth, its loudest half."""
    folder = folder_of(args.song)
    song, found = theirs(folder, rows=args.row not in GROUPS)
    listed = [r for r in JOIN.get(args.row, (args.row,)) if r in song.rows]
    if args.row not in GROUPS and not listed:
        sys.exit(f"No row {args.row}")
    their = song.groups[args.row] if args.row in GROUPS else sum(song.rows[r] for r in listed)
    which = bars_of(args.bars)
    if args.ours:
        find = lambda name: next((f for f in (folder / args.parts / f"{name}.wav", folder / "parts" / f"{name}.wav") if f.exists()), None) or sys.exit(f"No {name}.wav in {args.parts} or parts")
        each = [read(find(name)) for name in args.ours.split(",")]
        mine = np.zeros((max(map(len, each)), 2), "float32")
        for x in each:
            mine[: len(x)] += x
    else:
        made = ours(folder, args.parts, tempo_of(folder, found), song.bars)
        mine = made.groups[args.row] if args.row in GROUPS else made.rows.get(args.row, np.zeros((1, 2), "float32"))
    one = lambda x, first, bar: by_band(x, first, bar, max(which), FINE)[:, [b - 1 for b in which]]
    a, b = one(their, song.first, song.bar), one(mine, 0, tempo_of(folder, found))
    print(f"{args.row}, bars {args.bars}, dB. The first number is the whole band; then the {STEPS} sixteenths. No gain was added to either.")
    for (lo, hi), x, y in zip(BANDS, a, b):
        for word, v in (("song", x), ("ours", y)):
            step = db(np.median(v.reshape(len(which), STEPS, -1).max(2), 0))
            print(f"{f'{lo}-{hi}' if word == 'song' else '':>11} {word} {db(v.mean()):5.0f} | " + " ".join(f"{q:4.0f}" for q in np.maximum(step, -99)))


# ---- Audio of ours that a score cannot play

def again_mixed(mix, was, now, rate=RATE, top=0.95):
    """The mix with one part changed. `was` and `now` are the sums of the parts. What the compressor of the score did is read from the mix and done
    again, and the peaks go down. Where the part did not change, the mix stays as it is, sample by sample: those bars may be approved."""
    n = min(len(mix), len(was), len(now))
    mix, was, now = mix[:n], was[:n], now[:n]
    soft = lambda x: np.sqrt(uniform_filter1d((x.astype("float64") ** 2).mean(1), int(0.02 * rate)) + 1e-10)
    new = now * np.minimum(soft(mix) / soft(was), 1.2)[:, None]
    near = int(0.05 * rate)
    moved = maximum_filter1d((np.abs(now - was).max(1) > 1e-4).astype("float32"), 2 * near + 1)
    moved = uniform_filter1d(moved, near)[:, None]
    out = np.where(moved > 1e-6, mix * (1 - moved) + new * moved, mix)
    top, ahead = max(top, float(np.abs(mix).max())), int(0.01 * rate)
    peak = maximum_filter1d(np.abs(out).max(1), 2 * ahead + 1)
    gain = uniform_filter1d(np.minimum(1, top / np.maximum(peak, 1e-6)), ahead)
    return (out * np.where(gain > 1 - 1e-6, 1, gain)[:, None]).astype("float32")


def put(args):
    folder = folder_of(args.song)
    parts, saved = folder / args.parts, folder / f"{args.parts}-rendered"
    names = sorted(p.stem for p in parts.glob("*.wav") if p.stem != "mix")
    if args.component not in names:
        sys.exit(f"No component {args.component} in {parts}. It has: {', '.join(names)}")
    raw = {name: sf.read(parts / f"{name}.wav", dtype="float32", always_2d=True) for name in [args.component, "mix"]}
    (old, rate), (mix, _) = raw[args.component], raw["mix"]
    x, given = sf.read(args.audio, dtype="float32", always_2d=True)
    if given != rate:
        x = resample_poly(x, rate, given, axis=0).astype("float32")
    if x.shape[1] == 1:
        x = np.repeat(x, 2, 1)
    new = np.zeros_like(old)
    new[: len(x)] = x[: len(new)]
    if len(x) > len(new) + rate // 10:
        print(f"The audio is {(len(x) - len(new)) / rate:.1f} s longer than the song and was cut.")
    was = np.zeros((len(mix), 2), "float32")
    for name in names:
        y = old if name == args.component else sf.read(parts / f"{name}.wav", dtype="float32", always_2d=True)[0]
        was[: len(y)] += y[: len(mix)]
    now = was.copy()
    now[: len(old)] += (new - old)[: len(mix)]
    saved.mkdir(exist_ok=True)
    for name in (args.component, "mix"):  # only the first time: later it would be our own audio
        if not (saved / f"{name}.wav").exists():
            shutil.copy2(parts / f"{name}.wav", saved / f"{name}.wav")
    sf.write(parts / f"{args.component}.wav", new, rate, subtype="PCM_24")
    sf.write(parts / "mix.wav", again_mixed(mix, was, now, rate), rate, subtype="PCM_24")
    print(f"{args.component} is now {args.audio}, from bar 1, and the mix was made again. What the score rendered is in {saved}.")
    print(f"`render` writes {args.component} again from the score: after it, run this again. Its notes on the page are still those of the score.")


# ---- What is approved does not move

def kept(before, after, bar, bars):
    """For each bar: how far the two are, in dB under the sound, and the largest move of a band. Equal samples are not needed: a new note moves the
    chance of the synths around it, and then the samples change while the level of every band stays."""
    n = min(len(before), len(after))
    before, after = before[:n], after[:n]
    total = max(bars)
    was, now = by_band(before, 0, bar, total)[:, :, 0], by_band(after, 0, bar, total)[:, :, 0]
    apart_ = db(steps(before - after, 0, bar, total, 1)[:, 0]) - db(steps(before, 0, bar, total, 1)[:, 0])
    out = []
    for b in bars:
        x, y = db(was[:, b - 1]), db(now[:, b - 1])
        if max(x.max(), y.max()) < -75:
            continue  # both are silent
        heard = np.maximum(x, y) > max(x.max(), y.max()) - 30
        move = float(np.abs(y - x)[heard].max())
        out.append({"bar": b, "difference": round(float(apart_[b - 1]), 1), "band": round(move, 1), "verdict": "same" if apart_[b - 1] < -30 else "same level, other samples" if move < 1 else "CHANGED"})
    return out


def keep(args):
    folder = folder_of(args.song)
    found = json.loads((folder / "original" / "apart.json").read_text())
    bar, bad = tempo_of(folder, found), 0
    for name in ["mix"] if not args.all else sorted(p.stem for p in Path(args.before).glob("*.wav")):
        rows = kept(read(Path(args.before) / f"{name}.wav"), read(folder / args.parts / f"{name}.wav"), bar, bars_of(args.bars))
        for word in ("same", "same level, other samples", "CHANGED"):
            listed = [r for r in rows if r["verdict"] == word]
            if listed:
                bad += word == "CHANGED"
                print(f"{name}: {word} in bars {spans([r['bar'] for r in listed])} (difference up to {max(r['difference'] for r in listed):.0f} dB, a band up to {max(r['band'] for r in listed):.1f} dB)")
    if bad:
        sys.exit("Approved bars changed. Render only the component that you touched and put it over the approved parts, or mend the score.")


# ---- Two voices

def tune(x, low=80, high=1100):
    """The pitch of a voice in semitones every 10 ms, NaN where there is none, and its level in dB."""
    y = resample_poly(x, 1, 4).astype("float64")
    rate, size, hop = RATE / 4, 512, RATE // 400
    frames = len(y) * 4 // 441
    y = np.pad(y, size)
    at = (np.arange(frames) * 441 / 4).astype(int) + size // 2
    lags = np.arange(int(rate / high), int(rate / low) + 1)
    out, level = np.full(frames, np.nan), np.zeros(frames)
    for a in range(0, frames, 4000):
        w = y[at[a: a + 4000, None] + np.arange(size)]
        level[a: a + 4000] = db((w ** 2).mean(1))
        w = w - w.mean(1, keepdims=True)
        same = np.fft.irfft(np.abs(np.fft.rfft(w, 2 * size)) ** 2)[:, :size] / (np.arange(size, 0, -1) / size)
        same = same / (same[:, :1] + 1e-12)
        part = same[:, lags]
        top = part.max(1, keepdims=True)
        first = np.argmax(part > 0.9 * top, axis=1)
        first = np.array([f + int(np.argmax(row[f: f + 6])) for f, row in zip(first, part)])
        lag, row = lags[first], np.arange(len(first))
        a0, a1, a2 = same[row, lag - 1], same[row, lag], same[row, np.minimum(lag + 1, size - 1)]
        real = lag + np.clip((a0 - a2) / (2 * (a0 - 2 * a1 + a2) - 1e-9), -0.5, 0.5)
        out[a: a + 4000] = np.where(top[:, 0] > 0.6, 69 + 12 * np.log2(rate / real / 440), np.nan)
    return out, level


def middle_and_sides(x):
    """What is the same in both ears, and the rest. They add up to x."""
    size, hop = 4096, 1024
    left, right = (stft(x[:, c], RATE, nperseg=size, noverlap=size - hop)[2] for c in (0, 1))
    soft = lambda v: uniform_filter(v, (3, 5))
    same = soft(2 * (left * right.conj()).real) / (soft(np.abs(left) ** 2 + np.abs(right) ** 2) + 1e-12)
    mask = np.clip((same - 0.1) / 0.9, 0, 1)
    lead = np.stack([istft(z * mask, RATE, nperseg=size, noverlap=size - hop)[1] for z in (left, right)], 1)
    lead = np.pad(lead, ((0, max(0, len(x) - len(lead))), (0, 0)))[: len(x)].astype("float32")
    return lead, x - lead


def two_voices(x, first, bar):
    """(main, second, bars of the second). The sides are a second voice only in bars where they sing another note, or sing while the main one is
    silent; in the others they are its echo or its double, and stay with it."""
    lead, rest = middle_and_sides(x)
    f1, l1 = tune(lead.mean(1))
    f2, l2 = max((tune(v) for v in (rest[:, 0], rest[:, 1], (rest[:, 0] - rest[:, 1]) / 2)), key=lambda p: np.isfinite(p[0]).sum())
    bars, heard = max(1, int((len(x) / RATE - first) / bar)), np.percentile(l1, 95)
    power = lambda v: db(steps(v, first, bar, bars, 1)[:, 0])
    p1, p2 = power(lead), power(rest)
    top = np.percentile(np.maximum(p1, p2), 90)
    own, wide = np.full(bars, np.nan), p2 - p1
    for b in range(bars):
        s = slice(int((first + b * bar) * 100), int((first + (b + 1) * bar) * 100))
        if max(p1[b], p2[b]) < top - 24:
            continue
        on, main = np.isfinite(f2[s]) & (l2[s] > heard - 24), np.isfinite(f1[s]) & (l1[s] > heard - 22)
        apart_ = np.abs((f2[s] - f1[s] + 6) % 12 - 6)  # without the octave
        same, other = (on & main & (apart_ < 0.7)).mean(), (on & main & (apart_ >= 1.3)).mean() + (on & ~main).mean()
        own[b] = same / (same + other) if same + other > 0.12 else 0.0 if wide[b] > 4 else 1.0
    calm = np.array([np.nanmedian(own[max(0, b - 1): b + 2]) if np.isfinite(own[b]) else np.nan for b in range(bars)])
    is_second = np.isfinite(calm) & (np.nan_to_num(calm, nan=1) < 0.62) & (wide > -4)
    at = (np.arange(len(x)) / RATE - first) / bar
    gate = np.where((at >= 0) & (at < bars), is_second[np.clip(at.astype(int), 0, bars - 1)], False).astype("float32")
    gate = uniform_filter1d(gate, int(0.05 * RATE))
    second = rest * gate[:, None]
    return x - second, second, [(int(a) + 1, int(b)) for a, b in runs(is_second)]


def sung(x, spans_=None):
    """The notes of a voice, for the drawing: { t, d, note, force }."""
    f, level = tune(x if x.ndim == 1 else x.mean(1))
    heard, out, i = np.percentile(level, 95), [], 0
    on = np.isfinite(f) & (level > heard - 24)
    if spans_ is not None:
        at = np.arange(len(f)) / 100
        on &= np.any([(at >= a) & (at < b) for a, b in spans_], axis=0) if spans_ else False
    while i < len(f):
        j = i
        while on[i] and j + 1 < len(f) and on[j + 1] and abs(f[j + 1] - np.median(f[i: j + 1])) < 0.8:
            j += 1
        if j - i >= 8:
            out.append({"t": round(i / 100, 3), "d": round((j - i + 1) / 100, 3), "note": int(round(float(np.median(f[i: j + 1])))), "force": round(float(np.clip((level[i: j + 1].max() - heard + 24) / 24, 0.2, 1)), 2)})
        i = j + 1
    return out


def voices(args):
    folder = folder_of(args.song)
    song, found = theirs(folder, rows=False)
    x = song.groups["voice"]
    main, second, bars = two_voices(x, song.first, song.bar)
    target = folder / "voices"
    target.mkdir(exist_ok=True)
    peak = max(1.0, float(np.abs(main).max()), float(np.abs(second).max()))
    if peak > 1:
        print(f"The voice goes {20 * np.log10(peak):.1f} dB over full scale, so its files keep decimals.")
    for name, y in (("main", main), ("second", second)):
        sf.write(target / f"{name}.wav", y, RATE, subtype="FLOAT")
    where = [(song.first + (a - 1) * song.bar, song.first + b * song.bar) for a, b in bars]
    wide = max((second[:, 0], second[:, 1], (second[:, 0] - second[:, 1]) / 2), key=lambda v: float((v ** 2).sum()))  # in the middle it would cancel out
    (target / "voices.json").write_text(json.dumps({"bars": bars, "main": sung(main), "second": sung(wide, where)}) + "\n")
    print(f"{target}: a second voice in bars {', '.join(f'{a}-{b}' for a, b in bars) or 'none'}. Two voices that both sing in the middle stay together.")


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = args.add_subparsers(dest="command", required=True)
    for name, does in (("look", look), ("again", again), ("under", before), ("voices", voices), ("bands", bands), ("put", put), ("check", check), ("picture", show), ("keep", keep)):
        one = commands.add_parser(name)
        one.set_defaults(does=does)
        one.add_argument("song", help="ref-N")
        if name in ("check", "picture", "keep", "bands", "put"):
            one.add_argument("--parts", default="parts")
        if name == "again":
            one.add_argument("bar", type=int)
            one.add_argument("--row", default="all", help="all (the lines, the chords and the voice), or drums, bass, rest, voice")
        if name == "under":
            one.add_argument("bars", help="bars where the line is clear, together: 19-24")
            one.add_argument("--row", default="rest", help="drums, bass, rest, voice, or a row of sm apart")
            one.add_argument("--unit", type=int, default=1, help="how many bars the pattern lasts")
        if name == "bands":
            one.add_argument("bars")
            one.add_argument("--row", required=True)
            one.add_argument("--ours", help="our components, with commas; without it, what rows.json puts in that row")
        if name == "put":
            one.add_argument("component")
            one.add_argument("audio")
        if name == "check":
            one.add_argument("--rows", default="rows.json", help="another list of rows, to check an older version")
            one.add_argument("--show", type=int, default=14, help="how many of each check are printed; check.json has all of them")
        if name == "picture":
            one.add_argument("bars")
            one.add_argument("--row", default="all")
            one.add_argument("--out")
        if name == "keep":
            one.add_argument("before")
            one.add_argument("--bars", required=True)
            one.add_argument("--all", action="store_true", help="every component, and not only the mix")
    args = args.parse_args()
    args.does(args)


if __name__ == "__main__":
    main()
