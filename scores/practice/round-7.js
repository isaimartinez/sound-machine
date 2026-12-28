// Practice, round 7. 117 bpm, F sharp minor. The long version of round 1 A, which the owner chose. The first 14 bars are that sketch, note by note.
// 8-16: the drop of the sketch and two bars more. 16-24: it shuts and opens again, and the bass walks a little more.
// The bowed tune is louder from bar 16 on: measured part by part, it was 15 to 30 dB under the wall.
// 24-31.5: no floor. New chords, two bars each; a soft voice joins the bowed line, and the harp comes nearer. 31.5: half a bar of nothing.
// 32-36: the floor comes back in the dark and the tune only in pieces. 36-44: everything opens for eight bars; 40: the bass moves twice as much.
// 44-46: the harp and one bowed note are left alone.
// @type track
// @sections intro 0-8, drop 8-24, break 24-32, drop 32-44, outro 44-46
// @changes 7.75, 11, 16, 28, 31.5, 36, 39.5, 40
// @stems drums kick clap ticks breath, bass sub line, melody wall bowed voice harp
import { degree, rand, song, sound, stack } from "walzerjs";

const BARS = 46;
const at = (steps, octave) => degree(steps).scale(`F#${octave}:minor`); // 0 is the F sharp of that octave
const per = (cells) => {
  if (cells.length !== BARS) throw new Error(`${cells.length} bars, and not ${BARS}: ${cells.join(" ")}`);
  return `<${cells.join(" ")}>`;
};
const same = (value, bars) => Array(bars).fill(value);
const opening = (from, to, bars) => Array.from({ length: bars }, (_, b) =>
  `[${[0, 1, 2, 3].map((q) => Math.round(from * (to / from) ** ((b * 4 + q) / (bars * 4 - 1)))).join(" ")}]`);
// A held chord takes its filter when it starts, so each one also opens by itself as far as the next one starts
const climb = (from, to, bars) => Array.from({ length: bars }, (_, b) => [Math.round(from * 2 ** ((Math.log2(to / from) / bars) * b)), Math.log2(to / from) / bars]);
const still = (...values) => values.map((v) => [v, 0]);
const glide = (p, cells) => p.lpf(per(cells.map((c) => c[0]))).lpenv(per(cells.map((c) => c[1]))).lpattack(240 / 117).lpdecay(0.1).lpsustain(1);
const deep = (p) => p.bus(3).roomsize(4.5).roomlp(2000).roompredelay(0.03);
// A round of four bars in the intro and the drops; the break has its own eight
const cycle = (four, rest) => per(Array.from({ length: BARS }, (_, b) => b >= 24 && b < 32 ? rest[b - 24] : four[b % 4]));
const twice = (cells) => cells.flatMap((c) => [c, c]);

const chords = cycle(["[0,2,4,6]", "[0,3,5,7]", "[1,3,6,8]", "[2,4,6,7]"], [...twice(["[-2,0,2,4]", "[-1,1,3,4]", "[1,4,6,8]"]), "[0,3,5,7]", "[1,4,6,7]"]);
// Whole bars, but for the one that is cut in half by the silence
const whole = per([...same("x", 31), "[x ~]", ...same("x", 14)]);
const wall = deep(glide(stack(
  at(chords, 3).struct(whole).sound("supersaw").unison(5).detune(0.12).spread(0.3),
  at(cycle([0, 3, 1, 2], [-2, -2, -1, -1, 1, 1, 0, 1]), 3).struct(whole).sound("triangle").velocity(0.9),
).adsr(0.2, 0.3, 1, 0.35).gate(1).hpf(150)
  .gain(per([0.28, 0.3, 0.32, 0.34, 0.36, 0.38, 0.4, 0.42, ...same(0.55, 16), 0.3, 0.3, 0.32, 0.33, 0.35, 0.37, 0.4, 0.42, ...same(0.56, 4), 0.57, 0.58, 0.59, 0.6, 0.62, 0.63, 0.64, 0.65, 0, 0])).duck(0.9, 0.3),
[...climb(160, 6000, 8), ...still(420, 440, 480, 640, 1000, 1700), ...climb(1700, 2300, 2), ...climb(520, 2800, 8), ...climb(300, 3800, 8), ...climb(380, 520, 4), ...climb(520, 6500, 8), ...still(500, 500)]))
  .room(0.25).during("0-7.75 8-23.75 24-31.5 32-44");
const tune = per([
  "4", "4", "[4@8 2@8]", "3", "[3@10 1@6]", "2", "[2@8 3@8]", "[4@12 ~@4]",
  "~", "4", "[3@8 1@8]", "4", "[5@8 4@8]", "[4@12 ~@4]", "[3@8 1@8]", "[2@12 ~@4]",
  "[~@8 4@8]", "[5@8 3@8]", "[4@8 3@8]", "[2@12 ~@4]", "[4@8 6@8]", "[5@8 3@8]", "[3@6 1@10]", "[2@12 ~@4]",
  "4", "[2@8 4@8]", "3", "[1@8 3@8]", "[4@8 3@8]", "1", "[0@8 2@8]", "[1@8 ~@8]",
  "~", "[~@8 4@4 ~@4]", "[3@6 ~@10]", "[~@8 4@4 2@4]", "[4@8 6@8]", "[5@12 3@4]", "[3@8 4@8]", "[2@8 4@8]",
  "[4@6 6@10]", "[7@8 5@8]", "[6@8 3@8]", "[4@8 2@8]", "4", "~"]);
const bowed = deep(at(tune, 4)
  .sound("vibraphone_bowed").attack(0.12).gate(1.1).release(0.9)
  .lpf(per([...opening(290, 5000, 8), 900, 900, 1000, ...opening(1000, 2200, 3), 2200, 2200, ...opening(1300, 3500, 8), ...opening(1500, 4500, 8), ...same(1500, 4), ...opening(1200, 5000, 8), 1800, 1800]))
  .gain(per([...same(0.9, 14), 1.4, 1.6, ...same(2.4, 8), 2.6, 2.6, 2.8, 3.2, 3.6, 4.4, 4.2, 4.2, ...same(3.6, 4), 3, 3, 3.4, 3.6, 3.6, 3.4, 3.4, 3.6, 2, 1.6])).duck(0.4, 0.2)).room(0.5).during("0-31.5 32-46");
// The bowed notes start so slowly that the short ones are not heard. From the break on, a soft voice sings the same line
const voice = deep(at(tune, 4).sound("triangle").unison(2).detune(0.07).adsr(0.05, 0.2, 0.85, 0.25).gate(0.98)
  .lpf(per([...same(1000, 24), ...opening(1200, 3500, 8), ...same(1400, 4), ...opening(1600, 5000, 8), 1500, 1200]))
  .gain(per([...same(0, 24), ...same(0.3, 8), ...same(0.42, 4), ...same(0.5, 8), 0.2, 0])).duck(0.35, 0.15)).room(0.4).during("24-31.5 32-45");
// A low harp, plucked and stopped: the same rhythm in every bar. In the break it is slower and rings
const plucks = ["[~@2 4@4 0@4 4@2 2@2 4@2]", "[~@2 5@4 0@4 5@2 3@2 5@2]", "[~@2 3@4 1@4 3@2 6@2 3@2]", "[~@2 4@4 2@4 4@2 6@2 4@2]"];
const harp = deep(at(cycle(plucks, [...twice(["[~@2 -2@4 2@4 4@2 2@4]", "[~@2 -1@4 3@4 4@2 3@4]", "[~@2 1@4 4@4 6@2 4@4]"]), "[~@2 0@4 3@4 5@2 3@4]", "[~@2 1@4 4@4 ~@6]"]), 3)
  .sound("folkharp").release(per([...same(0.12, 24), ...same(0.5, 8), ...same(0.12, 12), 0.5, 0.5]))
  .lpf(per([...opening(190, 5600, 8), 420, 440, 480, ...opening(600, 2000, 3), 2000, 2000, ...opening(700, 3000, 8), ...opening(1400, 5000, 8), ...same(700, 4), ...opening(800, 5500, 8), 1800, 1200]))
  .gain(per([0, 0, 0, 0.5, 0.6, 0.7, 0.8, 0.8, 0.8, 0.8, 0.9, 0.9, 0.9, 0.9, ...same(1, 10), ...same(1.9, 8), ...same(1.3, 4), ...same(1.7, 8), 2, 1.6])).delay(0.2).delaysync(3 / 16).delayfeedback(0.4).duck(0.4, 0.12)).room(0.25).during("3-7.75 8-31.5 32-45.5");

const notes = at(per([...same("~", 8),
  "[0@12 2@4]", "3", "-1", "[2@10 1@6]", "[0@12 2@4]", "[3@10 4@6]", "-1", "[2@10 1@6]",
  "[0@8 4@4 2@4]", "[3@12 5@4]", "[-1@10 1@6]", "[2@8 1@8]", "[0@12 2@4]", "[3@10 4@6]", "[-1@8 3@4 1@4]", "[2@12 ~@4]",
  ...same("~", 8),
  "[0@12 2@4]", "3", "[-1@12 1@4]", "[2@10 1@6]", "[0@8 2@4 4@4]", "[3@10 4@6]", "[-1@8 1@4 3@4]", "[2@8 1@8]",
  "[0@4 4@4 2@8]", "[3@4 5@4 4@8]", "[-1@4 3@4 1@8]", "[2@8 1@8]", "0", "~"]), 1);
const sung = (p) => p.adsr(0.012, 0.1, 1, 0.06).gate(1.01);
const sub = sung(notes.sound("sine").shape(0.25)).gain(1.05).duck(0.55, 0.14).during("8-23.75 32-44");
const line = sung(notes.transpose(12).sound("sawtooth").unison(3).detune(0.08).spread(0.1)).ftype("ladder").drive(1.5).hpf(75)
  .lpf(per([...same(300, 8), 260, 270, 300, 380, 460, 540, 540, 540, 300, 320, 350, 400, 450, 520, 600, 640, ...same(300, 8), 250, 250, 260, 280, 330, 390, 460, 540, 640, 760, 880, 1000, 300, 300])).gain(0.5).duck(0.6, 0.15).during("8-23.75 32-44");

const kick = stack(sound("kick*4").gain(0.46).shape(0.3).transient(0.15), sound("bd:6*4").lpf(100).gain(0.2)).during("8-23.5 32-39.5 40-44");
const clap = sound("~ cp ~ cp").hpf(300).lpf(2400).gain(0.3).bus(2).roomsize(1.8).roomlp(2500).room(0.3).during("8-24 32-44");
// Two hands far apart, the same bar all along. In the break only one is left, far away
const ticks = stack(
  sound("[~ ~ hh:3 ~]*4").pan(0.08).during("8-24 28-31.5 32-44"), sound("[~@12 hh:3 ~ ~ hh:3]").pan(0.92).during("8-24 32-44"),
  sound("[~@3 hh:3 ~@3 hh:3]*2").pan(0.92).velocity(0.6).nudge(0.017).during("8-24 32-44"), sound("[~ hh:3]*8").pan(0.3).velocity(0.35).during("40-44"),
).hpf(2500).lpf(11000).gain(per([...same(2.8, 24), ...same(1.3, 8), ...same(2.8, 14)]));
const breath = sound("pink*8").gate(1.2).hpf(400).lpf(per([...opening(400, 4000, 8), ...same(1500, 16), ...opening(500, 5000, 8), ...same(1200, 4), ...opening(1300, 4000, 8), 800, 600]))
  .velocity(rand.seed(4).range(0.7, 1)).gain(per([...same(0.5, 44), 0.3, 0.15])).during("0-7.75 8-31.5 32-46");

export default song({
  title: "Boceto dos, largo", bpm: 117, bars: BARS, seed: 31, loop: false, tail: 2.5,
  master: { gain: 1, ceiling: -2.8, compressor: { threshold: -14, ratio: 2.5, attack: 0.02, release: 0.14 } },
}, { kick, clap, ticks, breath, sub, line, wall, bowed, voice, harp });
