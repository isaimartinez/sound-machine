// Its noise comes from Math.random, so no two exports are the same.
// @type sfx
import { clean, noise, place, shape } from "../../src/synth.mjs";

export default {
  title: "Good hit", hit: "attack", level: "main",
  variants: [{ seed: 1, ring: 0.03 }, { seed: 2, ring: 0.05 }, { seed: 3, ring: 0.08 }],
  make: ({ ring }) => clean(place(shape(noise(Math.random, 0.4), (t) => Math.exp(-t / ring))), { end: 0.03 }),
};
