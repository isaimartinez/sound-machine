// An electric hum that grows and is cut: a mains buzz with an unsteady contact. Its hit is the end.
// @type sfx
import { add, clean, filter, noise, place, shape, silence, tone } from "../../../src/synth.mjs";

export default {
  title: "Electric hum", hit: "end", level: "main",
  variants: [
    { seed: 2501, seconds: 0.38, mains: 120, bright: 2100, flutter: 23 },
    { seed: 2502, seconds: 0.33, mains: 100, bright: 2800, flutter: 31 },
    { seed: 2503, seconds: 0.4, mains: 140, bright: 1550, flutter: 17 },
  ],
  make({ seconds, mains, bright, flutter }, random) {
    const buzz = silence(seconds);
    // each one starts at its own point: all together they would make one sharp peak
    for (let k = 1; k * mains < 7000; k++) add(buzz, tone(seconds, k * mains, random()), { gain: (k % 2 ? 1 : 0.7) / k ** 0.55 });
    const out = filter(buzz, "band", (t) => bright * (0.55 + 0.45 * (t / seconds)), { q: 1.3 });
    add(out, filter(buzz, "low", 500), { gain: 0.06 });
    const spark = filter(noise(random, seconds), "high", 4000).map((v) => (random() < 0.004 ? v * 4 : 0)); // the contact spits
    add(out, filter(spark, "band", 5200, { q: 1 }), { gain: 0.8 });
    const start = random();
    const grow = (t) => (0.12 + 0.88 * (t / seconds) ** 1.4) * (1 - 0.3 * (0.5 + 0.5 * Math.sin(2 * Math.PI * (start + flutter * t))));
    return clean(place(shape(out, grow), 0.1), { start: 0.004, end: 0.006 });
  },
};
