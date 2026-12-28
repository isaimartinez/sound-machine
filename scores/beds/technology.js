// Technology: a clean machine that works on its own. Small glassy tones repeat every three steps over a bar of
// sixteen, so they never line up with the beat the same way; the chords have no thirds, neither happy nor sad.
// 108 bpm, F sharp, open chords. The body is 24 bars, 53 seconds: each chord lasts four bars and has its own pattern.
// @type bed
// @sections drop 0-24, outro 24-26
// @stems drums pump data, bass sub drive, melody cells field wide
import { note, song, sound, stack } from "walzerjs";

const clean = (p) => p.roomsize(1.6).roomlp(4200).roompredelay(0.012);
const open = (octave) => `<[f#${octave},c#${octave + 1},g#${octave + 1}]!4 [d${octave},a${octave},e${octave + 1}]!4 [a${octave},e${octave + 1},b${octave + 1}]!4
  [e${octave},b${octave},f#${octave + 1}]!4 [b${octave},f#${octave + 1},c#${octave + 2}]!4 [c#${octave},g#${octave},f#${octave + 1}]!4 [f#${octave},c#${octave + 1},g#${octave + 1}] ~>`;

const sub = note("<f#1!4 d2!4 a1!4 e2!4 b1!4 c#2!4 f#1 ~>").sound("sine").adsr(0.02, 0.5, 0.75, 0.4).gain(0.42);
// Groups of three against sixteen, on one note at a time; the second voice is the fifth, a step late
const cells = clean(stack(
  note("<f#3!4 a3!4 a3!4 b3!4 b3!4 g#3!4 ~ ~>").struct("<[x ~ ~ x ~ ~ x ~ ~ x ~ ~ x ~ ~ x] [~ ~ x ~ ~ x ~ ~ x ~ ~ x ~ ~ x ~] [x ~ x ~ ~ x ~ ~ x ~ ~ x ~ ~ x ~] [x ~ ~ x ~ ~ x ~ x ~ ~ x ~ ~ ~ ~]>").pan(0.34),
  note("<c#4!4 e4!4 e4!4 f#4!4 c#4!4 c#4!4 ~ ~>").struct("<[~ x ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~ x ~ ~] [~ ~ ~ x ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~ x] [~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~ x ~ ~ ~] [~ x ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~]>").pan(0.68).velocity(0.75),
  note("<~!24 [f#3,c#4,g#4] ~>").gate(2).adsr(0.004, 1.8, 0, 0.4),
).sound("sine").fm(1.1).fmh(3).fmdecay(0.12).fmsustain(0.1).adsr(0.003, 0.22, 0, 0.08)).lpf(1400).gain(0.72).delay(0.22).delaysync(3 / 16).delayfeedback(0.35).room(0.22);
const field = clean(note(open(2)).sound("triangle").adsr(0.08, 0.4, 0.8, 0.8)).lpf(520).gain(0.24).room(0.3);

const pump = sound("<[kick ~ ~ ~ ~ ~ ~ kick ~ ~ kick ~ ~ ~ ~ ~] [kick ~ ~ ~ ~ ~ kick ~ ~ ~ kick ~ ~ ~ ~ ~] [kick ~ ~ ~ ~ ~ ~ kick ~ ~ kick ~ ~ ~ ~ ~] [kick ~ ~ kick ~ ~ ~ ~ ~ ~ kick ~ ~ ~ ~ ~]>")
  .lpf(900).gain(0.27).during("0-24.25");
// Dots of noise far over the voice
const data = clean(sound("<[hh hh ~ hh ~ hh hh ~ hh ~ hh ~ hh hh ~ hh] [hh ~ hh hh ~ hh ~ hh hh ~ ~ hh ~ hh hh ~]>")).accent("[1 .5 .7 .5]*4").hpf(7500)
  .gain(2.4).pan("[.3 .7 .5 .6]*4").room(0.08).during("0-24");
const drive = note("<f#2!4 d2!4 a2!4 e2!4 b2!4 c#2!4>").struct("<[~ ~ x x ~ ~ x ~ ~ x ~ ~ x ~ x ~] [~ ~ x ~ ~ x ~ ~ x ~ ~ x x ~ x ~]>").sound("sawtooth")
  .adsr(0.004, 0.1, 0.35, 0.04).lpf("<460 520 600 720>").gain(1.5).duck(0.5, 0.14).during("0-24");
const wide = clean(stack(
  note(open(3)).sound("supersaw").unison(5).detune(0.13).spread(1).adsr(0.05, 0.4, 0.85, 0.7).lpf("<600 650 700 780>").gain(0.39),
  note("<f#4!4 a4!4 a4!4 b4!4 b4!4 g#4!4 ~ ~>").struct("<[x ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~ x ~ ~ ~]>").sound("sine").adsr(0.003, 0.3, 0, 0.1).gain(0.26),
)).duck(0.35, 0.16).room(0.28);

export default song({
  title: "Technology", bpm: 108, bars: 26, seed: 16, loop: false, master: { gain: 0.75, ceiling: -4 },
}, { sub, cells, field, 0.3: { pump }, 0.5: { data }, 0.7: { drive }, 0.88: { wide } });
