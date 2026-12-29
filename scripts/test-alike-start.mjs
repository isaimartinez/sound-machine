// Does `sm like` tell a sound that opens slowly from one that is whole at once? Each of our instruments is asked for as it is and with
// its first `slow` seconds faded in, with its own name left out, and the first place is looked at. One line for each weight of the start:
//   node scripts/test-alike-start.mjs [weight …]      about a minute
import { played, profile, rank } from "../src/alike.mjs";
import { filter, noise, randomFrom, RATE } from "../src/synth.mjs";

const NOTES = { bass: [33], lead: [64], chord: [48, 55, 60, 63] }, SECONDS = 1, SLOW = [0, 0.25, 0.6];
const weights = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : [undefined];
/** ms until the sound has reached its loudest tenth of a second, less 6 dB. */
const opens = ({ left, right }) => {
  const step = 0.02 * RATE, levels = [];
  for (let i = 0; i + step <= left.length; i += step) { let sum = 0; for (let j = i; j < i + step; j++) sum += left[j] ** 2 + right[j] ** 2; levels.push(sum); }
  const smooth = levels.map((_, i) => levels.slice(Math.max(0, i - 2), i + 3).reduce((a, b) => a + b, 0) / levels.slice(Math.max(0, i - 2), i + 3).length), top = Math.max(...smooth);
  return 20 * levels.findIndex((v) => v > top / 4);
};
const middle = (list) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)];

for (const kind of Object.keys(NOTES)) {
  const list = await played(kind, NOTES[kind], SECONDS), random = randomFrom(5);
  const mine = kind === "chord" ? list : list.filter((_, i, all) => all.findIndex(({ call }) => call === all[i].call) === i);
  const time = new Map(list.map((entry) => [entry, opens(entry.audio)]));
  const asked = mine.flatMap((entry) => SLOW.map((slow) => {
    const under = noise(random, entry.audio.left.length / RATE + 0.01), top = entry.audio.left.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const change = (side) => filter(Float64Array.from(side, (v, i) => v * (slow ? Math.min(1, i / (slow * RATE)) ** 2 : 1)), "low", 11000).map((v, i) => v + 0.02 * top * under[i]);
    const audio = { left: Float32Array.from(change(entry.audio.left)), right: Float32Array.from(change(entry.audio.right)), sampleRate: RATE };
    return { entry, slow, time: opens(audio), picture: profile(audio) };
  }));
  for (const weight of weights) for (const slow of SLOW) {
    let same = 0, wrong = 0, count = 0; const far = [];
    for (const one of asked) if (one.slow === slow) {
      const ranked = rank(one.picture, list, kind, undefined, weight);
      if (ranked[0].entry.family === one.entry.family) same++;
      const first = ranked.find(({ entry }) => entry.family !== one.entry.family);
      count++; far.push(first.distance);
      if (Math.abs(Math.log2((time.get(first.entry) + 40) / (one.time + 40))) > 1.5) wrong++;
    }
    console.log(`${kind.padEnd(6)} weight ${String(weight ?? "as it is").padEnd(9)} opened in ${String(slow).padEnd(5)} itself first ${String(same).padStart(3)} of ${count}; without itself, the first starts very differently ${String(wrong).padStart(3)}, at ${middle(far).toFixed(1)} dB`);
  }
}
