// Sound effects: what is measured in them, effects that are broken on purpose, and the packs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { readPcm } from "../src/audio.mjs";
import { checkFolder, checkScore } from "../src/check.mjs";
import { exportScore, ROOT } from "../src/export.mjs";
import { difference, FIELDS, findHit, loudest, profile, truePeak } from "../src/sfx.mjs";
import { randomFrom, silence, tone } from "../src/synth.mjs";
import { wav24 } from "../src/wav.mjs";

const PACK = join(ROOT, "scores/sfx/general");
const NAMES = ["click", "cut", "hit-low", "hit-soft", "outdoor", "paper", "riser", "room-tone", "shimmer", "sweep-long", "sweep-short", "tick"];
const score = (name) => fileURLToPath(new URL(`broken-sfx/${name}.js`, import.meta.url));
const failed = (results) => results.filter((r) => r.status === "fail").map((r) => r.name);
const reason = (results, name) => results.find((r) => r.name === name)?.detail;
const text = (results) => results.map((r) => `${r.status} ${r.name}: ${r.detail}`).join("\n");
const both = (side) => ({ left: side, right: side });
const near = (value, wanted, within) => assert.ok(Math.abs(value - wanted) <= within, `${value} is not within ${within} of ${wanted}`);

/** A 1 kHz tone from `from` to `to`, in a second of silence. */
const burst = (from, to, gain = 0.5) => both(silence(1).map((_, i) => (i >= from * 48000 && i < to * 48000 ? gain * Math.sin((2 * Math.PI * 1000 * i) / 48000) : 0)));

describe("the measures", () => {
  test("the hit is found where the sound was put, for each kind", () => {
    near(findHit(burst(0.3, 0.7), "attack"), 0.3, 0.001);
    near(findHit(burst(0.3, 0.7), "end"), 0.7, 0.001);
    const swell = both(tone(1, 1000).map((v, i) => v * Math.exp(-(((i / 48000 - 0.42) / 0.08) ** 2))));
    near(findHit(swell, "loudest"), 0.42, 0.002);
    assert.equal(findHit(burst(0.3, 0.7), null), null);
  });

  test("a quiet sound before the hit is not the hit", () => {
    const { left } = burst(0.5, 0.7), before = burst(0.1, 0.5, 0.2).left;
    near(findHit(both(left.map((v, i) => v + before[i])), "attack"), 0.5, 0.001);
  });

  test("a sound shorter than the window is as loud as its energy says", () => {
    const steady = loudest(burst(0, 1), 100); // the same tone for 25 ms has a quarter of the energy in 100 ms
    near(loudest(burst(0.2, 0.225), 100), steady - 6.02, 0.2);
    near(loudest(burst(0.2, 0.225), 400), steady - 12.04, 0.2);
  });

  test("the true peak is over the samples when the wave is", () => {
    const wave = both(silence(0.1).map((_, i) => 0.5 * Math.sin((Math.PI / 2) * i + Math.PI / 4))); // samples never reach its top
    near(truePeak(wave), -6.02, 0.1 + 0.4); // its cut ends add a little
    assert.ok(truePeak(wave) > 20 * Math.log10(0.5 * Math.SQRT1_2) + 2.5);
  });

  test("the difference between two sounds is zero for the same one and grows with what changes", () => {
    const at = (hertz) => profile(both(tone(0.5, hertz)), null);
    assert.equal(difference(at(700), at(700)), 0);
    assert.ok(difference(at(700), at(2800)) > difference(at(700), at(800)));
  });

  test("a seed always gives the same numbers, and another seed gives others", () => {
    const list = (seed) => Array.from({ length: 5 }, randomFrom(seed));
    assert.deepEqual(list(3), list(3));
    assert.notDeepEqual(list(3), list(4));
  });
});

const BROKEN = {
  "click-start": ["edges", /click-start-1: it starts with a click: -1\d\.\d dB/],
  "click-end": ["edges", /click-end-1: it is cut at the end: still at -2\d\.\d dB/],
  clipped: ["clipping", /\d equal samples in a row at the peak: the wave is cut flat/],
  "seam-click": ["loop", /there is a click where it starts again/],
  "seam-level": ["loop", /its level jumps \d\.\d dB where it starts again/],
  random: ["identical", /a second export gives different files: random-1\.wav/],
  twins: ["variants", /two of them are almost the same: 0\.0 dB apart/],
  quiet: ["loudness", /quiet-1: -2\d(\.\d)? LUFS in its loudest 0\.1 s; a main sound must be at -17/],
  "late-start": ["silences", /late-start-1: silent from 0 to 60 ms/],
  "one-side": ["silences", /in the right channel/],
  offset: ["offset", /the wave is not centred/],
  "no-seed": ["score", /each variant needs its own seed/],
};

describe("broken effects", { concurrency: 2 }, () => {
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
      assert.deepEqual(results.filter((r) => r.status === "skip").map((r) => r.name), [name === "good" ? "loop" : "edges"]);
    });

  test("every broken effect has its test", async () => {
    const files = (await readdir(new URL("broken-sfx/", import.meta.url))).map((file) => basename(file, ".js"));
    assert.deepEqual(files.sort(), [...Object.keys(BROKEN), "good", "good-loop"].sort());
  });

  test("a length is refused: it is only for beds", async () => {
    const [result] = await checkScore(score("good"), { seconds: 10 });
    assert.match(result.detail, /only for beds, and this score is a sfx/);
  });
});

describe("a finished effect that was changed", { concurrency: 2 }, () => {
  let parent;
  before(async () => {
    await mkdir(join(ROOT, ".cache"), { recursive: true });
    parent = await mkdtemp(join(ROOT, ".cache", "test-"));
    await Promise.all(["good", "good-loop"].map((name) => exportScore(score(name), join(parent, name))));
  });
  after(() => rm(parent, { recursive: true }));

  test("an effect outside the repo is never run, not even through a link", async () => {
    const outside = await mkdtemp(join(tmpdir(), "sm-outside-"));
    try {
      await writeFile(join(outside, "x.js"), '// @type sfx\nthrow new Error("it ran")');
      await symlink(join(outside, "x.js"), join(parent, "link.js"));
      for (const path of [join(outside, "x.js"), join(parent, "link.js")]) {
        const [result] = await checkScore(path);
        assert.match(result.detail, /Refusing to run a score outside this repo/);
      }
    } finally {
      await rm(outside, { recursive: true });
    }
  });

  /** Checks a copy after changing one file, with its new hash in report.json. */
  async function changed(name, from, file, change, sign = true) {
    const folder = join(parent, name.replaceAll(" ", "-")), path = join(folder, file);
    await cp(join(parent, from), folder, { recursive: true });
    let bytes;
    if (file.endsWith(".wav")) {
      const { left, right, sampleRate } = await readPcm(path);
      bytes = wav24({ left: change(left), right: change(right), sampleRate });
    } else {
      const data = JSON.parse(await readFile(path, "utf8"));
      change(data);
      bytes = JSON.stringify(data);
    }
    await writeFile(path, bytes);
    if (sign) {
      const report = JSON.parse(await readFile(join(folder, "report.json"), "utf8"));
      report.files[file] = createHash("sha256").update(bytes).digest("hex");
      await writeFile(join(folder, "report.json"), JSON.stringify(report));
    }
    return checkFolder(folder);
  }

  // A file changed by hand is never identical to a second export, so that check fails too.
  for (const [name, from, file, change, check, message] of [
    ["a hit 30 ms late", "good", "good-2.json", (facts) => (facts.hit += 30), "hit", /good-2: it says \d+ ms and the attack is at \d\.\d$/],
    ["a hit in an ambience", "good-loop", "good-loop-1.json", (facts) => (facts.hit = 500), "hit", /an ambience has no hit/],
    ["another version", "good", "good-1.json", (facts) => (facts.version = 2), "json", /its version is 2, not 1/],
    ["a hit left out", "good-loop", "good-loop-1.json", (facts) => delete facts.hit, "json", /its fields must be version, name/],
    ["another duration", "good", "good-1.json", (facts) => (facts.duration += 5), "json", /it says \d+ ms and the audio lasts \d+/],
    ["another loudness", "good", "good-1.json", (facts) => (facts.loudness.truePeakDb = -20), "json", /truePeakDb is -20 and the audio gives/],
    ["a public licence", "good", "good-3.json", (facts) => (facts.licence.origin = "CC0"), "licences", /good-3: its licence is not/],
  ]) test(`${name} fails ${check}`, async () => {
    const results = await changed(name, from, file, change);
    // without its hit, an ambience also fails to say that it has none
    assert.deepEqual(failed(results), [check, ...(name === "a hit left out" ? ["hit"] : []), "identical"], text(results));
    assert.match(reason(results, check), message);
  });

  test("a changed file that was not signed fails files", async () => {
    const results = await changed("not signed", "good", "good-1.wav", (side) => side.map((v) => v / 2), false);
    assert.deepEqual(failed(results), ["files"]);
    assert.match(reason(results, "files"), /good-1\.wav changed after it was exported/);
  });
});

describe("the JSON, version 1", () => {
  let folder;
  before(async () => {
    await mkdir(join(ROOT, ".cache"), { recursive: true });
    folder = await mkdtemp(join(ROOT, ".cache", "test-"));
  });
  after(() => rm(folder, { recursive: true }));
  const facts = async (file, name) => {
    await exportScore(file, join(folder, name));
    return JSON.parse(await readFile(join(folder, name, `${name}-1.json`), "utf8"));
  };

  test("the example in docs/sfx.md is the whole file of hit-soft-1", async () => {
    const example = (await readFile(join(ROOT, "docs/sfx.md"), "utf8")).match(/```json\n([^]*?)```/)[1];
    assert.deepEqual(JSON.parse(example), await facts(join(PACK, "hit-soft.js"), "hit-soft"));
  });

  test("it has every field, with null in an ambience instead of a missing hit", async () => {
    const json = await facts(score("good-loop"), "good-loop");
    assert.deepEqual(Object.keys(json), FIELDS);
    assert.deepEqual([json.version, json.unit, json.hit, json.hitIs, json.loop], [1, "ms", null, null, true]);
    assert.deepEqual(Object.keys(json.loudness), ["loudest100msLufs", "momentaryMaxLufs", "truePeakDb"]);
  });
});

describe("the general pack", { concurrency: 2 }, () => {
  test("it has its twelve effects", async () => {
    assert.deepEqual((await readdir(PACK)).sort(), NAMES.map((name) => `${name}.js`));
  });

  test("a low hit, a cut and a click are short and start at once, and a riser stops at its hit", async () => {
    const parent = await mkdtemp(join(ROOT, ".cache", "test-"));
    try {
      for (const [name, longest] of [["hit-low", 800], ["cut", 250], ["click", 120], ["riser", 2500]]) {
        await exportScore(join(PACK, `${name}.js`), join(parent, name));
        for (const i of [1, 2, 3]) {
          const audio = await readPcm(join(parent, name, `${name}-${i}.wav`)), { hit, duration } = JSON.parse(await readFile(join(parent, name, `${name}-${i}.json`), "utf8"));
          const at = (test) => audio.left.findIndex((v, k) => test(Math.max(Math.abs(v), Math.abs(audio.right[k])))) / 48;
          const top = Math.max(...[audio.left, audio.right].map((side) => side.reduce((most, v) => Math.max(most, Math.abs(v)), 0)));
          assert.ok(duration <= longest, `${name}-${i} lasts ${duration} ms`);
          assert.ok(at((v) => v > 0.001) < 10, `${name}-${i} starts with silence`);
          if (name === "riser") assert.ok(duration - hit <= 5, `${name}-${i} goes on ${duration - hit} ms after its hit`);
          else assert.ok(at((v) => v === top) < 10, `${name}-${i} has its peak at ${at((v) => v === top)} ms`);
        }
      }
    } finally {
      await rm(parent, { recursive: true });
    }
  });

  for (const name of NAMES) test(`${name} passes, and has three variants`, async () => {
    const results = await checkScore(join(PACK, `${name}.js`));
    assert.deepEqual(failed(results), [], text(results));
    assert.match(reason(results, "files"), /^3 variants/);
  });
});

describe("the guardian pack", { concurrency: 2 }, () => {
  const pack = join(ROOT, "scores/sfx/guardian");
  // the longest that each one may last, in ms, and what its hit is
  const asked = {
    "air-out": [1200, "attack"], "earth-weight": [900, "attack"], "electric-hum": [400, "end"], "far-breath": [2500, "attack"],
    "fibre-rub": [450, "attack"], "short-gust": [1000, "loudest"], "strand-snap": [150, "attack"], "wood-creak": [900, "attack"],
  };
  let parent;
  before(async () => {
    await mkdir(join(ROOT, ".cache"), { recursive: true });
    parent = await mkdtemp(join(ROOT, ".cache", "test-"));
  });
  after(() => rm(parent, { recursive: true }));

  test("it has its eight effects", async () => {
    assert.deepEqual((await readdir(pack)).sort(), Object.keys(asked).map((name) => `${name}.js`));
  });

  for (const [name, [longest, hitIs]] of Object.entries(asked)) test(`${name} passes, has three variants and is as short as it was asked`, async () => {
    const out = join(parent, name);
    await exportScore(join(pack, `${name}.js`), out);
    const results = await checkFolder(out);
    assert.deepEqual(failed(results), [], text(results));
    assert.match(reason(results, "files"), /^3 variants/);
    for (const i of [1, 2, 3]) {
      const facts = JSON.parse(await readFile(join(out, `${name}-${i}.json`), "utf8"));
      assert.equal(facts.hitIs, hitIs);
      assert.ok(facts.duration <= longest, `${name}-${i} lasts ${facts.duration} ms`);
      if (hitIs === "end") assert.ok(facts.duration - facts.hit <= 5, `${name}-${i} goes on after its hit`);
    }
  });
});
