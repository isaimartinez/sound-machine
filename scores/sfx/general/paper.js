// Paper: a sheet that is turned. Many tiny cracks over a soft rub, and a last one when it lies down.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence } from "../../../src/synth.mjs";

export default {
  title: "Paper", hit: "loudest", level: "detail",
  variants: [
    { seed: 801, seconds: 0.62, turn: 0.22, land: 0.43, cracks: 230, stiff: 3000 },
    { seed: 802, seconds: 0.54, turn: 0.17, land: 0.36, cracks: 170, stiff: 3700 },
    { seed: 803, seconds: 0.74, turn: 0.29, land: 0.53, cracks: 300, stiff: 2500 },
  ],
  make({ seconds, turn, land, cracks, stiff }, random) {
    const hump = (t, at, width) => Math.exp(-(((t - at) / width) ** 2));
    const rub = (t) => 0.7 * hump(t, turn, 0.1) + 0.5 * hump(t, land, 0.035);
    const out = shape(filter(noise(random, seconds), "band", (t) => stiff * (0.7 + 0.8 * hump(t, turn, 0.12)), { q: 0.8 }), (t) => 0.3 * rub(t));
    for (let i = 0; i < cracks; i++) {
      const lands = random() < 0.25, spread = (random() + random() + random()) / 1.5 - 1; // most of them near the middle
      const at = lands ? land + spread * 0.05 : turn + spread * 0.2;
      if (at < 0.005 || at > seconds - 0.02) continue;
      const decay = random.between(0.0004, 0.0025), hertz = stiff * 2 ** random.between(-1.2, 1.3);
      const crack = filter(shape(noise(random, 0.012), (t) => Math.exp(-t / decay)), "band", hertz, { q: 1.2 });
      add(out, crack, { at, gain: random() ** 3 * 1.6 + 0.08 });
    }
    const lies = filter(shape(noise(random, 0.05), (t) => Math.exp(-t / 0.012)), "low", 900);
    add(out, lies, { at: land, gain: 0.5 });
    const sheet = place(filter(out, "high", 250), (t) => 0.35 - (0.7 * t) / seconds);
    return clean(room(sheet, { seconds: 0.2, wet: 0.05, size: 0.4 }), { start: 0.01, end: 0.05 });
  },
};
