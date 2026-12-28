// Beds: background music under a voice, of any length. See docs/beds.md.
//
// A bed score has a body that repeats and an outro, where the final chord rings:
//
//   // @type bed
//   // @sections drop 0-8, outro 8-10
//
// Everything here happens to the list of notes, before any sound is made.
import { declaration, declaredSections, scoreHits, timedBeats } from "./beats.mjs";

export const RATE = 48000;
export const DEFAULTS = { seconds: 30, intensity: [[0, 0.5]] };
const FADE = 0.6; // share of the final ring that goes down to silence
const MAX_SECONDS = 1800, MAX_BARS = 1022, MAX_EVENTS = 100000; // the last two are limits of the engine
const near = 1e-4; // seconds: times of a score are rounded to a microsecond

/**
 * "0.6" is a fixed intensity. "0:0.2,45:0.2,55:1" changes over time: at each second, a value, with a
 * straight line between them. Gives a list of [second, value].
 */
export function parseIntensity(text) {
  const number = (part) => (/^\d+(\.\d+)?$/.test(part) ? Number(part) : NaN);
  const points = String(text).includes(":") ? String(text).split(",").map((point) => point.trim().split(":").map(number)) : [[0, number(String(text).trim())]];
  if (points.some((point) => point.length !== 2 || point.some(Number.isNaN)))
    throw new Error(`--intensity: cannot read "${text}"; write a number such as 0.6, or seconds and values such as 0:0.2,45:0.2,55:1`);
  if (points.some(([, value]) => value > 1)) throw new Error(`--intensity: "${text}" goes over 1; it goes from 0 to 1`);
  if (points.some(([at], i) => i && at <= points[i - 1][0])) throw new Error(`--intensity: the seconds of "${text}" must go up`);
  return points;
}

/** The intensity at a second. Before the first point and after the last one it stays as it is there. */
export function intensityAt(points, second) {
  const next = points.findIndex(([at]) => at > second);
  if (next === 0) return points[0][1];
  if (next < 0) return points.at(-1)[1];
  const [[t0, v0], [t1, v1]] = [points[next - 1], points[next]];
  return v0 + ((v1 - v0) * (second - t0)) / (t1 - t0);
}

/** What a bed score declares: { bar (seconds), body and outro (bars), levels: the intensities where a layer enters }. */
export function bedShape({ program, score }) {
  const sections = declaredSections(program.source, score.cycles);
  if (sections.map((s) => s.name).join() !== "drop,outro")
    throw new Error('@sections: a bed has two, the body that repeats and the final chord, such as "drop 0-8, outro 8-10".');
  if (declaration(program.source, "changes") !== undefined) throw new Error("@changes: a bed does not take it; its changes are the bars where a layer enters or leaves.");
  if (score.loop) throw new Error("A bed must say loop: false. Its loop is made apart, from the body.");
  const [body, outro] = [sections[0].to, sections[1].to - sections[1].from];
  if (!Number.isInteger(body) || outro < 2) throw new Error("@sections: the body of a bed has whole bars, and its outro at least 2, for the final chord to ring.");
  if (score.orbits.some((orbit) => orbit.changes?.length)) throw new Error("A bed cannot change its reverb or delay settings halfway: the body repeats from any bar.");
  const bar = 240 / program.bpm, line = body * bar;
  if (!score.events.some((e) => Math.abs(e.t - line) < near && !threshold(score, e)))
    throw new Error(`The outro has no final chord: a track that always plays must have a note at bar ${body}.`);
  return { bar, body, outro, levels: [...new Set([0, ...score.tracks.map((track) => track.intensity ?? 0)])].sort((a, b) => a - b) };
}

const threshold = (score, event) => score.tracks[event.track].intensity ?? 0;
/** The engine's own intensity only turns layers down, and never quite off or on: it must not act too. */
const plain = (tracks) => tracks.map(({ intensity, ...track }) => track);

/**
 * The notes for a bed of exactly `seconds`. The final chord falls on the bar line closest to one bar before
 * the end, so it rings from half a bar to a bar and a half. The body before it is counted back from its own
 * end, so the final chord always comes after the bar that leads to it, whatever the length.
 */
export function arrange(compiled, { seconds, intensity }) {
  const { program, score } = compiled, shape = bedShape(compiled), { bar, body } = shape;
  const frames = Math.round(seconds * RATE), length = frames / RATE;
  const least = 1.5 * bar, most = Math.min(MAX_SECONDS, MAX_BARS * bar);
  if (!(length >= least && length <= most)) throw new Error(`--seconds: this bed can last from ${Math.ceil(least * 100) / 100} to ${Math.floor(most)} seconds, not ${seconds}.`);
  if (intensity.at(-1)[0] > length) throw new Error(`--intensity: it changes at second ${intensity.at(-1)[0]}, after the end of the bed.`);

  const bars = Math.max(1, Math.round(length / bar) - 1), line = bars * bar;
  const startBar = (body - (bars % body)) % body;
  // Each bar plays at the intensity of its middle; the final chord, at that of its own middle.
  const values = Array.from({ length: bars + 1 }, (_, i) => intensityAt(intensity, i < bars ? (i + 0.5) * bar : (line + length) / 2));
  const barOf = (t) => Math.min(bars, Math.floor((t + near) / bar));

  const events = [];
  /** Adds a note from `from` to `to`, only in the bars where its layer plays. A held note starts and stops with them. */
  const add = (event, from, to) => {
    const needs = threshold(score, event);
    for (let b = barOf(from); b <= bars && (b === barOf(from) || b * bar < to - near); b++) {
      if (values[b] < needs) continue;
      const t = Math.max(from, b * bar);
      while (b < bars && values[b + 1] >= needs) b++;
      const d = Math.min(to, b < bars ? (b + 1) * bar : Infinity) - t;
      if (t < length - 0.1) events.push({ ...event, t, d });
    }
  };
  for (const event of score.events) {
    if (event.t >= body * bar - near) {
      const t = line + event.t - body * bar;
      add(event, t, t + event.d);
    } else for (let start = -startBar * bar; start < line - near; start += body * bar) {
      const from = Math.max(0, start + event.t), to = Math.min(line, start + event.t + event.d);
      if (to - from > near) add(event, from, to);
    }
  }
  if (events.length > MAX_EVENTS) throw new Error(`--seconds: this bed has too many notes for ${seconds} seconds.`);
  events.sort((a, b) => a.t - b.t);

  const cycles = bars + 2;
  const arranged = { ...compiled, frames, score: { ...score, cycles, seconds: cycles * bar, loop: false, tail: 0, tracks: plain(score.tracks), events } };
  const playing = values.map((value) => shape.levels.filter((level) => level <= value).length);
  const changes = [...playing.keys()].filter((b) => b && (b === bars || playing[b] !== playing[b - 1])).map((b) => b * bar);
  const every = (step) => Array.from({ length: Math.ceil((line + bar) / step - 1e-6) }, (_, i) => i * step).filter((t) => t < length - near);
  const beats = timedBeats({
    bpm: program.bpm, duration: length, bars: every(bar), beats: every(bar / 4), changes, hits: scoreHits(arranged.score),
    sections: [{ name: "drop", start: 0, end: line }, { name: "outro", start: line, end: length }],
  });
  return { compiled: arranged, beats, bars, startBar, line, fadeFrom: length - FADE * (length - line) };
}

/** Takes the final ring down to silence, which it reaches at the last sample. Changes the audio in place. */
export function fadeOut({ left, right }, from) {
  const start = Math.round(from * RATE), last = left.length - 1;
  for (const side of [left, right]) for (let i = start; i <= last; i++) side[i] *= Math.cos((Math.PI / 2) * ((i - start) / (last - start))) ** 2;
}

/** The body as a score that loops, at one intensity. The engine plays every pass the same, so its end leads to its start. */
export function loopOf(compiled, intensity) {
  const { score } = compiled, { bar, body } = bedShape(compiled);
  const events = score.events.filter((e) => e.t < body * bar - near && threshold(score, e) <= intensity);
  return { ...compiled, score: { ...score, cycles: body, seconds: body * bar, loop: true, tail: 0, tracks: plain(score.tracks), events } };
}

/**
 * The busiest line of a bed: how many times a second its highest note changes, in the worst bar of the worst
 * track. Notes under middle C are bass and chords, away from the tune that an ear follows.
 */
export function busiestLine(compiled) {
  const { score } = compiled, { bar } = bedShape(compiled);
  let worst = { moves: 0 };
  for (const [index, { name }] of score.tracks.entries()) {
    const tops = new Map();
    for (const { track, t, note, p } of score.events) if (track === index && note >= 60 && p?.gain !== 0) {
      const at = Math.round(t * 1000);
      tops.set(at, Math.max(tops.get(at) ?? 0, note));
    }
    const line = [...tops].sort(([a], [b]) => a - b), moves = new Map();
    for (const [i, [at, note]] of line.entries()) if (i && Math.abs(note - line[i - 1][1]) > 0.5) {
      const b = Math.floor((at / 1000 + 0.002) / bar);
      moves.set(b, (moves.get(b) ?? 0) + 1);
    }
    for (const [b, count] of moves) if (count / bar > worst.moves) worst = { track: name, bar: b, moves: count / bar };
  }
  return worst;
}
