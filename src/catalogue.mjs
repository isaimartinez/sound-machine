// The catalogue of every sound that a score may use: library/catalogue.json, for a session to read, and one page to
// listen to them, out/library/index.html, for the owner. `sm library` makes both again. See docs/library.md.
import { spawn } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { format, readPcm } from "./audio.mjs";
import { declaration } from "./beats.mjs";
import { open } from "./engines/index.mjs";
import { compile, compileSource, recordings, renderApart, renderPart, soundList } from "./engines/walzer.mjs";
import { ROOT } from "./export.mjs";
import { build, library } from "./library.mjs";
import { loadAssets } from "./licenses.mjs";
import { envelope, lowTone, measure, noteName, sounding } from "./measure.mjs";
import { stemGroups } from "./stems.mjs";
import { RATE } from "./synth.mjs";

export const DATA = join(ROOT, "library/catalogue.json");
export const PAGE = join(ROOT, "out/library/index.html");
/** The groups of the page, in order. */
export const GROUPS = { kick: "Bombos", snare: "Cajas y rims", clap: "Palmas", hat: "Hi-hats", cymbal: "Platillos", perc: "Percusión", bass: "Bajos", lead: "Melodías", chord: "Acordes y pads", acoustic: "Instrumentos acústicos", fx: "Efectos" };
const OURS = "our library"; // on the page its sounds go first in their group
const PHRASE = { bpm: 100, bars: 1.5 }; // three notes, one after another, for what has a pitch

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

async function hits(entry, assets) {
  const list = [];
  for (let i = 0; i < (entry.count ?? 1); i++) {
    const { sources } = await compileSource(`import { song, sound } from "walzerjs";\nexport default song({ bpm: 120, bars: 1, loop: false }, { a: sound("${entry.name}:${i}") });`);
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
async function ours(assets) {
  const list = [];
  for (const [name, { group, note, takes }] of Object.entries(await library())) for (let i = 1; i <= takes.length; i++) {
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

/** Three notes of something that has a pitch, played by the engine as a score would hear it. */
async function phrase(entry, assets) {
  const { bpm, bars } = PHRASE, notes = entry.notes ?? [48, 55, 60];
  const compiled = await compileSource(`import { note, song } from "walzerjs";\nexport default song({ bpm: ${bpm}, bars: ${bars}, loop: false, tail: 1.2 }, { a: note("[${notes.join(" ")}]").sound("${entry.name}").gate(0.95).slow(${bars}) });`);
  const files = await recordings(compiled.sources), audio = await renderApart(compiled).catch((error) => {
    if (!/Walzer engine/.test(error.message)) throw error;
    return { problem: error.message.split("\n")[0] };
  });
  if (audio.problem) return { ...entry, call: entry.name, ids: Object.keys(compiled.sources), audio: null, problem: audio.problem, ...paper(files, assets) };
  const one = Math.round(((240 / bpm) * bars / 3) * RATE);
  return { ...entry, call: entry.name, ids: entry.ids ?? Object.keys(compiled.sources), audio, heard: slice(audio, one, 2 * one), range: `${noteName(440 * 2 ** ((notes[0] - 69) / 12))} ${noteName(440 * 2 ** ((notes.at(-1) - 69) / 12))}`, ...paper(files, assets) };
}

/** The synths of the approved scores: four seconds of each track that has no recordings, where it is loudest. */
async function synths(names) {
  const kinds = { bass: "bass", melody: "lead" }, list = [];
  for (const name of names) {
    const compiled = await compile(resolve(ROOT, "scores", name)), { score, program } = compiled;
    const groups = stemGroups(program.source, score.tracks.map((track) => track.name));
    for (const [stem, tracks] of Object.entries(groups)) for (const track of tracks) {
      const index = score.tracks.findIndex((t) => t.name === track), events = score.events.filter((e) => e.track === index && e.p?.gain !== 0);
      if (!kinds[stem] || !events.length || events.some((e) => e.src.sample)) continue;
      const together = Math.max(...events.map((e) => new Set(events.filter((o) => Math.abs(o.t - e.t) < 0.001).map((o) => Math.round(o.note))).size));
      const audio = await renderPart(compiled, [track]), level = envelope(audio, RATE / 10), four = 40;
      const starts = [...new Set(events.map((e) => Math.floor(e.t * 10)))].map((at) => [at, level.subarray(at, at + four).reduce((a, b) => a + b, 0)]);
      const [at] = starts.reduce((best, now) => (now[1] > best[1] * 1.02 ? now : best));
      const cut = slice(audio, at * (RATE / 10), (at + four) * (RATE / 10));
      list.push({ name: `${basename(name, ".js")} · ${track}`, call: `${basename(name, ".js")} · ${track}`, group: stem === "bass" ? "bass" : together >= 3 ? "chord" : "lead", from: "synth of an approved score", takes: null, ids: [], audio: cut, uses: 1, licence: "made by code", author: null, registered: true, part: { score: `scores/${name}`, track } });
    }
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
  const used = new Map(), names = (await readdir(join(ROOT, "scores"), { recursive: true })).filter((name) => name.endsWith(".js")).sort();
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
  const wanted = (await soundList()).filter(({ group }) => only.includes(group));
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
  if (["bass", "lead", "chord"].some((group) => only.includes(group))) sounds.push(...(await synths(JSON.parse(await readFile(join(ROOT, "library/approved.json"), "utf8")).scores)).filter(({ group }) => only.includes(group)));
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
  return { scores, sounds: sounds.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || (b.from === OURS) - (a.from === OURS)) };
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
