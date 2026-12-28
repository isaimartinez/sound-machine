// Practice, round 1. 117 bpm, F sharp minor. The same bowed vibraphone, the same wall and the same idea as A, taken past its edge.
// 0-7: it starts almost buried and opens for seven bars. 7: everything goes; one bowed note is left alone for a bar.
// 8: the floor, in the dark. One bass note for two bars, that slides to the next; the harmony stays where it is.
// 11-13: one slow wave opens and shuts over it. No clap: a low rim, a small tick and the kick, the same bar all along.
// @type track
// @sections intro 0-7, break 7-8, drop 8-14
// @changes 11, 13
// @stems drums kick rim tick breath rush, bass sub line, melody wall bowed harp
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
const deep = (p) => p.bus(3).roomsize(6).roomlp(1600).roompredelay(0.05);

const wall = deep(glide(stack(
  at("[0,2,4,6]", 3).struct("x").sound("supersaw").unison(7).detune(0.14).spread(0.2),
  at("[0,4]", 2).struct("x").sound("sawtooth").unison(3).detune(0.1).spread(0.1).velocity(0.8),
).adsr(0.05, 0.3, 1, 0.3).gate(1).hpf(110).drive(1.4)
  .gain(per([0.3, 0.31, 0.32, 0.34, 0.36, 0.38, 0.4, 0, ...Array(6).fill(0.8)])).duck(0.9, 0.36), 150, 7000, 7, [], [300, 240, 250, 270, 420, 2600, 420])).room(0.2).during("0-7 8-14");
const bowed = deep(at(per(["4", "4", "[4@8 2@8]", "2", "[2@8 3@8]", "3", "[3@8 4@8]", "4", "~", "4", "[~@8 2@8]", "4", "[4@8 5@8]", "[4@12 ~@4]"]), 4)
  .sound("vibraphone_bowed").attack(0.15).gate(1.15).release(1.4).lpf(per([...opening(330, 4500, 7), 1500, 700, 700, 800, 1000, 1600, 900])).gain(per([0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 1.3, 0.8, 0.8, 0.8, 0.9, 0.9, 0.9])).duck(0.5, 0.25)).room(0.6).during("0-14");
// The harp only answers, at the end of every second bar
const harp = deep(at("<[~] [~@8 4@2 2@2 0@4]>", 3).sound("folkharp").release(0.3).lpf(1100).gain(0.9).delay(0.4).delaysync(3 / 16).delayfeedback(0.6)).room(0.5).during("0-7 8-14");

// Two bars a note. The slide is the only movement
const notes = at(per([...Array(8).fill("~"), "0", "[0@12 2@4]", "-1", "-1", "2", "[2@8 0@8]"]), 1);
const bends = per([...Array(10).fill(0), 5, 0, -5, 0]);
const sung = (p) => p.adsr(0.02, 0.1, 1, 0.08).gate(1.02).penv(bends).pattack(0.18).pdecay(0.01).psustain(1);
const sub = sung(notes.sound("sine").shape(0.35)).gain(1.3).duck(0.7, 0.2).during("8-14");
const line = sung(notes.transpose(12).sound("sawtooth").unison(3).detune(0.1).spread(0.1)).ftype("ladder").drive(2.2).hpf(75)
  .lpf(per([...Array(8).fill(200), 190, 200, 220, 300, 440, 260])).gain(0.55).duck(0.75, 0.22).during("8-14");

const kick = stack(sound("kick*4").gain(0.5).shape(0.4).transient(0.05).lpf(1400), sound("bd:6*4").lpf(90).gain(0.28)).during("8-14");
const rim = sound("[~ ~ ~ rim ~ ~ rim ~ ~ ~ ~ rim ~ ~ rim ~]").hpf(250).lpf(3500).gain(0.7).pan(0.42).bus(2).roomsize(3).roomlp(1500).room(0.5).during("8-14");
const tick = stack(sound("[~ ~ hh:3 ~]*4").pan(0.08), sound("[~@3 hh:3 ~@3 hh:3]*2").pan(0.92).velocity(0.6).nudge(0.017)).hpf(3000).lpf(9000).gain(2.2).during("8-14");
const breath = sound("pink*8").gate(1.2).hpf(200).lpf(per([...opening(300, 5000, 7), 500, ...Array(6).fill(800)])).velocity(rand.seed(4).range(0.6, 1)).gain(0.6).during("0-7 8-14");
const rush = sound("pink*16").gate(1.2).hpf("<200!5 300 [500 900 1600 2600]>").lpf(6000).velocity("<0!5 .15 [.3 .45 .65 .9]>").gain(0.8).during("5-7");

export default song({
  title: "Practice 1 B", bpm: 117, bars: BARS, seed: 32, loop: false, tail: 1.2,
  master: { gain: 1, ceiling: -2.8, compressor: { threshold: -14, ratio: 2.5, attack: 0.02, release: 0.14 } },
}, { kick, rim, tick, breath, rush, sub, line, wall, bowed, harp });
