// Future bass, version A: close and odd. 136 bpm felt at half speed, B minor with borrowed chords.
// The idea: a thumb piano whose long notes sag out of tune, chords that breathe in and get cut by
// the snare, and room for silence. No riser, no crash, no roll.
// Bars 0-6: the piano and its room; instead of building up, things leave. 6-9.5: drop.
// 9.5-10: nothing but a note played backwards. 10-14: drop, a little fuller. 14: the last chord
// does not resolve. 30 seconds with the tail.
// @sections intro 0-6, drop 6-14, outro 14-16
// @changes 5.5, 9.5, 10
// @stems drums kick snare inhale wood hats shaker air, bass sub floor, melody thumb pull wall haze
import { note, rand, song, sound, stack } from "walzerjs";

const drop = "6-9.5 10-13.75";
const box = (p) => p.bus(2).roomsize(1.1).roomlp(3800).roompredelay(0.008); // a small wooden room
const far = (p) => p.bus(3).roomsize(3.6).roomlp(3000).roompredelay(0.04); // a long dark one
const lazy = (p, ms, k) => p.nudge(rand.seed(k).range(ms / 1000, ms / 1000 + 0.008))
  .accent(rand.seed(k + 0.5).range(0.75, 1));

// Gmaj9 F#7#5 Bm11 Am9-D13, Gmaj9 Gm6 F#m11 B7b9. The second and sixth chords are the same four
// notes; only the bass under them changes
const [g, ache, bm, turn, fsm, dark] = ["[b3,d4,f#4,a4]", "[a#3,d4,e4,a4]", "[a3,d4,e4,f#4]",
  "[[g3,b3,c4,e4] [f#3,b3,c4,e4]]", "[a3,c#4,e4,b4]", "[a3,c4,d#4,f#4]"];
const chords = note(`<${g} ${ache} ${bm} ${turn} ${g} ${ache}
  ${g} ${ache} ${bm} ${turn} ${g} ${ache} ${fsm} ${dark} [a3,c#4,f#4] ~>`);
const roots = note(`<g1 f#1 b1 [a1 d2] g1 g1  g1 f#1 b1 [a1 d2] g1 g1 f#1 b1 g1 ~>`);

// The tune leaves holes, and answers late
const tune = note(`<[d5@3 b4@3 a4@2 b4@8] [~@2 d5@3 a4@3 a#4@8] [d5@3 b4@3 a4@2 f#5@8] [~@4 e5@4 c5@2 b4@6]
  [d5@3 b4@3 a4@2 b4@8] [~@8 a#4@8]
  [d5@3 b4@3 a4@2 b4@8] [~@2 d5@3 a4@3 a#4@8] [d5@3 b4@3 a4@2 f#5@8] [~@4 e5@4 ~@8]
  [d5@3 b4@3 a4@2 b4@2 d5@2 f#5@4] [~@2 e5@3 d5@3 a#4@8] [c#5@3 a4@3 b4@2 e5@8] [d#5@6 c5@10]
  [d5@3 b4@3 a4@2 c#5@8] ~>`);
// How far each note sags: only the held ones do
const sag = `<[0@8 -.7@8] [0@8 -1@8] [0@8 -.7@8] [0@10 -1.2@6] [0@8 -.7@8] -3
  [0@8 -.7@8] [0@8 -1@8] [0@8 -.7@8] 0 0 [0@8 -1@8] [0@8 -.7@8] [0@6 -2@10] [0@8 -5@8] 0>`;

const thumb = lazy(box(stack(
  tune.sound("kalimba_tanzania").hpf(180).gain("<.75!6 1.1>"),
  tune.add(12).sound("kalimba_tanzania").hpf(900).gain(0.3).pan(0.62),
  tune.sound("sine").fm(0.7).fmh(2).adsr(0.004, 0.6, 0.55, 0.25).gain("<.24!6 .56>"),
).accent("<1!9 1.5 1 1 1.3>").penv(sag).panchor(0).pattack(0.7).pdecay(0.01).psustain(1)).room(0.3)
  .delay(0.2).delaysync(3 / 16).delayfeedback(0.45), 6, 1).during("0-9.5 10-15");
// The same instrument backwards, sucked into the bars where something starts
const pull = far(note("<[~@8 b5@8]>").sound("kalimba_tanzania").speed(-1).hpf(300).gain(1.4).pan(0.36))
  .room(0.5).during("5-6 9-10 13-14");

// Chords breathe in, stop dead on the snare, breathe again
const breath = chords.struct("<[~ x@7 ~@2 x@6] [~ x@7 ~@4 x@3 ~]>");
const wall = far(stack(
  breath.sound("supersaw").unison(5).detune(0.16).spread(0.95),
  breath.add(-12).sound("triangle").velocity(0.7),
).adsr(0.34, 0.05, 1, 0.012).gate(0.97).vib(0.8, 0.14).hpf(190).lpf(700).lpenv(2.6).lpattack(0.42).lpdecay(0.1)
  .lpsustain(1).gain("<.29 .34>").duck(0.35, 0.2)).room(0.1).during(drop);
const haze = far(chords.sound("supersaw").unison(3).detune(0.1).spread(0.8).adsr(0.5, 0.2, 0.9, 0.5)
  .vib(0.6, 0.16).hpf(240).lpf("<700 900 1300 1000 700 500>").gain(0.15)).room(0.4).during("0-5.5 14-15");

// Drums: soft kick on time, everything else behind it
const kick = stack(
  sound("<[kick ~ ~ ~ ~ ~ ~ kick ~ ~ kick ~ ~ ~ ~ ~] [kick ~ ~ ~ ~ ~ kick ~ ~ ~ ~ ~ ~ ~ kick ~]>").lpf(2600).gain(0.4),
  sound("<[kick808 ~ ~ ~ ~ ~ ~ kick808 ~ ~ kick808 ~ ~ ~ ~ ~] [kick808 ~ ~ ~ ~ ~ kick808 ~ ~ ~ ~ ~ ~ ~ kick808 ~]>").lpf(110).gain(0.2),
).during(drop);
const snare = lazy(box(stack(
  sound("~ ~ sd:0 ~").hpf(140).gain(0.56), sound("~ ~ snap ~").begin(0.023).hpf(500).gain(0.85).pan(0.45),
  sound("~ ~ rim ~").hpf(300).gain(0.4).pan(0.57),
)).room(0.3), 20, 2).during(drop);
const inhale = sound("<~ [~@6 sd:4@2 ~@8]>").speed(-1).hpf(900).gain(0.45).pan(0.6).during(drop);
const wood = lazy(box(sound(`<[~ ~ ~ rimclick ~ ~ ~ ~ ~ ~ ~ rimclick ~ ~ rimclick ~] [~ ~ ~ ~ ~ rimclick ~ ~ ~ ~ rimclick ~ ~ rimclick ~ ~]>`)
  .hpf(700).gain(0.45).pan(0.3)).room(0.35), 12, 3).during("3-5 6-9.5 10-13.75");
const hats = lazy(sound("<[hh:3 hh:3 ~ hh:3 hh:3 ~ hh:3 hh:3] [hh:3 ~ hh:3 [hh:3 hh:3 hh:3] ~ hh:3 hh:3 ~]>")
  .velocity("[1 .45 .8 .5]*2").swing(0.28, 4).hpf(3600).gain(4).pan(0.58), 9, 4).during(drop);
const shaker = lazy(sound("shaker*16").velocity("[.3 .15 .7 .25]*4").swing(0.24, 8).hpf(4000).gain(0.6).pan(0.4), 10, 5)
  .during("10-13.75");

// Low end: one long note that slides up into place, with a copy small speakers can hear
const sub = stack(
  roots.struct("<[x@7 x@3 x@6] [x@6 x@8 x@2]>").sound("sine").gain(0.72),
  roots.add(12).struct("<[x@7 x@3 x@6] [x@6 x@8 x@2]>").sound("triangle").shape(0.4).lpf(500).gain(0.36),
).penv(-3).pattack(0.07).pdecay(0.01).psustain(1).adsr(0.01, 0.2, 0.85, 0.05).gate(0.93).duck(0.45, 0.12).during(drop);
const floor = roots.sound("sine").adsr(0.3, 0.2, 0.9, 0.6).gain(0.26).during("2-5 14-15");

// The air of the room, which stops when the drop holds its breath
const air = sound("pink*8").gate(1.3).adsr(0.05, 0.1, 1, 0.08).hpf(900).lpf(5000).gain(0.05).during("0-9.5 10-15");

export default song({
  title: "EDM sketch: future bass A, close and odd", bpm: 136, bars: 16, seed: 81, loop: false, tail: 1.8,
  master: { gain: 1.52, ceiling: -2.6, compressor: { threshold: -13, ratio: 2, attack: 0.03, release: 0.18 } },
}, { kick, thumb, pull, wall, haze, snare, inhale, wood, hats, shaker, sub, floor, air });
