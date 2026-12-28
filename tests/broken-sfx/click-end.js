// It is cut while it still sounds.
// @type sfx
import { clean, noise, place, shape } from "../../src/synth.mjs";

/** Only its first 40 ms. */
const cutEnd = ({ left, right }) => ({ left: left.slice(0, 1920), right: right.slice(0, 1920) });

export default {
  title: "Good hit", hit: "attack", level: "main",
  variants: [{ seed: 1, ring: 0.03 }, { seed: 2, ring: 0.05 }, { seed: 3, ring: 0.08 }],
  make: ({ ring }, random) => cutEnd(clean(place(shape(noise(random, 0.4), (t) => Math.exp(-t / ring))), { end: 0.03 })),
};
