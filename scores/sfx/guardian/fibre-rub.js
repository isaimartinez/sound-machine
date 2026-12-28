// Fibre that rubs: dry strands that catch and let go, many times a second. Short, because it is used again and again.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence } from "../../../src/synth.mjs";

export default {
  title: "Fibre rub", hit: "attack", level: "main",
  variants: [
    { seed: 2101, seconds: 0.4, pitch: 2500, slow: 70, fast: 175, turn: 0.4, from: -0.25, to: 0.2 },
    { seed: 2102, seconds: 0.34, pitch: 3300, slow: 95, fast: 230, turn: 0.25, from: 0.3, to: -0.1 },
    { seed: 2103, seconds: 0.44, pitch: 1900, slow: 55, fast: 140, turn: 0.55, from: -0.1, to: -0.35 },
  ],
  make({ seconds, pitch, slow, fast, turn, from, to }, random) {
    const done = (t) => t / seconds;
    const push = (t) => Math.min(1, t / 0.012) * (1 - done(t)) ** 1.3; // the hand is quick at first and then lets go
    const speed = (t) => slow + (fast - slow) * Math.max(0, 1 - Math.abs(done(t) - turn) / Math.max(turn, 1 - turn));
    const out = shape(filter(noise(random, seconds), "band", (t) => pitch * (1.5 + 0.5 * speed(t) / fast), { q: 1.1 }), (t) => 0.22 * push(t));
    for (let t = 0.001; t < seconds - 0.02; t += random.between(0.55, 1.5) / speed(t)) {
      const decay = random.between(0.0008, 0.003);
      const strand = filter(shape(noise(random, 0.014), (s) => Math.exp(-s / decay)), "band", pitch * 2 ** random.between(-0.7, 0.8), { q: 2 });
      add(out, strand, { at: t, gain: push(t) * random.between(0.4, 1.5) });
    }
    const rub = place(filter(out, "high", 600), (t) => from + (to - from) * done(t));
    return clean(room(rub, { seconds: 0.15, wet: 0.05, size: 0.3 }), { start: 0.001, end: 0.05 });
  },
};
