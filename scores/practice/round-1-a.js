// Practice, round 1. 117 bpm, F sharp minor. What is practised: how a dark piece opens, and how the floor arrives when the light goes out.
// 0-8: a bowed vibraphone and a wall of chords behind a filter that opens; no low end. 8: the bass comes in and the filter shuts at once.
// 11: it opens again, half as far, with the bass under it. The percussion repeats one bar; only the tones change.
// @type track
// @sections intro 0-8, drop 8-14
// @changes 7.75, 11
// @stems drums kick clap ticks breath, bass sub line, melody wall bowed harp
import { degree, rand, song, sound, stack } from "walzerjs";

const BARS = 14;
const at = (steps, octave) => degree(steps).scale(`F#${octave}:minor`); // 0 is the F sharp of that octave
const per = (cells) => `<${cells.join(" ")}>`;
const opening = (from, to, bars) => Array.from({ length: bars }, (_, b) =>
  `[${[0, 1, 2, 3].map((q) => Math.round(from * (to / from) ** ((b * 4 + q) / (bars * 4 - 1)))).join(" ")}]`);
// A held chord takes its filter when it starts, so each one also opens by itself as far as the next one starts
const glide = (p, from, to, bars, before, after) => {
  const climb = Math.log2(to / from) / bars;
  return p.lpf(per([...before, ...Array.from({ length: bars }, (_, b) => Math.round(from * 2 ** (climb * b))), ...after]))
    .lpenv(per([...before.map(() => 0), ...Array(bars).fill(climb), ...after.map(() => 0)])).lpattack(240 / 117).lpdecay(0.1).lpsustain(1);
};
const deep = (p) => p.bus(3).roomsize(4.5).roomlp(2000).roompredelay(0.03);
const cycle = (four) => per(Array.from({ length: BARS }, (_, b) => four[b % 4])); // bar 8 starts the round of four again

const light = per([...opening(190, 5600, 8), 420, 440, 480, ...opening(600, 2000, 3)]);
const chords = cycle(["[0,2,4,6]", "[0,3,5,7]", "[1,3,6,8]", "[2,4,6,7]"]);
const wall = deep(glide(stack(
  at(chords, 3).struct("x").sound("supersaw").unison(5).detune(0.12).spread(0.3),
  at(cycle([0, 3, 1, 2]), 3).struct("x").sound("triangle").velocity(0.9),
).adsr(0.2, 0.3, 1, 0.35).gate(1).hpf(150)
  .gain(per([0.28, 0.3, 0.32, 0.34, 0.36, 0.38, 0.4, 0.42, ...Array(6).fill(0.55)])).duck(0.9, 0.3), 160, 6000, 8, [], [420, 440, 480, 640, 1000, 1700])).room(0.25).during("0-7.75 8-14");
const bowed = deep(at(per(["4", "4", "[4@8 2@8]", "3", "[3@10 1@6]", "2", "[2@8 3@8]", "[4@12 ~@4]", "~", "4", "[3@8 1@8]", "4", "[5@8 4@8]", "[4@12 ~@4]"]), 4)
  .sound("vibraphone_bowed").attack(0.12).gate(1.1).release(0.9).lpf(per([...opening(290, 5000, 8), 900, 900, 1000, ...opening(1000, 2200, 3)])).gain(0.9).duck(0.4, 0.2)).room(0.5).during("0-14");
// A low harp, plucked and stopped: the same rhythm in every bar
const harp = deep(at(cycle(["[~@2 4@4 0@4 4@2 2@2 4@2]", "[~@2 5@4 0@4 5@2 3@2 5@2]", "[~@2 3@4 1@4 3@2 6@2 3@2]", "[~@2 4@4 2@4 4@2 6@2 4@2]"]), 3)
  .sound("folkharp").release(0.12).lpf(light).gain(per([0, 0, 0, 0.5, 0.6, 0.7, 0.8, 0.8, 0.8, 0.8, 0.9, 0.9, 0.9, 0.9])).delay(0.2).delaysync(3 / 16).delayfeedback(0.4).duck(0.4, 0.12)).room(0.25).during("3-7.75 8-14");

const notes = at(per([...Array(8).fill("~"), "[0@12 2@4]", "3", "-1", "[2@10 1@6]", "[0@12 2@4]", "[3@10 4@6]"]), 1);
const sung = (p) => p.adsr(0.012, 0.1, 1, 0.06).gate(1.01);
const sub = sung(notes.sound("sine").shape(0.25)).gain(1.05).duck(0.55, 0.14).during("8-14");
const line = sung(notes.transpose(12).sound("sawtooth").unison(3).detune(0.08).spread(0.1)).ftype("ladder").drive(1.5).hpf(75)
  .lpf(per([...Array(8).fill(300), 260, 270, 300, 380, 460, 540])).gain(0.5).duck(0.6, 0.15).during("8-14");

const kick = stack(sound("kick*4").gain(0.46).shape(0.3).transient(0.15), sound("bd:6*4").lpf(100).gain(0.2)).during("8-14");
const clap = sound("~ cp ~ cp").hpf(300).lpf(2400).gain(0.3).bus(2).roomsize(1.8).roomlp(2500).room(0.3).during("8-14");
// Two hands far apart, the same bar all along
const ticks = stack(sound("[~ ~ hh:3 ~]*4").pan(0.08), sound("[~@12 hh:3 ~ ~ hh:3]").pan(0.92), sound("[~@3 hh:3 ~@3 hh:3]*2").pan(0.92).velocity(0.6).nudge(0.017)).hpf(2500).lpf(11000).gain(2.8).during("8-14");
const breath = sound("pink*8").gate(1.2).hpf(400).lpf(per([...opening(400, 4000, 8), ...Array(6).fill(1500)])).velocity(rand.seed(4).range(0.7, 1)).gain(0.5).during("0-7.75 8-14");

export default song({
  title: "Practice 1 A", bpm: 117, bars: BARS, seed: 31, loop: false, tail: 1.2,
  master: { gain: 1, ceiling: -2.8, compressor: { threshold: -14, ratio: 2.5, attack: 0.02, release: 0.14 } },
}, { kick, clap, ticks, breath, sub, line, wall, bowed, harp });
