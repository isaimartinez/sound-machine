// Air that comes out: a pressure let go at once, that empties and goes dull as it ends.
// @type sfx
import { add, clean, filter, noise, place, room, shape } from "../../../src/synth.mjs";

export default {
  title: "Air out", hit: "attack", level: "main",
  variants: [
    { seed: 2801, seconds: 1.1, open: 6200, shut: 1500, empty: 0.3 },
    { seed: 2802, seconds: 0.9, open: 7800, shut: 2000, empty: 0.22 },
    { seed: 2803, seconds: 1.18, open: 4900, shut: 1100, empty: 0.38 },
  ],
  make({ seconds, open, shut, empty }, random) {
    const left = (t) => Math.min(1, t / 0.018) * Math.exp(-t / empty);
    const one = () => {
      const air = filter(noise(random, seconds), "band", (t) => shut * (open / shut) ** Math.exp(-t / (empty * 1.2)), { q: 1 });
      add(air, filter(noise(random, seconds), "band", (t) => 0.5 * shut * (open / shut) ** Math.exp(-t / empty), { q: 3 }), { gain: 0.5 });
      return shape(filter(air, "high", 500), left);
    };
    const middle = place(one(), 0);
    add(middle.left, one(), { gain: 0.4 });
    add(middle.right, one(), { gain: 0.4 });
    return clean(room(middle, { seconds: 0.6, wet: 0.08, dark: 5000 }), { start: 0.002, end: 0.12 });
  },
};
