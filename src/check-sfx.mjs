// Checks a finished folder of a sound effect. Everything is measured again in the WAVs: the JSONs are not trusted.
// Passing means there are no technical faults. It does not mean that it sounds good. See docs/sfx.md.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { format, loudness, readPcm, saturation, silences, stepAt } from "./audio.mjs";
import { hashOf } from "./export.mjs";
import { WORK } from "./folders.mjs";
import { closest, FIELDS, findHit, LEVELS, licenceOf, measured, octaves, profile } from "./sfx.mjs";
import { RATE } from "./synth.mjs";

export const SFX = {
  level: 1, // LU away from the level of its kind
  truePeakDb: -1,
  flat: 3, // equal samples in a row at the very top
  offset: 0.001, // -60 dB
  edge: { start: 0.01, end: 0.001 }, // the first 0.1 ms and the last 1 ms: -40 and -60 dB
  silence: { start: 20, inside: 100, end: 200 }, // ms under -60 dB
  peaks: 0.6, // dB between ffmpeg's true peak and ours: each one fills in the wave with its own filter, and bright noise shows it
  hit: 1, // ms between the JSON and the audio
  seam: { ratio: 2, jump: 1 }, // times the biggest step near it; dB over the biggest jump anywhere else
  variants: 1, // dB, the least difference between two of them
};

/** What is wrong where an ambience starts again: a click, or a change of level in some octave. */
export function seamProblem(audio) {
  const { step, ratio } = stepAt(audio, 0);
  if (ratio > SFX.seam.ratio) return `there is a click where it starts again: a step of ${step.toFixed(4)}, ${ratio.toFixed(0)} times the biggest one near it`;
  const lead = RATE / 2; // the filters start on the end of the pass before
  const circle = (side) => { const out = new Float32Array(side.length + lead); out.set(side.subarray(-lead)); out.set(side, lead); return out; };
  for (const [hertz, power] of octaves({ left: circle(audio.left), right: circle(audio.right) })) {
    const levels = []; // of each 100 ms, round the circle
    for (let ms = 500; ms + 100 <= power.length; ms += 100) levels.push(10 * Math.log10(power.subarray(ms, ms + 100).reduce((sum, v) => sum + v, 0) / 100 + 1e-15));
    const jumps = levels.map((level, i) => Math.abs(level - levels.at(i - 1)));
    const most = Math.max(...jumps.slice(1));
    if (jumps[0] > most + SFX.seam.jump) return `its level jumps ${jumps[0].toFixed(1)} dB where it starts again, around ${hertz} Hz; anywhere else it moves ${most.toFixed(1)} at most`;
  }
}

/** `again` exports the score in another process and says what is different. */
export async function checkSfx(folder, report, again) {
  const at = (name) => join(folder, name), results = [];
  const add = (name, problems, detail) => {
    const found = problems.filter(Boolean);
    results.push({ name, status: found.length ? "fail" : "ok", detail: found.length ? found.join("; ") : detail });
  };
  const skip = (name, detail) => results.push({ name, status: "skip", detail });

  const all = [];
  try {
    for (const name of report.variants) {
      for (const file of [`${name}.wav`, `${name}.json`]) {
        const sha256 = await hashOf(at(file)).catch(() => { throw new Error(`${file} is missing`); });
        if (sha256 !== report.files?.[file]) throw new Error(`${file} changed after it was exported`);
      }
      const { codec, sampleRate, channels } = await format(at(`${name}.wav`));
      if (codec !== "pcm_s24le" || sampleRate !== RATE || channels !== 2) throw new Error(`${name}.wav is ${codec}, ${sampleRate} Hz, ${channels} channels; it must be 24-bit stereo at 48000 Hz`);
      const [audio, { truePeakDb }, facts] = await Promise.all([readPcm(at(`${name}.wav`)), loudness(at(`${name}.wav`)), readFile(at(`${name}.json`), "utf8").then(JSON.parse)]);
      all.push({ name, audio, peak: truePeakDb, facts, is: measured(audio, facts.hitIs) });
    }
    add("files", [], `${all.length} variants, each with its JSON`);
  } catch (error) {
    add("files", [error.message]);
    return results; // the rest would only repeat this
  }
  const each = (problem) => all.map((variant) => { const found = problem(variant); return found && `${variant.name}: ${found}`; });
  const range = (value, unit) => {
    const values = all.map(value), [low, high] = [Math.min(...values), Math.max(...values)];
    return low === high ? `${low} ${unit}` : `${low} to ${high} ${unit}`;
  };

  add("json", each(({ name, facts, is, peak }) => [
    facts.version !== 1 && `its version is ${facts.version}, not 1`,
    facts.unit !== "ms" && `its unit is ${facts.unit}, not ms`,
    Object.keys(facts).join() !== FIELDS.join() && `its fields must be ${FIELDS.join(", ")}`,
    (facts.name !== name || facts.file !== `${name}.wav`) && "it names another file",
    facts.duration !== is.duration && `it says ${facts.duration} ms and the audio lasts ${is.duration}`,
    ...Object.keys(is.loudness).map((key) => !(Math.abs(facts.loudness?.[key] - is.loudness[key]) <= 0.11) && `${key} is ${facts.loudness?.[key]} and the audio gives ${is.loudness[key]}`),
    !(Math.abs(is.loudness.truePeakDb - peak) <= SFX.peaks) && `ffmpeg gives a true peak of ${peak} dB and it says ${is.loudness.truePeakDb}`,
  ].filter(Boolean).join(", ")), `${range((v) => v.is.duration, "ms")}, as each JSON says`);

  if (report.loop) add("hit", each(({ facts }) => facts.hit !== null && `an ambience has no hit, and it says ${facts.hit} ms`), "none: it is an ambience");
  else add("hit", each(({ facts, audio }) => {
    const heard = findHit(audio, facts.hitIs) * 1000;
    return !(Math.abs(facts.hit - heard) <= SFX.hit) && `it says ${facts.hit} ms and the ${facts.hitIs} is at ${heard.toFixed(1)}`;
  }), `${all[0].facts.hitIs}, at ${all.map((v) => v.is.hit).join(", ")} ms`);

  const goal = LEVELS[report.level];
  add("loudness", each(({ is }) => !(Math.abs(is.loudness.loudest100msLufs - goal) <= SFX.level) && `${is.loudness.loudest100msLufs} LUFS in its loudest 0.1 s; a ${report.level} sound must be at ${goal}`),
    `${range((v) => v.is.loudness.loudest100msLufs, "LUFS")} in the loudest 0.1 s, as a ${report.level} sound`);

  add("clipping", each(({ audio, peak }) => {
    const { flat } = saturation(audio);
    return [!(peak <= SFX.truePeakDb) && `true peak ${peak} dB; the most allowed is ${SFX.truePeakDb}`, flat >= SFX.flat && `${flat} equal samples in a row at the peak: the wave is cut flat`].filter(Boolean).join(", ");
  }), `true peak ${range((v) => v.peak, "dB")}`);

  add("offset", each(({ audio }) => {
    const worst = Math.max(...[audio.left, audio.right].map((side) => Math.abs(side.reduce((sum, v) => sum + v, 0) / side.length)));
    return worst > SFX.offset && `the wave is not centred: its average is ${worst.toFixed(4)}`;
  }), "the wave is centred on zero");

  const top = ({ left, right }, from, to) => Math.max(...left.slice(from, to).map(Math.abs), ...right.slice(from, to).map(Math.abs));
  const db = (value) => `${(20 * Math.log10(value)).toFixed(1)} dB`;
  if (report.loop) skip("edges", "an ambience starts where it ends");
  else add("edges", each(({ audio }) => {
    const n = audio.left.length, first = top(audio, 0, 5), last = top(audio, n - 48, n);
    return [first > SFX.edge.start && `it starts with a click: ${db(first)} in the first 0.1 ms`, last > SFX.edge.end && `it is cut at the end: still at ${db(last)} in the last millisecond`].filter(Boolean).join(", ");
  }), "each one starts and ends in silence");

  add("silences", each(({ audio, is }) => silences(audio, 0.01).filter(({ start, end, channel }) => {
    if (channel !== "both") return true;
    return end - start > (report.loop ? 0 : start === 0 ? SFX.silence.start : end >= is.duration ? SFX.silence.end : SFX.silence.inside);
  }).map(({ start, end, channel }) => `silent from ${start} to ${end} ms${channel === "both" ? "" : ` in the ${channel} channel`}`)[0]), "none out of place");

  if (report.loop) add("loop", each(({ audio }) => seamProblem(audio)), "no click and no jump in level where it starts again");
  else skip("loop", "it does not repeat");

  if (all.length < 2) skip("variants", "there is only one");
  else {
    const least = closest(all.map(({ audio, facts }) => profile(audio, facts.hitIs === null ? null : findHit(audio, facts.hitIs))));
    add("variants", [least < SFX.variants && `two of them are almost the same: ${least.toFixed(1)} dB apart; the least is ${SFX.variants}`], `at least ${least.toFixed(1)} dB apart`);
  }

  const fact = JSON.stringify(licenceOf(report.score.file));
  add("licences", each(({ facts }) => JSON.stringify(facts.licence) !== fact && "its licence is not the one of a sound made by this code"), "made by code, with no recordings");

  const now = await hashOf(join(WORK, report.score.file)).catch(() => undefined);
  add("identical", [now === report.score.sha256 ? await again() : now ? `${report.score.file} changed after this export; render it again` : `${report.score.file} is gone, so it cannot be exported again`],
    `a second export in another process gives the same ${Object.keys(report.files).length} files`);
  return results;
}
