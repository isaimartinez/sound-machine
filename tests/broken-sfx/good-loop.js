// Nothing wrong with it. The other ambiences of this folder are this one with one thing changed.
// @type sfx
import { cleanLoop, filter, noise, place } from "../../src/synth.mjs";

export default {
  title: "Good ambience", hit: null, level: "background", loop: true,
  variants: [{ seed: 1, hertz: 300 }, { seed: 2, hertz: 600 }, { seed: 3, hertz: 1200 }],
  make: ({ hertz }, random) => cleanLoop(place(filter(noise(random, 3), "low", hertz, { loop: true }))),
};
