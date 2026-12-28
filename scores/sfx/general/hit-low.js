// A low hit: a deep boom with a long body. It is driven a little, so a small speaker still has something to play.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence, tone } from "../../../src/synth.mjs";

export default {
  title: "Low hit", hit: "attack", level: "main",
  variants: [
    { seed: 401, from: 150, to: 46, fall: 0.05, ring: 0.22, drive: 2.2 },
    { seed: 402, from: 120, to: 38, fall: 0.08, ring: 0.28, drive: 2.8 },
    { seed: 403, from: 190, to: 58, fall: 0.034, ring: 0.16, drive: 1.8 },
  ],
  make({ from, to, fall, ring, drive }, random) {
    const seconds = 0.8, out = silence(seconds);
    const deep = shape(tone(seconds, (t) => to + (from - to) * Math.exp(-t / fall)), (t) => Math.exp(-t / ring));
    add(out, deep.map((v) => Math.tanh(v * drive) / Math.tanh(drive)));
    add(out, filter(shape(noise(random, 0.4), (t) => Math.exp(-t / 0.05)), "low", (t) => 250 + 1800 * Math.exp(-t / 0.02)), { gain: 0.8 });
    return clean(room(place(out, 0), { seconds: 0.7, wet: 0.09, dark: 1400, size: 1.4 }), { start: 0.001, end: 0.2 });
  },
};
