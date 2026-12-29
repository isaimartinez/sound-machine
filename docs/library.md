# The library of sounds

Every sound that a score may use, in one place: to listen to, to search, and to add to.

```bash
npx sm library    # about six minutes
```

It writes two files:

- `library/catalogue.json`, in git: one line for each sound with its measures, for a session to read.
- `out/library/index.html`, private: a page in Spanish that plays every sound by group. The owner marks what they like and copies the verdict to the chat. It stays under 20 MB, which is what the app can open.

**A measure is not a verdict.** What a sound lacks is written as a fact ("nothing over 12 kHz", "mono"). Only the owner's ear says if it is good.

## Our own drums

These names work in any score, as those of Walzer do. They are in [library/drums.js](../library/drums.js).

| Group | Names |
| --- | --- |
| Kicks | `kick_long`, `kick_full`, `kick_deep`, `kick_tight` |
| Snares | `snare_crack`, `snare_wide`, `snare_dry` |
| Claps | `clap_wide`, `clap_tight`, `clap_room` |
| Hats | `hat_air`, `hat_crisp`, `hat_metal`, `hat_open`, `hat_short`, `hat_half` |
| Cymbals | `crash_wide`, `ride_air` |
| Percussion | `tom_low` |

```js
sound("kick_long*4")      // another take at each hit, never the same one twice in a row
sound("hat_air:2*8")      // always take 2
```

The takes follow a fixed draw, so the same score gives the same audio. `.duck()` and `beats.json` know these kicks, snares and claps.

`scores/practice/kit-1.js` is an approved song with only its drums changed for these. The owner prefers it to the kit it had (2026-12-28).

## Our instruments

What has a pitch is a function that takes the notes and gives them a sound. They are in [library/instruments.js](../library/instruments.js), and a score imports the ones that it needs:

```js
import { degree, song } from "walzerjs";
import { bass_ladder, chord_wide } from "../../library/instruments.js";

const line = bass_ladder(notes).lpf("<600 900>").gain(0.6).duck(0.9, 0.2);
```

What the score writes after it wins. An instrument holds only the sound: no notes, no ducking, no room, no bars.

| Group | From approved scores | New, wider and brighter |
| --- | --- | --- |
| Basses | `bass_sub` `bass_tied` `bass_ladder` `bass_lean` `bass_roller` `bass_reese` `bass_talk` `bass_gallop` `bass_drive` `bass_answer` `bass_fall` `bass_tuba` `bass_engine` | `bass_wide` `bass_drum` |
| Leads | `lead_festival` `lead_square` `lead_bend` `lead_above` `lead_glide` `lead_soft` `lead_halo` `lead_hum` `lead_cells` | `lead_wide` `lead_slide` `lead_turns` `lead_drops` `lead_pluck` `lead_pluck_open` `lead_rise` `lead_aah` |
| Chords | `chord_wall` `chord_haze` `chord_pad` `chord_breath` `chord_cuts` `chord_jabs` `chord_bed` `chord_wave` `chord_stabs` `chord_calm` `chord_glow` `chord_strings` | `chord_wide` `chord_air` `chord_rush` `chord_hold` `chord_swell` |

- **The ones from approved scores are the same sound.** A test writes each score again with the instrument in place of its track, and the compiled score has to be equal, event by event.
- `lead_slide(p).penv("[0 3 -5 2]")`: each note slides from the one before it. The numbers are how many semitones the line moves to get there.
- `lead_turns(p, "1 1 0 0", "0 0 1 1")`: two instruments take turns in one line. The strings say who plays in each part of the bar.
- `lead_drops(p)`: one tone that falls four semitones in every note.

- `lead_rise(p, seconds)`: one curve from two octaves under the note up to it. Give it one long note, and its length in seconds.
- `chord_swell(p, opens, closes)`: brass that opens and closes once in each note, in seconds. In a song of `bpm`, a bar is `240 / bpm`.
- `lead_pluck_open(p, apart)`: its two echoes are `apart` bars from each other, 3/16 if nothing is said.
- `bass_drum(p)`: a drum that plays notes. `chord_hold(p)`: ends with its note and leaves no tail.

`scores/practice/missing-1.js` is a short song with these seven and with two drums, `kick_full` and `hat_short`.

### Adding an instrument

For a sound that was made for one song and is worth keeping:

1. In `library/instruments.js`, write a function that starts with its group: `export function lead_name(p) { return p.sound(…)…; }`. It can call nothing else of the file: each one is copied alone into the score.
2. Add its line in `about`: `group`, a `note` in Spanish for the page and, if it came from an approved score, `from` and `track`.
3. If it has `from`, add its pair in `tests/instruments.test.mjs`.
4. Run `npx sm library`.

It has to be ours: written in code, or a recording whose licence is in `assets.json`. Nothing that was separated from a song of others.

## Sung vowels

`vowel_soul`, `vowel_bright` and `vowel_soft` are held vowels of singers that we invented. They follow any curve of pitch, for lines that slide, tie and cry.

- **They are played by [scripts/vowel.py](../scripts/vowel.py) and not by a score**, because Walzer has no way to do it. The result is an audio file that goes in as a row:

  ```python
  from vowel import named, curve
  dry = named("vowel_soul").sing(curve([[0, 71], [1.5, 71], [2, 70], [6, 68]], 0.117))   # [step, MIDI note], seconds in a step
  ```

- **In a song:** name a row of a score after a vowel and give it `lead_aah`, then `node scripts/sung.mjs scores/practice/vowels-1.js`. It writes the page of the song and a WAV in `out/sung/`, with those rows sung. Notes that touch are one breath, and slide. Each row is as loud as the synth in its place, so the score still sets the levels. With the commands of `sm` the synth is what plays, and `sm view` writes over that page.
- **To hear one:** `$PY scripts/vowel.py out.wav vowel_soul 64:0.5 r:0.5 67:0.5`, where each part is a note and its seconds, and `r` is a rest.
- **The audio is on the owner's machine only**, in `.engines/voices` of the main checkout. Git ignores it and no worktree owns it. [library/voices.json](../library/voices.json) has the note, the length, the hash and the take that each one was cut from. In a new clone there are none, and the catalogue and the search go on without them.
- **Their colour is that of the take.** Nothing in them was measured on a song of others.
- They were sung by ACE Music v1 Flash. Read section 4 of [decisions.md](decisions.md) before a song with them is published.

## Finding the closest sound

```bash
npx sm like piece.wav --as clap
npx sm like out/apart/song-x/drums.flac --as hat --from 12.25 --to 12.37
npx sm like out/apart/song-x/other.flac --as chord --from 8 --to 8.5 --notes a3,c4,e4
```

It gives the five closest sounds of ours of that kind by the name that a score uses, how far each one is, and what is different: attack, length, brightness, air and width. `--json` gives the same as data.
The kinds are `kick`, `snare`, `clap`, `hat`, `cymbal`, `perc`, `bass`, `lead` and `chord`. Leads and chords are also looked for among the acoustic instruments.

**It has three answers:**

| Answer | Distance | What to do |
| --- | --- | --- |
| Close | Up to 4 dB | Use it |
| In doubt | 4 to 7 dB | Listen to the first five beside the piece |
| Nothing close | Over 7 dB | Make a new one. It says what is missing: the brightness, the air, the length and the width of the piece |

**To ask well:**

- Take the piece from a part of `sm apart` and not from the whole song.
- Choose a moment where the sound is alone, from its start until the next one. With `--from`, what was already sounding before a hit is taken away.
- For a sound that opens slowly, ask from where it begins to open, and not from the bar line where it is already whole.
- For a chord, say its notes. For a bass or a lead, say the note if you know it: each instrument is played on it.
- Ask with two or three moments. If the first place changes, it is in doubt whatever it says.

### How often it is right

Measured on 2026-12-29 with sounds of ours whose name is known.

**In three short songs of ours, mixed and then taken apart by `sm apart`** (`scripts/test-alike-mix.mjs`). It is the test that is most like a real song, and it is small: three songs of eight bars.

| Kind | Right one first, from the parts | In the first five, from the parts | First, from the whole song |
| --- | --- | --- | --- |
| Kick | 9 of 9 | 9 of 9 | 5 of 9 |
| Snare | 3 of 3 | 3 of 3 | 0 of 3 |
| Clap | 3 of 6 | 6 of 6 | 3 of 6 |
| Hat | 12 of 18 | 18 of 18 | 14 of 18 |
| Bass | 4 of 9 | 7 of 9 | 0 of 9 |
| Chord | 2 of 6 | 6 of 6 | 0 of 6 |
| Lead | 0 of 9 | 3 of 9 | 0 of 9 |

From the parts it said "close" 31 times, and 3 of them had another sound in the first place, all of them basses. A lead shares its part with the chords, and `sm apart` changes it too: **do not trust the first place for a lead.**

**With each sound alone** (`scripts/test-alike.mjs`): as an MP3 of 128 kbps the right one is first 93 to 100 % of the times. Darker, with a room and with noise 20 dB under it, from 64 % (bass) to 100 % (hats).

**With the right one taken out of the library**, so that no answer is right:

| Kind | Close | In doubt | Nothing close |
| --- | --- | --- | --- |
| Kick | 24 % | 31 % | 46 % |
| Snare | 51 % | 38 % | 11 % |
| Clap | 18 % | 70 % | 12 % |
| Hat | 18 % | 52 % | 30 % |
| Cymbal | 38 % | 28 % | 34 % |
| Percussion | 29 % | 53 % | 19 % |
| Bass | 22 % | 46 % | 32 % |
| Lead | 8 % | 26 % | 66 % |
| Chord | 8 % | 44 % | 48 % |

"Close" there is a sound within 4 dB, and we have many snares that are almost the same. Whether it is close to the ear, no number says. So "in doubt" is the common answer for a sound that we do not have, and it means listen.

### How it works

A sound is 28 bands of frequency by up to eight moments since its start, in dB against its own total, so loudness does not count. The distance is the usual difference between two of them. No model and nothing learned: the same piece gives the same answer.

- How it starts counts apart (`START`): each moment, against the loudest one still to come. It makes it less common that a sound that opens slowly is answered with one that is whole at once: with a start of 0.6 s, from 27 to 15 of 150 leads and from 13 to 9 of 144 chords. For basses it changes nothing: none of ours opens slowly. The weight, 0.4, is the largest one tried that lost nothing in the three songs; with 0.7 a chord fell out of the first five. `scripts/test-alike-start.mjs` measures it.
- What is 35 dB under the whole does not count. In a song that is other instruments.
- Each kind is compared from a frequency up, because under it there are the kick and the bass: 2,500 Hz for a hat, 350 for a clap.
- What was sounding before the hit covers what is under it, and what is covered is not compared. If it covers more than half, the answer is never "close".
- A hit that the next one cuts is compared only for as long as it sounds.
- The first search of a kind takes 10 to 20 seconds, and hits are then kept in `.cache/alike` until the library changes.

## Adding a sound made of layers

A sound is a list of takes, and a take is a list of layers: a body, a click, a tail.

```js
snare_crack: {
  group: "snare", note: "what the page says of it", bus: { drive: 3 },
  takes: [1, 2, 3, 4].map((n) => [
    { from: "fsa/snares/distkit-snare", high: 160 },
    { from: `frankensnare/14a_rimshot/oh/sr_vl3_rr${n}`, high: 250, gain: -5, wide: 1.6, fall: 220 },
    { make: hiss({ high: 3500, low: 16000, seconds: 0.22, fall: 0.17 }), gain: -13, at: 4 },
  ]),
},
```

| Word | What it does |
| --- | --- |
| `from` | A recording of `assets.json`, by its title |
| `make` | Or a function that makes the layer with [src/synth.mjs](../src/synth.mjs) |
| `gain` | The peak of the layer, in dB, after the rest |
| `high`, `low` | Cuts what is under or over that many Hz |
| `at` | Milliseconds after the hit |
| `hold`, `fall` | Whole for `hold` ms, and then 60 dB down in `fall` ms |
| `speed`, `pan`, `wide` | 2 is an octave up; from -1 to 1; 0 is mono and 2 twice the sides |
| `keepStart` | Keeps the silence before the hit |
| `bus` | For the whole sound: `drive` presses the top of the wave, `level` is its peak in dB |

- **The name has a low line**, and that of a kick, and of nothing else, starts with `kick_`. Walzer has no such names, so no old score changes.
- **Never change a sound that a score uses.** Write another one with a new name.

## Adding a recording

1. Read the licence on the page of the source itself. Only CC0, MIT, Unlicense or alike. If there is any doubt, leave it out.
2. Write the source in [library/sources.json](../library/sources.json), pinned to one revision, with the author that the source gives. An author is never guessed.
3. Run `node scripts/add-recordings.mjs`. It downloads what is new and writes it in `assets.json`. The audio is not in git.

The licence gate looks at every recording inside a sound made of layers.

Left out for their licence: `drum-machines` (none published), `dirt-samples` (mixed), and kits under CC-BY or with terms of their own.

## What the catalogue says

| Field | Meaning |
| --- | --- |
| `call` | What a score writes: `sound("cp:1")`, or the function of an instrument of ours |
| `takes` | How many recordings of the same hit there are |
| `uses` | In how many scores it plays. For an instrument, the one that it came from and those that import it |
| `licence`, `author`, `registered` | `registered: false` means that it is not in `assets.json` yet, and an export refuses it until it is |
| `bright` | Centre of its frequencies, in Hz |
| `air` | What it has from 4 to 14 kHz against the whole, in dB |
| `top` | Highest third of an octave within 60 dB of the loudest one, in Hz |
| `length` | Until it is 40 dB down, in ms |
| `pitch` | In Hz. For a kick, the tone where it stays |
| `width` | Sides against centre, in dB; 0 is as much of both, and `null` is mono |
| `loud`, `peak` | Loudest 0.1 s in LUFS, and highest point in dB |
| `cut` | The file ends while it still sounds |
| `lacks` | What the measures say that is missing |
| `score`, `track` | The approved score that an instrument comes from |

What has a pitch is measured on one of the three notes of the page, or on one of three chords for our instruments of chords.

## Before and after a change

```bash
node scripts/hash-scores.mjs out/hashes-before.json             # before
node scripts/hash-scores.mjs out/hashes-before.json --compare   # after: fails if a finished song is not the same
```

It renders every score, about ten minutes, on the same computer.
