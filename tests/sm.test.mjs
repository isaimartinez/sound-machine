// The command itself: new, render and check, as a person runs them.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { readPcm } from "../src/audio.mjs";
import { validateBeats } from "../src/beats.mjs";
import { compile, renderParts, render } from "../src/engines/walzer.mjs";
import { ROOT } from "../src/export.mjs";
import { newScore } from "../src/new.mjs";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
let folder;
before(async () => {
  await mkdir(join(ROOT, ".cache"), { recursive: true });
  folder = await mkdtemp(join(ROOT, ".cache", "test-")); // inside the repo: scores outside it are refused
});
after(() => rm(folder, { recursive: true }));

/** Runs sm and gives its exit code and everything it printed. */
const sm = (...args) => new Promise((resolve) =>
  execFile(process.execPath, [at("../bin/sm.mjs"), ...args], (error, stdout, stderr) => resolve({ code: error?.code ?? 0, text: stdout + stderr })));

for (const type of ["track", "cue", "bed"]) test(`a new ${type} renders the whole folder and passes`, async () => {
  const score = await newScore(`first-${type}`, type, folder);
  const out = join(folder, `${type}-out`);
  const rendered = await sm("render", score, "--out", out);
  assert.equal(rendered.code, 0, rendered.text);
  assert.deepEqual((await readdir(out)).sort(), ["audio.mp3", "audio.wav", "beats.json", "credits.json", ...(type === "bed" ? ["loop.wav"] : []), "report.json", "stems"]);
  assert.deepEqual((await readdir(join(out, "stems"))).sort(), ["bass.wav", "drums.wav", "melody.wav"]);

  const read = async (name) => JSON.parse(await readFile(join(out, name), "utf8"));
  const [beats, credits, report] = await Promise.all(["beats.json", "credits.json", "report.json"].map(read));
  assert.deepEqual(validateBeats(beats), []);
  assert.equal(credits.title, `First ${type}`);
  assert.ok(credits.recordings.length);
  for (const used of credits.recordings) for (const field of ["source", "author", "licence", "link"]) assert.ok(used[field], field);
  assert.equal(report.type, type);
  assert.equal(report.duration, beats.duration);

  const checked = await sm("check", out);
  assert.equal(checked.code, 0, checked.text);
  assert.doesNotMatch(checked.text, /FAIL/);
});

test("the stems add up exactly to the mix before the master chain, reverb and ducking included", async () => {
  const compiled = await compile(at("fixtures/clicks.js"));
  const names = compiled.score.tracks.map((track) => track.name);
  const { parts } = await renderParts(compiled, { a: names.slice(0, 3), b: names.slice(3, 5), c: names.slice(5) });
  const flat = { ...compiled.score, master: { gain: compiled.score.master.gain, dc: 0, limiter: "none", ceiling: 0 } };
  const whole = await render({ ...compiled, score: flat });
  let worst = 0;
  whole.left.forEach((v, i) => (worst = Math.max(worst, Math.abs(v - parts.a.left[i] - parts.b.left[i] - parts.c.left[i]))));
  assert.ok(worst < 1e-5, `${worst}`);
});

test("sm check exits with 1 when something fails, and says what", async () => {
  const { code, text } = await sm("check", at("broken/no-stems.js"));
  assert.equal(code, 1);
  assert.match(text, /^FAIL {2}score/);
});

test("sm new never writes over a score", async () => {
  await newScore("once", "cue", folder);
  await assert.rejects(newScore("once", "cue", folder), /already exists/);
});

for (const [what, args, message] of [
  ["no type", ["new", "x"], /--type must be track, cue, bed/],
  ["an unknown type", ["new", "x", "--type", "jingle"], /--type must be track, cue, bed, not "jingle"/],
  ["a length that is not a number", ["render", "tests/broken-beds/good.js", "--seconds", "ten"], /"ten" is not a number/],
  ["a length for a track", ["render", "tests/broken/good.js", "--seconds", "10"], /only for beds, and this score is a track/],
  ["an intensity over 1", ["render", "tests/broken-beds/good.js", "--intensity", "2"], /goes over 1/],
  ["a length in new", ["new", "x", "--type", "bed", "--seconds", "10"], /go with render, not with new/],
  ["a name that is a path", ["new", "../x", "--type", "cue"], /lowercase words joined by hyphens/],
  ["an unknown command", ["play", "x"], /Unknown command "play"/],
  ["a score that does not exist", ["render", "scores/none.js"], /ENOENT/],
  ["nothing to render", ["render"], /takes one path/],
]) test(`${what} is refused`, async () => {
  const { code, text } = await sm(...args);
  assert.equal(code, 1);
  assert.match(text, message);
});

test("a score outside the repo is never run, not even through a link", async () => {
  const outside = await mkdtemp(join(tmpdir(), "sm-outside-"));
  try {
    await writeFile(join(outside, "x.js"), 'throw new Error("it ran")');
    await symlink(join(outside, "x.js"), join(folder, "link.js"));
    for (const path of [join(outside, "x.js"), join(folder, "link.js")]) {
      const { code, text } = await sm("render", path);
      assert.equal(code, 1);
      assert.match(text, /Refusing to run a score outside this repo/);
    }
  } finally {
    await rm(outside, { recursive: true });
  }
});

test("the model engine says that it is not available yet", async () => {
  await writeFile(join(folder, "later.json"), '{ "engine": "model" }');
  const { code, text } = await sm("render", join(folder, "later.json"));
  assert.equal(code, 1);
  assert.match(text, /not available yet/);
});

test("the WAV is read back as it was rendered", async () => {
  const { left } = await readPcm(join(folder, "cue-out", "audio.wav"));
  const { left: rendered } = await render(await compile(join(folder, "first-cue.js")));
  assert.equal(left.length, rendered.length);
  assert.ok(left.every((v, i) => Math.abs(v - rendered[i]) < 1e-6));
});
