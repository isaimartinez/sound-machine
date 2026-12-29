// Room for the voice: how much of a sound is between 1 and 4 kHz, where consonants are told apart.
// The limits and where they come from are in docs/beds.md.

const TAU = 2 * Math.PI;

/** Second-order filters, as [b0, b1, b2, a1, a2]. */
function pass(kind, hertz, rate) {
  const w = (TAU * hertz) / rate, c = Math.cos(w), alpha = Math.sin(w) / Math.SQRT2, a0 = 1 + alpha;
  const b = kind === "high" ? (1 + c) / 2 : (1 - c) / 2;
  return [b, kind === "high" ? -2 * b : 2 * b, b, -2 * c, 1 - alpha].map((v) => v / a0);
}
// The two filters of ITU-R BS.1770 at 48 kHz, which turn power into loudness.
export const LOUDNESS = [
  [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
  [1, -2, 1, -1.99004745483398, 0.99007225036621],
];
const BAND = [pass("high", 1000, 48000), pass("high", 1000, 48000), pass("low", 4000, 48000), pass("low", 4000, 48000)];

export function filtered(side, filters) {
  let out = Float64Array.from(side);
  for (const [b0, b1, b2, a1, a2] of filters) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < out.length; i++) {
      const x = out[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      out[i] = y;
    }
  }
  return out;
}

const STEP = 4800, WINDOW = 4; // windows of 0.4 s, every 0.1 s
const dB = (power) => 10 * Math.log10(power + 1e-15);
const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;

/** Power in windows of 0.4 s, one every 0.1 s, both sides added. */
export function powers({ left, right }, filters) {
  const steps = new Float64Array(Math.floor(left.length / STEP));
  for (const side of [left, right]) {
    const out = filtered(side, filters);
    for (let s = 0; s < steps.length; s++) for (let i = s * STEP; i < (s + 1) * STEP; i++) steps[s] += out[i] * out[i] / STEP;
  }
  return Array.from({ length: Math.max(0, steps.length - WINDOW + 1) }, (_, s) => mean(Array.from(steps.subarray(s, s + WINDOW))));
}

/**
 * Compares the band with the loudness of the whole, in dB. `usual` is its average. `busiest` is the level that
 * only the busiest twentieth of the time goes over, against the same loudness. `lufs` is that loudness.
 * Against loudness and not against total power, because then more bass would seem to make room for the voice.
 */
export function voiceBand(audio) {
  const whole = powers(audio, LOUDNESS), band = powers(audio, BAND);
  let kept = [...whole.keys()].filter((i) => dB(whole[i]) > -69.3);
  const floor = dB(mean(kept.map((i) => whole[i]))) - 10; // as in loudness: quiet passages do not count
  kept = kept.filter((i) => dB(whole[i]) > floor);
  if (!kept.length) return { usual: -Infinity, busiest: -Infinity, lufs: -Infinity };
  const loudness = dB(mean(kept.map((i) => whole[i])));
  const sorted = kept.map((i) => dB(band[i])).sort((a, b) => a - b);
  return {
    usual: dB(mean(kept.map((i) => band[i]))) - loudness,
    busiest: sorted[Math.floor(0.95 * (sorted.length - 1))] - loudness,
    lufs: loudness - 0.691,
  };
}
