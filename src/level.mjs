// The level of the separate components against the finished mix, so that a page does not go down when one of them is switched off.
const STEP = 0.1, AROUND = 7; // seconds of a window, and how many windows at each side are averaged: slow, so that nothing is heard to move
const LIMIT = 2; // a window can go this many times up or down from the gain of the whole song

/** The gain of each sample that keeps its peak under `top`, 5 ms ahead and 80 ms to come back. `peak(i)` is how loud sample i is. */
export function ceiling(peak, frames, top, rate) {
  const need = new Float32Array(frames).fill(1), ahead = Math.round(0.005 * rate), back = Math.exp(-1 / (0.08 * rate));
  for (let i = 0; i < frames; i++) {
    const now = peak(i);
    if (now > top) for (let k = Math.max(0, i - ahead); k <= i; k++) need[k] = Math.min(need[k], top / now);
  }
  let gain = 1;
  for (let i = 0; i < frames; i++) need[i] = gain = Math.min(need[i], 1 - (1 - gain) * back);
  return need;
}

/**
 * The mix without one of its parts, in place. `sum` is all the parts together. What the compressor of the mix did to them is read every 20 ms and done to
 * the part before it is taken away. Where the part is silent the mix does not change, and everything else stays at the level that it had.
 */
export function takeAway(mix, sum, part, rate) {
  const half = Math.round(0.01 * rate), frames = mix.left.length;
  const soft = ({ left, right }) => {
    const total = new Float64Array(frames + 1);
    for (let i = 0; i < frames; i++) total[i + 1] = total[i] + (left[i] ?? 0) ** 2 + (right[i] ?? 0) ** 2;
    return (i) => { const a = Math.max(0, i - half), b = Math.min(frames, i + half); return (total[b] - total[a]) / (b - a) + 1e-10; };
  };
  const whole = soft(mix), parts = soft(sum), gain = new Float32Array(frames);
  for (let i = 0; i < frames; i++) gain[i] = Math.min(1.5, Math.sqrt(whole(i) / parts(i)));
  for (const side of ["left", "right"]) for (let i = 0; i < frames; i++) if (part[side][i]) mix[side][i] -= part[side][i] * gain[i];
  return mix;
}

/**
 * The gain that all the components share at each moment: with it their sum is as loud as the mix. The compressor of the mix, and what is lost when
 * wide sounds are added in mono, change along the song, so one number for all of it is wrong by several dB. The balance between them does not change.
 */
export function evenGain(mix, sum, rate, top = 0.95) {
  const frames = sum.length, size = Math.round(STEP * rate), count = Math.ceil(frames / size), a = new Float64Array(count), b = new Float64Array(count);
  for (let i = 0; i < frames; i++) {
    const at = Math.floor(i / size);
    a[at] += ((mix.left[i] ?? 0) ** 2 + (mix.right[i] ?? 0) ** 2) / 2;
    b[at] += sum[i] ** 2;
  }
  const total = (list, from = 0, to = count) => { let out = 0; for (let i = Math.max(0, from); i < Math.min(count, to); i++) out += list[i]; return out; };
  const whole = Math.sqrt(total(a) / Math.max(total(b), 1e-12)), quiet = (total(a) / count) * 1e-5;
  const slow = Array.from({ length: count }, (_, i) => {
    const p = total(a, i - AROUND, i + AROUND + 1), q = total(b, i - AROUND, i + AROUND + 1);
    return p > quiet && q > 0 ? Math.min(whole * LIMIT, Math.max(whole / LIMIT, Math.sqrt(p / q))) : whole;
  });
  const gain = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const at = Math.max(0, Math.min(count - 1, i / size - 0.5)), k = Math.floor(at);
    gain[i] = slow[k] + (slow[Math.min(count - 1, k + 1)] - slow[k]) * (at - k);
  }
  const held = ceiling((i) => Math.abs(sum[i] * gain[i]), frames, top, rate);
  for (let i = 0; i < frames; i++) gain[i] *= held[i];
  return gain;
}
