// It is 9 dB louder at its end than at its start.
// @type sfx
import { cleanLoop, filter, noise, place, shape } from "../../src/synth.mjs";

export default {
  title: "Good ambience", hit: null, level: "background", loop: true,
  variants: [{ seed: 1, hertz: 300 }, { seed: 2, hertz: 600 }, { seed: 3, hertz: 1200 }],
  make: ({ hertz }, random) => cleanLoop(place(shape(filter(noise(random, 3), "low", hertz, { loop: true }), (t) => 1 + 0.6 * t))),
};
