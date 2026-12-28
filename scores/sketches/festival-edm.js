// Festival EDM sketch. 128 bpm, G minor.
// Bars 0-4: the theme on a filtered synth, claps and a snare roll that doubles twice, one beat
// of silence. 4-8: drop, the theme as wide chords over an off-beat bass. 8: last hit.
// @sections intro 0-1, build 1-4, drop 4-8, outro 8-9
// @changes 3.75
// @stems drums kick clapBuild clap hats ticks fill roll noise crash, bass sub growl, melody theme pad wall lead siren last
import { note, rand, saw, song, sound, stack } from "walzerjs";

const build = "0-3.75";
const drop = "4-8";
const arena = (p) => p.bus(2).roomsize(2.8).roomlp(6000).roompredelay(0.025);

// Theme: one rhythm for four bars, the top note climbs and falls back
const rhythm = "<[x@3 x@3 x@2 x@3 x@2 x@3] [x@3 x@3 x@2 x@3 x@3 x@2]>";
const top = note(`<[g5@3 g5@3 f5@2 g5@3 bb5@2 g5@3] [f5@3 f5@3 d5@2 f5@3 g5@3 f5@2]
  [d5@3 d5@3 f5@2 g5@3 bb5@2 d6@3] [c6@3 bb5@3 a5@2 bb5@3 a5@3 f5@2]>`);
const chords = note(`<[g4,bb4,eb5] [f4,a4,c5] [g4,bb4,d5] [f4,bb4,d5]
  [g4,bb4,eb5] [f4,a4,c5] [g4,bb4,d5] [f4,bb4,d5] [g4,bb4,d5,g5]>`);
const roots = "<eb1 f1 g1 bb1 eb1 f1 g1 bb1 g1>";

// Drums
const kick = stack(
  sound("kick*4").gain(0.4).shape(0.22).transient(0.25),
  sound("kick808*4").lpf(90).gain(0.2),
).during("4-7.75");
const clapBuild = arena(sound("cp*4").hpf(500).gain(0.36)).room(0.2).during("0-3");
const clap = arena(stack(
  sound("~ cp ~ cp:1").hpf(320).gain(0.62), sound("~ sd:1 ~ sd:1").hpf(220).gain(0.34),
)).room(0.18).during(drop);
const hats = sound("[~ ~ oh:2 ~]*4").cut(1).hpf(2600).gain(1.7).pan(0.54).during(drop);
const ticks = sound("hh:3*16").velocity("[.5 .25 .6 .3]*4").accent(rand.seed(2).range(0.8, 1))
  .hpf(4000).gain(1).pan(0.42).during(drop);
const fill = arena(sound("~ ~ ~ [sd:1 sd:1 sd:1 cp]").hpf(250).gain(0.5)).room(0.2).during("7.75-8");

// Low end: a sub on every off-beat, a growl above it
const sub = note(roots).struct("[~ x]*4").add(12).sound("sine").adsr(0.004, 0.1, 0.9, 0.04).gate(0.9)
  .gain(0.75).duck(0.7, 0.12).during(drop);
const growl = note(roots).struct("[~ x x x]*4").add(12).sound("sawtooth").ftype("ladder").drive(1.4)
  .adsr(0.003, 0.1, 0.6, 0.03).gate(0.85).hpf(90).lpf(650).lpenv(2).lpdecay(0.09)
  .velocity("[~ .8 1 .75]*4").gain(1.1).duck(0.6, 0.14).during(drop);

// Theme in the build: narrow and dark, opening bar by bar
const theme = arena(top.add(-12).sound("sawtooth").unison(3).detune(0.1).spread(0.4)
  .adsr(0.004, 0.16, 0.4, 0.1).gate(0.85).hpf(260).lpf(saw.slow(4).exp(600, 7000)).gain(0.62)
  .delay(0.2).delaysync(3 / 16).delayfeedback(0.35)).room(0.25).during(build);
const pad = arena(chords.add(-12).sound("supersaw").unison(7).detune(0.18).spread(0.9)
  .adsr(0.05, 0.2, 0.9, 0.2).hpf(160).lpf(saw.slow(4).exp(350, 4000)).gain(0.26))
  .room(0.3).during(build);

// Theme in the drop: chords and melody share the rhythm
const wall = arena(chords.struct(rhythm).sound("supersaw").unison(7).detune(0.24).spread(1)
  .adsr(0.003, 0.18, 0.65, 0.09).gate(0.82).hpf(260).lpf(7500).gain(0.6).duck(0.55, 0.16))
  .room(0.2).during(drop);
const lead = arena(stack(
  top.sound("supersaw").unison(5).detune(0.14).spread(0.7),
  top.add(-12).sound("square").velocity(0.45),
).adsr(0.003, 0.16, 0.75, 0.09).gate(0.86).hpf(360).lpf(8500).gain(0.7).duck(0.35, 0.14)
  .delay(0.14).delaysync(3 / 16).delayfeedback(0.3)).room(0.22).during(drop);

// Lift: quarter notes, eighths, sixteenths, then a rising tone and noise
const roll = arena(sound("<~ sd:1*4 sd:1*8 sd:1*16>").velocity(saw.range(0.5, 1))
  .hpf(saw.slow(4).range(200, 700)).gain(0.5)).room(0.14).during(build);
const siren = arena(note("g4").sound("sawtooth").unison(3).detune(0.12).slow(1).penv(-12).pattack(1.4)
  .adsr(0.6, 0.1, 1, 0.05).gate(0.75).hpf(500).lpf(5000).gain(0.24)).room(0.25).during("3-4");
const noise = sound("white*16").gate(1.2).hpf(saw.slow(4).exp(500, 6000))
  .velocity(saw.slow(4).range(0, 1)).gain(0.42).during("1-3.75");
const crash = arena(sound("crash").hpf(500).gain(0.45)).room(0.25).during("4-5 8-9");
const last = arena(stack(
  sound("kick").gain(0.42), note("g1").sound("sine").adsr(0.004, 1.6, 0, 0.3).gate(1.4).gain(0.6),
  chords.sound("supersaw").unison(7).detune(0.2).spread(1).adsr(0.003, 2.4, 0, 0.4).gate(1.5)
    .hpf(220).lpf(5000).gain(0.5),
)).room(0.35).during("8-9");

export default song({
  title: "Sketch: festival EDM", bpm: 128, bars: 9, seed: 41, loop: false, tail: 2.6,
  master: { gain: 1.2, ceiling: -1.4, compressor: { threshold: -12, ratio: 2.5, attack: 0.02, release: 0.11 } },
}, { kick, clapBuild, clap, hats, ticks, fill, sub, growl, theme, pad, wall, lead, roll, siren, noise,
  crash, last });
