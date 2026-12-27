// Which stem each track of a score belongs to, as the score declares it:
//
//   // @stems drums kick clap hats, bass sub drive, melody lead pad
import { declaration } from "./beats.mjs";

export const STEMS = ["drums", "bass", "melody"];

/** { drums: [track, …], … } with only the stems that the score uses. Every track is in exactly one. */
export function stemGroups(source, tracks) {
  const text = declaration(source, "stems");
  if (text === undefined)
    throw new Error('The score does not say its stems. Add a comment such as "// @stems drums kick clap, bass sub, melody lead".');
  const groups = {}, owner = {};
  for (const entry of text.split(",")) {
    const [stem, ...names] = entry.trim().split(/\s+/);
    if (!STEMS.includes(stem)) throw new Error(`@stems: "${stem}" is not a stem; use ${STEMS.join(", ")}.`);
    if (groups[stem]) throw new Error(`@stems: "${stem}" appears twice.`);
    if (!names.length) throw new Error(`@stems: "${stem}" has no tracks; leave it out.`);
    for (const name of names) {
      if (!tracks.includes(name)) throw new Error(`@stems: the score has no track "${name}".`);
      if (owner[name]) throw new Error(`@stems: track "${name}" is in ${owner[name]} and in ${stem}; it goes in one.`);
      owner[name] = stem;
    }
    groups[stem] = names;
  }
  const missing = tracks.filter((name) => !owner[name]);
  if (missing.length) throw new Error(`@stems: ${missing.map((name) => `"${name}"`).join(", ")} ${missing.length > 1 ? "are" : "is"} in no stem.`);
  return groups;
}

const RATIO = (db) => 10 ** (db / 20);
const dB = (ratio) => 20 * Math.log10(ratio);

/**
 * Stems come out before the master chain, often louder than a file can hold. This turns all of them up
 * or down by one same amount, the one that brings their sum closest to the mix without clipping any,
 * and measures what is still different. Changes the stems in place.
 */
export function fitStems(mix, stems) {
  const list = Object.values(stems), sides = ["left", "right"];
  let peak = 0, cross = 0, power = 0, total = 0;
  for (const side of sides) for (let i = 0; i < mix[side].length; i++) {
    let sum = 0;
    for (const stem of list) {
      const v = stem[side][i];
      sum += v;
      if (Math.abs(v) > peak) peak = Math.abs(v);
    }
    cross += sum * mix[side][i];
    power += sum * sum;
    total += mix[side][i] ** 2;
  }
  if (!power || !total) return { gainDb: 0, differenceDb: null };
  const gain = Math.min(cross > 0 ? cross / power : 1, RATIO(-1) / peak);
  for (const stem of list) for (const side of sides) stem[side].forEach((v, i, all) => (all[i] = v * gain));
  // What is left of the mix after taking away the stems, against the mix.
  const left = total - 2 * gain * cross + gain * gain * power;
  return { gainDb: +dB(gain).toFixed(2), differenceDb: +(dB(Math.max(left / total, 1e-12)) / 2).toFixed(1) };
}
