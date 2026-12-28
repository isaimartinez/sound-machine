// The pieces that sound effects are made of: noise, filters, ringing bodies, a room. Plain code at 48 kHz,
// with no recordings. Everything random comes from the `random` that the effect receives, never from Math.random.
//
// A sound is a Float64Array until place() makes it stereo: { left, right }. Times are in seconds.
// `loop: true` treats the sound as a circle: what rings over the end is already there at the start.
export const RATE = 48000;
const TAU = 2 * Math.PI;

/** Numbers from 0 to 1 that depend only on the seed (mulberry32). */
export function randomFrom(seed) {
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(random, { between: (low, high) => low + (high - low) * random() });
}

/** Silence, a whole number of milliseconds long. */
export const silence = (seconds) => new Float64Array(Math.round(seconds * 1000) * (RATE / 1000));
export const noise = (random, seconds) => silence(seconds).map(() => random() * 2 - 1);
/** The sound multiplied by a number that changes over time. */
export const shape = (sound, gain) => sound.map((v, i) => v * gain(i / RATE));
/** A slow curve worked out once every millisecond, for long sounds. Gives a function of time. */
export function slow(seconds, curve) {
  const points = Float64Array.from({ length: Math.round(seconds * 1000) + 2 }, (_, ms) => curve(ms / 1000));
  return (t) => {
    const at = Math.floor(t * 1000);
    return points[at] + (points[at + 1] - points[at]) * (t * 1000 - at);
  };
}

/** Adds `sound` to `target` at a time, and gives `target`. What does not fit is lost, or wraps in a loop. */
export function add(target, sound, { at = 0, gain = 1, loop = false } = {}) {
  const from = Math.round(at * RATE), size = target.length;
  for (let i = 0; i < sound.length; i++) {
    let to = from + i;
    if (to >= size) { if (!loop) break; to %= size; }
    target[to] += sound[i] * gain;
  }
  return target;
}

const warmUp = (size, seconds) => Math.max(0, Math.floor((size - seconds * RATE) / 16) * 16);

/** `low`, `high` or `band` pass, 12 dB per octave. `hertz` is a number or a function of time. */
export function filter(sound, kind, hertz, { q = Math.SQRT1_2, loop = false } = {}) {
  const out = new Float64Array(sound.length), moves = typeof hertz === "function", k = 1 / q;
  let s1 = 0, s2 = 0, a1, a2, a3;
  const tune = (at) => {
    const g = Math.tan((Math.PI * Math.min(Math.max(at, 10), 22000)) / RATE);
    a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
  };
  if (!moves) tune(hertz);
  // a loop first runs its last 2 seconds, which leave the filter as it is at the end
  for (let pass = loop ? 0 : 1; pass < 2; pass++)
    for (let i = pass ? 0 : warmUp(sound.length, 2); i < sound.length; i++) {
      if (moves && i % 16 === 0) tune(hertz(i / RATE));
      const x = sound[i], v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
      s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
      out[i] = kind === "low" ? v2 : kind === "band" ? k * v1 : x - k * v1 - v2;
    }
  return out;
}

/** A sine whose pitch may move. `start` is where in its turn it begins, from 0 to 1. */
export function tone(seconds, hertz, start = 0) {
  let phase = TAU * start;
  const moves = typeof hertz === "function";
  return silence(seconds).map((_, i) => {
    const v = Math.sin(phase);
    phase += (TAU * (moves ? hertz(i / RATE) : hertz)) / RATE;
    return v;
  });
}

/** A body that was struck: each mode is [hertz, seconds until it is 60 dB down, gain]. */
export function struck(seconds, modes) {
  const out = silence(seconds);
  for (const [hertz, decay, gain] of modes)
    for (let i = 0; i < out.length; i++) out[i] += gain * Math.sin((TAU * hertz * i) / RATE) * 10 ** ((-3 * i) / (decay * RATE));
  return out;
}

/** A curve through points [[second, value], …], straight in pitch between them. */
export const curve = (points) => (t) => {
  const i = Math.max(1, points.findIndex(([at]) => at > t)); const j = t >= points.at(-1)[0] ? points.length - 1 : i;
  const [a, b] = [points[j - 1], points[j]], x = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  return a[1] * (b[1] / a[1]) ** x;
};

/** What a body makes of a force that moves it: a bank of resonators [hertz, seconds until it is 60 dB down, gain]. */
export function body(force, modes) {
  const out = new Float64Array(force.length);
  for (const [hertz, decay, gain] of modes) {
    const r = 10 ** (-3 / (decay * RATE)), a = 2 * r * Math.cos((TAU * hertz) / RATE), b = r * r, g = gain * Math.sin((TAU * hertz) / RATE);
    let y1 = 0, y2 = 0;
    for (let i = 0; i < force.length; i++) { const y = g * force[i] + a * y1 - b * y2; y2 = y1; y1 = y; out[i] += y; }
  }
  return out;
}

/** The modes of a dull body such as a plank: many, spread out and always the same ones, so none is heard as a note. */
export function plank(random, { low, high, count, ring, peak }) {
  return Array.from({ length: count }, (_, i) => {
    const hertz = low * (high / low) ** ((i + random.between(0.1, 0.9)) / count);
    const near = Math.exp(-((Math.log2(hertz / peak) / 1.5) ** 2));
    return [hertz, ring * (300 / hertz) ** 0.55 * random.between(0.7, 1.3), (0.15 + near) * random.between(0.35, 1.2) * (random() < 0.5 ? -1 : 1)];
  });
}

/** Stick and slip, as a force: the longer it sticks, the harder it lets go. `rate` slips a second, `loose` how uneven they are. */
export function slips(seconds, random, { rate, loose, weight, end = 0.02, grit = 0.25 }) {
  const out = silence(seconds);
  for (let t = 0.001; t < seconds - end;) {
    const gap = Math.max(0.0015, (1 + loose(t) * (random() + random() - 1) * 1.6) / rate(t));
    t += t === 0.001 ? 1e-9 : gap;
    const strength = weight(t) * (gap * 100) ** 0.55 * random.between(0.75, 1.2), from = Math.round(t * RATE), size = Math.round(random.between(10, 26));
    for (let i = 0; i < size * 4 && from + i < out.length; i++) {
      const push = i < size ? Math.sin((Math.PI * i) / size) : 0;
      out[from + i] += strength * (push + grit * (random() * 2 - 1) * Math.exp(-i / size));
    }
  }
  return out;
}

/** Tiny breaks, `density(t)` a second: most of them faint and a few strong. */
export function crackle(seconds, random, { density, low, high, gain, decays = [0.0004, 0.0022] }) {
  const out = silence(seconds);
  for (let t = 0.001; t < seconds - 0.012;) {
    const d = density(t);
    if (d < 5) { t += 0.002; continue; }
    t += -Math.log(1 - random()) / d;
    const hertz = low * (high / low) ** random(), decay = random.between(...decays), size = Math.min(1.1, 0.12 * (1 - random()) ** -0.62), from = Math.round(t * RATE), start = random() * TAU;
    for (let i = 0; i < decay * 7 * RATE && from + i < out.length; i++) out[from + i] += gain(t) * size * Math.exp(-i / (decay * RATE)) * Math.sin(start + (TAU * hertz * i) / RATE);
  }
  return out;
}

/** The speed of a hand over some strokes [[from, to, strength], …]: each one starts from rest and ends at rest. */
export const strokes = (list) => (t) => list.reduce((v, [from, to, strength]) => { const x = (t - from) / (to - from); return x <= 0 || x >= 1 ? v : v + strength * Math.sin(Math.PI * x ** 0.8) ** 1.4; }, 0);

/** Something that rubs: air that gets louder and brighter with the speed. */
export const rubbing = (seconds, random, speed, low, high) => shape(filter(noise(random, seconds), "band", (t) => low + high * speed(t), { q: 0.6 }), (t) => speed(t) ** 1.5);

/** Mono to stereo. `pan` goes from -1 (left) to 1, and may be a function of time. */
export function place(sound, pan = 0) {
  const angle = (at) => (at + 1) * (Math.PI / 4);
  if (typeof pan === "number") {
    const l = Math.cos(angle(pan)), r = Math.sin(angle(pan));
    return { left: sound.map((v) => v * l), right: sound.map((v) => v * r) };
  }
  const at = (i) => angle(pan(i / RATE));
  return { left: sound.map((v, i) => v * Math.cos(at(i))), right: sound.map((v, i) => v * Math.sin(at(i))) };
}

/** Adds stereo sounds of the same length. */
export function mix(...sounds) {
  const sum = (side) => sounds.slice(1).reduce((total, sound) => add(total, sound[side]), sounds[0][side].slice());
  return { left: sum("left"), right: sum("right") };
}

const DELAYS = [1031, 1327, 1523, 1801, 2089, 2311, 2657, 2939]; // samples, with no common factor

/** The sound in a room: eight delays that feed each other. `seconds` until 60 dB down, `dark` is where the walls start to absorb. */
export function room(sound, { seconds, wet, dark = 6000, size = 1, loop = false }) {
  const n = sound.left.length, left = Float64Array.from(sound.left), right = Float64Array.from(sound.right);
  const lines = DELAYS.map((d) => new Float64Array(Math.round(d * size)));
  const keep = lines.map((line) => 10 ** ((-3 * line.length) / (seconds * RATE)));
  const place = new Int32Array(8), damp = 1 - Math.exp((-TAU * dark) / RATE), held = new Float64Array(8), out = new Float64Array(8);
  for (let pass = loop ? 0 : 1; pass < 2; pass++)
    for (let i = pass ? 0 : warmUp(n, 3 * seconds); i < n; i++) {
      let sum = 0;
      for (let k = 0; k < 8; k++) {
        held[k] += damp * (lines[k][place[k]] - held[k]);
        out[k] = held[k] * keep[k];
        sum += out[k];
      }
      for (let k = 0; k < 8; k++) {
        lines[k][place[k]] = out[k] - sum / 4 + (k % 2 ? sound.right[i] : sound.left[i]);
        if (++place[k] === lines[k].length) place[k] = 0;
      }
      if (pass === 0) continue;
      left[i] += wet * (out[0] - out[2] + out[4] - out[6]);
      right[i] += wet * (out[1] - out[3] + out[5] - out[7]);
    }
  return { left, right };
}

const FAINT = 10 ** (-48 / 20); // under the highest point: too low to be heard after it, or before

/**
 * Takes away what is under 20 Hz, the offset included, and what is too faint to hear at both ends, and fades
 * the ends to silence. Not for loops: they have no ends.
 */
export function clean(sound, { start = 0.001, end = 0.01 } = {}) {
  const left = filter(sound.left, "high", 20), right = filter(sound.right, "high", 20), ms = RATE / 1000;
  const at = left.map((v, i) => Math.max(Math.abs(v), Math.abs(right[i])));
  const faint = at.reduce((top, v) => Math.max(top, v), 0) * FAINT;
  const from = Math.floor(at.findIndex((v) => v > faint) / ms) * ms, to = Math.ceil((at.findLastIndex((v) => v > faint) + 1) / ms) * ms;
  const side = (whole) => {
    const out = whole.slice(from, to), n = out.length, a = Math.min(n, start * RATE), b = Math.min(n, end * RATE);
    for (let i = 0; i < a; i++) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / a);
    for (let i = 0; i < b; i++) out[n - 1 - i] *= (0.5 - 0.5 * Math.cos((Math.PI * i) / b)) ** 2;
    return out;
  };
  return { left: side(left), right: side(right) };
}

/** The same for a loop: only takes away what is under 20 Hz. */
export const cleanLoop = ({ left, right }) => ({ left: filter(left, "high", 20, { loop: true }), right: filter(right, "high", 20, { loop: true }) });
