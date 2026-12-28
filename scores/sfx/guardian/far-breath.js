// A breath far away, three ways. Only air, at the end of a large dark place: no voice, no growl, and the mouth never moves, so it says nothing.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence } from "../../../src/synth.mjs";

/** Air through a throat and a mouth: soft bands that stay where they are, [[hertz, q, gain], …]. */
const airway = (seconds, random, bands, open) => {
  const out = silence(seconds), air = noise(random, seconds);
  for (const [hertz, q, gain] of bands) add(out, filter(air, "band", (t) => hertz * (0.94 + 0.1 * open(t)), { q }), { gain });
  return shape(out, (t) => open(t) ** 1.3);
};
/** One breath from `from` to `to`, which is strongest at `top` (from 0 to 1). */
const breath = (from, to, top, strength) => (t) => { const x = (t - from) / (to - from); return x <= 0 || x >= 1 ? 0 : strength * Math.sin((Math.PI / 2) * (x < top ? x / top : (1 - x) / (1 - top))) ** (x < top ? 1.1 : 1.5); };
const IN = [[1250, 2.2, 0.6], [2300, 2.4, 1], [3600, 2, 0.6]], OUT = [[620, 1.8, 0.8], [1350, 2.2, 1], [2500, 2, 0.45]];
const away = (sound, wet) => clean(room(place(filter(filter(sound, "high", 330), "low", 5200), 0), { seconds: 1.5, wet, dark: 3400, size: 1.6 }), { start: 0.02, end: 0.3 });

const RECIPES = {
  // it takes air and lets it go
  whole(random) {
    const s = 2.35, out = airway(s, random, IN, breath(0, 0.85, 0.6, 0.75));
    add(out, airway(s, random, OUT, breath(0.98, 2.2, 0.2, 1)));
    return away(out, 0.28);
  },

  // only the way out, long and tired
  release(random) {
    const s = 2.2;
    return away(airway(s, random, OUT, breath(0, 1.95, 0.13, 1)), 0.3);
  },

  // asleep, through the nose: narrow and even, in and out
  nose(random) {
    const s = 2.4, narrow = (k) => [[950 * k, 3.5, 0.7], [1900 * k, 4, 1], [3100 * k, 3, 0.5]];
    const out = airway(s, random, narrow(1.2), breath(0, 0.95, 0.5, 0.8));
    add(out, airway(s, random, narrow(0.82), breath(1.1, 2.2, 0.3, 1)));
    return away(out, 0.26);
  },
};

export default {
  title: "Far breath", hit: "attack", level: "main",
  variants: [{ seed: 41, recipe: "whole" }, { seed: 42, recipe: "release" }, { seed: 43, recipe: "nose" }],
  make: ({ recipe }, random) => RECIPES[recipe](random),
};
