// Wood that creaks: it sticks and slips under a slow weight, and its own body answers each slip.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence, struck } from "../../../src/synth.mjs";

export default {
  title: "Wood creak", hit: "attack", level: "main",
  variants: [
    { seed: 2201, seconds: 0.78, body: 520, slips: [58, 104, 70] },
    { seed: 2202, seconds: 0.62, body: 640, slips: [120, 78, 46] },
    { seed: 2203, seconds: 0.86, body: 430, slips: [38, 62, 98] },
  ],
  make({ seconds, body, slips }, random) {
    const out = silence(seconds + 0.04);
    const speed = (t) => { // slips a second: the pitch of the creak, in two straight lines
      const half = (2 * t) / seconds, i = Math.min(1, Math.floor(half));
      return slips[i] + (slips[i + 1] - slips[i]) * (half - i);
    };
    // dull modes, and not quite the same from one slip to the next: a long clean one would sound like a note
    const modes = [[1, 0.022, 0.8], [1.62, 0.019, 1], [2.71, 0.015, 0.9], [4.3, 0.011, 0.7], [6.4, 0.008, 0.5]];
    const bend = random.between(0.12, 0.2) * (slips[2] > slips[0] ? 1 : -1);
    for (let t = 0.001; t < seconds - 0.03; t += (random() < 0.07 ? 2 : 1) * random.between(0.8, 1.22) / speed(t)) {
      const weight = Math.min(1, 0.55 + t / 0.06) * Math.sin(Math.PI * Math.min(1, 0.32 + (0.68 * t) / seconds)) ** 0.8;
      const own = body * (1 + bend * (t / seconds - 0.5)) * random.between(0.95, 1.05);
      const slip = struck(0.03, modes.map(([ratio, decay, gain]) => [own * ratio, decay, gain * random.between(0.4, 1.4)]));
      add(slip, filter(shape(noise(random, 0.008), (s) => Math.exp(-s / 0.0012)), "band", own * 4, { q: 0.8 }), { gain: 1.1 });
      add(out, slip, { at: t, gain: weight * random.between(0.5, 1.2) });
    }
    return clean(room(place(filter(out, "high", 300), -0.15), { seconds: 0.5, wet: 0.09, dark: 3500, size: 0.8 }), { start: 0.001, end: 0.06 });
  },
};
