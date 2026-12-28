# What a video project receives

Real output of `sm render`: one bed and one song. How to use it: [docs/content-machine.md](../../docs/content-machine.md).

The JSON files are here. **The audio is not in git.** This makes it, in place, and says if any file is not the one that
`report.json` describes:

```bash
npm run example
```

`tests/example.test.mjs` checks the same thing. The hash of `audio.mp3` also depends on the version of ffmpeg: these are from 7.1.1.

| Folder | What it is | Made with |
| --- | --- | --- |
| `bed/` | Music under a voice: 23.5 s, rising from second 15 to 19 | `npx sm render scores/beds/curious.js --seconds 23.5 --intensity 0:0.3,15:0.3,19:1` |
| `song/` | A whole song, 88.45 s | `npx sm render scores/edm/festival-zither-long.js` |

| File | What the video project does with it |
| --- | --- |
| `beats.json` | Reads the times: cuts, movements, sections. In milliseconds, from the first sample of `audio.wav`. |
| `audio.wav` | Mixes this one. 48 kHz, 24-bit, stereo. |
| `audio.mp3` | Nothing. It is for a person to listen to quickly. |
| `loop.wav` | Only in a bed. Uses it instead of `audio.wav` when the music has to repeat. |
| `stems/` | `drums.wav`, `bass.wav` and `melody.wav`, to raise or lower one part. Together they are not exactly `audio.wav`. |
| `credits.json` | Copies the sources and the licences to its own registry. |
| `report.json` | Reads the loudness, the duration and the hash of each file, and which score made it. |
