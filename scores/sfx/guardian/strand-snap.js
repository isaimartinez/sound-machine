// A strand that breaks, three ways: first the fibres that give up one by one, then the snap, then what was tight flies back.
// @type sfx
import { add, body, clean, crackle, filter, noise, place, plank, room, shape, silence, struck, tone } from "../../../src/synth.mjs";

const burst = (random, seconds, decay, low) => filter(shape(noise(random, seconds), (t) => Math.exp(-t / decay)), "high", low);
/** What was tight flies back: a short pitch that falls as it goes slack. */
const recoil = (seconds, from, to, decay) => shape(tone(seconds, (t) => to + (from - to) * Math.exp(-t / 0.012)), (t) => Math.exp(-t / decay));

const RECIPES = {
  // a tight thread: three faint ticks, a dry snap and a small twang
  thread(random) {
    const out = silence(0.14), snap = 0.05;
    for (const [at, gain] of [[0.001, 0.13], [0.021, 0.17], [0.037, 0.24]]) add(out, burst(random, 0.008, 0.0007, 2500), { at, gain });
    add(out, burst(random, 0.03, 0.0045, 1500), { at: snap, gain: 1 });
    add(out, recoil(0.07, 2300, 1250, 0.009), { at: snap, gain: 0.13 });
    add(out, recoil(0.07, 4700, 2600, 0.006), { at: snap, gain: 0.1 });
    return clean(room(place(out.map((v) => Math.tanh(1.8 * v)), 0.15), { seconds: 0.12, wet: 0.06, size: 0.3 }), { start: 0.0005, end: 0.03 });
  },

  // a cord: its fibres tear in a run, faster and faster, and then it goes all at once
  cord(random) {
    const s = 0.145, snap = 0.072, out = silence(s);
    add(out, crackle(s, random, { density: (t) => (t < snap ? 180 + 1700 * (t / snap) ** 2 : 60), low: 1200, high: 6000, gain: (t) => (t < snap ? 0.2 + 0.3 * (t / snap) : 0.2) }), { gain: 0.45 });
    const crack = silence(0.07);
    add(crack, burst(random, 0.02, 0.003, 700), { gain: 1 });
    add(out, body(crack, plank(random, { low: 380, high: 5000, count: 24, ring: 0.035, peak: 1300 })), { at: snap, gain: 1.1 });
    add(out, crack, { at: snap, gain: 0.6 });
    return clean(room(place(out.map((v) => Math.tanh(1.5 * v)), -0.2), { seconds: 0.12, wet: 0.06, size: 0.3 }), { start: 0.0005, end: 0.03 });
  },

  // a dry stalk: a double crack with a little hollow body
  stalk(random) {
    const out = silence(0.12), force = silence(0.12);
    for (const [at, gain] of [[0.0015, 1], [0.0085, 0.45], [0.031, 0.1], [0.052, 0.05]]) add(force, burst(random, 0.006, 0.0006, 300), { at, gain });
    add(out, body(force, plank(random, { low: 600, high: 7000, count: 28, ring: 0.045, peak: 1900 })), { gain: 1 });
    add(out, force, { gain: 0.7 });
    add(out, struck(0.05, [[1050, 0.03, 0.12], [1730, 0.022, 0.1]]), { at: 0.001 });
    return clean(room(place(out.map((v) => Math.tanh(1.5 * v)), 0.05), { seconds: 0.12, wet: 0.06, size: 0.3 }), { start: 0.001, end: 0.03 });
  },
};

export default {
  title: "Strand snap", hit: "attack", level: "main",
  variants: [{ seed: 11, recipe: "thread" }, { seed: 12, recipe: "cord" }, { seed: 13, recipe: "stalk" }],
  make: ({ recipe }, random) => RECIPES[recipe](random),
};
