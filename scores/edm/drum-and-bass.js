// Drum and bass sketch. 174 bpm, E minor.
// Bars 0-4: a broken arp over a dark pad, low toms from bar 2. 4-7.5: the snares double, then
// half a bar of drums alone. 8-16: drop, a two-step beat with a moving bass and a short call.
// 16-20: the chords change every bar and the call climbs. 20: last hit. 30 seconds with the tail.
// @sections intro 0-4, build 4-8, drop 8-20, outro 20-21
// @changes 7.5, 16
// @stems drums kick snare ghosts hats ride open fill heart roll noise breakIn crash, bass sub reese, melody arp pad lead stabs wall siren last
import { curve, note, rand, song, sound, stack } from "walzerjs";

const build = "0-7.5";
const drop = "8-20";
const space = (p) => p.bus(2).roomsize(2.2).roomlp(6500).roompredelay(0.018);
const climb = (points) => curve(points).map((v) => 100 * 2 ** v); // octaves above 100 Hz, one per bar

// Two bars per chord (Em C Am B), then one bar each (C D Em B)
const [em, c, am, b, d] = ["[e4,g4,b4]", "[e4,g4,c5]", "[e4,a4,c5]", "[d#4,f#4,b4]", "[d4,f#4,a4]"];
const round = `${em}!2 ${c}!2 ${am}!2 ${b}!2`;
const chords = note(`<${round} ${round} ${c} ${d} ${em} ${b} [e4,g4,b4,e5]>`);

// Drums: kick on one and after three, snare on two and four, quiet hits in between
const kick = stack(
  sound("<[kick ~ ~ ~ ~ ~ ~ ~ ~ ~ kick ~ ~ ~ ~ ~]!3 [kick ~ kick ~ ~ ~ ~ ~ ~ ~ kick ~ ~ ~ ~ ~]>")
    .gain(0.46).shape(0.2).transient(0.35),
  sound("<[bd:6 ~ ~ ~ ~ ~ ~ ~ ~ ~ bd:6 ~ ~ ~ ~ ~]!3 [bd:6 ~ bd:6 ~ ~ ~ ~ ~ ~ ~ bd:6 ~ ~ ~ ~ ~]>").lpf(130).gain(0.24),
).during("8-19.75");
const snare = space(stack(
  sound("~ sd:4 ~ sd:4").hpf(140).gain(0.5), sound("~ sd:0 ~ sd:0").hpf(160).gain(0.42),
  sound("~ cp:1 ~ cp:1").hpf(700).gain(0.3),
)).room(0.14).during(drop);
const ghosts = sound(`<[~ ~ ~ ~ ~ ~ ~ sd:1 ~ sd:1 ~ ~ ~ ~ ~ ~] [~ ~ ~ ~ ~ ~ ~ sd:1 ~ sd:1 ~ ~ ~ ~ sd:1 sd:1]>`)
  .accent(rand.seed(3).range(0.6, 1)).hpf(300).gain(0.28).pan(0.46).during(drop);
const hats = sound("hh:3*16").velocity("[1 .35 .7 .45]*4").accent(rand.seed(5).range(0.8, 1))
  .swing(0.08, 8).hpf(3200).gain(3.1).pan(0.57).during(drop);
const ride = sound("rd*8").velocity("[.6 1]*4").hpf(4000).gain(0.9).pan(0.42).during("16-20");
const open = sound("[~ oh:2]*4").cut(1).hpf(3000).gain(1.1).pan(0.44).during("12-16");
const fill = space(sound("<[~ ~ ~ [sd:1 sd:1 sd:0 sd:4]]>").hpf(200).gain(0.36)).room(0.16)
  .during("11.75-12 15.75-16 19.75-20");

// Bass: a sine holds the bottom, two detuned saws move above it
const riff = `<[e1@3 e1@3 ~@2 e1@2 g1@2 ~ e1@3] [e1@3 e1@3 ~@2 d2@2 b1@2 ~ g1@3]
  [c2@3 c2@3 ~@2 c2@2 e2@2 ~ c2@3] [c2@3 c2@3 ~@2 g1@2 b1@2 ~ c2@3]
  [a1@3 a1@3 ~@2 a1@2 c2@2 ~ a1@3] [a1@3 a1@3 ~@2 e2@2 c2@2 ~ a1@3]
  [b1@3 b1@3 ~@2 b1@2 d#2@2 ~ b1@3] [b1@3 b1@3 ~@2 f#1@2 a1@2 ~ b1@3]`;
const bassline = note(`${riff} ${riff.slice(1)}
  [c2@3 c2@3 ~@2 c2@2 e2@2 ~ c2@3] [d2@3 d2@3 ~@2 d2@2 f#2@2 ~ d2@3]
  [e1@3 e1@3 ~@2 e1@2 g1@2 ~ b1@3] [b1@3 b1@3 ~@2 b1@2 a1@2 ~ f#1@3] ~>`);
const sub = bassline.sound("sine").adsr(0.005, 0.1, 0.9, 0.04).gate(0.92).gain(0.6).duck(0.6, 0.1).during(drop);
const reese = bassline.add(12).sound("sawtooth").unison(3).detune(0.32).spread(0.35).ftype("ladder").drive(1.4)
  .adsr(0.004, 0.12, 0.85, 0.05).gate(0.92).hpf(120)
  .lpf("<[500@3 900@3 700@2 1400@2 2000@2 700 1100@3] [500@3 1200@3 700@2 1800@2 900@2 700 2400@3]>")
  .lpenv(1.2).lpdecay(0.14).gain(1).duck(0.5, 0.1).during(drop);

// Arp in the build; the same notes return quietly behind the second half of the drop
const arp = chords.arp("0 2 1 ~ 2 0 ~ 1 2 ~ 1 0 ~ 2 1 2").add("[0 0 12 0]*4").sound("sawtooth")
  .adsr(0.002, 0.12, 0.1, 0.1).hpf(400).lpf(climb([3, 3.2, 3.5, 3.8, 4.3, 4.8, 5.4, 6, 4.6, 4.6]))
  .lpenv(1.4).lpdecay(0.08).pan(rand.seed(8).range(0.3, 0.7)).gain(0.46)
  .bus(1).roomsize(1.8).room(0.2).delay(0.3).delaysync(3 / 16).delayfeedback(0.42).during("0-7.5 16-20");
const pad = space(chords.add(-12).struct("x*2").sound("supersaw").unison(7).detune(0.18).spread(0.9)
  .adsr(0.04, 0.2, 0.9, 0.2).hpf(170).lpf(climb([2.2, 2.4, 2.7, 3, 3.5, 4.1, 4.8, 5.6])).gain(0.2))
  .room(0.3).during(build);

// The call: two bars of question, higher in the last four bars
const call = note(`<~!8
  [e5@2 ~ e5@2 ~ g5@2 b5@4 ~@4] [~@4 d5@2 ~ e5@2 ~ g5@2 b4@4] [e5@2 ~ e5@2 ~ g5@2 c6@4 ~@4] [~@4 g5@2 ~ e5@2 ~ d5@2 e5@4]
  [e5@2 ~ e5@2 ~ a5@2 c6@4 ~@4] [~@4 c6@2 ~ b5@2 ~ a5@2 e5@4] [f#5@2 ~ f#5@2 ~ b5@2 d#6@4 ~@4] [~@4 b5@2 ~ a5@2 ~ f#5@2 d#5@4]
  [e6@3 c6@3 g5@2 c6@4 b5@2 g5@2] [d6@3 a5@3 f#5@2 a5@4 b5@2 d6@2] [e6@3 b5@3 g5@2 b5@4 d6@2 e6@2] [d#6@6 b5@4 a5@2 f#5@4] ~>`);
const lead = space(stack(
  call.sound("supersaw").unison(5).detune(0.14).spread(0.6),
  call.add(-12).sound("square").velocity(0.5),
).adsr(0.003, 0.16, 0.6, 0.1).gate(0.88).hpf(360).lpf(7500).lpenv(0.8).lpdecay(0.1).gain("<0.64!16 0.74>").duck(0.2, 0.1)
  .delay(0.22).delaysync(3 / 16).delayfeedback(0.38)).room(0.22).during(drop);
const stabs = space(chords.struct("<[~@6 x@2 ~@8] [x@2 ~@4 x@2 ~@8]>").sound("supersaw").unison(7).detune(0.2)
  .spread(1).adsr(0.003, 0.16, 0.3, 0.12).hpf(280).lpf(4200).gain(0.5).duck(0.3, 0.12)).room(0.28).during("8-16");
const wall = space(chords.struct("x@3 x@3 x@2 x@4 x@4").sound("supersaw").unison(7).detune(0.22).spread(1)
  .adsr(0.006, 0.2, 0.7, 0.1).gate(0.88).hpf(260).lpf(5500).gain(0.34).duck(0.45, 0.14)).room(0.2).during("16-20");

// Lift and closing hit
const heart = sound("lt ~ ~ lt ~ ~ lt ~").lpf(500).gain(0.2).during("2-6");
const roll = space(sound("<sd:1*4 sd:1*8 sd:1*16 sd:1*16>").velocity("<.45 .55 .7 .95>")
  .hpf(climb([1, 1, 1, 1, 1, 1.4, 1.9, 2.6])).gain(0.27)).room(0.14).during("4-7.5");
const noise = sound("white*16").gate(1.2).hpf(climb([2, 2, 2, 2.4, 3, 4, 5, 6]))
  .velocity(curve([0, 0, 0.1, 0.2, 0.35, 0.55, 0.8, 1])).gain(0.2).during("2-7.5");
const siren = space(note("b4").sound("sawtooth").unison(3).detune(0.14).penv(-12).pattack(2).pdecay(0.1).psustain(1)
  .adsr(0.9, 0.1, 1, 0.05).gate(1.45).hpf(500).lpf(4500).gain(0.13)).room(0.25).during("6-7");
const breakIn = space(sound("~ ~ [sd:0 ~ sd:1 sd:1] [sd:0 sd:1 sd:0 sd:4]").hpf(180).gain(0.3)).room(0.2).during("7.5-8");
const crash = space(sound("cr:1").hpf(600).gain(0.8)).room(0.22).during("8-9 12-13 16-17 20-21");
const last = space(stack(
  sound("kick").gain(0.42), sound("sd:4").hpf(160).gain(0.36),
  note("e1").sound("sine").adsr(0.004, 1.4, 0, 0.3).gate(1).gain(0.6),
  note("e2").sound("sawtooth").unison(3).detune(0.3).ftype("ladder").drive(1.2).adsr(0.004, 1.4, 0, 0.3).gate(1)
    .hpf(110).lpf(900).gain(0.6),
  chords.sound("supersaw").unison(7).detune(0.2).spread(1).adsr(0.004, 1.6, 0, 0.3).gate(1.2)
    .hpf(240).lpf(4500).gain(0.42),
)).room(0.35).during("20-21");

export default song({
  title: "EDM sketch: drum and bass", bpm: 174, bars: 21, seed: 71, loop: false, tail: 1.2,
  master: { gain: 1.2, ceiling: -3, compressor: { threshold: -12, ratio: 2.5, attack: 0.015, release: 0.1 } },
}, { kick, snare, ghosts, hats, ride, open, fill, sub, reese, arp, pad, lead, stabs, wall, heart, roll, noise,
  siren, breakIn, crash, last });
