// Big room, second version. 128 bpm, F minor, every note from one scale.
// The idea: a church bell plays the hook, and the kick drum, tuned, answers it with a tune of its
// own. The second drop turns the same song into triplets.
// Bars 0-4: the bell tolls the theme over a drone while hand claps close in. 4-8: first drop; the
// kick answers in bars 5 and 7, and bar 7 ends in a beat of nothing. 8-10: the bell almost alone,
// then toms that teach the triplet. 10-14: second drop, galloping. 14: one last toll.
// 30 seconds with the tail.
// @sections intro 0-4, drop 4-8, break 8-10, drop 10-14, outro 14-15
// @changes 7.75
// @stems drums kick hands clap hats ticks toms pressure crash, bass answer growl sub, melody toll choked lead wall drone last
import { degree, rand, song, sound, stack } from "walzerjs";

const at = (steps, octave) => degree(steps).scale(`F${octave}:minor`); // 0 is the F of that octave
const one = "4-7.75";
const two = "10-14";
const nave = (p) => p.bus(2).roomsize(4).roomlp(4500).roompredelay(0.03); // the church
const arena = (p) => p.bus(3).roomsize(2.2).roomlp(6500).roompredelay(0.02);

// Fm Db Ab Eb, then Fm Fm Db Eb, a breath on Bbm Cm, then Db Eb Fm Cm and home
const [fm, db, ab, eb, bbm, cm] = ["[4,7,9,11]", "[2,5,7,11]", "[2,6,9,11]", "[3,6,8,10]", "[3,7,9,12]", "[4,6,8,10]"];
const chords = at(`<${fm} ${db} ${ab} ${eb}  ${fm} ${fm} ${db} ${eb}  ${bbm} ${cm}  ${db} ${eb} ${fm} ${cm}  ${fm}>`, 3);
const roots = at("<0 5 2 6  0 0 5 6  3 4  5 6 0 4  0>", 1);

// The hook: tolled, then hammered with room for the answer, then in triplets
const hook = at(`<[7@6 9@4 7@6] [9@6 7@4 5@6] [9@6 11@4 9@6] [10@6 8@4 6@6]
  [7 ~ 7 ~ ~ 9 ~ 7 ~ ~ 4 ~ 6 ~ 7 ~] [7 ~ 7 ~ ~ 9 ~ 11 ~@8]
  [9 ~ 9 ~ ~ 11 ~ 9 ~ ~ 7 ~ 5 ~ 7 ~] [8 ~ 8 ~ ~ 10 ~ 13 ~@8]
  [9@6 7@10] [11@4 ~@12]
  [[9 9 11] [9 ~ 7] [9 ~ 7] [5 ~ 7]] [[8 8 10] [8 ~ 6] [8 ~ 10] [13 ~ 10]]
  [[9 9 11] [9 ~ 7] [11 ~ 9] [14 ~ 11]] [[8 8 11] [8 ~ 6] [10 ~ 8] [11 ~ ~]]  7>`, 4);

// The bell: rings free in the build, choked by hand in the drops
const bell = hook.sound("tubularBells");
const toll = nave(stack(bell.gain(0.28), bell.transpose(-12).velocity(0.8).gain(0.25))).room(0.35)
  .during("0-4 8-10");
const choked = arena(stack(bell, bell.transpose(-12).velocity(0.8)).gate(0.9).release(0.05).distort(0.7).hpf(260).gain("<.32!10 .26>")
  .duck(0.15, 0.08)).room(0.16).during("4-8 10-14");
const lead = arena(stack(
  hook.sound("supersaw").unison(5).detune(0.13).spread(0.6),
  hook.transpose(-12).sound("square").velocity(0.6),
).adsr(0.002, 0.15, 0.55, 0.06).gate(0.85).hpf(340).lpf(8500).lpenv(0.8).lpdecay(0.08).distort(0.4).gain(0.56)
  .duck(0.25, 0.1).delay(0.1).delaysync(3 / 16).delayfeedback(0.25)).room(0.2).during("4-8 10-14");

// The kick has a pitch. It keeps time on the root, then plays its own line under the silent hook
const beat = `<~!4 0*4 [0*2 [0 2 3 4]] 5*4 [6*2 [6 6 8 [10 9]]]  ~ ~  5*4 6*4 0*4 [4*3 [4 6 8]] ~>`;
const kickTone = at(beat, 1);
const kick = stack(
  kickTone.sound("kick").note("c3").gain(0.36).shape(0.25).transient(0.35),
  kickTone.sound("sine").penv(26).pattack(0.001).pdecay(0.06).psustain(0).adsr(0.002, 0.34, 0.3, 0.04).gate(0.85)
    .shape(0.35).lpf(900).gain(0.62),
).during("4-7.75 10-14");
// The answer again an octave up, so that small speakers can follow the tune
const answer = arena(at("<~!5 [~ [0 2 3 4]] ~ [~ [6 6 8 [10 9]]] ~!5 [~ ~ ~ [4 6 8]] ~>", 2).sound("sawtooth").unison(3).detune(0.2)
  .spread(0.5).ftype("ladder").drive(1.6).adsr(0.002, 0.2, 0.4, 0.04).gate(0.85).hpf(120).lpf(1200).lpenv(2).lpdecay(0.1)
  .gain(1.15)).room(0.14).during("5-7.75 13-14");

// Under the hook: off-beats in the first drop, a gallop in the second
const growlTone = (p) => p.sound("sawtooth").ftype("ladder").drive(1.5).adsr(0.003, 0.1, 0.6, 0.03).gate(0.8)
  .hpf(110).lpf(750).lpenv(2.2).lpdecay(0.08).duck(0.5, 0.1);
const growl = growlTone(stack(
  roots.transpose("<12!5 12 0>").struct("<[~ x x x]*4 [[~ x x x]*2 ~@2]>").during("4-7.5"),
  roots.transpose("<0!10 0 0 12 12>").struct("[~ x x]*4").during(two),
)).gain(1.05);
const sub = stack(
  roots.struct("<[~ x@3]*4 [[~ x@3]*2 ~@2]>").during("4-7.5"), roots.struct("[~ x x]*4").during(two),
).sound("sine").shape(0.25).adsr(0.004, 0.1, 0.9, 0.03).gate(0.85).gain(0.6).duck(0.7, 0.1);

// Chords: one wide hit on every bar, then the full gallop
const driven = (p) => arena(p.sound("supersaw").unison(7).detune(0.22).spread(1).distort(0.5).hpf(250));
const wall = stack(
  driven(chords.struct("<[x@3 ~@13] [x@3 ~ ~ ~@11]>")).adsr(0.003, 0.3, 0.3, 0.08).lpf(6000).room(0.3).during(one),
  driven(chords.struct("<[[x x ~] [x ~ x] [x ~ x] [x ~ x]] [[x x ~] [x ~ x] [x ~ ~] [x x x]]>"))
    .adsr(0.003, 0.14, 0.7, 0.03).gate(0.8).lpf(7500).room(0.16).during(two),
).gain("<.48!10 .29>").duck(0.5, 0.12);
const drone = nave(stack(
  chords.struct("x*2").sound("supersaw").unison(5).detune(0.14).spread(0.9).lpf("<500 700 1000 1500 400 400 400 400 600 1600>"),
  roots.transpose(12).sound("sawtooth").lpf(240).velocity(0.8),
).adsr(0.12, 0.2, 0.9, 0.3).hpf(80).gain(0.15)).room(0.25).during("0-3.75 8-9.75");

// Drums around the kick
const hands = nave(stack(
  sound("<~ [~ ~ ~ cp] [cp@3 cp@3 cp@4 cp@2 cp@4] [cp@3 cp@3 cp@4 cp@2 cp@2 cp@2]>").nudge(rand.seed(1).range(0, 0.012)),
  sound("<~ ~ [cp:1@3 cp:1@3 cp:1@4 cp:1@2 cp:1@4] [cp:1@3 cp:1@3 cp:1@4 cp:1@2 cp:1@2 cp:1@2]>").nudge(rand.seed(2).range(0.004, 0.02)),
).accent(rand.seed(3).range(0.7, 1)).hpf(500).gain(0.24)).room(0.2).during("1-3.75");
const clap = arena(stack(
  sound("~ cp ~ cp:1").hpf(320).gain(0.6), sound("~ sd:1 ~ sd:1").hpf(220).gain(0.34),
)).room(0.18).during("4-5.5 6-7.5 10-14");
const hats = stack(
  sound("[~ ~ oh:2 ~]*4").during("4-5.5 6-7.5"), sound("[~ oh:2 oh:2]*4").velocity("[1 .6]*4").during(two),
).cut(1).hpf(3000).gain(1.9).pan(0.55);
const ticks = sound("[hh:3 hh:3 hh:3]*4").velocity("[.5 .8 1]*4").accent(rand.seed(4).range(0.7, 1)).hpf(4000).gain(2.2).pan(0.4)
  .during("10-14");
const toms = arena(sound("<~!8 [~ ~ lt mt] [[lt lt lt] [mt mt mt] [ht ht ht] [ht sd:1 sd:1]]>").hpf(80).gain(0.22)).room(0.25)
  .during("8.5-10");

// Lift, crash and the last toll
const pressure = sound("white*16").gate(1.2).hpf("<400 500 900 2000 400 400 400 400 900 3000>").velocity("<0 .1 .3 .7 0 0 0 0 .2 .7>")
  .gain(0.2).during("1-3.75 8-9.75");
const crash = arena(sound("cr:1").hpf(500).gain(0.9)).room(0.25).during("4-5 10-11 14-15");
const last = arena(stack(
  sound("kick").gain(0.42), at("0", 1).sound("sine").adsr(0.004, 1.8, 0, 0.3).gain(0.55),
  at("[0,7]", 4).sound("tubularBells").adsr(0.001, 3, 0, 0.2).gate(1.7).gain(0.42),
  at("[-7,0]", 4).sound("tubularBells").adsr(0.001, 3, 0, 0.2).gate(1.7).gain(0.42),
  chords.sound("supersaw").unison(7).detune(0.2).spread(1).adsr(0.003, 1.2, 0, 0.3).hpf(220).lpf(3500).gain(0.36),
)).room(0.3).during("14-15");

export default song({
  title: "EDM sketch: big room, second version", bpm: 128, bars: 15, seed: 111, loop: false, tail: 2.2,
  master: { gain: 1.12, ceiling: -3, compressor: { threshold: -12, ratio: 2.5, attack: 0.015, release: 0.1 } },
}, { kick, toll, choked, lead, answer, growl, sub, wall, drone, hands, clap, hats, ticks, toms, pressure, crash, last });
