import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { compile, loadSamples } from "../src/engines/walzer.mjs";

test("a zither note never plays the tremolo that fills a gap in the map", async () => {
  const { score, sources } = await compile(fileURLToPath(new URL("fixtures/low-zither.js", import.meta.url)));
  assert.deepEqual(score.events.map(({ note, src }) => [note, src.sample, src.root]), [[59, "vcsl/dantranh/6", 61], [61, "vcsl/dantranh/6", 61]]);
  assert.deepEqual(Object.keys(sources), ["vcsl/dantranh/6"]);
  assert.match(sources["vcsl/dantranh/6"].url, /Normal\/C%233_mf_1\.wav$/);
});
test("the same when no other note brings the recording that replaces it", async () => {
  const { score, sources } = await compile(fileURLToPath(new URL("fixtures/low-zither-alone.js", import.meta.url)));
  assert.deepEqual(Object.keys(sources), Object.keys(score.assets));
  assert.match(sources["vcsl/dantranh/6"].url, /Normal\/C%233_mf_1\.wav$/);
});
test("a soundfont gives the audio of each range of notes, whole and never over full scale", async () => {
  const { sources } = await compile(fileURLToPath(new URL("fixtures/trumpet.js", import.meta.url)));
  const loaded = Object.values(await loadSamples(sources));
  assert.equal(loaded.length, 2);
  assert.notEqual(loaded[0].sha256, loaded[1].sha256);
  for (const { url, data, frames } of loaded) {
    assert.match(url, /#zone-\d$/);
    assert.ok(frames > 10000 && data.every((v) => Math.abs(v) <= 1));
  }
});
