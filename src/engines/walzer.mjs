// The only module that knows about Walzer (npm `walzerjs`, pinned to 0.2.0).
//
// The npm package compiles a song to a score and ships the WASM engine, but it does not
// export an offline renderer, so this module drives the engine's WASM exports directly.
// Everything here depends on 0.2.0 internals: recheck it before changing the version.
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { AUDIO_URL, compileProgram, compileWithPacks, evaluate } from "walzerjs";

const run = promisify(execFile);
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const CACHE = join(ROOT, ".cache", "samples");
const PACKAGE = join(ROOT, "node_modules", "walzerjs");
export const SAMPLE_RATE = 48000;

// Sample sources cleared for commercial use. Anything else stops the render.
const CLEARED = [/^CC0/i, /^MIT/i, /^Unlicense/i];

/** Compiles a score file. Scores are code, so only files inside this repo are accepted. */
export async function compile(file) {
  if (!file.startsWith(ROOT)) throw new Error(`Refusing to run a score outside this repo: ${file}`);
  const program = evaluate(await readFile(file, "utf8"));
  const compiled = await compileWithPacks(() => compileProgram(program));
  const warnings = [...program.warnings, ...compiled.warnings];
  if (warnings.length) throw new Error(`Score has warnings:\n${warnings.join("\n")}`);
  if (compiled.deferred.length) throw new Error("Length-dependent sample controls are not supported.");
  return { program, ...compiled };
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

async function download(source) {
  if (!source.url || !["wav", "flac"].includes(source.format))
    throw new Error(`Unsupported sample source: ${JSON.stringify(source)}`);
  // Bundled files are named relative to the package's public folder ("audio/x.flac?v=…").
  const url = /^https?:/.test(source.url)
    ? source.url
    : new URL(source.url.replace(/^\/?audio\//, "").replace(/\?.*$/, ""), AUDIO_URL).href;
  const path = join(CACHE, `${createHash("sha256").update(url).digest("hex")}.${source.format}`);
  let bytes = await readFile(path).catch(() => undefined);
  if (!bytes) {
    bytes = await fetchBytes(url);
    await mkdir(CACHE, { recursive: true });
    await writeFile(`${path}.${process.pid}.part`, bytes);
    await rename(`${path}.${process.pid}.part`, path);
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (source.hash && !sha256.startsWith(source.hash)) throw new Error(`Hash mismatch: ${url}`);
  return { url, path, sha256 };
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
  const pick = (c) => Float32Array.from({ length: frames }, (_, i) => pcm[i * channels + c]);
  return { sampleRate, frames, data: pick(0), right: channels === 2 ? pick(1) : undefined };
}

export async function loadSamples(sources) {
  const queue = Object.entries(sources);
  const loaded = {};
  const load = async ([id, source]) => {
    if (!CLEARED.some((ok) => ok.test(source.license ?? "")))
      throw new Error(`No commercial licence on record for ${id}: "${source.license}"`);
    const file = await download(source);
    loaded[id] = { ...(await decode(file.path)), url: file.url, sha256: file.sha256, license: source.license };
  };
  // Six at a time: more parallel connections make GitHub's file host time out.
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (queue.length) await load(queue.shift());
  }));
  return loaded;
}

/** Renders a compiled one-shot score to stereo Float32 at 48 kHz. */
export async function render({ score, sources }, { intensity = 1 } = {}) {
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
  const tail = score.tail ?? 0;
  x.music_finish_after(handle, 1, tail);
  const frames = Math.round(score.seconds * SAMPLE_RATE) + Math.floor(tail * SAMPLE_RATE);
  const left = new Float32Array(frames), right = new Float32Array(frames);
  for (let at = 0; at < frames; at += 512) {
    const count = Math.min(512, frames - at);
    const block = new Float32Array(x.memory.buffer, x.music_render(handle, count), count * 2);
    for (let i = 0; i < count; i++) {
      left[at + i] = block[i * 2];
      right[at + i] = block[i * 2 + 1];
    }
  }
  x.music_destroy(handle);
  return { left, right, sampleRate: SAMPLE_RATE, samples };
}
