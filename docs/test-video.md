# The test video

Ten seconds of simple shapes that move with `beats.json`: 1080 × 1920, 30 fps, with its music. It proves that the times are enough to
make a picture move on the beat. It takes nothing from content-machine.

```bash
npm run example
node scripts/beat-video.mjs examples/content-machine/song 26000 36000 out/beat-video/beat-video.mp4
node scripts/check-beat-video.mjs out/beat-video/beat-video.mp4
```

Everything runs on the CPU, the video in libx264. It is not in git.

## The stretch

From 26 000 to 36 000 ms of `festival-zither-long`: the end of the first build, half a second of silence, and the first drop. It has 17 kicks, 46
snares and claps, and the change of section at 30 000, which is second 4 of the video.

- **The audio** is cut from sample 1 248 000 to 1 728 000: 48 samples for each millisecond, so nothing is rounded. It fades in for 0.1 s
  and out for 0.25 s. There is no hit in either.
- **The times** lose 26 000 ms each, and the ones outside go away. The first kick, at 26 250, is at 250.

| Shape | Moves with |
| --- | --- |
| The circle | `hits.kick` |
| The bars, above and below | `hits.snare`. They take turns: the first hit moves the first bar, and the next one the second. In the roll there are hits 29 ms apart, and one frame has two. |
| The four dots | `beats`: which beat of the bar it is |
| The background | `sections`, and dark in the silence that `changes` marks at 29 531 |

A shape makes its whole jump on the frame of the hit, `Math.round(ms * 30 / 1000)`, and comes back slowly.

## How it is checked

`scripts/check-beat-video.mjs` reads the finished MP4 and does not read `beats.json`.

1. **The picture.** It decodes every frame, measures the size of each shape and finds the frames where it jumps. The time is the one the file gives to that frame.
2. **The sound.** `sm` already knows how to render each hit of the score alone and find when it starts to be heard. Then 0.1 s of the
   original audio around each hit is looked for in the decoded audio of the MP4, up to 100 ms to each side. How far it moved is the delay of the codec.
3. **Hit by hit.** Every movement must be on the nearest frame to its hit, and under one frame from its sound. There must be as many as hits.

| Measured on 2026-12-27 | Worst | In frames |
| --- | --- | --- |
| Picture against sound, 17 kicks | 16.0 ms | 0.48 |
| Picture against sound, 46 snares and claps | 16.6 ms | 0.50 |
| Picture against the exact time, 23 beats and changes of colour | 16.7 ms | 0.50 |
| Delay of the audio codec (AAC), with the edit list | 0.00 ms | 0 |
| The same in a player that ignores the edit list | 21.3 ms | 0.64 |

- Half a frame is the most that rounding can give, so at 30 fps this cannot be better. The picture goes from 15.2 ms before the sound to 16.6 after.
- The decoder of macOS (`afconvert`) gives the same delay as ffmpeg: none. No phone and no platform was tried.
- No part of the picture flashes more than 3 times in a second, and at most 11.3 % of it changes its light in one frame. WCAG 2.3.1 allows a quarter of the centre of the view.

**It fails when it should.** `--move kick:8:100` puts one kick 100 ms late, and only that one is named:

```text
FAIL  kick 8, heard at 5406.9 ms, moves at 5500.0 ms (frame 165): it is not on the nearest frame
```

It also failed with one snare moved a single frame, and with the sound 50 ms late. `tests/beat-video.test.mjs` repeats the first and the last on a
shorter piece. A movement that is wrong by less than one frame can still round to the same frame, and then there is nothing to see.
