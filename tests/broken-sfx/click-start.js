// It starts at full level, with no fade.
// @type sfx
import { clean, noise, place, shape } from "../../src/synth.mjs";

/** Without its first 5 ms, fade included. */
const cutStart = ({ left, right }) => ({ left: left.slice(240), right: right.slice(240) });

export default {
  title: "Good hit", hit: "attack", level: "main",
  variants: [{ seed: 1, ring: 0.03 }, { seed: 2, ring: 0.05 }, { seed: 3, ring: 0.08 }],
  make: ({ ring }, random) => cutStart(clean(place(shape(noise(random, 0.4), (t) => Math.exp(-t / ring))), { end: 0.03 })),
};
