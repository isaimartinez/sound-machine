// A long sweep: something large that goes by, deeper and slower than the short one.
// @type sfx
import { add, clean, filter, noise, place, room, shape } from "../../../src/synth.mjs";

export default {
  title: "Long sweep", hit: "loudest", level: "main",
  variants: [
    { seed: 201, seconds: 1.7, peak: 0.95, low: 160, high: 2300, flutter: 9, from: -0.8, to: 0.8 },
    { seed: 202, seconds: 1.5, peak: 0.72, low: 210, high: 3000, flutter: 13, from: 0.8, to: -0.8 },
    { seed: 203, seconds: 1.95, peak: 1.22, low: 120, high: 1700, flutter: 6, from: -0.6, to: 0.9 },
  ],
  make({ seconds, peak, low, high, flutter, from, to }, random) {
    const tail = 0.35, length = seconds - tail;
    const bell = (t) => (t >= length ? 0 : Math.sin((Math.PI / 2) * (t < peak ? t / peak : (length - t) / (length - peak))));
    const pitch = (t) => low * (high / low) ** (bell(t) ** 1.3);
    const air = filter(noise(random, seconds), "band", pitch, { q: 1.3 });
    add(air, filter(noise(random, seconds), "band", (t) => pitch(t) * 0.3, { q: 0.8 }), { gain: 1.2 });
    add(air, filter(noise(random, seconds), "band", (t) => pitch(t) * 2.6, { q: 2.5 }), { gain: 0.3 });
    const start = random() * 6;
    const moving = shape(air, (t) => bell(t) ** 2.4 * (1 + 0.18 * Math.sin(start + 2 * Math.PI * flutter * t)));
    const pass = place(moving, (t) => from + (to - from) * Math.min(1, t / length));
    return clean(room(pass, { seconds: 0.9, wet: 0.12, dark: 4000 }), { start: 0.02, end: 0.15 });
  },
};
