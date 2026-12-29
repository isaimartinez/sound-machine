// A page must not go down when one component is switched off: the owner heard it as a voice that took the body of the song with it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ceiling, evenGain, takeAway } from "../src/level.mjs";

const RATE = 8000, SECONDS = 12, frames = RATE * SECONDS;
const tone = (hz, level) => Float32Array.from({ length: frames }, (_, i) => level(i / RATE) * Math.sin((2 * Math.PI * hz * i) / RATE));
const db = (list, from, to) => { let sum = 0; for (let i = from * RATE; i < to * RATE; i++) sum += list[i] ** 2; return 10 * Math.log10(sum / ((to - from) * RATE)); };
const times = (list, gain) => list.map((v, i) => v * gain[i]);

test("the sum is as loud as the mix in each part of the song, not only on average", () => {
  const sum = tone(200, () => 0.3), mix = tone(200, (t) => (t < 6 ? 0.45 : 0.24)); // the mix goes up and then down against its parts
  const now = times(sum, evenGain({ left: mix, right: mix }, sum, RATE));
  for (const [from, to] of [[1, 5], [7, 11]]) assert.ok(Math.abs(db(now, from, to) - db(mix, from, to)) < 0.2);
});

test("a part is taken out of the mix, at the level that the compressor gave it, and where it is silent nothing changes", () => {
  const rest = tone(200, () => 0.3), part = tone(700, (t) => (t < 6 ? 0 : 0.2)), sum = rest.map((v, i) => v + part[i]), squeezed = (t) => (t < 6 ? 0.9 : 0.6);
  const mix = sum.map((v, i) => v * squeezed(i / RATE)), stereo = (list) => ({ left: list.slice(), right: list.slice() });
  const { left } = takeAway(stereo(mix), stereo(sum), stereo(part), RATE);
  assert.deepEqual(left.slice(0, 6 * RATE), mix.slice(0, 6 * RATE));
  const wrong = left.map((v, i) => v - rest[i] * squeezed(i / RATE));
  assert.ok(db(wrong, 7, 11) < db(part, 7, 11) - 30);
});

test("a few peaks do not turn the whole song down", () => {
  const sum = tone(200, () => 0.3), mix = sum.slice();
  sum[5 * RATE] = 4;
  const now = times(sum, evenGain({ left: mix, right: mix }, sum, RATE));
  assert.ok(Math.abs(db(now, 7, 11) - db(mix, 7, 11)) < 0.1);
  assert.ok(now.every((v) => Math.abs(v) <= 0.951));
});

test("the gain is one for all the components, slow, and does not lift silence", () => {
  const sum = tone(200, (t) => (t < 6 ? 0.3 : 0.00001)), gain = evenGain({ left: tone(200, (t) => (t < 6 ? 0.3 : 0)), right: tone(200, (t) => (t < 6 ? 0.3 : 0)) }, sum, RATE);
  assert.ok(gain.every((v) => v <= 1.05 && v >= 0.45));
  for (let i = 1; i < frames; i++) assert.ok(Math.abs(gain[i] - gain[i - 1]) < 0.001);
});

test("the ceiling is already down when the peak comes", () => {
  const gain = ceiling((i) => (i === 4000 ? 2 : 0.1), 8000, 1, RATE);
  assert.equal(gain[4000], 0.5);
  assert.equal(gain[3999], 0.5);
  assert.equal(gain[3000], 1);
  assert.ok(gain[7999] > 0.99);
});
