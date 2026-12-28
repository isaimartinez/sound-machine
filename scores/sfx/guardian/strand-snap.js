// A strand that breaks: a sharp tear, the short twang of what was tight, and a last fibre or two.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence, struck } from "../../../src/synth.mjs";

export default {
  title: "Strand snap", hit: "attack", level: "main",
  variants: [
    { seed: 2301, tight: 1450, last: [0.021, 0.047], pan: 0.2 },
    { seed: 2302, tight: 1800, last: [0.034], pan: -0.25 },
    { seed: 2303, tight: 1180, last: [0.016, 0.029, 0.062], pan: 0.05 },
  ],
  make({ tight, last, pan }, random) {
    const out = silence(0.14);
    const tear = (gain, decay) => filter(shape(noise(random, 0.02), (t) => gain * Math.exp(-t / decay)), "high", 2600);
    add(out, tear(1.1, 0.0035), { at: 0.0005 });
    add(out, struck(0.13, [[tight, 0.06, 0.24], [tight * 2.03, 0.055, 0.32], [tight * 3.09, 0.045, 0.34], [tight * 4.2, 0.034, 0.3]]), { at: 0.0005 });
    for (const [i, at] of last.entries()) add(out, tear(0.6 / (i + 1), 0.0016), { at });
    // rounded, so that it is loud without a sharp peak
    return clean(room(place(out.map((v) => Math.tanh(2.2 * v)), pan), { seconds: 0.12, wet: 0.05, size: 0.3 }), { start: 0.0005, end: 0.04 });
  },
};
