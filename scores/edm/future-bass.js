// Future bass sketch. 150 bpm felt at half speed, D major.
// Bars 0-4: soft keys and a plucked tune. 4-7.5: snares double, everything opens, half a bar of
// air. 8-16: drop, wide chords that swell and wobble over a half-time beat; the tune climbs in
// its second half. 16: last hit. 30 seconds with the tail.
// @sections intro 0-4, build 4-8, drop 8-16, outro 16-17
// @changes 7.5, 12
// @stems drums kick snare hats open snaps shaker roll riser crash, bass sub rootSoft, melody wall keys pad pluck lead bells siren pickup last
import { curve, note, rand, saw, song, sound, stack } from "walzerjs";

const build = "0-7.5";
const drop = "8-16";
const room = (p) => p.bus(2).roomsize(2.4).roomlp(7000).roompredelay(0.02);
const climb = (points) => curve(points).map((v) => 100 * 2 ** v); // octaves above 100 Hz, one per bar

// Eight chords, the same in the build and the drop: Gmaj9 A F#m7 Bm7, Gmaj9 Em7 D A
const chords = note(`<[b3,d4,f#4,a4] [a3,c#4,e4,b4] [a3,c#4,e4,f#4] [a3,d4,f#4,b4]
  [b3,d4,f#4,a4] [b3,d4,e4,g4] [a3,d4,f#4,a4] [[a3,d4,e4,a4] [a3,c#4,e4,a4]]>`);
const home = note("[f#3,a3,c#4,e4,a4]");
const roots = "<g1 a1 f#1 b1 g1 e1 f#1 a1>";

// The swell rhythm: long pushes, then faster and faster at the end of each bar
const push = `<[x@3 x@3 x@2 x@4 x@4] [x@3 x@3 x@2 [x x x x]@4 x@4]
  [x@3 x@3 x@2 x@4 x@4] [x@3 x@3 x@2 [x x x]@4 [x x x x]@4]>`;

// Tune: plucked an octave lower in the build, wide and high in the drop
const tune = note(`<[d5@3 b4@3 a4@2 b4@6 ~@2] [e5@3 c#5@3 b4@2 a4@6 ~@2] [c#5@3 a4@3 f#4@2 a4@4 e5@4] [d5@3 b4@3 f#4@2 b4@6 ~@2]
  [d5@3 b4@3 a4@2 b4@2 d5@2 f#5@4] [e5@3 d5@3 b4@2 g4@4 b4@4] [a4@3 f#4@3 a4@2 d5@4 f#5@4] [e5@6 d5@2 c#5@4 a4@4]>`);
const sparkle = note(`<[d5 f#5 a5 b5]*4 [c#5 e5 a5 b5]*4 [c#5 e5 f#5 a5]*4 [d5 f#5 a5 b5]*4
  [d5 f#5 a5 b5]*4 [d5 e5 g5 b5]*4 [d5 f#5 a5 d6]*4 [[d5 e5 a5 b5]*2 [c#5 e5 a5 b5]*2]>`);

// Drums: the snare lands on the third beat only
const kick = stack(
  sound("<[kick ~ ~ ~ ~ ~ kick ~ ~ ~ kick ~ ~ ~ ~ ~] [kick ~ ~ kick ~ ~ ~ ~ ~ ~ kick ~ ~ kick ~ ~]>")
    .gain(0.42).shape(0.2).transient(0.25),
  sound("<[kick808 ~ ~ ~ ~ ~ kick808 ~ ~ ~ kick808 ~ ~ ~ ~ ~] [kick808 ~ ~ kick808 ~ ~ ~ ~ ~ ~ kick808 ~ ~ kick808 ~ ~]>")
    .lpf(100).gain(0.2),
).during("8-15.75");
const snare = room(stack(
  sound("~ ~ sd:4 ~").hpf(150).gain(0.5), sound("~ ~ cp ~").hpf(350).gain(0.6),
  sound("~ ~ sd:0 ~").hpf(120).gain(0.4),
)).room(0.26).during(drop);
const hats = sound(`<[hh:3*8] [hh:3*4 hh:3*2 hh:3*6] [hh:3*8] [hh:3*2 hh:3*6 hh:3*2 [hh:3*8]]>`)
  .accent(rand.seed(4).range(0.7, 1)).hpf(3500).gain(3).pan(0.56).during(drop);
const open = sound("[~ oh:2]*4").cut(1).hpf(3200).gain(1.1).pan(0.44).during("12-16");
const snaps = room(sound("~ ~ snap ~").begin(0.023).hpf(600).gain(0.22)).room(0.35).during("0-4");
const shaker = sound("shaker*8").velocity("[.4 .8]*4").hpf(3500).gain(0.2).pan(0.4).during("2-7");

// Low end: one sine under every chord, with a dirty copy that small speakers can hear
const sub = stack(
  note(roots).struct(push).sound("sine").adsr(0.006, 0.1, 0.9, 0.04).gate(0.94).gain(0.62),
  note(roots).add(12).struct(push).sound("sawtooth").ftype("ladder").drive(1.2)
    .adsr(0.006, 0.1, 0.8, 0.04).gate(0.9).hpf(110).lpf(420).gain(0.5),
).duck(0.6, 0.12).during(drop);
const rootSoft = note(roots).add(12).sound("triangle").adsr(0.02, 0.4, 0.5, 0.2).gain(0.2).during("0-7");

// Drop chords: each push swells in level and brightness instead of hitting at once
const wall = room(stack(
  chords.sound("supersaw").unison(7).detune(0.22).spread(1),
  chords.add(12).sound("supersaw").unison(5).detune(0.16).spread(0.9).velocity(0.45),
).struct(push).adsr(0.045, 0.2, 0.8, 0.07).gate(0.86).hpf(230)
  .lpf(1500).lpenv(2.4).lpattack(0.09).lpdecay(0.25).lpsustain(0.5).lprelease(0.1)
  .gain(0.42).duck(0.6, 0.18)).room(0.2).during(drop);

// Build: keys, then the same chords on a synth that opens
const keys = room(chords.struct("x@3 x@3 x@2 x@8").sound("keys").gain(0.14)).room(0.35).during("0-6");
const pad = room(chords.struct("x*4").sound("supersaw").unison(7).detune(0.16).spread(0.9)
  .adsr(0.03, 0.2, 0.9, 0.16).hpf(220).lpf(climb([2, 2.2, 2.5, 3, 3.6, 4.3, 5, 5.8])).gain(0.17))
  .room(0.3).during(build);
const pluck = room(tune.sound("sawtooth").adsr(0.003, 0.22, 0.2, 0.18).hpf(300)
  .lpf(climb([3.6, 3.7, 3.8, 4, 4.4, 4.9, 5.4, 6])).lpenv(1.2).lpdecay(0.12).gain(0.44)
  .delay(0.28).delaysync(3 / 16).delayfeedback(0.4)).room(0.3).during("0-7");
const lead = room(stack(
  tune.add(12).sound("supersaw").unison(3).detune(0.1).spread(0.5),
  tune.sound("pulse").pw(0.3).velocity(0.55),
).penv(-2).pattack(0.04).pdecay(0.01).psustain(1).adsr(0.006, 0.2, 0.7, 0.14).gate(0.9)
  .hpf(420).lpf(9000).vib(5.5, 0.08).gain(0.7).duck(0.25, 0.12)
  .delay(0.18).delaysync(3 / 16).delayfeedback(0.35)).room(0.24).during(drop);
const bells = sparkle.add(12).sound("sine").fm(1.4).fmh(2).adsr(0.002, 0.12, 0.05, 0.1)
  .velocity("[1 .6 .8 .5]*4").pan(saw.range(0.25, 0.75)).gain(0.2)
  .bus(1).roomsize(1.8).room(0.2).delay(0.25).delaysync(3 / 16).delayfeedback(0.4).during("4-7 8-16");

// Lift and closing hit
const roll = room(sound("<sd:4*2 sd:4*4 sd:4*8 sd:4*16>").velocity("<.5 .6 .75 .9>")
  .hpf(climb([1, 1, 1, 1, 1, 1.4, 1.9, 2.6])).gain(0.26)).room(0.16).during(`4-7.5`);
const riser = sound("white*16").gate(1.2).hpf(climb([2, 2, 2, 2, 2.6, 3.6, 4.8, 6]))
  .velocity(curve([0, 0, 0, 0, 0.1, 0.35, 0.65, 1])).gain(0.26).during("4-7.5");
const siren = room(note("a4").sound("triangle").penv(-12).pattack(2.6).pdecay(0.1).psustain(1).adsr(1, 0.1, 1, 0.05)
  .gate(1.7).hpf(400).gain(0.16)).room(0.3).during("6-7");
const pickup = room(note("~ ~ ~ [a5 c#6 e6 a6]").sound("sine").fm(1.4).fmh(2).adsr(0.002, 0.1, 0.1, 0.1).gain(0.34))
  .room(0.4).during("7.5-8");
const crash = room(sound("cr:1").hpf(600).gain(0.8)).room(0.25).during("8-9 12-13 16-17");
const last = room(stack(
  sound("kick").gain(0.42), note("d2").sound("sine").adsr(0.004, 1.8, 0, 0.3).gate(1).gain(0.55),
  home.sound("supersaw").unison(7).detune(0.18).spread(1).adsr(0.01, 3.2, 0, 0.4).gate(2.1)
    .hpf(200).lpf(4200).gain(0.42),
  note("a5").sound("supersaw").unison(3).detune(0.1).spread(0.5).adsr(0.006, 2, 0, 0.3).gate(1).hpf(400).gain(0.3),
)).room(0.35).during("16-17");

export default song({
  title: "EDM sketch: future bass", bpm: 150, bars: 17, seed: 61, loop: false, tail: 2.8,
  master: { gain: 1.25, ceiling: -2.6, compressor: { threshold: -12, ratio: 2.5, attack: 0.02, release: 0.12 } },
}, { kick, snare, hats, open, snaps, shaker, sub, rootSoft, wall, keys, pad, pluck, lead, bells,
  roll, riser, siren, pickup, crash, last });
