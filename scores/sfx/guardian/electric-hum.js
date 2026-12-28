// An electric hum that is cut, three ways. All of them beat with the mains, twice in each cycle. Its hit is the end.
// @type sfx
import { add, clean, crackle, filter, noise, place, shape, silence, tone } from "../../../src/synth.mjs";

/** The mains and its harmonics: [[harmonic, gain], …], each one from its own point, so that they make no sharp peak. */
const mains = (seconds, random, hertz, list) => {
  const out = silence(seconds);
  for (const [k, gain] of list) add(out, tone(seconds, k * hertz, random()), { gain });
  return out;
};
const grow = (seconds, from) => (t) => from + (1 - from) * (t / seconds) ** 1.3;
/** How far on the current is, from 0 to 1: it goes out twice in each cycle. */
const current = (hertz, sharp) => (t) => Math.abs(Math.sin(Math.PI * hertz * t)) ** sharp;

const RECIPES = {
  // a transformer: the iron itself that hums, steady and thick
  transformer(random) {
    const s = 0.39;
    const out = mains(s, random, 120, [[1, 0.7], [2, 1], [3, 0.65], [4, 0.75], [5, 0.4], [6, 0.45], [8, 0.3], [10, 0.24], [12, 0.18], [15, 0.12], [18, 0.09], [23, 0.06]]);
    const buzz = shape(filter(noise(random, s), "band", 2600, { q: 0.8 }), current(120, 5));
    add(out, buzz, { gain: 0.5 });
    return clean(place(shape(out, grow(s, 0.25)), 0), { start: 0.008, end: 0.006 });
  },

  // a tube lamp that tries to light: two flickers, and then the buzz holds
  tube(random) {
    const s = 0.4, lit = (t) => (t < 0.045 ? 0.55 : t < 0.1 ? 0.06 : t < 0.15 ? 0.7 : t < 0.19 ? 0.08 : 0.75 + 0.25 * ((t - 0.19) / 0.21));
    const teeth = mains(s, random, 120, Array.from({ length: 40 }, (_, i) => [i + 2, 1 / (i + 2) ** 0.75]));
    const out = filter(teeth, "high", 380);
    add(out, shape(filter(noise(random, s), "band", 4200, { q: 0.9 }), current(120, 3)), { gain: 0.9 });
    const lamp = shape(out, (() => { let v = 0; return (t) => (v += (lit(t) - v) * 0.006); })());
    for (const at of [0.001, 0.1, 0.19]) add(lamp, filter(shape(noise(random, 0.012), (t) => Math.exp(-t / 0.0015)), "band", 3000, { q: 1.2 }), { at, gain: 1.6 }); // the starter
    return clean(place(lamp, 0.1), { start: 0.001, end: 0.006 });
  },

  // a bad contact: the current jumps across a gap, in bursts, and spits
  arc(random) {
    const s = 0.36, on = current(120, 2.5), level = grow(s, 0.4);
    const out = shape(filter(noise(random, s), "band", 3400, { q: 0.7 }), (t) => on(t) ** 2);
    add(out, crackle(s, random, { density: (t) => 3200 * on(t), low: 1500, high: 8000, gain: () => 1, decays: [0.0002, 0.001] }), { gain: 1.1 });
    add(out, mains(s, random, 120, [[1, 0.35], [2, 0.5], [3, 0.4], [4, 0.35], [5, 0.3], [6, 0.25], [7, 0.2], [9, 0.16], [11, 0.12]]), { gain: 0.16 });
    let gap = 1, left = 0;
    return clean(place(shape(out, (t) => { if (left-- <= 0) { gap = random.between(0.45, 1.15); left = 48000 / 120 * Math.ceil(random() * 4); } return level(t) * gap; }), -0.1), { start: 0.003, end: 0.006 });
  },
};

export default {
  title: "Electric hum", hit: "end", level: "main",
  variants: [{ seed: 31, recipe: "transformer" }, { seed: 32, recipe: "tube" }, { seed: 33, recipe: "arc" }],
  make: ({ recipe }, random) => RECIPES[recipe](random),
};
