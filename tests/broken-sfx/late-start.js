// It starts with 60 ms of silence.
// @type sfx
import { clean, noise, place, shape } from "../../src/synth.mjs";

const wait = (side) => { const out = new Float64Array(side.length + 2880); out.set(side, 2880); return out; };
const late = ({ left, right }) => ({ left: wait(left), right: wait(right) });

export default {
  title: "Good hit", hit: "attack", level: "main",
  variants: [{ seed: 1, ring: 0.03 }, { seed: 2, ring: 0.05 }, { seed: 3, ring: 0.08 }],
  make: ({ ring }, random) => late(clean(place(shape(noise(random, 0.4), (t) => Math.exp(-t / ring))), { end: 0.03 })),
};
