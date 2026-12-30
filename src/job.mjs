// The slow work of sm mcp, each piece in a process of its own: the server keeps answering, its memory does not grow, and a job that is
// cancelled is killed whole, with what it had started, and leaves nothing half made. This file is both sides: runJob() for the server,
// and what the process does.
import { fork } from "node:child_process";
import { rmSync, readdirSync } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WORK } from "./folders.mjs";
import { withPrograms } from "./programs.mjs";

const SELF = fileURLToPath(import.meta.url), SCRATCH = join(WORK, ".cache");

const JOBS = {
  /** The finished folder of a version, made apart and then moved to its place. If another session made it first, that one stays. */
  async render({ file, target }, folder) {
    const { exportScore } = await import("./export.mjs");
    await exportScore(file, join(folder, "export"));
    await mkdir(dirname(target), { recursive: true });
    await rename(join(folder, "export"), target).catch((error) => { if (!["ENOTEMPTY", "EEXIST"].includes(error.code)) throw error; });
  },
  /** The checks of a finished folder, and the levels of its parts. */
  async check({ file, target, melody }) {
    const { checkFolder } = await import("./check.mjs"), { open } = await import("./engines/index.mjs"), { levelsText, melodyOf, partLevels } = await import("./part-levels.mjs");
    const song = (await open(file)).components();
    melodyOf(song.groups, melody); // a wrong name is said at once, and not after the checks
    const { readPcm } = await import("./audio.mjs"), { growthText, sectionLoudness } = await import("./part-levels.mjs");
    const [results, levels, sections] = await Promise.all([checkFolder(target), partLevels(song, melody), readPcm(join(target, "audio.wav")).then((audio) => sectionLoudness(audio, song.beats))]);
    return { results, levels: `${growthText(sections)}\n\n${levelsText(levels)}` };
  },
  async view({ list, target }, folder) {
    const { viewScore } = await import("./view.mjs");
    const page = await viewScore(list, join(folder, basename(target)));
    await mkdir(dirname(target), { recursive: true });
    await rename(page.target, target);
    return { bytes: page.bytes };
  },
};

const running = new Set();
/** Kills a job with everything that it started, and takes away what it had not finished. */
function stop(child) {
  try { process.kill(-child.pid, "SIGKILL"); } catch { /* it had ended */ }
  sweep(child.pid);
}
function sweep(pid) {
  let names = [];
  try { names = readdirSync(SCRATCH); } catch { /* nothing was made */ }
  for (const name of names) if (name === `job-${pid}` || name.startsWith(`check-${pid}-`)) rmSync(join(SCRATCH, name), { recursive: true, force: true, maxRetries: 3 });
}
/** When the server ends, its jobs do too. */
export const stopAll = () => { for (const child of running) stop(child); running.clear(); };

let turn = Promise.resolve();
/** Runs one of JOBS, one at a time, since each one uses the whole computer. `signal` stops it, also while it waits for its turn. */
export function runJob(name, args, { signal } = {}) {
  const mine = turn.then(() => start(name, args, signal));
  turn = mine.catch(() => {});
  return mine;
}
function start(name, args, signal) {
  signal?.throwIfAborted();
  const child = fork(SELF, [name], { detached: true, silent: true, execArgv: [], env: { ...withPrograms(), SM_WORK: WORK } });
  running.add(child);
  return new Promise((resolve, reject) => {
    const cancel = () => stop(child), said = [];
    let answer;
    signal?.addEventListener("abort", cancel, { once: true });
    child.stderr.on("data", (part) => { if (said.length < 50) said.push(part); });
    child.stdout.resume();
    child.once("message", (message) => { answer = message; });
    child.once("error", reject);
    child.once("close", (code, killed) => {
      running.delete(child);
      signal?.removeEventListener("abort", cancel);
      sweep(child.pid);
      if (signal?.aborted) reject(signal.reason);
      else if (answer?.error) reject(new Error(answer.error));
      else if (answer) resolve(answer.result);
      else reject(new Error(`The ${name} ended before it was done (${killed ?? `code ${code}`}). ${Buffer.concat(said).toString("utf8").trim().split("\n").slice(-3).join(" ").slice(0, 400)}`.trim()));
    });
    child.send(args);
  });
}

if (process.argv[1] === SELF) {
  const folder = join(SCRATCH, `job-${process.pid}`);
  // The server is gone: nobody waits for this any more, nor for what it started.
  const alone = () => { sweep(process.pid); process.kill(-process.pid, "SIGKILL"); };
  process.once("disconnect", alone);
  process.once("message", async (args) => {
    let answer;
    try {
      await rm(folder, { recursive: true, force: true });
      await mkdir(folder, { recursive: true });
      answer = { result: (await JOBS[process.argv[2]](args, folder)) ?? null };
    } catch (error) {
      answer = { error: error.message };
    }
    await rm(folder, { recursive: true, force: true });
    process.off("disconnect", alone);
    process.send(answer, () => process.disconnect());
  });
}
