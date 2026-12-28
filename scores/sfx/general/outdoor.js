// Outdoors: a breeze, leaves that move with it, and a few birds far away. 20 seconds that repeat without a seam.
// @type sfx
import { add, cleanLoop, filter, mix, noise, place, room, shape, silence, slow, tone } from "../../../src/synth.mjs";

const SECONDS = 20, loop = true;

export default {
  title: "Outdoors", hit: null, level: "background", loop,
  variants: [
    { seed: 1201, wind: 380, leaves: 0.3, calls: 5, pitch: 3400 },
    { seed: 1202, wind: 300, leaves: 0.2, calls: 7, pitch: 4100 },
    { seed: 1203, wind: 480, leaves: 0.42, calls: 4, pitch: 2900 },
  ],
  make({ wind, leaves, calls, pitch }, random) {
    // gusts: slow waves with whole turns, so the end meets the start
    const waves = [1, 2, 3, 5, 8].map((times) => ({ times, start: random(), size: random.between(0.5, 1) / Math.sqrt(times) }));
    const total = waves.reduce((sum, { size }) => sum + size, 0);
    const gust = slow(SECONDS, (t) => 0.5 + 0.5 * waves.reduce((sum, { times, start, size }) => sum + size * Math.sin(2 * Math.PI * ((times * t) / SECONDS + start)), 0) / total);
    const side = () => {
      const breeze = filter(noise(random, SECONDS), "band", (t) => wind * (0.7 + 0.9 * gust(t)), { q: 0.6, loop });
      const rustle = filter(filter(noise(random, SECONDS), "high", 2200, { loop }), "low", 7500, { loop });
      const flicker = filter(noise(random, SECONDS), "low", 10, { loop }); // leaves do not move all at once
      return add(shape(breeze, (t) => 0.35 + 0.9 * gust(t)), rustle.map((v, i) => v * gust(i / 48000) ** 2 * (1 + 30 * Math.abs(flicker[i]))), { gain: leaves * 0.5 });
    };
    const air = mix(place(side(), 0), { left: side(), right: side() });
    const birds = { left: silence(SECONDS), right: silence(SECONDS) };
    for (let i = 0; i < calls; i++) {
      const at = (SECONDS * (i + random.between(0.1, 0.8))) / calls, pan = random.between(-0.8, 0.8), notes = 2 + Math.floor(random() * 4);
      const own = pitch * random.between(0.88, 1.15), gap = random.between(0.11, 0.19), bend = random.between(-0.25, 0.3), far = random.between(0.35, 1);
      for (let k = 0; k < notes; k++) {
        const length = random.between(0.05, 0.1);
        const note = shape(tone(length, (t) => own * (1 + bend * (t / length) + 0.03 * Math.sin(2 * Math.PI * 38 * t))), (t) => Math.sin((Math.PI * t) / length) ** 2);
        const { left, right } = place(note, pan);
        for (const [target, sound] of [[birds.left, left], [birds.right, right]]) add(target, sound, { at: at + k * gap, gain: 0.21 * far * (1 - 0.12 * k), loop });
      }
    }
    return cleanLoop(mix(air, room(birds, { seconds: 1.8, wet: 0.35, dark: 4500, size: 1.6, loop })));
  },
};
