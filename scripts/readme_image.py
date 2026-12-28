"""Draw a rendered song for the README: its stems over the whole song, and its hits over two bars.

Everything comes from the folder of `sm render`: the WAV files and beats.json. Needs numpy, soundfile
and rsvg-convert. Usage:

    .engines/demucs/venv/bin/python scripts/readme_image.py out/edm/festival-zither-long docs/images/rendered-song.png
"""
import json
import subprocess
import sys
from pathlib import Path
from xml.sax.saxutils import escape

import numpy as np
import soundfile

W, H, LEFT, RIGHT = 1600, 976, 160, 1564
INK, MUTED, GRID, BAND = "#191919", "#666666", "#e4e4e4", "#f1f1f1"
STEMS = {"drums": "#257de0", "bass": "#f47230", "melody": "#00b894"}  # fixed order
FIRST_BAR, BARS = 18, 2  # the end of a phrase in the first drop: a steady beat, then a snare fill


def text(x, y, value, size=24, color=INK, anchor="start", weight=400):
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{color}" text-anchor="{anchor}" '
            f'font-weight="{weight}">{escape(value)}</text>')


def line(x1, y1, x2, y2, color=GRID, width=2):
    return f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="{width}"/>'


def wave(samples, middle, half, color, step=2):
    """The highest and lowest sample behind every `step` pixels, as one filled shape."""
    parts = np.array_split(samples, (RIGHT - LEFT) // step)
    xs = LEFT + step * (np.arange(len(parts)) + 0.5)
    top = [middle - half * max(p.max(), 0) - 0.75 for p in parts]
    low = [middle - half * min(p.min(), 0) + 0.75 for p in parts]
    points = [*zip(xs, top), *zip(xs[::-1], low[::-1])]
    return f'<polygon fill="{color}" points="{" ".join(f"{x:.0f},{y:.1f}" for x, y in points)}"/>'


def main(folder, target):
    folder = Path(folder)
    beats = json.loads((folder / "beats.json").read_text())
    rate = soundfile.info(folder / "audio.wav").samplerate
    stems = {name: soundfile.read(folder / "stems" / f"{name}.wav")[0].mean(1) for name in STEMS}
    x = lambda ms: LEFT + (RIGHT - LEFT) * ms / beats["duration"]
    out = [f'<rect width="{W}" height="{H}" fill="#ffffff"/>']

    out.append(text(36, 50, f"{folder.name}: the whole song", 28, weight=600))
    for i, s in enumerate(beats["sections"]):
        a, b = x(s["start"]), x(s["end"])
        out.append(f'<rect x="{a + 1:.1f}" y="76" width="{b - a - 2:.1f}" height="40" rx="4" fill="{BAND}"/>')
        out.append(text((a + b) / 2, 104, s["name"], 24, anchor="middle"))
        if i:
            out.append(line(a, 122, a, 500))
    loudest = max(np.abs(s).max() for s in stems.values())  # one scale, so the balance is real
    for i, (name, samples) in enumerate(stems.items()):
        middle = 186 + 125 * i
        out.append(text(36, middle + 8, name))
        out.append(wave(samples / loudest, middle, 56, STEMS[name]))
    for ms in range(0, beats["duration"], 15000):
        out.append(text(x(ms), 532, f"{ms // 60000}:{ms // 1000 % 60:02d}", 22, MUTED, "start" if ms == 0 else "middle"))

    start, end = beats["bars"][FIRST_BAR], beats["bars"][FIRST_BAR + BARS]
    zoom = lambda ms: LEFT + (RIGHT - LEFT) * (ms - start) / (end - start)
    out.append(line(36, 566, RIGHT, 566))
    out.append(text(36, 612, f"{BARS} bars of the first drop, with the hits of beats.json", 28, weight=600))
    piece = stems["drums"][round(start * rate / 1000):round(end * rate / 1000)]
    lanes = {"kick": 660, "snare": 708}
    for name, y in lanes.items():
        out.append(text(36, y + 8, name))
        out.append(line(LEFT, y, RIGHT, y))
        for ms in (t for t in beats["hits"][name] if start <= t < end):
            out.append(line(zoom(ms), y, zoom(ms), 910, "#b5b5b5"))
    out.append(text(36, 838, "drums"))
    out.append(wave(piece / np.abs(piece).max(), 830, 80, STEMS["drums"]))
    for name, y in lanes.items():
        for ms in (t for t in beats["hits"][name] if start <= t < end):
            fill = INK if name == "kick" else "#ffffff"
            out.append(f'<circle cx="{zoom(ms):.1f}" cy="{y}" r="9" fill="{fill}" stroke="{INK}" stroke-width="3"/>')
    for ms in [b for b in beats["beats"] if start <= b < end]:
        out.append(text(zoom(ms), 948, f"{ms / 1000:.2f} s", 22, MUTED, "start" if ms == start else "middle"))

    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
           f'font-family="Helvetica, Arial, sans-serif">{"".join(out)}</svg>')
    Path(target).parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["rsvg-convert", "-o", target], input=svg.encode(), check=True)


if __name__ == "__main__":
    main(*sys.argv[1:])
