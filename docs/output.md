# The finished folder

`sm render scores/edm/x.js` writes `out/edm/x/`. `--out` picks another place. A folder is replaced only
if `sm` made it. If anything fails, nothing is written and the last good export stays.

| File | What it is |
| --- | --- |
| `audio.wav` | 48 kHz, 24-bit, stereo. |
| `audio.mp3` | 320 kbps, to listen quickly. Use the WAV for video: see [beats-schema.md](beats-schema.md#which-audio-file-to-use). |
| `beats.json` | When things happen. See [beats-schema.md](beats-schema.md). |
| `stems/` | `drums.wav`, `bass.wav`, `melody.wav`: 48 kHz, 24-bit, as long as the mix. |
| `credits.json` | Every recording with its source, author, licence and link, and the engine. |
| `loop.wav` | Only in a bed: the version that repeats. See [beds.md](beds.md#the-loop). |
| `report.json` | Loudness, true peak, silences, duration, and the hash of every other file. |

No file holds a date or a time of rendering, so two exports of one score are identical.

A score that loops gives exactly one pass, with no tail. The pass is taken after at least 8 seconds of
playing, so what rings over the end is already there at the start.

## Stems

The score puts every track in one of three stems, `drums`, `bass` or `melody`:

```js
// @stems drums kick clap hats, bass sub, melody lead pad
```

A stem that the score does not name is not written, nor is one that never plays at the intensity of a bed. A track left out, repeated or misspelled is an error.

**The stems do not add up to the mix.** They add up to the mix *before* the master compressor and limiter,
which react to everything at once and cannot be shared out. Reverb, delay and the pumping under the
kick are linear and do add up: each stem has its own reverb, and it ducks even when the kick is not in it.

- Against the mix before the master chain: the sum differs by -128 dB at most in `festival-zither`,
  which is rounding. `tests/sm.test.mjs` checks this on another score.
- Against `audio.wav`: what is left after taking the stems away is 12 dB under the mix in
  `festival-zither-long`, and about 22 dB under in the small test scores, which are pressed less.
  In the other scores it goes from 4.5 to 17.6 dB under. `report.json` has the number for each export, as `stems.differenceDb`.

Before the master chain the audio can be louder than a file can hold. All stems get one same gain,
`stems.gainDb`, which keeps their balance: the one that brings their sum closest to the mix, unless a stem
would go over -1 dB. A loud kick reaches that limit first, and then all the stems are quieter than the mix.
That is why `future-bass-a-intimate` is the furthest away: its stems come down 10.4 dB.

## Engines

| Engine | Score | Times | Stems |
| --- | --- | --- | --- |
| `code` | a `.js` file, rendered by Walzer | exact, from the score | yes |
| `import` | a `.json` file that points at an audio | estimated | no |
| `model` | not available yet; it says so and stops | | |

`src/engines/index.mjs` describes what an engine must give.

In `import`, `scripts/detect_hits.py` estimates kicks and snares, and `scripts/taste.py` tempo and bar
lines. The limits in [hit-detection.md](hit-detection.md) and [taste.md](taste.md) apply. The bar line is
the weakest part: it has been seen two beats off. A song whose tempo drifts, that is not in 4/4 or that has
no drums gets hits but no tempo, beats or bars. Sections are never estimated.

## What sm check looks at

With a folder it measures the files again; it does not trust `report.json`. With a score it exports to a
temporary folder first.

| Check | Fails when |
| --- | --- |
| `score` | The score cannot be rendered at all. |
| `files` | A file is missing, was changed after the export, or is not 24-bit stereo at 48 kHz. |
| `beats` | `beats.json` is not valid, or it does not last as long as the audio. |
| `loudness` | A track is not between -16 and -8 LUFS. A cue is too short for that: its peak must reach -12 dB. |
| `clipping` | The true peak of the WAV or the MP3 is over -1 dB; or 3 equal samples in a row sit at the peak; or over 2 % of the audio is within 1 dB of the peak, which means the limiter never rests. |
| `silences` | Under -60 dB: over 0.3 s at the start (0.02 s in a cue), over 2 beats inside (1 s without a tempo), over 1.5 s at the end, or one side silent throughout. |
| `loop` | Only for scores that loop: the wave jumps where it starts again. It is measured in the audio, and in a render where nothing starts after the end, because the first kick can hide the jump. |
| `licences` | A recording is not in `assets.json` as `final`, or the credits do not say the same as the registry. |
| `stems` | A stem is silent or does not last as long as the mix. |
| `identical` | A second export, in another process, differs in any file; or the score changed since. |
| `clicks` | A click placed from `beats.json` is over 1 ms from the time in the score; or a hit is heard over a frame of video (16.7 ms at 60 fps) after its time; or it makes no sound. |

A bed has more checks, and other limits: see [beds.md](beds.md#what-sm-check-adds-for-beds).

A check that does not apply says `skip` and why.

The limits for loudness and clipping come from the pieces the owner approved: -12.6 to -14.1 LUFS, true
peak of -1.5 dB or lower, MP3 included, and at most 0.2 % of the audio within 1 dB of the peak.
