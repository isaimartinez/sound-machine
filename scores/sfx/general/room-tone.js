// Room tone: an empty room with the air on, far away. 20 seconds that repeat without a seam.
// @type sfx
import { add, cleanLoop, filter, mix, noise, place, shape, slow, tone } from "../../../src/synth.mjs";

const SECONDS = 20, loop = true;
const turns = (t, times, start) => Math.sin(2 * Math.PI * ((times * t) / SECONDS + start)); // whole turns, so it closes

export default {
  title: "Room tone", hit: null, level: "background", loop,
  variants: [
    { seed: 1101, air: 420, hiss: 0.075, hum: 0.012, mains: 120 },
    { seed: 1102, air: 260, hiss: 0.035, hum: 0.022, mains: 120 },
    { seed: 1103, air: 700, hiss: 0.15, hum: 0.006, mains: 120 },
  ],
  make({ air, hiss, hum, mains }, random) {
    const starts = Array.from({ length: 6 }, random);
    const drift = slow(SECONDS, (t) => 1 + 0.1 * turns(t, 3, starts[0]) + 0.07 * turns(t, 7, starts[1]));
    const side = () => {
      const low = filter(noise(random, SECONDS), "low", air * 0.5, { loop });
      const high = filter(filter(noise(random, SECONDS), "high", 400, { loop }), "low", 3000, { loop });
      return add(shape(low, drift), high, { gain: hiss });
    };
    const both = side(); // most of it is in the two sides at once: the walls give the rest
    const wide = { left: side(), right: side() };
    const machine = tone(SECONDS, mains);
    add(machine, tone(SECONDS, mains * 2), { gain: 0.45 });
    add(machine, tone(SECONDS, mains * 3), { gain: 0.2 });
    return cleanLoop(mix(place(both, 0), wide, place(shape(machine, (t) => hum * (1 + 0.25 * turns(t, 2, starts[2]))), 0.3)));
  },
};
