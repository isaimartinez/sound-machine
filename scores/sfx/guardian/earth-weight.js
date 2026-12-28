// Earth under a weight, three ways. Its grains carry it, not a low thud, so it is not one more low hit.
// @type sfx
import { add, body, clean, crackle, curve, filter, noise, place, plank, room, shape, silence, slips } from "../../../src/synth.mjs";

/** A press [from, to, strength]: quick to load and slow to let go. */
const press = (list) => (t) => list.reduce((v, [from, to, strength]) => { const x = (t - from) / (to - from); return x <= 0 || x >= 1 ? v : v + strength * Math.min(1, x / 0.12) * (1 - x) ** 1.3; }, 0);
/** Soil that is pressed: small stones that turn, finer grit between them, and the mass that sinks. */
const soil = (s, random, p, { stones, grit, low }) => {
  const out = crackle(s, random, { density: (t) => stones * p(t), low: 500, high: 2600, gain: (t) => 0.35 + 0.8 * p(t), decays: [0.0015, 0.006] });
  add(out, crackle(s, random, { density: (t) => grit * p(t) ** 0.7, low: 2200, high: 7500, gain: (t) => 0.3 + 0.5 * p(t), decays: [0.0003, 0.0014] }), { gain: 0.8 });
  add(out, shape(filter(filter(noise(random, s), "low", low), "high", 140), (t) => p(t) ** 1.4), { gain: 0.55 });
  return out;
};

const RECIPES = {
  // a step on dry, stony ground: the heel, and then the sole that rolls over it
  step(random) {
    const s = 0.62, p = press([[0, 0.2, 1], [0.15, 0.58, 0.8]]);
    return clean(room(place(soil(s, random, p, { stones: 520, grit: 1300, low: 520 }), 0), { seconds: 0.25, wet: 0.05, dark: 3000, size: 0.6 }), { start: 0.001, end: 0.08 });
  },

  // a bank that gives way: a dull push, and the crumbs that roll down after it, fewer and fewer
  crumble(random) {
    const s = 0.88, p = press([[0, 0.22, 1]]), fall = (t) => Math.exp(-t / 0.24);
    const out = soil(s, random, p, { stones: 420, grit: 700, low: 620 });
    add(out, crackle(s, random, { density: (t) => 230 * fall(t) + 12, low: 650, high: 3800, gain: (t) => 0.25 + 0.75 * fall(t), decays: [0.001, 0.005] }), { gain: 1 });
    return clean(room(place(out, (t) => -0.2 + 0.45 * t), { seconds: 0.3, wet: 0.06, dark: 3000, size: 0.7 }), { start: 0.001, end: 0.1 });
  },

  // packed ground that is squeezed slowly: it grinds, grain against grain
  packed(random) {
    const s = 0.86, load = (t) => Math.sin(Math.PI * Math.min(1, (t + 0.05) / 0.91)) ** 0.8;
    const force = slips(s, random, { rate: curve([[0, 70], [0.35, 150], [0.86, 55]]), loose: () => 0.95, weight: (t) => load(t) * (random() < 0.15 ? 1.8 : 0.9), grit: 1.3 });
    const out = body(force, plank(random, { low: 260, high: 3600, count: 30, ring: 0.022, peak: 750 }));
    add(out, crackle(s, random, { density: (t) => 650 * load(t), low: 1200, high: 6500, gain: load, decays: [0.0004, 0.002] }), { gain: 2.4 });
    add(out, shape(filter(filter(noise(random, s), "low", 700), "high", 160), load), { gain: 0.8 });
    return clean(room(place(out, 0.05), { seconds: 0.25, wet: 0.05, dark: 2800, size: 0.6 }), { start: 0.001, end: 0.1 });
  },
};

export default {
  title: "Earth under weight", hit: "attack", level: "main",
  variants: [{ seed: 21, recipe: "step" }, { seed: 22, recipe: "crumble" }, { seed: 23, recipe: "packed" }],
  make: ({ recipe }, random) => RECIPES[recipe](random),
};
