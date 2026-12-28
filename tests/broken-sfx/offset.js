// The wave is not centred on zero.
// @type sfx
import { clean, noise, place, shape } from "../../src/synth.mjs";

const raise = (side) => side.map((v, i) => v + 0.03 * Math.sin((Math.PI * i) / side.length));
const lift = ({ left, right }) => ({ left: raise(left), right: raise(right) });

export default {
  title: "Good hit", hit: "attack", level: "main",
  variants: [{ seed: 1, ring: 0.03 }, { seed: 2, ring: 0.05 }, { seed: 3, ring: 0.08 }],
  make: ({ ring }, random) => lift(clean(place(shape(noise(random, 0.4), (t) => Math.exp(-t / ring))), { end: 0.03 })),
};
