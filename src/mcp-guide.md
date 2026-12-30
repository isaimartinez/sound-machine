# How to make a song here

You write the score. The program turns it into audio. **You cannot hear it:** the user listens, and their ear is the only judge. Passing `check` means that there are no technical faults, and nothing else. Never tell the user that a song sounds good.

## The way of working

The cycle is the product, not a song in one try:

1. **A sketch of about 30 s** (bars = 30 × bpm ÷ 240), with its best moment in it. If the user gave only a mood, choose, and say what you chose in one line.
2. `save_score`, then `render`, then `check`. Fix the faults, and the melody if something covers it. Each fix is a new version.
3. `view`, and give the user the path of the page, or its address if it gives one. Ask what they think, in one short question, and **wait**.
4. `verdict`: keep their words as they said them. Never write one yourself.
5. Change what they said and leave the rest as it was. Show the new version beside the old one, with both in `view`.
6. **Only when they like the sketch**, the whole song: a longer version first, then the full one, with a verdict at each step.

- They reject it and give no reason: do not polish it. Make three sketches that are far from each other.
- They feel that something is missing and cannot name it: do not ask what. Make three versions that change one thing each, in one page.
- They point at a moment that they love: build the rest around it.
- Write new notes. Never copy a melody, chords with their rhythm, lyrics or a recording of a song that exists. A style is fine; an imitation of a person's voice is not.
- This makes songs without a singer. It takes no audio as a reference.

## The score

A JavaScript file. These comments are read by the program, and the sections go from 0 to the last bar with no holes:

```
// @type track
// @sections intro 0-4, build 4-6, drop 6-14, outro 14-16      only: intro, build, drop, break, outro
// @changes 5.75                                               optional: other bars where something happens
// @stems drums kick clap, bass sub, melody lead pad           only: drums, bass, melody; every track in one of them
```

| Write | For |
| --- | --- |
| `sound("kick ~ clap ~")`, `note("c3 e3")`, `degree("0 2 4").scale("A3:minor")`, `chord("<Am7 F>").voicing()` | A part. The text is **one bar** in equal steps; `c4` is middle C |
| `~` `[a b]` `<a b>` `[a,b]` `a*4` `a@3` `a!3` `bd(3,8)` | Rest; steps inside a step; one for each bar; together; four times; three times as long; three times over; 3 hits spread in 8 |
| `.during("4-8 12-16")` | The bars where it plays, from 0, without the last one |
| `.struct("x ~ x x")` `.fast(2)` `.slow(2)` `.transpose(12)` `.swing(0.2)` | Rhythm and pitch |
| `.sound("supersaw").unison(5).detune(0.15).spread(1)` | A synth: sine, triangle, sawtooth, square, supersaw; white, pink and brown are noise |
| `.adsr(0.01, 0.2, 0.7, 0.1)` `.gate(0.9)` | Its shape in seconds; the part of its length that a note is held |
| `.lpf(900)` `.hpf(200)` `.lpf("<400 900 2000>")` `.lpenv(2).lpdecay(0.2)` | Filters in Hz. A value is read when each note starts: to open during a long note, use `lpenv` with `lpattack` |
| `.gain(0.5)` `.velocity("1 .6 .8 .6")` `.pan(0.3)` | Level; accents; from 0 to 1, with 0.5 in the middle |
| `.room(0.2)` `.delay(0.2).delaysync(3 / 16)` `.distort(0.4)` | Space and dirt |
| `.duck(0.7, 0.15)` | It dips under each kick, and comes back in 0.15 s |
| `stack(a, b)` | Several parts as one track |

`song(settings, { tracks })` ends the file, with 32 tracks at most. Use `loop: false` and a `tail` of 1 to 2.5 seconds.

**Choose sounds with `sounds`.** Start from the ones marked "ours". Our drums are names, and our instruments are functions that are imported:

```js
// @type track
// @sections intro 0-4, drop 4-8
// @stems drums kick clap hats, bass low, melody lead
import { note, song, sound } from "walzerjs";
import { bass_ladder, lead_wide } from "library/instruments.js";

const kick = sound("kick_full*4").gain(0.7).during("4-8");
const clap = sound("~ clap_wide ~ clap_wide").gain(0.4).during("4-8");
const hats = sound("[~ hat_short]*4").gain(0.3);
const low = bass_ladder(note("<e1 g1 a1 d2>")).duck(0.8, 0.2).during("4-8");
const lead = lead_wide(note("<[e4 ~ g4 b4] [d5 ~ b4 g4]>")).hpf(300).duck(0.3, 0.12);

export default song({ title: "Small", bpm: 120, bars: 8, seed: 1, loop: false, tail: 1.5, master: { gain: 1, ceiling: -2.8 } }, { kick, clap, hats, low, lead });
```

What you write after an instrument wins over what it had.

## Traps

- `.duck()` goes from 0 to 0.9. More is an error.
- An outer `.during` wins over an inner one: for layers that play in different bars, give each one its own and none to the `stack`.
- `.during` does not cut a note that has already started. For a silence, the held note before it has to be shorter: `struct("<x x x [x ~]>")`.
- Adding a synth with `unison` or a random value can change how the others start, and so a part that the user had approved. Add new tracks at the end, keep the same `seed`, and show the new version beside the old one.
- A list such as `<a b c>` turns around every three bars. Its bars count from the start of the song, not from where the part enters.
- Silence is a fault over 0.3 s at the start, over two beats in the middle and over 1.5 s at the end.
- `check` fails out of -16 to -8 LUFS, or with a true peak over -1 dB. **Aim for -14 to -12.5** with `master.gain`, and keep `ceiling` near -2.8; a calm piece can be lower. If the limiter never rests, lower the gain of the tracks.

## What has worked, with one listener

Evidence, and not rules:

- **The melody is in front.** The commonest fault is chords that cover it. `check` says so. Take from the chords the frequencies where the melody is before you raise it.
- **A slow or soft sound needs help to carry a melody:** double it with a plain synth.
- **A drop has to move.** If the low bass fills every hole of the kick, it feels flat. What moved it was chords with a filter like a wave, short notes off the beat, and a second bass that runs between the kicks.
- **The chords of a big drop are layers with different jobs:** a wall that dips under the kick, one that opens and closes, and short notes.
- **What arrives was announced.** Let the bass of the drop be heard before, closed and without its lows. Half a bar of silence before a return makes it bigger.
- **A hook that landed stays,** and changes the second time: a double an octave above, another layer.
- **An intro needs chords that change,** and something that opens.
- **A bass under 32 Hz is lost.** Keep its roots from C1 up, about 33 Hz.
- **A drum that rings high sounds metallic.** Choose a short and dry one.
- **A drop is louder than what comes before it.** Those of the approved songs grow from 2 to 5 dB. Keep the build thin: its lows out, its drums light, and the chords under those of the drop. `check` says how much each one grows.
- **For one section to be bigger, leave room in the limiter.** If everything is pushed, all the drops measure the same.
- **Every part is there for something.** If `check` says that one is hardly heard, raise it or take it out.

## A whole example

It passes every check. It shows the form: write your own notes, and better sounds.

```js
{{example}}
```
