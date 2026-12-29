#!/usr/bin/env node
// sm: a score goes in, a finished audio comes out. See README.md.
import { relative, resolve } from "node:path";
import { parseArgs } from "node:util";

const HELP = `sm new <name> --type track|cue|bed   write a starter score in scores/tracks, cues or beds
sm render <score> [--out folder]     write the finished folder: audio, beats, stems, credits, report
sm check <score or folder>           say what passes and what fails; exits with 1 if anything fails
sm view <score> [--out page.html]    write a page that plays the song and shows every component; see docs/view.md
sm view <score> <score> …            the same page with several versions, to change between them at the same moment; "Name=score.js" gives one a name
sm apart <audio> [--out page.html]   take a finished song apart, in a page like that of view; only for private study, see docs/take-apart.md
                                     --voice also gives two WAV files: the voice alone, and the song without it
                                     --not-voice 1-10,94-103 says that nobody sings in those bars; it is remembered, and "none" forgets it
sm library                           measure every sound that a score may use: library/catalogue.json and a page to listen to them; see docs/library.md

A sound effect (@type sfx) gives a WAV and a JSON for each variant instead. See docs/sfx.md.

Only for beds, in render, in view and in check of a score:
  --seconds <n>       how long it lasts, decimals included; 30 if left out
  --intensity <i>     from 0 to 1: 0.6 throughout, or 0:0.2,45:0.2,55:1 to change at those seconds; 0.5 if left out

  --registry <file>   use another assets.json`;

const shown = (path) => relative(process.cwd(), path) || ".";

async function library() {
  const { readSounds, writeCatalogue, writeLibraryPage } = await import("../src/catalogue.mjs");
  const read = await readSounds({ say: (line) => console.log(line) });
  await writeCatalogue(read);
  const page = await writeLibraryPage(read);
  console.log(`library/catalogue.json: ${read.sounds.length} sounds\n${shown(page.target)}: ${page.sounds} sounds, ${(page.bytes / 1e6).toFixed(1)} MB, ${page.kbps} kbps`);
}

async function main() {
  const { values, positionals: [command, target, ...rest] } = parseArgs({
    allowPositionals: true,
    options: { type: { type: "string" }, out: { type: "string" }, registry: { type: "string" }, seconds: { type: "string" }, intensity: { type: "string" }, voice: { type: "boolean" }, "not-voice": { type: "string" }, help: { type: "boolean", short: "h" } },
  });
  if (values.help || !command) return console.log(HELP);
  if (command === "library" && !target) return library();
  if (!["new", "render", "check", "view", "apart", "library"].includes(command)) throw new Error(`Unknown command "${command}".\n\n${HELP}`);
  if (!target || (rest.length && command !== "view")) throw new Error(`sm ${command} takes one ${command === "new" ? "name" : "path"}.\n\n${HELP}`);
  if (values.voice && command !== "apart") throw new Error("--voice goes with sm apart.");
  if (values["not-voice"] && command !== "apart") throw new Error("--not-voice goes with sm apart.");
  const registry = values.registry && resolve(values.registry);

  const options = { registry };
  if ((values.seconds ?? values.intensity) !== undefined) {
    if (command === "new") throw new Error("--seconds and --intensity go with render, not with new: one score gives any length.");
    const { parseIntensity } = await import("../src/bed.mjs");
    if (values.seconds !== undefined) options.seconds = Number(values.seconds.trim() || NaN);
    if (Number.isNaN(options.seconds)) throw new Error(`--seconds: "${values.seconds}" is not a number`);
    if (values.intensity !== undefined) options.intensity = parseIntensity(values.intensity);
  }

  if (command === "new") {
    const { newScore } = await import("../src/new.mjs");
    const file = await newScore(target, values.type);
    console.log(`${shown(file)}\nNext: npx sm render ${shown(file)}`);
  } else if (command === "render") {
    const { exportScore, folderFor } = await import("../src/export.mjs");
    const file = resolve(target), out = values.out ? resolve(values.out) : folderFor(file);
    const report = await exportScore(file, out, options);
    if (report.type === "sfx") return console.log(`${shown(out)}: ${report.variants.map((name) => `${name}.wav`).join(", ")}, each with its JSON`);
    console.log(`${shown(out)}: ${(report.duration / 1000).toFixed(1)} s, ${report.loudnessLufs ?? "too short for"} LUFS, true peak ${report.truePeakDb} dB`);
  } else if (command === "view") {
    if (registry) throw new Error("--registry goes with render and check: a page is only to look for faults here, not to publish.");
    const { PANEL, versionOf, viewScore } = await import("../src/view.mjs");
    const started = performance.now();
    const page = await viewScore([target, ...rest].map(versionOf), values.out && resolve(values.out), options);
    console.log(`${shown(page.target)}: ${page.versions.length > 1 ? page.versions.join(" / ") : `${page.tracks} components, ${page.hits} hits and notes`}, ${(page.bytes / 1e6).toFixed(1)} MB, ${((performance.now() - started) / 1000).toFixed(1)} s`);
    if (page.bytes > PANEL) console.log(`Over ${PANEL / 1e6} MB: the file pane of the Claude app does not open it. Open it in a browser.`);
  } else if (command === "apart") {
    if (registry ?? options.seconds ?? options.intensity) throw new Error("sm apart takes only an audio file, --out, --voice and --not-voice.");
    const { apartSong } = await import("../src/apart.mjs");
    const { PANEL } = await import("../src/view.mjs");
    const page = await apartSong(resolve(target), values.out && resolve(values.out), { voice: values.voice, notVoice: values["not-voice"] });
    console.log(`${shown(page.target)}: ${page.tracks} rows, ${page.hits} marks, ${(page.bytes / 1e6).toFixed(1)} MB. Its parts: ${shown(page.folder)}`);
    if (page.voice) console.log(`The voice, the song without it, and what to know of them:\n${page.voice.map(shown).join("\n")}`);
    for (const problem of page.problems) console.log(`No bars: ${problem}`);
    if (page.bytes > PANEL) console.log(`Over ${PANEL / 1e6} MB: the file pane of the Claude app does not open it. Open it in a browser.`);
  } else {
    const { checkFolder, checkScore, isFolder } = await import("../src/check.mjs");
    const path = resolve(target);
    const folder = await isFolder(path);
    if (folder && (options.seconds ?? options.intensity) !== undefined) throw new Error("A finished folder already says its seconds and its intensity; leave them out.");
    const results = await (folder ? checkFolder : checkScore)(path, options);
    for (const { name, status, detail } of results) console.log(`${{ ok: "ok  ", fail: "FAIL", skip: "skip" }[status]}  ${name.padEnd(10)}${detail}`);
    if (results.some((result) => result.status === "fail")) process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
