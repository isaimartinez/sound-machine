// Plain measures of one sound, for the catalogue and the search. They describe it; they do not say if it is good.
import { RATE } from "./synth.mjs";
import { loudest } from "./sfx.mjs";

const dB = (power) => 10 * Math.log10(power + 1e-20);
const round = (value, digits = 0) => (Number.isFinite(value) ? Number(value.toFixed(digits)) : null);

/** Discrete Fourier transform in place; the length is a power of two. */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = (-2 * Math.PI) / size;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(step * k), s = Math.sin(step * k);
      for (let i = k; i < n; i += size) {
        const j = i + half, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c;
        re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y;
      }
    }
  }
}

const SIZE = 4096;
const HANN = Float64Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));

/** Average power of each frequency, both sides added, between two samples. Bin k is k * 48000 / 4096 Hz. */
export function spectrum({ left, right }, from = 0, to = left.length, hop = SIZE / 4) {
  const power = new Float64Array(SIZE / 2 + 1);
  let count = 0;
  for (let at = from - SIZE / 2; at === from - SIZE / 2 || at < to - SIZE / 2; at += hop, count++) for (const side of [left, right]) {
    const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
    for (let i = 0; i < SIZE; i++) re[i] = (at + i >= from && at + i < to ? side[at + i] : 0) * HANN[i];
    fft(re, im);
    for (let k = 0; k <= SIZE / 2; k++) power[k] += re[k] * re[k] + im[k] * im[k];
  }
  return power.map((v) => v / count);
}
const hertz = (k) => (k * RATE) / SIZE;
const between = (power, low, high) => power.reduce((sum, v, k) => (hertz(k) >= low && hertz(k) < high ? sum + v : sum), 0);

/** The level every 5 ms, both sides, as power. */
export function envelope({ left, right }, step = 240) {
  const out = new Float64Array(Math.ceil(left.length / step));
  for (let i = 0; i < left.length; i++) out[Math.floor(i / step)] += (left[i] ** 2 + right[i] ** 2) / step;
  return out;
}

/** Where the sound is over 40 dB under its top: { from, to } in samples. Null for silence. */
export function sounding(audio, under = 40) {
  const level = envelope(audio), top = level.reduce((a, b) => Math.max(a, b), 0), enough = top * 10 ** (-under / 10);
  if (!(top > 0)) return null;
  return { from: level.findIndex((v) => v >= enough) * 240, to: Math.min(audio.left.length, (level.findLastIndex((v) => v >= enough) + 1) * 240) };
}

/**
 * The note of a sound in Hz, or null when it has none that is clear: the shortest time after which the wave repeats
 * itself (the normalized square difference of McLeod and Wyvill), over 170 ms that start 30 ms after the attack.
 */
export function pitch({ left, right }, from = 0) {
  const n = 8192, x = new Float64Array(n), start = from + 1440;
  for (let i = 0; i < n; i++) x[i] = ((left[start + i] ?? 0) + (right[start + i] ?? 0)) / 2;
  const re = new Float64Array(2 * n), im = new Float64Array(2 * n);
  re.set(x);
  fft(re, im);
  for (let k = 0; k < 2 * n; k++) { re[k] = re[k] ** 2 + im[k] ** 2; im[k] = 0; }
  fft(re, im); // the transform of a power spectrum is its autocorrelation, times its length
  let energy = 2 * x.reduce((sum, v) => sum + v * v, 0);
  if (energy < 1e-9) return null;
  const like = new Float64Array(n / 2);
  for (let lag = 0; lag < n / 2; lag++) {
    like[lag] = energy > 1e-12 ? (2 * re[lag]) / (2 * n) / energy : 0;
    energy -= x[lag] ** 2 + x[n - 1 - lag] ** 2;
  }
  const peaks = [];
  let lag = 1;
  while (lag < n / 2 && like[lag] > 0) lag++; // the first hump is the sound against itself
  for (; lag < n / 2 - 1 && lag <= RATE / 25; lag++) if (like[lag] > 0 && like[lag] >= like[lag - 1] && like[lag] > like[lag + 1]) peaks.push(lag);
  const best = Math.max(0, ...peaks.map((at) => like[at]));
  if (best < 0.8) return null;
  const at = peaks.find((p) => like[p] >= 0.9 * best);
  if (at < RATE / 5000) return null;
  const [a, b, c] = [like[at - 1], like[at], like[at + 1]];
  return RATE / (at + (a - c) / (2 * (a - 2 * b + c)));
}

/** The strongest low tone of a drum, in Hz, from 40 to 210 ms after its attack: a kick slides, so its wave never repeats itself. */
export function lowTone({ left, right }, from = 0) {
  const n = 32768, long = 8192, re = new Float64Array(n), im = new Float64Array(n), start = from + 1920;
  for (let i = 0; i < long; i++) re[i] = ((left[start + i] ?? 0) + (right[start + i] ?? 0)) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / long));
  fft(re, im);
  let best = 0, top = 0;
  for (let k = Math.ceil((28 * n) / RATE); k < (220 * n) / RATE; k++) { const power = re[k] ** 2 + im[k] ** 2; if (power > top) [top, best] = [power, k]; }
  return top > 1e-6 ? (best * RATE) / n : null;
}

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const noteName = (hz) => { const midi = Math.round(69 + 12 * Math.log2(hz / 440)); return `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`; };

/**
 * Everything the catalogue says of a sound, from its audio at 48 kHz:
 *   bright   middle of its frequencies, in Hz, each weighed by its amplitude
 *   air      how much is between 4 and 14 kHz, in dB against the whole
 *   top      the highest third of an octave that is at most 60 dB under the loudest one, in Hz: over it there is nothing to hear
 *   length   ms from its start until it stays 40 dB under its top
 *   pitch    Hz, or null
 *   width    the sides against the middle, in dB; null when the sides are over 40 dB under it, which is mono
 *   loud     its loudest 0.1 s, in LUFS; peak in dB
 *   cut      true when it is still sounding in the last 10 ms of the file
 */
export function measure(audio) {
  const span = sounding(audio);
  if (!span) return null;
  const { left, right } = audio, power = spectrum(audio, span.from, span.to), whole = between(power, 20, RATE);
  let sum = 0, weighed = 0;
  for (let k = 1; hertz(k) < 20000; k++) { const v = hertz(k) < 20 ? 0 : Math.sqrt(power[k]); sum += v; weighed += v * hertz(k); }
  const thirds = Array.from({ length: 29 }, (_, i) => 31.25 * 2 ** (i / 3)).map((middle) => [middle * 2 ** (1 / 6), between(power, middle * 2 ** (-1 / 6), middle * 2 ** (1 / 6))]);
  const floor = Math.max(...thirds.map(([, v]) => v)) * 1e-6;
  let mid = 0, side = 0, peak = 0;
  for (let i = 0; i < left.length; i++) {
    mid += (left[i] + right[i]) ** 2; side += (left[i] - right[i]) ** 2;
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  const level = envelope(audio), end = Math.max(level.at(-1), level.at(-2) ?? 0), hz = pitch(audio, span.from);
  return {
    bright: round(weighed / sum), air: round(dB(between(power, 4000, 14000) / whole), 1), top: round(Math.min(20000, thirds.findLast(([, v]) => v >= floor)[0])),
    length: round(((span.to - span.from) / RATE) * 1000), pitch: hz && round(hz, 1), width: side < mid * 1e-4 ? null : round(dB(side / (mid + 1e-20)), 1),
    loud: round(loudest(audio, 100), 1), peak: round(20 * Math.log10(peak + 1e-15), 1), cut: dB(end / level.reduce((a, b) => Math.max(a, b), 0)) > -30,
  };
}
