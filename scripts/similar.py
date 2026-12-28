"""Is a new song too close to a reference? Compares what the bass and the top line do, in any key and at any place.

Nothing is written down: the notes live only while this runs. A match means little by itself, because short phrases of
one scale agree by chance. So the same notes are also compared in a random order, twenty times: that is what chance gives.
"""
import numpy as np
from scipy.ndimage import uniform_filter1d
from scipy.signal import stft

from style import pitch, slots
from taste import HOP, RATE

LOW, HIGH = 52, 96  # the notes a tune may use, as MIDI numbers
WINDOW = 4  # bars compared at a time


def by_step(values, sure, grid):
    """One note for each sixteenth, 0 to 11, or -1 where there is no clear one."""
    out = []
    for a, b in zip(grid[:-1].astype(int), grid[1:].astype(int)):
        b = max(b, a + 1)
        out.append(int(np.round(np.median(values[a:b]))) % 12 if np.median(sure[a:b]) > 0 else -1)
    return np.array(out)


def top_line(x):
    """The strongest tune over the bass: a pitch is heard by itself and by its overtones."""
    hz, _, z = stft(x, RATE, nperseg=4096, noverlap=4096 - 3 * HOP, nfft=8192, boundary="zeros")  # every 30 ms: a sixteenth has about four
    size = np.abs(z[: int(7000 / hz[1])]).astype("float32")
    size = np.log1p(50 * size / (np.percentile(size.max(0), 90) + 1e-9))
    size = np.maximum(size - uniform_filter1d(size, 41, axis=0), 0)
    heard = np.zeros((HIGH - LOW, size.shape[1]), "float32")
    for note in range(LOW, HIGH):
        for k in range(1, 7):
            i = int(round(440 * 2 ** ((note - 69) / 12) * k / hz[1]))
            if i + 2 > len(size):
                break
            heard[note - LOW] += 0.75 ** (k - 1) * size[i - 1: i + 2].max(0)
    heard = np.repeat(uniform_filter1d(heard, 3, axis=1), 3, axis=1)
    best = heard.max(0)
    return heard.argmax(0) + LOW, best - 0.3 * np.percentile(best, 80)


def lines(stems, song):
    bass, sure = pitch(stems["bass"].mean(0))
    loud = uniform_filter1d(stems["bass"].mean(0) ** 2, HOP)[::HOP]
    grid = slots(song, min(len(bass), len(loud)))
    n = min(len(bass), len(loud))
    ok = (sure[:n] > 0.6) & (loud[:n] > np.percentile(loud, 90) / 40)
    tune, clear = top_line((stems["other"] + stems["vocals"]).mean(0))
    return {"bass": by_step(bass[:n], ok - 0.5, grid), "tune": by_step(tune, clear, np.minimum(grid, len(tune) - 1))}


def best(a, b, window=WINDOW * 16):
    """The best agreement of any stretch of `a`, from a bar line, with any beat of `b`, in any key."""
    if len(b) < window:
        return 0.0
    places = np.lib.stride_tricks.sliding_window_view(b, window)[::4]
    varied = np.array([len(set(p[p >= 0])) >= 3 for p in places])
    notes = np.arange(12)
    there = (places[:, :, None] == notes).astype("float32").reshape(len(places), -1)
    sounds, top = (places >= 0).astype("float32"), 0.0
    for start in range(0, len(a) - window + 1, 16):
        w = a[start: start + window]
        if (w >= 0).sum() < window / 2 or len(set(w[w >= 0])) < 3:
            continue
        count = sounds @ (w >= 0).astype("float32")
        keys = np.stack([((w[:, None] + k) % 12 == notes) & (w[:, None] >= 0) for k in notes], -1).reshape(-1, 12).astype("float32")
        same = (there @ keys).max(1)
        use = (count >= window / 2) & varied
        if use.any():
            top = max(top, float((same[use] / count[use]).max()))
    return top


def shuffled(line, noise):
    """The same notes with the same lengths, in another order."""
    cuts = np.flatnonzero(np.diff(line)) + 1
    pieces = np.split(line, cuts)
    return np.concatenate([pieces[i] for i in noise.permutation(len(pieces))])


def compare(new, reference):
    a, b, noise = lines(*new), lines(*reference), np.random.default_rng(3)
    out = {}
    for part in a:
        chance = [best(shuffled(a[part], noise), b[part]) for _ in range(20)]
        out[part] = {"match": round(best(a[part], b[part]), 2), "chance": round(max(chance), 2)}
    return out


NEAR = 0.1  # how far over chance a match has to be to stop
PLAIN = 0.85  # when chance alone gives this much, the line is too simple to tell a copy from a coincidence


def told(found):
    text = []
    for part, v in found.items():
        close = v["match"] >= v["chance"] + NEAR and v["match"] >= 0.6
        if v["chance"] >= PLAIN:
            text.append(f"{part}: too simple to tell, compare it by ear")
            continue
        text.append(f"{part} {v['match']:.0%} alike at its closest four bars (chance gives up to {v['chance']:.0%})" + (": TOO CLOSE, write another line" if close else ""))
    return "; ".join(text)
