// Practice, round 11: a beat in the style of three songs of one producer, the closed side. 125 bpm, B flat minor.
// What the three share: the kick plays alone, the bass and the chords fill the hole after it, long chords, hardly a clap in the drop.
// The idea here: a muted horn, close and in front, over a low drum that never stops; half a bar of nothing, and the kick comes back with everything closed and opens for eight bars.
// 0-4: the horn over the drum. 4-5.5: it holds its breath. 5.5: nothing. 6-14: the drop, from closed to open.
// @type track
// @sections break 0-4, build 4-6, drop 6-14
// @changes 5.5, 10
// @stems drums kick heart rim ticks shaker breath, bass sub runner, melody horn double wall wave stabs drops
import { degree, rand, song, sound, stack } from "walzerjs";

const BARS = 14, BPM = 125;
const at = (steps, octave) => degree(steps).scale(`Bb${octave}:minor`); // 0 is the B flat of that octave
const per = (cells) => {
  if (cells.length !== BARS) throw new Error(`${cells.length} bars, and not ${BARS}`);
  return `<${cells.join(" ")}>`;
};
const same = (value, bars) => Array(bars).fill(value);
const opening = (from, to, bars) => Array.from({ length: bars }, (_, b) => `[${[0, 1, 2, 3].map((q) => Math.round(from * (to / from) ** ((b * 4 + q) / (bars * 4 - 1)))).join(" ")}]`);
const climb = (from, to, bars) => Array.from({ length: bars }, (_, b) => [Math.round(from * 2 ** ((Math.log2(to / from) / bars) * b)), Math.log2(to / from) / bars]);
const glide = (p, cells) => p.lpf(per(cells.map((c) => c[0]))).lpenv(per(cells.map((c) => c[1]))).lpattack(240 / BPM).lpdecay(0.1).lpsustain(1);
const [quiet, drop, both] = ["0-5.5", "6-14", "0-5.5 6-14"];
const deep = (p) => p.bus(3).roomsize(3.8).roomlp(2400).roompredelay(0.03);
const close = (p) => p.bus(2).roomsize(1).roomlp(3500).roompredelay(0.01);

// B flat minor, F minor, G flat, E flat minor.
// The bass goes its own way under them: B flat, D flat, G flat, A flat. With the roots of the chords it was too close to the bass of one of the three songs.
const four = ["[0,2,4,6]", "[-1,1,4,6]", "[-2,0,2,4]", "[0,3,5,7]"];
const chords = at(per([...four, four[2], four[1], ...four, ...four]), 3);
const roots = at(per([0, 2, -2, -1, -2, -3, 0, 2, -2, -1, 0, 2, -2, -1]), 1);

// The horn waits for the first beat to pass and speaks in short lines
const first = ["[~@4 4@2 5@2 4@8]", "[~@2 6@4 4@2 1@8]", "[~@4 2@2 4@2 7@8]", "[5@6 3@4 ~@6]"];
const next = ["[~@4 4@2 5@2 7@8]", "[~@2 8@4 6@2 4@8]", "[~@4 9@4 7@2 5@6]", "[4@6 3@4 ~@6]"];
const tune = at(per([...first, "[~@4 2@2 4@2 5@8]", "[4@8 ~@8]", ...first, ...next]), 3);
const mute = (p) => p.penv(-1.5).pattack(0.07).pdecay(0.01).psustain(1).adsr(0.035, 0.25, 0.75, 0.16).gate(1).vib(5, 0.12);
const horn = close(mute(stack(
  tune.sound("sawtooth").unison(2).detune(0.05),
  tune.sound("square").velocity(0.4),
)).hpf(190).lpf(per([...same(1500, 4), 1700, 1900, ...opening(1500, 3400, 8)])).lpenv(0.7).lpdecay(0.2).gain(per([...same(1.15, 6), ...same(2, 8)])).delay(0.18).delaysync(3 / 16).delayfeedback(0.4).duck(0.66, 0.15)).room(0.18).during(both);
const double = deep(mute(tune.transpose(12).sound("triangle")).gain(0.45).duck(0.4, 0.15)).room(0.45).during("10-14");

// Chords in three layers: a wall that swells after each kick, a filter that goes like a wave, and short ones off the kick
const wall = deep(glide(chords.struct(per([...same("x", 5), "[x ~]", ...same("x", 8)])).sound("supersaw").unison(5).detune(0.13).spread(0.5).adsr(0.15, 0.3, 1, 0.25).gate(1).hpf(130)
  .gain(per([0.26, 0.28, 0.3, 0.32, 0.36, 0.4, ...same(0.44, 8)])).duck(0.9, 0.4), [...climb(600, 1300, 4), ...climb(1300, 2200, 2), ...climb(520, 2600, 8)])).room(0.14).during(both);
const wave = deep(chords.struct("x*16").sound("sawtooth").unison(5).detune(0.16).spread(0.9).adsr(0.012, 0.05, 1, 0.05).gate(1.05).hpf(250)
  .lpf(per([...same(400, 6), ...same("[300 380 520 700 900 700 520 380 300 420 600 850 1200 850 600 400]", 4), ...same("[500 700 1050 1600 2300 1700 1100 700 500 850 1400 2200 3300 2300 1400 800]", 4)])).gain(0.34).duck(0.9, 0.25)).room(0.12).during(drop);
const stabs = deep(chords.struct(per([...same("~", 6), ...same("[~ ~ ~ x ~ ~ x ~ ~ ~ ~ x ~ ~ x ~]", 8)])).sound("sawtooth").unison(3).detune(0.1).spread(0.7).adsr(0.003, 0.13, 0.05, 0.08).gate(0.8).hpf(300).lpf(per([...same(1000, 6), ...opening(1100, 5000, 8)])).gain(0.62)
  .duck(0.6, 0.1).delay(0.22).delaysync(3 / 16).delayfeedback(0.35)).room(0.3).during(drop);
const drops = deep(at(per([...same("~", 3), "[~@11 7 ~@2 9 ~]", ...same("~", 5), "[~@11 7 ~@2 9 ~]", "~", "~", "~", "[~@11 11 ~@2 9 ~]"]), 4).sound("sine").penv(5).pattack(0.001).pdecay(0.04).psustain(0).adsr(0.002, 0.2, 0, 0.1).gain(0.7).delay(0.4).delaysync(3 / 16).delayfeedback(0.5)).room(0.6).during(both);

// Low end: a sixteenth after the kick, and later one that runs in the holes
const sub = roots.struct("[~ x@3]*4").sound("sine").shape(0.25).adsr(0.008, 0.1, 1, 0.03).gate(0.98).gain(0.95).duck(0.85, 0.1).during(drop);
const runner = roots.transpose(12).struct(per([...same("~", 6), ...same("[~ x@3]*4", 4), ...same("[~ x x x]*4", 4)])).transpose(per([...same(0, 10), ...same("[0 0 0 0 0 0 0 12 0 0 0 0 0 0 12 7]", 4)])).sound("sawtooth").unison(2).detune(0.07)
  .ftype("ladder").drive(1.8).adsr(0.003, 0.14, 0.4, 0.04).gate(0.85).hpf(80).lpf(per([...same(300, 6), ...opening(320, 1500, 8)])).lpenv(1.6).lpdecay(0.09).gain(0.85).duck(0.7, 0.08).during(drop);

// The heart: a low drum with a pitch, on the last sixteenth before two and in the middle of the third beat
const heart = close(at("0", 2).struct("[~ ~ ~ x ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~]").sound("sine").penv(9).pattack(0.001).pdecay(0.045).psustain(0).adsr(0.002, 0.16, 0, 0.05).shape(0.3).gain(per([...same(1.7, 6), ...same(2, 8)]))).room(0.12).during(both);
const kick = stack(sound("kick*4").gain(0.47).shape(0.3).transient(0.15), sound("bd:6*4").lpf(100).gain(0.22)).during("6-9.75 10-14");
const rim = close(sound("[~@4 rim ~@7 rim ~@3]").hpf(500).lpf(3500).gain(0.65).pan(0.56)).room(0.25).during("0-5.5 10-14");
const ticks = stack(sound("[~ ~ hh:3 ~]*4").pan(0.42), sound("[~@3 hh:3]*4").pan(0.8).velocity(0.55)).hpf(2800).lpf(per([...same(6000, 6), ...opening(4500, 11000, 8)])).gain(per([...same(0.8, 6), ...same(1.9, 8)])).during("2-5.5 6-14");
const shaker = sound("[hh:3*4]*4").velocity("[.2 .5 .9 .5]*4").nudge(rand.seed(9).range(0, 0.01)).hpf(6000).gain(0.9).pan(0.25).during("10-14");
const breath = sound("pink*8").gate(1.2).hpf(400).lpf(per([...opening(1200, 2500, 4), "[2500 3200 4200 5500]", "[7000 8000 100 100]", ...opening(1500, 5000, 8)])).velocity(rand.seed(4).range(0.7, 1)).gain(0.4).during(both);

export default song({
  title: "De noche", bpm: BPM, bars: BARS, seed: 212, loop: false, tail: 2,
  master: { gain: 0.95, ceiling: -2.8, compressor: { threshold: -14, ratio: 2.5, attack: 0.02, release: 0.13 } },
}, { kick, heart, rim, ticks, shaker, breath, sub, runner, wall, wave, stabs, drops, horn, double });
