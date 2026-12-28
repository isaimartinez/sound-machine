// A cut: a blade that closes. The snap comes at once, and the air it moved falls away behind it.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence, struck } from "../../../src/synth.mjs";

export default {
  title: "Cut", hit: "attack", level: "main",
  variants: [
    { seed: 601, rush: 0.13, blade: 3150, dull: 240, bright: 7000 },
    { seed: 602, rush: 0.1, blade: 3720, dull: 290, bright: 8600 },
    { seed: 603, rush: 0.16, blade: 2680, dull: 205, bright: 5600 },
  ],
  make({ rush, blade, dull, bright }, random) {
    const seconds = 0.22, out = silence(seconds);
    const snap = filter(shape(noise(random, 0.12), (t) => Math.exp(-t / 0.006)), "high", 1500);
    add(snap, struck(0.12, [[blade, 0.07, 0.4], [blade * 1.73, 0.05, 0.3], [blade * 2.61, 0.035, 0.2], [dull, 0.06, 0.7]]));
    add(out, snap.map((v) => Math.tanh(1.8 * v))); // rounded, so that it is loud without a sharp peak
    const air = filter(noise(random, rush), "band", (t) => bright * (1400 / bright) ** (t / rush), { q: 1.8 });
    add(out, shape(air, (t) => Math.min(1, t / 0.004) * (1 - t / rush) ** 1.6), { gain: 0.45 });
    return clean(room(place(out, 0.05), { seconds: 0.15, wet: 0.05, size: 0.3 }), { start: 0.001, end: 0.03 });
  },
};
