// Festival house. 128 bpm, C sharp minor, every note from one scale.
// The idea: one short tune you can sing after hearing it once. A plucked zither bends up into every
// note, and in the drop the whole wall of synths bends with it.
// Bars 0-4: the zither sings the tune over wide chords. 4-6: its first bar again and again, snares
// doubling, then the zither's climb alone. 6-10: drop, the same tune hammered, and the bass answers in
// the half bar the tune leaves free. 10-14: the tune once more in a 3-3-2 rhythm over new chords, with
// a second voice on top. 14: last hit. 30 seconds with the tail.
// @sections intro 0-4, build 4-6, drop 6-14, outro 14-15
// @changes 5.75, 10
// @stems drums kick clap open ticks ride pulse roll fill wind crash boom, bass sub drive answer under, melody solo body edge climb lead above pad wall haze rise last
import { degree, rand, song, sound, stack } from "walzerjs";

const at = (steps, octave) => degree(steps).scale(`C#${octave}:minor`); // 0 is the C sharp of that octave
const drop = "6-14";
const arena = (p) => p.bus(2).roomsize(2.6).roomlp(7000).roompredelay(0.025);
const room = (p) => p.bus(3).roomsize(1.4).roomlp(5500).roompredelay(0.012);

// C#m E B F#m, then A E B G#m under the same tune
const [i, iii, vii, iv, vi, v] = ["[4,7,9,11]", "[4,6,9,11]", "[3,6,8,10]", "[3,5,7,10]", "[5,7,9,11]", "[4,6,8,11]"];
const chords = at(`<${i} ${iii} ${vii} ${iv}  ${vi} ${vii}  ${i} ${iii} ${vii} ${iv}  ${vi} ${iii} ${vii} ${v}  ${i}>`, 3);
const roots = at("<0 2 6 3  5 6  0 2 6 3  5 2 6 4  0>", 1);

// The tune: a leap up, a fall by steps; four bars that leave half a bar free at the end
const sung = `[4@4 9@6 8@2 7@4] [4@4 9@4 8@2 9@2 11@4] [10@6 9@2 8@4 6@4] [7@6 5@2 ~@8]`;
const hammered = `[4@2 4@2 9@3 9@3 8@2 7@2 7@2] [4@2 4@2 9@2 9@2 8@2 9@2 11@2 11@2] [10@3 10@3 9@2 8@2 8@2 6@2 6@2] [7@3 7@3 5@2 ~@8]`;
const skipping = `[4@2 4@2 9@3 9@3 8@2 7@4] [4@2 4@2 9@3 8 9@2 11@3 11@3] [10@3 10@3 9@2 8@3 8 6@4] [7@3 7@3 8@2 ~@8]`;
const tune = at(`<${sung}  [4@4 9@6 8@2 7@4] [4@2 9@2 4@2 9@2 [4 9 4 9]@4 ~@4]  ${hammered}  ${skipping}  7>`, 4);
// One bend for every note: it starts a few semitones low and is on pitch in a blink
const bend = (p, depth, seconds) => p.penv(-depth).pattack(seconds).pdecay(0.01).psustain(1);

// The zither, alone and as the edge of the lead
const zither = tune.sound("dantranh");
const solo = room(bend(zither, 3, 0.07).hpf(170).gain(10)).room(0.3).delay(0.22).delaysync(3 / 16).delayfeedback(0.42).during("0-5.75");
const body = arena(stack(tune, tune.transpose(-12).velocity(0.5)).sound("sawtooth").unison(3).detune(0.09).spread(0.5).adsr(0.02, 0.25, 0.7, 0.15).gate(0.95)
  .hpf(300).lpf("<900 1200 1700 2300 3000 5000>").gain(0.42)).room(0.3).during("0-5.75");
const edge = bend(tune.sound("dantranh"), 3, 0.05).hpf(500).gain(7).pan(0.44).during(drop);
const climb = room(at("[~@12 [4 5 6 7 8 9 10 11]@4]", 4).sound("dantranh").hpf(250).velocity("[1@12 [.5 .55 .6 .7 .75 .8 .9 1]@4]")
  .gain(6.5)).room(0.35).during("5-6 13-14");

// The lead: the same bend in every layer, so the wall seems to be plucked. It sings where the zither
// sang in the break; the octave above is only a shine
const lead = arena(bend(stack(
  tune.sound("supersaw").unison(7).detune(0.18).spread(1),
  tune.transpose(12).sound("supersaw").unison(5).detune(0.2).spread(1).velocity(0.4),
), 4, 0.045).adsr(0.002, 0.18, 0.72, 0.05).gate(0.9).distort(0.4).hpf(480).lpf(9500).gain(0.9).duck(0.35, 0.1)
  .delay(0.1).delaysync(3 / 16).delayfeedback(0.25)).room(0.2).during(drop);
// A second voice above it, only the last time round
const above = arena(at("<~!10 [~@4 11@6 ~@6] [~@4 13@4 ~@8] [~@8 13@4 12@4] [11@6 12@2 ~@8]>", 4).sound("supersaw").unison(3).detune(0.1).spread(0.9)
  .adsr(0.03, 0.2, 0.7, 0.2).hpf(500).lpf(7000).vib(5, 0.1).gain(0.4).duck(0.4, 0.12)).room(0.35).during("10-14");

// Chords: wide and slow in the break, then thrown out of the way by every kick
const driven = (p) => arena(p.sound("supersaw").unison(7).detune(0.23).spread(1).distort(0.5));
const pad = arena(chords.sound("supersaw").unison(5).detune(0.16).spread(1).adsr(0.12, 0.3, 0.9, 0.3).hpf(220)
  .lpf("<800 1000 1400 1900 2600 4200>").gain(0.3)).room(0.3).during("0-5.75");
const wall = stack(
  driven(chords.struct("<[x@2 x@2 x@3 x@3 x@2 x@4]!3 [x@3 x@3 x@2 ~@8]>")).during("6-10"),
  driven(chords.struct("<[x@3 x@3 x@2 x@3 x@3 x@2]!3 [x@3 x@3 x@2 ~@8]>")).during("10-14"),
).adsr(0.003, 0.2, 0.8, 0.04).gate(0.9).hpf(560).lpf(10000).gain(0.5).duck(0.8, 0.15);
const haze = arena(chords.sound("supersaw").unison(5).detune(0.3).spread(1).adsr(0.02, 0.2, 1, 0.05).hpf(1500).lpf(13000).gain(0.42)
  .duck(0.85, 0.2)).room(0.2).during(drop);

// Low end: one long note a bar that breathes with the kick, and the answer
const sub = roots.struct("<[x@16]!3 [x@8 ~@8]>").sound("sine").shape(0.2).adsr(0.004, 0.1, 1, 0.03).gate(0.99).gain(0.8).duck(0.9, 0.17).during(drop);
const drive = roots.transpose(12).struct("<[~ x x x]*4 [~ x x x]*4 [~ x x x]*4 [[~ x x x]*2 ~@2]>").sound("sawtooth").unison(3).detune(0.15).spread(0.3)
  .ftype("ladder").drive(1.4).adsr(0.003, 0.1, 0.7, 0.03).gate(0.85).hpf(80).lpf(450).lpenv(1.8).lpdecay(0.08).gain(0.62).duck(0.8, 0.13).during(drop);
const answer = arena(bend(at("<~!9 [~@8 3 3 5@2 7 5 3 2] ~!3 [~@8 4 4 6@2 [8 8 8 8 10 10 11 11]@4]>", 2).sound("sawtooth").unison(3).detune(0.2)
  .spread(0.6), 5, 0.04).ftype("ladder").drive(1.8).adsr(0.002, 0.14, 0.6, 0.03).gate(0.85).hpf(110).lpf(2600).lpenv(1.5).lpdecay(0.1)
  .gain(1).duck(0.4, 0.08)).room(0.14).during("9-10 13-14");
const under = roots.transpose(12).sound("triangle").adsr(0.05, 0.2, 0.9, 0.2).lpf(400).gain(0.45).during("0-5.75");

// Drums
const kick = stack(
  sound("kick*4").gain(0.42).shape(0.28).transient(0.4), sound("bd:6*4").lpf(110).gain(0.2),
).during("6-13.75");
const clap = arena(stack(
  sound("~ cp ~ cp:1").hpf(420).gain(0.85), sound("~ sd:4 ~ sd:4").hpf(200).gain(0.4),
)).room(0.16).during("6-13.5");
const open = sound("[~ ~ oh:2 ~]*4").cut(1).hpf(3500).gain(2).pan(0.54).during("6-13.75");
const ticks = sound("hh:3*16").velocity("[.4 .7 .3 .8]*4").accent(rand.seed(4).range(0.75, 1)).hpf(5000).gain(1.9).pan(0.4).during("8-13.75");
const ride = sound("rd*8").velocity("[1 .6]*4").hpf(4500).gain(1).pan(0.6).during("10-13.75");
const pulse = arena(sound("cp*4").hpf(700).gain("<.0 .0 .16 .2 .26 .3>")).room(0.25).during("2-5");
const roll = arena(sound("<~!4 sd:1*8 [sd:1*8 sd:1*8 sd:1*16 ~]>").velocity("<1!4 [.4 .5 .6 .7] [.7 .85 1 1]>").hpf(260).gain(0.42)).room(0.15).during("4-6");
const fill = arena(sound("[~@12 sd:4 ~ sd:4 sd:4]").hpf(200).gain(0.5)).room(0.18).during("9-10 13-14");

// Lift and hits
const wind = sound("pink*16").gate(1.2).hpf("<300 300 400 600 1200 3000>").velocity("<.1 .1 .2 .35 .6 [1 1 1 0]>").gain(0.2).during("0-6");
const rise = arena(at("4", 4).sound("supersaw").unison(3).detune(0.15).spread(0.8).penv(-24).pattack(3.4).pdecay(0.01).psustain(1).pcurve(1)
  .adsr(1.2, 0.1, 1, 0.05).gate(1.85).hpf(400).lpf(7000).gain(0.15)).room(0.2).during("4-5");
const crash = arena(sound("cr:1").hpf(500).gain(0.9)).room(0.22).during("6-7 10-11 14-15");
const boom = sound("kick").speed(0.6).lpf(120).gain(0.4).during("4-5");
const last = arena(stack(
  sound("kick").gain(0.42), at("0", 1).sound("sine").shape(0.2).adsr(0.004, 1.7, 0, 0.3).gain(0.55),
  chords.sound("supersaw").unison(7).detune(0.2).spread(1).adsr(0.003, 1.4, 0, 0.3).hpf(320).lpf(6500).gain(0.36),
  bend(at("[7,14]", 4).sound("dantranh"), 3, 0.09).gate(1.7).gain(0.9),
)).room(0.32).during("14-15");

export default song({
  title: "EDM sketch: festival house with a zither", bpm: 128, bars: 15, seed: 131, loop: false, tail: 2.2,
  master: { gain: 1, ceiling: -2.8, compressor: { threshold: -13, ratio: 3, attack: 0.012, release: 0.09 } },
}, { kick, solo, body, edge, climb, lead, above, pad, wall, haze, sub, drive, answer, under, clap, open, ticks, ride,
  pulse, roll, fill, wind, rise, crash, boom, last });
