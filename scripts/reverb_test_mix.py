"""The three reverbs of the blind test on the same dry sound. They differ in kind and in nothing that a knob could set.

  now      the reverb of Walzer 0.2.0 that every score uses ("generated"): filtered noise that dies away, the same at every hit
  network  the other reverb inside Walzer 0.2.0 ("algorithmic"): delays that feed each other. MIT, Dominik Scholz
  church   a real church: 1st Baptist Church, Nashville, recorded by Adam Townsell (OpenAIR, public domain)

Matched to `now` in each stretch: where the tail starts, how long it is, its balance of lows and highs, its level in each ear.
Reads what reverb_test_render.mjs wrote, and the recording of the church, which has to be in .cache/reverb/church.wav already:
https://webfiles.york.ac.uk/OPENAIR/IRs/1st-baptist-nashville/stereo/1st_baptist_nashville_balcony.wav
Usage: python scripts/reverb_test_mix.py <folder of a stretch>
"""
import hashlib, json, sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from reverb_test_pack import loudness
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfiltfilt, welch

CHURCH = Path(__file__).resolve().parent.parent / ".cache" / "reverb" / "church.wav"
CHURCH_SHA = "2fb3f2fb3ec5a9db2e27428b7fd96ed14b28688073390ac099b08d57828584c8"
SR = 48000


def read(path):
    rate, x = wavfile.read(path)
    return rate, x.astype(float) / (1 if x.dtype.kind == "f" else 2.0 ** 31)


def tail_length(room, low=350, high=2800):
    """Seconds to fall 60 dB, from the fall between -5 and -25 dB, in the middle of the hearing range."""
    x = sosfiltfilt(butter(3, [low, high], "band", fs=SR, output="sos"), room, axis=0)
    left = np.cumsum((x ** 2).sum(1)[::-1])[::-1]
    fall = 10 * np.log10(left / left[0] + 1e-30)
    return 3 * (np.argmax(fall < -25) - np.argmax(fall < -5)) / SR


def start_of(room):
    """The sample where something first comes back."""
    level = np.abs(room).max(1)
    return int(np.argmax(level > 0.02 * level.max()))


def church(scale):
    """The recording without the direct sound, made `scale` times longer: played slower, a room becomes a bigger one."""
    if hashlib.sha256(CHURCH.read_bytes()).hexdigest() != CHURCH_SHA:
        raise SystemExit("the recording of the church is not the one that was checked")
    rate, x = read(CHURCH)
    x = x[int(np.abs(x).max(1).argmax()) + int(0.007 * rate):]  # without the direct sound and the seat it bounces off
    t = np.arange(len(x)) / rate
    x = x * 10 ** (-np.maximum(0, t - 1.6) * 60 / 2.6 / 20)[:, None]  # from there on it is the noise of the place: it goes on falling
    y = resample_poly(x, round(scale * 1000), round(rate / SR * 1000), axis=0)
    return y * np.minimum(1, np.arange(len(y)) / 24)[:, None]


def balance(x):
    """Level in bands an octave wide, every third of an octave from 63 Hz to 10 kHz."""
    f, p = welch(x, SR, nperseg=16384, axis=0)
    p, centres = p.sum(1), 1000 * 2 ** (np.arange(-12, 11) / 3)
    return centres, np.array([10 * np.log10(p[(f >= c / 2 ** 0.5) & (f < c * 2 ** 0.5)].sum() + 1e-30) for c in centres])


def filter_like(x, wanted, size=8192):
    """A smooth filter without pre-echo that gives x the balance of `wanted`."""
    grid, total, y = np.fft.rfftfreq(size, 1 / SR), np.zeros(23), x
    for _ in range(4):
        centres, have = balance(y)
        total = np.clip(total + balance(wanted)[1] - have, -40, 40)
        curve = np.interp(np.log2(np.maximum(grid, 1)), np.log2(centres), total) * np.log(10) / 20
        cepstrum = np.fft.irfft(curve, size)
        cepstrum[1:size // 2] *= 2
        cepstrum[size // 2 + 1:] = 0
        impulse = np.fft.irfft(np.exp(np.fft.rfft(cepstrum)), size)
        y = fftconvolve(x, impulse[:, None], axes=0)[:len(x)]
    return y, impulse


def heard(x):
    """The weighting of BS.1770 at 48 kHz: how loud each part of the sound is to the ear."""
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x, axis=0)
    return lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], y, axis=0)


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    dry, total, send, room, other, other_room = (read(folder / f"{n}.wav")[1] for n in ("dry", "now", "send", "room", "other", "other-room"))
    wet, frames, wanted = total - dry, len(dry), tail_length(room)
    first = round(json.loads((folder / "room.json").read_text())["rooms"][0]["roompredelay"] * SR)  # each one starts where the score asks
    low, high = 0.4, 2.6
    for _ in range(9):  # the size of the church that rings as long as the present room
        size = (low + high) / 2
        low, high = (size, high) if tail_length(church(size)) < wanted else (low, size)
    church_room = church(size)
    late = start_of(other_room) - first  # the network has a delay of its own instead
    network = other - np.concatenate([dry, np.zeros((len(other) - frames, 2))])
    network = network[late:late + frames] if late >= 0 else np.concatenate([np.zeros((-late, 2)), network])[:frames]
    hall = np.concatenate([np.zeros((first - start_of(church_room), 2)), np.stack([fftconvolve(send[:, c], church_room[:, c]) for c in (0, 1)], 1)])[:frames]
    ends = np.minimum(1, (frames - 1 - np.arange(frames)) / (0.25 * SR))[:, None]  # the last quarter of a second goes to silence
    notes = {"now": {"tail": round(wanted, 2), "starts_ms": round(first / 48, 1), "wet_to_dry_db": round(10 * np.log10((heard(wet) ** 2).mean() / (heard(dry) ** 2).mean()), 1)}}
    wavfile.write(folder / "mix-now.wav", SR, ((dry + wet) * ends).astype("<f4"))
    for name, x, own in (("network", network, other_room), ("church", hall, church_room)):
        x, impulse = filter_like(x, wet)
        x = x * np.sqrt((heard(wet) ** 2).mean(0) / (heard(x) ** 2).mean(0))
        gap = np.abs(balance(x)[1] - balance(wet)[1])[3:-1]
        notes[name] = {"tail": round(tail_length(fftconvolve(own, impulse[:, None], axes=0)), 2), "balance_off_db": round(float(gap.max()), 2)}
        # Waves that meet in step sound louder than the same waves out of step, so equal reverbs give mixes that are not equally loud. Half of
        # that gap goes to the reverb and half stays for the volume of the whole file (reverb_test_pack.py), so that neither
        # is off by much. Where a mix is nearly all dry the reverb cannot move it: 0.7 dB is the most it changes
        target, low, high = folder / f"mix-{name}.wav", -0.7, 0.7
        save = lambda db: wavfile.write(target, SR, ((dry + x * 10 ** (db / 20)) * ends).astype("<f4"))
        save(0)
        goal = (loudness(target)[0] + loudness(folder / "mix-now.wav")[0]) / 2
        for _ in range(8):
            db = (low + high) / 2
            save(db)
            low, high = (db, high) if loudness(target)[0] < goal else (low, db)
        notes[name]["reverb_moved_db"] = round(db, 2)
    notes["church"]["size"] = round(size, 3)
    (folder / "notes.json").write_text(json.dumps(notes, indent=1))
    print(folder.name, json.dumps(notes))
