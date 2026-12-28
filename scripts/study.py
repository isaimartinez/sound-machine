"""Learns the taste and the style of one group of references, and commits to a direction. The practice loop is in docs/taste.md.

  study.py read --group dark a.mp3 b.mp3 --likes "the dark air" --likes "how it opens"
      grades each file, reads it, and writes out/taste/GROUP/{profile.json,brief.md}
      one --likes per song, in the same order, in the words of the owner; "" when nobody said it
      --on 2 makes the second song the one of this round: its traits are pushed, and the others are context
      --push 1 4 6 commits to other traits of the ranking than the first three
  study.py check new.mp3 --group dark
      a sketch against the brief, BEFORE anybody listens: is it closer to the references than what we usually write,
      are the pushed traits there, and is any tune too close to one of theirs. --quick leaves out the tunes, which take
      minutes because the references are separated again; run it whole before sending anything
  study.py round --group dark --by safe=A.js --by bold=B.js --steps 0.85 1.21 --references ref-4 --likes "..."
      writes one round in docs/practice-log.jsonl. --steps is the distance of the FIRST attempt, as `check` gave it
  study.py round --number 1 --group dark --verdict "..." --lesson "..."
      adds what the owner said to that round, and nothing that they did not say
      --judged "..." keeps apart what a session measured or thinks; it is never a lesson
  study.py family --group close a.mp3 b.mp3
      two or three songs that feel like one: what they share and other songs do not (the signature), what they share with
      everything (the genre), and what they leave free. It writes no melody and no chords: those have to be new
  study.py log
      every round, to see whether the first attempt gets closer with time

It runs on the CPU, so it needs no turn of the GPU. No melody, chord or sound is written down: the check of tunes reads
the references again each time. Run it with .engines/demucs/venv/bin/python after `. .engines/env.sh`.
"""
import argparse, hashlib, json, sys
from datetime import date
from itertools import combinations
from pathlib import Path

import numpy as np

import grade, similar, style, taste
from taste import ROOT, number, pick

LOG = ROOT / "docs" / "practice-log.jsonl"
TRAITS = [t for t in taste.TRAITS + style.TRAITS if t[2]]
# What each end of a trait sounds like. A trait without words is reported but never pushed.
WORDS = {
    "form.first_drop_at": ("the weight arrives almost at once", "it makes you wait for the weight"),
    "form.lift_db": ("the drop slides in, with no jump in level", "the drop jumps out"),
    "groove.kicks_per_bar": ("few kicks", "a kick on every beat or more"),
    "groove.offbeat_kicks": ("the kick stays on the beat", "the kick is broken and off the beat"),
    "space.gap_share": ("there is never empty air", "the drop is cut by holes"),
    "change.like_last_bar": ("no two bars are the same", "a bar repeats until it hypnotises"),
    "harmony.movement": ("the harmony hardly moves", "the harmony never rests"),
    "texture.width_db": ("narrow, close to the centre", "very wide"),
    "texture.crest_db": ("dense and pressed", "loose, with sharp hits"),
    "texture.bands_db.sub": ("little under 60 Hz", "a floor under 60 Hz that you feel"),
    "texture.bands_db.bass": ("a thin bass", "the bass is the biggest thing"),
    "texture.bands_db.low_mid": ("hollow under the tune", "warm and thick at 200 to 800 Hz"),
    "texture.bands_db.mid": ("the middle is left dark", "the middle is in your face"),
    "texture.bands_db.high": ("dark: hardly anything over 3 kHz", "bright highs on top"),
    "texture.bands_db.air": ("no air: closed on top", "open, airy top"),
    "style.bass.share_of_bars": ("long stretches with no bass", "the bass hardly ever leaves"),
    "style.bass.sounds": ("the bass stabs and stops", "the bass never lets go"),
    "style.bass.note_beats": ("short bass notes", "long bass notes that sing"),
    "style.bass.moves_per_bar": ("the bass sits on one note", "the bass walks"),
    "style.tones.dip_db": ("the tones hold like a wall", "the tones are struck and leave room"),
    "style.tones.fall_db": ("the hits ring on", "the hits die at once"),
    "style.light.start_hz": ("it starts behind a wall", "it starts wide open"),
    "style.light.drop_hz": ("the tones stay closed even in the drop", "the tones are wide open in the drop"),
    "style.light.opens_octaves": ("it does not open: it is what it is from the start", "it uncovers itself little by little"),
    "style.space.wide_low_db": ("the bass is a single point", "the bass is spread"),
    "style.space.wide_mid_db": ("the middle is narrow", "the middle surrounds you"),
    "style.space.wide_high_db": ("the highs are narrow", "the highs surround you"),
    "style.tension.highs_climb_db": ("nothing climbs before the drop", "the highs climb into the drop"),
    "style.tension.bars_without_lows": ("the lows never leave", "the lows go away long before the drop"),
    "style.tension.change_every_bars": ("layers come and go all the time", "each layer stays for a long time"),
}
# Traits that say the same thing twice. Only the strongest of each family is pushed.
FAMILIES = {"texture.bands_db.high": "light", "texture.bands_db.air": "light", "texture.bands_db.mid": "light", "style.light.start_hz": "light", "style.light.drop_hz": "light",
            "texture.bands_db.sub": "lows", "texture.bands_db.bass": "lows", "texture.bands_db.low_mid": "warmth", "style.tension.bars_without_lows": "wait", "form.first_drop_at": "wait"}
# Judged by ear, one line each in the study. Nothing here is measured.
QUESTIONS = [
    "Which part carries the tune, and does something answer it?",
    "What is the one sound that you would recognise the song by? Describe how it behaves, never copy it.",
    "Is there dirt or saturation, and on which part?",
    "How far away is each part: in the room with you, next door, or at the end of a hall?",
    "In the moment before the drop, what is it that makes you wait?",
    "What does it leave out that you expected?",
]


def usual():
    """What our own songs do when nobody pushes: the median of the ones used in the tests."""
    return json.loads(grade.SPOILS.read_text())["usual"]


def rate(profiles, grades, on=None):
    """The traits that make these references different from what we usually write, the strongest first.
    With `on`, those of that song alone, and how many of the group share them."""
    out, normal = [], usual()
    for path, text, close in TRAITS:
        if path not in WORDS or normal.get(path) is None:
            continue
        values = [None if text in g["do_not_trust"] else pick(p, path) for p, g in zip(profiles, grades)]
        steps = [None if v is None else (v - normal[path]) / close for v in values]
        lead = [v for v in ([steps[on]] if on is not None else steps) if v is not None]
        if not lead or len(lead) < (1 if on is not None else len(profiles)) or len(set(np.sign(lead))) > 1 or min(map(abs, lead)) < 1:
            continue
        up = lead[0] > 0
        used = [values[on]] if on is not None else values
        edge = max(used) if up else min(used)
        out.append({"path": path, "trait": text, "family": FAMILIES.get(path, path), "far": round(float(min(map(abs, lead))), 2), "is": WORDS[path][up], "never": WORDS[path][not up], "usual": normal[path], "values": used,
                    "safe": round(float(np.median(used)), 3), "bold": round(float(normal[path] + 1.5 * (edge - normal[path])), 3),
                    "shared": sum(1 for v in steps if v is not None and abs(v) >= 1 and (v > 0) == up)})
    return sorted(out, key=lambda r: -r["far"])


def strongest(ranking, count=3):
    """The first of each family: three names for the same darkness would not be three traits."""
    out = {}
    for r in ranking:
        out.setdefault(r["family"], r)
    return list(out.values())[:count]


def one_group(songs):
    """Bright and dark references in one group cancel each other out."""
    steps = [abs(s["texture"]["bands_db"]["high"] - usual()["texture.bands_db.high"]) / 3 for s in songs]
    return not (max(steps) >= 1.5 and min(steps) < 0.75)


def ours():
    """The numbers of our own songs, one by one: what a trait does outside a family."""
    return json.loads(grade.SPOILS.read_text())["ours"]


def sort_family(profiles, grades, outside):
    """Each trait is signature (they agree, and few songs outside do the same), genre (they agree, and so does at least half),
    between, or free (they differ). `outside` gives, for each trait, the value of every other song."""
    out = []
    for path, text, close in TRAITS:
        values = [None if text in g["do_not_trust"] else pick(p, path) for p, g in zip(profiles, grades)]
        others = [v for v in outside.get(path, []) if v is not None]
        if any(v is None or np.isnan(v) for v in values) or len(others) < 4:
            continue
        near = float(np.mean([abs(v - np.mean(values)) <= close / 2 for v in others]))
        kind = "free" if max(values) - min(values) > close / 2 else "signature" if near <= 0.25 else "genre" if near >= 0.5 else "between"
        out.append({"path": path, "trait": text, "values": values, "outside": round(near, 2), "kind": kind})
    return sorted(out, key=lambda r: r["outside"])


def by_chance(outside):
    """How many signature traits two songs get that have nothing to do with each other: every pair of the ones outside."""
    size = max(map(len, outside.values()))
    trusted = {"do_not_trust": []}
    nest = lambda i: {path: v[i] for path, v in outside.items()}
    found = []
    for a, b in combinations(range(size), 2):
        rest = {path: [x for k, x in enumerate(v) if k not in (a, b)] for path, v in outside.items()}
        found.append(sum(r["kind"] == "signature" for r in sort_family([unfold(nest(a)), unfold(nest(b))], [trusted, trusted], rest)))
    return found


def unfold(flat):
    """{"a.b": 1} as {"a": {"b": 1}}, the shape that `pick` reads."""
    out = {}
    for path, v in flat.items():
        *folders, last = path.split(".")
        at = out
        for f in folders:
            at = at.setdefault(f, {})
        at[last] = v
    return out


def family(args):
    if len(args.files) < 2:
        sys.exit("A family needs two songs or more.")
    model, songs = brain(), []
    for file in args.files:
        song, _ = hear(file, model)
        if song["problems"]:
            sys.exit(f"The bars of {Path(file).name} could not be found: " + "; ".join(song["problems"]))
        songs.append(song | {"input": grade.grade(file, "", song)})
    rows = sort_family(songs, [s["input"] for s in songs], ours())
    chance = by_chance({r["path"]: ours()[r["path"]] for r in rows})  # over the same traits: a weak file leaves fewer
    mine = sum(r["kind"] == "signature" for r in rows)
    out = [f"# Family: {args.group}", ""] + [grade.told(f"S{i + 1}", s["input"]) for i, s in enumerate(songs)]
    out += ["", f"{mine} signature traits. Pairs of our songs that nobody called a family have {np.median(chance):.0f} (between {min(chance)} and {max(chance)}).",
            "So the numbers see a family here, among the few songs that they know." if mine > np.percentile(chance, 95) else "So the numbers do NOT tell this family from any other two songs. The list below is a guess: find by ear what ties them.", ""]
    for kind, title in (("signature", "Signature: keep it in a sister song"), ("between", "Shared, and not rare: not decided"), ("genre", "Genre: any song does it, so it ties nothing"), ("free", "Free: change it")):
        out += [f"## {title}", ""] + ([f"- {r['trait']}: {', '.join(number(v) for v in r['values'])} ({r['outside']:.0%} of the songs outside)" for r in rows if r["kind"] == kind] or ["- nothing"]) + [""]
    out += ["The melody, the chords and the words of a sister song are always new. What the owner calls the signature wins over this list.", ""]
    folder = ROOT / "out" / "taste" / args.group
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "family.md").write_text("\n".join(out))
    print("\n".join(out))


def commit(group, songs, ranking, pushed, on=None):
    labels = [f"S{i + 1}" for i in range(len(songs))]
    out = [f"# {group}", "", "## What went in", ""] + [grade.told(l, s["input"]) for l, s in zip(labels, songs)]
    said = [f'- {l}: "{s["input"]["sentence"]}"' for l, s in zip(labels, songs) if s["input"]["sentence"]]
    out += ["", "## What the owner likes", ""] + (said or ["Nobody has said it. Everything under this line is a guess about what matters."])
    out += ["", "## The commitment", "", f"{'These traits define the group' if on is None else f'These traits define S{on + 1}, the song of this round'}. Push them; do not average them with anything. Safe is what the references do. Bold goes past them, half as far again from what we usually write.", "",
            "| | Trait | We usually | Safe | Bold |", "| --- | --- | --- | --- | --- |"]
    out += [f"| **{r['is']}** | {r['trait']} | {number(r['usual'])} | {number(r['safe'])} | {number(r['bold'])} |" for r in pushed]
    out += ["", "**Must not appear:** " + "; ".join(r["never"] for r in pushed) + ".", "", "Everything else stays plain, so that these are heard.", "",
            "## The rest of the ranking", "", "How far each trait is from what we usually write, in steps that can be heard as different. Traits spoiled by a weak file are already out.", ""]
    out += [f"{i + 1}. {r['is']} ({r['trait']}: {', '.join(number(v) for v in r['values'])}; we usually {number(r['usual'])}; {number(r['far'])} steps; {r['shared']} of {len(songs)} songs)" for i, r in enumerate(ranking)]
    out += ["", "## How it is built, bar by bar", "", "`#` sounds, `.` does not.", "", "```"]
    for l, s in zip(labels, songs):
        if "style" in s:
            out += [f"{l} {role:<6} " + " ".join(s["style"]["plays"][role][i: i + 8] for i in range(0, s["bars"], 8)) for role in style.ROLES]
    out += ["```", "", "## To answer by ear", "", "These are judgement, not measurement. Answer them before writing a note.", ""] + [f"- {q}" for q in QUESTIONS]
    return "\n".join(out) + "\n"


def hear(file, model):
    audio = taste.load(file)
    stems = taste.separate(audio, model, "cpu")
    song = taste.read(audio, stems, file, lenient=True)
    if not song["problems"]:
        song["style"] = style.read(audio, stems, song)
    return song, stems


def brain():
    from demucs.pretrained import get_model
    return get_model("htdemucs").eval()


def read(args):
    likes = (args.likes or []) + [""] * len(args.files)
    model, songs = brain(), []
    for file, sentence in zip(args.files, likes):
        song, _ = hear(file, model)
        songs.append(song | {"input": grade.grade(file, sentence, song), "sha256": hashlib.sha256(Path(file).read_bytes()).hexdigest(), "file": str(Path(file).resolve())})
    on = args.on - 1 if args.on else None
    ranking = rate(songs, [s["input"] for s in songs], on)
    if not one_group(songs):
        print("These songs are not one group: some are dark and some are not. Mixing them gives a style that is neither. Read them apart.\n")
    chosen = [ranking[i - 1] for i in args.push] if args.push else strongest(ranking)
    folder = ROOT / "out" / "taste" / args.group
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "profile.json").write_text(json.dumps({"version": 2, "source": "estimated", "songs": songs, "on": on, "pushed": chosen}, indent=1) + "\n")
    text = taste.brief(args.group, songs)
    (folder / "brief.md").write_text(commit(args.group, songs, ranking, chosen, on) + "\n---\n\n" + text)
    print((folder / "brief.md").read_text())


def distance(song, refs, skip=()):
    """Mean distance to the nearest reference, in steps that can be heard as different, three at most for each trait."""
    out = {}
    for path, text, close in TRAITS:
        got, want = pick(song, path), [v for v in (pick(r, path) for r in refs) if v is not None]
        if text not in skip and got is not None and want:
            out[path] = min(min(abs(got - v) for v in want) / close, 3)
    return out


def check(args):
    profile = json.loads((ROOT / "out" / "taste" / args.group / "profile.json").read_text())
    refs, model = profile["songs"], brain()
    near = refs if profile.get("on") is None else [refs[profile["on"]]]  # what the numbers are compared with; tunes, with all
    song, stems = hear(args.files[0], model)
    if song["problems"]:
        sys.exit("Its bars could not be found: " + "; ".join(song["problems"]))
    skip = set(grade.spoiled(["short"])) | {t for r in near for t in r["input"]["do_not_trust"]}
    ours = distance(song, near, skip)
    normal = {path: v for path, v in usual().items() if v is not None}
    plain = {path: min(min(abs(normal[path] - v) for v in [pick(r, path) for r in near] if v is not None) / close, 3) for path, _, close in TRAITS if path in ours and path in normal}
    print(f"Distance to the nearest reference: {np.mean(list(ours.values())):.2f} steps over {len(ours)} traits (what we usually write: {np.mean(list(plain.values())):.2f}).\n")
    print("| Pushed trait | We usually | References | This | |\n| --- | --- | --- | --- | --- |")
    for r in profile["pushed"]:
        got = pick(song, r["path"])
        close = next(c for p, _, c in TRAITS if p == r["path"])
        up = r["safe"] > r["usual"]
        there = got is not None and (got >= min(r["values"]) - close / 2 if up else got <= max(r["values"]) + close / 2)
        print(f"| {r['is']} | {number(r['usual'])} | {', '.join(number(v) for v in r['values'])} | {number(got)} | {'there' if there else 'MISSING'} |")
    far = sorted(ours, key=lambda p: -ours[p])[:5]
    print("\nFurthest from the references: " + "; ".join(f"{next(t for p, t, _ in TRAITS if p == path)} {number(pick(song, path))} against {', '.join(number(pick(r, path)) for r in near)}" for path in far) + ".")
    for i, r in enumerate([] if args.quick else refs):
        audio = taste.load(r["file"])
        print(f"S{i + 1}: " + similar.told(similar.compare((stems, song), (taste.separate(audio, model, "cpu"), r))))
    print("\nNumbers do not say whether it is good. Only the owner does.")
    return float(np.mean(list(ours.values())))


def note_round(args):
    """Adds a round, or with --number adds what the owner said to one that is there."""
    rounds = [json.loads(l) for l in LOG.read_text().splitlines()] if LOG.exists() else []
    if args.number:
        if not 1 <= args.number <= len(rounds):
            sys.exit(f"There is no round {args.number}.")
        said = {k: getattr(args, k) for k in ("chosen", "verdict", "lesson", "judged") if getattr(args, k)}
        rounds[args.number - 1].update(said)
    else:
        by = [b.split("=", 1) for b in args.by]
        rounds.append({"round": len(rounds) + 1, "date": args.date or date.today().isoformat(), "group": args.group, "references": args.references or [], "likes": args.likes or [], "input": args.input,
                       "sketches": [{"kind": k, "score": v} for k, v in by], "steps": args.steps or [], "chosen": args.chosen, "verdict": args.verdict, "lesson": args.lesson} | ({"judged": args.judged} if args.judged else {}))
    LOG.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rounds))
    show_log()


def show_log():
    if not LOG.exists():
        sys.exit("No rounds yet.")
    print("| Round | Date | Group | First attempt: steps from the reference | Verdict of the owner | Lesson |\n| --- | --- | --- | --- | --- | --- |")
    for r in map(json.loads, LOG.read_text().splitlines()):
        steps = ", ".join(f"{s['kind']} {n:.2f}" for s, n in zip(r["sketches"], r["steps"]))
        print(f"| {r['round']} | {r['date']} | {r['group']} | {steps} | {r['verdict'] or 'waiting'} | {r['lesson'] or '–'} |")


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("action", choices=["read", "check", "family", "round", "log"])
    args.add_argument("files", nargs="*")
    args.add_argument("--group")
    args.add_argument("--likes", action="append")
    args.add_argument("--on", type=int)
    args.add_argument("--push", type=int, nargs="+")
    args.add_argument("--quick", action="store_true")
    args.add_argument("--number", type=int)
    args.add_argument("--by", action="append", default=[])
    args.add_argument("--steps", type=float, nargs="+")
    args.add_argument("--references", nargs="+")
    for name in ("--verdict", "--lesson", "--chosen", "--judged", "--date", "--input"):
        args.add_argument(name)
    args = args.parse_args()
    if args.action != "log" and not args.group:
        sys.exit("Say --group: references of different kinds are never mixed.")
    {"read": read, "check": check, "family": family, "round": note_round, "log": lambda _: show_log()}[args.action](args)


if __name__ == "__main__":
    main()
