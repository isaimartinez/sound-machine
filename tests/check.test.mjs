// sm check on scores that are broken on purpose. Each one has one thing wrong, and only the check for
// that thing may fail, with that reason. tests/broken/good*.js are the same scores with nothing wrong.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkFolder, checkScore } from "../src/check.mjs";
import { exportScore, ROOT } from "../src/export.mjs";

const score = (name) => fileURLToPath(new URL(`broken/${name}.js`, import.meta.url));
const failed = (results) => results.filter((r) => r.status === "fail").map((r) => r.name);
const reason = (results, name) => results.find((r) => r.name === name)?.detail;
const text = (results) => results.map((r) => `${r.status} ${r.name}: ${r.detail}`).join("\n");

const BROKEN = {
  quiet: ["loudness", /-3\d(\.\d)? LUFS; a track must be between -16 and -8/],
  "over-peak": ["clipping", /true peak 1\.\d dB in the WAV.*cut flat/],
  pressed: ["clipping", /^\d+ equal samples.*the limiter never rests/], // and the peak is not blamed
  gap: ["silences", /silent where it should not be: 1\.\d+ s to 3\.75 s$/],
  "late-start": ["silences", /: 0\.00 s to 1\.\d+ s$/],
  "one-side": ["silences", /right channel/],
  "loop-click": ["loop", /there is a cut when it starts again/],
  unregistered: ["licences", /uzu\/tb\/0 is not in assets\.json/],
  random: ["identical", /a second export gives different files: audio\.wav/],
  "late-hit": ["clicks", /kick 1, at 0 ms, is heard 3\d\.\d ms after its time/],
  "mute-hit": ["clicks", /snare 1 of the score makes no sound/],
  "no-stems": ["score", /does not say its stems/],
  "no-sections": ["score", /does not say its sections/],
};

describe("broken scores", { concurrency: 3 }, () => {
  for (const [name, [check, message]] of Object.entries(BROKEN))
    test(`${name} fails only ${check}`, async () => {
      const results = await checkScore(score(name));
      assert.deepEqual(failed(results), [check], text(results));
      assert.match(reason(results, check), message);
    });

  for (const name of ["good", "good-loop"])
    test(`${name} passes everything`, async () => {
      const results = await checkScore(score(name));
      assert.deepEqual(failed(results), [], text(results));
      const skipped = results.filter((r) => r.status === "skip").map((r) => r.name);
      assert.deepEqual(skipped, name === "good" ? ["loop"] : []);
    });

  test("every broken score has its test", async () => {
    const files = (await readdir(new URL("broken/", import.meta.url))).map((file) => basename(file, ".js"));
    assert.deepEqual(files.sort(), [...Object.keys(BROKEN), "good", "good-loop"].sort());
  });
});

describe("a finished folder that was changed", { concurrency: 3 }, () => {
  let parent, good;
  before(async () => {
    await mkdir(join(ROOT, ".cache"), { recursive: true });
    parent = await mkdtemp(join(ROOT, ".cache", "test-"));
    good = join(parent, "good");
    await exportScore(score("good"), good);
  });
  after(() => rm(parent, { recursive: true }));

  /** Checks a copy of the good folder after `change`. `sign` updates the hash that report.json keeps of a file. */
  async function changed(name, change, options) {
    const folder = join(parent, name.replaceAll(" ", "-"));
    await cp(good, folder, { recursive: true });
    const edit = async (file, how, sign = true) => {
      const data = JSON.parse(await readFile(join(folder, file), "utf8"));
      how(data);
      const bytes = `${JSON.stringify(data, null, 2)}\n`;
      await writeFile(join(folder, file), bytes);
      if (sign && file !== "report.json")
        await edit("report.json", (report) => (report.files[file] = createHash("sha256").update(bytes).digest("hex")));
    };
    await change({ folder, edit });
    return checkFolder(folder, options);
  }

  for (const [name, change, checks, message] of [
    ["a missing stem", ({ folder }) => rm(join(folder, "stems/bass.wav")), ["files"], /stems\/bass\.wav is missing/],
    ["a missing report", ({ folder }) => rm(join(folder, "report.json")), ["files"], /report\.json is missing/],
    ["another audio in its place", ({ folder }) => cp(join(folder, "stems/bass.wav"), join(folder, "audio.wav")), ["files"], /audio\.wav changed after it was exported/],
    ["beats edited by hand", ({ edit }) => edit("beats.json", (b) => (b.bpm = 100), false), ["files"], /beats\.json changed/],
    ["an invalid beats file", ({ edit }) => edit("beats.json", (b) => (b.bpm = 100)), ["beats", "identical"], /does not fit 100 bpm/],
    ["beats of a longer audio", ({ edit }) => edit("beats.json", (b) => { b.duration += 500; b.sections[0].end += 500; }), ["beats", "identical"], /duration is 8500 ms and the audio lasts 8000\.0 ms/],
    ["beats marked as estimated", ({ edit }) => edit("beats.json", (b) => (b.source = "estimated")), ["beats", "identical"], /source is "estimated", but the engine is code/],
    ["a kick moved 30 ms", ({ edit }) => edit("beats.json", (b) => (b.hits.kick[3] += 30)), ["clicks", "identical"], /puts kick 4 at 1436 ms and the score at 1406/],
    ["a kick left out", ({ edit }) => edit("beats.json", (b) => b.hits.kick.pop()), ["clicks", "identical"], /15 kick hits and the score has 16/],
    ["another author in the credits", ({ edit }) => edit("credits.json", (c) => (c.recordings[0].author = "Me")), ["licences"], /do not agree on the author of sp-bd-haus/],
    ["a recording left out of the credits", ({ edit }) => edit("credits.json", (c) => (c.recordings = [])), ["identical"], /different files: credits\.json/],
    ["a score edited later", ({ edit }) => edit("report.json", (r) => (r.score.sha256 = "0".repeat(64))), ["identical"], /good\.js changed after this export; render it again/],
    ["a score that is gone", ({ edit }) => edit("report.json", (r) => (r.score.file = "scores/none.js")), ["identical"], /scores\/none\.js is gone/],
  ]) test(`${name} fails ${checks.join(" and ")}`, async () => {
    const results = await changed(name, change);
    assert.deepEqual(failed(results).sort(), [...checks].sort(), text(results));
    assert.match(reason(results, checks[0]), message);
  });

  test("a recording that turns out to be for testing only fails licences", async () => {
    const data = JSON.parse(await readFile(join(ROOT, "assets.json"), "utf8"));
    Object.assign(data.assets.find((asset) => asset.title === "sp-bd-haus"), { use: "test-only", licence: "not confirmed" });
    const registry = join(parent, "assets.json");
    await writeFile(registry, JSON.stringify(data));
    const results = await changed("test only", () => {}, { registry });
    assert.deepEqual(failed(results), ["licences"], text(results));
    assert.match(reason(results, "licences"), /sp-bd-haus is for testing only: not confirmed/);
    const again = await checkScore(score("good"), { registry }); // and the score cannot be exported
    assert.deepEqual(again.map((r) => [r.name, r.status]), [["licences", "fail"]]);
  });
});
