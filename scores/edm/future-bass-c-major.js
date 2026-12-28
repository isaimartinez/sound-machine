// Future bass, version C in D major: the force of version B with the character of version A.
// 150 bpm. Every note comes from one scale (no borrowed chords), written as scale steps, so the
// same song can be heard in another scale: future-bass-c-minor.js differs only in `mode`.
// Bars 0-4: a thumb piano and its room, then the chords start to stutter. 4-8: first drop,
// half-time: chords breathe in and the snare cuts them, the bass answers the tune. 8-9: the
// thumb piano alone, sagging, then nothing. 9-17: second drop, five kicks a bar. 17: the last
// chord falls like a tape stopping. 30 seconds with the tail.
// @sections intro 0-2, build 2-4, drop 4-8, break 8-9, drop 9-17, outro 17-18
// @changes 3.75, 8.75
// @stems drums kick snare clap hats open wood inhale air crash lastKick, bass growl sub floor, melody thumb edge lead pull wall haze stutter last
import { degree, rand, song, sound, stack } from "walzerjs";

const mode = "major";
const at = (steps, octave) => degree(steps).scale(`D${octave}:${mode}`); // 0 is the D of that octave

const one = "4-8";
const two = "9-17";
const arena = (p) => p.bus(2).roomsize(2.2).roomlp(6500).roompredelay(0.02);
const box = (p) => p.bus(3).roomsize(1.1).roomlp(3800).roompredelay(0.008); // a small wooden room
const late = (p, ms, k) => p.nudge(rand.seed(k).range(ms / 1000, ms / 1000 + 0.005))
  .accent(rand.seed(k + 0.5).range(0.8, 1));

// Four chords, on steps 3 4 5 0 of the scale; the last round hangs on 4 before going home
const [iv, v, vi, i] = ["[3,7,11,12]", "[4,8,10,13]", "[5,9,13,14]", "[4,7,9,15]"];
const chords = at(`<${iv} ${v} ${vi} ${i}  ${iv} ${v} ${vi} ${i}  ~
  ${iv} ${v} ${vi} ${i} ${iv} ${v} ${vi} ${v}  [7,11,15,16]>`, 3);
const roots = at("<3 4 5 7  3 4 5 7  ~  3 4 5 7 3 4 5 4  7>", 1);

// One tune for the whole song: sung with holes, shouted in the first drop, chopped in the second
const tune = at(`<[7@3 5@3 4@2 5@8] [8@3 6@3 4@2 6@8] [7@3 5@3 4@2 9@8] [9@3 7@3 4@2 8@4 ~@4]
  [7@3 5@3 4@2 5@3 ~@5] [8@3 6@3 4@2 6@3 ~@5] [7@3 5@3 4@2 9@3 ~@5] [9@3 7@3 4@2 8@2 ~@4 8 9]
  [7@3 5@3 4@2 5@4 ~@4]
  [7 7 ~ 5 5 ~ 4 ~ 5@2 ~ 7 ~ ~ 5 4] [8 8 ~ 6 6 ~ 4 ~ 6@2 ~ 8 ~ ~ 6 8]
  [9 9 ~ 7 7 ~ 6 ~ 7@2 ~ 5 ~ ~ 7 9] [9 9 ~ 7 7 ~ 4 ~ 8@2 ~ 9 ~ ~ 7 4]
  [11 11 ~ 9 9 ~ 7 ~ 9@2 ~ 7 ~ ~ 9 11] [10 10 ~ 8 8 ~ 6 ~ 8@2 ~ 10 ~ ~ 8 6]
  [11 11 ~ 9 9 ~ 7 ~ 9@2 ~ 11 ~ ~ 9 7] [8 8 ~ 10 10 ~ 8 ~ 11@4 10@2 8@2]  7>`, 4);

// The thumb piano: alone it carries the tune and its held notes sag; in the drops it is the edge
// of every lead note
const thumbTone = (p) => stack(
  p.sound("kalimba_tanzania").hpf(180).gain(0.75),
  p.sound("sine").fm(0.7).fmh(2).adsr(0.004, 0.6, 0.55, 0.25).gain(0.26),
);
const thumb = late(box(thumbTone(tune).penv("<[0@8 -.5@8]!8 [0@8 -3@8]>").panchor(0).pattack(0.6).pdecay(0.01).psustain(1))
  .room(0.3).delay(0.2).delaysync(3 / 16).delayfeedback(0.45), 5, 1).during("0-4 8-9");
const edge = tune.transpose(12).sound("kalimba_tanzania").hpf(900).gain(1).pan(0.42).during("4-8 9-17");
const lead = arena(stack(
  tune.transpose(12).sound("supersaw").unison(5).detune(0.16).spread(0.6),
  tune.sound("square").velocity(0.6),
).penv(-3).pattack(0.03).pdecay(0.01).psustain(1).adsr(0.002, 0.14, 0.75, 0.05).gate(0.92).distort(0.5)
  .hpf(420).lpf(10000).gain(0.5).duck(0.2, 0.08).delay(0.12).delaysync(3 / 16).delayfeedback(0.3)).room(0.18)
  .during("4-8 9-17");
// The same piano backwards, sucked into each drop
const pull = arena(at("[~@8 12@8]", 4).sound("kalimba_tanzania").speed(-1).hpf(300).gain(1.3).pan(0.38)).room(0.45)
  .during("3-4 8-9");

// Chords: swells that stop dead on the snare, then sixteenths with hard edges
const driven = (p) => stack(
  p.sound("supersaw").unison(7).detune(0.24).spread(1),
  p.transpose(-12).sound("sawtooth").velocity(0.5),
).distort(0.9).hpf(210);
const breath = arena(driven(chords.struct("<[~ x@7 ~@8] [~ x@7 ~@6 x x]>")).adsr(0.3, 0.05, 1, 0.012).gate(0.98)
  .vib(0.8, 0.08).lpf(900).lpenv(3).lpattack(0.34).lpdecay(0.1).lpsustain(1)).room(0.1).during(one);
const cuts = arena(driven(chords.struct("<[x ~ x ~ ~ x x ~ x ~ ~ x ~ ~ x ~] [x ~ x ~ ~ x x ~ x ~ ~ x ~ x x x]>"))
  .adsr(0.002, 0.08, 0.8, 0.012).gate(0.85).lpf(9000)).room(0.14).during(two);
const wall = stack(breath.gain(0.28), cuts.gain(0.31)).duck(0.5, 0.1);
const haze = arena(chords.sound("supersaw").unison(3).detune(0.1).spread(0.8).adsr(0.4, 0.2, 0.9, 0.4)
  .vib(0.6, 0.08).hpf(220).lpf("<700 900 1300 1800>").gain(0.16)).room(0.4).during("0-4");
const stutter = arena(driven(chords.struct("<~ ~ x*8 [x*8 x*16]>")).adsr(0.002, 0.08, 0.8, 0.012).gate(0.5)
  .lpf("<600 600 900 [1800 3600]>")).room(0.14).gain(0.13).during("2-3.75");

// The bass that answers in the gaps of the tune
const talk = (p) => stack(
  p.sound("sine").fm("[2 7 4 9]*4").fmh("<1 2>").fmdecay(0.18).fmsustain(0.35).distort(1.6),
  p.transpose(12).sound("sawtooth").vowel("[a o e i]*4").distort(1.2).velocity(0.8),
).penv("[12 -5 0 7]*4").pdecay(0.06).psustain(0).adsr(0.003, 0.1, 0.8, 0.02).gate(0.86).hpf(90).lpf(5200);
const growl = stack(
  talk(roots.transpose(12).struct("<[~@10 x@2 x x x@2] [~@10 x x ~ x@3]>")).during(one),
  talk(roots.transpose(12).struct("<[~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ x x ~ x] [~ ~ ~ ~ ~ ~ ~ x ~ x ~ ~ x ~ x x]>")).during(two),
).gain(0.42).duck(0.3, 0.07);
const sub = stack(
  roots.struct("<[x@6 x@4 x@2 x x x@2] [x@3 x@7 x x ~ x@3]>").during(one),
  roots.struct("[x@3 ~ x@3 ~ x@3 x@3 x@2]").during(two),
).sound("sine").shape(0.3).adsr(0.004, 0.1, 0.9, 0.02).gate(0.9).gain(0.6).duck(0.6, 0.08);
const floor = roots.sound("sine").adsr(0.3, 0.2, 0.9, 0.4).gain(0.22).during("1-3.5");

// Drums: the kick is on time, the snare and the wood sit just behind it
const beatOne = "<[x ~ ~ ~ ~ ~ x ~ ~ ~ ~ x ~ ~ ~ ~] [x ~ ~ x ~ ~ ~ ~ ~ ~ x ~ ~ x ~ ~]>";
const five = "[x ~ ~ ~ x ~ ~ ~ x ~ ~ x ~ ~ x ~]";
const thump = (p) => p.gain("<.36!8 .3>").shape(0.25).transient(0.4);
const kick = stack(
  thump(sound("kick").struct(beatOne)).during("4-7.75"), sound("bd:6").struct(beatOne).lpf(120).gain(0.18).during("4-7.75"),
  thump(sound("kick").struct(five)).during("9-16.75"), sound("bd:6").struct(five).lpf(120).gain(0.14).during("9-16.75"),
);
const snare = late(arena(stack(
  sound("~ ~ sd:4 ~").hpf(150).gain(0.62), sound("~ ~ sd:0 ~").hpf(140).gain(0.5), sound("~ ~ cp ~").hpf(500).gain(0.62),
).distort(0.4)).room(0.24), 8, 2).during(one);
const clap = arena(stack(
  sound("~ cp:1 ~ cp:1").hpf(400).gain(0.85), sound("~ sd:4 ~ [sd:4 ~ ~ sd:1]").hpf(180).gain(0.6),
)).room(0.16).during(two);
const hats = late(sound("<[hh:3*4 hh:3*2 hh:3*4 hh:3*8] [hh:3*2 hh:3*6 hh:3*2 hh:3*12]>").hpf(3500).gain(3.2).pan(0.57), 4, 4)
  .during(one);
const open = sound("[~ ~ oh:2 ~]*4").cut(1).hpf(3000).gain(2.1).pan(0.45).during(two);
const wood = late(box(sound("[rimclick ~ ~ rimclick ~ ~ rimclick ~ ~ ~ rimclick ~ rimclick rimclick ~ ~]").hpf(700).gain(0.5).pan(0.3))
  .room(0.25), 9, 3).during("2-3.5 4-8 11-17");
const inhale = sound("[~@6 sd:4@2 ~@8]").speed(-1).hpf(900).gain(0.45).pan(0.6).during(one);
const air = sound("pink*8").gate(1.3).adsr(0.05, 0.1, 1, 0.08).hpf(900).lpf(5000).gain(0.05).during("0-3.75 8-8.75");

// Hits and the tape stop
const crash = arena(sound("cr:1").hpf(500).gain(0.9)).room(0.2).during("4-5 9-10 13-14 17-18");
const last = arena(stack(
  chords.sound("supersaw").unison(7).detune(0.24).spread(1).distort(0.8).hpf(180).lpf(7000).gain(0.32),
  tune.sound("kalimba_tanzania").gain(0.9), roots.sound("sine").shape(0.3).gain(0.5),
).penv(-26).panchor(0).pattack(1.9).pcurve(1).pdecay(0.01).psustain(1).adsr(0.002, 1.5, 0, 0.1).gate(1.2)).room(0.25).during("17-18");
const lastKick = sound("kick").gain(0.44).shape(0.3).during("17-18");

export default song({
  title: `EDM sketch: future bass C, D ${mode}`, bpm: 150, bars: 18, seed: 101, loop: false, tail: 1.6,
  master: { gain: 0.86, ceiling: -3.2, compressor: { threshold: -12, ratio: 2.5, attack: 0.012, release: 0.09 } },
}, { kick, thumb, edge, lead, pull, wall, haze, stutter, growl, sub, floor, snare, clap, hats, open, wood,
  inhale, air, crash, last, lastKick });
