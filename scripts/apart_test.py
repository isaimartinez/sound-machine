"""Proves scripts/apart.py on songs of ours, whose parts are known. Songs and truth come from scripts/apart_truth.mjs.

  apart_test.py separate NAME...   separates each song once (CPU) and keeps the parts
  apart_test.py voice NAME AT=FILE... puts sung voices over a song of ours, each at a second of it, as the song NAME-voice
  apart_test.py score NAME...      takes each song apart and compares it with the truth: the tables of docs/take-apart.md

How much of a part is right: in each second, the part that came out is explained with all the true parts at once. What its own
true part explains is right, what the others explain leaked, and what nobody explains was added by the separation.
"""
import json, sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np

import apart, taste
from detect_hits import compare
from taste import NOTES, RATE

TRUTH = taste.ROOT / "out" / "apart-truth"
TUNES = set("lead toll choked harp harpDrop reed theme solo body edge climb above hum thumb pull arp riff muffled glide bowed voice marimba answer alone roller piano octave horn double".split())  # the tracks of our songs that carry a tune
NOISE = set("breath wind riser lift dust pressure noise".split())  # and those that are only noise
OWN = {"tune": "tune", "back": "back", "air": "air", "kick": "kick", "snare": "snare", "hats": "hats", "percussion": "percussion", "bass": "bass", "other": "melody", "vocals": "voice"}


def true_parts(folder):
    return {f.stem: taste.load(f).mean(0) for f in sorted(folder.glob("*.wav")) if f.stem != "mix" and np.abs(taste.load(f)).max() > 1e-4}


def shares(rows, truth):
    """For each row, the energy that is right, leaked and added (they add up to 1), and how much of the true part is in it."""
    names, n = list(truth), min(min(len(x) for x in truth.values()), min(len(x) for x in rows.values()))
    energy = {r: np.zeros(3) for r in rows}
    held = {r: dict.fromkeys(names, 0.0) for r in rows}
    for a in range(0, n - RATE + 1, RATE):
        basis = np.stack([truth[k][a: a + RATE] for k in names]).astype("float64")
        power = (basis ** 2).sum(1)
        use = np.flatnonzero(power > 1e-3)
        if not len(use):
            continue
        square = basis[use] @ basis[use].T
        square[np.diag_indices(len(use))] *= 1 + 1e-6
        for r, x in rows.items():
            x = x[a: a + RATE].astype("float64")
            weights = np.linalg.solve(square, basis[use] @ x)
            whole = weights @ basis[use]
            own = np.zeros(RATE)
            for k, i in enumerate(use):
                held[r][names[i]] += abs(weights[k]) * power[i]
                if names[i] == OWN[r]:
                    own = weights[k] * basis[i]
            energy[r] += [(own ** 2).sum(), ((whole - own) ** 2).sum(), ((x - whole) ** 2).sum()]
    out = {}
    for r in rows:
        right, leaked, added = energy[r] / max(energy[r].sum(), 1e-9)
        everywhere = sum(held[k].get(OWN[r], 0) for k in rows)
        out[r] = {"right": right, "leaked": leaked, "added": added, "caught": held[r].get(OWN[r], 0) / everywhere if everywhere else None,
                  "from": max((k for k in names if k != OWN[r]), key=lambda k: held[r][k], default=None)}
    return out


def joined(times, apart_by=0.02):
    out = []
    for t in sorted(times):
        if not out or t - out[-1] > apart_by:
            out.append(t)
    return out


def rate(found, true, near=0.05):
    c = compare(list(found), list(true), near)
    return {"true": c["true"], "found": c["found"], "extra": c["extra"], "median_ms": c["median_ms"]}


def true_chord(events, a, b):
    """Root and mode from the notes of the score in that stretch: the root is the bass note that lasts longest."""
    low, high = np.zeros(12), np.zeros(12)
    for e in events:
        over = min(b, e["t"] + e["d"]) - max(a, e["t"])
        if e["note"] is not None and over > 0 and e["part"] in ("bass", "melody"):
            (low if e["part"] == "bass" else high)[int(round(e["note"])) % 12] += over
    if low.max() <= 0 or high.sum() <= 0:
        return None
    root = int(low.argmax())
    minor, major = high[(root + 3) % 12], high[(root + 4) % 12]
    return None if minor == major else NOTES[root] + ("m" if minor > major else "")


def bass_score(found, events):
    """Each true note: is there one that starts within 60 ms, and is it the right one? Notes of layers count once."""
    true = {}
    for e in events:
        if e["part"] == "bass" and e["note"] is not None:
            key = round(e["t"], 2)
            true[key] = min(true.get(key, 999), e["note"])
    left, hit, same, octave = list(found), 0, 0, 0
    for t in sorted(true):
        near = min(left, key=lambda f: abs(f["t"] - t), default=None)
        if near and abs(near["t"] - t) <= 0.06:
            left.remove(near)
            hit += 1
            same += near["note"] % 12 == round(true[t]) % 12
            octave += near["note"] == round(true[t])
    return {"true": len(true), "found": hit, "right_note": same, "right_octave": octave, "extra": len(left)}


def sounding(x):
    """Where a voice alone sounds, every 10 ms."""
    env = taste.db(taste.uniform_filter1d(x.astype("float64") ** 2, 2048)[::taste.HOP])
    return env > np.percentile(env, 95) - 25


def add_voice(name, voices, under=4):
    """Our songs have no voice, so two takes of the trial of a sung voice go on top, 4 dB under the song. They were separated
    from their own backing once, which may make them easier to separate again."""
    import shutil
    import soundfile as sf
    source, folder = TRUTH / name, TRUTH / f"{name}-voice"
    folder.mkdir(exist_ok=True)
    mix = taste.load(source / "mix.wav")
    voice = np.zeros_like(mix)
    for entry in voices:
        at, file = entry.split("=", 1)
        x, start = taste.load(file), int(float(at) * RATE)
        x = x[:, : voice.shape[1] - start]
        alone, song = x.mean(0), mix[:, start: start + x.shape[1]].mean(0)
        on = np.repeat(sounding(alone), taste.HOP)[: len(alone)]
        gain = np.sqrt((song ** 2).mean() / (alone[: len(on)][on] ** 2).mean()) * 10 ** (-under / 20)
        voice[:, start: start + x.shape[1]] += gain * x
    for f in source.glob("*.wav"):
        if f.stem != "mix":
            shutil.copy(f, folder / f.name)
    shutil.copy(source / "truth.json", folder / "truth.json")
    sf.write(folder / "voice.wav", voice.T, RATE, subtype="FLOAT")
    sf.write(folder / "mix.wav", (mix + voice).T * 0.8, RATE, subtype="FLOAT")


def heard(x, truth, on):
    """What is in `x`, one second at a time and only in the seconds of `on`: how much of each true part, and what is neither. In dB, against the truth."""
    names, power, kept, rest, whole = list(truth), dict.fromkeys(truth, 0.0), dict.fromkeys(truth, 0.0), 0.0, 0.0
    for i in np.flatnonzero(on):
        a = slice(i * RATE, (i + 1) * RATE)
        basis = np.stack([truth[k][:, a].ravel() for k in names]).astype("float64")
        y = x[:, a].ravel().astype("float64")
        square = basis @ basis.T + 1e-6 * np.eye(len(names)) * max((basis ** 2).sum(1).max(), 1e-9)
        weights = np.linalg.solve(square, basis @ y)
        rest += ((y - weights @ basis) ** 2).sum()
        for k, w, b in zip(names, weights, basis):
            power[k] += (b ** 2).sum()
            kept[k] += ((w * b) ** 2).sum()
    level = lambda v, of: round(float(10 * np.log10(max(v, 1e-12) / max(of, 1e-12))), 1)
    return {k: level(kept[k], power[k]) for k in names} | {"neither": {k: level(rest, power[k]) for k in names}}


def with_and_without(name, start, sung, model, under=4):
    """The voice alone, and the song without it in two ways, on one stretch of a song of ours with a sung take on top. Nothing is written."""
    back = taste.load(TRUTH / name / "mix.wav")[:, int(start * RATE):][:, : sung.shape[1]]
    seconds = back.shape[1] // RATE
    back, voice = back[:, : seconds * RATE], sung[:, : seconds * RATE]
    on = np.repeat(sounding(voice.mean(0)), taste.HOP)[: voice.shape[1]]
    voice = voice * np.sqrt((back ** 2).mean() / (voice[:, : len(on)][:, on] ** 2).mean()) * 10 ** (-under / 20)
    mix = (back + voice) * 0.7
    truth = {"song": back * 0.7, "voice": voice * 0.7}
    sings = np.array([on[i * RATE: (i + 1) * RATE].mean() > 0.3 for i in range(seconds)])
    stems = taste.separate(mix, model, "cpu")
    ways = {"minus": mix - stems["vocals"], "sum": sum(x for k, x in stems.items() if k != "vocals")}
    out = {"voice": heard(stems["vocals"], truth, sings)}
    for k, x in ways.items():
        rest = np.repeat(~sings, RATE)
        out[k] = heard(x, truth, sings) | {"nobody sings": round(float(taste.db(((x - truth["song"])[:, rest] ** 2).sum()) - taste.db((truth["song"][:, rest] ** 2).sum())), 1) if rest.any() else None}
    return out


def split_of_the_rest(folder, rows, found, events):
    """The tune against everything else that the model calls "other": the audio, and the note that the page writes."""
    alone = {f.stem: taste.load(f).mean(0) for f in sorted((folder / "tracks").glob("*.wav"))}
    rows = {"second": 0} | rows
    truth = {"tune": sum(x for k, x in alone.items() if k in TUNES), "back": sum(x for k, x in alone.items() if k not in TUNES | NOISE)}
    if NOISE & set(alone):
        truth["air"] = sum(alone[k] for k in NOISE & set(alone))
    got = shares({k: rows[k] for k in ("tune", "back", "air")}, {k: v for k, v in truth.items() if not isinstance(v, int)})
    half = shares({k: rows["tune"] + rows["second"] + rows["back"] + rows["air"] for k in ("tune", "back", "air")}, {k: v for k, v in truth.items() if not isinstance(v, int)})
    n = int(found["seconds"] * 100) + 1
    want, wrote = [set() for _ in range(n)], np.full(n, -1)
    for e in events:
        if e["track"] in TUNES and e["note"] is not None and e["force"] > 0:
            for i in range(int(e["t"] * 100), min(int((e["t"] + e["d"]) * 100), n)):
                want[i].add(round(e["note"]))
    for h in next(r["hits"] for r in found["rows"] if r["name"] == "tune"):
        wrote[int(h["t"] * 100): int((h["t"] + h["d"]) * 100)] = h["note"]
    both = [i for i in range(n) if want[i] and wrote[i] >= 0]
    return {"audio": got, "before": {k: v["right"] for k, v in half.items()}, "sounds": sum(map(bool, want)) / n, "written": len(both) / max(sum(map(bool, want)), 1),
            "right": sum(wrote[i] % 12 in {w % 12 for w in want[i]} for i in both) / max(len(both), 1), "octave": sum(wrote[i] in want[i] for i in both) / max(len(both), 1),
            "without": sum(wrote[i] >= 0 for i in range(n) if not want[i]) / max(sum(not w for w in want), 1)}


def notes_of_the_rest(found, events):
    """The notes of both rows of the rest against those of the score, every 10 ms, without the octave: how many of the written ones are
    right, how many of the true ones are written, and how many would be right by chance."""
    n = int(found["seconds"] * 100) + 1
    want, wrote = np.zeros((12, n), bool), np.zeros((12, n), bool)
    for e in events:
        if e["part"] == "melody" and e["note"] is not None and e["force"] > 0:
            want[round(e["note"]) % 12, int(e["t"] * 100): int((e["t"] + e["d"]) * 100)] = True
    for row in found["rows"]:
        for h in row["hits"] if row["name"] in ("tune", "second", "back") else []:
            wrote[h["note"] % 12, int(h["t"] * 100): int((h["t"] + h["d"]) * 100)] = True
    both, busy = (want & wrote).sum(), wrote.any(0)
    return {"right": both / max(wrote.sum(), 1), "caught": both / max(want.sum(), 1), "chance": want[:, busy].mean() if busy.any() else 0}


def one(name):
    folder = TRUTH / name
    audio, stems, _ = apart.separated(folder / "mix.wav", folder / "parts")
    found, true, truth = apart.take(audio, stems), json.loads((folder / "truth.json").read_text()), true_parts(folder)
    rows = {r["name"]: r["audio"] for r in found["rows"] if r["share_db"] > -90}
    tune = split_of_the_rest(folder, rows, found, true["events"]) if "tune" in rows and any(f.stem in TUNES for f in (folder / "tracks").glob("*.wav")) else None
    if "tune" in rows:
        rows["other"] = rows.pop("tune") + rows.pop("back") + rows.pop("air") + rows.pop("second", 0)
    if "low" in rows:  # in the truth, any drum that is not a kick, a snare or a cymbal is percussion
        rows["percussion"] = rows["percussion"] + rows.pop("low")
    hits = {"low": []} | {r["name"]: r["hits"] for r in found["rows"]}
    events, times = true["events"], lambda row: [h["t"] for h in hits[row]]
    # The drums as they came from the model, which the split cannot improve.
    drums = shares({"drums": stems["drums"].mean(0)} | {k: stems[k].mean(0) for k in ("bass", "other", "vocals")},
                   {"drums": sum(truth[k] for k in apart.DRUMS + ("percussion",) if k in truth)} | {k: truth[k] for k in truth if k not in apart.DRUMS + ("percussion",)}) if OWN.setdefault("drums", "drums") else None
    out = {"name": name, "parts": shares(rows, truth) | {"drums": drums["drums"]}, "level": {r["name"]: r["share_db"] for r in found["rows"]}, "present": sorted(truth),
           "kick": rate(times("kick"), true["kick"]), "snare": rate(times("snare"), true["snare"]),
           "hats": rate(times("hats"), joined(e["t"] for e in events if e["part"] == "hats")),
           "low": rate(times("low"), joined(e["t"] for e in events if e["part"] == "percussion")),
           "bass": bass_score(hits["bass"], events), "problems": found["problems"], "harmony": found["harmony"], "tune": tune, "notes": notes_of_the_rest(found, true["events"])}
    if "voice" in truth:
        real = sounding(truth["voice"])
        marked = np.zeros(len(real), bool)
        for h in hits["vocals"]:
            marked[int(h["t"] * 100): int((h["t"] + h["d"]) * 100)] = True
        out["voice"] = {"sounds": float(real.mean()), "marked_of_it": float(marked[real].mean()), "marked_without_it": float(marked[~real].mean())}
    if found["bar"]:
        off = found["first"] / true["bar"]
        out |= {"bpm": [found["bpm"], true["bpm"]], "beats_off": round((off - round(off)) * 4, 2)}
        right = total = root = 0
        for i in range(int(true["seconds"] / true["bar"] * 2)):
            a, b = i * true["bar"] / 2, (i + 1) * true["bar"] / 2
            want, mid = true_chord(events, a, b), (a + b) / 2
            if want:
                got = next((c["name"] for c in found["chords"] if c["from"] <= mid < c["to"]), None)
                total, right, root = total + 1, right + (got == want), root + (got is not None and got.rstrip("m") == want.rstrip("m"))
        out["chords"] = {"true": total, "right": right, "right_root": root}
    return out


def show(results):
    pc = lambda v: "–" if v is None else f"{v:.0%}"
    rows = ["drums", "kick", "snare", "hats", "percussion", "bass", "other", "vocals"]
    print("| Song | " + " | ".join(rows) + " |\n| --- |" + " --- |" * len(rows))
    for r in results:
        cell = lambda k: "" if k not in r["parts"] else f"({r['level'][k]:.0f} dB)" if k != "drums" and OWN[k] not in r["present"] else f"{pc(r['parts'][k]['right'])}, {pc(r['parts'][k]['caught'])}"
        print(f"| {r['name']} | " + " | ".join(cell(k) for k in rows) + " |")
    print("\n| Song | bpm | line, in beats | kicks | another low drum | snares | hats | bass notes: found, right, octave | chords, roots | key |\n|" + " --- |" * 10)
    for r in results:
        tick = lambda k: f"{r[k]['found']}/{r[k]['true']} +{r[k]['extra']}"
        b, c, h = r["bass"], r.get("chords"), r["harmony"]
        print(f"| {r['name']} | " + (f"{r['bpm'][0]:.2f} of {r['bpm'][1]:g} | {r['beats_off']}" if "bpm" in r else f"{'; '.join(r['problems'])} | –") + f" | {tick('kick')} | {tick('low') if r['low']['found'] + r['low']['extra'] else 'none'} | {tick('snare')} | {tick('hats')} | "
              f"{b['found']}, {b['right_note']}, {b['right_octave']} of {b['true']} +{b['extra']} | " + (f"{c['right']}, {c['right_root']} of {c['true']}" if c else "–") + f" | {h['key']}{'' if h['sure'] else '?'} |")

    if any(r["tune"] for r in results):
        print("\n| Song | there is a tune | before the split: tune, chords, noise | Línea principal | Acordes | Fondo | a note is written | right note | right octave | written with no tune |\n|" + " --- |" * 10)
    for r in results:
        if t := r["tune"]:
            pair = lambda k: f"{pc(t['audio'][k]['right'])}, {pc(t['audio'][k]['caught'])}"
            before = ", ".join(pc(t["before"][k]) for k in ("tune", "back", "air"))
            print(f"| {r['name']} | {pc(t['sounds'])} | {before} | {pair('tune')} | {pair('back')} | {pair('air')} | {pc(t['written'])} | {pc(t['right'])} | {pc(t['octave'])} | {pc(t['without'])} |")

    print("\n| Song | written notes that are right | true notes that are written | right by chance |\n|" + " --- |" * 4)
    for r in results:
        print(f"| {r['name']} | {pc(r['notes']['right'])} | {pc(r['notes']['caught'])} | {pc(r['notes']['chance'])} |")

    for r in results:
        if "voice" in r:
            print(f"\n{r['name']}: the voice sounds in {r['voice']['sounds']:.0%} of the time; marked in {r['voice']['marked_of_it']:.0%} of it, and in {r['voice']['marked_without_it']:.0%} of the rest")


if __name__ == "__main__":
    action, names = sys.argv[1], sys.argv[2:]
    if action == "separate":
        for name in names:
            apart.separated(TRUTH / name / "mix.wav", TRUTH / name / "parts")
            print(name, flush=True)
    elif action == "voice":
        add_voice(names[0], names[1:])
    elif action == "without":  # without SUNG.wav FROM-TO NAME=START...
        from demucs.pretrained import get_model
        a, b = map(float, names[1].split("-"))
        sung = taste.load(names[0])[:, int(a * RATE): int(b * RATE)]
        print("| Song | model | voice alone: song in it, neither | way | voice left | song kept | neither | wrong when nobody sings |\n|" + " --- |" * 8)
        for kind in ("htdemucs", "htdemucs_6s"):
            model = get_model(kind).eval()
            for name, start in (n.split("=") for n in names[2:]):
                got = with_and_without(name, float(start), sung, model)
                v = got["voice"]
                for way in ("minus", "sum"):
                    w = got[way]
                    print(f"| {name} | {kind} | {v['song']} dB, {v['neither']['voice']} dB | {way} | {w['voice']} dB | {w['song']} dB | {w['neither']['song']} dB | {w['nobody sings']} dB |", flush=True)
    else:
        with ProcessPoolExecutor(3) as pool:
            results = list(pool.map(one, names))
        (TRUTH / "results.json").write_text(json.dumps(results, indent=1, default=float))
        show(results)
