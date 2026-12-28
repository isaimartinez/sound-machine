// Music for the piñata video, option A. 38.267 s under a voice, with one exact moment: the hit, at 35.267 s.
// The idea: a staircase whose last step is missing. A fat bass and a marimba climb three steps on tiptoe and stop with
// one foot in the air, just where the stick misses the piñata; then a clumsy shrug. Every scene starts one step higher and
// has one more player. The missing step sounds only once: when the grandmother hits.
// It comes from `beds/playful`: G major, the same marimba, bass and snaps, and everything swings.
// Beat 74 is the hit. The bars of the video are not regular, so everything here counts beats; the hit is the middle of bar 18.
// @type track
// @sections intro 0-3.5, build 3.5-16, break 16-18.5, drop 18.5-19.5, outro 19.5-20
// @changes 5.5, 7.5, 9.5, 11.75, 13.75, 17
// @stems drums snaps boots claps burst, bass tuba floor, melody marimba harp shine warm party
import { note, seq, song, sound, stack } from "walzerjs";

const BARS = 20, HIT = 74, TICKS = 12, SWING = 1 / 6; // a beat has 12 ticks, and an offbeat comes at two thirds
// A line from a list of [beat, length, value, force]. Silence is whatever the list leaves out
const line = (list) => {
  const cells = [], forces = [];
  const end = BARS * 4 * TICKS;
  let now = 0;
  const rest = (until) => { for (; now < until; now += Math.min(256, until - now)) for (const c of [cells, forces]) c.push(`~@${Math.min(256, until - now)}`); };
  const tick = (beat) => Math.round((beat + (Math.abs((beat % 1) - 0.5) < 0.01 ? SWING : 0)) * TICKS);
  for (const [beat, length, value, force = 1] of [...list].sort(([a], [b]) => a - b)) {
    const from = tick(beat), size = Math.max(1, Math.round(length * TICKS));
    rest(from);
    cells.push(`${value}@${size}`);
    forces.push(`${force}@${size}`);
    now += size;
  }
  rest(end);
  return { cells: `[${cells.join(" ")}]`, forces: `[${forces.join(" ")}]` };
};
const notes = (list) => { const { cells, forces } = line(list); return note(cells).slow(BARS).velocity(seq(forces).slow(BARS)); };
const hits = (list) => { const { cells, forces } = line(list); return sound(cells).slow(BARS).velocity(seq(forces).slow(BARS)); };
const room = (p) => p.roomsize(0.6).roomlp(3200).roompredelay(0.006);

// Each scene of the six: its first beat, the three steps of the bass, and the shrug after the missing one
const SCENES = [
  { at: 14, steps: [43, 45, 47], shrug: [[4.5, 38], [5, 43], [7, 45]] },
  { at: 22, steps: [45, 47, 48], shrug: [[4.5, 45], [5, 40], [6.5, 45]] },
  { at: 30, steps: [47, 48, 50], shrug: [[4, 47], [5.5, 43], [6, 38]] },
  { at: 38, steps: [48, 50, 52], shrug: [[4.5, 48], [5, 43], [6, 40], [7, 38]] },
  { at: 47, steps: [50, 52, 54], shrug: [[4, 50], [4.5, 45], [6, 42], [6.5, 38]] },
  { at: 55, steps: [50, 51, 52], shrug: [[4, 48], [5, 43], [6, 45], [7, 38], [7.5, 42]] },
];
// The chord of each step, on the other foot. All under F sharp 4
const ON = { 38: "[57,60,62]", 40: "[55,59,62]", 42: "[57,60,62]", 43: "[55,59,62]", 45: "[57,60,64]", 47: "[55,59,62]", 48: "[55,60,64]", 50: "[57,60,66]", 51: "[57,60,66]", 52: "[59,62,64]", 54: "[60,62,66]" };
const each = (from, make) => SCENES.slice(from).flatMap((scene, i) => make(scene, i + from));

// The marimba is alone at the start, after the last scene, and while the grandmother gets ready
const alone = [
  [0, 0.4, 50, 0.8], [1, 0.4, 52, 0.75], [2, 0.4, 54, 0.9], [4.5, 0.3, 47, 0.55], [5, 0.4, 45, 0.6],
  [8, 0.4, 45, 0.5], [10, 0.4, 50, 0.7], [11, 0.4, 52, 0.75], [12, 0.4, 54, 0.9],
  [64, 0.4, 50, 0.7], [65, 0.4, 52, 0.7], [66, 0.4, 54, 0.8],
  [71, 0.4, 50, 0.75], [72, 0.4, 52, 0.85], [73, 0.4, 54, 1],
];
const other = each(0, ({ at, steps, shrug }, i) => [
  ...steps.flatMap((step, k) => (k < 2 ? [[at + k + 0.5, 0.3, ON[step], 0.8 + 0.1 * k]] : [])),
  [at + 2, 0.3, ON[steps[2]], 1],
  ...(i > 1 ? shrug.filter(([b]) => b % 1 === 0).map(([b, n]) => [at + b + 0.5, 0.3, ON[n], 0.75]).filter(([b]) => !shrug.some(([c]) => at + c === b)) : []),
]);
const mallet = (p) => room(p.sound("marimba").gate(1).adsr(0.002, 0.4, 0, 0.06)).room(0.18);
const marimba = stack(
  mallet(notes(alone)).lpf(560).gain(1).pan(0.5),
  mallet(notes(other)).lpf(1000).gain(0.46).pan(0.62),
);

const body = (p) => p.sound("square").adsr(0.005, 0.2, 0.25, 0.05).lpf(460).lpenv(1).lpdecay(0.08).lpsustain(0);
const GROW = [0.6, 0.68, 0.75, 0.85, 0.93, 1]; // the bass walks a little heavier in every scene
const walk = each(0, ({ at, steps, shrug }, i) => [
  ...steps.map((step, k) => [at + k, 0.42, step, (0.9 + 0.05 * k) * GROW[i]]),
  ...shrug.map(([b, n]) => [at + b, 0.32, n, 0.8 * GROW[i]]),
]);
const tuba = stack(
  body(notes(walk)).gain(1.05),
  body(notes([[74, 0.8, 31, 1], [75, 0.4, 38, 0.8], [76, 0.4, 43, 0.95], [76.5, 0.3, 38, 0.7], [77, 0.4, 42, 0.95], [77.5, 0.3, 38, 0.7], [78, 1.2, 31, 1]])).gain(1.1),
);

// Every layer after the bass respects the hole: nothing sounds on the fourth beat of a scene
const beatOf = { snaps: [1, 5, 7], boots: [0, 2, 4, 6], harp: [0.5, 1.5, 4.5, 5.5, 6.5] };
const inside = (i, b) => b < [8, 8, 8, 9, 8, 9][i];
const snaps = room(hits(each(1, ({ at }, i) => [...beatOf.snaps, 8].filter((b) => inside(i, b)).map((b) => [at + b, 0.4, "snap", b === 1 ? 1 : 0.75]))))
  .hpf(5800).gain(0.42).pan(0.4).room(0.16);
const boots = stack(
  hits(each(2, ({ at }) => beatOf.boots.map((b) => [at + b, 0.4, "kick", b % 4 ? 0.8 : 1]))).lpf(520).gain(0.17),
  hits(each(2, ({ at }) => [[at + 2.5, 0.3, "cajon:6", 0.6], [at + 5.5, 0.3, "cajon:6", 0.7], [at + 7, 0.3, "cajon:6", 1]])).lpf(850).gain(0.5),
);
// Damped strings between the steps, on one note of the chord
const harp = room(notes(each(3, ({ at, steps, shrug }) => beatOf.harp.map((b) => {
  const bass = b < 3 ? steps[Math.floor(b)] : shrug.filter(([s]) => s <= b).at(-1)[1];
  return [at + b, 0.3, bass === 51 ? "[57,60]" : `[${bass + 7},${bass + 12}]`, b % 1 ? 0.9 : 1];
}))).sound("harp").gate(1).adsr(0.002, 0.22, 0, 0.05)).lpf(850).gain(0.7).pan(0.34).room(0.14);
// Brillo: one soft bell chord when the scene opens, and a wink after the hole
const shine = room(notes(each(4, ({ at }, i) => [[at, 1.5, i === 4 ? "[62,66,69]" : "[60,66,69]", 1], [at + 5, 1, i === 4 ? "[62,66,69]" : "[60,66,69]", 0.7]]))
  .sound("vibraphone").gate(1.6).adsr(0.004, 0.9, 0, 0.2)).lpf(900).gain(0.6).pan(0.58).room(0.3);
const claps = room(hits(each(5, ({ at }) => [1, 5, 7, 8].map((b) => [at + b, 0.4, "handclap:3", 0.9])))).hpf(250).lpf(720).gain(1.3).room(0.2);
const warm = room(notes(each(5, ({ at }) => [[at, 2.6, "[57,60,66]", 1], [at + 4, 4.6, "[50,57,60,62]", 0.9]]))
  .sound("supersaw").unison(5).detune(0.12).spread(1).adsr(0.04, 0.3, 0.8, 0.12)).lpf(600).gain(0.42).room(0.2);

// The breath: a low D that hardly moves, and stops before the hit
const floor = notes([[68, 5.4, 38, 1]]).sound("triangle").adsr(0.9, 0.2, 1, 0.12).lpf(300).gain(0.25);

// The hit is low and wide. What is bright waits two beats, until the voice has finished
const wide = (p) => p.bus(2).roomsize(0.7).roomlp(3400).roompredelay(0.012);
const burst = wide(stack(
  hits([[74, 1, "kick", 1], [76, 0.4, "kick", 0.6], [77, 0.4, "kick", 0.6], [78, 1, "kick", 0.95]]).gain(0.36),
  notes([[74, 1.8, 31, 1], [78, 1, 31, 0.8]]).sound("sine").adsr(0.002, 1, 0, 0.1).gate(1).shape(0.3).gain(0.42),
  notes([[74, 1.6, 43, 1], [78, 1, 43, 0.9]]).sound("timpani").adsr(0.001, 0.9, 0, 0.1).lpf(600).gain(0.5),
  hits([[76.5, 0.3, "cajon:6", 0.9], [77.5, 0.3, "cajon:6", 0.9]]).lpf(1400).gain(0.8),
  hits([[76, 0.4, "handclap:3", 0.8], [77, 0.4, "handclap:3", 0.9], [78, 0.6, "handclap:3", 1]]).hpf(250).lpf(5000).gain(1.6),
)).room(0.16);
const party = wide(stack(
  notes([[74, 1.7, "[43,50,55,59,62]", 1], [76, 0.8, "[45,52,57,60,64]", 0.9], [77, 0.8, "[42,50,57,60,62]", 0.9], [78, 1, "[43,50,55,59,62,67]", 1]])
    .sound("supersaw").unison(7).detune(0.16).spread(1).adsr(0.004, 0.7, 0.35, 0.2).lpf(820).gain(0.66),
  // The staircase once more, an octave up and without the hole: D, E, F sharp, a skip, and G
  notes([[76, 0.45, "[59,62]", 0.85], [76.5, 0.3, "[60,64]", 0.8], [77, 0.45, "[62,66]", 0.95], [77.5, 0.3, "[66,69]", 0.8], [78, 1, "[59,62,67]", 1]])
    .sound("marimba").gate(1).adsr(0.002, 0.7, 0, 0.1).lpf(3600).gain(1.1).pan(0.58),
  notes([[74, 1.6, "[55,59,62,67]", 0.9], [78, 1.2, "[55,59,62,67]", 0.8]]).sound("harp").gate(1.2).adsr(0.002, 1, 0, 0.1).lpf(1500).gain(0.8).pan(0.38),
  notes([[78, 1.2, "[67,71]", 0.8]]).sound("vibraphone").gate(1).adsr(0.003, 0.9, 0, 0.1).lpf(3000).gain(0.7).pan(0.62),
)).room(0.2);

export default song({
  title: "Piñata, marimba", bpm: (HIT * 60) / (1058 / 30), bars: BARS, seed: 38, loop: false, tail: 0.14055,
  master: { gain: 1.95, ceiling: -3.6, compressor: { threshold: -12, ratio: 2.5, attack: 0.01, release: 0.1 } },
}, { marimba, tuba, snaps, boots, harp, shine, claps, warm, floor, burst, party });
