// The instruments of library/instruments.js in a score. The engine runs a score as text and lets it import only walzerjs, so the
// functions that a score asks for are written after its last line, where they change neither its lines nor the place of its strings.
import * as file from "../library/instruments.js";

const IMPORT = /import\s*\{([^}]*)\}\s*from\s*["'][^"']*library\/instruments\.js["'];?/g;
const { about, ...makers } = file;
const NAME = /^(bass|lead|chord)(_[a-z0-9]+)+$/;

/** Every instrument by name: { group, note, from, track }. */
export function instruments() {
  for (const name of new Set([...Object.keys(about), ...Object.keys(makers)])) {
    if (typeof makers[name] !== "function" || !about[name]) throw new Error(`library/instruments.js, ${name}: it needs a function and a line in "about"`);
    if (!NAME.test(name) || !name.startsWith(`${about[name].group}_`)) throw new Error(`library/instruments.js, ${name}: a name starts with its group, as in bass_ladder`);
  }
  return about;
}

/** The text that the engine runs. A score that imports no instrument comes back as it was. */
export function withInstruments(text) {
  const names = new Set();
  const plain = text.replace(IMPORT, (whole, list) => {
    for (const name of list.split(",").map((one) => one.trim()).filter(Boolean)) {
      if (!instruments()[name]) throw new Error(`There is no instrument "${name}" in library/instruments.js. There are: ${Object.keys(about).join(", ")}.`);
      names.add(name);
    }
    return whole.replace(/[^\n]/g, " ");
  });
  return names.size ? `${plain}\n${[...names].map((name) => makers[name].toString()).join("\n")}\n` : text;
}
