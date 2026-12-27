"""Phase 0: finds kicks and snares/claps in finished audio, without looking at any score.

Separates the drums with htdemucs, finds candidate hits from the rise of energy in two bands,
then places each one at the first moment the drums' level climbs. With --truth it also compares
the result with the exact times written by scripts/true-hits.mjs.
"""
import argparse, json, statistics, time
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from demucs.apply import apply_model
from demucs.pretrained import get_model
from scipy.signal import butter, find_peaks, resample_poly, sosfilt


def drums(path, model, device):
    audio, rate = sf.read(path, dtype="float32", always_2d=True)
    if rate != model.samplerate:
        g = np.gcd(rate, model.samplerate)
        audio = resample_poly(audio, model.samplerate // g, rate // g, axis=0).astype("float32")
    mix = torch.from_numpy(audio.T.copy())
    mean, std = mix.mean(), mix.std()
    # shifts=0: no random time shift, so the result can be repeated.
    out = apply_model(model, ((mix - mean) / std)[None], device=device, shifts=0, split=True, overlap=0.25)[0]
    return (out[model.sources.index("drums")] * std + mean).cpu().numpy().mean(0), model.samplerate


def level(x, rate, hop=0.001, window=0.004):
    n, h = int(window * rate), hop * rate
    power = np.concatenate([[0], np.cumsum(x.astype("float64") ** 2)])
    ends = np.minimum((np.arange(int(len(x) / h)) * h).astype(int) + 1, len(x))
    return np.sqrt((power[ends] - power[np.maximum(ends - n, 0)]) / n + 1e-14)


def place(full, p):
    """The steepest climb of the drums' level near a candidate, in ms."""
    log = 20 * np.log10(np.maximum(full, full.max() * 0.003))
    a, b = max(p - 25, 2), min(p + 25, len(log) - 3)
    climb = np.array([log[i + 2] - log[i - 2] for i in range(a, b)])
    return a + int(np.argmax(climb))


def place_kick(full, p):
    """A kick swells slowly under other drums: first moment at a fifth of its climb."""
    a, b = max(p - 30, 0), min(p + 45, len(full))
    floor = full[max(a - 10, 0) : a + 5].min()
    climbed = full[a:b] > floor + 0.2 * (full[a:b].max() - floor)
    return a + int(np.argmax(climbed)) - KICK_DELAY


# How late place_kick is on average (ms), measured on three Walzer sketches.
KICK_DELAY = 6


def find(x, rate, low, high, gap, tail, place):
    band = sosfilt(butter(4, [low, high], "bandpass", fs=rate, output="sos"), x)
    env = level(band, rate, window=0.012)
    full = level(x, rate, window=0.002)
    log = 20 * np.log10(np.maximum(env, env.max() * 0.03))
    rise = np.maximum(log[15:] - log[:-15], 0)
    peaks, _ = find_peaks(rise, height=6, distance=int(gap * 1000))
    # A clap or a kick keeps sounding in its band; the click of another drum does not.
    strength = np.array([env[p + 20 : p + 80].mean() if p + 80 < len(env) else 0 for p in peaks])
    if not len(peaks):
        return []
    floor = np.percentile(strength, 90) * tail
    return sorted({round(place(full, int(p)) / 1000, 3) for p, k in zip(peaks, strength) if k >= floor})


def compare(found, true, tolerance=0.05):
    left, errors = list(found), []
    for t in true:
        near = min(left, key=lambda f: abs(f - t), default=None)
        if near is not None and abs(near - t) <= tolerance:
            errors.append(float((near - t) * 1000))
            left.remove(near)
    size = sorted(abs(e) for e in errors)
    return {"true": len(true), "found": len(errors), "missed": len(true) - len(errors), "extra": len(left),
            "median_ms": round(statistics.median(size), 1) if size else None,
            "p95_ms": round(size[int(0.95 * (len(size) - 1))], 1) if size else None,
            "worst_ms": round(size[-1], 1) if size else None,
            "bias_ms": round(statistics.median(errors), 1) if errors else None,
            "within_10ms": int(sum(e <= 10 for e in size))}


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("files", nargs="+")
    args.add_argument("--truth", action="store_true")
    args.add_argument("--out", default="out/hits")
    args = args.parse_args()
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    model = get_model("htdemucs").eval()
    for file in args.files:
        name = Path(file).name.split(".")[0]
        started = time.time()
        stem, rate = drums(file, model, device)
        hits = {"kick": find(stem, rate, 35, 110, 0.12, 0.3, place_kick), "snare": find(stem, rate, 1000, 4000, 0.09, 0.4, place)}
        Path(args.out).mkdir(parents=True, exist_ok=True)
        sf.write(f"{args.out}/{name}.drums.wav", stem, rate)
        Path(f"{args.out}/{name}.found.json").write_text(json.dumps({"source": "estimated", **hits}))
        report = {"name": name, "seconds": round(time.time() - started, 1), "kick": len(hits["kick"]), "snare": len(hits["snare"])}
        if args.truth:
            true = json.loads(Path(f"{args.out}/{name}.true.json").read_text())
            for k in hits:
                # A roll has hits less than 0.2 s apart; count single hits on their own.
                gaps = [min([abs(t - o) for o in true[k] if o != t], default=9) for t in true[k]]
                report[k] = compare(hits[k], true[k])
                report[k]["single_hits"] = compare(hits[k], [t for t, g in zip(true[k], gaps) if g >= 0.2])
                del report[k]["single_hits"]["extra"]
        print(json.dumps(report), flush=True)
