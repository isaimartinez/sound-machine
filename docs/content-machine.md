# For the video project

How to use a finished folder in a video. Written for [content-machine](https://github.com/isaimartinez/content-machine), and valid for any
other project. sound-machine makes the music. **The video project makes the voice and the mix.**

There is a folder to try with: [examples/content-machine](../examples/content-machine/README.md). `npm run example` makes its audio.
The prompt that starts the work there is in [content-machine-prompt.md](content-machine-prompt.md).

## What to read, in order

1. `report.json`: is it the piece you asked for? `score.file`, `duration` in ms, `loudnessLufs`, and the hash of every file.
2. `beats.json`: refuse it if `version` is not `1`. If `source` is `"estimated"`, the times can be wrong and `bars` or `sections` can be `null`.
3. `credits.json`: copy it to your registry **before** using the audio.
4. `audio.wav`: the music. In a bed, `loop.wav` if it has to repeat. The MP3 is only for listening.
5. `stems/`: only to raise or lower one part. They do not add up exactly to `audio.wav`: see [output.md](output.md#stems).

Every field of `beats.json` is in [beats-schema.md](beats-schema.md).

## From milliseconds to frames

```js
const frame = Math.round((ms * fps) / 1000); // from the file, one by one: never add up lengths in frames
```

| fps | One frame | Largest rounding error |
| --- | --- | --- |
| 24 | 41.7 ms | 20.8 ms, before or after |
| 30 | 33.3 ms | 16.7 ms |
| 60 | 16.7 ms | 8.3 ms |

**A hit can be heard up to about 10 ms after its time.** The time is when the sound starts, and a muffled kick climbs slowly. `sm check`
measures it. In the song of the example, 203 of 245 hits are heard within 2 ms, and the slowest takes 10.2. Do not correct it: it is under a frame.

## Cutting and moving on the beat

| To | Use |
| --- | --- |
| Change the scene | `bars`, or `beats` if the cuts are fast |
| The big moment: a reveal, a new place | `changes`, which has the start of every section except the first |
| Know how much energy there is | `sections`: `intro`, `build`, `drop`, `break`, `outro` |
| Make something jump, zoom or shake | `hits.kick` and `hits.snare` |

- The frame of a cut is **the first frame of the new scene**. The frame of a hit is the first one where the thing has already moved: put
  the jump there, all of it, and let it come back slowly. If it starts to move there, it looks late.
- With a voice, the voice wins. Move the cut to the nearest beat only if no word is cut.
- In a snare roll there can be two hits in one frame: they are 29 ms apart in the song of the example. Move a different thing with each, or skip
  one. Never flash the whole screen with them: over 3 flashes a second can harm people.

To use only a stretch, take the same milliseconds away from every time, and cut the audio at that exact sample:

```js
const inside = (times, from, to) => times.filter((t) => t >= from && t < to).map((t) => t - from);
```

```bash
ffmpeg -i audio.wav -af "atrim=start_sample=1248000:end_sample=1728000,asetpts=PTS-STARTPTS" -c:a pcm_s24le stretch.wav
```

At 48 kHz one millisecond is 48 samples, so 26 000 ms is sample 1 248 000. [The test video](test-video.md) does this, and
its 63 hits move at most 16.6 ms from their sound, half a frame at 30 fps.

In an MP4, keep the edit list that ffmpeg writes. AAC starts with 1024 samples that are not music, and a player that ignores
the list plays everything 21 ms late.

## Lowering the music under a voice

**content-machine decides this, and does it on its own.** The values live in its code and can change: look there, not here. This is what it had on
2026-12-27 (`f4fc939`).

| What | Value | Where |
| --- | --- | --- |
| Voice and song are first taken to the same loudness | `MIX_LUFS`, -23 LUFS. The song is measured whole (`songGain`), and the voice scene by scene | `packages/cli/src/make.ts`, `packages/assembly/src/render.ts` |
| Music in the pauses | `gainDb`, -18 dB from the voice unless the storyboard says another | `music` in `packages/core/src/schema.ts` |
| Music while somebody speaks | `duckDb`, -10 dB more unless the storyboard says another | the same |
| Going down and coming back | `RAMP`, 8 frames. It is all the way down on the first word | `packages/core/src/mix.ts` |
| Short pauses | `MIN_GAP`: under 24 frames the music does not come back | the same |
| Start and end of the video | `FADE_IN`, 10 frames, and `FADE_OUT`, 45 | the same |

There, a frame is 1/30 of a second. In the storyboard it is one line, and only `asset` is required:

```json
"music": { "asset": "bed", "gainDb": -18, "duckDb": -10 }
```

**Does a bed leave enough room with that? Yes, by reading and measuring.** A bed ends up 28 dB under the voice while somebody speaks. The 1 to 4 kHz limit
of `sm check` assumes 20, so there are 8 dB to spare. Seven renders that rise to intensity 1 were measured with somebody speaking all the time: their loudest
3 seconds are 23.7 to 25.3 dB under the voice, and their loudest 0.4 s, 19.7 to 23.5. A storyboard with -12 and -8 is at 20 dB, with nothing to spare.
The limit is provisional: it comes from synthetic voices, and the owner has not heard a bed under a real one.

**The fade at the end falls on the final chord.** The last chord of a bed starts between half a bar and a bar and a half before the end, and already rings down to
silence. The fade of the video takes the last 1.5 s. `report.json` says when the chord starts, in `bed.finalChord`.

| The chord starts | What the fade does | Measured |
| --- | --- | --- |
| 1.5 s or more before the end | It starts whole, and rings for less time | 0.16 to 0.26 s less, in three beds |
| Less than 1.5 s before the end | It also starts softer: the later, the softer | 1.0 to 4.5 dB softer, in four beds. The worst, `playful` with a chord 0.97 s before the end, can be heard for 0.41 s and not for 0.76 |

"Can be heard" is until it is 20 dB under its loudest moment. Nothing is cut: both reach silence together. The first 10 frames do the same to a note at second 0.

### To hear a bed under a voice without content-machine

**Only to listen.** It copies the values above, and the real mix is the one of content-machine. With a voice of -17.5 LUFS and a bed of -20.3, the bed goes at
-17.5 + 20.3 - 18 = **-15.2 dB**, and 10 less while somebody speaks. Here that is from 1.0 to 5.35 s, 8.15 to 12.91 and 15.84 to 17.73, in 23.5 s:

```bash
ffmpeg -i voice.wav -i audio.wav -filter_complex "
  [1:a]asetnsamples=240,volume=eval=frame:volume='pow(10, (-15.2 - 10 * max(
    clip((t - 0.733) / 0.267, 0, 1) * clip((5.617 - t) / 0.267, 0, 1), max(
    clip((t - 7.883) / 0.267, 0, 1) * clip((13.177 - t) / 0.267, 0, 1),
    clip((t - 15.573) / 0.267, 0, 1) * clip((17.997 - t) / 0.267, 0, 1)))) / 20)',
    afade=t=in:d=0.333,afade=t=out:st=22:d=1.5[bed];
  [0:a][bed]amix=inputs=2:normalize=0:duration=longest" -c:a pcm_s24le mix.wav
```

Each line is one stretch of speech, `start - 0.267` and `end + 0.267`: 8 frames. `tests/guide.test.mjs` runs this same command, and it was tried with the bed of the
example and a macOS voice (Paulina).

### Other things to know about content-machine

- If the song is shorter than the video, it starts again. That is a case for `loop.wav`.
- It does not read `beats.json`. It listens to the song and writes its own `<song>.beats.json`. The `bpm` of ours, in `assets.json`, corrects the tempo that it finds.
- `assets.json` does not take `"own"` as the licence of a song, only of a clip, a sound or an image.

## Asking for a bed

After the voice, never before: the voice decides how long the video is. Say:

1. **The exact seconds**, decimals included. From frames: `frames / fps`.
2. **When the intensity rises**, in seconds: for example, low until 15, up by 19, for the close.
3. **The mood**, in the owner's words. There are six beds: `calm`, `curious`, `tense`, `playful`, `kitchen` and `technology`.
4. If somebody speaks over it, and what must be heard.

Leave it in `audio/<video>/movement.json` of the concept, with the frame rate and the cuts. That request becomes one command:

```bash
npx sm render scores/beds/curious.js --seconds 23.5 --intensity 0:0.3,15:0.3,19:1
```

The bed lasts exactly that and ends with a chord. If the video changes length, ask again: it takes seconds. Do not cut or stretch it.

**`loop.wav`** is for when nobody knows how long the video will be, or it is much longer than the music. It has no ending and one
intensity. Repeat the whole file, from its first sample to its last. **Never repeat the MP3**: it adds silence at both ends.

## Licences

`credits.json` lists every recording inside the music, with its source, author, licence, link and hash. It is the proof if a platform
claims the song, so keep it with the video. Today they are all CC0, MIT or Unlicense.

`sm render` refuses to export anything that is not registered for commercial use, and the test-only songs (Lyria) are refused whatever their
name is. If there is no `credits.json` beside an audio, it did not come out of `sm render`: do not use it.
