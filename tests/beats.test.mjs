import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildBeats, fromDetectedHits, validateBeats } from "../src/beats.mjs";
import { compile } from "../src/engines/walzer.mjs";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const compiled = await compile(at("fixtures/example.js"));
const good = buildBeats(compiled);
/** The good file with one thing changed. */
const but = (change) => {
  const copy = structuredClone(good);
  change(copy);
  return copy;
};
/** The same score with another text in place of its section and change comments. */
const withComments = (text) => ({
  ...compiled, program: { ...compiled.program, source: text + compiled.program.source.replace(/^\/\/ @.*$/gm, "") },
});

test("the file built from a score is valid", () => assert.deepEqual(validateBeats(good), []));

test("the example in the docs is the file built from tests/fixtures/example.js", async () => {
  const docs = await readFile(at("../docs/beats-schema.md"), "utf8");
  assert.deepEqual(JSON.parse(docs.match(/```json\n(.*?)```/s)[1]), good);
});

test("times come from the score, each rounded on its own", () => {
  assert.equal(good.duration, 10375);
  assert.deepEqual(good.bars, [0, 1875, 3750, 5625, 7500]);
  assert.equal(good.beats.length, 20);
  assert.equal(good.beats[1], 469); // 468.75
  assert.equal(good.beats[2], 938); // 937.5
});

test("layers of one hit are one time, and a hit on the beat has the time of the beat", () => {
  assert.deepEqual(good.hits.kick, [3750, 4688, 5625, 6563, 7500]); // two recordings each
  for (const hit of [...good.hits.kick, ...good.hits.snare]) assert.ok(good.beats.includes(hit), `${hit}`);
});

test("silent notes are not hits", () => {
  const events = compiled.score.events.map((e) => ({ ...e, p: { ...e.p, gain: 0 } }));
  assert.deepEqual(buildBeats({ ...compiled, score: { ...compiled.score, events } }).hits, { kick: [], snare: [] });
});

test("sections cover the whole audio and their starts are changes", () => {
  assert.deepEqual(good.sections.at(-1), { name: "outro", start: 7500, end: 10375 });
  assert.deepEqual(good.changes, [1875, 3281, 3750, 7500]);
});

for (const [what, text, message] of [
  ["no sections", "", /does not say its sections/],
  ["two @sections comments", "// @sections intro 0-5\n// @sections drop 0-5\n", /2 @sections comments/],
  ["an unreadable section", "// @sections intro 0 to 5\n", /cannot read "intro 0 to 5"/],
  ["a gap", "// @sections intro 0-1, drop 2-5\n", /"drop" starts at bar 2, but it must start at bar 1/],
  ["an overlap", "// @sections intro 0-3, drop 2-5\n", /"drop" starts at bar 2, but it must start at bar 3/],
  ["sections shorter than the song", "// @sections intro 0-4\n", /end at bar 4, but the song ends at bar 5/],
  ["an unknown section name", "// @sections chorus 0-5\n", /sections\[0\]\.name must be one of/],
  ["a change outside the song", "// @sections intro 0-5\n// @changes 9\n", /"9" must be a bar number/],
]) test(`a score with ${what} is refused`, () => assert.throws(() => buildBeats(withComments(text)), message));

test("detected hits fit the format", () => {
  // The shape that scripts/detect_hits.py writes. It can place the first hit before zero.
  const found = { source: "estimated", kick: [-0.003, 0.606, 1.208], snare: [0.47, 0.937] };
  const file = fromDetectedHits(found, 2);
  assert.deepEqual(validateBeats(file), []);
  assert.equal(file.source, "estimated");
  assert.deepEqual(file.hits, { kick: [0, 606, 1208], snare: [470, 937] });
  assert.equal(file.sections, null);
});

test("a steady tempo found in the audio gives beats and bars, also before the first bar line", () => {
  const { bpm, beats, bars } = fromDetectedHits({ kick: [], snare: [] }, 3.2, { bpm: 120, firstBar: 0.51 });
  assert.equal(bpm, 120);
  assert.deepEqual(beats, [10, 510, 1010, 1510, 2010, 2510, 3010]);
  assert.deepEqual(bars, [510, 2510]);
});

test("an estimated file may also know its tempo and sections", () =>
  assert.deepEqual(validateBeats(but((b) => { b.source = "estimated"; b.beats[3] += 12; })), []));

test("unknown extra fields are ignored", () => assert.deepEqual(validateBeats(but((b) => (b.key = "G minor"))), []));

// Each broken file has exactly one thing wrong and must give exactly that error.
for (const [what, change, message] of [
  ["missing version", (b) => delete b.version, /^version is missing/],
  ["a version from the future", (b) => (b.version = 2), /^version 2 is not supported/],
  ["an unknown source", (b) => (b.source = "guessed"), /^source must be "score" or "estimated", not "guessed"/],
  ["another unit", (b) => (b.unit = "s"), /^unit must be "ms", not "s"/],
  ["hits in seconds", (b) => (b.hits.kick = [3.75, 4.688]), /^hits\.kick\[0\] is 3\.75, not a whole number .*seconds/],
  ["whole seconds", (b) => (b.hits.kick = [3, 4, 5]), /^hits\.kick has 3 and 4, less than 20 ms apart/],
  ["unsorted hits", (b) => b.hits.kick.reverse(), /^hits\.kick is not sorted: 6563 comes after 7500/],
  ["a hit past the end", (b) => b.hits.snare.push(10376), /^hits\.snare\[3\] is 10376, at or past the end/],
  ["a hit exactly at the end", (b) => b.hits.snare.push(10375), /at or past the end/],
  ["a hit before zero", (b) => b.hits.kick.unshift(-3), /^hits\.kick\[0\] is -3, before the start/],
  ["a hit that is text", (b) => (b.hits.kick[0] = "3750"), /^hits\.kick\[0\] is "3750", not a number/],
  ["the same hit twice", (b) => b.hits.kick.splice(1, 0, 3750), /^hits\.kick repeats 3750/],
  ["no snare list", (b) => delete b.hits.snare, /^hits\.snare must be a list/],
  ["no hits", (b) => delete b.hits, /^hits must hold/],
  ["no duration", (b) => delete b.duration, /^duration is undefined, not a number/],
  ["overlapping sections", (b) => (b.sections[2].start = 3000), /^sections\[2\] \(drop\) overlaps the one before: it starts at 3000, before 3750/],
  ["a gap between sections", (b) => (b.sections[2].start = 4000), /^sections\[2\] \(drop\) leaves a gap/],
  ["sections that stop early", (b) => (b.sections[3].end = 9375), /^sections end at 9375, but the audio ends at 10375/],
  ["a section that ends before it starts", (b) => (b.sections[1].end = 1000), /^sections\[1\] \(build\) ends at 1000/],
  ["an unknown section", (b) => (b.sections[0].name = "verse"), /^sections\[0\]\.name must be one of .* not "verse"/],
  ["a section start missing from changes", (b) => b.changes.pop(), /^sections has 7500, which is not in changes/],
  ["a bar that is not a beat", (b) => (b.bars[1] = 1900), /^bars has 1900, which is not in beats/],
  ["a tempo that does not match the beats", (b) => (b.bpm = 127), /^beats\[1\] is 469, which does not fit 127 bpm/],
  ["no tempo in a file from a score", (b) => (b.bpm = null), /^bpm is null; only an estimated file/],
]) test(`a file with ${what} fails for that reason`, () => {
  const errors = validateBeats(but(change));
  assert.equal(errors.length, 1, errors.join("\n"));
  assert.match(errors[0], message);
});

test("anything that is not an object is refused", () => {
  for (const value of [null, [], "x", 3]) assert.equal(validateBeats(value).length, 1);
});
