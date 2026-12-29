// Where ffmpeg is. An app that starts sm mcp does not give it the PATH of a terminal, so the usual folders are looked at too.
import { accessSync, constants, statSync } from "node:fs";
import { delimiter, dirname, isAbsolute, join } from "node:path";

const USUAL = ["/opt/homebrew/bin", "/usr/local/bin", "/opt/local/bin", "/usr/bin"];
const runs = (path) => { try { accessSync(path, constants.X_OK); return statSync(path).isFile(); } catch { return false; } };

/** The full path of ffmpeg and of ffprobe, or an error that says how to install them. `SM_FFMPEG` is a folder to look at first. */
export function ffmpegPaths(env = process.env, usual = USUAL) {
  const folders = [env.SM_FFMPEG, ...(env.PATH ?? "").split(delimiter), ...usual].filter((folder) => folder && isAbsolute(folder));
  const find = (name) => folders.map((folder) => join(folder, name)).find(runs);
  const found = { ffmpeg: find("ffmpeg"), ffprobe: find("ffprobe") }, missing = Object.keys(found).filter((name) => !found[name]);
  if (missing.length) throw new Error(`${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not installed, and this needs ${missing.length > 1 ? "them" : "it"}. On a Mac with Homebrew: brew install ffmpeg. If it is in another folder, start the program with SM_FFMPEG=<folder>.`);
  return found;
}

/** The environment for a process that uses this Node and that ffmpeg by their names. */
export function withPrograms(env = process.env, usual) {
  const { ffmpeg, ffprobe } = ffmpegPaths(env, usual);
  return { ...env, PATH: [...new Set([dirname(ffmpeg), dirname(ffprobe), dirname(process.execPath), ...(env.PATH ?? "").split(delimiter)])].filter(Boolean).join(delimiter) };
}
