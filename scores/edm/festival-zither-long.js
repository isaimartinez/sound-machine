// Festival house, the full song. 128 bpm, C sharp minor, every note from one scale.
// It grows out of festival-zither.js: the same tune, the same bend into every note, the same bass answer.
// The intro only asks the tune's first question, a leap up. Then the zither sings the tune twice, a build
// repeats its first bar, and the first drop hammers it. The break sings it at half speed over long chords.
// The second drop does not repeat the first: the tune skips in 3-3-2 with a second voice on top, then opens
// up into its long, sung form over the chopped chords while a second zither rolls underneath. The last word
// is the zither's, alone. 46 bars, 88 seconds with the tail.
// @sections intro 0-12, build 12-16, drop 16-24, break 24-32, build 32-36, drop 36-44, outro 44-46
// @changes 4, 15.75, 35.5, 40
// @stems drums kick thud clap open ticks ride pulse roll fill wind crash boom, bass sub drive answer under floor, melody solo body edge climb roller lead above hum pad wall haze rise last
import { degree, rand, song, sound, stack } from "walzerjs";

const BARS = 46;
// One value per bar: each list starts at the bar it is filed under, `rest` fills the others
const per = (rest, lists) => {
  const cells = Array(BARS).fill(rest);
  for (const [bar, list] of Object.entries(lists)) cells.splice(+bar, list.length, ...list);
  return `<${cells.join(" ")}>`;
};
const at = (steps, octave) => degree(steps).scale(`C#${octave}:minor`); // 0 is the C sharp of that octave
const [quiet, drops] = ["0-15.75 24-35.5", "16-24 36-44"];
const arena = (p) => p.bus(2).roomsize(2.6).roomlp(7000).roompredelay(0.025);
const room = (p) => p.bus(3).roomsize(1.4).roomlp(5500).roompredelay(0.012);

const [i, iii, vii, iv, vi, v] = ["[4,7,9,11]", "[4,6,9,11]", "[3,6,8,10]", "[3,5,7,10]", "[5,7,9,11]", "[4,6,8,11]"];
const home = [i, iii, vii, iv], away = [vi, iii, vii, v];
const chords = at(per(i, { 0: [i, i, vi, vi], 4: home, 8: away, 12: [vi, vi, vii, vii], 16: home, 20: away,
  24: [vi, vi, iii, iii, vii, vii, iv, iv], 32: [vi, vi, vii, vii], 36: away, 40: home }), 3);
const roots = at(per(0, { 0: [0, 0, 5, 5], 4: [0, 2, 6, 3], 8: [5, 2, 6, 4], 12: [5, 5, 6, 6], 16: [0, 2, 6, 3], 20: [5, 2, 6, 4],
  24: [5, 5, 2, 2, 6, 6, 3, 3], 32: [5, 5, 6, 6], 36: [5, 2, 6, 4], 40: [0, 2, 6, 3] }), 1);

// The tune: a leap up, a fall by steps; four bars that leave half a bar free at the end
const sung = ["[4@4 9@6 8@2 7@4]", "[4@4 9@4 8@2 9@2 11@4]", "[10@6 9@2 8@4 6@4]", "[7@6 5@2 ~@8]"];
const hammered = ["[4@2 4@2 9@3 9@3 8@2 7@2 7@2]", "[4@2 4@2 9@2 9@2 8@2 9@2 11@2 11@2]", "[10@3 10@3 9@2 8@2 8@2 6@2 6@2]", "[7@3 7@3 5@2 ~@8]"];
const skipping = ["[4@2 4@2 9@3 9@3 8@2 7@4]", "[4@2 4@2 9@3 8 9@2 11@3 11@3]", "[10@3 10@3 9@2 8@3 8 6@4]", "[7@3 7@3 8@2 ~@8]"];
const slow = ["[4@8 9@8]", "[9@4 8@4 7@8]", "[4@8 9@8]", "[8@4 9@4 11@8]", "[10@12 9@4]", "[8@8 6@8]", "[7@12 5@4]", "[~@6 3@2 5@2 7@2 5@2 3@2]"];
const tune = at(per("~", {
  0: ["[4@4 9@12]", "~", "[4@4 9@8 8@4]", "[7@8 4@8]"], 4: sung, 8: [...sung.slice(0, 3), "[7@6 8@2 9@4 11@4]"],
  12: [sung[0], sung[0], "[4@2 9@2 4@2 9@2 4@2 9@2 4@2 9@2]", "[4 9 4 9 4 9 4 9 4 9 4 9 ~@4]"],
  16: hammered, 20: hammered, 24: slow,
  32: [hammered[0], hammered[0], "[4 4 9 9 4 4 9 9 4 4 9 9 4 4 9 9]", "[4 9 4 9 4 9 4 9 ~@8]"],
  36: skipping, 40: sung, 45: ["[~@4 9@2 8@2 7@8]"],
}), 4);
// One bend for every note: it starts a few semitones low and is on pitch in a blink
const bend = (p, depth, seconds) => p.penv(-depth).pattack(seconds).pdecay(0.01).psustain(1);

// The zither: alone, as the edge of the lead, and as a roll of chord notes under the last eight bars
const zither = tune.sound("dantranh");
const solo = room(bend(zither, 3, 0.07).hpf(170).gain(10)).room(0.3).delay(0.22).delaysync(3 / 16).delayfeedback(0.42).during(`${quiet} 45-46`);
const body = arena(stack(tune, tune.transpose(-12).velocity(0.5)).sound("sawtooth").unison(3).detune(0.09).spread(0.5).adsr(0.02, 0.25, 0.7, 0.15).gate(0.95)
  .hpf(300).lpf(per(900, { 4: [900, 1200, 1700, 2300, 1700, 2000, 2300, 2600, 2600, 3200, 4000, 5000], 24: [800, 900, 1000, 1200, 1400, 1500, 1200, 1000, 1500, 2300, 3500, 5000] }))
  .accent(per(1, { 24: [0.35, 0.35, 0.45, 0.5, 0.6, 0.65, 0.6, 0.5, 0.8] })).gain(0.36)).room(0.3).during("4-15.75 24-35.5");
const edge = bend(zither, 3, 0.05).hpf(500).gain(7).pan(0.44).during(drops);
const climb = room(at(per("~", { 15: ["[~@12 [4 5 6 7 8 9 10 11]@4]"], 23: ["[~@12 [4 5 6 7 8 9 10 11]@4]"], 35: ["[~@8 4 5 6 7 8 9 10 11]"], 43: ["[~@12 [4 5 6 7 8 9 10 11]@4]"] }), 4)
  .sound("dantranh").hpf(250).velocity("[.5 .55 .6 .65 .7 .75 .8 .9]*2").gain(6.5)).room(0.35);
const roller = room(at(per("~", { 40: ["[7 9 11 9 7 9 11 9]*2", "[6 9 11 9 6 9 11 9]*2", "[6 8 10 8 6 8 10 8]*2", "[7 10 12 10 7 10 12 10 ~@8]"] }), 4)
  .sound("dantranh").velocity("[1 .6 .7 .9 .6 .7 1 .6]*2").hpf(700).gain(3.2).pan(0.62)).room(0.25);

// The lead: the same bend in every layer, so the wall seems to be plucked. It sings where the zither
// sang before; the octave above is only a shine
const lead = arena(bend(stack(
  tune.sound("supersaw").unison(7).detune(0.18).spread(1),
  tune.transpose(12).sound("supersaw").unison(5).detune(0.2).spread(1).velocity(0.4),
), 4, 0.045).adsr(0.002, 0.18, 0.72, 0.05).gate(0.9).distort(0.4).hpf(480).lpf(9500).gain(0.9).duck(0.35, 0.1)
  .delay(0.1).delaysync(3 / 16).delayfeedback(0.25)).room(0.2).during(drops);
// A second voice above it: hummed the second time the zither sings, out loud in the second drop
const second = at(per("~", {
  8: ["[~@4 11@6 ~@6]", "[~@4 13@4 ~@8]", "[~@8 13@4 12@4]", "~"],
  36: ["[~@4 11@6 ~@6]", "[~@4 13@4 ~@8]", "[~@8 13@4 12@4]", "[11@6 12@2 ~@8]", "[~@4 11@6 ~@6]", "[~@4 13@4 ~@8]", "[~@8 13@4 12@4]", "[12@6 10@2 ~@8]"],
}), 4);
const above = arena(second.sound("supersaw").unison(3).detune(0.1).spread(0.9)
  .adsr(0.03, 0.2, 0.7, 0.2).hpf(500).lpf(7000).vib(5, 0.1).gain(0.42).duck(0.4, 0.12)).room(0.35).during("36-44");
const hum = arena(second.sound("triangle").adsr(0.08, 0.2, 0.8, 0.4).vib(5, 0.12).hpf(400).gain(0.13)).room(0.5).during("8-12");

// Chords: wide and slow while the zither sings, then thrown out of the way by every kick
const driven = (p) => arena(p.sound("supersaw").unison(7).detune(0.23).spread(1).distort(0.5));
const pad = arena(chords.sound("supersaw").unison(5).detune(0.16).spread(1).adsr(0.12, 0.3, 0.9, 0.3).hpf(220)
  .lpf(per(800, { 0: [450, 500, 600, 700, 800, 1000, 1400, 1900, 1400, 1700, 2000, 2300, 2300, 2700, 3300, 4200], 24: [900, 900, 1100, 1300, 1500, 1500, 1200, 1000, 1400, 2000, 3000, 4200] }))
  .accent(per(1, { 0: [0.4, 0.45, 0.55, 0.65], 24: [0.4, 0.4, 0.5, 0.5, 0.65, 0.7, 0.7, 0.6, 0.8, 0.9] })).gain(0.27)).room(0.3).during(quiet);
const chopped = "[x@2 x@2 x@3 x@3 x@2 x@4]!3 [x@3 x@3 x@2 ~@8]", threes = "[x@3 x@3 x@2 x@3 x@3 x@2]!3 [x@3 x@3 x@2 ~@8]";
const wall = stack(driven(chords.struct(`<${chopped}>`)).during("16-24"), driven(chords.struct(`<${threes}>`)).during("36-44"))
  .adsr(0.003, 0.2, 0.8, 0.04).gate(0.9).hpf(560).lpf(10000).gain(0.5).duck(0.8, 0.15);
const haze = arena(chords.sound("supersaw").unison(5).detune(0.3).spread(1).adsr(0.02, 0.2, 1, 0.05).hpf(1500).lpf(13000).gain(0.42)
  .duck(0.85, 0.2)).room(0.2).during(drops);

// Low end: one long note a bar that breathes with the kick, and the answer in the half bar the tune leaves free
const sub = roots.struct("<[x@16]!3 [x@8 ~@8]>").sound("sine").shape(0.2).adsr(0.004, 0.1, 1, 0.03).gate(0.99).gain(0.8).duck(0.9, 0.17).during(drops);
const running = (p) => p.sound("sawtooth").unison(3).detune(0.15).spread(0.3).ftype("ladder").drive(1.4).adsr(0.003, 0.1, 0.7, 0.03).gate(0.85).hpf(80);
const drive = stack(
  running(roots.transpose(12).struct("<[~ x x x]*4 [~ x x x]*4 [~ x x x]*4 [[~ x x x]*2 ~@2]>")).lpf(450).lpenv(1.8).lpdecay(0.08).gain(0.62).during(drops),
  running(roots.transpose(12).struct("[~ x x x]*4")).lpf(per(200, { 0: [160, 200, 260, 340] })).gain(per(0.2, { 0: [0.13, 0.16, 0.19, 0.22] })).during("0-4"),
).duck(0.8, 0.13);
const answers = ["[~@8 3 3 5@2 7 5 3 2]", "[~@8 4 4 6@2 [8 8 8 8 10 10 11 11]@4]", "[~@8 3 3 5@2 7 7 10 10]"];
const answer = arena(bend(at(per("~", { 19: [answers[0]], 23: [answers[1]], 39: [answers[1]], 43: [answers[2]] }), 2).sound("sawtooth").unison(3).detune(0.2)
  .spread(0.6), 5, 0.04).ftype("ladder").drive(1.8).adsr(0.002, 0.14, 0.6, 0.03).gate(0.85).hpf(110).lpf(2600).lpenv(1.5).lpdecay(0.1)
  .gain(1).duck(0.4, 0.08)).room(0.14);
const under = roots.transpose(12).sound("triangle").adsr(0.05, 0.2, 0.9, 0.2).lpf(400)
  .gain(per(0.45, { 12: [0.45, 0.4, 0.3, 0.2], 32: [0.45, 0.4, 0.3, 0.2] })).during("4-15.75 24-35.5");
const floor = at("0", 1).sound("sine").shape(0.2).adsr(0.004, 1.7, 0, 0.3).gain(0.55).during("44-45");

// Drums
const kick = stack(
  sound("kick*4").gain(0.42).shape(0.28).transient(0.4), sound("bd:6*4").lpf(110).gain(0.2),
).during("16-23.75 36-43.75 44-44.2");
// Soft in the intro; in the builds it loses its low end, so that the drop can bring it back
const thud = stack(sound("kick*4").lpf(per(200, { 0: [120, 160, 220, 300] })).gain(0.28).during("0-4"),
  sound("kick*4").hpf(per(150, { 12: [130, 180, 260], 32: [130, 180, 260] })).lpf(2500).gain(0.3).during("12-15 32-35"));
const clap = arena(stack(
  sound("~ cp ~ cp:1").hpf(420).gain(0.85), sound("~ sd:4 ~ sd:4").hpf(200).gain(0.4),
)).room(0.16).during("16-23.5 36-43.5");
const open = sound("[~ ~ oh:2 ~]*4").cut(1).hpf(3500).gain(2).pan(0.54).during("16-23.75 36-43.75");
const ticks = sound("hh:3*16").velocity("[.4 .7 .3 .8]*4").accent(rand.seed(4).range(0.75, 1)).hpf(5000)
  .gain(per(1.9, { 0: [0.3, 0.4, 0.55, 0.7], 12: [0.4, 0.6, 0.8] })).pan(0.4).during("0-4 12-15 18-23.75 36-43.75");
const ride = sound("rd*8").velocity("[1 .6]*4").hpf(4500).gain(1).pan(0.6).during("20-23.75 36-43.75");
const pulse = arena(sound("cp*4").hpf(700).gain(per(0, { 10: [0.08, 0.12, 0.16, 0.2, 0.26], 32: [0.16, 0.22, 0.28] }))).room(0.25).during("10-15 32-35");
const roll = arena(sound(per("~", { 13: ["sd:1*4", "sd:1*8", "[sd:1*8 sd:1*8 sd:1*16 ~]"], 33: ["sd:1*8", "sd:1*8", "[sd:1*8 sd:1*16 ~ ~]"] }))
  .velocity(per(1, { 13: ["[.25 .3 .35 .4]", "[.4 .5 .6 .7]", "[.7 .85 1 1]"], 33: ["[.3 .35 .4 .45]", "[.5 .6 .7 .8]", "[.85 1 1 1]"] })).hpf(260).gain(0.42)).room(0.15);
const fill = arena(sound("[~@12 sd:4 ~ sd:4 sd:4]").hpf(200).gain(0.5)).room(0.18).during("19-20 23-24 39-40 43-44");

// Lift and hits
const wind = sound("pink*16").gate(1.2).hpf(per(300, { 8: [300, 400, 400, 500, 600, 900, 1600, 3000], 30: [300, 400, 600, 1000, 1800, 3000] }))
  .velocity(per(0.1, { 4: [0.1, 0.1, 0.12, 0.12, 0.12, 0.15, 0.18, 0.22, 0.28, 0.35, 0.6, "[1 1 1 0]"], 30: [0.15, 0.2, 0.3, 0.4, 0.65, "[1 1 0 0]"] })).gain(0.6).during("0-16 24-36");
const riser = (bars, seconds) => at("4", 4).sound("supersaw").unison(3).detune(0.15).spread(0.8).penv(-24).pattack(seconds).pdecay(0.01).psustain(1).pcurve(1)
  .adsr(1.2, 0.1, 1, 0.05).gate(bars).hpf(400).lpf(7000).gain(0.22);
const rise = arena(stack(riser(1.85, 3.4).during("14-15"), riser(1.45, 2.7).during("34-35"))).room(0.2);
const crash = arena(sound("cr:1").hpf(500).gain(0.9)).room(0.22).during("16-17 20-21 24-25 36-37 40-41 44-45");
const boom = sound("kick").speed(0.6).lpf(120).gain(0.4).during("4-5 24-25");
const last = arena(stack(
  chords.sound("supersaw").unison(7).detune(0.2).spread(1).adsr(0.003, 1.4, 0, 0.3).hpf(320).lpf(6500).gain(0.36),
  bend(at("[7,14]", 4).sound("dantranh"), 3, 0.09).gate(1.7).gain(0.9),
)).room(0.32).during("44-45");

export default song({
  title: "Festival house with a zither, full length", bpm: 128, bars: BARS, seed: 131, loop: false, tail: 2.2,
  master: { gain: 1, ceiling: -2.8, compressor: { threshold: -13, ratio: 3, attack: 0.012, release: 0.09 } },
}, { kick, solo, body, edge, climb, roller, lead, above, hum, pad, wall, haze, sub, drive, answer, under, floor, clap, open, ticks, ride,
  thud, pulse, roll, fill, wind, rise, crash, boom, last });
