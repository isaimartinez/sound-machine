// The remake of a finished song, to learn how it is made. Private: all of it stays in out/remake/. Method: docs/remake-method.md.
//   node scripts/remake.mjs start references/ref-9.mp3          after sm apart: the folder of the remake, with one file for each row of the song
//   node scripts/remake.mjs render ref-9 [component …]          the score to parts/; with names, only those and never the mix
//   node scripts/remake.mjs page ref-9 [--cut 0.95]             one page with "Original" and "Rehecha"
// --score sound.js uses another score than score.js, and --parts before another folder than parts. The checks are in scripts/remake.py.
import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { idOf } from "../src/apart.mjs";
import { folderOf, page, render, start } from "../src/remake.mjs";
import { PANEL } from "../src/view.mjs";

const { values, positionals: [command, target, ...only] } = parseArgs({ allowPositionals: true, options: { score: { type: "string" }, parts: { type: "string" }, cut: { type: "string" } } });
const shown = (path) => relative(process.cwd(), path), since = performance.now();
if (!target) throw new Error("node scripts/remake.mjs start <song> | render <id> [component …] | page <id>");
if (command === "start") {
  const file = resolve(target), id = idOf(file, await readFile(file)), { folder, rows } = await start(id, file);
  console.log(`${shown(folder)}: ${rows} rows. Next: scripts/remake.py voices ${id}, and scripts/remake.py look ${id}`);
} else if (command === "render") {
  const { target: folder, components } = await render(target, { score: values.score, parts: values.parts, only });
  console.log(`${shown(folder)}: ${components} components, ${((performance.now() - since) / 1000).toFixed(0)} s`);
  if (only.length && !values.parts) console.log("mix.wav is still the old one, and the page plays it. Before the page: render again without names.");
} else if (command === "page") {
  const parts = join(folderOf(target), "parts"), times = await Promise.all((await readdir(parts)).filter((name) => name.endsWith(".wav")).map(async (name) => [name, (await stat(join(parts, name))).mtimeMs]));
  const mixed = times.find(([name]) => name === "mix.wav")?.[1], newer = times.filter(([, time]) => time > mixed + 60000).map(([name]) => name.slice(0, -4));
  if (newer.length) console.log(`Careful: ${newer.join(", ")} ${newer.length > 1 ? "are" : "is"} newer than mix.wav, which is what the page plays first. Render without names, or use scripts/remake.py put.`);
  const made = await page(target, { score: values.score, cut: Number(values.cut ?? 1) });
  console.log(`${shown(made.target)}: ${(made.bytes / 1e6).toFixed(1)} MB, ${made.rows.join(" and ")} rows, ${made.lufs.map((v) => v.toFixed(1)).join(" and ")} LUFS`);
  if (made.bytes > PANEL) console.log(`Over ${PANEL / 1e6} MB: the file pane of the app does not open it. Make it again with --cut 0.9.`);
} else throw new Error(`Unknown command "${command}"`);
