// A breath far away: its distance is in the room and the dull tone, not in the volume. Only air, let out slowly at the end of a large dark place. No voice and no low growl in it.
// @type sfx
import { add, clean, filter, noise, place, room, shape } from "../../../src/synth.mjs";

export default {
  title: "Far breath", hit: "attack", level: "main",
  variants: [
    { seed: 2601, seconds: 2.45, rise: 0.55, mouth: 900, fall: 0.62 },
    { seed: 2602, seconds: 2.2, rise: 0.4, mouth: 1150, fall: 0.55 },
    { seed: 2603, seconds: 2.5, rise: 0.75, mouth: 740, fall: 0.7 },
  ],
  make({ seconds, rise, mouth, fall }, random) {
    const out = (t) => (t < rise ? Math.sin((Math.PI / 2) * (t / rise)) ** 1.5 : Math.exp(-(((t - rise) / (fall * 1.3)) ** 1.6)));
    const air = filter(noise(random, seconds), "band", (t) => mouth * (0.8 + 0.4 * out(t)), { q: 0.9 });
    add(air, filter(noise(random, seconds), "band", (t) => mouth * 2.7 * (0.85 + 0.3 * out(t)), { q: 1.2 }), { gain: 0.55 });
    const far = filter(filter(shape(air, out), "high", 380), "low", 5000);
    return clean(room(place(far, 0), { seconds: 1.9, wet: 0.4, dark: 3200, size: 1.7 }), { start: 0.03, end: 0.4 });
  },
};
