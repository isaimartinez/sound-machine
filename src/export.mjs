// From a score to its finished folder: audio.wav, audio.mp3, beats.json, stems/, credits.json, report.json.
// A bed also has loop.wav. A sound effect has another folder: see src/sfx.mjs.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loudness, silences, writeMp3 } from "./audio.mjs";
import { open } from "./engines/index.mjs";
import { exportFinal } from "./licenses.mjs";
import { exportSfx } from "./sfx.mjs";
import { fitStems } from "./stems.mjs";
import { wav24 } from "./wav.mjs";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const hashOf = async (file) => createHash("sha256").update(await readFile(file)).digest("hex");
export const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

/** scores/edm/x.js goes to out/edm/x, and any other file of the repo to out/ plus its path. */
export const folderFor = (file) => resolve(ROOT, "out", relative(ROOT, file).replace(/^scores\//, "").replace(/\.\w+$/, ""));

/** Renders a score into `target`. Nothing in the folder depends on the date or the computer's speed. */
export async function exportScore(file, target = folderFor(file), { registry, seconds, intensity } = {}) {
  const score = { file: relative(ROOT, file), sha256: await hashOf(file) };
  const job = await open(file, { seconds, intensity });
  if (job.type === "sfx") return exportSfx(job, score, target, { registry });
  return exportFinal(job.recordings, target, async (folder, cleared) => {
    const { mix, stems, beats, loop } = await job.render();
    const at = (name) => join(folder, name);
    const fit = stems && fitStems(mix, stems);

    await writeFile(at("audio.wav"), wav24(mix));
    if (loop) await writeFile(at("loop.wav"), wav24(loop));
    if (stems) await mkdir(at("stems"));
    for (const [name, stem] of Object.entries(stems ?? {})) await writeFile(at(`stems/${name}.wav`), wav24(stem));
    await writeFile(at("beats.json"), json(beats));
    await writeFile(at("credits.json"), json({
      version: 1, title: job.title, engine: job.engine, tools: job.credits,
      recordings: cleared.map(({ title, source, author, licence, link, sha256 }) => ({ title, source, author, licence, link, sha256 })),
    }));
    await writeMp3(at("audio.wav"), at("audio.mp3"));

    const [wav, mp3] = await Promise.all([loudness(at("audio.wav")), loudness(at("audio.mp3"))]);
    const names = ["audio.wav", "audio.mp3", ...(loop ? ["loop.wav"] : []), "beats.json", "credits.json", ...Object.keys(stems ?? {}).map((name) => `stems/${name}.wav`)];
    const report = {
      version: 1, title: job.title, engine: job.engine, type: job.type, loop: job.loop, ...(job.bed && { bed: job.bed }), score,
      duration: beats.duration, loudnessLufs: wav.lufs, truePeakDb: wav.truePeakDb, mp3TruePeakDb: mp3.truePeakDb,
      silences: silences(mix), stems: stems ? { names: Object.keys(stems), ...fit } : null,
      files: Object.fromEntries(await Promise.all(names.map(async (name) => [name, await hashOf(at(name))]))),
    };
    await writeFile(at("report.json"), json(report));
    return report;
  }, { registry });
}
