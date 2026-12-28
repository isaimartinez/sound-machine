# Beds

A `bed` is music under a speaking voice. One score gives any length and any intensity.

```bash
npx sm new calm --type bed
npx sm render scores/beds/calm.js --seconds 47.3 --intensity 0:0.2,35:0.2,44:1
npx sm check out/beds/calm
```

The folder is the one in [output.md](output.md) plus `loop.wav`. Without options a bed lasts 30 seconds at
intensity 0.5.

## Writing one

`sm new` gives a complete example. A bed has two sections: the body, which repeats, and the outro, which
holds the final chord.

```js
// @type bed
// @sections drop 0-8, outro 8-10
```

- The outro starts with a chord on a track that always plays, and lasts at least 2 bars. It only has to ring.
- The last bar of the body must lead both to its first bar and to the final chord.
- `loop: false`. `sm` makes the loop on its own.
- In `beats.json` the body is always called `drop`, whatever its intensity: the format has no name of its own
  for it, and a new one would need a new version.

## Exact length

The audio has `seconds × 48000` samples, rounded to the nearest one. The tempo never changes. What does
not fit in whole bars is solved in two places:

- **The end.** The final chord falls on the bar line closest to one bar before the end. It rings from half a bar
  to a bar and a half, and fades to silence over the last 60 % of that ring. The body is never faded.
- **The start.** The body is counted back from its last bar. If 10 bars are needed and the body has 8, it starts at
  bar 6. So the chord that leads home always comes right before the final one. The price is that a bed can start
  in the middle of a phrase, always on a bar line. A chord already held at that point is played from there.

The shortest bed is a bar and a half: 4 seconds at 90 bpm. The longest is 30 minutes.

## The loop

`loop.wav` is one pass of the body, without the final chord. It starts with the reverb of the pass before, so nothing
is lost when it repeats. **Loop the WAV, never the MP3**: MP3 adds silence at both ends.

It has one intensity. When the intensity changes over time, the loop takes the one at second 0.

## Intensity

**Each layer has a number, and it plays when the intensity reaches it.** Tracks without a number always play.

```js
export default song({ … }, { pad, sub, 0.25: { pulse }, 0.5: { kick, shaker }, 0.75: { steps }, 0.9: { air } });
```

- `--intensity 0.6` is the same throughout. `0:0.2,45:0.2,55:1` gives points, second and value, with straight lines between them.
- Layers enter and leave on bar lines. Each bar takes the intensity of its middle, so a change is at most half a bar early or late.
- Those bars are in `changes` in `beats.json`. A kick that does not play is not listed, and a stem that never plays is not written.
  `credits.json` lists every recording of the score, also those of layers that did not play.

Walzer has its own `intensity`, and we do not use it. Measured in 0.2.0, it only turns the volume of a layer: silent
0.1 below its number, half at it, full 0.1 above. So a layer at 1 never gets past half, and a kick nobody hears still
pumps the rest and would still be in `beats.json`.

## Room for the voice

`sm check` measures the power between 1 and 4 kHz **against the loudness** of the bed, in windows of 0.4 s, at every
intensity. Loudness and not total power, because otherwise adding bass would look like making room.

| Limit | Value |
| --- | --- |
| On average | -17 dB |
| In the busiest twentieth of the time | -14 dB |

Where -17 comes from:

- Three synthetic Spanish voices of macOS measure -16.4, -20.9 and -22.2 dB. The last one is the hardest to protect.
- A voice is understood in full when it is 15 dB over the noise in its band (the Speech Intelligibility Index, ANSI S3.5).
- With the bed 20 dB under the voice, as WCAG 1.4.7 asks: 20 - 22.2 - 15 = **-17**.

The second limit gives 3 dB more to short moments. That margin is a choice, not a measurement. In a bed that rises, its loud close
is compared with the loudness of the whole, because the whole is what gets mixed under the voice.

| Measured | Average | Busiest |
| --- | --- | --- |
| Starter bed, intensity 0 to 1 | -21.9 to -19.1 | -20.7 to -17.5 |
| 16 renders of the songs and sketches in this repo | -15.0 to -9.6 | -11.1 to -6.8 |
| Pink noise | -10.4 | -10.2 |

Every song fails and the starter passes. **Not tested with a real voice yet**: that is the next step of phase 2, and it can move
the limit. It also assumes that the bed is mixed 20 dB under the voice; louder than that, passing means less.

## No competing melody

What `sm check` can see: no line over middle C may change its note more than **2 times a second** in any bar. In the EDM
scores, the tracks named `lead` change 2.7 to 4.5 times a second in their busiest bar, arpeggios up to 10, and chords 0.5 to
1.1. Two slow lines fall in between, at 1.6 and 1.9, and would pass.

What it cannot see, and is a rule for whoever writes the score:

- No tune, not even a slow one. If you can hum it, take it out.
- Repeat notes instead of moving them. Rhythm on one chord is fine.
- Nothing that calls attention: no solo instrument, no sudden hit, no vocal sounds.
- Keep chords low and filtered. Air for brightness goes over 6 kHz.

## What sm check adds for beds

| Check | Fails when |
| --- | --- |
| `length` | The audio is not exactly the seconds asked for, or the loop is not whole bars. To the sample. |
| `edges` | The first 0.1 ms are over -40 dB, or the last millisecond is over -60 dB. |
| `loop` | In `loop.wav`: the wave jumps where it starts again, there is a gap, or what was ringing is lost. |
| `voice` | The band from 1 to 4 kHz is over its limits, in the audio, the loop or any intensity. |
| `melody` | A line moves like a tune. |
| `intensity` | A layer does not raise the loudness by 0.3 LU, or all of them together by 3 LU. |

`loudness` asks for -26 to -14 LUFS, and `silences` for at most 0.1 s at the start and 0.8 s at the end. The rest works as in
any score, `identical` included: it exports again with the same seconds and intensity.
