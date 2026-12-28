// The checks that only beds have. The limits and what they come from are in docs/beds.md.
import { stepAt } from "./audio.mjs";
import { RATE } from "./bed.mjs";
import { voiceBand } from "./voice.mjs";

export const BED = {
  edge: { start: 0.01, end: 0.001 }, // first and last level: -40 and -60 dB
  seam: { step: 0.003, ratio: 4, drop: 6 }, // `drop`: dB that the start may be under what still rings
  voice: { usual: -17, busiest: -14 }, // dB against the loudness of the bed
  moves: 2, // times a second that a line over middle C may change its note
  rise: { step: 0.3, whole: 3 }, // LU between a level and the next, and between the first and the last
};

const top = ({ left, right }, from, to) => {
  let peak = 0;
  for (const side of [left, right]) for (let i = from; i < to; i++) peak = Math.max(peak, Math.abs(side[i]));
  return peak;
};
const level = ({ left, right }, from, to) => {
  let power = 0;
  for (const side of [left, right]) for (let i = from; i < to; i++) power += side[i] ** 2;
  return 10 * Math.log10(power / (to - from) / 2 + 1e-15);
};
const db = (value) => `${value.toFixed(1)} dB`;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** What is wrong where a loop starts again: a click, a hole, or a reverb that is gone. `tail` is what should still ring. */
export function seamProblem(loop, tail) {
  const size = loop.left.length, short = 480; // 10 ms
  // The quietest of three: a bass alone goes up and down more than 6 dB from one 10 ms to the next.
  const rings = tail ? Math.min(...[0, 1, 2].map((i) => level(tail, i * short, (i + 1) * short))) : -Infinity;
  const start = level(loop, 0, short), end = level(loop, size - short, size);
  if (rings > -60) {
    if (end < rings - BED.seam.drop) return { problem: `there is a gap before it starts again: the last 10 ms are at ${db(end)} and ${db(rings)} should be ringing` };
    if (start < rings - BED.seam.drop) return { problem: `what was ringing is lost when it starts again: ${db(start)} where ${db(rings)} should still ring` };
  }
  const { step, ratio } = stepAt(loop, 0);
  if (step > BED.seam.step && ratio > BED.seam.ratio) return { problem: `there is a cut when it starts again: a step of ${step.toFixed(3)}, ${ratio.toFixed(0)} times the biggest one near it` };
  return { detail: `a step of ${step.toFixed(4)}, ${ratio.toFixed(1)} times the biggest one near it; ${db(end)} before and ${db(start)} after` };
}

/** `job` is missing when the score cannot be rendered again. */
export async function checkBed({ add, skip, report, audio, loop, job }) {
  const { bed } = report, frames = audio.left.length;
  const wrong = frames - Math.round(bed.seconds * RATE), loopWrong = loop.left.length - Math.round(bed.loop.seconds * RATE);
  add("length", [
    wrong && `${bed.seconds} seconds were asked for and it is ${plural(Math.abs(wrong), "sample")} ${wrong > 0 ? "longer" : "shorter"}`,
    loopWrong && `loop.wav is ${plural(Math.abs(loopWrong), "sample")} away from ${bed.loop.bars} bars`,
  ].filter(Boolean).join("; "), `${frames} samples, exactly ${bed.seconds} s; the loop, ${loop.left.length}`);

  const first = top(audio, 0, 5), last = top(audio, frames - 48, frames);
  add("edges", [
    first > BED.edge.start && `it starts with a click: ${db(20 * Math.log10(first))} in the first 0.1 ms`,
    last > BED.edge.end && `it is cut at the end: still at ${db(20 * Math.log10(last))} in the last millisecond`,
  ].filter(Boolean).join("; "), "it starts and ends in silence");

  const seam = seamProblem(loop, await job?.loopTail());
  add("loop", seam.problem, `loop.wav: ${seam.detail}`);

  const levels = job ? await Promise.all(job.levels.map(async (at) => ({ at, ...voiceBand(await job.renderLoop(at)) }))) : [];
  const heard = [{ name: "audio.wav", ...voiceBand(audio) }, { name: "loop.wav", ...voiceBand(loop) }, ...levels.map((l) => ({ name: `intensity ${l.at}`, ...l }))];
  const worst = heard.reduce((a, b) => (b.usual > a.usual ? b : a)), busiest = heard.reduce((a, b) => (b.busiest > a.busiest ? b : a));
  add("voice", [
    worst.usual > BED.voice.usual && `${worst.name} has ${db(worst.usual)} between 1 and 4 kHz against its loudness; the most is ${BED.voice.usual}`,
    busiest.busiest > BED.voice.busiest && `the busiest moments of ${busiest.name} reach ${db(busiest.busiest)} there; the most is ${BED.voice.busiest}`,
  ].filter(Boolean).join("; "), `1 to 4 kHz: at most ${db(worst.usual)} against the loudness, ${db(busiest.busiest)} in the busiest moments`);

  if (!job) for (const name of ["melody", "intensity"]) skip(name, "the score cannot be rendered again");
  else {
    const line = job.busiestLine();
    add("melody", line.moves > BED.moves && `"${line.track}" changes its note ${line.moves.toFixed(1)} times a second in bar ${line.bar}, like a tune; the most is ${BED.moves}`,
      `no line over middle C changes its note more than ${line.moves.toFixed(1)} times a second`);
    const flat = levels.findIndex((l, i) => i && l.lufs - levels[i - 1].lufs < BED.rise.step);
    const rise = levels.at(-1).lufs - levels[0].lufs;
    const steps = levels.map((l) => `${l.at}: ${l.lufs.toFixed(1)}`).join(", ");
    add("intensity", levels.length < 2 ? "it sounds the same at every intensity: put tracks in groups by number"
      : flat > 0 ? `what enters at ${levels[flat].at} does not make it rise: ${levels[flat - 1].lufs.toFixed(1)} LUFS before and ${levels[flat].lufs.toFixed(1)} after`
        : rise < BED.rise.whole && `it only rises ${rise.toFixed(1)} LU from the first level to the last; the least is ${BED.rise.whole}`,
    `LUFS from each level: ${steps}`);
  }
}
