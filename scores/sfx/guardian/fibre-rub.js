// Fibre that rubs, three ways. Short, because it is used again and again. The owner chose these three by ear: do not retune them.
// @type sfx
import { add, body, clean, crackle, curve, filter, noise, place, plank, room, rubbing, shape, silence, slips, strokes } from "../../../src/synth.mjs";

const RECIPES = {
  // a dry brush, there and back
  brush(random) {
    const s = 0.44, v = strokes([[0, 0.21, 1], [0.225, 0.43, 0.72]]);
    const out = rubbing(s, random, v, 900, 3600).map((x) => x * 0.32);
    add(out, crackle(s, random, { density: (t) => 1900 * v(t), low: 1300, high: 7500, gain: (t) => 0.3 + 0.7 * v(t) }), { gain: 1 });
    add(out, shape(filter(noise(random, s), "band", 420, { q: 0.8 }), v), { gain: 0.12 });
    return clean(room(place(filter(out, "high", 250), (t) => (t < 0.22 ? -0.2 + 1.8 * t : 0.2 - 1.8 * (t - 0.22))), { seconds: 0.15, wet: 0.05, size: 0.3 }), { start: 0.002, end: 0.02 });
  },

  // a rope that tightens: strands that catch and let go
  rope(random) {
    const s = 0.44, rate = curve([[0, 90], [0.1, 190], [0.27, 360], [0.44, 140]]), v = strokes([[-0.04, 0.46, 1]]);
    const force = slips(s, random, { rate, loose: () => 0.6, weight: (t) => 0.35 + v(t), grit: 0.9 });
    const out = body(force, plank(random, { low: 520, high: 6500, count: 26, ring: 0.03, peak: 1700 }));
    add(out, crackle(s, random, { density: (t) => 900 * v(t) + 60, low: 1500, high: 7000, gain: (t) => 0.4 + v(t) }), { gain: 3 });
    add(out, rubbing(s, random, v, 1200, 1800), { gain: 0.6 });
    return clean(room(place(filter(out, "high", 300), 0.1), { seconds: 0.15, wet: 0.05, size: 0.3 }), { start: 0.001, end: 0.03 });
  },

  // a nail over a coarse weave
  weave(random) {
    const s = 0.42, v = strokes([[0, 0.25, 1], [0.26, 0.41, 0.6]]), out = silence(s);
    for (let t = 0.004; t < s - 0.01;) { // one small knock for each thread, so the hand's speed is heard as a zip
      const speed = v(t); if (speed < 0.06) { t += 0.002; continue; }
      const thread = shape(noise(random, 0.004), (x) => Math.exp(-x / 0.0007));
      add(out, filter(thread, "band", 1500 + 2600 * speed, { q: 1.1 }), { at: t, gain: speed ** 1.2 * random.between(0.6, 1.3) });
      t += random.between(0.93, 1.08) / (50 + 240 * speed);
    }
    add(out, rubbing(s, random, v, 1500, 3500), { gain: 0.07 });
    add(out, crackle(s, random, { density: (t) => 350 * v(t), low: 2000, high: 8000, gain: v }), { gain: 0.3 });
    return clean(room(place(filter(out, "high", 350), -0.1), { seconds: 0.15, wet: 0.05, size: 0.3 }), { start: 0.002, end: 0.02 });
  },
};

export default {
  title: "Fibre rub", hit: "attack", level: "main",
  variants: [{ seed: 4, recipe: "brush" }, { seed: 5, recipe: "rope" }, { seed: 6, recipe: "weave" }],
  make: ({ recipe }, random) => RECIPES[recipe](random),
};
