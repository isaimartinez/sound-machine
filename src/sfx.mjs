// Sound effects: the measures, and the folder. See docs/sfx.md.
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { hashOf, json } from "./export.mjs";
import { exportFinal } from "./licenses.mjs";
import { RATE } from "./synth.mjs";
import { filtered, LOUDNESS } from "./voice.mjs";
import { wav24 } from "./wav.mjs";

/** How loud each kind is: its loudest 0.1 s, in LUFS. */
export const LEVELS = { main: -17, detail: -24, background: -35 };
export const CEILING = -1.5; // dB, true peak
/** What the moment of the hit is. An ambience has none. */
export const HITS = ["attack", "loudest", "end", null];

const dB = (power) => 10 * Math.log10(power + 1e-15);
const sides = ({ left, right }) => [left, right];
const topOf = (audio) => sides(audio).reduce((top, side) => side.reduce((most, v) => Math.max(most, Math.abs(v)), top), 0);

/** Power of both sides added, in steps of `step` samples, after some filters. */
function steps(audio, step, filters = LOUDNESS) {
  const out = new Float64Array(Math.ceil(audio.left.length / step));
  for (const side of sides(audio)) {
    const heard = filtered(side, filters);
    for (let i = 0; i < heard.length; i++) out[Math.floor(i / step)] += (heard[i] * heard[i]) / step;
  }
  return out;
}

/**
 * The loudest stretch of `ms`, in LUFS, with silence around the sound. So a click of 30 ms and an ambience of
 * 20 s are measured the same way, and there is always a number. 400 ms is the "maximum momentary loudness" of
 * EBU R128, which other tools give too. 100 ms is closer to what the ear adds up in a short sound.
 */
export function loudest(audio, ms) {
  const power = steps(audio, RATE / 1000);
  let sum = 0, top = 0;
  for (let i = 0; i < power.length; i++) {
    sum += power[i] - (power[i - ms] ?? 0);
    top = Math.max(top, sum / ms);
  }
  return dB(top) - 0.691;
}

const REACH = 16;
const PHASES = [1, 2, 3].map((phase) => Float64Array.from({ length: 2 * REACH }, (_, k) => {
  const x = k - REACH + 1 - phase / 4;
  return (Math.sin(Math.PI * x) / (Math.PI * x)) * (0.5 + 0.5 * Math.cos((Math.PI * x) / REACH));
}));

/** The highest point of the wave between samples too, at four times the rate. In dB. */
export function truePeak(audio) {
  let top = topOf(audio);
  const near = top * 0.5; // only what is close to the top can be the top
  for (const side of sides(audio)) for (let i = 0; i < side.length; i++) {
    if (Math.abs(side[i]) < near) continue;
    for (const at of [i - 1, i]) for (const taps of PHASES) {
      let v = 0;
      for (let k = 0; k < taps.length; k++) v += taps[k] * (side[at + k - REACH + 1] ?? 0);
      top = Math.max(top, Math.abs(v));
    }
  }
  return 20 * Math.log10(top + 1e-15);
}

/**
 * The moment of the hit in seconds, measured in the audio:
 *   attack   the first time the wave reaches half of its highest point
 *   end      the last time it reaches a tenth of it: where the sound stops
 *   loudest  the middle of the loudest 50 ms, after the loudness filters
 */
export function findHit(audio, kind) {
  if (kind === null) return null;
  if (kind === "loudest") {
    const power = steps(audio, RATE / 1000), window = 50;
    let sum = 0, top = 0, at = 0;
    for (let i = 0; i < power.length + window; i++) { // it may be louder half outside the sound
      sum += (power[i] ?? 0) - (power[i - window] ?? 0);
      if (sum > top * (1 + 1e-9)) [top, at] = [sum, i + 1 - window / 2];
    }
    return Math.max(0, at) / 1000;
  }
  const enough = topOf(audio) / (kind === "attack" ? 2 : 10), loud = (i) => Math.abs(audio.left[i]) >= enough || Math.abs(audio.right[i]) >= enough;
  let i = kind === "attack" ? 0 : audio.left.length - 1;
  while (!loud(i)) i += kind === "attack" ? 1 : -1;
  return i / RATE;
}

const BANDS = [90, 180, 350, 700, 1400, 2800, 5600, 11200], SLICES = 16;
const bandPass = (hertz) => { // one octave wide
  const w = (2 * Math.PI * hertz) / RATE, alpha = Math.sin(w) * Math.sinh(0.5 * Math.LN2 * (w / Math.sin(w)));
  return [alpha, 0, -alpha, -2 * Math.cos(w), 1 - alpha].map((v) => v / (1 + alpha));
};

/** The power of each octave in each millisecond: [[hertz, power], …]. */
export const octaves = (audio) => BANDS.map((hertz) => [hertz, steps(audio, RATE / 1000, [bandPass(hertz)])]);
/** What difference() compares. `hit` in seconds, or null. */
export const profile = (audio, hit) => ({ hit: (hit ?? 0) * 1000, power: octaves(audio).map(([, power]) => power) });

/**
 * How different two effects are, in dB: the average difference between their levels in 8 octaves and 16
 * moments, with their hits together. Parts 40 dB under the loudest one count as silence.
 */
export function difference(a, b) {
  const before = Math.max(a.hit, b.hit), after = Math.max(...[a, b].map(({ power, hit }) => power[0].length - hit));
  const slice = (before + after) / SLICES;
  const grid = ({ power, hit }) => power.flatMap((band) => {
    const cells = new Float64Array(SLICES);
    band.forEach((v, ms) => (cells[Math.min(SLICES - 1, Math.floor((ms + before - hit) / slice))] += v / slice));
    return Array.from(cells, dB);
  });
  const x = grid(a), y = grid(b), floor = Math.max(...x, ...y) - 40;
  const heard = x.map((v, i) => [Math.max(v, floor), Math.max(y[i], floor)]).filter(([v, w]) => Math.max(v, w) > floor);
  return heard.reduce((sum, [v, w]) => sum + Math.abs(v - w), 0) / heard.length;
}

/** The smallest difference between any two profiles. */
export const closest = (profiles) => Math.min(...profiles.flatMap((a, i) => profiles.slice(i + 1).map((b) => difference(a, b))));

/** The effect at the level of its kind, or as close as the ceiling allows. */
export function level(audio, kind) {
  const gain = 10 ** (Math.min(LEVELS[kind] - loudest(audio, 100), CEILING - truePeak(audio)) / 20);
  return { left: Float32Array.from(audio.left, (v) => v * gain), right: Float32Array.from(audio.right, (v) => v * gain), sampleRate: RATE };
}

const round = (value, digits = 1) => Number(value.toFixed(digits));
/** What the JSON says that comes from the audio. sm check measures it again with this. */
export const measured = (audio, hitIs) => ({
  duration: Math.round((audio.left.length / RATE) * 1000),
  hit: hitIs === null ? null : Math.round(findHit(audio, hitIs) * 1000),
  loudness: { loudest100msLufs: round(loudest(audio, 100)), momentaryMaxLufs: round(loudest(audio, 400)), truePeakDb: round(truePeak(audio)) },
});

/** A fact about how it was made. It gives no public licence: that is the owner's decision. */
export const licenceOf = (score) => ({ commercialUse: true, recordings: [], origin: `Made by code in this repository, ${score}. No recordings and no music models.` });

/** The fields of each JSON, version 1, in order. A change that could break a reader needs another version. */
export const FIELDS = ["version", "name", "file", "effect", "variant", "seed", "unit", "duration", "hit", "hitIs", "loop", "level", "loudness", "licence"];

/** Writes the variants, each with its JSON, and report.json. */
export function exportSfx(job, score, target, { registry } = {}) {
  return exportFinal(job.recordings, target, async (folder) => {
    const variants = job.render(), files = {};
    const write = async (name, bytes) => {
      await writeFile(join(folder, name), bytes);
      files[name] = await hashOf(join(folder, name));
    };
    for (const { name, variant, seed, audio } of variants) {
      await write(`${name}.wav`, wav24(audio));
      const { duration, hit, loudness } = measured(audio, job.hitIs);
      await write(`${name}.json`, json({
        version: 1, name, file: `${name}.wav`, effect: job.name, variant, seed, unit: "ms", duration, hit, hitIs: job.hitIs,
        loop: job.loop, level: job.level, loudness, licence: licenceOf(score.file),
      }));
    }
    const report = { version: 1, title: job.title, engine: job.engine, type: job.type, loop: job.loop, level: job.level, score, variants: variants.map((v) => v.name), files };
    await writeFile(join(folder, "report.json"), json(report));
    return report;
  }, { registry });
}
