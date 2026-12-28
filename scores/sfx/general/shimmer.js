// A shimmer: one small bell, and a cloud of smaller ones that spreads out and fades.
// @type sfx
import { add, clean, filter, noise, place, room, shape, silence, struck } from "../../../src/synth.mjs";

const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // semitones: any two of them sit well together

export default {
  title: "Shimmer", hit: "attack", level: "main",
  variants: [
    { seed: 1001, root: 1318.5, bells: 22 },
    { seed: 1002, root: 1174.7, bells: 17 },
    { seed: 1003, root: 1568, bells: 27 },
  ],
  make({ root, bells }, random) {
    const seconds = 2.4, sound = { left: silence(seconds), right: silence(seconds) };
    const bell = (hertz, decay, at, pan, gain) => {
      const modes = [[hertz, decay, 1], [hertz * 1.003, decay * 0.9, 0.4], [hertz * 2.76, decay * 0.35, 0.22], [hertz * 5.4, decay * 0.12, 0.08]];
      const { left, right } = place(struck(Math.min(seconds - at, decay * 1.2), modes.filter(([pitch]) => pitch < 17000)), pan);
      add(sound.left, left, { at, gain });
      add(sound.right, right, { at, gain });
    };
    bell(root, 1.5, 0.001, 0, 1);
    bell(root * 2 ** (7 / 12), 1.2, 0.001, 0.2, 0.5);
    for (let i = 0; i < bells; i++) {
      const at = 0.05 + 1.25 * ((i + random()) / bells) ** 1.2; // close together at first, then further apart
      const note = NOTES[Math.floor(random() * NOTES.length)];
      bell(root * 2 ** (note / 12), random.between(0.35, 0.9), at, random.between(-0.85, 0.85), random.between(0.12, 0.38) * (1 - at / 2));
    }
    const dust = place(shape(filter(noise(random, seconds), "high", 8000), (t) => Math.min(1, t / 0.1) * Math.exp(-t / 0.4)), 0);
    add(sound.left, dust.left, { gain: 0.035 });
    add(sound.right, dust.right, { gain: 0.035 });
    return clean(room(sound, { seconds: 1.6, wet: 0.16, dark: 9000 }), { start: 0.001, end: 0.25 });
  },
};
