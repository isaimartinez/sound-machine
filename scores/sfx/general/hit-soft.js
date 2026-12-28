// A soft hit: something padded that lands on wood.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence, struck, tone } from "../../../src/synth.mjs";

export default {
  title: "Soft hit", hit: "attack", level: "main",
  variants: [
    { seed: 301, pitch: 92, body: 210, felt: 900, ring: 0.3 },
    { seed: 302, pitch: 78, body: 176, felt: 700, ring: 0.36 },
    { seed: 303, pitch: 108, body: 252, felt: 1250, ring: 0.24 },
  ],
  make({ pitch, body, felt, ring }, random) {
    const seconds = 0.5, out = silence(seconds);
    add(out, shape(tone(seconds, (t) => pitch * (1 + 0.7 * Math.exp(-t / 0.018))), (t) => Math.exp(-t / (ring / 4))));
    add(out, struck(seconds, [[body, ring, 0.45], [body * 1.59, ring * 0.6, 0.25], [body * 2.72, ring * 0.35, 0.14]]));
    add(out, filter(shape(noise(random, 0.08), (t) => Math.exp(-t / 0.011)), "low", felt), { gain: 0.9 });
    return clean(room(place(out, 0), { seconds: 0.35, wet: 0.06, dark: 2500, size: 0.6 }), { start: 0.001, end: 0.12 });
  },
};
