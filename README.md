# sound-machine

Turn a score into finished audio, with exact beat timings. Runs locally on a Mac.

The name is provisional. The project is in phase 0: three 20-second sketches to decide
whether the sound is good enough to build on. See [docs/STATUS.md](docs/STATUS.md).

## Try it

Needs Node 24 and ffmpeg.

```bash
npm install --ignore-scripts
npm run sketch
```

Each score in `scores/sketches/` is rendered twice and compared. Audio lands in `out/sketches/`,
which is not in git. The first run downloads the recordings it needs (CC0, MIT or Unlicense).
