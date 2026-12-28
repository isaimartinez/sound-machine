// Tense: something is about to happen and does not. A low drone, one damped note that repeats like a clock, and a
// half step (C against D flat) that swells and goes away. Nothing resolves until the final chord.
// 80 bpm, C phrygian. The body is 16 bars, 48 seconds. The swells never fall on the same beat in two bars running.
// @type bed
// @sections drop 0-16, outro 16-18
// @stems drums heart skin, bass drone engine, melody clock swell strings
import { note, song, sound, stack } from "walzerjs";

const cave = (p) => p.roomsize(3.2).roomlp(1800).roompredelay(0.03);

const drone = stack(
  note("<c2 c2 c2 c2 g#1 g#1 a#1 a#1 c2 c2 c2 c2 f1 f1 c#2 c#2 c2 ~>").sound("sawtooth").unison(3).detune(0.1).lpf("<180 210 240 200>").gain(0.42),
  note("<c1 c1 c1 c1 g#1 g#1 a#1 a#1 c1 c1 c1 c1 f1 f1 c#1 c#1 c1 ~>").sound("sine").gain(0.36),
).adsr(0.12, 0.5, 0.9, 0.9);
const clock = cave(note("<c3!4 c3!4 c3!4 c3!2 c#3!2>").struct("<x*8 [x x x x x x x ~]>").sound("triangle").adsr(0.002, 0.09, 0, 0.04))
  .accent("<[1 .45 .7 .45 .85 .45 .7 .45] [1 .45 .7 .45 .7 .85 .45 .7]>").lpf(1200).gain(1.7).pan(0.44).room(0.16).during("0-16");
const swell = cave(note(`<[~ [c4,c#4]@3] ~ [~ ~ [g3,g#3]@2] ~ [[c4,d#4]@3 ~] ~ [~ [a#3,c#4]@3] [~ ~ ~ [c4,c#4]]
  [~ ~ [c4,c#4]@2] ~ [~ [g3,g#3]@3] ~ [[c4,f4]@3 ~] [~ ~ [g#3,c4]@2] [~ [g#3,c#4]@3] [[f3,g#3,c#4]@4] [c3,g3,c4] ~>`)
  .sound("supersaw").unison(3).detune(0.12).spread(1).adsr(0.7, 0.4, 0.7, 1.1)).lpf(750).gain(0.27).room(0.45);

// Two beats of a heart, then nothing
const heart = sound("<[kick808 kick808 ~ ~ ~ ~ ~ ~] [kick808 kick808 ~ ~ ~ ~ kick808 ~]>").accent("[1 .6]*4").lpf(400).gain(1.7).during("0-16.25");
const engine = note("<c2 c2 c2 c2 g#1 g#1 a#1 a#1 c2 c2 c2 c2 f2 f2 c#2 c#2>").struct("x*16").sound("sawtooth").adsr(0.003, 0.08, 0.15, 0.03)
  .accent("<[1 .4 .55 .4]*4 [1 .4 .55 .4 .8 .4 .55 .4 .55 .8 .4 .55 1 .4 .55 .7]>").lpf("<420 480 540 640 480 540 640 760>").gain(2.3).duck(0.35, 0.15).during("0-16");
const skin = cave(note(`<[c2 ~ ~ ~ ~ ~ ~ ~] [~ ~ ~ ~ ~ ~ c2 ~] [c2 ~ ~ ~ g2 ~ ~ ~] [~ ~ ~ c2 ~ ~ c2 c2]>`).sound("timpani"))
  .accent("[1 .7 .8 .7]*2").lpf(700).gain(0.7).room(0.3).during("0-16");
const strings = cave(note(`<[g3,c4,d#4]!4 [g#3,c4,d#4]!2 [a#3,c#4,f4]!2 [g3,c4,d#4]!4 [g#3,c4,f4]!2 [g#3,c#4,f4]!2 [g3,c4,g4] ~>`)
  .struct("<x*16!16 x x>").sound("supersaw").unison(5).detune(0.14).spread(1).adsr(0.02, 0.1, 0.7, 0.12)).accent("<[.6 .4]*8!16 1>")
  .lpf(900).gain(0.5).room(0.3);

export default song({
  title: "Tense", bpm: 80, bars: 18, seed: 13, loop: false, master: { gain: 0.75, ceiling: -4 },
}, { drone, clock, swell, 0.3: { heart }, 0.5: { engine }, 0.72: { skin }, 0.88: { strings } });
