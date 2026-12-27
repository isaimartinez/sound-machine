// The measures behind sm check, on waves whose answer is known.
import assert from "node:assert/strict";
import { test } from "node:test";
import { saturation, silences, stepAt } from "../src/audio.mjs";
import { compareClicks } from "../src/clicks.mjs";
import { fitStems, stemGroups } from "../src/stems.mjs";

const RATE = 48000;
const wave = (seconds, f) => {
  const side = Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => f(i / RATE));
  return { left: side, right: side.slice(), sampleRate: RATE };
};
const sine = (hz, level = 0.5) => (t) => level * Math.sin(2 * Math.PI * hz * t);

test("a clipped wave is flat at the top, and a clean one is not", () => {
  assert.ok(saturation(wave(1, (t) => Math.max(-0.7, Math.min(0.7, sine(100, 1)(t))))).flat > 50);
  assert.ok(saturation(wave(1, sine(997))).flat < 3);
});

test("silences are found with their start and end, and a dead side too", () => {
  const gap = wave(3, (t) => (t >= 1 && t < 2 ? 0 : sine(440)(t)));
  assert.deepEqual(silences(gap), [{ start: 1000, end: 2000, channel: "both" }]);
  assert.deepEqual(silences({ ...gap, right: new Float32Array(gap.left.length) }).map((s) => s.channel), ["both", "right"]);
  assert.deepEqual(silences(wave(1, () => 0)), [{ start: 0, end: 1000, channel: "both" }]);
  assert.deepEqual(silences(wave(1, sine(440))), []);
});

test("a wave that closes on itself has no step, and one that is cut does", () => {
  assert.ok(stepAt(wave(1, sine(100)), 0).step < 0.001);
  const cut = stepAt(wave(1.0025, sine(100)), 0); // a quarter of a turn too long
  assert.ok(cut.step > 0.4 && cut.ratio > 100, JSON.stringify(cut));
});

test("stems get one same gain, the one that brings them closest to the mix, and never clip", () => {
  const [a, b] = [wave(1, sine(100, 0.8)), wave(1, sine(300, 0.4))];
  const mix = { ...a, left: a.left.map((v, i) => (v + b.left[i]) / 2), right: a.right.map((v, i) => (v + b.right[i]) / 2) };
  const fit = fitStems(mix, { a, b });
  assert.equal(fit.gainDb, -6.02);
  assert.ok(fit.differenceDb < -100);
  const loud = wave(1, sine(100, 3));
  fitStems(wave(1, sine(100, 3)), { loud });
  assert.ok(Math.abs(Math.max(...loud.left) - 10 ** (-1 / 20)) < 1e-4);
});

const tracks = ["kick", "sub", "lead"];
test("a score declares which stem each track goes to", () =>
  assert.deepEqual(stemGroups("// @stems drums kick, melody lead sub", tracks), { drums: ["kick"], melody: ["lead", "sub"] }));

for (const [what, text, message] of [
  ["no stems", "", /does not say its stems/],
  ["a track left out", "// @stems drums kick, bass sub", /"lead" is in no stem/],
  ["a track in two stems", "// @stems drums kick, bass sub kick, melody lead", /"kick" is in drums and in bass/],
  ["a track that does not exist", "// @stems drums kick snare, bass sub, melody lead", /no track "snare"/],
  ["an unknown stem", "// @stems drums kick, voice lead, bass sub", /"voice" is not a stem/],
  ["a stem twice", "// @stems drums kick, drums sub, melody lead", /"drums" appears twice/],
  ["an empty stem", "// @stems drums kick sub lead, bass", /"bass" has no tracks/],
]) test(`a score with ${what} is refused`, () => assert.throws(() => stemGroups(text, tracks), message));

test("the click test tells a wrong file from a hit that sounds late", () => {
  const clicks = { kick: [0, 500, 1000], snare: [500] };
  const hits = (change = () => {}) => {
    const all = { kick: [0, 500, 1000].map((time) => ({ time, heard: time + 1 })), snare: [{ time: 500, heard: 500.2 }] };
    change(all);
    return all;
  };
  assert.deepEqual(compareClicks(clicks, hits()), { count: 4, worst: 1, slow: 0 });
  assert.equal(compareClicks(clicks, hits((h) => (h.kick[1].heard = 509))).slow, 1); // a muffled kick
  assert.match(compareClicks(clicks, hits((h) => (h.kick[1].heard = 517))).problem, /kick 2, at 500 ms, is heard 17\.0 ms after/);
  assert.match(compareClicks(clicks, hits((h) => (h.kick[1].heard = 497))).problem, /is heard -3\.0 ms after/);
  assert.match(compareClicks(clicks, hits((h) => (h.kick[2] = { time: 1005, heard: 1006 }))).problem, /puts kick 3 at 1000 ms and the score at 1005/);
  assert.match(compareClicks(clicks, hits((h) => h.snare.pop())).problem, /1 snare hits and the score has 0/);
  assert.match(compareClicks(clicks, hits((h) => (h.snare[0].heard = NaN))).problem, /snare 1 of the score makes no sound/);
});
