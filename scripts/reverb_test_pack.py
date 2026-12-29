"""Packs the blind test of the reverb as one page, and checks it from the outside.

In each stretch A, B and C are the three reverbs in an order drawn again, and D is one of them once more, byte by byte. The order is never
printed. It goes to blind-key-reverb.json in the .engines folder of the main checkout, to be opened only after all the answers.
Usage: python scripts/reverb_test_pack.py <folder with piano, hum and drums> <page.html>     draws and packs; never over a key that exists
       python scripts/reverb_test_pack.py --check <folder> <page.html>                       says what is equal, never which
"""
import base64, json, re, secrets, subprocess, sys, tempfile
from pathlib import Path

import numpy as np
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parent.parent
MAIN = Path(subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--path-format=absolute", "--git-common-dir"], capture_output=True, text=True, check=True).stdout.strip()).parent
KEY = MAIN / ".engines" / "blind-key-reverb.json"
KINDS = ["now", "network", "church"]
LUFS = -23.0  # low enough that no stretch needs a limiter
BLOCKS = {
    "piano": ("Piano", "De No Wall: el piano solo, sin los acordes, el bajo ni la batería. Al final la música se detiene para que oigas el eco."),
    "hum": ("Tarareo", "De No Words: solo la voz sintética que tararea, con su aire y su doble de fondo. Sin piano, acordes ni batería."),
    "drums": ("Batería", "De No Words: solo el bongó y las palmas. Sin bombo, platillos ni música."),
}


def ffmpeg(*args, **more):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-y", *args], capture_output=True, check=True, **more)


def loudness(path):
    """Loudness in LUFS and true peak in dB, with two decimals."""
    said = json.loads(re.search(r"\{[^{}]*\}", ffmpeg("-i", str(path), "-af", "loudnorm=print_format=json", "-f", "null", "-").stderr.decode())[0])
    return float(said["input_i"]), float(said["input_tp"])


def scramble(data, seed):
    """The same as `open` in the page. It undoes itself."""
    out, x = bytearray(data), seed
    for i in range(len(out)):
        x ^= x << 13 & 0xFFFFFFFF
        x ^= x >> 17
        x ^= x << 5 & 0xFFFFFFFF
        out[i] ^= x & 255
    return bytes(out)


def pack(folder, page):
    if KEY.exists():
        raise SystemExit(f"{KEY.name} exists: a test is waiting for its answers. Move it away only when it is closed.")
    draw, key, blocks = secrets.SystemRandom(), {}, []
    with tempfile.TemporaryDirectory() as temporary:
        for name, (title, about) in BLOCKS.items():
            sounds = {}
            for kind in KINDS:
                source, part, target = folder / name / f"mix-{kind}.wav", Path(temporary) / "part.wav", Path(temporary) / "part.mp3"
                rate, x = wavfile.read(source)
                gain = 10 ** ((LUFS - loudness(source)[0]) / 20)
                for _ in range(2):  # the loudness that counts is that of the file that is heard
                    wavfile.write(part, rate, (x * gain).astype("<f4"))
                    ffmpeg("-i", str(part), "-map_metadata", "-1", "-id3v2_version", "0", "-write_xing", "0", "-c:a", "libmp3lame", "-b:a", "320k", str(target))
                    gain *= 10 ** ((LUFS - loudness(target)[0]) / 20)
                sounds[kind] = target.read_bytes()
            order = draw.sample(KINDS, 3)
            twin = draw.randrange(3)
            key[name] = {**dict(zip("ABC", order)), "D": "ABC"[twin]}
            seeds = [draw.randrange(1, 2 ** 31) for _ in range(4)]
            blocks.append({"title": title, "about": about, "sounds": [{"seed": s, "data": base64.b64encode(scramble(sounds[k], s)).decode()} for s, k in zip(seeds, [*order, order[twin]])]})
    KEY.write_text(json.dumps(key))
    page.write_text((ROOT / "scripts" / "reverb_test_page.html").read_text().replace("/*BLOCKS*/", json.dumps(blocks, ensure_ascii=False)))
    print(f"packed; the key is in {KEY.name}")


def check(folder, page):
    text = page.read_text()
    blocks = json.loads(re.search(r"^const BLOCKS = (.*);$", text, re.M)[1])
    bare = re.sub(r'"data": "[^"]*"', "", text)
    words = [w for w in ("network", "church", "iglesia", "algorit", "walzer", "generated", "blind-key") if w in bare.lower()]
    print(f"page: {len(text.encode()) / 1e6:.1f} MB; words that would tell: {words or 'none'}; fields of a sound: {sorted({f for b in blocks for s in b['sounds'] for f in s})}")
    for name, block in zip(BLOCKS, blocks):
        data = [scramble(base64.b64decode(s["data"]), s["seed"]) for s in block["sounds"]]
        with tempfile.TemporaryDirectory() as temporary:
            said, heard = [], []
            for i, one in enumerate(data):
                path = Path(temporary) / f"{i}.mp3"
                path.write_bytes(one)
                said.append(loudness(path))
                heard.append(np.frombuffer(ffmpeg("-i", str(path), "-f", "f32le", "-").stdout, "<f4").reshape(-1, 2).astype(float))
        loud = [l for l, _ in said]
        twins = [d == data[3] for d in data[:3]]
        stored = len({s["data"][:400] for s in block["sounds"]})
        # Before the reverb arrives only the dry sound is there: it has to be the same in the three, at the same sample
        dry = wavfile.read(folder / name / "dry.wav")[1].astype(float)
        begins = int(np.argmax(np.abs(dry).max(1) > 1e-3 * np.abs(dry).max()))
        until = begins + round(json.loads((folder / name / "room.json").read_text())["rooms"][0]["roompredelay"] * 48000) - 48
        mixes = [wavfile.read(folder / name / f"mix-{k}.wav")[1].astype(float) for k in KINDS]
        same = max(np.abs(m[:until] - dry[:until]).max() for m in mixes) / np.abs(dry[:until]).max()
        lags, levels = set(), []
        for x in heard[:3]:  # where the dry sound fits best in what is heard, and how loud it is there
            part = dry[begins:until].ravel()
            tries = np.array([x[begins + lag:until + lag].ravel() for lag in range(2400)])
            fit = tries @ part / np.sqrt((tries ** 2).sum(1) * (part ** 2).sum() + 1e-20)
            lags.add(int(fit.argmax()))
            levels.append(20 * np.log10(tries[fit.argmax()] @ part / (part ** 2).sum()))
        print(f"{name}: loudness {min(loud):.2f} to {max(loud):.2f} LUFS, apart {max(loud) - min(loud):.2f}; highest peak {max(p for _, p in said):.1f} dB; "
              f"bytes all equal {len({len(d) for d in data}) == 1}; samples all equal {len({len(h) for h in heard}) == 1} ({len(heard[0]) / 48000:.2f} s); "
              f"D equal to exactly one {sum(twins) == 1}; A, B, C different {len(set(data[:3])) == 3}; stored looks different {stored == 4}; "
              f"dry off by {20 * np.log10(same + 1e-12):.0f} dB; same start {len(lags) == 1}; "
              f"dry level apart {max(levels) - min(levels):.2f} dB")


if __name__ == "__main__":
    *flag, folder, page = sys.argv[1:]
    (check if flag == ["--check"] else pack)(Path(folder), Path(page))
