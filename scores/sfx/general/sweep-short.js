// A short sweep: air that passes from one side to the other.
// @type sfx
import { add, clean, filter, noise, place, room, shape } from "../../../src/synth.mjs";

export default {
  title: "Short sweep", hit: "loudest", level: "main",
  variants: [
    { seed: 101, seconds: 0.48, peak: 0.24, low: 500, high: 4200, from: -0.7, to: 0.7 },
    { seed: 102, seconds: 0.42, peak: 0.18, low: 700, high: 5600, from: 0.7, to: -0.6 },
    { seed: 103, seconds: 0.55, peak: 0.31, low: 380, high: 3300, from: -0.5, to: 0.8 },
  ],
  make({ seconds, peak, low, high, from, to }, random) {
    // up slowly and down faster, for the level and for the pitch
    const bell = (t) => Math.sin((Math.PI / 2) * Math.min(1, t < peak ? t / peak : (seconds - t) / (seconds - peak)));
    const pitch = (t) => low * (high / low) ** (bell(t) ** 1.5);
    const air = filter(noise(random, seconds), "band", pitch, { q: 1.6 });
    add(air, filter(noise(random, seconds), "band", (t) => pitch(t) * 0.45, { q: 0.9 }), { gain: 0.7 });
    add(air, filter(noise(random, seconds), "high", 7000), { gain: 0.12 });
    const pass = place(shape(air, (t) => bell(t) ** 2.6), (t) => from + (to - from) * (t / seconds));
    return clean(room(pass, { seconds: 0.25, wet: 0.08, size: 0.5 }), { start: 0.01, end: 0.05 });
  },
};
