// Earth under a weight: dry soil that gives way. The grains carry it, not the low end, so it is not one more low hit.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence } from "../../../src/synth.mjs";

export default {
  title: "Earth under weight", hit: "attack", level: "main",
  variants: [
    { seed: 2401, seconds: 0.78, grains: 190, coarse: 900, settle: 0.17 },
    { seed: 2402, seconds: 0.66, grains: 140, coarse: 1200, settle: 0.13 },
    { seed: 2403, seconds: 0.88, grains: 250, coarse: 680, settle: 0.22 },
  ],
  make({ seconds, grains, coarse, settle }, random) {
    const sink = (t) => Math.min(1, t / 0.008) * Math.exp(-t / settle);
    const out = shape(filter(filter(noise(random, seconds), "low", coarse), "high", 160), (t) => 0.35 * sink(t));
    for (let i = 0; i < grains; i++) {
      const at = -settle * 1.15 * Math.log(1 - 0.97 * random()); // most of them at once, and then fewer and fewer
      if (at > seconds - 0.03) continue;
      const decay = random.between(0.001, 0.006), hertz = coarse * 2 ** random.between(-0.8, 1.9);
      const grain = filter(shape(noise(random, 0.03), (t) => Math.exp(-t / decay)), "band", hertz, { q: 1.5 });
      add(out, grain, { at, gain: random() ** 2 * 1.1 * (1 - at / seconds) + 0.05 });
    }
    return clean(room(place(out, 0), { seconds: 0.3, wet: 0.07, dark: 2500, size: 0.7 }), { start: 0.001, end: 0.12 });
  },
};
