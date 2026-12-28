// A click: a small plastic button that goes down. Dry, with no pitch to remember.
// @type sfx
import { add, clean, filter, noise, place, shape, silence, struck } from "../../../src/synth.mjs";

export default {
  title: "Click", hit: "attack", level: "detail",
  variants: [
    { seed: 701, body: 620, shell: 1900, back: 0.011 },
    { seed: 702, body: 570, shell: 1740, back: 0.0125 },
    { seed: 703, body: 675, shell: 2090, back: 0.0098 },
  ],
  make({ body, shell, back }, random) {
    const out = silence(0.06);
    const knock = (gain) => {
      const one = struck(0.03, [[body, 0.016, 0.7], [shell, 0.012, 0.5], [shell * 1.83, 0.008, 0.3]]);
      return add(one, filter(shape(noise(random, 0.012), (t) => Math.exp(-t / 0.0012)), "band", shell * 1.5, { q: 0.7 }), { gain }).map((v) => v * gain);
    };
    add(out, knock(1), { at: 0.0005 });
    add(out, knock(0.38), { at: back }); // it touches the bottom and settles
    return clean(place(out, 0), { start: 0.0005, end: 0.015 });
  },
};
