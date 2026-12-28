# Sound effects

An `sfx` is a short sound made by plain code: no recordings, no music models, no Walzer. One score gives a few
variants of the same effect, so that it can be used several times in a row without being the same file.

```bash
npx sm render scores/sfx/general/hit-soft.js
npx sm check out/sfx/general/hit-soft
for score in scores/sfx/general/*.js; do npx sm render "$score"; done   # the whole pack
```

The folder has `hit-soft-1.wav` and `hit-soft-1.json`, the same for 2 and 3, and `report.json` with the hash of
each file. The WAVs are 48 kHz, 24-bit, stereo. Two exports are identical.

## The JSON, version 1

One for each WAV. This is the whole file of `hit-soft-1`; a test keeps the two equal.

```json
{
  "version": 1,
  "name": "hit-soft-1",
  "file": "hit-soft-1.wav",
  "effect": "hit-soft",
  "variant": 1,
  "seed": 301,
  "unit": "ms",
  "duration": 387,
  "hit": 1,
  "hitIs": "attack",
  "loop": false,
  "level": "main",
  "loudness": {
    "loudest100msLufs": -17,
    "momentaryMaxLufs": -22.8,
    "truePeakDb": -8.6
  },
  "licence": {
    "commercialUse": true,
    "recordings": [],
    "origin": "Made by code in this repository, scores/sfx/general/hit-soft.js. No recordings and no music models."
  }
}
```

| Field | What it is |
| --- | --- |
| `version` | `1`. A change that could break a reader needs another version: a field removed, renamed or with another meaning or unit. |
| `name`, `file`, `effect`, `variant`, `seed` | Which one it is. |
| `unit` | `"ms"`: the unit of `duration` and `hit`. |
| `duration`, `hit` | Whole milliseconds, counted from the first sample of the WAV, as in [beats.json](beats-schema.md#times). `hit` is always there, and is `null` in an ambience. |
| `hitIs` | What the hit is: see below. `null` in an ambience. |
| `loop` | `true` in an ambience: play it again from the start with no gap. Loop the WAV, never an MP3. |
| `level` | `main`, `detail` or `background`: see [How loud](#how-loud). |
| `loudness` | Each name ends in its unit. `loudest100msLufs` and `momentaryMaxLufs` are in LUFS. `truePeakDb` is in dB against full scale (dBTP). |
| `licence` | How it was made, and that commercial use is allowed. It is a fact, not a public licence. |

## The moment of the hit

It is measured in the finished audio, never copied from the score. To make it fall at a time, start the file at
that time minus `hit`.

| `hitIs` | For | How it is measured |
| --- | --- | --- |
| `attack` | hits, cut, click, tick, shimmer, and most textures | The first time the wave reaches half of its highest point. |
| `loudest` | sweeps, paper, gust | The middle of the loudest 50 ms, after the filters that turn power into loudness. |
| `end` | riser, hum | The last time the wave reaches a tenth of its highest point: where it stops. What comes next goes there. |
| `null` | ambiences | They have none. |

## How loud

Loudness over a whole file (integrated LUFS) needs at least 0.4 s and is not reliable in short sounds. These work for 30 ms and for 20 s,
because the sound is measured with silence around it:

- **`loudest100msLufs`**: the loudest 0.1 s, with the filters of LUFS. The ear adds up roughly that much of a short sound, so this one balances the pack.
- **`momentaryMaxLufs`**: the same over 0.4 s. It is the *maximum momentary loudness* of EBU R128, so other tools can compare it. A click reads low in it.
- **`truePeakDb`**: the highest point of the wave, between samples too.

`sm render` sets the volume of every variant from its `level`, so all the sounds of one level match:

| `level` | Loudest 0.1 s | For |
| --- | --- | --- |
| `main` | -17 LUFS | sweeps, hits, riser, cut, shimmer, and the guardian pack |
| `detail` | -24 LUFS | click, paper, tick |
| `background` | -35 LUFS | the two ambiences |

These three numbers are our choice; the owner listened to the general pack with them and keeps it. Peaks are not equal, because short sounds need higher ones to be as
loud: from -2.5 dB in a click to -14 in paper, ambiences aside. To bring one to a peak of -6 dB, add `-6 - truePeakDb` to its volume; to a loudness, the same with
`loudest100msLufs`.

Over music, they are told apart by more than volume. With all of them at the same loudness, each effect is 8.7 dB or more from the kicks and snares of
`festival-zither-long`, measured as below. The nearest ones are the two hits, which share their octaves with a kick.

## The general pack

| Score | What it is | Length of each variant | Hit |
| --- | --- | --- | --- |
| `sweep-short` | air that passes from one side to the other | 427, 377, 490 ms | loudest, 207, 166, 263 ms |
| `sweep-long` | something large that goes by, deeper and slower | 1393, 1212, 1657 ms | loudest, 816, 610, 1056 ms |
| `hit-soft` | something padded that lands on wood | 387, 485, 314 ms | attack, 1 ms |
| `hit-low` | a deep boom, driven a little for small speakers | 800 ms | attack, 1 ms |
| `riser` | air and a chord that climb and stop at once | 2000, 1800, 2250 ms | end, 1997, 1796, 2247 ms |
| `cut` | a blade that closes: a snap, and the air it moved behind it | 117, 90, 141 ms | attack, 1 ms |
| `click` | a small plastic button | 21, 23, 20 ms | attack, 1 ms |
| `paper` | a sheet that is turned and lies down | 474, 438, 500 ms | loudest, 166, 181, 162 ms |
| `tick` | the escapement of a small clock; it rings a little | 49, 46, 46 ms | attack, 1 ms |
| `shimmer` | a small bell and a cloud of smaller ones | 1708, 1819, 1697 ms | attack, 1 ms |
| `room-tone` | an empty room with the air on | 20000 ms | none |
| `outdoor` | a breeze, leaves and a few birds far away | 20000 ms | none |

The ambiences last exactly 20 seconds and are made as a circle: filters and reverb start with what still rang at the end.

"Apart" is the difference between two sounds in 8 octaves and 16 moments, on average, in dB. In each effect the closest two variants are
1.5 (`tick`) to 6.4 (`paper`) apart. Different effects of the pack are at least 4.4 apart; the nearest are the two ambiences and the two hits. For
comparison, a variant with only its noise drawn again is 0.1 to 1.3 away from itself, and more in the two that are made of random
pieces: 2.9 in `shimmer` and 9.0 in `paper`.

The three variants of an effect are equally loud over 0.1 s, to 0.1 LU. Over 0.4 s they differ more, because some are longer: up to 1.2 LU, in `shimmer`.

## The guardian pack

Eight materials in `scores/sfx/guardian/`, made to go over a song with heavy low hits. They are all `main`.
Here a variant is not the same sound with other numbers: it is another way for the same thing to happen, with its own recipe.

| Score | Variants 1, 2 and 3 | Length | Hit |
| --- | --- | --- | --- |
| `wood-creak` | an old door; a board that gives way; a trunk that bends | 859, 878, 879 ms | attack, 1, 1, 79 ms |
| `fibre-rub` | a dry brush, there and back; a rope that tightens; a nail over a coarse weave | 433, 439, 387 ms | attack, 29, 1, 55 ms |
| `strand-snap` | a tight thread; a cord that tears first; a dry stalk | 95, 140, 86 ms | attack, 49, 70, 1 ms |
| `earth-weight` | a step on stony ground; a bank that crumbles; packed ground that grinds | 580, 875, 854 ms | attack, 39, 6, 93 ms |
| `electric-hum` | a transformer; a tube lamp that tries to light; a bad contact that spits | 390, 400, 360 ms | end, 387, 397, 357 ms |
| `far-breath` | in and out; only the way out; asleep, through the nose | 2340, 2167, 2387 ms | attack, 309, 127, 305 ms |
| `short-gust` | through a gap, howling; through dry leaves; over open ground | 917, 925, 826 ms | loudest, 401, 360, 194 ms |
| `air-out` | a valve that opens and shuts; a tyre that empties, fluttering; a sealed lid that pops | 595, 1098, 900 ms | attack, 2, 13, 1 ms |

The owner chose the three woods and the three fibres by ear: do not retune them. The other six are made the same way and have not been approved.

A first version was rejected because the sounds could not be recognised. What changed is that each one now follows a movement:

- Something moves (`slips`, `strokes`, a pressure, a gust), and everything else follows its speed.
- What moves pushes a body that stays the same (`body`, `plank`). A body that changes with each push is heard as a buzz.
- Small breaks (`crackle`) are mostly faint, with a few strong. All alike, they are heard as hiss.

No check can tell if a sound is recognised. Let someone listen to one or two before making a whole pack.

A pack is only a folder of scores. Nothing in `src/` knows its name.

## Writing one

There is no template: copy one from `scores/sfx/general/`. It says `// @type sfx`, and its default export has `title`, `hit`,
`level`, `loop` for an ambience, `variants` and `make`. The pieces are in `src/synth.mjs`.

- Each variant has its own fixed `seed`. `make(variant, random)` takes every random number from `random`.
- Change something that can be heard between variants, such as pitch, length or side. New noise alone sounds the same.
- `clean()` at the end takes away the offset, trims what is too faint and fades both ends. An ambience uses `cleanLoop()`, and
  `loop: true` in each filter and room.

## What sm check looks at

| Check | Fails when |
| --- | --- |
| `score` | It cannot be rendered: a field is wrong, or a variant has no seed of its own. |
| `files` | A file is missing, was changed after the export, or is not 24-bit stereo at 48 kHz. |
| `json` | The duration or a level is not the one of the audio. ffmpeg measures the true peak too, and may differ by 0.6 dB. |
| `hit` | The hit is over 1 ms from the one in the audio, or an ambience has one. |
| `loudness` | The loudest 0.1 s is over 1 LU from its level. It happens when a sharp peak leaves no room. |
| `clipping` | The true peak is over -1 dB, or 3 equal samples in a row sit at the peak. |
| `offset` | The average of the wave is over 0.001. |
| `edges` | It is over -40 dB in the first 0.1 ms, or over -60 dB in the last 1 ms. |
| `silences` | Under -60 dB: over 20 ms at the start, 100 ms inside or 200 ms at the end; at any point of an ambience; or one side is silent. |
| `loop` | An ambience has a step in the wave where it starts again, or an octave that jumps more there than anywhere else. |
| `variants` | Two variants are under 1 dB apart. |
| `licences` | The licence in the JSON is not the one of a sound made by this code. |
| `identical` | A second export, in another process, differs in any file. |

Passing means there are no technical faults. It does not mean that it sounds good.
