// Dark and slow to open. 118 bpm, E phrygian, every note from one scale.
// The idea: a piano heard through a wall, with a party of machines behind it. The wall comes down little by
// little, and when the piano is finally heard whole, the low end arrives and swallows it.
// Bars 0-12: one two-bar riff that never stops; its filter opens bar by bar, a kick thuds next door from bar
// 4 and hats seep in from 8; the last beat is empty. 12-20: drop, four on the floor, the riff cut short and
// the bass answering every fourth bar. 20-22: back behind the wall. 22-28: second drop, broken kick and half
// the snares, the riff in pieces; the straight kick returns at 26. 28-30: the piano alone, in the same room
// as you. 63 seconds with the tail.
// @sections intro 0-8, build 8-12, drop 12-20, break 20-22, drop 22-28, outro 28-30
// @changes 4, 11.75, 21.75, 26
// @stems drums thud kick snare hats shaker ticks air crash, bass sub reese answer, melody muffled left riff ghost choir near nearLeft
import { degree, rand, song, sound, stack } from "walzerjs";

const BARS = 30;
// One value per bar: each list starts at the bar it is filed under, `rest` fills the others
const per = (rest, lists) => {
  const cells = Array(BARS).fill(rest);
  for (const [bar, list] of Object.entries(lists)) cells.splice(+bar, list.length, ...list);
  return `<${cells.join(" ")}>`;
};
const at = (steps, octave) => degree(steps).scale(`E${octave}:phrygian`); // 0 is the E of that octave
const drops = "12-19.75 22-28";
const room = (p) => p.bus(2).roomsize(1.8).roomlp(2600).roompredelay(0.02);
const deep = (p) => p.bus(3).roomsize(4).roomlp(1800).roompredelay(0.04);

// E E C F, one to a bar
const roots = at("<0 0 5 1>", 1);
const chords = at("<[0,2,4,7] [0,2,4,6] [0,2,5,7] [1,3,5,7]>", 3);

// The riff: 3-3-2, falling to the note a half step over home
const whole = ["[4@3 2@3 1@2 0@3 4@3 2@2]", "[4@3 5@3 4@2 1@6 ~@2]", "[4@3 2@3 1@2 0@3 4@3 2@2]", "[4@3 5@3 7@2 5@6 ~@2]"];
const cut = [whole[0], whole[1], whole[2], "[4@3 5@3 7@2 ~@8]"];
const pieces = ["[4 ~ 4 2 ~ 2 1 ~ 0 ~ 0 4 ~ 4 2 ~]", "[4 ~ 4 5 ~ 5 4 ~ 1 ~ ~ 1 ~@4]", "[4 ~ 4 2 ~ 2 1 ~ 0 ~ 0 4 ~ 4 2 ~]", "[4 ~ 4 5 ~ 5 7 ~ ~@8]"];
const piano = (p) => p.sound("uprightpiano");

// Through the wall: only the lows at first, and a room around them that gets smaller
const wallTop = per(500, { 0: [260, 290, 330, 380, 440, 520, 640, 800, 1050, 1450, 2100, "[3000 3400 3800 4200]"], 20: [600, 320] });
const muffled = deep(piano(at(per("~", { 0: [...whole, ...whole, ...whole.slice(0, 3), "[4@3 5@3 7@2 5@4 ~@4]"], 20: ["[4@3 2@3 1@2 0@3 4@3 2@2]", "[4@3 5@3 4@2 1@4 ~@4]"] }), 3))
  .lpf(wallTop).gain(per(1, { 0: [0.9, 0.95, 1, 1.05, 1.15, 1.25, 1.35, 1.5, 1.65, 1.8, 1.95, 2.1], 20: [1.1, 1.2] }))).room(per(0.3, { 0: [0.5, 0.5, 0.45, 0.45, 0.4, 0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1], 20: [0.4, 0.5] }));
const left = deep(piano(roots.transpose(12)).gate(1.1).lpf(wallTop).gain(1.9)).room(0.25).during("0-11.75 20-21.75");

// In the drops the machine holds the strings: short, driven, and thrown back by a delay
const held = at(per("~", { 12: [...cut, ...cut], 22: [...pieces, whole[0], cut[3]] }), 3);
const riff = room(piano(held).gate(0.75).release(0.04).distort(1.8).hpf(280).lpf(per(2600, { 12: [2800, 2800, 3000, 3000, 3300, 3300, 3700, 3700], 26: [4300, 4300] }))
  .gain(0.8).duck(0.35, 0.1).delay(0.22).delaysync(3 / 16).delayfeedback(0.45)).room(0.14);
// Its shadow: the same notes, an octave down, as a dull synth
const ghost = held.transpose(-12).sound("sawtooth").unison(3).detune(0.1).spread(0.25).ftype("ladder").drive(1.4).adsr(0.004, 0.16, 0.35, 0.05).gate(0.8)
  .hpf(110).lpf(520).lpenv(1.6).lpdecay(0.12).gain(0.5).duck(0.6, 0.13);
const choir = deep(chords.sound("sawtooth").unison(5).detune(0.12).spread(0.4).adsr(0.5, 0.4, 0.9, 0.6).hpf(180)
  .lpf(per(500, { 4: [220, 260, 320, 400, 480, 580, 700, 850], 12: [650, 650, 700, 700, 800, 800, 900, 900], 22: [800, 800, 900, 900, 1200, 1200] })).gain(0.16).duck(0.6, 0.18))
  .room(0.35).during(`4-11.75 ${drops}`);

// Low end
const sub = stack(
  roots.struct("<[x@16]!3 [x@8 ~@8]>").during("12-19.75"),
  roots.struct("<[x@6 x@4 x@6]!3 [x@8 ~@8]>").during("22-28"),
).sound("sine").shape(0.25).adsr(0.006, 0.1, 1, 0.04).gate(0.98).gain(0.95).duck(0.85, 0.17);
const reese = stack(
  roots.transpose(12).struct("<[~ x x x]*4 [~ x x x]*4 [~ x x x]*4 [[~ x x x]*2 ~@2]>").during("12-19.75 26-28"),
  roots.transpose(12).struct("<[~ ~ x x ~ x ~ x ~ ~ x x ~ x x ~]!3 [~ ~ x x ~ x ~ x ~@8]>").during("22-26"),
).sound("sawtooth").unison(3).detune(0.2).spread(0.2).ftype("ladder").drive(1.5).adsr(0.004, 0.12, 0.6, 0.04).gate(0.85)
  .hpf(70).lpf(per(300, { 12: [240, 260, 280, 300, 320, 340, 370, 400], 22: [340, 340, 360, 360, 460, 460] })).lpenv(1.4).lpdecay(0.09).gain(0.6).duck(0.7, 0.13);
const answer = room(at(per("~", { 15: ["[~@8 5 4 2 1@2 0@3]"], 19: ["[~@8 5 4 2 1@3 ~@2]"], 25: ["[~@8 1 1 2 1@2 0@3]"], 27: ["[~@8 5 5 4 2 1 1 0@2]"] }), 2)
  .sound("sawtooth").unison(3).detune(0.22).spread(0.3).ftype("ladder").drive(2).adsr(0.003, 0.16, 0.6, 0.04).gate(0.88).hpf(70).lpf(1100).lpenv(1.6).lpdecay(0.12)
  .gain(0.95).duck(0.3, 0.08)).room(0.12);

// Drums: next door first, then here
const thud = stack(sound("kick*4").lpf(per(90, { 4: [70, 75, 80, 85, 95, 110, 130, 160] })).gain(per(0.3, { 4: [0.08, 0.11, 0.14, 0.17, 0.2, 0.22, 0.24, 0.22] })).during("4-11.75"));
const kick = stack(
  stack(sound("kick*4").gain(0.42).shape(0.25).transient(0.2), sound("bd:6*4").lpf(100).gain(0.22)).during("12-19.75 26-27.75"),
  stack(sound("[kick ~ ~ ~ ~ ~ kick ~ ~ ~ kick ~ ~ ~ ~ ~]").gain(0.42).shape(0.25).transient(0.2), sound("[bd:6 ~ ~ ~ ~ ~ bd:6 ~ ~ ~ bd:6 ~ ~ ~ ~ ~]").lpf(100).gain(0.22)).during("22-26"),
);
const snare = room(stack(
  stack(sound("~ cp ~ cp:1").hpf(300).lpf(4500).gain(0.5), sound("~ sd:4 ~ sd:4").hpf(160).lpf(3500).gain(0.35)).during("12-19.5 26-27.75"),
  stack(sound("~ ~ cp ~").hpf(300).lpf(4500).gain(0.6), sound("~ ~ sd:0 ~").hpf(150).lpf(3800).gain(0.5)).during("22-26"),
)).room(0.25);
const hats = sound("[~ ~ hh:3 ~]*4").hpf(3000).lpf(per(7000, { 8: [1800, 2600, 3600, 5000] })).gain(per(1, { 8: [0.4, 0.6, 0.8, 0.9], 12: [1.1, 1.1, 1.1, 1.1, 1.3, 1.3, 1.3, 1.3], 22: [0.8, 0.8, 0.8, 0.8, 1.4, 1.4] })).pan(0.53).during("8-11.75 12-19.75 22-27.75");
const shaker = sound("hh:3*16").velocity("[.35 .6 .3 .7]*4").accent(rand.seed(5).range(0.7, 1)).hpf(4500).lpf(8000).gain(0.7).pan(0.44).during("16-19.75 24-27.75");
const ticks = room(sound("[~@3 rim ~@6 rim ~@3 rim ~]").hpf(500).lpf(4000).gain(0.3).pan(0.4)).room(0.3).during("16-19.75 22-26");
const air = sound("pink*8").gate(1.15).lpf(per(400, { 0: [300, 320, 350, 400, 450, 500, 600, 750, 950, 1300, 1900, 3000], 20: [500, 900], 28: [2500, 2500] })).hpf(120)
  .gain(per(0.1, { 0: [0.16, 0.16, 0.16, 0.16, 0.16, 0.17, 0.18, 0.2, 0.22, 0.26, 0.32, "[.4 .45 .5 0]"], 20: [0.18, "[.2 .3 .4 0]"], 28: [0.05, 0.03] })).postgain(2.5).during("0-12 20-22 28-30");
const crash = deep(sound("cr:1").hpf(350).lpf(5000).gain(0.7)).room(0.35).during("12-13 22-23 28-29");

// No wall left
const near = room(piano(at("<~!28 [4@3 2@3 1@2 0@3 4@3 2@2] [1@4 0@12]>", 3)).gate(1.2).hpf(60).gain(1.8)).room(0.12).during("28-30");
const nearLeft = room(piano(at("<~!28 0 0>", 2)).gate(1.3).gain(1.7)).room(0.12).during("28-30");

export default song({
  title: "A piano behind the wall", bpm: 118, bars: BARS, seed: 151, loop: false, tail: 2,
  master: { gain: 1.3, ceiling: -2.8, compressor: { threshold: -14, ratio: 2.5, attack: 0.02, release: 0.12 } },
}, { thud, kick, snare, hats, shaker, ticks, air, crash, sub, reese, answer, muffled, left, riff, ghost, choir, near, nearLeft });
