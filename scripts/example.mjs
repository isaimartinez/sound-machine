// Makes the example folder of docs/content-machine.md: one bed and one song, as a video project receives them.
// The JSON files are in git and the audio is not. This puts the audio beside them, and says if anything differs
// from what the committed reports describe.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseIntensity } from "../src/bed.mjs";
import { exportScore, ROOT } from "../src/export.mjs";

export const FOLDER = join(ROOT, "examples", "content-machine");
export const EXAMPLES = {
  bed: { score: "scores/beds/curious.js", options: { seconds: 23.5, intensity: parseIntensity("0:0.3,15:0.3,19:1") } },
  song: { score: "scores/edm/festival-zither-long.js", options: {} },
};

export const make = (name, target = join(FOLDER, name)) => exportScore(join(ROOT, EXAMPLES[name].score), target, EXAMPLES[name].options);
export const committed = async (name) => JSON.parse(await readFile(join(FOLDER, name, "report.json"), "utf8"));

/** Files whose hash is not the same in both reports. */
export const differences = (a, b) => [...new Set([...Object.keys(a.files), ...Object.keys(b.files)])].filter((name) => a.files[name] !== b.files[name]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await Promise.all(Object.keys(EXAMPLES).map(async (name) => {
    const before = await committed(name).catch(() => undefined);
    const report = await make(name);
    const different = before ? differences(before, report) : [];
    if (different.length) process.exitCode = 1;
    console.log(`examples/content-machine/${name}: ${Object.keys(report.files).length} files, ${!before ? "made for the first time" : different.length ? `DIFFERENT from the committed report: ${different.join(", ")}` : "the same as the committed report"}`);
  }));
}
