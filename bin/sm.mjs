#!/usr/bin/env node
// sm: a score goes in, a finished audio comes out. See README.md.
import { relative, resolve } from "node:path";
import { parseArgs } from "node:util";

const HELP = `sm new <name> --type track|cue    write a starter score in scores/tracks or scores/cues
sm render <score> [--out folder]  write the finished folder: audio, beats, stems, credits, report
sm check <score or folder>        say what passes and what fails; exits with 1 if anything fails

  --registry <file>   use another assets.json`;

const shown = (path) => relative(process.cwd(), path) || ".";

async function main() {
  const { values, positionals: [command, target, ...rest] } = parseArgs({
    allowPositionals: true,
    options: { type: { type: "string" }, out: { type: "string" }, registry: { type: "string" }, help: { type: "boolean", short: "h" } },
  });
  if (values.help || !command) return console.log(HELP);
  if (!["new", "render", "check"].includes(command)) throw new Error(`Unknown command "${command}".\n\n${HELP}`);
  if (!target || rest.length) throw new Error(`sm ${command} takes one ${command === "new" ? "name" : "path"}.\n\n${HELP}`);
  const registry = values.registry && resolve(values.registry);

  if (command === "new") {
    const { newScore } = await import("../src/new.mjs");
    const file = await newScore(target, values.type);
    console.log(`${shown(file)}\nNext: npx sm render ${shown(file)}`);
  } else if (command === "render") {
    const { exportScore, folderFor } = await import("../src/export.mjs");
    const file = resolve(target), out = values.out ? resolve(values.out) : folderFor(file);
    const report = await exportScore(file, out, { registry });
    console.log(`${shown(out)}: ${(report.duration / 1000).toFixed(1)} s, ${report.loudnessLufs ?? "too short for"} LUFS, true peak ${report.truePeakDb} dB`);
  } else {
    const { checkFolder, checkScore, isFolder } = await import("../src/check.mjs");
    const path = resolve(target);
    const results = await ((await isFolder(path)) ? checkFolder : checkScore)(path, { registry });
    for (const { name, status, detail } of results) console.log(`${{ ok: "ok  ", fail: "FAIL", skip: "skip" }[status]}  ${name.padEnd(10)}${detail}`);
    if (results.some((result) => result.status === "fail")) process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
