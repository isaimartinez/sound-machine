// The import engine. The audio is one of our own renders, so the true times are known. The part that
// estimates needs demucs, in .engines of the main checkout; without it, only the licence tests run.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { access, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { buildBeats } from "../src/beats.mjs";
import { checkFolder, checkScore } from "../src/check.mjs";
import { compile, render } from "../src/engines/walzer.mjs";
import { exportScore, ROOT } from "../src/export.mjs";
import { newScore } from "../src/new.mjs";
import { wav24 } from "../src/wav.mjs";

const main = dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: ROOT, encoding: "utf8" }).trim());
const skip = !existsSync(join(main, ".engines/demucs/venv/bin/python")) && "demucs is not installed";

let folder, truth, score, sha256;
const registry = async (use) => {
  const path = join(folder, `${use}.json`);
  const asset = { sha256, title: "A song I brought", source: "a test", author: "me", licence: use === "final" ? "mine" : "not confirmed", link: "https://example.com", use };
  await writeFile(path, JSON.stringify({ version: 1, assets: use === "none" ? [] : [asset] }));
  return { registry: path };
};
before(async () => {
  await mkdir(join(ROOT, ".cache"), { recursive: true });
  folder = await mkdtemp(join(ROOT, ".cache", "test-"));
  const compiled = await compile(await newScore("song", "track", folder));
  truth = buildBeats(compiled);
  const bytes = wav24(await render(compiled));
  sha256 = createHash("sha256").update(bytes).digest("hex");
  await writeFile(join(folder, "song.wav"), bytes);
  score = join(folder, "import.json");
  await writeFile(score, JSON.stringify({ engine: "import", audio: join(folder, "song.wav"), title: "Brought" }));
});
after(() => rm(folder, { recursive: true }));

for (const [use, message] of [["none", /song\.wav is not in assets\.json/], ["test-only", /song\.wav is for testing only: not confirmed/]])
  test(`an audio with licence "${use}" does not get in`, async () => {
    const target = join(folder, `out-${use}`);
    await assert.rejects(exportScore(score, target, await registry(use)), message);
    await assert.rejects(access(target), { code: "ENOENT" });
    const results = await checkScore(score, await registry(use));
    assert.deepEqual(results.map((r) => [r.name, r.status]), [["licences", "fail"]]);
  });

test("a cleared audio gives the folder, with its times marked as estimated", { skip }, async (t) => {
  const target = join(folder, "out"), options = await registry("final");
  await exportScore(score, target, options);
  assert.deepEqual((await readdir(target)).sort(), ["audio.mp3", "audio.wav", "beats.json", "credits.json", "report.json"]); // no stems
  const beats = JSON.parse(await readFile(join(target, "beats.json"), "utf8"));
  assert.equal(beats.source, "estimated");
  assert.equal(beats.sections, null);
  t.diagnostic(`${beats.bpm} bpm, really ${truth.bpm}; ${beats.hits.kick.length} kicks, really ${truth.hits.kick.length}`);
  assert.ok(Math.abs(beats.bpm - truth.bpm) < 0.1);
  const near = (list, time) => Math.min(...list.map((other) => Math.abs(other - time)));
  const off = Math.max(...beats.beats.slice(0, truth.beats.length).map((time) => near(truth.beats, time)));
  t.diagnostic(`beats at most ${off} ms away`);
  assert.ok(off < 25);
  assert.ok(truth.hits.kick.filter((time) => near(beats.hits.kick, time) < 15).length >= truth.hits.kick.length * 0.9);

  const results = await checkFolder(target, options);
  assert.deepEqual(results.filter((r) => r.status === "fail"), []);
  assert.deepEqual(results.filter((r) => r.status === "skip").map((r) => r.name), ["loop", "stems", "clicks"]);
});
