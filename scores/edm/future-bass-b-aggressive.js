// Future bass, version B: huge and rude. 155 bpm, B minor that ends in D major.
// The idea: chords cut to pieces, a bass that talks back to the tune, and a second drop that
// changes the rhythm under the same song.
// Bars 0-4: the chords stutter faster and dirtier. 4-8: first drop, half-time: the tune calls,
// the bass answers. 8-9: the tune alone and dry, then a beat of nothing. 9-17: second drop, five
// kicks a bar. 17: the last chord falls like a tape stopping. 30 seconds with the tail.
// @sections build 0-4, drop 4-8, break 8-9, drop 9-17, outro 17-18
// @changes 3.75, 8.75
// @stems drums kick snare clap hats open tin crash lastKick, bass growl sub whoop, melody wall stutter lead alone last
import { note, rand, song, sound, stack } from "walzerjs";

const one = "4-8";
const two = "9-17";
const arena = (p) => p.bus(2).roomsize(2.2).roomlp(7000).roompredelay(0.02);

// Open voicings: root, fifth, ninth, tenth. Bb and C push the last turn up into D
const [g, a, bm, fs, bb, c] = ["[g3,d4,a4,b4]", "[a3,e4,b4,c#5]", "[b3,f#4,c#5,d5]", "[a3,d4,f#4,e5]",
  "[a#3,f4,c5,d5]", "[c4,g4,d5,e5]"];
const chords = note(`<${g} ${a} ${bm} [${bb} ${c}]  ${g} ${a} ${bm} ${fs}  ~
  ${g} ${a} ${bm} ${fs} ${g} ${a} ${bb} ${c}  [d4,a4,e5,f#5]>`);
const roots = "<g1 a1 b1 [a#1 c2]  g1 a1 b1 f#1  ~  g1 a1 b1 f#1 g1 a1 a#1 c2  d2>";

// The tune shouts in the first half of the bar and leaves the second half to the bass
const tune = note(`<~!4 [d6@3 b5@3 a5@2 b5@2 ~@6] [e6@3 c#6@3 b5@2 a5@2 ~@6] [d6@3 b5@3 a5@2 f#6@2 ~@6] [a5@3 f#5@3 a5@2 d6@2 ~@4 e6 f#6]
  ~  [d6 d6 ~ b5 b5 ~ a5 ~ b5@2 ~ d6 ~ ~ b5 a5] [e6 e6 ~ c#6 c#6 ~ b5 ~ a5@2 ~ c#6 ~ ~ e6 c#6]
  [f#6 f#6 ~ d6 d6 ~ c#6 ~ d6@2 ~ b5 ~ ~ d6 f#6] [e6 e6 ~ d6 d6 ~ a5 ~ f#5@2 ~ a5 ~ ~ d6 a5]
  [d6 d6 ~ b5 b5 ~ a5 ~ b5@2 ~ d6 ~ ~ b5 d6] [e6 e6 ~ c#6 c#6 ~ b5 ~ e6@2 ~ c#6 ~ ~ e6 e6]
  [f6 f6 ~ d6 d6 ~ c6 ~ d6@2 ~ f6 ~ ~ d6 f6] [g6 g6 ~ e6 e6 ~ d6 ~ g6@4 e6@2 c6@2] f#6>`);

// Drums
const beatOne = "<[x ~ ~ ~ ~ ~ x ~ ~ ~ ~ x ~ ~ ~ ~] [x ~ ~ x ~ ~ ~ ~ ~ ~ x ~ ~ x ~ ~]>";
const five = "[x ~ ~ ~ x ~ ~ ~ x ~ ~ x ~ ~ x ~]";
const thump = (p) => p.gain("<.36!8 .3>").shape(0.25).transient(0.4);
const kick = stack(
  thump(sound("kick").struct(beatOne)).during("4-7.75"), sound("bd:6").struct(beatOne).lpf(120).gain(0.18).during("4-7.75"),
  thump(sound("kick").struct(five)).during("9-16.75"), sound("bd:6").struct(five).lpf(120).gain(0.14).during("9-16.75"),
  sound("<kick*2 kick*2 kick*4 kick*8>").hpf(50).lpf("<400 700 1400 3000>").gain(0.2).during("0-3.75"),
);
const snare = arena(stack(
  sound("~ ~ sd:4 ~").hpf(150).gain(0.62), sound("~ ~ sd:0 ~").hpf(140).gain(0.5), sound("~ ~ cp ~").hpf(500).gain(0.62),
).distort(0.4)).room(0.24).during(one);
const clap = arena(stack(
  sound("~ cp:1 ~ cp:1").hpf(400).gain(0.85), sound("~ sd:4 ~ [sd:4 ~ ~ sd:1]").hpf(180).gain(0.6),
)).room(0.16).during(two);
const hats = sound("<[hh:3*4 hh:3*2 hh:3*4 hh:3*8] [hh:3*2 hh:3*6 hh:3*2 hh:3*12]>").accent(rand.seed(4).range(0.6, 1))
  .hpf(3500).gain(3).pan(0.57).during(one);
const open = sound("[~ ~ oh:2 ~]*4").cut(1).hpf(3000).gain(2.1).pan(0.45).during(two);
const tin = sound("[rim:0 ~ ~ rim:0 ~ ~ rim:0 ~ ~ ~ rim:0 ~ rim:0 rim:0 ~ ~]").accent(rand.seed(6).range(0.5, 1))
  .hpf(900).gain(0.8).pan(0.32).during("11-17");

// Chords cut in sixteenths: hard edges, driven, the full width
const cuts = "<[x x ~ x x ~ x x ~ ~ ~ ~ ~ ~ ~ ~] [x ~ x x ~ x x x ~ ~ ~ ~ ~ ~ x x]>";
const cutsTwo = "<[x ~ x ~ ~ x x ~ x ~ ~ x ~ ~ x ~] [x ~ x ~ ~ x x ~ x ~ ~ x ~ x x x]>";
const blade = (p, width) => arena(stack(
  p.sound("supersaw").unison(7).detune(0.26).spread(width),
  p.add(-12).sound("sawtooth").velocity(0.5),
).adsr(0.002, 0.08, 0.8, 0.012).distort(0.9).hpf(210)).room(0.14);
const wall = stack(
  blade(chords.struct(cuts), 1).gate(0.8).lpf(8000).during(one),
  blade(chords.struct(cutsTwo), 1).gate(0.85).lpf(9000).during(two),
).gain(0.34).duck(0.5, 0.1);
const stutter = blade(chords.struct("<x*4 x*8 x*12 [x*8 x*16]>"), 0.7).gate(0.55)
  .lpf("<600 1000 1800 [2600 4500]>").gain(0.17).during("0-3.75");

// The bass that answers: a bent FM tone, a different vowel and bite on every note
const answer = "<[~@10 x@2 x x x@2] [~@10 x x ~ x@3]>";
const talk = (p) => stack(
  p.sound("sine").fm("[2 7 4 9]*4").fmh("<1 2>").fmdecay(0.18).fmsustain(0.35).distort(1.6),
  p.add(12).sound("sawtooth").vowel("[a o e i]*4").distort(1.2).velocity(0.8),
).penv("[12 -5 0 7]*4").pdecay(0.06).psustain(0).adsr(0.003, 0.1, 0.8, 0.02).gate(0.86).hpf(90).lpf(5200);
const growl = stack(
  talk(note(roots).add(12).struct(answer)).during(one),
  talk(note(roots).add(12).struct("<[~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ x x ~ x] [~ ~ ~ ~ ~ ~ ~ x ~ x ~ ~ x ~ x x]>")).during(two),
).gain(0.42).duck(0.3, 0.07);
const sub = stack(
  note(roots).struct("<[x@6 x@4 x@2 x x x@2] [x@3 x@7 x x ~ x@3]>").during(one),
  note(roots).struct("[x@3 ~ x@3 ~ x@3 x@3 x@2]").during(two),
).sound("sine").shape(0.3).adsr(0.004, 0.1, 0.9, 0.02).gate(0.9).gain(0.6).duck(0.6, 0.08);

const lead = arena(stack(
  tune.sound("supersaw").unison(5).detune(0.16).spread(0.6),
  tune.add(-12).sound("square").velocity(0.6),
).penv(-3).pattack(0.03).pdecay(0.01).psustain(1).adsr(0.002, 0.14, 0.75, 0.05).gate(0.92).distort(0.5)
  .hpf(420).lpf(10000).gain(0.5).duck(0.2, 0.08).delay(0.12).delaysync(3 / 16).delayfeedback(0.3)).room(0.18).during("4-8 9-17");

// The hole between the drops: the tune on a thumb piano, close and dry, sagging at the end
const alone = note("[d5@3 b4@3 a4@2 b4@4 ~@4]").sound("kalimba_tanzania").penv("[0@8 -4@8]").panchor(0).pattack(0.4)
  .pdecay(0.01).psustain(1).gain(2).during("8-9");

// Lift, hits and the tape stop
const whoop = arena(note("b2").sound("sine").fm(5).fmh(1.5).penv(-24).pattack(1.4).pdecay(0.01).psustain(1)
  .adsr(0.7, 0.1, 1, 0.02).gate(0.72).distort(1).hpf(200).lpf(4000).gain(0.13)).room(0.2).during("3-4");
const crash = arena(sound("cr:1").hpf(500).gain(0.9)).room(0.2).during("4-5 9-10 13-14 17-18");
const last = arena(stack(
  chords.sound("supersaw").unison(7).detune(0.24).spread(1).distort(0.8).hpf(180).lpf(7000).gain(0.34),
  note("d2").sound("sine").shape(0.3).gain(0.5),
).penv(-26).panchor(0).pattack(1.9).pcurve(1).pdecay(0.01).psustain(1).adsr(0.002, 1.5, 0, 0.1).gate(1.2)).room(0.25).during("17-18");
const lastKick = sound("kick").gain(0.44).shape(0.3).during("17-18");

export default song({
  title: "EDM sketch: future bass B, huge and rude", bpm: 155, bars: 18, seed: 91, loop: false, tail: 2.1,
  master: { gain: 0.9, ceiling: -3.2, compressor: { threshold: -12, ratio: 2.5, attack: 0.012, release: 0.09 } },
}, { kick, snare, clap, hats, open, tin, wall, stutter, growl, sub, lead, alone, whoop, crash, last, lastKick });
