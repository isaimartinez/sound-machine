// The only module that knows about Walzer (npm `walzerjs`, pinned to 0.2.0).
//
// The npm package compiles a song to a score and ships the WASM engine, but it does not
// export an offline renderer, so this module drives the engine's WASM exports directly.
// Everything here depends on 0.2.0 internals: recheck it before changing the version.
import { createHash, randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, realpath, rename, writeFile } from "node:fs/promises";
import { join, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { Worker } from "node:worker_threads";
import { withInstruments } from "../instruments.mjs";
import { build, inside, isOurs, sampleMap, settle } from "../library.mjs";
import { AUDIO_URL, compileProgram, compileWithPacks, evaluate } from "walzerjs";

const run = promisify(execFile);
const ROOT = fileURLToPath(new URL("../..", import.meta.url)); // ends in a slash
const CACHE = join(ROOT, ".cache", "samples");
const PACKAGE = join(ROOT, "node_modules", "walzerjs");
export const SAMPLE_RATE = 48000;
/** The synthesized sounds come from the engine itself, so it is credited like a recording. */
export const CREDIT = { name: "Walzer 0.2.0", author: "Dominik Scholz", licence: "MIT", link: "https://github.com/DominikScholz/walzer" };

const WARM_UP = 8; // seconds of a looping score played before the pass that is kept

// Sample sources cleared for commercial use. Anything else stops the render.
const OURS = /[a-z0-9]_[a-z0-9]/; // the names of src/library.mjs have a low line: a score without one is compiled as ever
const CLEARED = [/^CC0/i, /^MIT/i, /^Unlicense/i];

// Recordings that are not what the name of the sound says. The zither has no plucked note 59 in Walzer's map: a tremolo fills the gap, which
// swells for two seconds and covers a mix. Its neighbour, the plucked 61, plays those notes instead, two semitones down.
const REPLACED = { "vcsl/dantranh/5": { sample: "vcsl/dantranh/6", root: 61, file: ["Tremolo/B2_Trem_1.wav", "Normal/C%233_mf_1.wav"] } };

function replaceRecordings({ score, sources, ...rest }) {
  sources = { ...sources };
  const assets = { ...score.assets };
  for (const [old, { sample, root, file }] of Object.entries(REPLACED)) {
    if (!sources[old]) continue;
    if (!sources[old].url.endsWith(file[0])) throw new Error(`${old} is another recording now: review REPLACED.`);
    sources[sample] ??= { ...sources[old], url: sources[old].url.replace(...file), root };
    assets[sample] ??= assets[old];
    delete sources[old];
    delete assets[old];
  }
  const events = score.events.map((event) => {
    const other = REPLACED[event.src.sample];
    return other ? { ...event, src: { ...event.src, sample: other.sample, root: other.root } } : event;
  });
  return { ...rest, sources, score: { ...score, assets, events } };
}

/** Compiles a score file. Scores are code, so only files inside this repo are accepted. */
export async function compile(file) {
  file = await realpath(file); // a link inside the repo may point outside
  if (!file.startsWith(await realpath(ROOT) + sep)) throw new Error(`Refusing to run a score outside this repo: ${file}`);
  return compileSource(await readFile(file, "utf8"));
}

/** Compiles the text of a score written by this repo. */
export async function compileSource(text) {
  const whole = withInstruments(text), program = evaluate(whole, { maxLength: 1e5 + whole.length - text.length });
  program.source = text;
  // Our own sounds only add names that Walzer does not have, so no score changes by their being there.
  if (OURS.test(text)) program.samples.push({ kind: "map", base: "", sounds: await sampleMap(), overwrite: false });
  const compiled = await settle(replaceRecordings(await compileWithPacks(() => compileProgram(program))));
  const warnings = [...program.warnings, ...compiled.warnings];
  if (warnings.length) throw new Error(`Score has warnings:\n${warnings.join("\n")}`);
  if (compiled.deferred.length) throw new Error("Length-dependent sample controls are not supported.");
  // A score that loops says so by leaving "loop" out; here it is always true or false.
  return { program, ...compiled, score: { ...compiled.score, loop: compiled.score.loop !== false } };
}

async function fetchBytes(url, attempts = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url);
      if (response.ok) return Buffer.from(await response.arrayBuffer());
      throw new Error(`${url} answered ${response.status}`);
    } catch (error) {
      if (attempt === attempts) throw error;
    }
  }
}

/** Whole or not at all, also when two notes of one file arrive together. */
async function store(path, bytes) {
  const part = `${path}.${randomUUID()}.part`;
  await writeFile(part, bytes);
  await rename(part, path);
}

// Two scores rendered at once may need the same recording: the second waits for the first.
const downloads = new Map();

async function download(source) {
  if (!source.url || !["wav", "flac", "webaudiofont"].includes(source.format))
    throw new Error(`Unsupported sample source: ${JSON.stringify(source)}`);
  // Bundled files are named relative to the package's public folder ("audio/x.flac?v=…").
  const url = /^https?:/.test(source.url)
    ? source.url
    : new URL(source.url.replace(/^\/?audio\//, "").replace(/\?.*$/, ""), AUDIO_URL).href;
  const path = join(CACHE, `${createHash("sha256").update(url).digest("hex")}.${source.format}`);
  if (!downloads.has(path)) downloads.set(path, stored(url, path).finally(() => downloads.delete(path)));
  const bytes = await downloads.get(path);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (source.hash && !sha256.startsWith(source.hash)) throw new Error(`Hash mismatch: ${url}`);
  return source.format === "webaudiofont" ? zoneOf(path, bytes, url, source.zone) : { url, path, sha256 };
}

/** A soundfont of FluidR3 is a JavaScript file with one MP3 for each range of notes, as text. It is read and never run. */
async function zoneOf(path, bytes, url, zone) {
  const found = [...bytes.toString("latin1").matchAll(/\bfile\s*:\s*'([A-Za-z0-9+/=]+)'/g)][zone];
  if (!found) throw new Error(`${url} has no audio for zone ${zone}`);
  const audio = Buffer.from(found[1], "base64"), file = path.replace(/\.webaudiofont$/, `-${zone}.mp3`);
  if (!(await readFile(file).catch(() => undefined))?.equals(audio)) {
    await store(file, audio);
  }
  return { url: `${url}#zone-${zone}`, path: file, sha256: createHash("sha256").update(audio).digest("hex") };
}

async function stored(url, path) {
  const kept = await readFile(path).catch(() => undefined);
  if (kept) return kept;
  const bytes = await fetchBytes(url);
  await mkdir(CACHE, { recursive: true });
  await store(path, bytes);
  return bytes;
}

/** Decodes at the file's own rate, so no resampler is involved. */
async function decode(path) {
  const { stdout: info } = await run("ffprobe", ["-v", "error", "-select_streams", "a:0",
    "-show_entries", "stream=sample_rate,channels", "-of", "csv=p=0", path]);
  const [sampleRate, channels] = info.trim().split(",").map(Number);
  if (channels > 2) throw new Error(`${path}: ${channels} channels`);
  const { stdout } = await run("ffmpeg", ["-v", "error", "-i", path, "-f", "f32le", "-"],
    { encoding: "buffer", maxBuffer: 1 << 29 });
  const pcm = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length));
  const frames = pcm.length / channels;
  // An MP3 can come out a hair over full scale, and the engine refuses that.
  let peak = 1;
  for (const v of pcm) if (Math.abs(v) > peak) peak = Math.abs(v);
  const pick = (c) => Float32Array.from({ length: frames }, (_, i) => pcm[i * channels + c] / peak);
  return { sampleRate, frames, data: pick(0), right: channels === 2 ? pick(1) : undefined };
}

export async function loadSamples(sources) {
  const loaded = {};
  await eachSource(sources, async (id, file, license) => {
    loaded[id] = { ...(await decode(file.path)), url: file.url, sha256: file.sha256, license };
  }, async (id, source, parts) => {
    const { left, right, sampleRate } = await build(source, Object.fromEntries(parts.map(({ name, path }) => [name, path])));
    loaded[id] = { sampleRate, frames: left.length, data: left, right, url: source.url, parts };
  });
  return loaded;
}

/** Downloads every recording and says what it is, without decoding or rendering anything. */
export async function recordings(sources) {
  const list = [];
  await eachSource(sources, async (id, { url, sha256, path }, licence) => list.push({ name: id, sha256, licence, link: url, path }), (id, source, parts) => { for (const part of parts) if (!list.some(({ sha256 }) => sha256 === part.sha256)) list.push(part); });
  return list.sort((a, b) => (a.name < b.name ? -1 : 1));
}

/** `made` is for a sound of our library, which holds several recordings or none: each one passes the same gate. */
async function eachSource(sources, use, made) {
  const queue = Object.entries(sources);
  const next = async ([id, source]) => {
    if (isOurs(source)) return made(id, source, await recordings(await inside(source)));
    if (!CLEARED.some((ok) => ok.test(source.license ?? "")))
      throw Object.assign(new Error(`No commercial licence on record for ${id}: "${source.license}"`), { check: "licences" });
    await use(id, await download(source), source.license);
  };
  // Six at a time: more parallel connections make GitHub's file host time out.
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (queue.length) await next(queue.shift());
  }));
}

/**
 * Where a recording comes from, read from Walzer's THIRD_PARTY_NOTICES.txt and, for VCSL, from the
 * README of the library. Throws when neither says it: an author is never guessed.
 */
export async function provenance({ name, link }) {
  if (link.startsWith("https://raw.githubusercontent.com/sgossner/VCSL/"))
    return { source: "Versilian Community Sample Library (VCSL)", author: "Versilian Studios LLC", link };
  // The notices: "a conversion of the FluidR3 GM SoundFont by Frank Wen (MIT)", for every file with this name.
  if (/\/felixroos\/webaudiofontdata\/.*_FluidR3_GM_sf2_file\.js(#zone-\d+)?$/.test(link))
    return { source: "FluidR3 GM SoundFont, from github.com/felixroos/webaudiofontdata", author: "Frank Wen", link };
  const notices = await readFile(join(PACKAGE, "THIRD_PARTY_NOTICES.txt"), "utf8");
  const file = link.split("/").at(-1);
  const at = notices.search(new RegExp(`^(.*: )?${file.replaceAll(".", "\\.")}( — .*)?$`, "m"));
  if (at < 0) {
    // The notices: "Walzer's own code, original compositions and generated sample assets are MIT licensed."
    if (["rim", "shaker"].includes(name)) return { source: "Generated by Walzer 0.2.0", author: CREDIT.author, link: CREDIT.link };
    throw new Error(`${name}: ${file} is not in Walzer's notices; find its author by hand`);
  }
  const [title, ...lines] = notices.slice(at).split("\n\n")[0].split("\n");
  const from = lines.find((line) => line.startsWith("Original: ")) ?? lines.find((line) => line.startsWith("Source: "));
  const original = from?.replace(/^\w+: /, "");
  const collection = original?.includes("sgossner/VCSL") ? await provenance({ name, link: original }) : undefined;
  const author = title.split(" — ")[1] ?? collection?.author;
  if (!author || !original) throw new Error(`${name}: Walzer's notices do not name its author; find it by hand`);
  const place = original.replace(/^https:\/\/(www\.)?/, "").replace(/^raw\.githubusercontent\.com\/([^/]+\/[^/]+).*/, "github.com/$1").replace(/^(freesound\.org)\/.*/, "$1");
  return { source: `${collection?.source ?? place}, bundled with Walzer 0.2.0`, author, link: original };
}

/**
 * Renders a compiled score to stereo Float32 at 48 kHz. A score that loops gives one pass, taken once
 * the sounds that ring over the end of the pass before are already there, so it repeats without a gap.
 * `frames` asks for that many samples.
 *
 * `intensity` is the engine's own: it turns each layer of the score up or down, halfway at its number and full
 * 0.1 later. The notes stay the same, and kicks nobody hears still duck. Beds do not use it: see src/bed.mjs.
 */
export async function render({ score, sources, frames: length }, { intensity = 1 } = {}) {
  const samples = await loadSamples(sources);
  const assets = Object.fromEntries(Object.entries(score.assets ?? {}).map(([id, asset]) => {
    const s = samples[id];
    if (!s) throw new Error(`Sample not loaded: ${id}`);
    return [id, { ...asset, sampleRate: s.sampleRate, frames: s.frames, channels: s.right ? 2 : 1 }];
  }));
  const json = new TextEncoder().encode(JSON.stringify({ ...score, assets }));
  const wasm = await readFile(join(PACKAGE, "public/engine/music-engine.wasm"));
  const { instance } = await WebAssembly.instantiate(wasm, {});
  const x = instance.exports;
  const handle = x.music_new();

  const put = (bytes) => {
    if (!bytes) return 0;
    const ptr = x.music_alloc(bytes.length);
    new Uint8Array(x.memory.buffer, ptr, bytes.length).set(bytes);
    return ptr;
  };
  const free = (ptr, bytes) => bytes && x.music_free(ptr, bytes.length);
  const raw = (f) => f && new Uint8Array(f.buffer, f.byteOffset, f.byteLength);
  const check = (code) => {
    if (code === 0) return;
    const message = new TextDecoder().decode(
      new Uint8Array(x.memory.buffer, x.music_error_ptr(handle), x.music_error_len(handle)));
    throw new Error(`Walzer engine: ${message}`);
  };

  for (const id of Object.keys(assets)) {
    const s = samples[id];
    const parts = [new TextEncoder().encode(id), raw(s.data), raw(s.right)];
    const ptrs = parts.map(put);
    check(x.music_sample(handle, ptrs[0], parts[0].length, s.sampleRate, ptrs[1], ptrs[2], s.frames));
    parts.forEach((bytes, i) => free(ptrs[i], bytes));
  }
  const ptr = put(json);
  check(x.music_load(handle, ptr, json.length, SAMPLE_RATE));
  free(ptr, json);

  x.music_intensity(handle, intensity);
  const tail = score.loop ? 0 : score.tail ?? 0;
  const pass = Math.round(score.seconds * SAMPLE_RATE);
  const frames = length ?? pass + Math.floor(tail * SAMPLE_RATE);
  const skip = score.loop ? Math.round(Math.ceil(WARM_UP / score.seconds) * score.seconds * SAMPLE_RATE) : 0;
  if (!score.loop) x.music_finish_after(handle, 1, tail);
  const left = new Float32Array(frames), right = new Float32Array(frames);
  for (let at = -skip; at < frames; ) {
    const count = Math.min(512, (at < 0 ? 0 : frames) - at);
    const block = new Float32Array(x.memory.buffer, x.music_render(handle, count), count * 2);
    for (let i = 0; at >= 0 && i < count; i++) {
      left[at + i] = block[i * 2];
      right[at + i] = block[i * 2 + 1];
    }
    at += count;
  }
  x.music_destroy(handle);
  return { left, right, sampleRate: SAMPLE_RATE, samples };
}

/** The score with every event outside `keep` silent. Silent kicks still duck what they duck. */
const only = (score, keep) => ({ ...score, events: score.events.map((e, i) => (keep(e, i) ? e : { ...e, p: { ...e.p, gain: 0 } })) });
/** The master's gain without its compressor, limiter and filter, so that parts add up. */
const unmastered = (score) => ({ ...score, master: { gain: score.master?.gain ?? 1, dc: 0, limiter: "none", ceiling: 0 } });

/** Some tracks of a score, by name, before the master chain. */
export const renderPart = ({ score, sources, frames }, names) =>
  renderApart({ sources, frames, score: only(unmastered(score), (e) => names.includes(score.tracks[e.track].name)) });

/** The finished mix and, apart, each group of tracks before the master chain. `groups`: name to track names. */
export async function renderParts(compiled, groups) {
  const { score, sources, frames } = compiled;
  const [mix, ...parts] = await Promise.all([
    renderApart({ score, sources, frames }),
    ...Object.values(groups).map((names) => renderPart(compiled, names)),
  ]);
  return { mix, parts: Object.fromEntries(Object.keys(groups).map((name, i) => [name, parts[i]])) };
}

/**
 * When each hit is heard, in ms: the first sample above 1 % of its own peak. Hits of a render are at
 * least `apart` seconds from each other and have no reverb, so the end of one does not hide the next.
 * `hits` is a list of { t, events }: seconds, and the indexes of its events. A silent hit gives NaN.
 */
export async function hitStarts({ score, sources }, hits, apart = 0.6) {
  const flat = unmastered({ ...score, loop: false });
  const groups = [];
  for (const [i, { t }] of hits.entries()) {
    const free = groups.find((group) => t - hits[group.at(-1)].t >= apart);
    if (free) free.push(i);
    else groups.push([i]);
  }
  const starts = [];
  await Promise.all(groups.map(async (group) => {
    const wanted = new Set(group.flatMap((i) => hits[i].events));
    const { events, ...alone } = only(flat, (_, i) => wanted.has(i));
    const needed = events.filter((e, i) => wanted.has(i) || e.p?.duckorbit !== undefined).map((e) => ({ ...e, p: { ...e.p, room: 0 } }));
    const ids = new Set(needed.map((e) => e.src.sample));
    const pick = (table) => Object.fromEntries(Object.entries(table ?? {}).filter(([id]) => ids.has(id)));
    const { left, right } = await renderApart({ sources: pick(sources), score: { ...alone, events: needed, assets: pick(score.assets) } });
    for (const i of group) {
      const from = Math.max(0, Math.round((hits[i].t - 0.1) * SAMPLE_RATE)), to = Math.round((hits[i].t + 0.08) * SAMPLE_RATE);
      const level = Array.from(left.subarray(from, to), (v, k) => Math.max(Math.abs(v), Math.abs(right[from + k])));
      const peak = level.reduce((a, b) => Math.max(a, b), 0);
      starts[i] = peak > 0.001 ? ((from + level.findIndex((v) => v > peak * 0.01)) / SAMPLE_RATE) * 1000 : NaN;
    }
  }));
  // The tail of the hit before can only make a hit seem early. Those are measured again, each one alone.
  const early = hits.map((_, i) => i).filter((i) => starts[i] < hits[i].t * 1000 - 1);
  if (early.length && apart !== Infinity) {
    const alone = await hitStarts({ score, sources }, early.map((i) => hits[i]), Infinity);
    early.forEach((i, k) => (starts[i] = alone[k]));
  }
  return starts;
}

/**
 * The end of a looping score when nothing starts after it, and the sample where it ends. In the loop
 * itself, the hits that open the next pass can hide a note that was cut dead.
 */
export async function loopEnd({ score, sources }) {
  const audio = await renderApart({ sources, score: { ...unmastered(score), loop: false, tail: 0.1 } });
  return { audio, at: Math.round(score.seconds * SAMPLE_RATE) };
}

/** `render` in another thread, at most six at a time. Every render gets a fresh engine. */
let running = 0;
const waiting = [];
export async function renderApart({ score, sources, frames }) {
  const workerData = { score, sources, frames }; // the program stays here: it may hold functions, which cannot cross
  if (running === 6) await new Promise((resolve) => waiting.push(resolve));
  else running++;
  try {
    return await new Promise((resolve, reject) => {
      const worker = new Worker(new URL("walzer-worker.mjs", import.meta.url), { workerData });
      worker.once("message", resolve).once("error", reject);
    });
  } finally {
    if (waiting.length) waiting.shift()();
    else running--;
  }
}

// The names that Walzer 0.2.0 bundles, by the group of our catalogue. Its registry is not exported, so they are written here.
// Its sung syllables (voxAh and the like) are left out: no real voices. So are drum-machines and dirt-samples: no clear licence.
const BUNDLED = {
  kick: { bd: 8, kick: 1, kick808: 1, kickSoft: 1, pulseKick: 1, bassDrum: 1 }, snare: { sd: 5, snare: 1, snareSoft: 1, snareElectronic: 1, rim: 2, rimclick: 1 },
  clap: { cp: 2, snap: 1 }, hat: { hh: 5, oh: 4, hat: 1, openhat: 1 }, cymbal: { cr: 2, rd: 1, crash: 1, gong: 1, cymbalSwell: 1 },
  perc: { cb: 1, ht: 1, mt: 1, lt: 1, tom: 1, sh: 1, tb: 1, shaker: 1, misc: 5, timpaniRoll: 1 }, fx: { swoosh: 1, glass: 1 },
};
const PITCHED = { grand: [36, 48, 60], tubularBells: [60, 64, 67], timpani: [42, 47, 52], vibraphone: [57, 64, 72], harp: [48, 60, 72], marimba: [48, 60, 72], kalimba_tanzania: [58, 65, 70], kalimba: [60, 64, 67] };
const PRESETS = { bass: ["bass", "sub"], lead: ["lead", "pluck", "keys", "bell"], chord: ["pad"], kick: ["kickSynth"], snare: ["snareSynth"], clap: ["clap"], hat: ["hatSynth"] };
const VCSL_GROUPS = {
  kick: /^bassdrum/, snare: /^snare_/, clap: /^(handclap|slapstick)$/, cymbal: /^(clash|fingercymbal)$/, fx: /^(siren|trainwhistle|ballwhistle|oceandrum|marktrees|belltree|flexatone|didgeridoo)$/,
};
const GM_BASS = 32, GM_LEAD = 80, GM_PAD = 88, GM_FX = 96; // the first program of each family in General MIDI

/** An index of sounds that comes with Walzer as a file of its own. */
async function pack(name) {
  const folder = join(PACKAGE, "dist-lib"), file = (await readdir(folder)).find((entry) => entry.startsWith(`${name}-`) && entry.endsWith(".js"));
  return (await import(pathToFileURL(join(folder, file)))).default;
}

/**
 * Every sound that Walzer gives and that may be sold: { name, group, from, count } for hits, where count is how many the
 * name has, and { name, group, from, notes, takes } for what has a pitch, with three notes to try it.
 */
export async function soundList() {
  const list = [], uzu = /^(bd|sd|cp|hh|oh|cr|rd|cb|ht|mt|lt|sh|tb|misc|rim)$/;
  for (const [group, names] of Object.entries(BUNDLED)) for (const [name, count] of Object.entries(names)) list.push({ name, group, count, from: uzu.test(name) ? "uzu-drumkit" : "Walzer" });
  for (const [name, notes] of Object.entries(PITCHED)) list.push({ name, group: "acoustic", notes, from: "Walzer" });
  for (const [group, names] of Object.entries(PRESETS)) for (const name of names) list.push({ name, group, from: "synth of Walzer", takes: null, notes: ["bass", "kick"].includes(group) ? [28, 33, 36] : [60, 64, 67] });
  for (const [name, { files, notes }] of Object.entries((await pack("vcsl")).sounds)) {
    if (notes && name in PITCHED) continue; // Walzer bundles the same recordings under that name
    const near = (part) => notes[Math.round(part * (notes.length - 1))][0];
    if (notes) list.push({ name, group: "acoustic", from: "VCSL", takes: notes.length, notes: [near(0.3), near(0.5), near(0.7)] });
    else list.push({ name, group: Object.entries(VCSL_GROUPS).find(([, names]) => names.test(name))?.[0] ?? "perc", from: "VCSL", count: files.length, files });
  }
  for (const [name, variants] of Object.entries((await pack("fluidr3")).programs)) {
    const program = Number(variants[0].file.slice(0, 3)), group = program < GM_BASS || (program >= GM_BASS + 8 && program < GM_LEAD) || (program >= 104 && program < 112) ? "acoustic" : program < GM_LEAD ? "bass" : program < GM_PAD ? "lead" : program < GM_FX ? "chord" : program < 104 || program >= 119 ? "fx" : "perc";
    list.push({ name: `gm_${name}`, group, from: "FluidR3", takes: variants[0].zones.length, notes: group === "bass" ? [28, 33, 40] : [48, 55, 60] });
  }
  return list;
}
