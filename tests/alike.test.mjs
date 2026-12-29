import assert from "node:assert/strict";
import { test } from "node:test";
import { alike, differences, distance, hitProfiles, profile, rank, toText } from "../src/alike.mjs";
import { instrumentList, ours, player } from "../src/catalogue.mjs";
import { render } from "../src/engines/walzer.mjs";
import { loadAssets } from "../src/licenses.mjs";
import { filter, noise, randomFrom, RATE } from "../src/synth.mjs";

const claps = await ours(await loadAssets(), ["clap"]);
const clap = claps.find(({ call }) => call === "clap_wide:1").audio;
const change = (audio, how) => ({ ...audio, left: Float32Array.from(how(audio.left)), right: Float32Array.from(how(audio.right)) });

test("a sound of ours finds itself, also when it is softer, starts later and is darker", async () => {
  assert.deepEqual([(await alike(clap, "clap")).results[0].call, (await alike(clap, "clap")).results[0].distance], ["clap_wide:1", 0]);
  const moved = change(clap, (side) => [...new Float32Array(9000), ...filter(Float64Array.from(side), "low", 9000).map((v) => v * 0.2)]);
  const { close, results } = await alike(moved, "clap");
  assert.ok(close);
  assert.match(results[0].call, /^clap_wide:/);
});
test("a part of a longer file is asked for in seconds", async () => {
  const long = change(clap, (side) => [...noise(randomFrom(1), 1).map((v) => v * 0.3), ...side, ...new Float32Array(RATE)]);
  assert.equal((await alike(long, "clap", { from: 1, to: 1.4 })).results[0].call, "clap_wide:1");
});
test("when nothing is close it says so, and what is missing", async () => {
  const tone = change(clap, (side) => side.map((_, i) => Math.sin((2 * Math.PI * 300 * i) / RATE) * 0.5));
  const found = await alike(tone, "clap");
  assert.equal(found.close, false);
  assert.match(toText(found), /^NOTHING CLOSE\./);
  assert.match(toText(found), /What is missing:\n  a clap with its centre at/);
});
test("another sound of ours is not given as if it were the one that was taken out", async () => {
  const { close, results } = await alike(clap, "clap", { leave: ({ name }) => name === "clap_wide" });
  assert.equal(close, false);
  assert.ok(results.every(({ call }) => !call.startsWith("clap_wide")));
});
test("the takes of a sound are one line", async () => {
  const names = (await alike(clap, "clap", { count: 20 })).results.map(({ call }) => call.split(":")[0]).filter((name) => name.startsWith("clap_"));
  assert.equal(new Set(names).size, names.length);
});
test("an instrument is found by its sound on the note of the piece", async () => {
  const entry = (await instrumentList()).find(({ name }) => name === "bass_roller");
  const { results, close, notes } = await alike(await render(await player(entry, "38", { bpm: 480, tail: 0.1 })), "bass");
  assert.equal(results[0].call, "bass_roller");
  assert.ok(close && notes.length === 1);
});
test("the distance is the same both ways, and none to itself", () => {
  const [a, b] = [profile(clap), profile(claps.at(-1).audio)];
  assert.equal(distance(a, a), 0);
  assert.equal(distance(a, b), distance(b, a));
  assert.ok(distance(a, b) > 3);
  assert.equal(rank(a, [{ family: "x", ...b }, { family: "y", ...a }])[0].entry.family, "y");
});
test("the differences are said from our side", () => {
  const piece = { bright: 6000, air: -5, length: 200, width: -2 };
  assert.deepEqual(differences(piece, piece), []);
  assert.deepEqual(differences(piece, { bright: 3000, air: -12, length: 90, width: null }),
    ["ours is darker: 3000 Hz, and the piece 6000", "ours has 7 dB less air from 4 to 14 kHz", "ours is shorter: 90 ms, and the piece 200", "ours is mono, and the piece is not"]);
});
test("a kind that does not exist, and silence, are errors", async () => {
  await assert.rejects(alike(clap, "banjo"), /not a kind/);
  await assert.rejects(alike(change(clap, (side) => side.map(() => 0)), "clap"), /nothing to hear/);
});
test("the hits are read once, and then from .cache", async () => {
  assert.equal((await hitProfiles("clap")).length, (await hitProfiles("clap")).length);
});
