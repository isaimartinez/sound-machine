// The engines behind one interface. A score picks its engine:
//
//   name.js     code: a Walzer score, the main engine
//   name.json   { "engine": "import", ... } or { "engine": "model", ... }
//
// open(file) reads a score and gives a job, without rendering anything yet:
//
//   engine      its name
//   title, type ("track" or "cue"), loop
//   credits     what the engine itself puts into the audio: { name, author, licence, link }
//   recordings  every recording that sounds: { name, sha256, licence?, link? }. The licence gate reads these
//   render()    { mix, stems, beats }: stereo Float32 channels at 48 kHz, { name: channels } or null
//               when the engine cannot separate them, and the contents of beats.json
//   hitStarts() for scores whose times are exact: { kick, snare }, lists of { time, heard } in ms.
//               Null when the times are estimates, because then there is nothing to compare with
//   loopEnd()   for scores: { audio, at }, the end of a loop with nothing after it. Null for a finished audio
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import * as code from "./code.mjs";
import * as imported from "./import.mjs";
import * as model from "./model.mjs";

const ENGINES = { import: imported, model };
export const TYPES = ["track", "cue"];

export async function open(file) {
  if (extname(file) === ".js") return code.open(file);
  if (extname(file) !== ".json") throw new Error(`${file}: a score is a .js file, or a .json file for the import and model engines`);
  const score = JSON.parse(await readFile(file, "utf8"));
  const engine = ENGINES[score.engine];
  if (!engine) throw new Error(`${file}: "engine" must be one of ${Object.keys(ENGINES).join(", ")}, not ${JSON.stringify(score.engine)}`);
  if (!TYPES.includes(score.type ?? "track")) throw new Error(`${file}: "type" must be one of ${TYPES.join(", ")}`);
  return engine.open(score, file);
}
