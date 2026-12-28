// Practice, round 9: three ways of giving the drop of round 8 more movement. This one: the chords move, in three layers: a wall that swells after each kick, a filter that goes like a wave and short chords.
// 0-3.5: the end of the break, the same in all of them. 3.5: half a bar of nothing. 4-12: the drop, with the same chords, tune and low bass.
// @type track
// @sections break 0-4, drop 4-12
// @changes 3.5, 8
// @stems drums kick clap ticks breath, bass sub line, melody wall wave stabs bowed voice halo harp
import { degree, rand, song, sound, stack } from "walzerjs";

const BARS = 12;
const at = (steps, octave) => degree(steps).scale(`F#${octave}:minor`);
const per = (cells) => {
  if (cells.length !== BARS) throw new Error(`${cells.length} bars, and not ${BARS}: ${cells.join(" ")}`);
  return `<${cells.join(" ")}>`;
};
const same = (value, bars) => Array(bars).fill(value);
const opening = (from, to, bars) => Array.from({ length: bars }, (_, b) =>
  `[${[0, 1, 2, 3].map((q) => Math.round(from * (to / from) ** ((b * 4 + q) / (bars * 4 - 1)))).join(" ")}]`);
const climb = (from, to, bars) => Array.from({ length: bars }, (_, b) => [Math.round(from * 2 ** ((Math.log2(to / from) / bars) * b)), Math.log2(to / from) / bars]);
const glide = (p, cells) => p.lpf(per(cells.map((c) => c[0]))).lpenv(per(cells.map((c) => c[1]))).lpattack(240 / 117).lpdecay(0.1).lpsustain(1);
const deep = (p) => p.bus(3).roomsize(4.5).roomlp(2000).roompredelay(0.03);

const four = ["[0,2,4,6]", "[0,3,5,7]", "[1,3,6,8]", "[2,4,6,7]"];
const chords = at(per(["[0,3,5,7]", "[0,3,5,7]", "[1,3,6,8]", "[1,4,6,7]", ...four, ...four]), 3);
const under = at(per([3, 3, 1, 1, 0, 3, 1, 2, 0, 3, 1, 2]), 3);
const whole = per([...same("x", 3), "[x ~]", ...same("x", 8)]);
const tune = per(["5", "[3@8 5@8]", "[3@8 1@8]", "[1@8 ~@8]", "[4@8 6@8]", "[5@12 3@4]", "[3@8 4@8]", "[2@8 4@8]", "[4@6 6@10]", "[7@8 5@8]", "[6@8 3@8]", "[4@8 2@8]"]);
const bowed = deep(at(tune, 4).sound("vibraphone_bowed").attack(0.12).gate(1.1).release(0.9).lpf(per([...opening(3000, 5000, 4), ...opening(3000, 6000, 8)]))
  .gain(per([3.4, 3.4, 4, 4, ...same(3.5, 8)])).duck(0.4, 0.2)).room(0.5).during("0-3.5 4-12");
const voice = deep(at(tune, 4).sound("triangle").unison(2).detune(0.07).adsr(0.05, 0.2, 0.85, 0.25).gate(0.98).lpf(per([...opening(2000, 3500, 4), ...opening(2600, 6500, 8)]))
  .gain(per([...same(0.3, 4), ...same(0.95, 8)])).duck(0.35, 0.15)).room(0.4).during("0-3.5 4-12");
const halo = deep(at(tune, 5).sound("sine").adsr(0.08, 0.2, 0.8, 0.4).gate(1).gain(0.14).duck(0.5, 0.2)).room(0.6).during("8-12");
const plucks = ["[~@2 4@4 0@4 4@2 2@2 4@2]", "[~@2 5@4 0@4 5@2 3@2 5@2]", "[~@2 3@4 1@4 3@2 6@2 3@2]", "[~@2 4@4 2@4 4@2 6@2 4@2]"];
const harp = deep(at(per(["[~@2 0@4 3@4 5@2 3@4]", "[~@2 0@4 3@4 5@2 3@4]", "[~@2 -1@4 3@4 6@2 3@4]", "[~@2 1@4 4@4 ~@6]", ...plucks, ...plucks]), 3)
  .sound("folkharp").release(per([...same(0.6, 4), ...same(0.12, 8)])).lpf(per([...opening(3500, 5500, 4), ...opening(2500, 6500, 8)])).gain(per([...same(2.1, 4), ...same(2.2, 8)]))
  .delay(0.2).delaysync(3 / 16).delayfeedback(0.4).duck(0.4, 0.12)).room(0.25).during("0-3.5 4-12");
const breath = sound("pink*8").gate(1.2).hpf(400).lpf(per([...opening(1600, 5000, 4), ...opening(2200, 5000, 8)])).velocity(rand.seed(4).range(0.7, 1)).gain(0.5).during("0-3.5 4-12");

const notes = at(per([...same("~", 4), "[0@4 4@4 2@8]", "[3@4 5@4 4@8]", "[-1@4 3@4 1@8]", "[2@8 1@8]", "[0@6 4@6 2@4]", "[3@6 5@6 4@4]", "[-1@6 3@6 1@4]", "[2@6 4@6 1@4]"]), 1);
const sung = (p) => p.adsr(0.012, 0.1, 1, 0.06).gate(1.01);
const sub = sung(notes.sound("sine").shape(0.25)).gain(1.2).duck(0.9, 0.3).during("4-12");
const wall = deep(glide(stack(
  chords.struct(whole).sound("supersaw").unison(5).detune(0.12).spread(0.3),
  under.struct(whole).sound("triangle").velocity(0.9),
).adsr(0.2, 0.3, 1, 0.35).gate(1).hpf(150).gain(per([0.26, 0.32, 0.38, 0.42, ...same(0.42, 8)])).duck(0.9, 0.42), [...climb(870, 3800, 4), ...climb(900, 2600, 8)])).room(0.25).during("0-3.5 4-12");
// A filter that goes up and down like a wave, twice in a bar, wide around the wall
const wave = deep(chords.struct("x*16").sound("sawtooth").unison(5).detune(0.16).spread(0.9).adsr(0.012, 0.05, 1, 0.05).gate(1.05).hpf(260)
  .lpf(per([...same(400, 4), ...same("[500 700 1050 1600 2300 1700 1100 700 500 800 1300 2100 3200 2300 1400 800]", 4), ...same("[700 1000 1500 2300 3400 2500 1600 1000 700 1200 2000 3200 5000 3500 2000 1100]", 4)]))
  .gain(0.62).duck(0.85, 0.2)).room(0.25).during("4-12");
// Short chords inside, off the kick
const stabs = deep(chords.struct(per([...same("~", 4), ...same("[~ ~ ~ x ~ ~ x ~ ~ x ~ ~ x ~ ~ ~]", 4), ...same("[~ ~ ~ x ~ ~ x ~ ~ x ~ ~ x ~ x x]", 4)])).sound("sawtooth").unison(3).detune(0.1).spread(0.6)
  .adsr(0.003, 0.13, 0.05, 0.08).gate(0.8).hpf(300).lpf(per([...same(2000, 4), ...opening(2200, 6000, 8)])).gain(1.15).duck(0.2, 0.06).delay(0.25).delaysync(3 / 16).delayfeedback(0.35)).room(0.3).during("4-12");
const line = sung(notes.transpose(12).sound("sawtooth").unison(3).detune(0.08).spread(0.1)).ftype("ladder").drive(1.5).hpf(75)
  .lpf(per([...same(300, 4), 620, 660, 700, 740, 800, 860, 920, 980])).gain(0.62).duck(0.9, 0.28).during("4-12");
const kick = stack(sound("kick*4").gain(0.46).shape(0.3).transient(0.15), sound("bd:6*4").lpf(100).gain(0.2)).during("4-7.75 8-12");
const clap = sound("~ cp ~ cp").hpf(300).lpf(2400).gain(0.3).bus(2).roomsize(1.8).roomlp(2500).room(0.3).during("4-12");
const ticks = stack(
  sound("[~ ~ hh:3 ~]*4").pan(0.08).during("0-3.5 4-12"), sound("[~@12 hh:3 ~ ~ hh:3]").pan(0.92).during("4-12"),
  sound("[~@3 hh:3 ~@3 hh:3]*2").pan(0.92).velocity(0.6).nudge(0.017).during("4-12"), sound("[~ hh:3]*8").pan(0.3).velocity(0.35).during("8-12"),
).hpf(2500).lpf(11000).gain(per([...same(1.3, 4), ...same(2.8, 8)]));

export default song({
  title: "Drop A, acordes que se mueven", bpm: 117, bars: BARS, seed: 31, loop: false, tail: 1.5,
  master: { gain: 0.86, ceiling: -2.8, compressor: { threshold: -14, ratio: 2.5, attack: 0.02, release: 0.14 } },
}, { kick, clap, ticks, breath, sub, line, wall, wave, stabs, bowed, voice, halo, harp });
