import assert from "node:assert/strict";
import { test } from "node:test";
import known from "../library/voices.json" with { type: "json" };
import { instruments } from "../src/instruments.mjs";
import { measure } from "../src/measure.mjs";
import { sing, voices } from "../src/voices.mjs";

const here = await voices(), skip = here.length ? false : "the vowels or demucs are not on this machine";

test("each vowel says its note, its hash and where it came from", () => {
  for (const { name, group, note, pitch, seconds, sha256, origin } of known.voices) {
    assert.match(name, /^vowel_[a-z]+$/);
    assert.ok(!(name in instruments()) && group === "lead" && note && pitch > 40 && seconds > 0.3);
    assert.match(sha256 + origin.sha256, /^[0-9a-f]{128}$/);
  }
});
test("a vowel sings the note that it is told, and the same each time", { skip }, async () => {
  const [a, b] = [await sing(here[0].name, [[69, 0.6], [null, 0.2]]), await sing(here[0].name, [[69, 0.6], [null, 0.2]])];
  assert.deepEqual(a, b);
  assert.equal(a.left.length, 0.8 * 48000);
  assert.ok(Math.abs(1200 * Math.log2(measure(a).pitch / 440)) < 25, `${measure(a).pitch} Hz`);
  assert.ok(a.left.slice(-4800).every((v) => Math.abs(v) < 1e-4));
});
test("a vowel that does not exist is said by name", { skip }, async () => {
  await assert.rejects(sing("vowel_nobody", [[60, 0.5]]), /There is no vowel called vowel_nobody/);
});
