"""Sings the lines of a score with the vowels of the library. scripts/sung.mjs calls it, with a JSON file:

  { "lines": [{ "name": "vowel_soul", "out": "x.wav", "seconds": 60, "kicks": [[seconds, depth], ...], "room": 0.2, "notes": [[start, end, MIDI, force], ...] }] }

Notes that touch are one breath: the pitch slides from one to the next. A long note trembles after a moment, and a breath comes from a little under."""
import json
import sys

import numpy as np
import soundfile as sf

from vowel import RATE, hall, named

SLIDE, SCOOP, LATE = 0.09, 0.08, 0.35  # seconds: from a note to the next, into the first one, and before the tremble


def breaths(notes):
    """The notes of a line in strands (each note of a chord has its own), cut where there is silence."""
    strands = []
    for note in sorted(notes, key=lambda n: (round(n[0], 3), n[2])):
        free = next((s for s in strands if s[-1][1] <= note[0] + 0.02), None)
        if free is None:
            strands.append([note])
        else:
            free.append(note)
    for strand in strands:
        breath = [strand[0]]
        for note in strand[1:]:
            if note[0] - breath[-1][1] > 0.03:
                yield breath
                breath = []
            breath.append(note)
        yield breath


def sing(singer, breath, seed):
    """One breath, from its first note to 0.12 s after its last one."""
    start, end = breath[0][0], breath[-1][1]
    n = int((end - start + 0.12) * RATE)
    t = np.arange(n) / RATE
    pitch, loud, tremble = np.full(n, float(breath[0][2])), np.zeros(n), np.zeros(n)
    for i, (a, b, midi, force) in enumerate(breath):
        a, b = a - start, b - start
        if i:
            x = np.clip((t - a + SLIDE / 2) / SLIDE, 0, 1)
            pitch += (midi - breath[i - 1][2]) * (0.5 - 0.5 * np.cos(np.pi * x))
        loud = np.where(t >= a, force, loud)
        tremble += np.clip((t - a - LATE) / 0.4, 0, 1) * (t < b)
    pitch -= 1.4 * np.clip(1 - t / SCOOP, 0, 1) ** 2
    k = int(0.05 * RATE)
    loud = np.convolve(np.pad(loud, k, "edge"), np.ones(k) / k, "same")[k:-k]
    pitch += 0.22 * np.convolve(np.pad(tremble, k, "edge"), np.ones(k) / k, "same")[k:-k] * np.sin(2 * np.pi * 5.2 * t + seed)
    shape = np.clip(t / 0.05, 0, 1) * np.clip((t[-1] - t) / 0.14, 0, 1)
    return singer.sing(pitch, at=0.1 + 0.07 * (seed % 5)) * loud * np.sin(np.pi / 2 * shape)


def line(name, seconds, notes, kicks, room, **_):
    singer, n = named(name), int(seconds * RATE)
    dry = np.zeros((n, 2))
    for i, breath in enumerate(breaths(notes)):
        at = int(breath[0][0] * RATE)
        # In the middle, and two softer copies at the sides, a little out of tune and late, as when a singer doubles a line.
        for cents, late, sides in ((0, 0, (1, 1)), (7, 0.014, (0.4, 0.05)), (-7, 0.021, (0.05, 0.4))):
            y = sing(singer, [[a, b, midi + cents / 100, force] for a, b, midi, force in breath], i + (cents > 0) + 2 * (cents < 0))
            a = at + int(late * RATE)
            y = y[: max(0, n - a)]
            dry[a: a + len(y)] += y[:, None] * np.array(sides)
    level = np.sqrt((dry ** 2).sum(1).mean())
    wet = hall(dry)
    out = dry + wet * room * level / max(np.sqrt((wet ** 2).sum(1).mean()), 1e-9)
    t, gain = np.arange(n) / RATE, np.ones(n)
    for when, depth in kicks:
        x = t - when
        gain = np.minimum(gain, np.where(x < 0, 1, 1 - depth * np.exp(-np.maximum(x, 0) / 0.09)))
    return out * gain[:, None]


if __name__ == "__main__":
    for job in json.load(open(sys.argv[1]))["lines"]:
        y = line(**job)
        sf.write(job["out"], y / max(np.abs(y).max(), 1e-9) * 0.7, RATE, subtype="PCM_24")
