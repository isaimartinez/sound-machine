// Nothing wrong with it. The other hits of this folder are this one with one thing changed.
// @type sfx
import { clean, noise, place, shape } from "../../src/synth.mjs";

export default {
  title: "Good hit", hit: "attack", level: "main",
  variants: [{ seed: 1, ring: 0.03 }, { seed: 2, ring: 0.05 }, { seed: 3, ring: 0.08 }],
  make: ({ ring }, random) => clean(place(shape(noise(random, 0.4), (t) => Math.exp(-t / ring))), { end: 0.03 }),
};
