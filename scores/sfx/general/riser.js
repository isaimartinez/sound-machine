// A riser: air and a chord that climb together and stop at once. What comes next goes at its hit, the end.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence, tone } from "../../../src/synth.mjs";

export default {
  title: "Riser", hit: "end", level: "main",
  variants: [
    { seed: 501, seconds: 2, root: 110, climb: 12, top: 8500, beat: [5, 16] },
    { seed: 502, seconds: 1.8, root: 130.8, climb: 12, top: 10500, beat: [7, 22] },
    { seed: 503, seconds: 2.25, root: 98, climb: 19, top: 7000, beat: [4, 12] },
  ],
  make({ seconds, root, climb, top, beat }, random) {
    const done = (t) => t / seconds;
    const air = filter(noise(random, seconds), "band", (t) => 350 * (top / 350) ** done(t), { q: 1.4 });
    add(air, filter(noise(random, seconds), "high", (t) => 3000 + 4000 * done(t)), { gain: 0.15 });
    const chord = [silence(seconds), silence(seconds)];
    for (const [i, interval] of [0, 0.09, 7, 7.08, 12, 12.11].entries())
      for (const [harmonic, gain] of [[1, 1], [2, 0.5], [3, 0.28], [4, 0.16]])
        add(chord[i % 2], tone(seconds, (t) => root * harmonic * 2 ** ((interval + climb * done(t) ** 1.6) / 12)), { gain: gain / 5 });
    // a pulse that speeds up, and a level that grows faster and faster
    const pulse = (t) => 1 - 0.35 * done(t) * (0.5 + 0.5 * Math.cos(2 * Math.PI * (beat[0] * t + ((beat[1] - beat[0]) * t * t) / (2 * seconds))));
    const grow = (t) => (0.03 + 0.97 * done(t) ** 2.4) * pulse(t);
    const sound = { left: silence(seconds), right: silence(seconds) };
    for (const [part, pan, gain] of [[air, 0, 1.1], [chord[0], -0.6, 0.42], [chord[1], 0.6, 0.42]]) {
      const { left, right } = place(shape(part, grow), pan);
      add(sound.left, left, { gain });
      add(sound.right, right, { gain });
    }
    return clean(room(sound, { seconds: 0.5, wet: 0.08, size: 0.8 }), { start: 0.005, end: 0.007 });
  },
};
