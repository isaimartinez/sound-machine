// The songs of a work folder, for sm mcp: scores/<song>/v1.js, v2.js … and what the user said of each, in scores/<song>/verdicts.jsonl.
// A version is never written twice. What render makes of it goes to out/<song>/v1, which is the folder that sm render gives it.
import { appendFile, link, mkdir, readdir, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { join, sep } from "node:path";
import { admit, WORK } from "./folders.mjs";

const SCORES = join(WORK, "scores");
const number = (name) => Number(name.match(/^v([1-9]\d{0,5})\.js$/)?.[1] ?? NaN);

/** The name of a song is the name of its folder, so it may hold nothing that leads to another one. */
export function songName(name) {
  if (typeof name !== "string" || name.length > 60 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) throw new Error("The name of a song is lowercase words joined by hyphens, such as night-drive, 60 letters at most.");
  return name;
}

/** Makes a folder of the work folder, and refuses one that a link takes somewhere else. */
export async function ownFolder(...parts) {
  const folder = join(WORK, ...parts);
  await mkdir(folder, { recursive: true });
  if (!(await realpath(folder)).startsWith((await realpath(WORK)) + sep)) throw new Error(`Refusing to write outside the work folder: ${folder} is a link to another place.`);
  return folder;
}

/** The numbers of the versions of a song, from the first one. */
export async function versionsOf(song) {
  const names = await readdir(join(SCORES, songName(song))).catch((error) => { if (error.code !== "ENOENT") throw error; return []; });
  return names.map(number).filter((n) => n > 0).sort((a, b) => a - b);
}

/** Every song with its versions, the one that changed last first. */
export async function songs() {
  const folders = (await readdir(SCORES, { withFileTypes: true }).catch((error) => { if (error.code !== "ENOENT") throw error; return []; }))
    .filter((entry) => entry.isDirectory()).map(({ name }) => name).filter((name) => { try { return songName(name); } catch { return false; } });
  const list = await Promise.all(folders.map(async (song) => {
    const versions = await versionsOf(song);
    return versions.length && { song, versions, changed: (await stat(join(SCORES, song, `v${versions.at(-1)}.js`))).mtimeMs };
  }));
  return list.filter(Boolean).sort((a, b) => b.changed - a.changed || (a.song < b.song ? -1 : 1));
}

/** The file of a version that exists; the last one if nobody says which. */
export async function fileOf(song, version) {
  const versions = await versionsOf(song);
  if (!versions.length) throw new Error(`There is no song "${song}" in the work folder.`);
  const wanted = version ?? versions.at(-1);
  if (!versions.includes(wanted)) throw new Error(`"${song}" has no version ${wanted}. It has ${versions.map((n) => `v${n}`).join(", ")}.`);
  const { path } = await admit(join(SCORES, song, `v${wanted}.js`));
  return { version: wanted, path };
}

/** Writes a new version and gives its number. Two sessions that save at once get a number each, because linking fails if the name is taken. */
export async function saveVersion(song, text) {
  const folder = await ownFolder("scores", songName(song)), part = join(folder, `.${randomUUID()}.part`);
  await writeFile(part, text, { flag: "wx" });
  try {
    for (let version = ((await versionsOf(song)).at(-1) ?? 0) + 1; ; version++) {
      const path = join(folder, `v${version}.js`);
      try { await link(part, path); return { version, path }; } catch (error) { if (error.code !== "EEXIST") throw error; }
    }
  } finally {
    await rm(part, { force: true });
  }
}

const verdictFile = (song) => join(SCORES, songName(song), "verdicts.jsonl");
export async function addVerdict(song, version, said) {
  const { version: known } = await fileOf(song, version);
  await ownFolder("scores", song);
  await appendFile(verdictFile(song), `${JSON.stringify({ version: known, said, date: new Date().toISOString() })}\n`, { flag: constants.O_APPEND | constants.O_CREAT | constants.O_WRONLY | constants.O_NOFOLLOW });
  return known;
}

/** What the user said, in order: { version, said, date }. */
export async function verdictsOf(song) {
  const text = await readFile(verdictFile(song), "utf8").catch((error) => { if (error.code !== "ENOENT") throw error; return ""; });
  return text.split("\n").filter(Boolean).map((line) => JSON.parse(line));
}
