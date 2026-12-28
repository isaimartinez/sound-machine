// Festival, 128 bpm, F sharp minor, every note from one scale.
// The idea: a marimba figure, three quick notes that turn on themselves, gets caught by the machine.
// Bars 0-4: the marimba alone in a hall sings the tune; every bar opens with the figure. 4-6: the
// machine holds on to the figure and repeats it, faster and dirtier, then a beat of nothing. 6-10: drop,
// the synths play the tune with the marimba as their edge, and the bass answers with the same figure.
// 10-14: new rhythm, the figure is now the motor, and the marimba takes the last answer by itself.
// 14: one hit, and the marimba is left alone with its three notes. 30 seconds with the tail.
// @sections intro 0-4, build 4-6, drop 6-14, outro 14-15
// @changes 5.75, 10
// @stems drums kick clap open ticks ride pulse roll fill wind crash, bass sub drive answer under, melody solo caught edge reply lead pad wall haze last alone
import { degree, rand, song, sound, stack } from "walzerjs";

const at = (steps, octave) => degree(steps).scale(`F#${octave}:minor`); // 0 is the F sharp of that octave
const drop = "6-14";
const hall = (p) => p.bus(2).roomsize(3).roomlp(6000).roompredelay(0.03);
const arena = (p) => p.bus(3).roomsize(2.2).roomlp(7500).roompredelay(0.02);

// F#m A D C#m, then D E F#m C#m in the second drop
const [i, iii, vi, v, vii] = ["[4,7,9,11]", "[4,6,9,11]", "[5,7,9,12]", "[4,6,8,11]", "[3,6,8,10]"];
const chords = at(`<${i} ${iii} ${vi} ${v}  ${vi} ${v}  ${i} ${iii} ${vi} ${v}  ${vi} ${vii} ${i} ${v}  ${i}>`, 3);
const roots = at("<0 2 5 4  5 4  0 2 5 4  5 6 0 4  0>", 1);

// The tune. Each bar opens with the figure; the fourth leaves half a bar free
const sung = "[4 3 4@2 7@3 6@3 4@2 2@2 4@2] [4 3 4@2 7@3 8@3 9@4 ~@2] [9 8 9@2 7@3 5@3 7@2 5@2 4@2] [3 2 3@2 4@4 ~@8]";
const caught1 = "[4 3 4@2 4 3 4@2 4 3 4@2 4 3 4@2]", caught2 = "[[4 3]*4 [4 3 4 3 4 3 4 3]@4 ~@4]";
const motor = "[7 6 7 9@3 7 6 7 9@3 11@2 9@2] [8 7 8 10@3 8 7 8 10@3 11@2 10@2] [9 8 9 11@3 9 8 9 11@3 7@2 9@2] [11@3 8@3 6@2 ~@8]";
const tune = at(`<${sung}  ~ ~  ${sung}  ${motor}  ~>`, 3);

// The marimba, struck with two mallets: the note and, quieter, its octave
const wood = (p) => stack(p, p.transpose(12).velocity(0.35)).sound("marimba");
const solo = hall(wood(tune).hpf(120).gain(0.5)).room(0.3).during("0-4");
const caught = hall(wood(at(`<~!4 ${caught1} ${caught2} ~!9>`, 3)).hpf("<200!4 260 [500 700 900 900] 200>").distort("<0!4 0.6 [1 1.5 2 2] 0>")
  .gain("<.5!4 .32 .2 .4>")).room(0.2).during("4-6");
const edge = arena(wood(tune).gate(0.95).hpf(520).distort(0.8).gain(0.55)).room(0.12).during(drop);
const reply = hall(wood(at("<~!13 [~@8 11 10 11 9 8 7 6 4] ~>", 3)).hpf(200).gain(0.75)).room(0.35).during("13-14");

// The lead is struck like wood: bright for a moment, then closed. The octave above is only a shine
const lead = arena(stack(
  tune.sound("supersaw").unison(7).detune(0.17).spread(0.9),
  tune.sound("square").velocity(0.35),
  tune.transpose(12).sound("supersaw").unison(5).detune(0.2).spread(1).velocity(0.5),
).adsr(0.002, 0.16, 0.65, 0.05).gate(0.9).distort(0.45).hpf(450).lpf(7500).lpenv(0.8).lpdecay(0.09).gain(0.85).duck(0.35, 0.1)
  .delay(0.1).delaysync(3 / 16).delayfeedback(0.25)).room(0.18).during(drop);

// Chords: far behind the marimba, then cut by the kick
const driven = (p) => arena(p.sound("supersaw").unison(7).detune(0.22).spread(1).distort(0.5));
const pad = hall(chords.sound("supersaw").unison(5).detune(0.15).spread(1).adsr(0.2, 0.3, 0.9, 0.3).hpf(200)
  .lpf("<400 550 750 1000 1700 3200 400>").gain(0.26)).room(0.3).during("0-5.75");
const wall = stack(
  driven(chords.struct("<[~@2 x@2 ~@2 x@2 ~@2 x@2 ~@2 x@2]!3 [x@3 x@3 x@2 ~@8]>")).during("6-10"),
  driven(chords.struct("<[x@3 x@3 x@3 x@3 x@2 x@2]!3 [x@3 x@3 x@2 ~@8]>")).during("10-14"),
).adsr(0.003, 0.2, 0.8, 0.04).gate(0.9).hpf(620).lpf(10000).gain(0.52).duck(0.75, 0.14);
const haze = arena(chords.sound("supersaw").unison(5).detune(0.3).spread(1).adsr(0.02, 0.2, 1, 0.05).hpf(1500).lpf(12500).gain(0.36)
  .duck(0.85, 0.2)).room(0.2).during(drop);

// Low end, and the answer: the figure, two octaves down, in the half bar the tune leaves free
const sub = roots.struct("<[x@16]!3 [x@8 ~@8]>").sound("sine").shape(0.2).adsr(0.004, 0.1, 1, 0.03).gate(0.99).gain(0.8).duck(0.9, 0.17).during(drop);
const drive = roots.transpose(12).struct("<[~ x x x]*4 [~ x x x]*4 [~ x x x]*4 [[~ x x x]*2 ~@2]>").sound("sawtooth").unison(3).detune(0.14).spread(0.3)
  .ftype("ladder").drive(1.5).adsr(0.003, 0.1, 0.7, 0.03).gate(0.85).hpf(80).lpf(450).lpenv(1.8).lpdecay(0.08).gain(0.62).duck(0.8, 0.13).during(drop);
const answer = arena(at("<~!9 [~@8 4 3 4@2 2 1 0@2] ~!5>", 2).sound("sawtooth").unison(3).detune(0.2).spread(0.5)
  .ftype("ladder").drive(1.9).adsr(0.002, 0.14, 0.6, 0.03).gate(0.88).hpf(90).lpf(2400).lpenv(1.6).lpdecay(0.1)
  .gain(1.05).duck(0.4, 0.08)).room(0.12).during("9-10");
const under = roots.transpose(12).sound("triangle").adsr(0.08, 0.2, 0.9, 0.2).lpf(380).gain("<0 0 .4 .5 .6 .45 0>").during("2-5.5");

// Drums
const kick = stack(
  sound("kick*4").gain(0.42).shape(0.28).transient(0.4), sound("bd:6*4").lpf(110).gain(0.2),
).during("6-13.5 14-14.2");
const clap = arena(stack(
  sound("~ cp ~ cp:1").hpf(420).gain(0.85), sound("~ sd:4 ~ sd:4").hpf(200).gain(0.4),
)).room(0.16).during("6-13.5");
const open = sound("[~ ~ oh:2 ~]*4").cut(1).hpf(3500).gain(1.9).pan(0.54).during("6-9.5 10-13.5");
const ticks = sound("hh:3*16").velocity("[.4 .7 .3 .8]*4").accent(rand.seed(4).range(0.75, 1)).hpf(5000).gain(1.9).pan(0.4).during("8-9.5 10-13.5");
const ride = sound("rd*8").velocity("[1 .6]*4").hpf(4500).gain(1).pan(0.6).during("10-13.5");
const pulse = arena(sound("cp*4").hpf(700).gain("<0 0 .12 .18 .24 0>")).room(0.25).during("2-5");
const roll = arena(sound("<~!4 sd:1*8 [sd:1*8 sd:1*8 sd:1*16 ~]>").velocity("<1!4 [.4 .5 .6 .7] [.7 .85 1 1]>").hpf(260).gain(0.4)).room(0.15).during("4-6");
const fill = arena(sound("[~@12 sd:4 ~ sd:4 sd:4]").hpf(200).gain(0.5)).room(0.18).during("9-10");
const wind = sound("pink*16").gate(1.2).hpf("<300 300 400 600 1200 3000>").velocity("<0 0 .1 .25 .6 [1 1 1 0]>").gain(1).during("2-6");
const crash = arena(sound("cr:1").hpf(500).gain(0.9)).room(0.22).during("6-7 10-11 14-15");

// The last hit, and what is left of the instrument
const last = arena(stack(
  at("0", 1).sound("sine").shape(0.2).adsr(0.004, 0.7, 0, 0.2).gain(0.6),
  chords.sound("supersaw").unison(7).detune(0.2).spread(1).adsr(0.003, 0.5, 0, 0.2).hpf(320).lpf(6500).gain(0.4),
)).room(0.3).during("14-15");
const alone = hall(wood(at("[~@6 4 3 4@8]", 3)).gate(1.6).hpf(120).gain(0.65)).room(0.4).during("14-15");

export default song({
  title: "Festival with a marimba", bpm: 128, bars: 15, seed: 141, loop: false, tail: 2.2,
  master: { gain: 1, ceiling: -2.8, compressor: { threshold: -13, ratio: 3, attack: 0.012, release: 0.09 } },
}, { kick, solo, caught, edge, reply, lead, pad, wall, haze, sub, drive, answer, under, clap, open, ticks, ride, pulse, roll, fill, wind,
  crash, last, alone });
