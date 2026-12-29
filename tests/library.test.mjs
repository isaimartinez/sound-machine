import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { scoreHits } from "../src/beats.mjs";
import { lacks } from "../src/catalogue.mjs";
import { compileSource, recordings, render, soundList } from "../src/engines/walzer.mjs";
import { build, inside, library, problem } from "../src/library.mjs";
import { checkFinal, loadAssets } from "../src/licenses.mjs";
import approved from "../library/approved.json" with { type: "json" };

const score = (tracks, bars = 4) => compileSource(`import { note, song, sound } from "walzerjs";\nexport default song({ bpm: 120, bars: ${bars}, loop: false }, { ${tracks} });`);
const take = (name, i) => ({ url: `library:${name}/${i}`, format: "library" });
const made = async (source) => build(source, Object.fromEntries((await recordings({ a: source })).map(({ name, path }) => [name, path])));

test("a sound of ours never has the name of one of Walzer's", async () => {
  const theirs = new Set((await soundList()).map(({ name }) => name));
  for (const name of Object.keys(await library())) assert.ok(!theirs.has(name), name);
});

test("a name plays another take at each hit, always the same ones, and a number fixes the take", async () => {
  const takes = async () => (await score(`a: sound("hat_air*8"), b: sound("hat_air:2*4")`)).score.events.map((e) => [e.track, e.src.sample]);
  const list = await takes(), of = (track) => list.filter(([t]) => t === track).map(([, sample]) => sample);
  assert.deepEqual(list, await takes());
  assert.equal(new Set(of(1)).size, 1);
  assert.equal(of(1)[0], "library/hat/hat_air/2");
  assert.ok(new Set(of(0)).size > 2);
});
test("two hits of a name in a row are never the same take", async () => {
  const list = (await score(`a: sound("hat_air*16")`, 8)).score.events.sort((a, b) => a.t - b.t).map((e) => e.src.sample);
  assert.equal(list.length, 128);
  list.slice(1).forEach((sample, i) => assert.notEqual(sample, list[i]));
});

test("a take is the same audio every time, clean, and different from the other takes", async () => {
  for (const [name, { takes }] of Object.entries(await library())) {
    const [one, again, two] = [await made(take(name, 1)), await made(take(name, 1)), takes.length > 1 && await made(take(name, 2))];
    assert.deepEqual(one, again, name);
    assert.ok([one.left, one.right].every((side) => side.every((v) => Number.isFinite(v) && Math.abs(v) <= 1) && side.at(-1) === 0), name);
    if (two) assert.notDeepEqual(one.left, two.left, `${name}: takes 1 and 2`);
  }
});

test("every recording inside the library is in assets.json as final", async () => {
  const assets = await loadAssets();
  for (const [name, { takes }] of Object.entries(await library()))
    for (const i of takes.keys()) checkFinal(await recordings(await inside(take(name, i + 1))), assets);
});
test("a recording inside one of our sounds goes through the licence gate", async () => {
  const { sources } = await score(`a: sound("clap_wide")`), files = await recordings(sources), assets = await loadAssets();
  assert.ok(files.length > 2);
  assert.equal(checkFinal(files, assets).length, files.length);
  assert.throws(() => checkFinal(files, assets.filter(({ sha256 }) => sha256 !== files[0].sha256)), /is not in assets\.json/);
});

test("our kicks move what ducks under them", async () => {
  const pad = `note("c3").sound("sine").gain(0.5).duck(0.9, 0.2)`, level = ({ left }, from, to) => Math.sqrt(left.slice(from, to).reduce((sum, v) => sum + v * v, 0) / (to - from));
  const quiet = await render(await score(`a: ${pad}, kick: sound("~ kick_long ~ ~").gain(0)`, 1)), free = await render(await score(`a: ${pad}`, 1));
  assert.ok(level(quiet, 24500, 27000) < 0.7 * level(free, 24500, 27000));
});
test("our kicks and snares are hits of the beat file", async () => {
  const compiled = await score(`a: sound("kick_tight ~ kick_tight ~"), b: sound("~ snare_crack ~ clap_wide"), c: sound("hat_air*4")`, 1);
  const { kick, snare } = scoreHits(compiled.score);
  assert.deepEqual([kick, snare].map((list) => list.map(({ time }) => time)), [[0, 1000], [500, 1500]]);
});

test("what is wrong with a sound is said when the library is read", () => {
  const layer = { from: "x" };
  assert.match(problem("kick", { group: "kick", takes: [[layer]] }), /low line/);
  assert.match(problem("big_kick", { group: "kick", takes: [[layer]] }), /starts with kick_/);
  assert.match(problem("kick_x", { group: "snare", takes: [[layer]] }), /starts with kick_/);
  assert.match(problem("snare_x", { group: "snare", takes: [[]] }), /empty/);
  assert.match(problem("snare_x", { group: "snare", takes: [[{ from: "x", loud: 3 }]] }), /loud/);
  assert.match(problem("snare_x", { group: "snare", takes: [[{ gain: 3 }]] }), /one of them/);
  assert.equal(problem("snare_x", { group: "snare", takes: [[layer]] }), undefined);
});

test("the catalogue says what a sound lacks as a fact", () => {
  const fine = { top: 18000, width: -3, cut: false, peak: -1 };
  assert.deepEqual(lacks(fine, { group: "hat", takes: 4, rate: 48000 }), []);
  assert.deepEqual(lacks({ ...fine, top: 9000, width: null, cut: true, peak: -20 }, { group: "hat", takes: 1, rate: 48000 }),
    ["nothing over 12 kHz", "mono", "the file ends while it sounds", "quiet file: peak -20 dB", "one recording"]);
  assert.deepEqual(lacks({ ...fine, top: 300 }, { group: "kick", takes: 4, rate: 48000 }), []);
  assert.deepEqual(lacks(null, { group: "hat" }), ["silent"]);
});
test("the approved scores are there", async () => {
  for (const name of approved.scores) await access(fileURLToPath(new URL(`../scores/${name}`, import.meta.url)));
});
