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
| Kicks | `kick_long`, `kick_deep`, `kick_tight` |
| Snares | `snare_crack`, `snare_wide`, `snare_dry` |
| Claps | `clap_wide`, `clap_tight`, `clap_room` |
| Hats | `hat_air`, `hat_crisp`, `hat_metal`, `hat_open`, `hat_half` |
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
| Basses | `bass_sub` `bass_tied` `bass_ladder` `bass_lean` `bass_roller` `bass_reese` `bass_talk` `bass_gallop` `bass_drive` `bass_answer` `bass_fall` `bass_tuba` `bass_engine` | `bass_wide` |
| Leads | `lead_festival` `lead_square` `lead_bend` `lead_above` `lead_glide` `lead_soft` `lead_halo` `lead_hum` `lead_cells` | `lead_wide` `lead_slide` `lead_turns` `lead_drops` |
| Chords | `chord_wall` `chord_haze` `chord_pad` `chord_breath` `chord_cuts` `chord_jabs` `chord_bed` `chord_wave` `chord_stabs` `chord_calm` `chord_glow` `chord_strings` | `chord_wide` `chord_air` `chord_rush` |

- **The ones from approved scores are the same sound.** A test writes each score again with the instrument in place of its track, and the compiled score has to be equal, event by event.
- `lead_slide(p).penv("[0 3 -5 2]")`: each note slides from the one before it. The numbers are how many semitones the line moves to get there.
- `lead_turns(p, "1 1 0 0", "0 0 1 1")`: two instruments take turns in one line. The strings say who plays in each part of the bar.
- `lead_drops(p)`: one tone that falls four semitones in every note.

### Adding an instrument

For a sound that was made for one song and is worth keeping:

1. In `library/instruments.js`, write a function that starts with its group: `export function lead_name(p) { return p.sound(…)…; }`. It can call nothing else of the file: each one is copied alone into the score.
2. Add its line in `about`: `group`, a `note` in Spanish for the page and, if it came from an approved score, `from` and `track`.
3. If it has `from`, add its pair in `tests/instruments.test.mjs`.
4. Run `npx sm library`.

It has to be ours: written in code, or a recording whose licence is in `assets.json`. Nothing that was separated from a song of others.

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
