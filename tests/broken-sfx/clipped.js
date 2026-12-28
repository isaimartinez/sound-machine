// The top of the wave is cut flat.
// @type sfx
import { clean, noise, place, shape } from "../../src/synth.mjs";

const flat = (side) => side.map((v) => Math.max(-0.2, Math.min(0.2, v)));
const cut = ({ left, right }) => ({ left: flat(left), right: flat(right) });

export default {
  title: "Good hit", hit: "attack", level: "main",
  variants: [{ seed: 1, ring: 0.03 }, { seed: 2, ring: 0.05 }, { seed: 3, ring: 0.08 }],
  make: ({ ring }, random) => cut(clean(place(shape(noise(random, 0.4), (t) => Math.exp(-t / ring))), { end: 0.03 })),
};
