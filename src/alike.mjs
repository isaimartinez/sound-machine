// Which of our sounds is closest to a short piece of audio of a known kind: `sm like piece.wav --as clap`. No model and nothing
// learned: both are measured in the same way and compared. See docs/library.md.
//
// A sound is a picture of 28 bands of frequency by up to eight moments since it starts, in dB against its own total, so how loud
// it is does not count. The distance between two is the usual difference of their pictures, in dB. What has a pitch is played by
// each of our instruments on the notes of the piece, for as long as it lasts, so a note is never compared with another one.
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { hits, INSTRUMENT, instrumentList, ours, player } from "./catalogue.mjs";
import { renderApart, soundList } from "./engines/walzer.mjs";
import { ROOT } from "./export.mjs";
import { loadAssets } from "./licenses.mjs";
import { fft, measure, noteName, pitch, sounding } from "./measure.mjs";
import { RATE } from "./synth.mjs";
import { sing, voices } from "./voices.mjs";

/** Where each kind is looked for. */
export const KINDS = {
  kick: ["kick"], snare: ["snare"], clap: ["clap"], hat: ["hat"], cymbal: ["cymbal"], perc: ["perc"],
  bass: ["bass"], lead: ["lead", "acoustic"], chord: ["chord", "acoustic"],
};
const PITCHED = ["bass", "lead", "chord"];
/** What is under this many Hz is not of that kind: in a song it is the kick or the bass, so it is not compared. */
const OVER = { snare: 200, clap: 350, hat: 2500, cymbal: 700, lead: 150, chord: 100 };
/** Up to `close` dB it is close, up to `doubt` it has to be heard, and over it there is nothing close. Where they come from: scripts/test-alike.mjs. */
export const LIMITS = { close: 4, doubt: 7 };
export const verdict = (dB) => (dB <= LIMITS.close ? "close" : dB <= LIMITS.doubt ? "in doubt" : "nothing close");

/** How much the start counts beside the picture, as a part of the mean of its squares. From scripts/test-alike-start.mjs. */
const START = 0.4;

const SIZE = 2048, HOP = 240, BANDS = 28, LOW = 40, HIGH = 16000, FLOOR = -35;
const EDGES = [0, 0.015, 0.04, 0.09, 0.18, 0.35, 0.7, 1.4, 2.8]; // seconds after the start
const WINDOW = Float64Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
const BAND_OF = Int32Array.from({ length: SIZE / 2 }, (_, k) => { const hz = (k * RATE) / SIZE; return hz < LOW || hz >= HIGH ? -1 : Math.floor((Math.log(hz / LOW) / Math.log(HIGH / LOW)) * BANDS); });
const CENTRE = Array.from({ length: BANDS }, (_, b) => LOW * (HIGH / LOW) ** ((b + 0.5) / BANDS));
const REACHED = [...new Set(BAND_OF)].filter((b) => b >= 0); // a few low bands are thinner than one line of the spectrum
const dB = (v) => 10 * Math.log10(v + 1e-20);

/**
 * What is compared of a sound: { picture: [moment][band] in dB, width: three numbers or null when it is mono, whole: false when it is
 * cut before it ends, under: what was there before it, in dB for each band }. `before` is that same thing in power: it is taken away,
 * and what it covers is not known, so distance() does not count it.
 */
export function profile(audio, before) {
  const { from, to } = sounding(audio, 50), n = audio.left.length;
  const mid = Float64Array.from(audio.left, (v, i) => (v + audio.right[i]) / 2), side = Float64Array.from(audio.left, (v, i) => (v - audio.right[i]) / 2);
  const length = Math.min((Math.min(to, n) - from) / RATE, EDGES.at(-1)), loud = (a, b) => { let sum = 0; for (let i = Math.max(from, a); i < b; i++) sum += mid[i] ** 2 + side[i] ** 2; return sum / Math.max(1, b - Math.max(from, a)); };
  const whole = dB(loud(n - 0.01 * RATE, n)) < dB(loud(from, n)) - 25;
  // A moment that is only begun when the piece is cut says little of it.
  const moments = Math.max(1, EDGES.slice(0, -1).filter((edge, i) => (whole ? edge < length : length > (edge + EDGES[i + 1]) / 2)).length);
  const { power, mids, sides } = spectrum(mid, side, from, from + Math.min(length, EDGES[moments]) * RATE, moments);
  if (before) for (const row of power) before.forEach((v, band) => { row[band] = row[band] > 2 * v ? row[band] - v : 0; });
  const top = Math.max(...power.flatMap((row) => [...row]));
  const picture = power.map((row) => Array.from(row, (v) => Number(Math.max(-70, dB(v / top)).toFixed(2))));
  const mono = sides.reduce((x, v) => x + v, 0) < 1e-4 * mids.reduce((x, v) => x + v, 0);
  return { picture, whole, ...(before && { under: Array.from(before, (v) => dB(v / top)) }), width: mono ? null : sides.map((s, i) => Number(Math.max(-30, Math.min(3, dB(s) - dB(mids[i]))).toFixed(1))) };
}

/** Power in each moment and band, and of the middle and the sides in three wide bands, between two samples. */
function spectrum(mid, side, from, end, moments) {
  const n = mid.length, power = Array.from({ length: moments }, () => new Float64Array(BANDS)), frames = new Array(moments).fill(0), sides = [0, 0, 0], mids = [0, 0, 0];
  const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
  for (let center = from + HOP / 2; center < end; center += HOP) {
    const moment = moments === 1 ? 0 : Math.min(moments - 1, EDGES.findLastIndex((edge) => edge <= (center - from) / RATE)), start = Math.round(center) - SIZE / 2;
    for (let i = 0; i < SIZE; i++) { const at = start + i, here = at >= from && at < n; re[i] = here ? mid[at] * WINDOW[i] : 0; im[i] = here ? side[at] * WINDOW[i] : 0; }
    fft(re, im); // two real signals in one: the middle in the real part and the sides in the imaginary one
    frames[moment]++;
    for (let k = 1; k < SIZE / 2; k++) {
      const band = BAND_OF[k];
      if (band < 0) continue;
      const a = re[k], b = im[k], c = re[SIZE - k], d = im[SIZE - k];
      const m = ((a + c) ** 2 + (b - d) ** 2) / 4, s = ((b + d) ** 2 + (c - a) ** 2) / 4, part = band < 11 ? 0 : band < 20 ? 1 : 2;
      power[moment][band] += m + s; mids[part] += m; sides[part] += s;
    }
  }
  power.forEach((row, i) => row.forEach((v, band) => { row[band] = v / Math.max(1, frames[i]); }));
  return { power, mids, sides };
}

/** How much of the picture can be seen, from 0 to 1, over `over` Hz and in its first three moments, where a hit is itself. */
function shownOf({ picture }, over = 0) {
  const cells = picture.slice(0, 3).flatMap((row) => row.filter((_, band) => CENTRE[band] >= over && REACHED.includes(band)));
  return cells.filter((v) => v > -70).length / cells.length;
}

/** What sounds in the 50 ms before a moment of a longer file, for profile(). */
export function sounded({ left, right }, at) {
  const from = Math.max(0, at - 0.05 * RATE), cutOut = (sign) => Float64Array.from(left.slice(from, at), (v, i) => (v + sign * right[from + i]) / 2);
  return at - from < 0.02 * RATE ? undefined : spectrum(cutOut(1), cutOut(-1), 0, at - from, 1).power[0];
}

/**
 * How a sound starts: how many dB each moment is under the loudest one that is still to come. A sound that is whole at once and then
 * holds or falls is all zeros, and one that opens slowly is not. `cells(i)` are the bands of a moment, in dB.
 */
function rise(cells, moments) {
  const levels = Array.from({ length: moments }, (_, i) => dB(cells(i).reduce((sum, v) => sum + 10 ** (v / 10), 0)));
  return levels.map((v, i) => Math.max(-20, v - Math.max(...levels.slice(i))));
}

/**
 * How far a sound of ours is from a piece, in dB: 0 is the same sound. Only over `over` Hz and, when the piece is cut, only for as
 * long as it lasts; in what is left each one is measured against its own total. Bands that are silent in both do not count.
 */
export function distance(piece, ours, over = 0, start = START) {
  const moments = piece.whole === false ? piece.picture.length : ours.whole === false ? ours.picture.length : Math.max(piece.picture.length, ours.picture.length);
  const bands = REACHED.filter((band) => CENTRE[band] >= over);
  const covered = (i, band) => piece.under && (piece.picture[i]?.[band] ?? -99) <= -70 && piece.under[band] > -70;
  const level = ({ picture }) => { let sum = 0, time = 0; for (let i = 0; i < moments; i++) { const long = EDGES[i + 1] - EDGES[i]; time += long; for (const band of bands) if (!covered(i, band)) sum += long * 10 ** ((picture[i]?.[band] ?? -99) / 10); } return dB(sum / time); };
  const [x0, y0] = [level(piece), level(ours)];
  let sum = 0, weights = 0;
  for (let i = 0; i < moments; i++) for (const band of bands) {
    const y = Math.max(FLOOR, (ours.picture[i]?.[band] ?? -99) - y0);
    // Covered: ours is only wrong there if it would have been heard over what covers it.
    const x = covered(i, band) ? Math.min(y, Math.max(FLOOR, piece.under[band] - x0)) : Math.max(FLOOR, (piece.picture[i]?.[band] ?? -99) - x0), w = Math.max(x, y) - FLOOR;
    sum += w * Math.min(30, Math.abs(x - y)) ** 2; weights += w;
  }
  // The moments are longer and longer, so without this a slow start is a few cells of a long sound and hardly counts.
  const clear = bands.filter((band) => { for (let i = 0; i < moments; i++) if (covered(i, band)) return false; return true; });
  const [up, ourUp] = [piece, ours].map(({ picture }) => rise((i) => clear.map((band) => picture[i]?.[band] ?? -99), moments));
  const shape = (weights ? sum / weights : 0) + start * (up.reduce((x, v, i) => x + (v - ourUp[i]) ** 2, 0) / moments);
  if (!piece.width || !ours.width) return Math.sqrt(shape); // a mono piece says nothing of the width
  return Math.sqrt(shape + 0.1 * (piece.width.reduce((x, v, i) => x + (v - ours.width[i]) ** 2, 0) / 3));
}

const signature = async () => {
  const sum = createHash("sha256"), folder = join(ROOT, "library");
  for (const file of [...(await readdir(folder)).filter((name) => name.endsWith(".js")).sort().map((name) => join(folder, name)), ...["alike", "library", "synth", "measure", "engines/walzer"].map((name) => join(ROOT, `src/${name}.mjs`))]) sum.update(await readFile(file));
  return sum.digest("hex").slice(0, 16);
};
/** The profile of every hit of a group, kept in .cache until the library changes. */
export async function hitProfiles(group) {
  const file = join(ROOT, ".cache/alike", `${group}-${await signature()}.json`);
  try { return JSON.parse(await readFile(file, "utf8")); } catch (error) { if (error.code !== "ENOENT") throw error; }
  const assets = await loadAssets(), list = await ours(assets, [group]);
  for (const entry of await soundList()) if (entry.group === group && entry.count) list.push(...await hits(entry, assets));
  const profiles = list.map(({ call, name, from, note, audio }) => ({ call, name, from, note, family: familyOf(name, note, from), ...profile(audio), measures: facts(audio) }));
  await mkdir(join(ROOT, ".cache/alike"), { recursive: true });
  await writeFile(`${file}.${process.pid}`, JSON.stringify(profiles));
  await rename(`${file}.${process.pid}`, file);
  return profiles;
}
/** Takes of one sound are one family: hat_air:1 and hat_air:3, or two recordings that differ only in rr1 and rr2. */
const familyOf = (name, note, from) => (from === "our library" ? name : `${name}/${(note ?? "").replace(/_?rr\d+/i, "")}`);

/** A kind of plain comparison for a person: brighter, longer, wider. */
function facts(audio) {
  const m = measure(audio);
  return m && { attack: attack(audio), bright: m.bright, air: m.air, length: m.length, width: m.width, pitch: m.pitch };
}
/** ms from the start of a sound until it is about as loud as in its louder quarter: not its loudest moment, which in a song may be another thing. */
export function attack(audio) {
  const { from, to } = sounding(audio, 50), step = 0.005 * RATE, levels = [];
  for (let i = from; i < to; i += step) { let sum = 0; for (let j = i; j < Math.min(to, i + step); j++) sum += audio.left[j] ** 2 + audio.right[j] ** 2; levels.push(dB(sum)); }
  const loud = levels.toSorted((a, b) => b - a)[Math.floor(levels.length / 4)];
  return Math.max(0, levels.findIndex((v) => v > loud - 3)) * 5;
}
export function differences(piece, ours, { length = true } = {}) {
  const list = [], say = (text) => list.push(text);
  if (!piece || !ours) return list;
  const octaves = Math.log2(ours.bright / piece.bright);
  if (Math.abs(octaves) > 0.25) say(`ours is ${octaves > 0 ? "brighter" : "darker"}: ${ours.bright} Hz, and the piece ${piece.bright}`);
  if (Math.abs(ours.air - piece.air) > 3) say(`ours has ${Math.abs(ours.air - piece.air).toFixed(0)} dB ${ours.air > piece.air ? "more" : "less"} air from 4 to 14 kHz`);
  if (length && Math.abs(Math.log2(ours.length / piece.length)) > 0.4) say(`ours is ${ours.length > piece.length ? "longer" : "shorter"}: ${ours.length} ms, and the piece ${piece.length}`);
  if (Math.abs(ours.attack - piece.attack) >= 15) say(`ours starts ${ours.attack > piece.attack ? "slower" : "faster"}: it is whole after ${ours.attack} ms, and the piece after ${piece.attack}`);
  if (piece.width !== null) {
    if (ours.width === null) say("ours is mono, and the piece is not");
    else if (Math.abs(ours.width - piece.width) > 4) say(`ours is ${ours.width > piece.width ? "wider" : "narrower"} by ${Math.abs(ours.width - piece.width).toFixed(0)} dB`);
  }
  return list;
}

/** Every family of a list, closest first, each with its best take: [{ entry, distance }]. */
export function rank(piece, list, kind, over = OVER[kind], start = START) {
  const best = new Map();
  for (const entry of list) {
    const far = distance(piece, entry, over, start);
    if (!(best.get(entry.family)?.distance <= far)) best.set(entry.family, { entry, distance: far });
  }
  return [...best.values()].sort((a, b) => a.distance - b.distance);
}

const cut = ({ left, right }, from = 0, to = Infinity) => ({ left: left.slice(from * RATE, to * RATE), right: right.slice(from * RATE, to * RATE), sampleRate: RATE });
const near = (hz) => Math.round(69 + 12 * Math.log2(hz / 440));

/**
 * The closest sounds to `audio`, best first: { answer, results: [{ call, from, note, distance, differences }], notes, warnings }.
 * `kind` is one of KINDS. `notes` are those of the piece, as MIDI numbers; one note is found alone, a chord has to be told.
 * `leave(entry)` takes some of ours out, for the tests.
 */
export async function alike(audio, kind, { from, to, notes, count = 5, leave = () => false } = {}) {
  if (!KINDS[kind]) throw new Error(`"${kind}" is not a kind; use ${Object.keys(KINDS).join(", ")}.`);
  const piece = cut(audio, from, to), heard = measure(piece), warnings = [];
  if (!heard) throw new Error("There is nothing to hear in that piece.");
  const whole = cut(piece, sounding(piece, 50).from / RATE), pitched = PITCHED.includes(kind);
  // Only for hits: before a note there is another note of the same sound.
  const before = from > 0 && !pitched ? sounded(audio, Math.round(from * RATE)) : undefined;
  let list;
  if (!pitched) list = (await Promise.all(KINDS[kind].map(hitProfiles))).flat().filter((entry) => !leave(entry));
  else {
    if (!notes) {
      const hz = kind === "chord" ? null : pitch(whole, 0);
      notes = hz ? [near(hz)] : { bass: [33], lead: [64], chord: [48, 55, 60, 63] }[kind];
      if (!hz) warnings.push(`${kind === "chord" ? "the notes of the chord were not given" : "no clear note was found"}: ours was played on ${notes.map((midi) => noteName(440 * 2 ** ((midi - 69) / 12))).join(" ")}, so the distances are larger than they should be. Say them with --notes.`);
    }
    list = await played(kind, notes, Math.min(2.8, whole.left.length / RATE), leave);
  }
  const said = facts(whole), mine = profile(whole, before);
  const results = rank(mine, list, kind, kind === "lead" ? 0.7 * 440 * 2 ** ((notes[0] - 69) / 12) : undefined).slice(0, count).map(({ entry, distance: far }) =>
    ({ call: entry.call, from: entry.from, ...(entry.note && { note: entry.note }), distance: Number(far.toFixed(1)), differences: differences(said, entry.measures ?? facts(entry.audio), { length: !pitched && mine.whole }) }));
  const known = mine.under ? shownOf(mine, OVER[kind]) : 1;
  if (known < 0.5) warnings.push(`what was already sounding covers ${Math.round(100 * (1 - known))} % of the piece: ask with a cleaner moment, or with a part from sm apart`);
  if (heard.width === null) warnings.push("the piece is mono: nothing is said of its width");
  return { kind, answer: !results.length ? "nothing close" : known < 0.5 && verdict(results[0].distance) === "close" ? "in doubt" : verdict(results[0].distance), ...(notes && { notes }), results, piece: said, warnings };
}

/** Each of our instruments of a kind on the same notes and for the same time. What the engine cannot play is left out. */
const memory = new Map();
export async function played(kind, notes, seconds, leave = () => false) {
  seconds = Math.ceil(seconds * 20 - 1e-6) / 20; // so that two pieces of about the same length are not played twice
  const key = JSON.stringify([kind, notes, seconds]);
  if (memory.size > 8) memory.clear();
  if (!memory.has(key)) memory.set(key, playAll(kind, notes, seconds));
  return (await memory.get(key)).filter((entry) => !leave(entry));
}
async function playAll(kind, notes, seconds) {
  const entries = [...await instrumentList(), ...await soundList()].filter((entry) => KINDS[kind].includes(entry.group) && !entry.count);
  // A synth with a layer an octave lower is heard an octave off, so one note is also tried an octave up and down: a bar for each
  // try, as long as the piece, and a bar of silence after it.
  const tries = notes.length > 1 ? [`[${notes.join(",")}]`] : [notes[0], notes[0] + 12, notes[0] - 12], bar = Math.max(seconds, 0.25), found = [];
  await Promise.all(entries.map(async (entry) => {
    const compiled = await player(entry, `<${tries.map((one) => `${one} ~`).join(" ")}>`, { bars: tries.length * 2, slow: 1, bpm: 240 / bar, tail: 0.1 });
    const audio = await renderApart(compiled).catch((error) => { if (!/Walzer engine/.test(error.message)) throw error; });
    if (!audio) return;
    tries.forEach((_, i) => {
      const one = cut(audio, i * 2 * bar, (i * 2 + 2) * bar);
      if (!one.left.some((v) => Math.abs(v) > 1e-4) && !one.right.some((v) => Math.abs(v) > 1e-4)) return;
      const { from } = sounding(one, 50), same = cut(one, from / RATE, from / RATE + seconds);
      found.push({ call: entry.name, name: entry.name, family: entry.name, from: entry.from, note: entry.note, ...profile(same), audio: same });
    });
  }));
  if (notes.length === 1 && kind === "lead") for (const { name, note } of await voices()) {
    const audio = await sing(name, tries.flatMap((one) => [[one, bar], [null, bar]]));
    tries.forEach((_, i) => { const same = cut(audio, i * 2 * bar, i * 2 * bar + seconds); found.push({ call: name, name, family: name, from: INSTRUMENT, note, ...profile(same), audio: same }); });
  }
  return found.sort((a, b) => (a.call < b.call ? -1 : 1));
}

/** What the command writes. */
export function toText({ kind, answer, results, piece, notes, warnings }) {
  const best = results[0], lines = [];
  if (!best) return `There are no sounds of the kind "${kind}".`;
  if (answer === "close") lines.push(`Close. The nearest ${kind}s of ours:`);
  else if (answer === "in doubt") lines.push(`IN DOUBT. The nearest ${kind} is ${best.distance} dB away: it may be the same kind of sound or another one, so listen before using it.`);
  else lines.push(`NOTHING CLOSE. The nearest ${kind} is ${best.distance} dB away, and over ${LIMITS.doubt} it is another sound. What is missing:`,
    `  a ${kind} with its centre at ${piece.bright} Hz, ${piece.air} dB of air, ${piece.length} ms long, ${piece.width === null ? "mono" : `${piece.width} dB wide`}`, "", "The nearest ones, only to know where to start:");
  for (const { call, from, note, distance: far, differences: list } of results) lines.push(`  ${far.toFixed(1).padStart(5)} dB  ${call}  (${[note, from].filter(Boolean).join(", ")})`, ...list.map((text) => `            ${text}`));
  if (notes) lines.push("", `Compared on the notes ${notes.map((midi) => noteName(440 * 2 ** ((midi - 69) / 12))).join(" ")}.`);
  for (const warning of warnings) lines.push(`Careful: ${warning}`);
  return lines.join("\n");
}

