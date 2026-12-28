// The engines behind one interface. A score picks its engine:
//
//   name.js     code: a Walzer score, the main engine; or synth, when it says "// @type sfx"
//   name.json   { "engine": "import", ... } or { "engine": "model", ... }
//
// open(file) reads a score and gives a job, without rendering anything yet:
//
//   engine      its name
//   title, type ("track", "cue" or "bed"), loop
//   credits     what the engine itself puts into the audio: { name, author, licence, link }
//   recordings  every recording that sounds: { name, sha256, licence?, link? }. The licence gate reads these
//   render()    { mix, stems, beats }: stereo Float32 channels at 48 kHz, { name: channels } or null
//               when the engine cannot separate them, and the contents of beats.json
//   hitStarts() for scores whose times are exact: { kick, snare }, lists of { time, heard } in ms.
//               Null when the times are estimates, because then there is nothing to compare with
//   components() for scores, for sm view: { score, groups, beats, mix(), part(name) }. Missing when there are no tracks
//   loopEnd()   for scores: { audio, at }, the end of a loop with nothing after it. Null for a finished audio
//
// A bed takes { seconds, intensity } in open(). Its render() also gives `loop`, stereo channels, and its job has:
//
//   bed           what was asked and how it was solved; it goes into report.json
//   levels        the intensities where a layer enters, from 0 up
//   renderLoop(intensity), loopTail(), busiestLine()   for sm check; see code.mjs and src/bed.mjs
//
// A sound effect is not a song: its job has no beats and no stems, and render() gives its variants. See synth.mjs.
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { declaration } from "../beats.mjs";
import * as code from "./code.mjs";
import * as imported from "./import.mjs";
import * as model from "./model.mjs";
import * as synth from "./synth.mjs";

const ENGINES = { import: imported, model };
export const TYPES = ["track", "cue", "bed"]; // what sm new can start; an effect is copied from another one

export async function open(file, options = {}) {
  if (extname(file) === ".js" && declaration(await readFile(file, "utf8"), "type") === "sfx") {
    if ((options.seconds ?? options.intensity) !== undefined) throw new Error("--seconds and --intensity are only for beds, and this score is a sfx.");
    return synth.open(file);
  }
  if (extname(file) === ".js") return code.open(file, options);
  if (extname(file) !== ".json") throw new Error(`${file}: a score is a .js file, or a .json file for the import and model engines`);
  const score = JSON.parse(await readFile(file, "utf8"));
  const engine = ENGINES[score.engine];
  if (!engine) throw new Error(`${file}: "engine" must be one of ${Object.keys(ENGINES).join(", ")}, not ${JSON.stringify(score.engine)}`);
  if (!["track", "cue"].includes(score.type ?? "track")) throw new Error(`${file}: "type" must be track or cue; a bed needs a score, to fit any length`);
  if ((options.seconds ?? options.intensity) !== undefined) throw new Error("--seconds and --intensity are only for beds written as a score.");
  return engine.open(score, file);
}
