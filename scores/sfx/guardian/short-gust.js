// A short gust of wind, three ways: it comes, does something to what it finds, and leaves. Its pitch follows its force.
// @type sfx
import { add, clean, crackle, filter, noise, place, room, shape } from "../../../src/synth.mjs";

/** The force of a gust that is strongest at `peak`, with the wind's own unsteady push. */
const gust = (random, seconds, peak, rough) => {
  const knots = Array.from({ length: Math.ceil(seconds * 14) + 2 }, () => random.between(1 - rough, 1));
  const push = (t) => { const x = t * 14, i = Math.floor(x), f = (1 - Math.cos(Math.PI * (x - i))) / 2; return knots[i] * (1 - f) + knots[i + 1] * f; };
  return (t) => (t <= 0 || t >= seconds ? 0 : Math.sin((Math.PI / 2) * (t < peak ? t / peak : (seconds - t) / (seconds - peak))) ** 1.5 * push(t));
};

const RECIPES = {
  // through a gap: it howls, and the howl goes up and down with the force
  gap(random) {
    const s = 0.97, v = gust(random, s, 0.42, 0.3), air = noise(random, s);
    const out = filter(air, "band", (t) => 420 + 900 * v(t), { q: 0.8 }).map((x) => x * 0.55);
    add(out, filter(air, "band", (t) => 520 + 620 * v(t), { q: 14 }), { gain: 2.1 });
    add(out, filter(air, "band", (t) => 1130 + 1250 * v(t), { q: 16 }), { gain: 1.1 });
    return clean(room(place(shape(filter(out, "high", 280), (t) => v(t) ** 1.4), (t) => -0.4 + 0.7 * t), { seconds: 0.5, wet: 0.1, dark: 3500 }), { start: 0.008, end: 0.1 });
  },

  // through dry leaves: the wind behind, and a rustle that comes a little after it
  leaves(random) {
    const s = 0.98, v = gust(random, s, 0.36, 0.45), late = (t) => v(t - 0.035);
    const wind = shape(filter(filter(noise(random, s), "band", (t) => 380 + 700 * v(t), { q: 0.7 }), "high", 250), (t) => v(t) ** 1.4);
    const side = () => { const out = crackle(s, random, { density: (t) => 2600 * late(t) ** 1.5, low: 2200, high: 9000, gain: (t) => 0.3 + 0.7 * late(t), decays: [0.0004, 0.003] }); add(out, wind, { gain: 0.75 }); return out; };
    return clean(room({ left: side(), right: side() }, { seconds: 0.35, wet: 0.06, dark: 4500 }), { start: 0.008, end: 0.1 });
  },

  // over open ground: broad air that buffets the ear
  open(random) {
    const s = 0.9, v = gust(random, s, 0.28, 0.6);
    const side = () => {
      const air = noise(random, s), out = filter(air, "band", (t) => 300 + 850 * v(t), { q: 0.6 });
      add(out, filter(air, "band", (t) => 1200 + 2200 * v(t), { q: 0.8 }), { gain: 0.45 });
      const flap = filter(noise(random, s), "low", 28);
      const top = flap.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
      return filter(out.map((x, i) => x * v(i / 48000) ** 1.4 * (1 + (0.8 * flap[i]) / top)), "high", 200);
    };
    return clean(room({ left: side(), right: side() }, { seconds: 0.4, wet: 0.06, dark: 4000 }), { start: 0.008, end: 0.1 });
  },
};

export default {
  title: "Short gust", hit: "loudest", level: "main",
  variants: [{ seed: 51, recipe: "gap" }, { seed: 52, recipe: "leaves" }, { seed: 53, recipe: "open" }],
  make: ({ recipe }, random) => RECIPES[recipe](random),
};
