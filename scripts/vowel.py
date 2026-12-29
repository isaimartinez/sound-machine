"""A held vowel of an invented singer as an instrument: it follows any curve of pitch and keeps its colour. For lines that slide, tie and cry,
which a synth with a list of notes does not give. Method: docs/remake-method.md.

  from vowel import Vowel, curve, hall, named
  singer = named("vowel_soul")                                         one of the vowels of the library, or
  singer = Vowel("take.wav", start=16.47, seconds=0.47, note=64)       a held vowel of OUR take, on a known note
  dry = singer.sing(curve([[0, 71], [1.5, 71], [2, 70], [6, 68]], 0.117))    points are [step, MIDI]; the second value is the seconds of a step

  vowel.py out.wav vowel_soul 64:0.5 r:0.5 67:0.5                       writes notes (MIDI:seconds) and rests, to hear a vowel of the library

The take has to be ours, made with an invented voice: never a real person, and never the voice of the song that is studied. `learn` copies how strong
each harmonic of a sound is, not the sound. It is for private remakes, to know what is missing; a song of ours gets a colour of its own.
"""
import hashlib
import json
import subprocess
import sys
from fractions import Fraction
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, istft, resample_poly, sosfilt, sosfiltfilt, stft

RATE = 44100
TOP = ((5600, 7000), (7000, 9000), (9000, 12000))  # over the 16 harmonics, only bands


def hz(note):
    return 440 * 2 ** ((np.asarray(note) - 69) / 12)


class Vowel:
    """One held vowel cut into single periods, which can be laid out again at any pitch. `up` plays it faster first, and that moves its colour."""
    def __init__(self, take, start, seconds, note, up=1.0):
        x, rate = (take if isinstance(take, tuple) else sf.read(take, dtype="float32"))
        x = x.mean(1) if x.ndim > 1 else x
        ratio = Fraction(RATE / (rate * up)).limit_denominator(400)
        y = resample_poly(x[int(start * rate): int((start + seconds) * rate)], ratio.numerator, ratio.denominator)
        low = sosfiltfilt(butter(2, [hz(note) * up * 0.75, hz(note) * up * 1.3], "bandpass", fs=RATE, output="sos"), y)
        k = np.flatnonzero((low[1:-1] > low[:-2]) & (low[1:-1] >= low[2:])) + 1
        k = k[(k > 200) & (k < len(y) - 200)]
        if len(k) < 12:
            raise ValueError("Too short: a vowel needs a dozen periods. Take a longer piece.")
        marks = k + 0.5 * (low[k - 1] - low[k + 1]) / (low[k - 1] - 2 * low[k] + low[k + 1] + 1e-12)
        periods = np.gradient(marks)
        drift = 12 * np.log2(np.median(periods) / periods)
        loud = np.sqrt(np.convolve(y ** 2, np.ones(882) / 882, "same"))
        a, b = self._steady(y, marks, periods, drift)
        self.y, self.gain = y, 1 / np.maximum(loud, loud.max() * 0.15)
        self.marks, self.periods, self.drift = marks[a:b], periods[a:b], drift[a:b] - np.median(drift[a:b])

    @staticmethod
    def _steady(y, marks, periods, drift):
        """The longest stretch where each period looks like the next one. In a consonant they do not, and that would sound as a puff of noise."""
        def alike(k):
            size = int(periods[k])
            one, two = (y[int(m): int(m) + size] for m in marks[k: k + 2])
            return float((one * two).sum() / np.sqrt((one ** 2).sum() * (two ** 2).sum() + 1e-12))
        same = np.array([alike(k) for k in range(1, len(marks) - 3)])
        same = np.convolve(np.pad(same, 2, "edge"), np.ones(5) / 5, "valid")
        good = (same > 0.82) & (np.abs(drift[1: len(same) + 1]) < 1.8)
        edge = np.flatnonzero(np.diff(np.concatenate([[0], good.astype(int), [0]])))
        long, a = max(((b - a, a) for a, b in zip(edge[::2], edge[1::2])), default=(0, 0))
        if long < 8:
            raise ValueError("No steady vowel there, or the note is not the one given.")
        return a + 1, a + long + 1

    def sing(self, pitch, at=0.1, speed=0.5, human=0.5):
        """`pitch` is a MIDI note for every sample. `at` is where in the vowel it begins (0 to 1), `speed` how fast it walks through it; at the end
        it walks back, so a note can be longer than the take. `human` is how much of the tremble of the take stays."""
        out, t, count = np.zeros(len(pitch) + 2000), 0.0, len(self.marks)
        span = self.marks[-1] - self.marks[0]
        where, way = at * span, 1
        while t < len(pitch) - 1:
            j = int(np.clip(np.searchsorted(self.marks, self.marks[0] + where), 2, count - 3))
            period = RATE / hz(pitch[int(t)] + human * np.clip(self.drift[j], -0.6, 0.6))
            half = int(min(self.periods[j], 1.35 * period)) + 1
            middle = int(np.floor(self.marks[j]))
            u = np.arange(-half, half + 1)
            source = middle + u - ((t - np.floor(t)) - (self.marks[j] - middle))
            grain = np.interp(source, np.arange(len(self.y)), self.y, left=0, right=0) * (0.5 + 0.5 * np.cos(np.pi * u / half)) * self.gain[min(middle, len(self.gain) - 1)]
            to = int(np.floor(t)) + u
            fits = (to >= 0) & (to < len(out))
            out[to[fits]] += grain[fits]
            where, t = where + way * period * speed, t + period
            way = -1 if where > span * 0.93 else 1 if where < span * 0.07 else way
        return out[: len(pitch)]


def named(name, up=1.0):
    """A vowel of library/voices.json. The audio is outside git, in .engines/voices of the main checkout, also when this is a worktree."""
    here = Path(__file__).resolve().parent.parent
    known = {voice["name"]: voice for voice in json.loads((here / "library/voices.json").read_text())["voices"]}
    if name not in known:
        raise ValueError(f"There is no vowel called {name}. There are: {', '.join(known)}.")
    common = subprocess.run(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"], cwd=here, capture_output=True, text=True, check=True)
    file = Path(common.stdout.strip()).parent / ".engines/voices" / f"{name}.wav"
    if not file.exists():
        raise FileNotFoundError(f"{file} is not on this machine. The vowels are not in git: see docs/library.md.")
    if hashlib.sha256(file.read_bytes()).hexdigest() != known[name]["sha256"]:
        raise ValueError(f"{file} is not the piece that library/voices.json describes.")
    return Vowel(str(file), 0, known[name]["seconds"], known[name]["pitch"], up)


def curve(points, step):
    """Points [step, MIDI] to a note for every sample, from the first to the last: straight lines between them, rounded a little."""
    at, note = np.array(points, float).T
    y = np.interp(np.arange(int((at[-1] - at[0]) * step * RATE)) / RATE / step + at[0], at, note)
    k = int(0.012 * RATE)
    window = np.hanning(k)
    return np.convolve(np.pad(y, k, "edge"), window / window.sum(), "same")[k:-k]


def eq(x, gains):
    """Moves whole bands, with soft edges: { (low, high): dB }."""
    bands = np.array(sorted((np.sqrt(a * b), g) for (a, b), g in gains.items()))
    lines = np.maximum(np.fft.rfftfreq(len(x), 1 / RATE), 20)
    gain = 10 ** (np.interp(np.log(lines), np.log(bands[:, 0]), bands[:, 1]) / 20)
    return np.fft.irfft(np.fft.rfft(x, axis=0) * (gain if x.ndim == 1 else gain[:, None]), len(x), axis=0)


def hall(x, seconds=2.2, before=0.018, seed=7, low=450, high=8500):
    """Only the reverb of x, in two channels: noise that fades, always the same for the same seed."""
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    room = np.random.default_rng(seed).standard_normal((n, 2)) * (np.exp(-6.9 * t / seconds) * np.minimum(1, t / 0.02))[:, None]
    room = sosfilt(butter(2, [low, high], "bandpass", fs=RATE, output="sos"), room, axis=0)
    room = np.vstack([np.zeros((int(before * RATE), 2)), room / np.sqrt((room ** 2).sum(0))])
    x = x if x.ndim == 2 else np.stack([x, x], 1)
    return np.stack([fftconvolve(x[:, c], room[:, c])[: len(x)] for c in (0, 1)], 1)


# ---- The mouth: how strong each harmonic of a note is, and a filter that goes from the mouth of one note to that of the next

def mouth(x, note, start, end):
    """[(Hz, dB)] of a note between two seconds: its harmonics under 5.4 kHz, and three bands over them."""
    y = x[int(start * RATE): int(end * RATE)]
    y = y.mean(1) if y.ndim > 1 else y
    size, window, f = max(1 << 16, len(y)), np.hanning(len(y)), float(hz(note))
    force, line = np.abs(np.fft.rfft(y * window, size)) / window.sum() * 2, size / RATE
    out = []
    for k in range(1, 17):
        if f * k < 5400:
            c, wide = int(f * k * line), int(f * 0.13 * line * min(k ** 0.3, 2))
            out.append((f * k, 20 * np.log10(force[c - wide: c + wide + 1].max() + 1e-9)))
    for a, b in TOP:
        out.append((np.sqrt(a * b), 10 * np.log10((force[int(a * line): int(b * line)] ** 2).mean() + 1e-18) + 10))
    return np.array(out)


def speak(x, notes, limit=15):
    """Filters x with the mouth of each note, [(start, end, [(Hz, dB)])], going from one to the next in 50 ms."""
    size, hop = 2048, 512
    lines, frames = np.fft.rfftfreq(size, 1 / RATE), len(x) // hop + 2
    gain, weight, t = np.zeros((len(lines), frames)), np.full(frames, 1e-6), np.arange(frames) * hop / RATE
    for start, end, mouth_ in notes:
        mouth_ = np.asarray(mouth_)
        on = np.clip(np.minimum((t - start) / 0.05 + 0.5, (end - t) / 0.05 + 0.5), 0, 1)
        gain += np.interp(lines, mouth_[:, 0], np.clip(mouth_[:, 1], -limit, limit))[:, None] * on
        weight += on
    gain = 10 ** (np.where(weight > 1e-3, gain / np.maximum(weight, 1), 0) / 20)
    out = np.zeros_like(x)
    for c in range(x.shape[1]):
        z = stft(x[:, c], RATE, nperseg=size, noverlap=size - hop)[2]
        n = min(z.shape[1], frames)
        y = istft(z[:, :n] * gain[:, :n], RATE, nperseg=size, noverlap=size - hop)[1]
        m = min(len(y), len(x))
        out[:m, c] = y[:m]
    return out


def learn(make, target, notes, rounds=4, step=0.8, limit=15):
    """The filter of each note with which make(filters) has the mouths of `target`. notes: [(start, end, MIDI, from, to)]; the last two are where
    it is measured, in seconds. Give the result to `speak`."""
    want = [mouth(target, note, a, b) for _, _, note, a, b in notes]
    gains = [np.zeros(len(w)) for w in want]
    filters = lambda: [(start, end, np.c_[w[:, 0], g]) for (start, end, *_), w, g in zip(notes, want, gains)]
    for _ in range(rounds):
        y = make(filters())
        for i, (_, _, note, a, b) in enumerate(notes):
            far = want[i][:, 1] - mouth(y, note, a, b)[:, 1]
            far -= np.median(far[:8])
            far[-3:] = np.minimum(far[-3:], 8)  # over the harmonics there is mostly air: never chase it up
            gains[i] = np.clip(gains[i] + step * far, -limit, limit)
    return filters()


if __name__ == "__main__":
    target, name, *parts = sys.argv[1:]
    singer, line = named(name), []
    for note, seconds in (part.split(":") for part in parts):
        size = int(float(seconds) * RATE)
        y = np.zeros(size) if note == "r" else singer.sing(np.full(size, float(note)))
        fade = np.minimum(1, np.minimum(np.arange(size), size - 1 - np.arange(size)) / (0.012 * RATE))
        line.append(y * fade)
    line = np.concatenate(line)
    sf.write(target, line / max(abs(line).max(), 1e-9) * 0.5, RATE, subtype="PCM_24")
