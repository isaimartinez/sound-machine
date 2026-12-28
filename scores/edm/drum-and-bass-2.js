// Drum and bass, second version. 174 bpm, E minor, every note from one scale.
// The idea: a harp that stutters like a snare roll, and a bass that waits for it to finish and
// then answers. The second drop falls to half speed before the beat comes back.
// Bars 0-4: the harp and a thin beat behind a wall. 4-12: first drop; the harp speaks in even
// bars, the bass answers in odd ones. 12-13: one harp roll in the open. 13-17: half-time.
// 17-21: full speed, harp and bass together. 21: the harp's last note runs down.
// 31 seconds with the tail.
// @sections intro 0-4, drop 4-12, break 12-13, drop 13-21, outro 21-22
// @changes 17
// @stems drums kick snare ghosts hats slowHats ride outside rattle crash, bass sub reese, melody harp harpDrop lead pad jabs wall last
import { degree, rand, song, sound, stack } from "walzerjs";

const at = (steps, octave) => degree(steps).scale(`E${octave}:minor`); // 0 is the E of that octave
const fast = "4-12 17-21";
const half = "13-17";
const space = (p) => p.bus(2).roomsize(2).roomlp(6500).roompredelay(0.015);
const wide = (p) => p.bus(3).roomsize(3.4).roomlp(4500).roompredelay(0.03);
const loose = (p, ms, k) => p.nudge(rand.seed(k).range(0, ms / 1000)).accent(rand.seed(k + 0.5).range(0.65, 1));

// Em C Am Bm, two bars each in the first drop; Em G C D at half speed; C D Em Bm to finish
const [em, c, am, bm, g, d] = ["[2,4,6,8]", "[2,5,7,11]", "[3,5,7,9]", "[4,6,8,10]", "[2,4,6,10]", "[3,6,8,10]"];
const chords = at(`<${em} ${c} ${am} ${bm}  ${em} ${em} ${c} ${c} ${am} ${am} ${bm} ${bm}  ${c}
  ${em} ${g} ${c} ${d}  ${c} ${d} ${em} ${bm}  ${em}>`, 3);

// The harp's line, with its stutters written in
const line = at(`<[7@6 9@6 11@4] [7@6 9@4 12@6] [10@6 9@4 7@6] [8@6 10@4 [11 11 11 11 11 11]@4 ~@2]
  [7@2 ~ 9@2 ~ 11@2 ~ [7 7 7]@2 ~ 4@2 ~@2] [6@2 ~ 7@2 ~@11]
  [7@2 ~ 9@2 ~ 12@2 ~ [11 11 11]@2 ~ 9@2 ~@2] [7@2 ~ 5@2 ~@11]
  [7@2 ~ 10@2 ~ 12@2 ~ [10 10 10]@2 ~ 7@2 ~@2] [9@2 ~ 10@2 ~@11]
  [8@2 ~ 11@2 ~ 13@2 ~ [11 11 11]@2 ~ 8@2 ~@2] [10@2 ~ 8@2 ~ [11 11 11 11]@2 [13 13 13 13]@2 [15 15 15 15]@2 ~@4]
  [7@2 ~ 9@2 ~ [11 11 11 11 11 11]@4 ~@6]
  [11@6 9@6 7@4] [11@6 9@6 6@4] [12@6 11@6 9@4] [13@6 10@6 [13 13 13 13]@4]
  [14@2 ~ 12@2 ~ 11@2 ~ [9 9 9]@2 ~ 11@2 ~@2] [13@2 ~ 10@2 ~ 8@2 ~ [10 10 10]@2 ~ 13@2 ~@2]
  [14@2 ~ 11@2 ~ 9@2 ~ [11 11 11]@2 ~ 13@2 ~@2] [15@2 ~ 13@2 ~ 11@2 ~ [13 13 13 13]@2 [11 11 11 11]@2 ~@3]  ~>`, 4);
const harp = space(stack(
  line.sound("harp").hpf(200).gain(0.42),
  line.transpose(-12).sound("harp").hpf(160).gain(0.24).pan(0.4),
).accent("<1 1 1 .8>").delay(0.16).delaysync(3 / 16).delayfeedback(0.4)).room(0.22).during("0-13");
const harpDrop = line.sound("harp").hpf(500).gain(0.7).pan(0.45).during("13-21");
const lead = space(stack(
  line.sound("supersaw").unison(5).detune(0.13).spread(0.6),
  line.transpose(-12).sound("square").velocity(0.55),
).adsr(0.002, 0.14, 0.6, 0.06).gate(0.9).distort(0.4).hpf(360).lpf(8500).gain(0.66).duck(0.2, 0.08)
  .delay(0.14).delaysync(3 / 16).delayfeedback(0.35)).room(0.2).during("4-12 13-21");

// Bass: one note under the harp, then a sentence of its own with a different bite on every word
const words = at(`<~!4 [0@3 0@3 ~@4 0@2 ~@4] [~@6 0 0 2@2 0 [4 4 4]@2 ~ 6 2]
  [5@3 5@3 ~@4 5@2 ~@4] [~@6 5 5 7@2 5 [4 4 4]@2 ~ 2 4] [3@3 3@3 ~@4 3@2 ~@4] [~@6 3 3 5@2 3 [7 7 7]@2 ~ 5 2]
  [4@3 4@3 ~@4 4@2 ~@4] [~@5 4 ~ 4 6 8 4@2 ~@4]  ~
  [0@4 ~@2 [0 0 0]@2 0@4 [0 0 0 0 0 0]@4] [2@4 ~@2 [2 2 2]@2 2@4 [4 4 4 4]@4]
  [5@4 ~@2 [5 5 5]@2 5@4 [5 5 5 5 5 5]@4] [6@4 ~@2 [6 6 6]@2 6@4 [8 8 6 6 4 4 3 3]@4]
  [5@3 5@2 ~ 5 5 ~@2 7@2 5 [4 4 4]@2 5] [6@3 6@2 ~ 6 6 ~@2 8@2 6 [3 3 3]@2 6]
  [0@3 0@2 ~ 0 0 ~@2 2@2 0 [4 4 4]@2 6] [4@3 4@2 ~ 4 4 ~@2 6@2 4 [8 8 8]@2 1]  ~>`, 1);
const sub = words.sound("sine").shape(0.25).adsr(0.004, 0.1, 0.9, 0.02).gate(0.92).gain(0.58).duck(0.6, 0.08).during("4-12 13-21");
const bite = "[600@3 1500@2 900 2400@2 700@2 1800@2 3200@2 1100 2600]";
const reese = stack(
  words.transpose(12).sound("sawtooth").unison(3).detune(0.34).spread(0.4).ftype("ladder").drive(1.8).lpf(bite)
    .lpenv(1.4).lpdecay(0.1),
  words.transpose(12).sound("sine").fm("[3 6 2 8]*4").fmh(2).fmdecay(0.12).fmsustain(0.3).distort(1.2).lpf(4500).velocity(0.5),
).adsr(0.003, 0.1, 0.85, 0.02).gate(0.88).hpf(115).gain(0.85).duck(0.4, 0.08).during("4-12 13-21");

// Drums
const step = "<[x ~ ~ ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~]!3 [x ~ x ~ ~ ~ ~ ~ ~ ~ x ~ ~ x ~ ~]>";
const slow = "<[x ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~] [x ~ ~ x ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ x ~]>";
const layers = (rhythm) => stack(
  sound("kick").struct(rhythm).gain(0.4).shape(0.25).transient(0.45), sound("bd:6").struct(rhythm).lpf(130).gain(0.2),
);
const kick = stack(layers(step).during("4-11.75 17-20.75"), layers(slow).during("13-16.75"));
const crack = (p) => space(p).room(0.14);
const snare = stack(
  crack(stack(sound("~ sd:4 ~ sd:4").hpf(140).gain(0.52), sound("~ sd:0 ~ sd:0").hpf(160).gain(0.42),
    sound("~ cp:1 ~ cp:1").hpf(700).gain(0.34))).during("4-11.75 17-20.75"),
  crack(stack(sound("~ ~ sd:4 ~").hpf(130).gain(0.7), sound("~ ~ sd:0 ~").hpf(130).gain(0.6),
    sound("~ ~ cp ~").hpf(500).gain(0.6))).during(half),
);
const ghosts = loose(sound(`<[~ ~ ~ ~ ~ ~ ~ sd:1 ~ sd:1 ~ ~ ~ ~ ~ sd:1] [~ ~ ~ sd:1 ~ ~ ~ sd:1 ~ sd:1 ~ ~ ~ ~ sd:1 sd:1]>`), 6, 1)
  .hpf(300).gain(0.28).pan(0.46).during("4-11.75 17-20.75");
const hats = loose(sound("hh:3*16").velocity("[1 .3 .7 .45]*4").swing(0.12, 8), 3, 2).hpf(3200).gain(3.9).pan(0.57).during(fast);
const slowHats = loose(sound("<[hh:3*4 hh:3*6] [hh:3*6 hh:3*8]>"), 4, 3).hpf(3400).gain(3.4).pan(0.57).during(half);
const ride = sound("rd*8").velocity("[.6 1]*4").hpf(4000).gain(1).pan(0.42).during("8-12 17-21");
// The same beat before the drop, as heard from outside the club
const outside = stack(sound("kick ~ [~ ~ kick ~] ~").lpf(260).gain(0.3), sound("~ sd:0 ~ sd:0").lpf(900).hpf(200).gain(0.16),
  loose(sound("hh:3*8"), 6, 4).hpf(3000).lpf("<3200 3600 4500 7000>").gain(1.1)).velocity(0.7).during("1-3.5");

// Chords: thin and far in the build, short jabs in the drop, long and wide at half speed
const pad = wide(chords.struct("x*2").sound("supersaw").unison(5).detune(0.15).spread(0.9).adsr(0.12, 0.2, 0.9, 0.3)
  .hpf(200).lpf("<500 700 1000 1700>").gain(0.17)).room(0.35).during("0-3.75");
const jabs = space(chords.struct("<[~@6 x@2 ~@5 x ~@2] ~>").sound("supersaw").unison(7).detune(0.2).spread(1).distort(0.4)
  .adsr(0.003, 0.14, 0.3, 0.06).hpf(280).lpf(5000).gain(0.5).duck(0.3, 0.1)).room(0.22).during("4-12");
const wall = space(stack(
  chords.struct("[~ x@7 ~@2 x@6]").adsr(0.28, 0.05, 1, 0.012).lpf(900).lpenv(3).lpattack(0.32).lpdecay(0.1).lpsustain(1).during(half),
  chords.struct("x@3 x@3 x@2 x@3 x@3 x@2").adsr(0.004, 0.16, 0.7, 0.03).lpf(6500).during("17-21"),
).sound("supersaw").unison(7).detune(0.22).spread(1).distort(0.6).hpf(260).gate(0.88).gain(0.22).duck(0.45, 0.1)).room(0.14);

// Lift, hits and the run-down
const rattle = space(sound("<~ ~ [~ ~ ~ sd:1*4] [sd:1*4 sd:1*6 sd:1*8 ~]>").accent(rand.seed(7).range(0.6, 1)).hpf(400).gain(0.18))
  .room(0.16).during("2-4");
const crash = space(sound("cr:1").hpf(600).gain(0.85)).room(0.22).during("4-5 13-14 17-18 21-22");
const last = stack(
  sound("kick").gain(0.42), space(sound("sd:4").hpf(160).gain(0.36)).room(0.3),
  at("0", 1).sound("sine").shape(0.25).adsr(0.004, 1.2, 0, 0.2).gain(0.5),
  wide(chords.sound("supersaw").unison(7).detune(0.2).spread(1).distort(0.4).adsr(0.004, 1.1, 0, 0.3).hpf(240).lpf(4500).gain(0.32)).room(0.35),
  space(at("[[14 14 14 14 14 14]@4 [14 14 14]@3 [14 14]@3 14@2 14@4]", 4).sound("harp").accent("[1@4 .8@3 .65@3 .5@2 .4@4]").hpf(300).gain(0.6)).room(0.4),
).during("21-22");

export default song({
  title: "EDM sketch: drum and bass, second version", bpm: 174, bars: 22, seed: 121, loop: false, tail: 1.2,
  master: { gain: 0.89, ceiling: -3.4, compressor: { threshold: -12, ratio: 2.5, attack: 0.012, release: 0.09 } },
}, { kick, harp, harpDrop, lead, sub, reese, snare, ghosts, hats, slowHats, ride, outside, pad, jabs, wall, rattle, crash, last });
