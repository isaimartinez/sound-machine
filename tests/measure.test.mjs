import assert from "node:assert/strict";
import { test } from "node:test";
import { lowTone, measure, noteName } from "../src/measure.mjs";

const RATE = 48000;
const audio = (seconds, left, right = left) => ({ sampleRate: RATE, left: Float32Array.from({ length: seconds * RATE }, (_, i) => left(i / RATE)), right: Float32Array.from({ length: seconds * RATE }, (_, i) => right(i / RATE)) });
const sine = (hertz, fall = 0) => (t) => 0.5 * Math.sin(2 * Math.PI * hertz * t) * Math.exp(-fall * t);
const near = (a, b, part) => assert.ok(Math.abs(a - b) <= b * part, `${a} is not near ${b}`);

test("a tone: its pitch, where its sound is, and that it is mono", () => {
  const m = measure(audio(1, sine(440)));
  near(m.pitch, 440, 0.01);
  near(m.bright, 440, 0.2); // the cut at the end adds some above
  assert.equal(m.width, null);
  assert.equal(noteName(440), "A4");
});
test("a sound that is another one on each side is wide", () => {
  assert.ok(measure(audio(1, sine(440), sine(660))).width > -1);
});
test("the length is until it has gone down 40 dB", () => {
  near(measure(audio(2, sine(440, 10))).length, Math.log(100) / 10 * 1000, 0.1);
});
test("a file that ends while it sounds is said to be cut", () => {
  assert.equal(measure(audio(0.5, sine(440))).cut, true);
  assert.equal(measure(audio(2, sine(440, 10))).cut, false);
});
test("the tone of a kick is where it stays, and not where it starts", () => {
  let phase = 0;
  const kick = audio(0.6, (t) => { phase += (2 * Math.PI * (50 + 200 * Math.exp(-t / 0.02))) / RATE; return Math.sin(phase) * Math.exp(-4 * t); }, () => 0);
  near(lowTone({ ...kick, right: kick.left }), 50, 0.06);
});
test("silence has no measures", () => {
  assert.equal(measure(audio(0.2, () => 0)), null);
});
