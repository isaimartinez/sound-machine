// Its three variants are the same sound: the noise changes, and nothing else.
// @type sfx
import { clean, noise, place, randomFrom, shape } from "../../src/synth.mjs";

export default {
  title: "Good hit", hit: "attack", level: "main",
  variants: [{ seed: 1, ring: 0.03 }, { seed: 2, ring: 0.05 }, { seed: 3, ring: 0.08 }],
  make: (_) => clean(place(shape(noise(randomFrom(7), 0.4), (t) => Math.exp(-t / 0.05))), { end: 0.03 }),
};
