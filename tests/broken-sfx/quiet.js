// One spike of a millisecond takes all the room there is, so the rest of the hit stays too low.
// @type sfx
import { add, clean, noise, place, shape, tone } from "../../src/synth.mjs";

export default {
  title: "Good hit", hit: "attack", level: "main",
  variants: [{ seed: 1, ring: 0.03 }, { seed: 2, ring: 0.05 }, { seed: 3, ring: 0.08 }],
  make: ({ ring }, random) => clean(place(add(shape(noise(random, 0.4), (t) => Math.exp(-t / ring)), tone(0.001, 1000), { at: 0.02, gain: 15 })), { end: 0.1 }),
};
