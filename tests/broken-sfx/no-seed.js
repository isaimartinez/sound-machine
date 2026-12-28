// Its variants do not say their seed.
// @type sfx
import { clean, noise, place, shape } from "../../src/synth.mjs";

export default {
  title: "Good hit", hit: "attack", level: "main",
  variants: [{ ring: 0.03 }, { ring: 0.05 }, { ring: 0.08 }],
  make: ({ ring }, random) => clean(place(shape(noise(random, 0.4), (t) => Math.exp(-t / ring))), { end: 0.03 }),
};
