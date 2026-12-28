// Big-room festival sketch. 128 bpm, F minor.
// Bars 0-4: the theme on wide chords, claps and a muffled kick from bar 2. 4-5.5: the snares
// double twice and everything climbs, then half a bar with only a tom call. 6-10: drop, a bare
// hook over a kick tuned to the bass. 10-14: the theme returns in the hook's rhythm.
// 14: last hit. 30 seconds with the tail.
// @sections intro 0-4, build 4-6, drop 6-14, outro 14-15
// @changes 5.5, 10
// @stems drums kick pulseKick clapBuild clap hats ticks call fill roll noise crash, bass growl low, melody pad voice lead wall stab siren last
import { curve, note, rand, saw, song, sound, stack } from "walzerjs";

const build = "0-5.5";
const drop = "6-14";
const arena = (p) => p.bus(2).roomsize(2.8).roomlp(6500).roompredelay(0.025);
const climb = (points) => curve(points).map((v) => 100 * 2 ** v); // octaves above 100 Hz, one per bar

// One chord per bar. Bars 6-8 stay on the root; every four bars end on C major, which pulls home
const chords = note(`<[f4,ab4,db5] [g4,bb4,eb5] [f4,ab4,c5] [e4,g4,c5] [f4,ab4,db5] [e4,g4,c5]
  [f4,ab4,c5] [f4,ab4,c5] [f4,ab4,db5] [e4,g4,c5]
  [f4,ab4,db5] [g4,bb4,eb5] [f4,ab4,c5] [e4,g4,c5] [f4,ab4,c5,f5]>`);
const roots = "<db2 eb2 f2 c2 db2 c2  f1 f1 db2 c2  db2 eb2 f1 c2 f1>";
const pulse = "x@2 x@3 x@2 x@3 x@2 x@2 x@2";

// Theme: sung out long in the build, chopped by the hook's rhythm in the second half of the drop
const theme = note(`<[ab4@6 f4@2 ab4@3 bb4@3 ab4@2] [g4@6 eb4@2 g4@3 ab4@3 bb4@2]
  [c5@6 ab4@2 c5@3 eb5@3 c5@2] [g4@6 e4@2 g4@3 c5@3 bb4@2]
  [ab4@2 ab4@2 f4@2 ab4@2 db5@2 db5@2 ab4@2 db5@2] [c5 c5 c5 c5 e5 e5 e5 e5 g5 g5 g5 g5 ~ ~ ~ ~]>`);
const hook = note(`<~!6
  [f5@2 f5@3 f5@2 ab5@3 f5@2 eb5@2 c5@2] [f5@2 f5@3 f5@2 c6@3 bb5@2 ab5@2 c5@2]
  [f5@2 f5@3 f5@2 ab5@3 f5@2 db5@2 ab5@2] [e5@2 e5@3 e5@2 g5@3 c6@2 bb5@2 g5@2]
  [ab5@2 ab5@3 f5@2 ab5@3 bb5@2 ab5@2 f5@2] [g5@2 g5@3 eb5@2 g5@3 ab5@2 bb5@2 g5@2]
  [c6@2 c6@3 ab5@2 c6@3 eb6@2 c6@2 ab5@2] [g5@2 g5@3 e5@2 g5@3 c6@2 bb5@2 g5@2] ~>`);

// Drums. The kick's long tail is a sine on the root of the bar: kick and bass are one sound
const kick = stack(
  sound("kick*4").gain(0.36).shape(0.2).transient(0.3),
  note(roots).struct("x*4").sound("sine").penv(26).pattack(0.001).pdecay(0.07).psustain(0)
    .adsr(0.002, 0.34, 0.25, 0.05).gate(0.8).distort(0.5).lpf(900).gain(0.3),
).during("6-13.75");
const pulseKick = sound("kick*4").hpf(60).lpf(climb([2, 2, 2.4, 3.2])).gain(0.12).during("2-4");
const clapBuild = arena(sound("~ cp ~ cp").hpf(500).gain(0.24)).room(0.3).during("0-4");
const clap = arena(stack(
  sound("~ cp ~ cp:1").hpf(320).gain(0.55), sound("~ sd:1 ~ sd:1").hpf(220).gain(0.3),
)).room(0.2).during(drop);
const hats = sound("[~ ~ oh:2 ~]*4").cut(1).hpf(3000).gain(1.6).pan(0.54).during(drop);
const ticks = sound("hh:3*16").velocity("[.5 .25 .7 .3]*4").accent(rand.seed(2).range(0.8, 1))
  .hpf(4000).gain(1.9).pan(0.4).during("10-14");
const call = arena(sound("~ ~ [lt lt mt ht] [ht ht sd:1 cp]").hpf(110).gain(0.2)).room(0.3).during("5.5-6");
const fill = arena(sound("~ ~ ~ [sd:1 sd:1 cp sd:1]").hpf(250).gain(0.42)).room(0.2)
  .during("9.75-10 13.75-14");

// Between the kicks: a growl that opens on every off-beat
const growl = note(roots).struct("[~ x x x]*4").add("<0!6 12 12 0 0 0 0 12 0 0>").sound("sawtooth")
  .ftype("ladder").drive(1.5).adsr(0.003, 0.1, 0.6, 0.03).gate(0.85).hpf(110).lpf(700)
  .lpenv(2.2).lpdecay(0.09).velocity("[~ .75 1 .8]*4").gain(1.1).duck(0.6, 0.14).during(drop);

// Build: soft and dark at first, opening bar by bar
const pad = arena(chords.add(-12).struct("x*2").sound("supersaw").unison(7).detune(0.18).spread(0.9)
  .adsr(0.03, 0.2, 0.9, 0.2).hpf(180).lpf(climb([2.6, 3, 3.5, 4, 4.7, 5.6])).gain(0.17))
  .room(0.3).during(build);
const low = note(roots).sound("sawtooth").adsr(0.02, 0.2, 0.8, 0.1).hpf(60).lpf(climb([1.4, 1.5, 1.7, 2]))
  .gain(0.2).during("0-4");
const voice = arena(theme.sound("sawtooth").unison(3).detune(0.1).spread(0.4)
  .adsr(0.008, 0.2, 0.7, 0.14).gate(0.92).hpf(260).lpf(climb([3.7, 4, 4.4, 4.8, 5.4, 6])).gain(0.34)
  .delay(0.22).delaysync(3 / 16).delayfeedback(0.35)).room(0.28).during(build);

// Drop: the hook is one hard line with an octave under it; chords join for the second half
const lead = arena(stack(
  hook.sound("supersaw").unison(5).detune(0.12).spread(0.6),
  hook.add(-12).sound("square").velocity(0.55),
).adsr(0.002, 0.15, 0.6, 0.08).gate(0.8).hpf(340).lpf(8500).lpenv(0.8).lpdecay(0.08).gain(0.78)
  .duck(0.3, 0.12).delay(0.14).delaysync(3 / 16).delayfeedback(0.3)).room(0.24).during(drop);
const wall = arena(chords.struct(pulse).sound("supersaw").unison(7).detune(0.24).spread(1)
  .adsr(0.003, 0.18, 0.65, 0.09).gate(0.82).hpf(260).lpf(6500).gain(0.43).duck(0.55, 0.16))
  .room(0.2).during("10-14");
const stab = arena(chords.struct("x ~ ~ ~").add(-12).sound("supersaw").unison(7).detune(0.2).spread(1)
  .adsr(0.003, 0.3, 0, 0.1).gate(1).hpf(240).lpf(5500).gain(0.9).duck(0.4, 0.14))
  .room(0.35).during("6-10");

// Lift: quarters, eighths, sixteenths, then a rising tone and noise
const roll = arena(sound("<~!3 [~ ~ sd:1 sd:1] sd:1*8 sd:1*16>").velocity("<.6!4 .75 .95>")
  .hpf(climb([1, 1, 1, 1, 1.4, 2.4])).gain(0.34)).room(0.16).during("3-5.5");
const siren = arena(note("c5").sound("sawtooth").unison(3).detune(0.12).penv(-12).pattack(1.8).pdecay(0.1).psustain(1)
  .adsr(0.8, 0.1, 1, 0.05).gate(1.45).hpf(500).lpf(5000).gain(0.16)).room(0.25).during("4-5");
const noise = sound("white*16").gate(1.2).hpf(climb([2, 2, 2.6, 3.6, 5, 6]))
  .velocity(saw.slow(6).range(0, 1)).gain(0.3).during("2-5.5");
const crash = arena(sound("cr:1").hpf(500).gain(0.9)).room(0.25).during("6-7 10-11 14-15");
const last = arena(stack(
  sound("kick").gain(0.42), note("f1").sound("sine").adsr(0.004, 1.6, 0, 0.3).gate(1).gain(0.6),
  chords.sound("supersaw").unison(7).detune(0.2).spread(1).adsr(0.003, 2.2, 0, 0.4).gate(1)
    .hpf(220).lpf(5000).gain(0.5),
)).room(0.35).during("14-15");

export default song({
  title: "EDM sketch: big room", bpm: 128, bars: 15, seed: 51, loop: false, tail: 1.875,
  master: { gain: 1.25, ceiling: -1.9, compressor: { threshold: -12, ratio: 2.5, attack: 0.02, release: 0.11 } },
}, { kick, pulseKick, clapBuild, clap, hats, ticks, call, fill, growl, pad, low, voice, lead, wall, stab,
  roll, siren, noise, crash, last });
