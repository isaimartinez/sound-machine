// The page and the parts of a remake. The checks against the song are in tests/test_remake.py.
import assert from "node:assert/strict";
import { test } from "node:test";
import { gateOf, limit, ourRows, spoken, theirRows } from "../src/remake.mjs";

const row = (name, group, more) => ({ name, group, kind: "split", share_db: -6, faint: false, hits: [{ t: 0.5, d: 1, note: 60, force: 1 }], file: `row-${name}.wav`, ...more });
const found = { seconds: 17, bpm: 120, bar: 2, first: 0.5, problems: [], quality: { codec: "mp3", kbps: 320, faults: [] }, harmony: { key: "C minor", sure: true, runner_up: "Eb major" }, sections: [{ name: "full", from: 0, to: 17 }], chords: [],
  rows: [row("kick", "drums"), row("snare", "drums"), row("hats", "drums"), row("vocals", "voice"), row("tune", "rest"), row("back", "rest"), row("air", "rest")] };
const sung = { bars: [[3, 4]], main: [{ t: 0.5, d: 1, note: 60, force: 1 }], second: [{ t: 4.5, d: 1, note: 64, force: 1 }] };
const song = { bar: 2, seconds: 16, tracks: ["kick", "clap", "line", "pad", "synth", "hiss"].map((name) => ({ name, hits: [0, 4, 8].map((t) => ({ t, d: 1, note: 60, force: 1 })) })) };
const rows = { kick: ["kick"], hats: ["clap"], tune: [{ name: "line", bars: [[1, 2]] }], back: ["pad", { name: "line", bars: [[3, 8]] }], vocals: ["synth"] };

test("small rows go with their neighbour, and a second voice gets a row of its own", () => {
  const names = (tracks) => tracks.map(({ name }) => name);
  assert.deepEqual(names(theirRows("ref-1", found, sung).tracks), ["kick", "hats", "vocals", "voice2", "tune", "back"]);
  assert.deepEqual(names(theirRows("ref-1", found, null).tracks), ["kick", "hats", "vocals", "tune", "back"]);
});

test("ours has the rows of the song, and the two voices of the original beside the synth", () => {
  const ours = ourRows(theirRows("ref-1", found, sung), song, rows, found, sung, ["hiss"]);
  assert.deepEqual(ours.map(({ name }) => name), ["kick", "hats", "vocals", "voice2", "synth", "tune", "back"]);
  assert.equal(ours.find(({ name }) => name === "voice2").hits[0].t, 4, "on our bars, not on those of the file");
  assert.deepEqual(ours.filter(({ off }) => off).map(({ name }) => name), ["synth"], "the original voice sings the same, so only the synth starts off");
  assert.ok(ourRows(theirRows("ref-1", found, null), song, rows, found, null, ["hiss"]).every(({ off }) => !off), "without the original voice, the synth is the only one that sings");
});

test("a voice that talks has no notes, and what is ours in its row stays on behind it", () => {
  const talk = spoken({ bars: [[3, 4]], main: [{ t: 0.5, d: 0.5, note: 60, force: 0.4 }, { t: 1.1, d: 0.4, note: 67, force: 1 }, { t: 3, d: 1, note: 62, force: 1 }], second: sung.second });
  assert.deepEqual(talk.main, [{ t: 0.5, d: 1, force: 1 }, { t: 3, d: 1, force: 1 }]);
  const theirs = theirRows("ref-1", found, talk), ours = ourRows(theirs, song, rows, found, talk, ["hiss"]);
  assert.ok(theirs.tracks.filter(({ group }) => group === "voice").every(({ hits }) => hits.every(({ note }) => note === undefined)));
  assert.deepEqual(ours.map(({ name }) => name), ["kick", "hats", "vocals", "voice2", "behind", "tune", "back"]);
  assert.ok(ours.every(({ off }) => !off));
});

test("a component can be in one row in some bars and in another in the rest", () => {
  const ours = ourRows(theirRows("ref-1", found, null), song, rows, found, null, ["hiss"]), at = (name) => ours.find((one) => one.name === name).hits.map(({ t }) => t);
  assert.deepEqual(at("tune"), [0]);
  assert.deepEqual(at("back"), [0, 4, 4, 8, 8]);
});

test("a component without a row, or a row that does not exist, is an error and not a silent loss", () => {
  const make = (list, off) => () => ourRows(theirRows("ref-1", found, null), song, list, found, null, off);
  assert.throws(make(rows), /could switch them off: hiss/);
  assert.throws(make({ ...rows, kick: ["kik"] }, ["hiss"]), /score does not have: kick: kik/);
  assert.throws(make({ ...rows, second: ["pad"] }, ["hiss"]), /no row called second/);
});

test("the gate opens only in its bars, without a click", () => {
  const gate = gateOf([[2, 2]], 1, 300, 100, 10);
  assert.deepEqual([gate[50], gate[150], gate[250]], [0, 1, 0]);
  for (let i = 1; i < 300; i++) assert.ok(Math.abs(gate[i] - gate[i - 1]) <= 0.11);
  assert.ok(gateOf(undefined, 1, 5).every((v) => v === 1));
});

test("the limiter turns down the peak and leaves the rest as it was", () => {
  const make = () => Float32Array.from({ length: 48000 }, (_, i) => (i === 24000 ? 1.9 : 0.5)), audio = { left: make(), right: make() };
  assert.ok(Math.abs(limit(audio, 0.95) - 0.5) < 1e-6);
  assert.ok(audio.left.every((v) => v <= 0.9501));
  assert.equal(audio.left[20000], 0.5);
  assert.ok(audio.left[47999] > 0.49);
});
