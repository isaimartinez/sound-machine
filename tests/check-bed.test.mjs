// sm check on beds that are broken on purpose. Each one may fail only the check for what is wrong with it.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { readPcm } from "../src/audio.mjs";
import { seamProblem } from "../src/check-bed.mjs";
import { checkFolder, checkScore } from "../src/check.mjs";
import { exportScore, ROOT } from "../src/export.mjs";
import { wav24 } from "../src/wav.mjs";

const score = (name) => fileURLToPath(new URL(`broken-beds/${name}.js`, import.meta.url));
const failed = (results) => results.filter((r) => r.status === "fail").map((r) => r.name);
const reason = (results, name) => results.find((r) => r.name === name)?.detail;
const text = (results) => results.map((r) => `${r.status} ${r.name}: ${r.detail}`).join("\n");
const asked = (intensity) => ({ seconds: 10, intensity: [[0, intensity]] });

const BROKEN = {
  bright: ["voice", /has -1\d\.\d dB between 1 and 4 kHz against its loudness; the most is -17/],
  tune: ["melody", /"high" changes its note 3\.5 times a second in bar 0, like a tune/],
  "no-layers": ["intensity", /sounds the same at every intensity/],
  "faint-layer": ["intensity", /what enters at 0\.4 does not make it rise/],
  "late-start": ["silences", /: 0\.00 s to 0\.2\d s$/],
  "short-chord": ["silences", /to 10\.00 s$/],
  "no-chord": ["score", /outro has no final chord/],
  "chord-in-a-layer": ["score", /outro has no final chord: a track that always plays/],
  loops: ["score", /must say loop: false/],
  "wrong-sections": ["score", /a bed has two/],
};

test("a bass that goes up and down by itself is not a gap, and 10 ms of silence is", () => {
  // 10 ms are a quarter of a wave of 25 Hz: its level moves more than 6 dB from one to the next
  const wave = (from, size) => Float32Array.from({ length: size }, (_, i) => 0.2 * Math.sin(((from + i) * 2 * Math.PI * 25) / 48000));
  const both = (side) => ({ left: side, right: side });
  let swings = 0;
  for (let shift = 0; shift < 1200; shift += 60) {
    const body = wave(shift, 48000), tail = wave(shift + 48000, 4800), loop = Float32Array.from(body);
    loop.set(tail.subarray(0, 480)); // what still rings when it starts again
    const power = (side) => 10 * Math.log10(side.reduce((sum, v) => sum + v * v, 0) / side.length);
    if (power(body.subarray(-480)) < power(tail.subarray(0, 480)) - 6) {
      swings++;
      assert.doesNotMatch(seamProblem(both(loop), both(tail)).problem ?? "", /gap/);
    }
    loop.fill(0, 48000 - 480);
    assert.match(seamProblem(both(loop), both(tail)).problem, /gap/);
  }
  assert.ok(swings > 0, "no case where the level really moves");
});

describe("broken beds", { concurrency: 3 }, () => {
  for (const [name, [check, message]] of Object.entries(BROKEN))
    test(`${name} fails only ${check}`, async () => {
      const results = await checkScore(score(name), asked(0));
      assert.deepEqual(failed(results), [check], text(results));
      assert.match(reason(results, check), message);
    });

  test("every broken bed has its test", async () => {
    const files = (await readdir(new URL("broken-beds/", import.meta.url))).map((file) => basename(file, ".js"));
    assert.deepEqual(files.sort(), [...Object.keys(BROKEN), "good"].sort());
  });
});

describe("a finished bed that was changed", { concurrency: 3 }, () => {
  let parent, good;
  before(async () => {
    await mkdir(join(ROOT, ".cache"), { recursive: true });
    parent = await mkdtemp(join(ROOT, ".cache", "test-"));
    good = join(parent, "good");
    await exportScore(score("good"), good, asked(0));
  });
  after(() => rm(parent, { recursive: true }));

  /** Checks a copy of the good folder after changing one WAV, or the report, and signing it again. */
  async function changed(name, file, change) {
    const folder = join(parent, name.replaceAll(" ", "-")), path = join(folder, file);
    await cp(good, folder, { recursive: true });
    const report = JSON.parse(await readFile(join(folder, "report.json"), "utf8"));
    if (file === "report.json") change(report);
    else {
      const { left, right, sampleRate } = await readPcm(path);
      const bytes = wav24({ left: change(left), right: change(right), sampleRate });
      await writeFile(path, bytes);
      report.files[file] = createHash("sha256").update(bytes).digest("hex");
    }
    await writeFile(join(folder, "report.json"), JSON.stringify(report));
    return checkFolder(folder);
  }
  const edit = (how) => (side) => { const out = side.slice(); how(out); return out; };
  const join2 = (a, b) => { const out = new Float32Array(a.length + b.length); out.set(a); out.set(b, a.length); return out; };

  test("nothing changed passes everything", async () => {
    const results = await changed("same", "report.json", () => {});
    assert.deepEqual(results.filter((r) => r.status !== "ok"), [], text(results));
  });

  for (const [name, file, change, check, message] of [
    ["one sample less", "audio.wav", (side) => side.slice(0, -1), "length", /it is 1 sample shorter/],
    ["another length asked for", "report.json", (report) => (report.bed.seconds = 10.5), "length", /10\.5 seconds were asked for and it is 24000 samples shorter/],
    ["a loop of another length", "loop.wav", (side) => join2(side.slice(0, 90000), side.slice(90100)), "length", /loop\.wav is 100 samples away from 2 bars/],
    ["a click at the start", "audio.wav", edit((side) => side.fill(0.3, 0, 40)), "edges", /starts with a click: -10\.5 dB/],
    ["an end cut dead", "audio.wav", (side) => join2(side.slice(0, 6 * 48000), side.slice(0, 4 * 48000)), "edges", /cut at the end/],
    ["a loop that jumps", "loop.wav", edit((side) => side.set(side.slice(0, 480).map((v, i) => v + 0.2 * (1 - i / 480)))), "loop", /there is a cut when it starts again/],
    ["a loop with a gap", "loop.wav", edit((side) => { for (let i = 0; i < 2400; i++) side[side.length - 1 - i] *= Math.max(0, (i - 1200) / 1200); }), "loop", /there is a gap before it starts again/],
    ["a loop without the ring", "loop.wav", edit((side) => { for (let i = 0; i < 4800; i++) side[i] *= (i / 4800) ** 2; }), "loop", /what was ringing is lost/],
  ]) test(`${name} fails ${check}`, async () => {
    const results = await changed(name, file, change);
    assert.ok(failed(results).includes(check), text(results));
    assert.ok(failed(results).every((failure) => [check, "identical", "stems", "beats"].includes(failure)), text(results)); // an audio changed by hand is never identical
    assert.match(reason(results, check), message);
  });
});
