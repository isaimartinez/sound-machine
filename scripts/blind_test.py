"""Phase 0: packs the six sketches as A.mp3 to F.mp3 so the engine of each one stays unknown.

All get the same length, loudness, format and no tags. The order is random and is never printed;
the key goes to .engines/blind-key.json, to be opened only after the choice is made.
"""
import json, re, secrets, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NAMES = ["tribal-electronic", "electronic-cumbia", "melodic-house"]
SECONDS, FADE = 30.0, 0.4
LUFS, PEAK = -16.0, -1.0  # quiet enough that no song should need a limiter


def ffmpeg(*args):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-y", *args], capture_output=True, text=True, check=True).stderr


def measure(path):
    """Loudness in LUFS and true peak in dB."""
    text = ffmpeg("-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-").rsplit("Summary:", 1)[1]
    return float(re.search(r"I:\s+(-?[\d.]+) LUFS", text)[1]), float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", text)[1])


def pack(source, target, start=0.0):
    """Writes 30 seconds of source as an MP3 at the common loudness, without tags."""
    cut = f"atrim=start={start},asetpts=PTS-STARTPTS,apad=whole_dur={SECONDS},atrim=0:{SECONDS},afade=t=out:st={SECONDS - FADE}:d={FADE},aresample=48000"
    with tempfile.TemporaryDirectory() as folder:
        part = Path(folder) / "part.wav"
        ffmpeg("-i", str(source), "-map_metadata", "-1", "-af", cut, "-ac", "2", "-c:a", "pcm_f32le", str(part))
        loud, peak = measure(part)
        if peak + LUFS - loud > PEAK:
            raise ValueError(f"at {LUFS} LUFS its peak would be {peak + LUFS - loud:.1f} dB, over {PEAK}")
        ffmpeg("-i", str(part), "-af", f"volume={LUFS - loud:.2f}dB", "-map_metadata", "-1", "-id3v2_version", "0",
               "-c:a", "libmp3lame", "-b:a", "256k", str(target))
    return measure(target)


if __name__ == "__main__":
    sources = [ROOT / "out" / d / f"{n}.a.wav" for d in ("sketches", "ace") for n in NAMES]
    if not all(s.exists() for s in sources):
        sys.exit("some sketches are missing; make them first")
    secrets.SystemRandom().shuffle(sources)
    out = ROOT / "out" / "blind"
    out.mkdir(parents=True, exist_ok=True)
    for letter, source in zip("ABCDEF", sources):
        loud, peak = pack(source, out / f"{letter}.mp3")
        print(f"{letter}: {loud} LUFS, peak {peak} dB, {(out / f'{letter}.mp3').stat().st_size} bytes")
    key = {letter: str(s.relative_to(ROOT)) for letter, s in zip("ABCDEF", sources)}
    (ROOT / ".engines" / "blind-key.json").write_text(json.dumps(key))
