// Music for the piñata video, option B. 38.267 s under a voice, with one exact moment: the hit, at 35.267 s.
// The idea: a ring of plucked strings in 6/8 that is built one piece at a time, like the scene. Each player has only two or
// three strokes, always in the holes of the others, and strings in three turn against drums in two. And the rope: every time
// somebody swings, one string bends up and escapes, as the piñata does, each time a little higher. At the hit the ring
// closes, all together for the first time, in major.
// All in one scale, A minor, that ends in C major. A beat here is a dotted quarter, three strokes: beat 56, bar 14, is the hit.
// @type track
// @sections intro 0-2.75, build 2.75-12.0833, break 12.0833-14, drop 14-14.75, outro 14.75-15
// @changes 4.25, 5.75, 7.25, 9, 10.5, 12.9167
// @stems drums stomp hands scrape heart burst, bass root, melody first second third rope pad ring
import { note, seq, song, sound, stack } from "walzerjs";

const BARS = 15, HIT = 56, STROKES = 3; // three strokes to a beat, and a beat has 24 ticks
const TICKS = 24;
// A line from a list of [stroke, length, value, force], both in strokes. Silence is whatever the list leaves out
const line = (list) => {
  const cells = [], forces = [];
  let now = 0;
  const rest = (until) => { for (; now < until; now += Math.min(256, until - now)) for (const c of [cells, forces]) c.push(`~@${Math.min(256, until - now)}`); };
  const size = TICKS / STROKES;
  for (const [stroke, length, value, force = 1] of [...list].sort(([a], [b]) => a - b)) {
    rest(Math.round(stroke * size));
    const long = Math.round(length * size);
    cells.push(`${value}@${long}`);
    forces.push(`${force}@${long}`);
    now += long;
  }
  rest(BARS * 4 * TICKS);
  return { cells: `[${cells.join(" ")}]`, forces: `[${forces.join(" ")}]` };
};
const notes = (list) => { const { cells, forces } = line(list); return note(cells).slow(BARS).velocity(seq(forces).slow(BARS)); };
const hits = (list) => { const { cells, forces } = line(list); return sound(cells).slow(BARS).velocity(seq(forces).slow(BARS)); };
const patio = (p) => p.roomsize(0.9).roomlp(3000).roompredelay(0.01);

// The six scenes: first beat, length in beats, a chord for every two beats, and the top of the rope
const A = { root: 33, low: 45, fifth: 52, third: 60 }, F = { root: 29, low: 41, fifth: 48, third: 57 }, G = { root: 31, low: 43, fifth: 50, third: 59 };
const D = { root: 38, low: 50, fifth: 57, third: 53 }, E = { root: 28, low: 40, fifth: 47, third: 55 }, C = { root: 36, low: 48, fifth: 55, third: 64 };
const SCENES = [
  { at: 11, beats: 6, chords: [A, A, G], rope: 52 },
  { at: 17, beats: 6, chords: [A, F, G], rope: 53 },
  { at: 23, beats: 6, chords: [D, A, E], rope: 57 },
  { at: 29, beats: 7, chords: [A, F, G, E], rope: 60 },
  { at: 36, beats: 6, chords: [D, A, G], rope: 64 },
  { at: 42, beats: 6, chords: [F, D, G], rope: 65 },
];
// For every pair of beats of the scenes from `from` on, `make(chord, turn, scene)` gives [stroke of the pair, length, value, force].
// While the rope is pulled, strokes 4 to 7 of each scene, everybody else lets go
const PULL = [4, 8];
const ring = (from, make) => SCENES.slice(from).flatMap(({ at, beats, chords }, i) => chords.flatMap((chord, turn) =>
  make(chord, turn, i + from).filter(([stroke]) => turn * 6 + stroke < beats * 3)
    .map(([stroke, ...rest]) => [turn * 6 + stroke, ...rest]).filter(([stroke]) => stroke < PULL[0] || stroke >= PULL[1])
    .map(([stroke, length, ...rest]) => [at * 3 + stroke, stroke < PULL[0] ? Math.min(length, PULL[0] - stroke) : length, ...rest])));
const GROW = [0.84, 0.84, 0.84, 0.88, 0.92, 0.96];

const pluck = (p, seconds = 0.5) => patio(p.sound("harp").gate(1).adsr(0.002, seconds, 0, 0.06)).room(0.16);
// First string, always there: the root, and an echo of it that comes and goes
const alone = [
  [0, 2, 45, 0.8], [6, 2, 45, 0.7], [10, 2, 52, 0.5], [12, 2, 45, 0.75], [18, 2, 43, 0.7], [22, 2, 50, 0.5], [24, 2, 45, 0.75], [30, 2, 45, 0.6],
  [145, 2, 45, 0.75], [151, 2, 43, 0.7],
];
const first = pluck(notes([...alone.map(([s, l, n, f]) => [s, l, n, 0.72 * f]), ...ring(0, (c, turn, i) => [[0, 1.6, c.low, GROW[i]], ...(turn % 2 ? [] : [[3, 1, c.low, 0.5 * GROW[i]]])])]), 0.7).lpf(800).gain(0.95).pan(0.45);
// Second: the fifth, on the third stroke. Third: the third of the chord, on the fifth. With the first they count in three
const second = pluck(notes(ring(0, (c, turn, i) => [[2, 1.4, c.fifth, 0.85 * GROW[i]]]))).lpf(850).gain(0.9).pan(0.3);
const third = pluck(notes(ring(1, (c, turn, i) => [[4, 1.4, c.third, 0.9 * GROW[i]], ...(turn === 2 ? [[5, 0.9, c.third - 12 < 45 ? c.third : c.third - 12, 0.7 * GROW[i]]] : [])]))).lpf(900).gain(0.85).pan(0.68);
// The drums count in two: heels on wood, and later the hands on the skin, in what is left
const stomp = patio(stack(
  hits(ring(2, (c, turn, i) => [[0, 1, "cajon:6", 0.75 * GROW[i]], [3, 1, "cajon:6", GROW[i]], ...(turn === 2 ? [[4, 1, "cajon:6", 0.6]] : [])])).lpf(700).gain(0.6),
  hits(ring(2, (c, turn, i) => [[0, 1, "kick", GROW[i]], ...(i > 3 ? [[3, 1, "kick", 0.7]] : [])])).lpf(420).gain(0.17),
)).room(0.1);
const root = notes(ring(2, (c, turn, i) => [[0, 2.4, c.root + 12 > 45 ? c.root : c.root + 12, GROW[i]], [3, 1.6, c.root + 12 > 45 ? c.root : c.root + 12, 0.7 * GROW[i]]]))
  .sound("triangle").adsr(0.006, 0.3, 0.4, 0.06).lpf(420).gain(0.85);
const hands = patio(hits(ring(3, (c, turn, i) => [[1, 0.9, "conga:7", 0.7 * GROW[i]], [2, 0.9, "conga:3", 0.8 * GROW[i]], [5, 0.9, "conga:7", GROW[i]]]))).lpf(850).gain(2.5).pan(0.6).room(0.14);
// Brillo: dry seeds, over 6 kHz, that lean on the last stroke
const scrape = hits(ring(4, () => [[0, 0.9, "shaker", 0.6], [2, 0.9, "shaker", 1], [3, 0.9, "shaker", 0.5], [5, 0.9, "shaker", 0.9]])).hpf(6200).gain(0.6).pan(0.38);
const pad = patio(notes(ring(5, (c, turn) => [[turn === 1 ? 2 : 0, turn === 1 ? 3.8 : 5.8, `[${c.low},${c.fifth},${c.third}]`, 1]])).sound("supersaw").unison(5).detune(0.12).spread(1)
  .adsr(0.03, 0.4, 0.8, 0.1)).lpf(640).gain(0.34).room(0.2);

// The rope: a zither an octave down. It starts a fourth low and is pulled up while the stick comes down
const zither = (p) => patio(p.sound("dantranh").speed(0.5));
const rope = stack(
  zither(notes(SCENES.map(({ at, rope: top }, i) => [at * 3 + 4, 5, top + 12, 0.75 + 0.05 * i]))).penv(5).pattack(0.34).pdecay(0.01).psustain(1).adsr(0.002, 1.6, 0, 0.2),
  // The first child, at the very start, and the grandmother: the same pull, and hers is cut by the hit
  zither(notes([[2, 4, 64, 0.55], [165, 2.4, 67, 0.9]])).penv(5).pattack(0.45).pdecay(0.01).psustain(1).adsr(0.002, 1.1, 0, 0.05),
).lpf(1100).gain(5).pan(0.55).room(0.24);

// The breath: her steps, and nothing else
const heart = patio(notes([[155, 2, 43, 0.6], [158, 2, 43, 0.7], [161, 2, 43, 0.85]]).sound("timpani").adsr(0.002, 0.5, 0, 0.08)).lpf(260).gain(0.55).room(0.2);

// The hit, low and wide; the ring in full from the stroke 171 on, when the voice has finished
const wide = (p) => p.bus(2).roomsize(0.55).roomlp(3400).roompredelay(0.014);
const burst = wide(stack(
  hits([[168, 2, "kick", 1], [171, 1, "kick", 0.6], [173, 1, "kick", 0.6], [175, 1, "kick", 0.7], [177, 3, "kick", 0.95]]).gain(0.27),
  notes([[168, 3, 24, 1], [177, 3, 24, 0.9]]).sound("sine").adsr(0.002, 0.75, 0, 0.06).shape(0.45).gain(0.36),
  notes([[168, 3, 36, 1], [171, 1.5, 41, 0.7], [173, 1.5, 43, 0.7], [175, 1.5, 43, 0.8], [177, 3, 36, 1]]).sound("timpani").adsr(0.001, 0.6, 0, 0.06).lpf(620).gain(0.48),
  hits([[169, 0.9, "conga:7", 0.6], [170, 0.9, "conga:3", 0.7]]).lpf(700).gain(3.4).pan(0.62),
  hits([[172, 0.9, "conga:7", 0.8], [174, 0.9, "conga:7", 0.9], [176, 0.9, "conga:7", 1]]).lpf(1600).gain(2.7).pan(0.62),
  hits([[171, 1, "handclap:3", 0.8], [173, 1, "handclap:3", 0.9], [175, 1, "handclap:3", 1], [177, 2, "handclap:3", 1]]).hpf(250).lpf(4600).gain(1.25).pan(0.42),
)).room(0.16);
const closing = [[168, 3, "[48,55,60,64]", 1], [171, 1.8, "[45,53,60,65]", 0.85], [173, 1.8, "[43,55,59,62]", 0.85], [175, 1.8, "[43,53,59,65]", 0.95], [177, 3, "[48,55,60,64]", 1]];
const ringing = wide(stack(
  notes(closing).sound("harp").gate(1).adsr(0.002, 0.75, 0, 0.1).lpf(1250).gain(0.85).pan(0.35),
  notes(closing.slice(1).map(([s, l, , f]) => [s, l, { 171: "[72,77]", 173: "[71,74]", 175: "[71,77]", 177: "[72,76,79]" }[s], f])).sound("dantranh").speed(0.5).penv(3).pattack(0.05).pdecay(0.01).psustain(1)
    .adsr(0.002, 0.75, 0, 0.1).lpf(2600).gain(3).pan(0.68),
  notes(closing).sound("supersaw").unison(7).detune(0.16).spread(1).adsr(0.004, 0.55, 0.12, 0.15).lpf(780).gain(0.68),
)).room(0.2);

export default song({
  title: "Piñata, strings", bpm: (HIT * 60) / (1058 / 30), bars: BARS, seed: 57, loop: false, tail: 0.480963,
  master: { gain: 2.1, ceiling: -3.6, compressor: { threshold: -12, ratio: 2.5, attack: 0.01, release: 0.1 } },
}, { first, second, third, rope, root, stomp, hands, scrape, pad, heart, burst, ring: ringing });
