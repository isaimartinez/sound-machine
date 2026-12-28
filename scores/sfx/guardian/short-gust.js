// A short gust of wind: it comes, shakes and leaves, with a faint whistle on some edge.
// @type sfx
import { add, clean, filter, noise, place, room, shape } from "../../../src/synth.mjs";

export default {
  title: "Short gust", hit: "loudest", level: "main",
  variants: [
    { seed: 2701, seconds: 0.95, peak: 0.36, wind: 800, whistle: 1650, shake: 7, pan: -0.5 },
    { seed: 2702, seconds: 0.8, peak: 0.26, wind: 1050, whistle: 2150, shake: 9.5, pan: 0.5 },
    { seed: 2703, seconds: 1, peak: 0.46, wind: 620, whistle: 1300, shake: 5.5, pan: 0.1 },
  ],
  make({ seconds, peak, wind, whistle, shake, pan }, random) {
    const start = random();
    const swell = (t) => Math.sin((Math.PI / 2) * Math.max(0, t < peak ? t / peak : (seconds - t) / (seconds - peak))) ** 1.7;
    const gust = (t) => swell(t) * (1 + 0.28 * Math.sin(2 * Math.PI * (start + shake * t)) + 0.12 * Math.sin(2 * Math.PI * (start * 3 + shake * 2.3 * t)));
    const one = () => {
      const air = filter(noise(random, seconds), "band", (t) => wind * (0.6 + 0.9 * swell(t)), { q: 0.7 });
      add(air, filter(noise(random, seconds), "band", (t) => whistle * (0.85 + 0.25 * gust(t)), { q: 9 }), { gain: 0.8 });
      add(air, filter(noise(random, seconds), "high", 3500), { gain: 0.16 });
      return shape(filter(air, "high", 350), gust);
    };
    const near = place(one(), pan), wide = { left: one(), right: one() };
    add(near.left, wide.left, { gain: 0.45 });
    add(near.right, wide.right, { gain: 0.45 });
    return clean(room(near, { seconds: 0.5, wet: 0.08, dark: 4000 }), { start: 0.01, end: 0.1 });
  },
};
