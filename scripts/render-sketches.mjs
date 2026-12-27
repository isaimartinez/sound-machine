// Phase 0: renders each sketch twice, in separate processes, compares the two files and
// measures them. The numbers catch technical faults; they say nothing about how it sounds.
//   npm run sketch [-- name …]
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
const SCORES = join(ROOT, "scores", "sketches");
const OUT = join(ROOT, "out", "sketches");

if (process.argv[2] === "--one") {
  const [file, target] = process.argv.slice(3);
  const started = performance.now();
  const compiled = await compile(file);
  const audio = await render(compiled);
  await writeFile(target, wav24(audio));
  const sounds = Object.entries(audio.samples)
    .map(([id, s]) => ({ id, license: s.license, url: s.url, sha256: s.sha256 }));
  process.stdout.write(JSON.stringify({ seconds: (performance.now() - started) / 1000, sounds }));
} else {
  const wanted = process.argv.slice(2);
  const names = (await readdir(SCORES)).filter((f) => f.endsWith(".js")).map((f) => basename(f, ".js"))
    .filter((n) => !wanted.length || wanted.includes(n));
  await mkdir(OUT, { recursive: true });
  let failed = false;
  // One score at a time, its two renders side by side.
  for (const name of names) {
    const files = ["a", "b"].map((take) => join(OUT, `${name}.${take}.wav`));
    const takes = await Promise.all(files.map((f) => one(join(SCORES, `${name}.js`), f)));
    const hashes = await Promise.all(files.map(async (f) =>
      createHash("sha256").update(await readFile(f)).digest("hex")));
    const identical = hashes[0] === hashes[1];
    failed ||= !identical;
    await run("ffmpeg", ["-v", "error", "-y", "-i", files[0], "-codec:a", "libmp3lame", "-b:a", "320k",
      join(OUT, `${name}.mp3`)]);
    const report = { name, identical, sha256: hashes[0], renderSeconds: takes.map((t) => +t.seconds.toFixed(2)),
      ...(await measure(files[0])), sounds: takes[0].sounds };
    await writeFile(join(OUT, `${name}.report.json`), `${JSON.stringify(report, null, 2)}\n`);
    const { sounds, sha256, ...summary } = report;
    console.log(JSON.stringify({ ...summary, sounds: sounds.length }));
  }
  if (failed) process.exitCode = 1;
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
