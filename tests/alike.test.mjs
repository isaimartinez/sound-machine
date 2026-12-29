import assert from "node:assert/strict";
import { test } from "node:test";
import { alike, attack, differences, distance, hitProfiles, profile, rank, toText } from "../src/alike.mjs";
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
  const { answer, results } = await alike(moved, "clap");
  assert.equal(answer, "close");
  assert.match(results[0].call, /^clap_wide:/);
});
test("a part of a longer file is asked for in seconds", async () => {
  const long = change(clap, (side) => [...noise(randomFrom(1), 1).map((v) => v * 0.3), ...side, ...new Float32Array(RATE)]);
  assert.equal((await alike(long, "clap", { from: 1, to: 1.4 })).results[0].call, "clap_wide:1");
});
test("when nothing is close it says so, and what is missing", async () => {
  const tone = change(clap, (side) => side.map((_, i) => Math.sin((2 * Math.PI * 300 * i) / RATE) * 0.5));
  const found = await alike(tone, "clap");
  assert.equal(found.answer, "nothing close");
  assert.match(toText(found), /^NOTHING CLOSE\./);
  assert.match(toText(found), /What is missing:\n  a clap with its centre at/);
});
test("another sound of ours is not given as if it were the one that was taken out", async () => {
  const { answer, results } = await alike(clap, "clap", { leave: ({ name }) => name === "clap_wide" });
  assert.notEqual(answer, "close");
  assert.ok(results.every(({ call }) => !call.startsWith("clap_wide")));
});
test("the takes of a sound are one line", async () => {
  const names = (await alike(clap, "clap", { count: 20 })).results.map(({ call }) => call.split(":")[0]).filter((name) => name.startsWith("clap_"));
  assert.equal(new Set(names).size, names.length);
});
test("an instrument is found by its sound on the note of the piece", async () => {
  const entry = (await instrumentList()).find(({ name }) => name === "bass_roller");
  const { results, answer, notes } = await alike(await render(await player(entry, "38", { bpm: 480, tail: 0.1 })), "bass");
  assert.equal(results[0].call, "bass_roller");
  assert.deepEqual([answer, notes.length], ["close", 1]);
});
test("the distance is the same both ways, and none to itself", () => {
  const [a, b] = [profile(clap), profile(claps.at(-1).audio)];
  assert.equal(distance(a, a), 0);
  assert.equal(distance(a, b), distance(b, a));
  assert.ok(distance(a, b) > 3);
  assert.equal(rank(a, [{ family: "x", ...b }, { family: "y", ...a }])[0].entry.family, "y");
});
test("the differences are said from our side", () => {
  const piece = { attack: 5, bright: 6000, air: -5, length: 200, width: -2 };
  assert.deepEqual(differences(piece, piece), []);
  assert.deepEqual(differences(piece, { attack: 60, bright: 3000, air: -12, length: 90, width: null }),
    ["ours is darker: 3000 Hz, and the piece 6000", "ours has 7 dB less air from 4 to 14 kHz", "ours is shorter: 90 ms, and the piece 200", "ours starts slower: it is whole after 60 ms, and the piece after 5", "ours is mono, and the piece is not"]);
});
test("a kind that does not exist, and silence, are errors", async () => {
  await assert.rejects(alike(clap, "banjo"), /not a kind/);
  await assert.rejects(alike(change(clap, (side) => side.map(() => 0)), "clap"), /nothing to hear/);
});
test("the hits are read once, and then from .cache", async () => {
  assert.equal((await hitProfiles("clap")).length, (await hitProfiles("clap")).length);
});
test("what was already sounding before a hit is not taken for part of it", async () => {
  const hum = Float32Array.from({ length: 2 * RATE }, (_, i) => 0.2 * Math.sin((2 * Math.PI * 700 * i) / RATE));
  const long = change(clap, (side) => hum.map((v, i) => v + (side[i - RATE] ?? 0)));
  const { answer, results } = await alike(long, "clap", { from: 1, to: 1.4 });
  assert.match(results[0].call, /^clap_wide:/);
  assert.equal(answer, "close");
});
test("a hit that is cut by the next one is compared only for as long as it sounds", () => {
  const short = { ...clap, left: clap.left.slice(0, 5000), right: clap.right.slice(0, 5000) };
  assert.ok(profile(short).whole === false && distance(profile(short), profile(clap)) < 2);
});
test("a sound that opens slowly is not taken for the same one whole at once", () => {
  const tone = (rise, fall = 0) => { const side = Float32Array.from({ length: RATE }, (_, i) => { const t = i / RATE; return 0.3 * Math.sin(2 * Math.PI * 440 * t) * (rise ? Math.min(1, t / rise) ** 2 : 1) * Math.exp(-fall * t); }); return profile({ left: side, right: side, sampleRate: RATE }); };
  const [slow, slower, atOnce, falls] = [tone(0.5), tone(0.7), tone(0), tone(0, 3)];
  assert.ok(distance(slow, atOnce) > 2 * distance(slow, slower));
  assert.ok(distance(slow, atOnce) > distance(slow, atOnce, 0, 0) + 1, "the start adds to the distance");
  assert.ok(distance(atOnce, falls) - distance(atOnce, falls, 0, 0) < 0.2, "two that are whole at once do not differ in their start");
});
test("something loud that comes later is not the start of a sound", () => {
  const side = (rise, bump) => Float32Array.from({ length: 2 * RATE }, (_, i) => { const t = i / RATE; return 0.1 * Math.sin(2 * Math.PI * 440 * t) * (rise ? Math.min(1, t / rise) : 1) * (bump && t > 1.8 ? 3 : 1); });
  const of = (...how) => attack({ left: side(...how), right: side(...how), sampleRate: RATE });
  assert.ok(of(0, true) < 15);
  assert.ok(of(0.5, false) > 250 && of(0.5, true) > 250);
});
