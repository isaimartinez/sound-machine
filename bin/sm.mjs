#!/usr/bin/env node
// sm: a score goes in, a finished audio comes out. See README.md.
import { homedir } from "node:os";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";

const HELP = `sm new <name> --type track|cue|bed   write a starter score in scores/tracks, cues or beds
sm render <score> [--out folder]     write the finished folder: audio, beats, stems, credits, report
sm check <score or folder>           say what passes and what fails; exits with 1 if anything fails
sm view <score> [--out page.html]    write a page that plays the song and shows every component; see docs/view.md
sm view <score> <score> …            the same page with several versions, to change between them at the same moment; "Name=score.js" gives one a name
sm apart <audio> [--out page.html]   take a finished song apart, in a page like that of view; only for private study, see docs/take-apart.md
                                     --voice also gives two WAV files: the voice alone, and the song without it
                                     --not-voice 1-10,94-103 says that nobody sings in those bars; it is remembered, and "none" forgets it
                                     --bar-at 68.07 says that a bar begins at that second, if the bar line came out wrong; it is remembered, and "none" forgets it
                                     --serve, here and in view, gives the page an address on this computer until Ctrl+C, for a page over 20 MB
sm library                           measure every sound that a score may use: library/catalogue.json and a page to listen to them; see docs/library.md
sm like <audio> --as <kind>          the sounds of ours closest to a short piece of audio, how far each one is and what is different;
                                     kind: kick, snare, clap, hat, cymbal, perc, bass, lead or chord
                                     --from <s> --to <s> take a part of a longer file; --notes c3,g3 are the notes of the piece; --json
sm mcp [--work folder]               give eight tools to a session of Claude, over stdin and stdout; see docs/mcp.md.
                                     The songs go to ~/Music/sound-machine if no folder is said

A sound effect (@type sfx) gives a WAV and a JSON for each variant instead. See docs/sfx.md.

Only for beds, in render, in view and in check of a score:
  --seconds <n>       how long it lasts, decimals included; 30 if left out
  --intensity <i>     from 0 to 1: 0.6 throughout, or 0:0.2,45:0.2,55:1 to change at those seconds; 0.5 if left out

  --registry <file>   use another assets.json
  --work <folder>     the folder of the scores and the results; this repo if left out. Downloads are kept in a cache of the user.
                      Outside this repo, a score compiles in isolation or not at all; see docs/isolation.md`;

const shown = (path) => relative(process.cwd(), path) || ".";

async function library() {
  const { readSounds, writeCatalogue, writeLibraryPage } = await import("../src/catalogue.mjs");
  const read = await readSounds({ say: (line) => console.log(line) });
  await writeCatalogue(read);
  const page = await writeLibraryPage(read);
  console.log(`library/catalogue.json: ${read.sounds.length} sounds\n${shown(page.target)}: ${page.sounds} sounds, ${(page.bytes / 1e6).toFixed(1)} MB, ${page.kbps} kbps`);
}

async function like(target, { as, from, to, notes, json }) {
  const { alike, KINDS, toText } = await import("../src/alike.mjs");
  const { readPcm } = await import("../src/audio.mjs");
  if (!as) throw new Error(`Say what it is: --as ${Object.keys(KINDS).join(", ")}`);
  const seconds = (text, name) => { if (text === undefined) return undefined; const value = Number(text.trim() || NaN); if (!(value >= 0)) throw new Error(`${name}: "${text}" is not a number of seconds`); return value; };
  const midi = notes?.split(",").map((one) => {
    const [, letter, sign, octave] = one.trim().toLowerCase().match(/^([a-g])([#b]?)(-?\d)$/) ?? [];
    if (!letter) throw new Error(`--notes: "${one}" is not a note; write them like c3,g3,d#4`);
    return { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[letter] + (sign === "#" ? 1 : sign === "b" ? -1 : 0) + 12 * (Number(octave) + 1);
  });
  const found = await alike(await readPcm(resolve(target)), as, { from: seconds(from, "--from"), to: seconds(to, "--to"), notes: midi });
  console.log(json ? JSON.stringify(found, null, 2) : toText(found));
}

async function mcp() {
  const [major] = process.versions.node.split(".").map(Number);
  if (major < 26) throw new Error(`sm mcp needs Node 26 or later, which keeps a score from the network, and this is ${process.version}: ${process.execPath}. Start it with the full path of a newer one. To install it: https://nodejs.org`);
  const { default: { name } } = await import("../package.json", { with: { type: "json" } });
  process.env.SM_WORK ??= join(homedir(), "Music", name);
  const { serve } = await import("../src/mcp.mjs");
  return serve();
}

/** Says how to open a page, and with --serve gives it an address until somebody stops the command. */
async function listen({ target, bytes }, most, serve) {
  if (serve) {
    const { addressOf } = await import("../src/page-server.mjs");
    console.log(`${await addressOf(target, { hold: true })}\nOnly on this computer, until you stop it with Ctrl+C.`);
  } else if (bytes > most) console.log(`Over ${most / 1e6} MB: the Claude app does not open it as a file. Open it in a browser, or add --serve and open the address that it gives.`);
}

async function main() {
  const { values, positionals: [command, target, ...rest] } = parseArgs({
    allowPositionals: true,
    options: { type: { type: "string" }, out: { type: "string" }, registry: { type: "string" }, seconds: { type: "string" }, intensity: { type: "string" }, voice: { type: "boolean" }, serve: { type: "boolean" }, "not-voice": { type: "string" }, "bar-at": { type: "string" }, as: { type: "string" }, from: { type: "string" }, to: { type: "string" }, notes: { type: "string" }, json: { type: "boolean" }, work: { type: "string" }, help: { type: "boolean", short: "h" } },
  });
  if (values.help || !command) return console.log(HELP);
  if (values.work !== undefined) {
    if (!values.work.trim()) throw new Error("--work: say which folder.");
    process.env.SM_WORK = resolve(values.work); // read by src/folders.mjs, here and in the processes that this one starts
  }
  if (command === "library" && !target) return library();
  if (command === "mcp" && !target) return mcp();
  if (!["new", "render", "check", "view", "apart", "library", "like", "mcp"].includes(command)) throw new Error(`Unknown command "${command}".\n\n${HELP}`);
  if (!target || (rest.length && command !== "view")) throw new Error(`sm ${command} takes one ${command === "new" ? "name" : "path"}.\n\n${HELP}`);
  if (values.serve && !["view", "apart"].includes(command)) throw new Error("--serve goes with sm view and sm apart.");
  if (values.voice && command !== "apart") throw new Error("--voice goes with sm apart.");
  if (values["not-voice"] && command !== "apart") throw new Error("--not-voice goes with sm apart.");
  if (values["bar-at"] && command !== "apart") throw new Error("--bar-at goes with sm apart.");
  if (command !== "like") { const extra = ["as", "from", "to", "notes", "json"].find((name) => values[name] !== undefined); if (extra) throw new Error(`--${extra} goes with sm like.`); }
  else return like(target, values);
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
    await listen(page, PANEL, values.serve);
  } else if (command === "apart") {
    if (registry ?? options.seconds ?? options.intensity) throw new Error("sm apart takes only an audio file, --out, --voice, --not-voice and --bar-at.");
    const { apartSong } = await import("../src/apart.mjs");
    const { PANEL } = await import("../src/view.mjs");
    const page = await apartSong(resolve(target), values.out && resolve(values.out), { voice: values.voice, notVoice: values["not-voice"], barAt: values["bar-at"] });
    console.log(`${shown(page.target)}: ${page.tracks} rows, ${page.hits} marks, ${(page.bytes / 1e6).toFixed(1)} MB. Its parts: ${shown(page.folder)}`);
    if (page.voice) console.log(`The voice, the song without it, and what to know of them:\n${page.voice.map(shown).join("\n")}`);
    for (const problem of page.problems) console.log(`No bars: ${problem}`);
    await listen(page, PANEL, values.serve);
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
