// How loud each part of a song is in each section, and if it can be told apart from the rest. For sm mcp, whose user cannot hear.
// It is a measure and not a verdict: a melody in front can be a bad one, and a part that nobody notices can be there on purpose.
import { fft } from "./measure.mjs";
import { RATE } from "./synth.mjs";
import { LOUDNESS, powers } from "./voice.mjs";

const HOP = 4800, SIZE = 4096; // samples: a window of 85 ms every 0.1 s, as often as those of powers()
const LOW = 40, BANDS = 24; // thirds of an octave from 40 Hz to 10 kHz
const HANN = Float64Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
const BAND = Int8Array.from({ length: SIZE }, (_, k) => { const band = Math.floor(3 * Math.log2((Math.min(k, SIZE - k) * RATE) / SIZE / LOW)); return band >= 0 && band < BANDS ? band : -1; });
const TAIL = 1 / 300, STRONG = 1 / 16; // of the loudest moment of a part, and of its strongest band
const MELODY = /lead|melod|hook|hum|tune|theme|sing|voice/i;
/**
 * In dB, what `clear` means. From a few scores whose verdict is known (2026-12-29): the hum of an approved song is from 5 to 12 dB in front;
 * a harp that the owner thought was missing, at -15; a bowed tune that needed help, from -6 to -13.
 */
export const CLEAR = { front: 0, covered: -6, lost: -10 };
/**
 * What the drops of three approved songs measure (2026-12-29), nine drops: from 1.8 to 5.4 dB over the section before, and from -13.2 to
 * -11.8 LUFS. A sketch that the owner found decent, and no more, grew 0.4 dB and was at -14.7.
 */
export const DROP = { grows: 1.5, least: -14 };
const dB = (power) => 10 * Math.log10(power);
const mean = (list) => (list.length ? list.reduce((sum, v) => sum + v, 0) / list.length : 0);

/** The tracks that carry the melody: those that are said, or those whose name says it. */
export function melodyOf(groups, melody) {
  const names = Object.values(groups).flat(), wrong = melody?.find((name) => !names.includes(name));
  if (wrong !== undefined) throw new Error(`The score has no track "${wrong}". It has ${names.join(", ")}.`);
  return melody ?? names.filter((name) => MELODY.test(name));
}

/** The power of a sound in each band, every 0.1 s. Both sides go through one transform: what each has is added when k and -k are. */
function bands({ left, right }) {
  return Array.from({ length: Math.max(0, Math.floor((left.length - SIZE) / HOP) + 1) }, (_, w) => {
    const re = left.slice(w * HOP, w * HOP + SIZE), im = right.slice(w * HOP, w * HOP + SIZE), power = new Float64Array(BANDS);
    for (let i = 0; i < SIZE; i++) { re[i] *= HANN[i]; im[i] *= HANN[i]; }
    fft(re, im);
    for (let k = 0; k < SIZE; k++) if (BAND[k] >= 0) power[BAND[k]] += re[k] ** 2 + im[k] ** 2;
    return power;
  });
}

/**
 * `song` is what components() of a job gives; see src/engines/code.mjs. `melody` is a list of tracks that carry it; if nobody says
 * it, those whose name does. Gives:
 *   sections   [{ name, bars }]
 *   parts      [{ name, group, levels, clear }], a number for each section, or null where the part plays no note
 *                levels: how loud it is, in dB against all the parts together
 *                clear:  how far over all the rest its best third of an octave is, in dB, at the middle of its moments
 *   melody     the same `clear` for the tracks of the melody taken as one: { tracks, clear }, or null if nobody knows which they are
 */
export async function partLevels({ score, groups, beats, part }, melody) {
  const names = Object.values(groups).flat(), tracks = melodyOf(groups, melody);
  const heard = Object.fromEntries(await Promise.all(names.map(async (name) => { const audio = await part(name); return [name, { loud: powers(audio, LOUDNESS), bands: bands(audio) }]; })));
  const bar = 240 / beats.bpm, last = heard[names[0]].loud.length, whole = heard[names[0]].bands.map((_, i) => Array.from({ length: BANDS }, (_, b) => names.reduce((sum, name) => sum + heard[name].bands[i][b], 0)));
  // Only windows that are whole inside the section, so that the drop is not in the last level of the build.
  const sections = beats.sections.map(({ name, start, end }) => ({ name, bars: [start, Math.min(end, beats.bars.length * bar * 1000)].map((ms) => +(ms / 1000 / bar).toFixed(2)).join("-"), from: Math.ceil(start / 100), to: Math.max(Math.ceil(start / 100) + 1, Math.floor((end - 400) / 100) + 1) }));
  // A section where only the echo of a part is left is one where it does not play.
  const plays = (tracks) => beats.sections.map(({ start, end }) => score.events.some(({ track, t, d, p = {} }) => tracks.includes(score.tracks[track].name) && (p.gain ?? 1) > 0 && (p.velocity ?? 1) > 0 && t * 1000 < end - 50 && (t + d) * 1000 > start + 50));
  // The windows of the bands are short: with them, a fill in the last beat of a section is heard too.
  const near = sections.map(({ from }, i) => ({ from, to: Math.max(from + 1, Math.floor((beats.sections[i].end - 85) / 100) + 1) }));
  const windows = ({ from, to }) => Array.from({ length: Math.max(0, Math.min(to, last) - from) }, (_, i) => from + i);

  /** For each section, the middle of `best band against the rest` over the moments where these tracks sound together. */
  const clear = (tracks) => {
    const own = whole.map((_, i) => Array.from({ length: BANDS }, (_, b) => tracks.reduce((sum, name) => sum + heard[name].bands[i][b], 0)));
    const total = own.map((power) => power.reduce((a, b) => a + b, 0)), top = total.reduce((a, b) => Math.max(a, b), 0), playing = plays(tracks);
    return near.map((section, s) => {
      if (!playing[s]) return null;
      const list = windows(section).filter((i) => total[i] > top * TAIL).map((i) => {
        const strong = Math.max(...own[i]) * STRONG;
        return Math.max(...own[i].map((power, b) => (power >= strong ? dB(power / Math.max(whole[i][b] - power, power * 1e-6)) : -Infinity)));
      });
      return list.length ? list.sort((a, b) => a - b)[list.length >> 1] : null;
    });
  };
  const parts = Object.entries(groups).flatMap(([group, tracks]) => tracks.map((name) => {
    const { loud } = heard[name], top = loud.reduce((a, b) => Math.max(a, b), 0), found = clear([name]);
    const levels = sections.map((section, i) => {
      const at = windows(section), power = (one) => mean(at.map((w) => heard[one].loud[w]));
      return found[i] === null || !(power(name) > top * 1e-4) ? null : dB(power(name) / names.reduce((sum, one) => sum + power(one), 0));
    });
    return { name, group, levels, clear: found.map((value, i) => (levels[i] === null ? null : value)) };
  }));
  return { sections, parts, melody: tracks.length ? { tracks, clear: clear(tracks) } : null };
}

/** The loudness of each section of the finished audio, in LUFS: [{ name, bars, lufs }]. Only windows that are whole inside it. */
export function sectionLoudness(audio, beats) {
  const all = powers(audio, LOUDNESS), bar = 240000 / beats.bpm;
  return beats.sections.map(({ name, start, end }) => {
    const power = mean(all.slice(Math.ceil(start / 100), Math.max(Math.ceil(start / 100) + 1, Math.floor((end - 400) / 100) + 1)));
    return { name, bars: [start, Math.min(end, beats.bars.length * bar)].map((ms) => +(ms / bar).toFixed(2)).join("-"), lufs: power > 1e-7 ? dB(power) - 0.691 : null };
  });
}

/** The same for a session to read, and what it says of the drops. */
export function growthText(sections) {
  const lines = [`Loudness of each section, in LUFS: ${sections.map(({ name, bars, lufs }) => `${name} ${bars}: ${lufs === null ? "silent" : lufs.toFixed(1)}`).join("; ")}`];
  const drops = sections.flatMap((one, i) => (one.name === "drop" && one.lufs !== null ? [{ ...one, before: sections[i - 1] }] : []));
  const flat = drops.filter(({ lufs, before }) => before && before.name !== "drop" && before.lufs !== null && lufs - before.lufs < DROP.grows), quiet = drops.filter(({ lufs }) => lufs < DROP.least);
  const bars = (list) => list.map((one) => one.bars).join(", ");
  if (flat.length) lines.push(`THE DROP HARDLY GROWS: ${flat.map((one) => `${one.bars} is ${(one.lufs - one.before.lufs).toFixed(1)} dB over the ${one.before.name}`).join("; ")}. In approved songs it is from 2 to 5. Make what comes before it thinner, in its lows first, or give the drop more. Leave it only if the piece is calm or steady on purpose.`);
  if (quiet.length) lines.push(`Quiet drop: ${bars(quiet)}. In approved songs it is from -13 to -12 LUFS. Raise master.gain, unless the piece is calm on purpose.`);
  return lines.join("\n");
}

/** What partLevels() gives, for a session to read. */
export function levelsText({ sections, parts, melody }) {
  const said = (value) => (value === null ? "-" : Math.round(value).toString()), wide = Math.max(...parts.map(({ name }) => name.length));
  const heads = sections.map(({ name, bars }) => `${name} ${bars}`), row = (name, cells) => `${name.padEnd(wide)}  ${cells.map((cell, i) => cell.padStart(heads[i].length)).join("  ")}`;
  const lines = ["Level of each part in each section, in dB against all of them together (- is silent):", row("", heads), ...parts.map(({ name, levels }) => row(name, levels.map(said)))];
  if (!melody) lines.push("", 'Melody: no track is called lead, melody, hook, hum or voice. Say which one carries it, with "melody", to know if something covers it.');
  else {
    const at = (test) => sections.filter((_, i) => melody.clear[i] !== null && test(melody.clear[i])).map(({ name, bars }) => `${name} ${bars}`).join(", ");
    const covered = at((v) => v < CLEAR.covered), doubt = at((v) => v >= CLEAR.covered && v < CLEAR.front);
    lines.push("", `Melody (${melody.tracks.join(", ")}), dB over the rest where it stands out most: ${melody.clear.map((v, i) => (v === null ? undefined : `${sections[i].name} ${sections[i].bars}: ${said(Math.min(v, 40))}`)).filter(Boolean).join("; ") || "it does not sound"}`,
      covered ? `COVERED in ${covered}: raise it, or lower or filter what plays over it.${doubt ? ` In doubt in ${doubt}.` : ""}` : doubt ? `In doubt in ${doubt}: it may be covered.` : "Nothing covers it.");
  }
  const lost = parts.filter(({ name, clear }) => !melody?.tracks.includes(name) && clear.some((v) => v !== null) && clear.every((v) => v === null || v < CLEAR.lost)).map(({ name }) => name);
  if (lost.length) lines.push(`Hardly heard under the rest: ${lost.join(", ")}. If that is not on purpose, raise ${lost.length > 1 ? "them" : "it"} or take ${lost.length > 1 ? "them" : "it"} out.`);
  return lines.join("\n");
}
