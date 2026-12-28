// Wood that creaks under a slow weight, three ways. The owner chose these three by ear: do not retune them.
// @type sfx
import { add, body, clean, crackle, curve, filter, noise, place, plank, room, shape, silence, slips } from "../../../src/synth.mjs";

const RECIPES = {
  // an old door: single ticks that run together until they squeal, and come apart again
  door(random) {
    const s = 0.86, rate = curve([[0, 17], [0.16, 34], [0.3, 120], [0.42, 235], [0.58, 290], [0.7, 170], [0.8, 60], [0.86, 25]]);
    const force = slips(s, random, { rate, loose: (t) => Math.min(0.55, 9 / rate(t)), weight: (t) => 0.8 + 0.5 * Math.sin((Math.PI * t) / s), grit: 0.3 });
    const wood = body(force, plank(random, { low: 190, high: 6000, count: 46, ring: 0.11, peak: 900 }));
    add(wood, filter(force, "high", 1200), { gain: 0.5 });
    return clean(room(place(wood, -0.1), { seconds: 0.45, wet: 0.1, dark: 3500, size: 0.8 }), { start: 0.001, end: 0.06 });
  },

  // a board that gives way: heavy cracks, closer and closer, each one a few slips at once
  board(random) {
    const s = 0.88, force = silence(s);
    let t = 0.002, gap = 0.115;
    for (let i = 0; t < s - 0.12; i++) { // heavy cracks, each one a few slips at once, closer and closer
      const strength = i === 0 ? 1.5 : random.between(0.35, 1.25);
      let at = t;
      for (let k = 0, n = 2 + Math.floor(random() * 4); k < n; k++) {
        add(force, shape(noise(random, 0.003), (x) => Math.exp(-x / 0.00035)), { at, gain: 0.8 * strength / (1 + 0.6 * k) });
        add(force, silence(0.001).map((_, j) => Math.sin((Math.PI * j) / 48)), { at, gain: strength / (1 + 0.6 * k) });
        at += random.between(0.0015, 0.009);
      }
      t += gap * random.between(0.6, 1.4); gap = Math.max(0.026, gap * 0.8);
    }
    const wood = body(force, plank(random, { low: 120, high: 5000, count: 50, ring: 0.2, peak: 480 }));
    add(wood, filter(force, "high", 900), { gain: 0.35 });
    return clean(room(place(wood, 0.1), { seconds: 0.5, wet: 0.1, dark: 3000, size: 0.9 }), { start: 0.0005, end: 0.1 });
  },

  // a trunk that bends: low and rough
  trunk(random) {
    const s = 0.88, rate = curve([[0, 24], [0.25, 46], [0.5, 82], [0.62, 68], [0.88, 27]]);
    const force = slips(s, random, { rate, loose: () => 0.32, weight: (t) => (0.6 + 0.6 * Math.sin((Math.PI * t) / s)) * (random() < 0.12 ? 1.9 : 1), grit: 0.5 });
    const wood = body(force, plank(random, { low: 130, high: 4200, count: 44, ring: 0.15, peak: 420 }));
    add(wood, crackle(s, random, { density: () => 45, low: 900, high: 4500, gain: () => 1.2 }), { gain: 1 });
    return clean(room(place(wood, 0), { seconds: 0.6, wet: 0.12, dark: 2600, size: 1 }), { start: 0.001, end: 0.08 });
  },
};

export default {
  title: "Wood creak", hit: "attack", level: "main",
  variants: [{ seed: 1, recipe: "door" }, { seed: 2, recipe: "board" }, { seed: 3, recipe: "trunk" }],
  make: ({ recipe }, random) => RECIPES[recipe](random),
};
