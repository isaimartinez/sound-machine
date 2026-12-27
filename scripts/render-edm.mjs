// Renders each EDM score twice, in separate processes, compares the two files and measures
// them, bar by bar too. The numbers catch technical faults; they say nothing about how it sounds.
//   node scripts/render-edm.mjs [name …]
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { compile, render } from "../src/engines/walzer.mjs";
import { wav24 } from "../src/wav.mjs";

const run = promisify(execFile);
const SELF = fileURLToPath(import.meta.url);
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SCORES = join(ROOT, "scores", "edm");
const OUT = join(ROOT, "out", "edm");
const BANDS = { low: "lowpass=f=150:p=2", mid: "highpass=f=150:p=2,lowpass=f=2000:p=2", high: "highpass=f=2000:p=2" };

if (process.argv[2] === "--one") {
  const [file, target] = process.argv.slice(3);
  const compiled = await compile(file);
  const audio = await render(compiled);
  await writeFile(target, wav24(audio));
  const sounds = Object.entries(audio.samples)
    .map(([id, s]) => ({ id, license: s.license, url: s.url, sha256: s.sha256 }));
  process.stdout.write(JSON.stringify({ barSeconds: 1 / compiled.score.cps, sounds }));
} else {
  const wanted = process.argv.slice(2);
  const names = (await readdir(SCORES)).filter((f) => f.endsWith(".js")).map((f) => basename(f, ".js"));
  const unknown = wanted.filter((n) => !names.includes(n));
  if (unknown.length) throw new Error(`No such score in scores/edm: ${unknown.join(", ")}`);
  await mkdir(OUT, { recursive: true });
  // One score at a time, its two renders side by side.
  for (const name of wanted.length ? wanted : names) {
    const files = ["a", "b"].map((take) => join(OUT, `${name}.${take}.wav`));
    const [take] = await Promise.all(files.map((f) => one(join(SCORES, `${name}.js`), f)));
    const hashes = await Promise.all(files.map(async (f) =>
      createHash("sha256").update(await readFile(f)).digest("hex")));
    const identical = hashes[0] === hashes[1];
    if (!identical) process.exitCode = 1;
    const mp3 = join(OUT, `${name}.mp3`);
    await run("ffmpeg", ["-v", "error", "-y", "-i", files[0], "-codec:a", "libmp3lame", "-b:a", "320k", mp3]);
    const [wav, compressed, bars] = await Promise.all([measure(files[0]), measure(mp3), perBar(files[0], take.barSeconds)]);
    const report = { name, identical, sha256: hashes[0], ...wav, mp3TruePeakDb: compressed.truePeakDb,
      bars, sounds: take.sounds };
    await writeFile(join(OUT, `${name}.report.json`), `${JSON.stringify(report, null, 2)}\n`);
    console.log(JSON.stringify({ ...report, bars: undefined, sounds: take.sounds.length }));
  }
}

function one(score, target) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SELF, "--one", score, target], { stdio: ["ignore", "pipe", "inherit"] });
    let text = "";
    child.stdout.on("data", (d) => (text += d));
    child.on("error", reject);
    child.on("close", (code) => code === 0 ? resolve(JSON.parse(text)) : reject(new Error(`${score}: exit ${code}`)));
  });
}

async function measure(file) {
  const { stderr } = await run("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af",
    "ebur128=peak=true,silencedetect=noise=-60dB:d=0.3", "-f", "null", "-"], { maxBuffer: 1 << 26 });
  const summary = stderr.slice(stderr.lastIndexOf("Summary:"));
  const value = (pattern) => Number(summary.match(pattern)?.[1]);
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]);
  return {
    duration: Number(stdout), lufs: value(/I:\s+(-?[\d.]+) LUFS/), truePeakDb: value(/Peak:\s+(-?[\d.]+) dBFS/),
    silences: [...stderr.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Number(m[1])),
  };
}

/** RMS level in dB of every bar, in three bands (split at 150 Hz and 2 kHz). */
async function perBar(file, barSeconds) {
  const bands = await Promise.all(Object.entries(BANDS).map(async ([band, filter]) => {
    const { stdout } = await run("ffmpeg", ["-v", "error", "-i", file, "-af", filter, "-f", "f32le", "-"],
      { encoding: "buffer", maxBuffer: 1 << 28 });
    const pcm = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length));
    const size = barSeconds * 48000 * 2;
    return [band, Array.from({ length: Math.ceil(pcm.length / size) }, (_, bar) => {
      const part = pcm.subarray(Math.round(bar * size), Math.round((bar + 1) * size));
      const power = part.reduce((sum, v) => sum + v * v, 0) / part.length;
      return +(10 * Math.log10(power + 1e-12)).toFixed(1);
    })];
  }));
  return Object.fromEntries(bands);
}
