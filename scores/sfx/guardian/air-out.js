// Air that comes out, three ways: something that was closed opens, and the hiss drops as the pressure does.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence } from "../../../src/synth.mjs";

/** A jet of air: hiss that is brighter the more pressure is left. */
const jet = (seconds, random, pressure, low, high) => {
  const air = noise(random, seconds), out = filter(air, "band", (t) => low + (high - low) * pressure(t), { q: 0.8 });
  add(out, filter(air, "high", 4500), { gain: 0.35 });
  return shape(filter(out, "high", 450), pressure);
};
const both = (one, other, gain) => { const out = place(one, 0); add(out.left, other(), { gain }); add(out.right, other(), { gain }); return out; };

const RECIPES = {
  // a brake or a valve: it opens at once, holds, and shuts with a small knock
  valve(random) {
    const s = 0.95, p = (t) => Math.min(1, t / 0.004) * (t < 0.42 ? 1 - 0.45 * (t / 0.42) : 0.55 * Math.exp(-(t - 0.42) / 0.035));
    const make = () => jet(s, random, p, 1800, 5200), out = both(make(), make, 0.35);
    for (const [at, gain] of [[0.0005, 1.4], [0.425, 0.7]]) { const knock = filter(shape(noise(random, 0.03), (t) => Math.exp(-t / 0.004)), "band", 850, { q: 1.5 }); add(out.left, knock, { at, gain }); add(out.right, knock, { at, gain }); }
    return clean(room(out, { seconds: 0.5, wet: 0.08, dark: 4500 }), { start: 0.0005, end: 0.1 });
  },

  // a tyre or a bag that empties: the lips of the hole flutter, slower and slower
  flutter(random) {
    const s = 1.17, p = (t) => Math.min(1, t / 0.012) * Math.max(0, 1 - t / 1.12) ** 1.25;
    let turn = 0;
    const lips = Float64Array.from({ length: Math.round(s * 48000) }, (_, i) => { const t = i / 48000; turn += (28 + 62 * p(t)) / 48000 * random.between(0.7, 1.3); return 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(2 * Math.PI * turn)) ** 1.6; });
    const make = () => jet(s, random, p, 1000, 3800).map((v, i) => v * lips[i]);
    return clean(room(both(make(), make, 0.35), { seconds: 0.4, wet: 0.06, dark: 4000 }), { start: 0.002, end: 0.1 });
  },

  // a sealed lid: the seal pops, and what was inside comes out in one breath
  seal(random) {
    const s = 0.9, p = (t) => (t < 0.012 ? 0 : Math.min(1, (t - 0.012) / 0.02) * Math.exp(-(t - 0.012) / 0.21));
    const make = () => jet(s, random, p, 900, 6000), out = both(make(), make, 0.35);
    const pop = silence(0.05).map((_, i) => { const t = i / 48000; return Math.sin(2 * Math.PI * (330 * t + 5 * (1 - Math.exp(-t / 0.006)))) * Math.exp(-t / 0.009); });
    add(out.left, pop, { at: 0.0005, gain: 0.8 }); add(out.right, pop, { at: 0.0005, gain: 0.8 });
    return clean(room(out, { seconds: 0.5, wet: 0.09, dark: 4000 }), { start: 0.0005, end: 0.1 });
  },
};

export default {
  title: "Air out", hit: "attack", level: "main",
  variants: [{ seed: 61, recipe: "valve" }, { seed: 62, recipe: "flutter" }, { seed: 63, recipe: "seal" }],
  make: ({ recipe }, random) => RECIPES[recipe](random),
};
