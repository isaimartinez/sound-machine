// The eight tools of sm mcp, as plain functions that answer a short text: src/mcp.mjs gives them to a session of Claude. They are
// another door to the same engine, so what they do is in the modules that sm uses. No model is called here, and no audio is answered: only paths.
//
// Each tool: { name, title, description, input, reads, run(args, { signal }) }. `input` is a JSON Schema and `reads` says that it changes nothing.
import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { declaration } from "./beats.mjs";
import { OURS, INSTRUMENT } from "./catalogue.mjs";
import { declared } from "./engines/code.mjs";
import { compileSource, recordings } from "./engines/walzer.mjs";
import { hashOf } from "./export.mjs";
import { PROGRAM, WORK } from "./folders.mjs";
import { runJob } from "./job.mjs";
import { checkFinal, loadAssets } from "./licenses.mjs";
import { noteName } from "./measure.mjs";
import { addVerdict, fileOf, ownFolder, saveVersion, songName, songs, verdictsOf, versionsOf } from "./songs.mjs";
import { addressOf } from "./page-server.mjs";
import { PANEL } from "./view.mjs";

const LONGEST = 1e5; // letters of a score: what Walzer takes
const MOST = 20; // sounds in one answer
const there = (path) => access(path).then(() => true, () => false);
const text = (description, more) => ({ type: "string", description, ...more });
const SONG = text("Name of the song: lowercase words joined by hyphens, such as night-drive");
const VERSION = { type: "integer", minimum: 1, description: "Number of the version; the last one if left out" };

// ---------------------------------------------------------------- guide

async function guide() {
  const [words, example] = await Promise.all([readFile(new URL("mcp-guide.md", import.meta.url), "utf8"), readFile(new URL("templates/track.js", import.meta.url), "utf8")]);
  return words.replace("{{example}}", () => example.replace("TITLE", "Example").trim());
}

// ---------------------------------------------------------------- sounds

const ROLES = { kick: "bombo", snare: "caja tarola redoblante", clap: "palma palmada", hat: "hihat hi-hat", cymbal: "platillo", perc: "percusión percusion", bass: "bajo", lead: "melodía melodia", chord: "acorde pad", acoustic: "acústico acustico instrumento" };
/** Words for what is measured, each against the rest of its group: the lowest or the highest third. */
const FACTS = [
  ["bright", "dark", "oscuro oscura grave", "bright", "brillante agudo"],
  ["length", "short", "corto corta seco", "long", "largo larga"],
];

let catalogue;
/** What a score may use: registered, and played by the engine. The sung vowels are not registered, and our effects are not a sound of a score. */
const usable = () => (catalogue ??= (async () => {
  const { sounds } = JSON.parse(await readFile(join(PROGRAM, "library", "catalogue.json"), "utf8")), list = new Map();
  for (const sound of sounds) {
    if (!sound.registered || !ROLES[sound.group]) continue;
    const name = sound.from === OURS ? sound.call.split(":")[0] : sound.call; // any take of a drum of ours is the same sound
    if (!list.has(name)) list.set(name, { ...sound, name, mine: sound.from === OURS || sound.from === INSTRUMENT, use: sound.from === INSTRUMENT ? `${name}(note("…"))` : ["bass", "lead", "chord", "acoustic"].includes(sound.group) ? `note("…").sound("${name}")` : `sound("${name}")` });
  }
  const all = [...list.values()];
  for (const sound of all) {
    sound.facts = [];
    sound.words = [];
    for (const [field, low, lowWords, high, highWords] of FACTS) {
      const values = all.filter(({ group }) => group === sound.group).map((one) => one[field]).filter((v) => v !== null && v !== undefined).sort((a, b) => a - b), value = sound[field];
      if (values.length < 3 || value === null || value === undefined) continue;
      if (value <= values[Math.floor(values.length / 3)]) { sound.facts.push(low); sound.words.push(lowWords); }
      else if (value >= values[Math.floor((values.length * 2) / 3)]) { sound.facts.push(high); sound.words.push(highWords); }
    }
    if (sound.width === null) sound.facts.push("mono");
    else if (sound.width > -8) { sound.facts.push("wide"); sound.words.push("ancho ancha"); }
    sound.words = [sound.name, sound.name.replaceAll("_", " "), sound.group, ROLES[sound.group], sound.from, sound.note, ...sound.facts, ...sound.words].filter(Boolean).join(" ").toLowerCase();
  }
  return all.sort((a, b) => Number(b.mine) - Number(a.mine));
})());

async function sounds({ role, words = "" }) {
  const all = await usable(), wanted = words.toLowerCase().split(/[\s,]+/).filter(Boolean);
  // The start of a word is enough, so that "bass" finds "basses" and "short" does not find what only has it inside another one.
  const has = (sound, word) => ` ${sound.words}`.includes(` ${word}`) || sound.name.toLowerCase().includes(word);
  const found = all.filter((sound) => (!role || sound.group === role) && wanted.every((word) => has(sound, word)));
  if (!found.length) return `No registered sound${role ? ` for ${role}` : ""} has the words "${words}". Try fewer words, only a role (${Object.keys(ROLES).join(", ")}), or one of: dark, bright, short, long, wide, mono. The waves are always there: sine, triangle, sawtooth, square, supersaw, white, pink, brown.`;
  const line = ({ name, use, group, mine, takes, facts, bright, length, pitch, range, note, lacks }) => `${use}  [${[group, mine && "ours", takes > 1 && `${takes} takes`, ...facts].filter(Boolean).join(", ")}] ${[
    bright !== null && bright !== undefined && `centre ${bright} Hz`, length && `${length} ms`, pitch && `tone ${Math.round(pitch)} Hz`, range && `tried on ${range}`, mine && note && `"${note}"`, lacks?.length && lacks.join(", ")].filter(Boolean).join("; ")}`;
  const shown = found.slice(0, MOST), names = shown.filter(({ from }) => from === INSTRUMENT).map(({ name }) => name);
  return [`${found.length} registered sound${found.length > 1 ? "s" : ""}${found.length > MOST ? `, the first ${MOST}; add a role or a word to see others` : ""}. Measures, and not verdicts:`, ...shown.map(line),
    ...(names.length ? [`Those written as a function are imported: import { ${names.slice(0, 3).join(", ")} } from "library/instruments.js";`] : [])].join("\n");
}

// ---------------------------------------------------------------- scores

/** What has no registered licence, as the score says it: `"grand" on A#4 C5`. The files of the recordings say nothing to who wrote it. */
function unregistered({ score }, list, assets) {
  const known = new Set(assets.filter(({ use }) => use === "final").map(({ sha256 }) => sha256)), bad = new Set(list.filter(({ sha256 }) => !known.has(sha256)).map(({ name }) => name)), found = new Map();
  for (const { src, note } of score.events) {
    if (!bad.has(src.sample)) continue;
    const name = score.assets[src.sample]?.name ?? src.sample;
    if (!found.has(name)) found.set(name, new Set());
    if (Number.isFinite(note)) found.get(name).add(Math.round(note));
  }
  return [...found].map(([name, notes]) => `"${name}"${notes.size ? ` on ${[...notes].sort((a, b) => a - b).map((n) => noteName(440 * 2 ** ((n - 69) / 12))).join(" ")}` : ""}`).join(", ");
}

async function save({ song, score }) {
  songName(song);
  if (!score.trim()) throw new Error("The score is empty.");
  if (score.length > LONGEST) throw new Error(`The score has ${score.length} letters, and the most is ${LONGEST}.`);
  if ((declaration(score, "type") ?? "track") !== "track") throw new Error('Only songs are made here: write "// @type track".');
  const compiled = await compileSource(score), { beats } = declared(compiled); // code of others: isolated, or not at all
  let unknown = "", list = [], assets = [];
  try {
    [list, assets] = await Promise.all([recordings(compiled.sources), loadAssets()]);
    checkFinal(list, assets);
  } catch (error) {
    const names = error.check && unregistered(compiled, list, assets);
    if (error.check) throw new Error(`Not saved. ${names ? `These have no registered licence: ${names}` : error.message}. Nothing without one is used. Choose another sound with the tool "sounds": all that it shows can be used, on every note.`);
    unknown = `\nThe recordings could not be downloaded, so their licences are not checked yet; render will do it. ${error.message}`;
  }
  const { version, path } = await saveVersion(song, score);
  return `${song} v${version} is saved and it compiles: ${beats.bpm} bpm, ${beats.bars.length} bars, ${(beats.duration / 1000).toFixed(1)} s, ${compiled.score.tracks.length} tracks.\n${path}${unknown}\nNext: render, check and view, and then ask the user to listen.`;
}

const folderOf = (song, version) => join(WORK, "out", song, `v${version}`);
/** The report of a version that is rendered, or undefined. A score that somebody changed by hand is not the one of its audio. */
async function reportOf(song, version, file) {
  const report = await readFile(join(folderOf(song, version), "report.json"), "utf8").then(JSON.parse, () => undefined);
  if (report && report.score?.sha256 !== await hashOf(file)) throw new Error(`The file of ${song} v${version} changed after it was rendered. A version does not change: save the new text as another one.`);
  return report;
}

async function open({ song, version }) {
  if (!song) {
    if (version) throw new Error("Say which song.");
    const list = await songs();
    if (!list.length) return `There are no songs yet in ${WORK}.`;
    return (await Promise.all(list.map(async ({ song: name, versions }) => {
      const last = (await verdictsOf(name)).at(-1);
      return `${name}: ${versions.length} version${versions.length > 1 ? "s" : ""}, the last is v${versions.at(-1)}. ${last ? `Last verdict, of v${last.version}: "${last.said}"` : "No verdict yet."}`;
    }))).join("\n");
  }
  songName(song);
  if (version) { const { path } = await fileOf(song, version); return `// ${song} v${version}: ${path}\n${await readFile(path, "utf8")}`; }
  await fileOf(song); // says so if there is none
  const said = await verdictsOf(song);
  return (await Promise.all((await versionsOf(song)).map(async (n) => {
    const words = said.filter((one) => one.version === n).map((one) => `"${one.said}"`);
    return `v${n}: ${await there(join(folderOf(song, n), "report.json")) ? "rendered" : "not rendered"}. ${words.length ? `The user said: ${words.join(" / ")}` : "No verdict yet."}`;
  }))).join("\n");
}

async function verdict({ song, version, said }) {
  if (!said.trim()) throw new Error("Write what the user said, in their own words.");
  const known = await addVerdict(songName(song), version, said.trim());
  return `Kept for ${song} v${known}: "${said.trim()}"`;
}

// ---------------------------------------------------------------- audio

async function render({ song, version }, { signal }) {
  const { version: n, path } = await fileOf(songName(song), version), target = folderOf(song, n);
  let report = await reportOf(song, n, path);
  const made = !report;
  if (made) {
    await ownFolder("out", song);
    await runJob("render", { file: path, target }, { signal });
    report = await reportOf(song, n, path);
  }
  return `${song} v${n}${made ? "" : " was already rendered"}: ${(report.duration / 1000).toFixed(1)} s, ${report.loudnessLufs ?? "too short for"} LUFS, true peak ${report.truePeakDb} dB.\nFolder: ${target}\nTo listen: ${join(target, "audio.mp3")}\nThe final audio is audio.wav, and the parts are in stems/.`;
}

async function check({ song, version, melody }, { signal }) {
  const { version: n, path } = await fileOf(songName(song), version), target = folderOf(song, n);
  if (!await reportOf(song, n, path)) throw new Error(`${song} v${n} is not rendered yet. Render it first.`);
  await ownFolder("out", song);
  const { results, levels } = await runJob("check", { file: path, target, melody }, { signal }), ran = results.filter(({ status }) => status !== "skip"), failed = ran.filter(({ status }) => status === "fail");
  return `${song} v${n}: ${failed.length ? `${failed.length} of ${ran.length} checks fail.\n${failed.map(({ name, detail }) => `FAIL ${name}: ${detail}`).join("\n")}` : `no technical faults in ${ran.length} checks.`}\n\n${levels}\n\nThis finds faults. It does not say if the song is good: only the user's ear does.`;
}

/** How the user opens a page of that many bytes. */
export async function listen(target, bytes) {
  if (bytes <= PANEL) return "The user opens it in a browser.";
  return `As a file it is too big for the Claude app, which opens up to ${PANEL / 1e6} MB. From this address it does open, in the Browser pane of the app or in any browser of this computer:\n${await addressOf(target)}\nOpen it there for the user if you can, and give it to them. It works while this session is open; after that, the file opens in a browser.`;
}

async function view({ song, versions }, { signal }) {
  const wanted = [...new Set(versions?.length ? versions : [(await fileOf(songName(song))).version])], list = [];
  for (const version of wanted) list.push({ file: (await fileOf(songName(song), version)).path, label: `v${version}` });
  const target = join(await ownFolder("out", "view", song), `${wanted.map((n) => `v${n}`).join("-")}.html`);
  const { bytes } = await runJob("view", { list, target }, { signal });
  return `${target}\n${(bytes / 1e6).toFixed(1)} MB, with ${list.map(({ label }) => label).join(", ")}. ${await listen(target, bytes)}\nIt plays the song, turns each part on and off, and copies the exact moment of what they point at.\nNow ask for their verdict and wait.`;
}

// ---------------------------------------------------------------- the list

const object = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });
export const TOOLS = [
  { name: "guide", title: "How to write a song", reads: true, run: guide, input: object({}),
    description: "Read this before writing or changing a song. How a score is written, the traps, the way of working with the user, and a short example." },
  { name: "sounds", title: "Find sounds", reads: true, run: sounds,
    input: object({ role: text("What it is for", { enum: Object.keys(ROLES) }), words: text('Words that it must have, in English or Spanish, such as "dark short" or "ancho"') }),
    description: `Finds sounds that a score may use, by role or by words: names and measures, ${MOST} at most. All of them have a registered licence.` },
  { name: "save_score", title: "Save a version", run: save, input: object({ song: SONG, score: text("The whole text of the score, a JavaScript file for Walzer") }, ["song", "score"]),
    description: "Compiles a score and saves it as a new version of the song. It never writes over another one. If it does not compile, nothing is saved and the answer says the line. Read guide first." },
  { name: "open_score", title: "Read saved scores", reads: true, run: open, input: object({ song: SONG, version: { ...VERSION, description: "Number of the version to read" } }),
    description: "With a song and a version, the text of that score. With a song, its versions and what the user said of each. With nothing, the list of songs." },
  { name: "render", title: "Make the audio", run: render, input: object({ song: SONG, version: VERSION }, ["song"]),
    description: "Makes the finished folder of a version: WAV, MP3, stems, times and credits. From 10 s to over a minute. Answers paths, length, loudness and peak." },
  { name: "check", title: "Look for faults", reads: true, run: check,
    input: object({ song: SONG, version: VERSION, melody: { type: "array", items: { type: "string" }, description: "Names of the tracks that carry the melody, if their names do not say it" } }, ["song"]),
    description: "Looks for technical faults in a rendered version, gives the level of each part in each section, and says if something covers the melody. Passing does not mean that the song is good. It can take some minutes for a whole song." },
  { name: "view", title: "Make the page to listen", run: view,
    input: object({ song: SONG, versions: { type: "array", items: { type: "integer", minimum: 1 }, maxItems: 6, description: "Numbers of the versions, to change between them at the same moment; the last one if left out" } }, ["song"]),
    description: "Makes a page where the user listens to one or several versions, sees every hit and note, and hears each part alone. Answers its path, and an address if it is too big to open as a file: give it to the user, because you cannot hear." },
  { name: "verdict", title: "Keep what the user said", run: verdict, input: object({ song: SONG, version: VERSION, said: text("What the user said of this version, word for word and in their language", { maxLength: 4000 }) }, ["song", "said"]),
    description: "Keeps what the user said of a version after listening to it. Only their own words: never write one for them." },
];

const KIND = { string: (v) => typeof v === "string", integer: (v) => Number.isInteger(v), array: Array.isArray };
/** The first thing that is wrong in the arguments of a tool, in words for who called it. */
export function wrong({ properties, required }, args) {
  for (const name of required) if (args[name] === undefined) return `"${name}" is missing: ${properties[name].description}.`;
  for (const [name, value] of Object.entries(args)) {
    const rule = Object.hasOwn(properties, name) ? properties[name] : undefined;
    if (!rule) return `There is no "${name}" here. There are: ${Object.keys(properties).join(", ") || "none"}.`;
    if (!KIND[rule.type](value)) return `"${name}" must be of type ${rule.type}.`;
    if (rule.enum && !rule.enum.includes(value)) return `"${name}" must be one of ${rule.enum.join(", ")}.`;
    if (value < rule.minimum) return `"${name}" must be ${rule.minimum} or more.`;
    if (value.length > (rule.maxLength ?? rule.maxItems)) return `"${name}" is too long: ${rule.maxLength ?? rule.maxItems} at most.`;
    if (rule.items && !value.every((one) => KIND[rule.items.type](one) && !(one < rule.items.minimum))) return `"${name}" must be a list of type ${rule.items.type}.`;
  }
}

/** Runs a tool by its name. Gives { text, failed }: a failure is an answer too, so that the session reads why and tries again. */
export async function call(name, args = {}, { signal } = {}) {
  const tool = TOOLS.find((one) => one.name === name);
  if (!tool) return { failed: true, text: `There is no tool "${name}".` };
  try {
    const problem = wrong(tool.input, args);
    if (problem) throw new Error(problem);
    return { failed: false, text: await tool.run(args, { signal }) };
  } catch (error) {
    if (signal?.aborted) throw error;
    return { failed: true, text: error.message };
  }
}
