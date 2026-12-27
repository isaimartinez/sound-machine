// Fifteen seconds for a silent video: a guardian covered in fibre, and a line that crosses it and turns it
// into bare mesh. It loops: what rings at the end is already there at the start.
// Felt at 120 bpm in A minor. The cuts, at 3, 6, 9.5 and 12 seconds, are not whole bars of 4/4, so here one
// bar is ONE SECOND: two beats at 120. Bar numbers are seconds, and "bpm: 240" counts eighth notes.
// The idea: the line plays the fibres. A zither string sounds each time the line passes one, so the run of
// notes speeds up and slows down with the picture, moves across the stereo field with it, and climbs when the
// line comes back. Around it, a short tune: three calls and a held note, every note bending up into place.
// 0-3 the zither sings it, far away. 3-6 the face, a pulse grows. 6 drop, the line crosses the body.
// 9.5 the face in mesh: thinner, glassy. 12 the body again, everything; at 14.25 the line stops and so does
// the band, on a question that the first note of the loop answers.
// @sections intro 0-3, build 3-6, drop 6-14.25, outro 14.25-15
// @changes 9.5, 12
// @stems drums kick heart clap open shaker roll toms hit wind, bass sub drive answer under, melody solo body strings lead above mesh sweep pad wall haze tag
import { degree, rand, saw, seq, song, sound, stack } from "walzerjs";

const SECONDS = 15;
const at = (steps, octave) => degree(steps).scale(`A${octave}:minor`); // 0 is the A of that octave
const arena = (p) => p.bus(2).roomsize(2.6).roomlp(7000).roompredelay(0.025);
const room = (p) => p.bus(3).roomsize(1.8).roomlp(5500).roompredelay(0.012);

// One pattern for the whole piece from a list of [second, length, value]. It counts 120ths of a second:
// a sixteenth is 15 of them and a frame of the video is 5
const TICKS = 120;
const place = (list) => {
  const cells = [];
  let now = 0;
  const wait = (until) => { for (; now < until; now += Math.min(256, until - now)) cells.push(`~@${Math.min(256, until - now)}`); };
  for (const [second, length, value] of list) {
    const from = Math.round(second * TICKS), to = Math.max(from + 1, Math.round((second + length) * TICKS));
    wait(from);
    cells.push(`${value}@${to - from}`);
    now = to;
  }
  wait(SECONDS * TICKS);
  return `[${cells.join(" ")}]`;
};
// "7:3 ~:2" from a second on: scale step and length in sixteenths
const phrase = (second, text) => text.split(" ").flatMap((cell) => {
  const [value, length] = cell.split(":"), from = second;
  second += length / 8;
  return value === "~" ? [] : [[from, length / 8, value]];
});
const line = (list, octave) => at(place(list), octave).slow(SECONDS);
// One value per second
const per = (values) => `<${values.join(" ")}>`;

// The line in the video, from its own code: [starts, stops, from, to], in seconds and metres. It eases in and out.
const passes = [[146 / 24, 220 / 24, 1.15, 0], [230 / 24, 282 / 24, 0, -0.34], [289 / 24, 342 / 24, -1, 1.15]];
const ease = (t) => t * t * (3 - 2 * t);
const when = (share) => { // the moment, 0 to 1, at which the line has covered that share of its way
  let low = 0, high = 1;
  for (let i = 0; i < 40; i++) ease((low + high) / 2) < share ? (low = (low + high) / 2) : (high = (low + high) / 2);
  return low;
};
// The strings it meets: how many, and the scale step of the first and the last
const strings = [[20, 18, 5], [8, 12, 6], [23, 5, 19]].flatMap(([count, first, last], pass) => {
  const [starts, stops, from, to] = passes[pass];
  return Array.from({ length: count }, (_, i) => {
    const share = (i + 0.5) / count, t = when(share);
    return { second: starts + t * (stops - starts), step: Math.round(first + ((last - first) * i) / (count - 1)), x: from + (to - from) * share, speed: 4 * t * (1 - t) };
  });
});
const each = (value) => place(strings.map((s, i) => [s.second, Math.min(0.25, (strings[i + 1]?.second ?? 15) - s.second), value(s)]));
// A value that follows the picture: `value(second)` read whenever a note starts
const film = (value) => saw.slow(SECONDS).map((t) => value(t * SECONDS));
const during = (second) => passes.find(([starts, stops]) => second >= starts && second < stops);
const speed = (second) => { const p = during(second); if (!p) return 0; const t = (second - p[0]) / (p[1] - p[0]); return 4 * t * (1 - t); };
const whereabouts = (second) => { const p = during(second); return p ? p[2] + (p[3] - p[2]) * ease((second - p[0]) / (p[1] - p[0])) : 0; };
const side = (x) => 0.5 + 0.36 * Math.max(-1, Math.min(1, x)); // the side of the picture it is on
// Also from the video, every half second: how much of the guardian is mesh, and the wind in the fibres
const between = (list) => (second) => { const i = Math.floor(second * 2), k = second * 2 - i; return list[i] * (1 - k) + list[(i + 1) % list.length] * k; };
const inMesh = between([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.04, 0.33, 0.48, 0.56, 0.56, 0.58, 0.67, 0.78, 0.85, 1, 1, 0.69, 0.12, 0, 0]);
const windy = between([0.13, 0.53, 0.96, 0.58, 0.39, 0.09, 0.37, 0.27, 0.27, 0.58, 0.75, 0.82, 0.14, 0.08, 0.16, 0.52, 0.55, 0.45, 0.74, 0.54, 0.37, 0, 0.19, 0.61, 0.72, 0.64, 0.33, 0.54, 0.22, 0.14]);

// Chords change every three beats, except where the picture stretches them
const parts = [[0, 1.5, 0], [1.5, 1.5, 5], [3, 1.5, 2], [4.5, 1.5, 6], [6, 1.5, 0], [7.5, 2, 5], [9.5, 1.5, 2], [11, 1, 6], [12, 1.5, 5], [13.5, 1.5, 6]];
const shape = { 0: "[4,7,9,11]", 5: "[5,7,9,11]", 2: "[4,6,9,11]", 6: "[3,6,8,10]" };
const held = line(parts.map(([t, d, root]) => [t, d, shape[root]]), 3);
const roots = (list) => list.map(([t, d]) => [t, d, parts.findLast(([from]) => from <= t + 1e-6)[2]]);
const steps = (from, to, pattern) => { // a rhythm of sixteenths, "x.xx", repeated from one second to another
  const out = [];
  for (let k = 0; from + k / 8 < to - 1e-6; k++) if (pattern[k % pattern.length] === "x") out.push([from + k / 8, 1 / 8]);
  return out;
};

const calls = "7:3 7:3 9:2 8:4 7:3 5:3 4:6", asks = "9:3 9:3 11:2 10:4 8:3 6:3 8:6";
const quiet = line([...phrase(0, calls), ...phrase(3, asks)], 3);
const loud = line([...phrase(6, "7:2 7:1 7:3 9:2 8:4 7:3 5:3 4:2 ~:4 4:2 5:2"), ...phrase(9.5, "9:3 9:3 11:2 10:4 8:2 8:2 10:2 11:2"),
  ...phrase(12, "7:2 7:1 7:3 9:2 8:4 10:3 9:3")], 3);
// One bend for every note: it starts a few semitones low and is on pitch in a blink
const bend = (p, depth, seconds) => p.penv(-depth).pattack(seconds).pdecay(0.01).psustain(1);

// Zither: the tune alone, then the strings under the line
const solo = room(bend(quiet.sound("dantranh"), 3, 0.07).hpf(170).gain(per([10, 10, 10, 8, 8, 7]))).room(0.45).delay(0.25).delaysync(3 / 16).delayfeedback(0.45);
const plucked = room(at(each((s) => s.step), 3).slow(SECONDS).sound("dantranh")
  .velocity(seq(each((s) => (0.45 + 0.55 * s.speed).toFixed(2))).slow(SECONDS)).pan(film((s) => side(whereabouts(s)))).adsr(0.001, 0.5, 0, 0.12).gate(1.5).hpf(300).gain(per([...Array(9).fill(11), 14, 14, 14, 11, 11, 11]))).room(0.35);
const body = arena(stack(quiet, quiet.transpose(-12).velocity(0.5)).sound("sawtooth").unison(3).detune(0.09).spread(0.5).adsr(0.02, 0.25, 0.7, 0.15).gate(0.95)
  .hpf(260).lpf(per([700, 800, 900, 1200, 1900, 3200])).gain(per([0.2, 0.22, 0.24, 0.3, 0.34, 0.38]))).room(0.35);

// The lead: the tune where the zither sang it, with only a shine on the octave above
const lead = arena(bend(stack(
  loud.sound("supersaw").unison(7).detune(0.18).spread(1),
  loud.transpose(12).sound("supersaw").unison(5).detune(0.2).spread(1).velocity(0.4),
), 4, 0.045).adsr(0.002, 0.18, 0.72, 0.05).gate(0.9).distort(0.4).hpf(400).lpf(per([...Array(9).fill(9000), 5000, 4500, 6500, 9500, 9500, 9500]))
  .gain(0.8).duck(0.35, 0.1).delay(0.1).delaysync(3 / 16).delayfeedback(0.25)).room(0.2);
const above = arena(line([[12.5, 0.75, 11], [13.5, 0.375, 13], [13.875, 0.375, 12]], 3).sound("supersaw").unison(3).detune(0.1).spread(0.9)
  .adsr(0.03, 0.2, 0.7, 0.2).hpf(500).lpf(7000).vib(5, 0.1).gain(0.42).duck(0.4, 0.12)).room(0.35);
// The mesh: a thin square that runs over the chord, as loud as the share of the guardian that is bare
const mesh = arena(line(steps(6, 14.25, "x").map(([t, d], k) => {
  const [a, b, c, e] = JSON.parse(shape[roots([[t]])[0][2]]);
  return [t, d, [a, c, e, b, c, a, e, c][k % 8]];
}), 4).sound("square").crush(7).adsr(0.001, 0.07, 0, 0.02).hpf(900).lpf(6500).velocity(film(inMesh)).pan(film((s) => 0.5 + 0.3 * Math.sin(s * 9))).gain(per([...Array(9).fill(0.6), 0.9, 0.9, 0.9, 0.6, 0.6, 0.6]))).room(0.25);
// The line itself: a breath that is as strong as the line is fast
const sweep = room(sound("pink*24").gate(1.6).adsr(0.02, 0.02, 1, 0.04).velocity(film(speed)).pan(film((s) => side(whereabouts(s))))
  .bpf(film((s) => (s < 12 ? 2600 - 900 * (1.15 - whereabouts(s)) : 1200 + 1500 * (whereabouts(s) + 1)))).bpq(1.2).gain(1.8)).room(0.3);

// Chords: wide under the zither, then thrown out of the way by every kick
const pad = arena(held.sound("supersaw").unison(5).detune(0.16).spread(1).adsr(0.12, 0.3, 0.9, 0.35).hpf(200)
  .lpf(per([700, 750, 800, 1100, 1800, 3400])).gain(per([0.2, 0.2, 0.2, 0.23, 0.26, 0.26]))).room(0.35).during("0-5.75");
const chopped = [...steps(6, 9, "x.x.x..x..x."), ...steps(9.5, 11, "x..x..x...x."), ...steps(12, 14.25, "x.x.x..x..x.")];
const stabs = chopped.map(([t], i) => [t, Math.min(0.375, (chopped[i + 1]?.[0] ?? 14.25) - t, 14.25 - t), shape[roots([[t]])[0][2]]]);
const wall = arena(line(stabs, 3).sound("supersaw").unison(7).detune(0.23).spread(1).distort(0.5)).adsr(0.003, 0.2, 0.8, 0.04).gate(0.9)
  .hpf(520).lpf(per([...Array(9).fill(9500), 3500, 3000, 5000, 10000, 10000, 10000])).gain(0.48).duck(0.8, 0.15);
const haze = arena(held.sound("supersaw").unison(5).detune(0.3).spread(1).adsr(0.02, 0.2, 1, 0.05).hpf(1500).lpf(12000).gain(0.38)
  .duck(0.85, 0.2)).room(0.2).during("6-9.4 12-13.4");

// Low end, and the bass answer where the tune holds its breath
const low = line(roots([[6, 1.5], [7.5, 2], [12, 1.5], [13.5, 0.75]]), 1);
const sub = low.sound("sine").shape(0.2).adsr(0.004, 0.1, 1, 0.03).gate(0.99).gain(0.8).duck(0.9, 0.17);
const drive = line(roots([...steps(6, 8.5, ".xxx"), ...steps(9.5, 11, "..x."), ...steps(12, 14.25, ".xxx")]), 2).sound("sawtooth").unison(3).detune(0.15).spread(0.3)
  .ftype("ladder").drive(1.4).adsr(0.003, 0.1, 0.7, 0.03).gate(0.85).hpf(80).lpf(450).lpenv(1.8).lpdecay(0.08).gain(0.62).duck(0.8, 0.13);
const answer = arena(bend(line([...phrase(8.5, "5:1 5:1 7:2 9:1 7:1 5:1 4:1"), ...phrase(11.5, "6:1 6:1 8:1 10:1")], 2).sound("sawtooth").unison(3).detune(0.2)
  .spread(0.6), 5, 0.04).ftype("ladder").drive(1.8).adsr(0.002, 0.14, 0.6, 0.03).gate(0.85).hpf(110).lpf(2600).lpenv(1.5).lpdecay(0.1)
  .gain(0.9).duck(0.4, 0.08)).room(0.14);
const under = arena(line(roots([[0, 1.5], [1.5, 1.5], [3, 1.5], [4.5, 1.25]]), 2).sound("triangle").adsr(0.06, 0.2, 0.9, 0.25).lpf(380).gain(per([0.4, 0.4, 0.4, 0.4, 0.34, 0.26]))).room(0.1);

// Drums. The kick marks every beat of the drop and stops with the line
const beats = (list, name) => sound(place(list.map((t) => [t, 0.12, name]))).slow(SECONDS);
const count = (from, to, by) => Array.from({ length: Math.round((to - from) / by) }, (_, i) => from + i * by);
const pounding = [...count(6, 11, 0.5), ...count(12, 14.5, 0.5)];
const kick = stack(beats(pounding, "kick").gain(0.42).shape(0.28).transient(0.4), beats(pounding, "bd:6").lpf(110).gain(0.2));
const heart = beats([0, 1.5, ...count(3, 5.5, 0.5)], "kick").lpf(per([110, 110, 110, 260, 700, 1600])).hpf(per([20, 20, 20, 70, 110, 160])).gain(per([0.26, 0.26, 0.26, 0.24, 0.26, 0.28]));
const backs = [6.5, 7.5, 8.5, 10, 11, 12.5, 13.5];
const clap = arena(stack(beats(backs, "cp").hpf(420).gain(0.85), beats(backs, "sd:4").hpf(200).gain(0.4))).room(0.16);
const open = sound("[~ ~ oh:2 ~]*2").cut(1).hpf(3500).gain(per([...Array(9).fill(2), 1.1, 1.1, 1.1, 2, 2, 2])).pan(0.54).during("6-11 12-14.25");
const shaker = sound("shaker*8").velocity("[.5 .3 .9 .35]*2").accent(rand.seed(5).range(0.75, 1)).hpf(3000)
  .gain(per([0.14, 0.14, 0.16, 0.22, 0.3, 0.4, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.7, 0.7, 0.7])).pan(0.4).during("0-5.5 6-14.25");
const roll = arena(sound(place([...count(4.5, 5, 0.25), ...count(5, 5.75, 0.125), ...count(11.25, 12, 0.125)].map((t) => [t, 0.1, "sd:1"]))).slow(SECONDS)
  .velocity(film((s) => (s < 6 ? 0.25 + 0.5 * Math.max(0, s - 4.5) : 0.5 + 0.6 * Math.max(0, s - 11.25)))).hpf(260).gain(0.42)).room(0.15);
const toms = arena(sound(place([[2.5, 0.25, "lt"], [2.75, 0.25, "mt"], [9, 0.125, "mt"], [9.125, 0.125, "mt"], [9.25, 0.25, "lt"]])).slow(SECONDS).gain(per([0.3, 0.3, 0.3, ...Array(12).fill(0.6)]))).room(0.3);
const hit = arena(stack(beats([6, 12], "cr:1").hpf(500).gain(0.9), beats([9.5], "cr:1").hpf(2500).gain(0.5), beats([3], "cr:1").hpf(4000).gain(0.3))).room(0.22);
const wind = sound("pink*24").gate(1.6).adsr(0.02, 0.02, 1, 0.04).velocity(film((s) => 0.15 + Math.max(0, windy(s)))).pan(film((s) => 0.5 + 0.2 * Math.sin((2 * Math.PI * s) / 7.5)))
  .bpf(film((s) => 500 + 700 * Math.max(0, windy(s)))).gain(0.45);
// 14.25: the line stops, and the band with it
const tag = arena(stack(line([[14.25, 0.7, shape[6]]], 3).sound("supersaw").unison(7).detune(0.2).spread(1).adsr(0.003, 0.6, 0, 0.2).hpf(320).lpf(6500).gain(0.36),
  bend(line([[14.25, 0.7, "[8,15]"]], 3).sound("dantranh"), 3, 0.07).gain(6))).room(0.45);

export default song({
  title: "Guardian line", bpm: 240, bars: SECONDS, seed: 77,
  master: { gain: 1, ceiling: -2.8, compressor: { threshold: -13, ratio: 3, attack: 0.012, release: 0.09 } },
}, { kick, heart, clap, open, shaker, roll, toms, hit, wind, sub, drive, answer, under, solo, body, strings: plucked, lead, above, mesh, sweep, pad, wall, haze, tag });
