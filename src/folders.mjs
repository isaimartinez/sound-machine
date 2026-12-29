// The three folders that the program uses, apart from each other. They are read once, when the program starts.
//
//   PROGRAM  the engine, library/, the templates, the scripts and assets.json. Nothing is written here for a score of a work folder
//   WORK     scores and results: scores/, out/ and .cache/. SM_WORK, or sm --work; the program's own folder if nobody says another
//   CACHE    downloaded recordings, once for each user: SM_CACHE, or the cache folder of the system
import { realpathSync } from "node:fs";
import { realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import info from "../package.json" with { type: "json" };

/** The name of the program, from the only place that says it. */
export const { name: NAME, version: VERSION } = info;

/** The path without links, also when its last part does not exist yet. */
const real = (path) => { try { return realpathSync(path); } catch { return path; } };

export const PROGRAM = fileURLToPath(new URL("..", import.meta.url)); // ends in a slash
export const WORK = process.env.SM_WORK ? real(resolve(process.env.SM_WORK)) : PROGRAM;
export const CACHE = process.env.SM_CACHE ? resolve(process.env.SM_CACHE)
  : join(process.platform === "darwin" ? join(homedir(), "Library", "Caches") : process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), NAME);

/** A file by its place in the work folder, which is how report.json names a score. */
export const inWork = (file) => relative(WORK, join(real(dirname(file)), basename(file)));

/**
 * The gate for a score, which is code: only files of the work folder. Gives its path without links, because a link inside may point
 * outside, and `own`: true when the work folder is the program's, so its scores are as trusted as the program itself.
 */
export async function admit(file) {
  const path = await realpath(file);
  const work = await realpath(WORK).catch(() => { throw new Error(`The work folder does not exist: ${WORK}`); }), own = work === (await realpath(PROGRAM));
  if (!path.startsWith(work + sep)) throw new Error(`Refusing to run a score outside ${own ? "this repo" : `the work folder, ${work}`}: ${path}`);
  return { path, own };
}
