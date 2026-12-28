// A tick: the escapement of a small clock. It rings a little, and that sets it apart from the click.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence, struck } from "../../../src/synth.mjs";

export default {
  title: "Tick", hit: "attack", level: "detail",
  variants: [
    { seed: 901, metal: 2750, box: 830 },
    { seed: 902, metal: 2380, box: 720 },
    { seed: 903, metal: 3240, box: 960 },
  ],
  make({ metal, box }, random) {
    const out = silence(0.12);
    add(out, struck(0.1, [[metal, 0.05, 0.5], [metal * 1.51, 0.036, 0.35], [metal * 2.37, 0.022, 0.3], [box, 0.03, 0.35]]), { at: 0.0005 });
    add(out, filter(shape(noise(random, 0.004), (t) => Math.exp(-t / 0.0004)), "high", 3000), { at: 0.0005, gain: 0.5 });
    return clean(room(place(out, 0), { seconds: 0.12, wet: 0.07, size: 0.25 }), { start: 0.0005, end: 0.04 });
  },
};
