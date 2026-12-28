"""Proves what scripts/grade.py and scripts/style.py claim, on songs of ours whose score is known.

  study_test.py spoil FILE...       damages each song in seven ways, into out/style-truth/spoiled/
  study_test.py separate FILE...    separates songs once and keeps the parts (CPU, about 5 s of audio a second)
  study_test.py table NAME...       reads clean and spoiled versions, and writes scripts/spoils.json
  study_test.py truth NAME...       compares the style that was heard with the score
  study_test.py family              pairs that share how they are built, against pairs of songs that share nothing on purpose

Songs and scores come from scripts/style_truth.mjs. Results: docs/taste.md.
"""
import json, os, subprocess, sys, time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

import grade, style, taste

TRUTH = taste.ROOT / "out" / "style-truth"
SPOILED, PARTS = TRUTH / "spoiled", Path(os.environ.get("PARTS", TRUTH / "parts"))
KINDS = ["mp3_320", "mp3_128", "mp3_64", "clipped", "short", "mono", "phone"]


def encode(wav, out, kbps):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-b:a", f"{kbps}k", str(out)], check=True)


def write(out, audio):
    raw = np.clip(audio, -1, 1).T.astype("<f4").tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(taste.RATE), "-ac", "2", "-i", "-", "-c:a", "pcm_s24le", str(out)], input=raw, check=True)


def spoil(file):
    """Seven damaged copies. The phone is a simulation: no real phone or room was used."""
    from scipy.signal import butter, fftconvolve, sosfilt
    file, rate = Path(file), taste.RATE
    audio, name = taste.load(file), file.stem
    to = lambda kind, ext="wav": SPOILED / f"{name}.{kind}.{ext}"
    for kbps in (320, 128, 64):
        encode(file, to(f"mp3_{kbps}", "mp3"), kbps)
    write(to("clipped"), np.clip(audio * 10 ** (9 / 20), -0.99, 0.99))
    level = taste.uniform_filter1d((audio ** 2).mean(0), rate)[::rate]
    start = int(np.argmax([level[i: i + 12].sum() for i in range(max(len(level) - 20, 1))]))  # 20 s around its loudest 12
    write(to("short"), audio[:, max(start - 4, 0) * rate: (max(start - 4, 0) + 20) * rate])
    both = audio.mean(0)
    write(to("mono"), np.stack([both, both]))
    noise = np.random.default_rng(1)
    room = noise.standard_normal(int(0.35 * rate)) * np.exp(-np.arange(int(0.35 * rate)) / (0.07 * rate))
    room = room / np.sqrt((room ** 2).sum()) * 0.5
    room[0] = 1
    far = fftconvolve(both, room)[: len(both)]
    far = sosfilt(butter(3, [250, 7500], "bandpass", fs=rate, output="sos"), far)
    far = np.tanh(far / np.abs(far).max() * 2.5) * 0.5 + noise.standard_normal(len(far)) * 0.003
    write(to("phone"), np.stack([far, far]))


def separate(files):
    import torch
    from demucs.pretrained import get_model
    PARTS.mkdir(parents=True, exist_ok=True)
    torch.set_num_threads(3)
    model, started, seconds = get_model("htdemucs").eval(), time.time(), 0
    for file in map(Path, files):
        target = PARTS / f"{file.name}.npz"
        if target.exists():
            continue
        audio = taste.load(file)
        stems = taste.separate(audio, model, "cpu")
        np.savez(target, mix=audio.astype("float16"), **{k: v.astype("float16") for k, v in stems.items()})
        seconds += audio.shape[1] / taste.RATE
        print(f"{file.name}: {seconds:.0f} s of audio in {time.time() - started:.0f} s", flush=True)


def heard(file_name):
    """Everything both readers say about a separated song, or why it was refused."""
    held = np.load(PARTS / f"{file_name}.npz")
    parts = {k: held[k].astype("float32") for k in held.files}
    mix = parts.pop("mix")
    try:
        profile = taste.read(mix, parts, file_name, lenient=True)
    except SystemExit as why:
        return {"refused": str(why)}
    if not profile["problems"]:
        profile["style"] = style.read(mix, parts, profile)
    return profile


def files_of(name):
    clean = [p.name[:-4] for p in PARTS.glob("*.npz") if p.name.startswith(f"{name}.") and not any(k in p.name for k in KINDS)]
    return clean[0], {k: next((p.name[:-4] for p in PARTS.glob(f"{name}.{k}.*.npz")), None) for k in KINDS}


def table(names):
    wanted = [f for n in names for f in (files_of(n)[0], *files_of(n)[1].values()) if f]
    with ProcessPoolExecutor(4) as pool:
        found = dict(zip(wanted, pool.map(heard, wanted)))
    traits = [(path, text, close) for path, text, close in taste.TRAITS + style.TRAITS if close]
    out = {}
    for path, text, close in traits:
        kept, off = {}, {}
        for kind in KINDS:
            pairs = [(taste.pick(found[files_of(n)[0]], path), taste.pick(found[files_of(n)[1][kind]], path)) for n in names]
            pairs = [(a, None if b is None or np.isnan(b) else b) for a, b in pairs if a is not None and not np.isnan(a)]
            if len(pairs) < 3:
                continue
            miss = [abs(a - b) if b is not None else np.inf for a, b in pairs]
            kept[kind] = round(float(np.mean([m <= close / 2 for m in miss])), 2)
            off[kind] = None if np.isinf(np.median(miss)) else round(float(np.median(miss)), 3)
        out[text] = {"close": close / 2, "kept": kept, "median_error": off}
    # What we write when nobody pushes. The dark piano was written from the references, so it does not count.
    plain = [found[files_of(n)[0]] for n in names if n != "piano-wall-full"]
    values = {path: [v for v in (taste.pick(p, path) for p in plain) if v is not None and not np.isnan(v)] for path, _, _ in traits}
    usual = {path: round(float(np.median(v)), 3) for path, v in values.items() if len(v) >= 3}
    ours = {path: [None if v is None or np.isnan(v) else round(float(v), 3) for v in (taste.pick(p, path) for p in plain)] for path in usual}
    grade.SPOILS.write_text(json.dumps({"songs": len(names), "traits": out, "usual": usual, "ours": ours}, indent=1) + "\n")
    print("| Trait | " + " | ".join(KINDS) + " |\n| --- |" + " --- |" * len(KINDS))
    for text, row in out.items():
        print(f"| {text} | " + " | ".join("–" if k not in row["kept"] else f"{row['kept'][k]:.0%}" for k in KINDS) + " |")
    return found


def told(name):
    """The same traits, worked out from the score of a random song."""
    t = json.loads((TRUTH / f"{name}.json").read_text())
    p, bar, bars = t["p"], t["bar"], t["bars"]
    on = lambda *tracks: np.array([any(e["track"] in tracks and e["t"] < (b + 1) * bar - 0.01 and e["t"] + e["d"] > b * bar + 0.01 for e in t["events"]) for b in range(bars)])
    bass = [e for e in t["events"] if e["track"] == "bass"]
    lengths = np.array([e["d"] for e in bass]) / bar * 4
    moves = sum(1 for a, b in zip(bass, bass[1:]) if a["note"] != b["note"] and b["t"] - a["t"] - a["d"] < 0.02)
    plays = {"kick": on("kick"), "bass": on("bass"), "tones": on("pad"), "tops": on("hats")}
    return {"p": p, "plays": plays, "share_of_bars": plays["bass"].mean(), "note_beats": float(np.average(lengths, weights=lengths)), "sounds": float(lengths.sum() / 4 / plays["bass"].sum()),
            "moves_per_bar": moves / plays["bass"].sum(), "opens_octaves": float(np.log2(p["openTo"] / p["openFrom"])), "bars_without_lows": ((8 if p["bassIn"] == 8 else 0) + 2) / 2}


def rank(a, b):
    from scipy.stats import spearmanr
    return float(spearmanr(a, b)[0])


def apart(values, yes):
    """How well a number tells two groups apart: 1 always, 0.5 never."""
    a, b = [v for v, y in zip(values, yes) if y], [v for v, y in zip(values, yes) if not y]
    return float(np.mean([(x > y) + 0.5 * (x == y) for x in a for y in b])) if a and b else float("nan")


def truth(names):
    with ProcessPoolExecutor(4) as pool:
        found = dict(zip(names, pool.map(heard, [f"{n}.wav" for n in names])))
    kept = [n for n in names if found[n].get("style") and round(found[n]["first_bar_at"] / (240 / found[n]["tempo"]["bpm"])) == 0 and found[n]["bars"] in (24, 25)]
    print(f"{len(kept)} of {len(names)} were cut into the right bars; left out: {[n for n in names if n not in kept]}")
    true, mine = {n: told(n) for n in kept}, {n: found[n]["style"] for n in kept}
    for role in style.ROLES:
        wrong = {n: int((np.array(list(mine[n]["plays"][role]))[:24] == "#").__xor__(true[n]["plays"][role][:24]).sum()) for n in kept}
        print(f"{role}: right in {1 - sum(wrong.values()) / 24 / len(kept):.1%} of the bars; songs with a wrong bar: { {n: w for n, w in wrong.items() if w} }")
    for key, get in (("share_of_bars", lambda s: s["bass"]["share_of_bars"]), ("sounds", lambda s: s["bass"]["sounds"]), ("note_beats", lambda s: s["bass"]["note_beats"]), ("moves_per_bar", lambda s: s["bass"]["moves_per_bar"]),
                     ("opens_octaves", lambda s: s["light"]["opens_octaves"]), ("bars_without_lows", lambda s: s["tension"]["bars_without_lows"])):
        pairs = [(get(mine[n]), true[n][key], n) for n in kept if get(mine[n]) is not None]
        a, b = [x[0] for x in pairs], [x[1] for x in pairs]
        off = np.abs(np.subtract(a, b))
        print(f"{key}: median error {np.median(off):.2f}, worst {off.max():.2f} ({pairs[int(off.argmax())]}), rank {rank(a, b):.2f}")
    p = {k: [true[n]["p"][k] for n in kept] for k in true[kept[0]]["p"]}
    print(f"held against struck: dip {apart([mine[n]['tones']['dip_db'] for n in kept], [c == 'struck' for c in p['chords']]):.2f}, fall {apart([mine[n]['tones']['fall_db'] or 0 for n in kept], [c == 'struck' for c in p['chords']]):.2f}")
    print(f"room and tail: rank {rank([mine[n]['space']['tail_db'] for n in kept], p['room']):.2f}")
    print(f"spread and width: rank {rank([mine[n]['space']['wide_mid_db'] for n in kept], p['spread']):.2f}")
    print(f"riser and climb of the highs: {apart([mine[n]['tension']['highs_climb_db'] for n in kept], p['riser']):.2f}")
    return found


def families():
    """The sisters of style_truth.mjs against the 24 random songs. The limits of sort_family were set before this was run."""
    import study
    names = sorted(p.name[:-4] for p in PARTS.glob("*.npz") if p.name.startswith(("sister-", "seed-")))
    with ProcessPoolExecutor(4) as pool:
        found = dict(zip(names, pool.map(heard, names)))
    found = {n: p for n, p in found.items() if p.get("style")}
    seeds, trusted = [p for n, p in found.items() if n.startswith("seed-")], {"do_not_trust": []}
    outside = {path: [taste.pick(p, path) for p in seeds] for path, _, _ in study.TRAITS}
    outside = {path: [None if x is None or np.isnan(x) else x for x in v] for path, v in outside.items()}
    chance = study.by_chance(outside)
    print(f"{len(seeds)} songs outside. Signature traits of their {len(chance)} pairs: median {np.median(chance):.0f}, 95 of 100 have {np.percentile(chance, 95):.0f} or fewer, most {max(chance)}")
    kinds, seen, total = {}, 0, 0
    for n in sorted({n.rsplit("-", 1)[0] for n in found if n.startswith("sister-")}):
        pair = [found.get(f"{n}-{i}.wav") for i in (1, 2)]
        if None in pair:
            print(f"{n}: one of the two was refused")
            continue
        rows = study.sort_family(pair, [trusted, trusted], outside)
        mine = [r["trait"] for r in rows if r["kind"] == "signature"]
        total, seen = total + 1, seen + (len(mine) > np.percentile(chance, 95))
        print(f"{n}: {len(mine)} signature, above {np.mean(np.array(chance) < len(mine)):.0%} of the pairs outside: {'; '.join(mine)}")
        for r in rows:
            kinds.setdefault(r["trait"], []).append(r["kind"])
    print(f"Families seen: {seen} of {total}\n\n| Trait | signature | between | genre | free |\n| --- | --- | --- | --- | --- |")
    for text, got in kinds.items():
        print(f"| {text} | " + " | ".join(str(got.count(k)) for k in ("signature", "between", "genre", "free")) + " |")


if __name__ == "__main__":
    what, *rest = sys.argv[1:]
    if what == "spoil":
        SPOILED.mkdir(parents=True, exist_ok=True)
        with ProcessPoolExecutor(3) as pool:
            list(pool.map(spoil, rest))
    elif what == "separate":
        separate(rest)
    elif what == "table":
        table(rest)
    elif what == "truth":
        truth(rest)
    elif what == "family":
        families()
    else:
        sys.exit(__doc__)
