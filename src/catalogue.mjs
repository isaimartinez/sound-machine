// The catalogue of every sound that a score may use: library/catalogue.json, for a session to read, and one page to
// listen to them, out/library/index.html, for the owner. `sm library` makes both again. See docs/library.md.
import { spawn } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { format, readPcm } from "./audio.mjs";
import { declaration } from "./beats.mjs";
import { open } from "./engines/index.mjs";
import { compile, compileSource, recordings, renderApart, soundList } from "./engines/walzer.mjs";
import { ROOT } from "./export.mjs";
import { instruments } from "./instruments.mjs";
import { build, library } from "./library.mjs";
import { loadAssets } from "./licenses.mjs";
import { lowTone, measure, noteName, sounding } from "./measure.mjs";
import { RATE } from "./synth.mjs";
import { sing, voices } from "./voices.mjs";

export const DATA = join(ROOT, "library/catalogue.json");
export const PAGE = join(ROOT, "out/library/index.html");
/** The groups of the page, in order. */
export const GROUPS = { kick: "Bombos", snare: "Cajas y rims", clap: "Palmas", hat: "Hi-hats", cymbal: "Platillos", perc: "Percusión", bass: "Bajos", lead: "Melodías", chord: "Acordes y pads", acoustic: "Instrumentos acústicos", fx: "Efectos" };
export const OURS = "our library", INSTRUMENT = "our instruments"; // on the page they go first in their group
const PHRASE = { bpm: 100, bars: 1.5 }; // three notes, one after another, for what has a pitch

const mine = ({ from }) => Number(from === OURS || from === INSTRUMENT);

/** Plain facts about what a sound lacks, never a verdict. */
export function lacks(m, { group, takes, rate }) {
  if (!m) return ["silent"];
  const list = [];
  if (rate < 44100) list.push(`file at ${rate / 1000} kHz: nothing over ${rate / 2000}`);
  else if (group !== "bass" && group !== "kick" && m.top < 12000) list.push("nothing over 12 kHz");
  if (m.width === null && ["clap", "hat", "cymbal", "chord", "lead"].includes(group)) list.push("mono");
  if (m.cut) list.push("the file ends while it sounds");
  if (m.peak < -18) list.push(`quiet file: peak ${m.peak} dB`);
  if (takes === 1 && ["kick", "snare", "clap", "hat"].includes(group)) list.push("one recording");
  return list;
}

const slice = ({ left, right }, from, to) => ({ left: left.slice(from, to), right: right.slice(from, to), sampleRate: RATE });

/** What a score writes to get a sound of a list: `sound("cp:1")`. */
const single = (name, count, i) => (count > 1 ? `${name}:${i}` : name);

export async function hits(entry, assets) {
  const list = [];
  for (let i = 0; i < (entry.count ?? 1); i++) {
    const { sources } = await compileSource(`import { song, sound } from "walzerjs";\nexport default song({ bpm: 120, bars: 1, loop: false }, { a: sound("${entry.name}:${i}") });`, { own: true });
    const files = await recordings(sources);
    if (!files.length) throw new Error(`${entry.name}:${i} has no recording`);
    const audio = await readPcm(files[0].path);
    const { files: names, count, ...rest } = entry, said = names?.[i].replace(/^.*\//, "").replace(/\.\w+$/, "");
    const same = names?.filter((name) => alike(name) === alike(names[i])) ?? [];
    list.push({ ...rest, call: single(entry.name, count ?? 1, i), ids: Object.keys(sources), takes: Math.max(1, same.length), audio, rate: await rateOf(files[0].path), ...(said && { note: said }), repeat: same.length > 1 && same[0] !== names[i], ...paper(files, assets) });
  }
  return list;
}

/** The same hit recorded again differs only in rr1, rr2, … */
const alike = (file) => file.replace(/_?rr\d+/i, "");
const rateOf = async (path) => (await format(path)).sampleRate;

/** Each take of a sound of ours, src/library.mjs. On the page a sound is one row, with its first take. */
export async function ours(assets, only = Object.keys(GROUPS)) {
  const list = [];
  for (const [name, { group, note, takes }] of Object.entries(await library())) if (only.includes(group)) for (let i = 1; i <= takes.length; i++) {
    const source = { url: `library:${name}/${i}`, format: "library" }, files = await recordings({ [name]: source });
    const audio = await build(source, Object.fromEntries(files.map((file) => [file.name, file.path])));
    list.push({ call: `${name}:${i}`, name, group, from: OURS, note, takes: takes.length, ids: [`library/${group}/${name}/${i}`], audio, repeat: i > 1, ...paper(files, assets) });
  }
  return list;
}

/** The licence of what sounds, and if it is in assets.json, which an export asks for. */
function paper(files, assets) {
  const known = files.map(({ sha256 }) => assets.find((asset) => asset.sha256 === sha256 && asset.use === "final"));
  return { licence: [...new Set(files.map(({ licence }) => licence))].join(" + ") || "made by code", author: [...new Set(known.map((asset) => asset?.author).filter(Boolean))].join(", ") || null, registered: known.every(Boolean) };
}

/** A score of one track that plays something with a pitch. `notation` is as in a score: "[c3 e3]", or "[[c3,e3,g3] [d3,f3,a3]]". */
export const player = ({ name, from }, notation, { bars = 1, bpm = 120, tail = 1.2, slow = bars } = {}) => {
  const ours = from === INSTRUMENT, part = `note("${notation}")${ours ? "" : `.sound("${name}").gate(0.95)`}.slow(${slow})`;
  return compileSource(`${ours ? `import { ${name} } from "library/instruments.js"; ` : ""}import { note, song } from "walzerjs";\nexport default song({ bpm: ${bpm}, bars: ${bars}, loop: false, tail: ${tail} }, { a: ${ours ? `${name}(${part})` : part} });`, { own: true });
};

/** Three notes of something that has a pitch, or three chords, played by the engine as a score would hear it. */
async function phrase(entry, assets) {
  const { bpm, bars } = PHRASE, notes = entry.notes ?? [48, 55, 60];
  const compiled = await player(entry, `[${(entry.chords ?? notes).join(" ")}]`, PHRASE);
  const files = await recordings(compiled.sources), audio = await renderApart(compiled).catch((error) => {
    if (!/Walzer engine/.test(error.message)) throw error;
    return { problem: error.message.split("\n")[0] };
  });
  if (audio.problem) return { ...entry, call: entry.name, ids: Object.keys(compiled.sources), audio: null, problem: audio.problem, ...paper(files, assets) };
  const one = Math.round(((240 / bpm) * bars / 3) * RATE), said = (midi) => noteName(440 * 2 ** ((midi - 69) / 12));
  return { ...entry, call: entry.name, ids: entry.ids ?? Object.keys(compiled.sources), audio, heard: slice(audio, one, 2 * one), ...(!entry.chords && { range: `${said(notes[0])} ${said(notes.at(-1))}` }), ...paper(files, assets) };
}

const TRY = { bass: { notes: [28, 33, 31] }, lead: { notes: [60, 67, 64] }, chord: { chords: ["[c3,g3,c4,d#4]", "[g#2,d#3,c4,g4]", "[a#2,f3,d4,f4]"] } };
/** Our instruments, library/instruments.js, as entries like those of soundList(). `uses`: the scores that import it and the one it came from. */
export async function instrumentList() {
  const texts = await Promise.all((await scoreNames()).map((name) => readFile(join(ROOT, "scores", name), "utf8")));
  return Object.entries(instruments()).map(([name, { group, note, from: score, track }]) => ({
    name, group, note, from: INSTRUMENT, takes: null, ids: [], ...TRY[group], ...(score && { part: { score: `scores/${score}`, track } }),
    uses: texts.filter((text) => new RegExp(`\\b${name}\\(`).test(text)).length + (score ? 1 : 0),
  }));
}
const scoreNames = async () => (await readdir(join(ROOT, "scores"), { recursive: true })).filter((name) => name.endsWith(".js")).sort();

/** The sung vowels, on the same three notes as the leads. They are not in assets.json, because no score can call them. */
async function vowels() {
  const third = ((240 / PHRASE.bpm) * PHRASE.bars) / 3, list = [];
  for (const { name, group, note } of await voices()) {
    const audio = await sing(name, TRY.lead.notes.map((midi) => [midi, third])), one = Math.round(third * RATE);
    list.push({ name, call: name, group, note, from: INSTRUMENT, takes: null, ids: [], audio, heard: slice(audio, one, 2 * one), range: "C4 E4", uses: null, licence: "sung by ACE Music v1 Flash, only with scripts/vowel.py", author: null, registered: false });
  }
  return list;
}

async function effects() {
  const list = [], root = join(ROOT, "scores/sfx");
  for (const file of (await readdir(root, { recursive: true })).filter((name) => name.endsWith(".js")).sort()) {
    const job = await open(join(root, file));
    for (const { name, audio } of job.render()) list.push({ name, call: name, group: "fx", from: `our effects, ${dirname(file)}`, takes: 1, ids: [], audio, licence: "made by code", author: null, registered: true, uses: null });
  }
  return list;
}

/** How many scores play each recording, and which: id to a set of scores. */
async function usage() {
  const used = new Map(), names = await scoreNames();
  let scores = 0;
  for (const name of names) {
    const file = join(ROOT, "scores", name);
    if (declaration(await readFile(file, "utf8"), "type") === "sfx") continue;
    scores++;
    const { score } = await compile(file);
    for (const id of new Set(score.events.filter((e) => e.p?.gain !== 0).map((e) => e.src.sample).filter(Boolean))) used.set(id, (used.get(id) ?? new Set()).add(name));
  }
  return { used, scores };
}

/** Every sound with its audio and its measures. `only` keeps some groups, for the tests. */
export async function readSounds({ only = Object.keys(GROUPS), say = () => {} } = {}) {
  const assets = await loadAssets(), { used, scores } = await usage(), sounds = [];
  const wanted = [...await instrumentList(), ...await soundList()].filter(({ group }) => only.includes(group));
  const queue = wanted.map((entry, i) => [entry, i]), found = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const [entry, i] = queue.shift();
      found[i] = entry.count ? await hits(entry, assets) : [await phrase(entry, assets)];
      if (i % 40 === 0) say(`${entry.name}, ${i + 1} of ${wanted.length}`);
    }
  }));
  sounds.push(...found.flat());
  sounds.push(...(await ours(assets)).filter(({ group }) => only.includes(group)));
  if (only.includes("lead")) sounds.push(...await vowels());
  if (only.includes("fx")) sounds.push(...await effects());
  for (const sound of sounds) {
    sound.uses ??= sound.ids.length ? new Set(sound.ids.flatMap((id) => [...used.get(id) ?? []])).size : null;
    sound.measures = sound.audio && measure(sound.heard ?? sound.audio);
    if (sound.problem) { sound.lacks = [`the engine cannot play it: ${sound.problem}`]; continue; }
    if (sound.group === "kick" && sound.measures) { const hz = lowTone(sound.audio, sounding(sound.audio).from); sound.measures.pitch = hz && Number(hz.toFixed(1)); }
    if (sound.heard) sound.measures = { ...sound.measures, length: null, pitch: null, cut: false };
    sound.lacks = lacks(sound.measures, sound);
  }
  const order = Object.keys(GROUPS);
  return { scores, sounds: sounds.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || mine(b) - mine(a)) };
}

/** The line of a sound in library/catalogue.json. */
export const lineOf = ({ call, group, from, licence, author, registered, uses, takes, range, part, measures, lacks: missing, note }) =>
  ({ call, group, from, ...(note && { note }), ...(part ?? {}), ...(range && { range }), takes, uses, licence, author, registered, ...measures, lacks: missing });

export async function writeCatalogue({ sounds, scores }, target = DATA) {
  const lines = sounds.map((sound) => `    ${JSON.stringify(lineOf(sound))}`);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, `{\n  "version": 1,\n  "about": "Every sound that a score may use. Made by sm library: do not edit. The fields are explained in docs/library.md.",\n  "scores": ${scores},\n  "sounds": [\n${lines.join(",\n")}\n  ]\n}\n`);
}

/** A sound as Opus, cut where it has died away. `kbps` is for stereo; one channel takes 0.6 of it. */
async function clip({ audio, measures }, seconds, kbps) {
  if (!measures) return null;
  const { from, to } = sounding(audio, 60), start = Math.max(0, from - 240), end = Math.min(audio.left.length, to + 480, start + Math.round(seconds * RATE)), n = end - start, fade = Math.min(1440, n >> 2);
  const mono = measures.width === null, channels = mono ? 1 : 2, pcm = new Float32Array(n * channels), top = 0.89 / 10 ** (measures.peak / 20);
  for (let i = 0; i < n; i++) {
    const g = end < to ? Math.min(1, (n - i) / fade) : 1; // cut short: it fades out
    pcm[i * channels] = audio.left[start + i] * g * Math.min(top, 8);
    if (!mono) pcm[i * 2 + 1] = audio.right[start + i] * g * Math.min(top, 8);
  }
  return (await opus(pcm, channels, Math.round(kbps * (mono ? 0.6 : 1)))).toString("base64");
}
const opus = (pcm, channels, kbps) => new Promise((done, failed) => {
  const ffmpeg = spawn("ffmpeg", ["-v", "error", "-f", "f32le", "-ar", `${RATE}`, "-ac", `${channels}`, "-i", "pipe:0", "-map_metadata", "-1", "-c:a", "libopus", "-b:a", `${kbps}k`, "-f", "ogg", "pipe:1"]);
  const out = [], said = [];
  ffmpeg.stdout.on("data", (bytes) => out.push(bytes));
  ffmpeg.stderr.on("data", (bytes) => said.push(bytes));
  ffmpeg.stdin.on("error", () => {}); // ffmpeg says why when it closes
  ffmpeg.on("error", failed);
  ffmpeg.on("close", (code) => (code ? failed(new Error(`ffmpeg: ${Buffer.concat(said)}`)) : done(Buffer.concat(out))));
  ffmpeg.stdin.end(Buffer.from(pcm.buffer));
});

/** On the page, one of each group of recordings that only repeat a hit: their files end in rr1, rr2, … */
export const shown = (sounds) => sounds.filter(({ repeat, audio }) => audio && !repeat);

export async function writeLibraryPage({ sounds }, target = PAGE, { limit = 19.5e6 } = {}) {
  const list = shown(sounds), template = await readFile(new URL("library/page.html", import.meta.url), "utf8");
  for (const [seconds, kbps] of [[4.2, 112], [4, 96], [3.6, 80], [3.2, 64], [2.6, 56]]) {
    const queue = [...list.entries()], clips = [];
    await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) { const [i, sound] = queue.shift(); clips[i] = await clip(sound, sound.group === "perc" || sound.group === "fx" ? Math.min(seconds, 3) : seconds, kbps); } }));
    const data = { groups: GROUPS, sounds: list.map((sound, i) => ({ ...lineOf(sound), audio: clips[i] })) };
    const html = template.replace("{{data}}", () => JSON.stringify(data).replaceAll("<", "\\u003c"));
    if (Buffer.byteLength(html) > limit && kbps > 56) continue;
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, html);
    return { target, bytes: Buffer.byteLength(html), sounds: list.length, kbps };
  }
}
