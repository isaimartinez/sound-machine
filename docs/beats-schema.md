# beats.json, version 1

One JSON file per audio. It says when things happen, so a video can cut on the beat.
`src/beats.mjs` builds it and checks it (`validateBeats` returns a list of errors, empty when valid).

## Times

- The unit is the **millisecond**, always a whole number.
- **Zero is the first sample of the audio file**, silence included.
- Each time is rounded on its own to the nearest millisecond, halves up. Errors never add up.
- A time is the **start** of the sound, not its loudest point. In a file from a score it is the
  moment the recording is triggered; most recordings take up to 1.5 ms to become audible, and a
  muffled kick up to about 10. See [How exact it is](#how-exact-it-is).
- Lists are sorted, with no repeats. Every time in a list is before `duration`.

To get a video frame: `Math.round(time * fps / 1000)`. Convert each time from the file; do not add
up frame counts.

## Example

This is the whole file for `tests/fixtures/example.js`. A test keeps the two equal.

```json
{
  "version": 1,
  "source": "score",
  "unit": "ms",
  "duration": 10375,
  "bpm": 128,
  "bars": [0, 1875, 3750, 5625, 7500],
  "beats": [0, 469, 938, 1406, 1875, 2344, 2813, 3281, 3750, 4219, 4688, 5156, 5625, 6094,
    6563, 7031, 7500, 7969, 8438, 8906],
  "sections": [
    { "name": "intro", "start": 0, "end": 1875 },
    { "name": "build", "start": 1875, "end": 3750 },
    { "name": "drop", "start": 3750, "end": 7500 },
    { "name": "outro", "start": 7500, "end": 10375 }
  ],
  "changes": [1875, 3281, 3750, 7500],
  "hits": {
    "kick": [3750, 4688, 5625, 6563, 7500],
    "snare": [2813, 4688, 6563]
  }
}
```

## Fields

All are required.

| Field | What it is |
| --- | --- |
| `version` | `1`. See [Changing the version](#changing-the-version). |
| `source` | `"score"`: the times come from the score and are exact. `"estimated"`: they were detected in the audio and can be wrong, missing or extra. |
| `unit` | `"ms"`. |
| `duration` | Length of the audio, with the final ring-out. |
| `bpm` | Beats per minute. It can have decimals. One tempo for the whole file. |
| `bars` | Start of each bar. The first beat of each bar, so each one is also in `beats`. |
| `beats` | Every beat. No bars or beats are listed in the final ring-out. |
| `sections` | `{ name, start, end }`, in order. They cover the audio from 0 to `duration`: each starts where the one before ends. |
| `changes` | Moments when the music clearly changes: the start of every section except the first, plus others inside a section, such as a sudden silence. |
| `hits.kick` | Every kick. |
| `hits.snare` | Every snare or clap. |

Section names: `intro`, `build` (tension rises), `drop` (full energy, in any genre), `break`
(energy falls between two drops), `outro`. A name can appear more than once.

A bed has two: `drop` is its body, whatever its intensity, and `outro` its final chord. Its `changes` are the bars where
a layer enters or leaves. Beats go on until one bar after the final chord starts, or the end.

Sounds of the same kind less than 20 ms apart are layers of one hit and are listed once, at the
earliest. A kick and a snare together appear in both lists. An empty list means there are none.

### What an estimated file may leave out

`bpm`, `bars`, `beats`, `sections` and `changes` can be `null` when `source` is `"estimated"`. It
means "not measured", which is not the same as an empty list. In a file from a score they are
never `null`.

`sm render` fills in `bpm`, `bars` and `beats` for an imported audio with a steady tempo. The beats are
evenly spaced from the tempo it finds. `sections` and `changes` are always `null` there.

## Declaring sections in a score

Notes do not say where a drop starts, so the score says it in a comment on a line of its own:

```js
// @sections intro 0-4, build 4-8, drop 8-16, outro 16-18
// @changes 7.75
```

Bars count from zero and the end is not included, as in `.during()`. The sections must cover every
bar with no gaps or overlaps; the last one also takes the final ring-out. `@changes` is optional
and lists only changes inside a section. Decimals are allowed: 7.75 is the last beat of bar 7.
Without `@sections` the file is not built.

## Changing the version

`version` is one whole number.

- **Goes up** when a reader written for the old version could fail or cut at the wrong time: a field is
  removed, renamed or changes meaning, unit or rounding; a new section name; a value that can now
  be `null`.
- **Stays** when a new field is added that old readers can ignore.
- A reader must refuse a version it does not know, and ignore fields it does not know.

## Left out on purpose

- Hi-hats, bass and melody notes: too many to cut on.
- How strong each hit is: nobody has asked for it. It can be added without a new version.
- Which program made the audio: a video does not need it.
- Time signature: `bars` and `beats` already show it.

## Which audio file to use

The WAV is the safe choice. An MP3 made with ffmpeg has 23 ms of silence added at the start. ffmpeg
removes it when it reads the file, but a program that does not will play every hit 23 ms late.

## How exact it is

`tests/clicks.test.mjs` puts a click at every hit of a rendered score and measures how far each one
lands from the sound. In its 48 hits the largest error is 1.83 ms, always under 2 ms. Up to 0.5 ms
of it is rounding; the rest is the time a recording takes to become audible, longest in the soft
kick. A frame of video at 60 fps lasts 16.7 ms.

`sm check` does this for every score. In `festival-zither-long`, 203 of its 245 hits are heard within 2 ms.
The other 42 are kicks behind a low-pass filter, which climb slowly: they are heard 2 to 10.2 ms after
their time. The check allows up to one frame at 60 fps and says how many take over 2 ms.
