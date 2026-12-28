"""Says how far a song file can be trusted, before anything is learnt from it. CPU only, a few seconds a song.

It finds what is wrong with the file (compressed, cut highs, clipped, mono, short, recorded from a speaker) and
looks up in scripts/spoils.json which traits that fault really spoiled when our own songs were damaged on purpose.
A trait with no proof of damage is not marked. How the table was made: scripts/study_test.py and docs/taste.md.
"""
import json, subprocess
from pathlib import Path

import numpy as np
from scipy.ndimage import uniform_filter1d
from scipy.signal import stft

from taste import RATE, db, load

SPOILS = Path(__file__).with_name("spoils.json")
LOSSY = {"mp3", "aac", "vorbis", "opus", "wmav2", "ac3"}
EDGE = 15  # dB the spectrum falls within 1 kHz where a codec cut it; music on its own fades slowly
FLAT = 0.0002  # share of a song in flat peaks that counts as clipped
KEPT = 0.75  # a trait survives a fault when at least this share of our songs kept it
FAULTS = {  # what to call each fault, and the file that would fix it
    "mp3_64": ("very compressed, or its highs are cut", "the WAV or FLAC, or at least 256 kbps from the original and not converted from this one"),
    "mp3_128": ("compressed to about 128 kbps, or cut near 16 kHz", "the WAV or FLAC, or at least 256 kbps from the original and not converted from this one"),
    "clipped": ("clipped: the peaks are cut flat", "another release of the song, or the file before it was made louder"),
    "short": ("only a piece of the song", "the whole song, from the first second to the last"),
    "mono": ("mono, or almost", "the stereo version"),
    "phone": ("sounds like a speaker recorded with a phone: mono and without lows", "the file itself, not a recording of it playing"),
}


def facts(path):
    """What the file says about itself."""
    raw = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_name,bit_rate,sample_rate,channels:format=duration,bit_rate", "-of", "json", str(path)],
                         capture_output=True, check=True).stdout
    found = json.loads(raw)
    stream = found["streams"][0]
    rate = stream.get("bit_rate") or found["format"].get("bit_rate") or 0
    return {"codec": stream["codec_name"], "kbps": round(int(rate) / 1000), "sample_rate": int(stream["sample_rate"]), "channels": stream["channels"], "seconds": round(float(found["format"]["duration"]), 1)}


def cut_at(audio):
    """The frequency where the spectrum falls off a cliff, or None when it just fades."""
    hz, _, z = stft(audio.mean(0), RATE, nperseg=4096, noverlap=2048)
    power = np.abs(z) ** 2
    loud = power.sum(0)
    curve = uniform_filter1d(db(power[:, loud >= np.percentile(loud, 60)].mean(1)), 9)
    width = int(500 / hz[1])
    at = np.arange(int(7000 / hz[1]), int(20500 / hz[1]))
    fall = np.array([curve[i - width: i - 20].mean() - curve[i + 20: i + width].mean() for i in at])
    best = int(np.argmax(fall))
    return round(float(hz[at[best]]), -2) if fall[best] >= EDGE else None


def flat_share(audio):
    """Share of the loudest samples that sit in flat runs of three or more: a cut peak, not a round one."""
    out = []
    for x in audio:
        top = np.abs(x).max()
        if top < 0.05:
            continue
        near = np.abs(x) >= 0.98 * top
        same = near[1:] & near[:-1] & (np.abs(np.diff(x)) < 0.002 * top)
        flat = same[1:] & same[:-1]
        out.append(flat.sum() / len(x))
    return float(max(out, default=0))


def measure(path):
    audio = load(path)
    mid, side = ((audio[0] + s * audio[1]) / 2 for s in (1, -1))
    hz, _, z = stft(audio.mean(0), RATE, nperseg=4096, noverlap=2048)
    power = (np.abs(z) ** 2).mean(1)
    part = lambda a, b: power[(hz >= a) & (hz < b)].sum()
    return facts(path) | {
        "cut_hz": cut_at(audio), "flat_share": round(flat_share(audio), 6),
        "peak_db": round(float(20 * np.log10(np.abs(audio).max() + 1e-9)), 2),
        "width_db": round(float(db((side ** 2).mean()) - db((mid ** 2).mean())), 1),
        "lows_db": round(float(db(part(20, 100)) - db(part(200, 2000))), 1),
    }


def faults(m, profile=None):
    """The faults of a file, as the names used in the table of spoiled songs. `profile` is what taste.read gave."""
    found = {}
    cut = m["cut_hz"] or 99999
    kbps = m["kbps"] if m["codec"] in LOSSY else 9999
    told = (f"{m['codec']} at {m['kbps']} kbps" if kbps < 9999 else m["codec"]) + (f", nothing over {cut / 1000:.1f} kHz" if m["cut_hz"] else "")
    phone = m["width_db"] < -30 and m["lows_db"] < -15
    if phone:
        found["phone"] = f"no stereo, and the lows are {-m['lows_db']:.0f} dB under the middle"
    elif m["width_db"] < -30:
        found["mono"] = "left and right are the same"
    if kbps < 96 or cut < 13000:
        found["mp3_64"] = told
    elif kbps < 192 or cut < 17500:
        found["mp3_128"] = told
    if m["flat_share"] > FLAT:
        found["clipped"] = f"{m['flat_share']:.2%} of it is flat peaks"
    if m["seconds"] < 60:
        found["short"] = f"{m['seconds']:.0f} seconds"
    elif profile and profile.get("form") and (not profile["form"]["drops"] or profile["form"]["drop_bars"] < 6):
        found["short"] = "no full drop was found in it"
    return found


def spoiled(names, table=None):
    """Which traits those faults spoil, by the table: {trait: fault}."""
    table = table or json.loads(SPOILS.read_text())
    out = {}
    for name in names:
        for trait, row in table["traits"].items():
            share = row["kept"].get(name)
            if share is not None and share < KEPT:
                out.setdefault(trait, name)
    return out


def grade(path, sentence=None, profile=None, table=None):
    table = table or json.loads(SPOILS.read_text())
    m = measure(path)
    found = faults(m, profile)
    lost = spoiled(found, table)
    share = len(lost) / max(len(table["traits"]), 1)
    level = "strong" if not found else "usable" if share < 0.25 else "weak"
    return {"file": m, "faults": found, "do_not_trust": lost, "sentence": sentence or None,
            "grade": level, "input": level if sentence else f"{level}, and without your sentence"}


def told(label, g):
    """The grade in plain words, for the brief."""
    m = g["file"]
    lines = [f"- **{label}: {g['input']}.** {m['codec']}, {m['kbps']} kbps, {m['seconds']:.0f} s."]
    for name, why in g["faults"].items():
        what, fix = FAULTS[name]
        bad = [t for t, f in g["do_not_trust"].items() if f == name]
        lines.append(f"  - {what} ({why}). " + (f"Do not trust: {', '.join(bad)}. " if bad else "In our tests this spoiled nothing that we measure: it can be used. ") + f"Would fix it: {fix}.")
    if not g["sentence"]:
        lines.append("  - Nobody said what they like in it. Ask for one sentence: the numbers do not know which trait matters.")
    return "\n".join(lines)
