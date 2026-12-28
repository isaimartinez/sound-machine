// Beds: how their notes are arranged for a length and an intensity, and how their loop is closed.
import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { arrange, bedShape, busiestLine, fadeOut, intensityAt, loopOf, parseIntensity } from "../src/bed.mjs";
import { validateBeats } from "../src/beats.mjs";
import { BED } from "../src/check-bed.mjs";
import { compile, recordings, render, renderApart } from "../src/engines/walzer.mjs";
import { checkFinal, loadAssets } from "../src/licenses.mjs";
import { voiceBand } from "../src/voice.mjs";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
let good, starter;
before(async () => { [good, starter] = await Promise.all([compile(at("broken-beds/good.js")), compile(at("../src/templates/bed.js"))]); });
const fixed = (value) => [[0, value]];
const names = ({ compiled }, from, to) =>
  [...new Set(compiled.score.events.filter((e) => e.t >= from - 1e-6 && e.t < to - 1e-6).map((e) => compiled.score.tracks[e.track].name))].sort();

test("an intensity is one number, or points in time with straight lines between them", () => {
  assert.deepEqual(parseIntensity("0.6"), [[0, 0.6]]);
  const points = parseIntensity("10:0.2, 20:1");
  assert.deepEqual(points, [[10, 0.2], [20, 1]]);
  assert.deepEqual([0, 10, 15, 20, 99].map((t) => +intensityAt(points, t).toFixed(9)), [0.2, 0.2, 0.6, 1, 1]);
  for (const [text, message] of [["loud", /cannot read/], ["", /cannot read/], ["-1", /cannot read/], ["1.5", /goes over 1/], ["0:0.2,10", /cannot read/], ["5:0,5:1", /must go up/]])
    assert.throws(() => parseIntensity(text), message, text);
});

test("any length is exact, and the final chord rings from half a bar to a bar and a half", () => {
  for (const compiled of [good, starter]) {
    const { bar, body } = bedShape(compiled);
    for (const seconds of [1.5 * bar, 4.001, 7, 10, 12.34, 29.97, 30, 33.333, 60, 61.7, 600, 1800]) {
      const { compiled: { score, frames }, beats, bars, startBar, line } = arrange(compiled, { seconds, intensity: fixed(0.8) });
      assert.equal(frames, Math.round(seconds * 48000));
      assert.equal(beats.duration, Math.round(seconds * 1000));
      assert.deepEqual(validateBeats(beats), []);
      const ring = (seconds - line) / bar;
      assert.ok(ring > 0.499 && ring < 1.501, `${seconds} s: ${ring} bars`);
      assert.equal((startBar + bars) % body, 0); // the bar before the chord is always the last of the body
      assert.equal(beats.sections[1].start, Math.round(line * 1000));
      assert.ok(beats.bars.includes(beats.sections[1].start));
      assert.ok(score.events.every((e) => e.t >= 0 && e.t < seconds && e.d > 0));
      assert.ok(score.events.some((e) => Math.abs(e.t - line) < 1e-6));
    }
  }
});

test("a length that is too short or too long is refused, and so is a change after the end", () => {
  const with_ = (seconds, intensity = fixed(0.5)) => () => arrange(starter, { seconds, intensity });
  assert.throws(with_(3.9), /can last from 4 to 1800 seconds, not 3\.9/);
  assert.throws(with_(1801), /can last from/);
  assert.throws(with_(NaN), /can last from/);
  assert.throws(with_(10, [[0, 0], [11, 1]]), /changes at second 11, after the end/);
});

test("the notes of the body are the ones of the score, in every pass", () => {
  const { compiled: { score } } = arrange(good, { seconds: 14, intensity: fixed(1) }); // 6 bars: three passes
  const pass = (n) => score.events.filter((e) => e.t >= n * 4 - 1e-6 && e.t < (n + 1) * 4 - 1e-6).map((e) => [e.track, +(e.t - n * 4).toFixed(5), e.note, +e.d.toFixed(5)].join());
  assert.deepEqual(pass(0), good.score.events.filter((e) => e.t < 4 - 1e-6).map((e) => [e.track, +e.t.toFixed(5), e.note, +e.d.toFixed(5)].join()));
  assert.deepEqual(pass(1), pass(0));
  assert.deepEqual(pass(2), pass(0));
});

test("a bed that starts in the middle of a held chord plays the rest of it", () => {
  const { compiled: { score }, startBar } = arrange(starter, { seconds: 10, intensity: fixed(0) }); // 3 bars, from bar 5
  assert.equal(startBar, 5);
  const bar = 240 / 90, first = score.events.filter((e) => e.t === 0);
  assert.deepEqual(first.filter((e) => e.track === 0).map((e) => e.note), [41, 48, 57, 64]); // F, which began at bar 4
  for (const e of first) assert.ok(Math.abs(e.d - bar) < 1e-4);
});

test("intensity decides which layers play, not how loud they are", () => {
  const played = [0, 0.39, 0.4, 0.69, 0.7, 1].map((value) => names(arrange(good, { seconds: 10, intensity: fixed(value) }), 0, 8));
  assert.deepEqual(played, [["pad"], ["pad"], ["low", "pad"], ["low", "pad"], ["high", "kick", "low", "pad"], ["high", "kick", "low", "pad"]]);
  const quiet = arrange(good, { seconds: 10, intensity: fixed(0) }), full = arrange(good, { seconds: 10, intensity: fixed(1) });
  const pad = ({ compiled }) => compiled.score.events.filter((e) => e.track === 0);
  assert.deepEqual(pad(quiet), pad(full));
  assert.ok(full.compiled.score.tracks.every((track) => track.intensity === undefined)); // the engine must not turn them down too
  assert.deepEqual(quiet.beats.hits.kick, []); // a kick that does not play is not in beats.json
  assert.equal(full.beats.hits.kick.length, 8);
});

test("a rising intensity brings the layers in on bar lines, in order, and beats.json lists them", () => {
  const rising = arrange(good, { seconds: 22, intensity: [[4, 0], [16, 1]] }); // bars of 2 s, chord at 20
  const added = Array.from({ length: 10 }, (_, b) => names(rising, b * 2, b * 2 + 2).length);
  assert.deepEqual(added, [1, 1, 1, 1, 2, 2, 4, 4, 4, 4]); // 0.4 in the middle of bar 4, 0.7 in that of bar 6
  assert.deepEqual(rising.beats.changes, [8000, 12000, 20000]);
  assert.equal(rising.beats.hits.kick[0], 12000);
});

test("a held note stops with its layer and starts with it", () => {
  const compiled = structuredClone({ program: { bpm: good.program.bpm, source: good.program.source }, score: good.score });
  const held = compiled.score.events.find((e) => compiled.score.tracks[e.track].name === "high");
  Object.assign(held, { t: 0, d: 4 });
  compiled.score.events = [held, ...compiled.score.events.filter((e) => compiled.score.tracks[e.track].name === "pad")];
  const spans = (intensity) => arrange(compiled, { seconds: 10, intensity }).compiled.score.events.filter((e) => e.track === held.track).map((e) => [e.t, e.d]);
  assert.deepEqual(spans(fixed(1)), [[0, 4], [4, 4]]);
  assert.deepEqual(spans([[2, 1], [2.1, 0]]), [[0, 2]]);
  assert.deepEqual(spans([[2, 0], [2.1, 1]]), [[2, 2], [4, 4]]);
});

test("the final ring reaches silence at the last sample and leaves the music before it alone", () => {
  const audio = { left: new Float32Array(48000).fill(1), right: new Float32Array(48000).fill(-1) };
  fadeOut(audio, 0.5);
  assert.ok(audio.left.subarray(0, 24000).every((v) => v === 1));
  assert.ok(Math.abs(audio.left[47999]) < 1e-9 && Math.abs(audio.right[47999]) < 1e-9);
  assert.ok(audio.left.every((v, i) => !i || v <= audio.left[i - 1]));
});

test("after the last sample of the loop comes its first one: the next pass is the same", async () => {
  const loop = loopOf(good, 1), size = 4 * 48000;
  const { left, right } = await render({ ...loop, frames: size * 2 }); // two passes in a row
  let worst = 0;
  for (const side of [left, right]) for (let i = 0; i < size; i++) worst = Math.max(worst, Math.abs(side[i] - side[size + i]));
  assert.ok(worst < 1e-6, `${worst}`);
  const cold = await render({ ...loop, score: { ...loop.score, loop: false }, frames: size }); // nothing before it: no ring at the start
  assert.ok(Math.abs(left[0]) > 100 * Math.abs(cold.left[0]), `${left[0]} ${cold.left[0]}`);
});

test("a score with random but fixed values can be rendered apart, whole program included", async () => {
  const program = { ...good.program, tracks: [{ accent: () => 1 }] }; // what .humanize() and rand leave in it
  const { left } = await renderApart({ ...loopOf(good, 0), program, frames: 480 });
  assert.equal(left.length, 480);
});

test("the voice band is measured against loudness, so more bass does not hide it", () => {
  const tone = (list) => {
    const side = Float32Array.from({ length: 96000 }, (_, i) => list.reduce((sum, [hertz, gain]) => sum + gain * Math.sin((2 * Math.PI * hertz * i) / 48000), 0));
    return { left: side, right: side };
  };
  const inside = voiceBand(tone([[2000, 0.1]])), outside = voiceBand(tone([[300, 0.1]])), above = voiceBand(tone([[9000, 0.1]]));
  assert.ok(inside.usual > -5 && outside.usual < -35 && above.usual < -20, `${inside.usual} ${outside.usual} ${above.usual}`);
  const both = voiceBand(tone([[300, 0.1], [2000, 0.02]])), bassy = voiceBand(tone([[300, 0.1], [2000, 0.02], [40, 0.1]]));
  assert.ok(both.usual - bassy.usual < 1.5, `${both.usual} ${bassy.usual}`);
  assert.ok(Math.abs(voiceBand(tone([[1000, 0.1]])).lufs - -20) < 0.3); // BS.1770: a full sine of 1 kHz on both sides is 0 LUFS
});

test("every bed in scores/beds fits odd lengths, has layers, no fast line and only registered recordings", async () => {
  const assets = await loadAssets();
  for (const file of await readdir(new URL("../scores/beds/", import.meta.url))) {
    const compiled = await compile(at(`../scores/beds/${file}`));
    assert.ok(bedShape(compiled).levels.length > 2, file);
    assert.ok(busiestLine(compiled).moves <= BED.moves, file);
    for (const seconds of [15.5, 47.3]) assert.deepEqual(validateBeats(arrange(compiled, { seconds, intensity: [[0, 0.2], [seconds, 1]] }).beats), [], file);
    checkFinal(await recordings(compiled.sources), assets);
  }
});
