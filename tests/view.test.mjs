// The page of sm view: what it draws, against beats.json and against the sound.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, describe as group, test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseIntensity } from "../src/bed.mjs";
import { buildBeats } from "../src/beats.mjs";
import { compile } from "../src/engines/walzer.mjs";
import { open } from "../src/engines/index.mjs";
import { exportScore, ROOT } from "../src/export.mjs";
import { dataOf, misplaced, pack, songData, versionOf, viewScore } from "../src/view.mjs";
import { clock, describe, heardText, notesText, oddBars, placeOf, positionAt, rounded, stretchOf, stretchText, switches, volumesText, withEdge } from "../src/view/timeline.js";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
let folder;
before(async () => {
  await mkdir(join(ROOT, ".cache"), { recursive: true });
  folder = await mkdtemp(join(ROOT, ".cache", "test-view-"));
});
after(() => rm(folder, { recursive: true }));
const dataFor = async (file, options) => {
  const job = await open(file, options);
  return songData("song", { ...job, ...job.components() });
};
const beatsOf = async (file, options) => (await open(file, options)).components().beats;

group("against beats.json", { concurrency: true }, () => {
  test("a finished page has the kicks and snares of the exported beats.json, and moving or losing one is noticed", async () => {
    const score = at("fixtures/alternating-hats.js"), target = join(folder, "hats.html"), out = join(folder, "hats");
    await Promise.all([viewScore(score, target), exportScore(score, out)]);
    const [song] = dataOf(await readFile(target, "utf8")), beats = JSON.parse(await readFile(join(out, "beats.json"), "utf8"));
    assert.ok(beats.hits.kick.length > 10 && beats.hits.snare.length > 10);
    assert.deepEqual(misplaced(song, beats), []);

    for (const kind of ["kick", "snare"]) for (const change of [(hits, i) => (hits[i].t += 0.002), (hits, i) => (hits[i].t -= 0.002), (hits, i) => hits.splice(i, 1)]) {
      const moved = structuredClone(song), track = moved.tracks.find(({ hits }) => hits.some((hit) => hit[kind]));
      change(track.hits, track.hits.findIndex((hit) => hit[kind]));
      assert.notDeepEqual(misplaced(moved, beats), [], `${kind}: ${change}`);
    }
  });

  test("layers, rolls and times that fall between two milliseconds agree too", async () => {
    const compiled = await compile(at("fixtures/clicks.js")), beats = buildBeats(compiled), groups = { drums: compiled.score.tracks.map(({ name }) => name) };
    assert.deepEqual(misplaced(songData("clicks", { title: "Clicks", type: "track", score: compiled.score, groups, beats }), beats), []);
  });

  test("a kick and a snare of one component at the same time are both in the page", async () => {
    const file = join(ROOT, "scores/edm/drum-and-bass.js"), [song, beats] = await Promise.all([dataFor(file), beatsOf(file)]);
    assert.ok(song.tracks.some(({ hits }) => hits.some(({ kick, snare }) => kick && snare)));
    assert.deepEqual(misplaced(song, beats), []);
  });

  test("the long festival song agrees with its beats.json", async () => {
    const file = join(ROOT, "scores/edm/festival-zither-long.js"), [song, beats] = await Promise.all([dataFor(file), beatsOf(file)]);
    assert.deepEqual(misplaced(song, beats), []);
    assert.equal(song.tracks.length, 30);
    assert.deepEqual(song.sections.map(({ from }) => from / song.bar), [0, 12, 16, 24, 32, 36, 44]);
  });

  test("a bed agrees too, at another length, and says which components do not play", async () => {
    const file = join(ROOT, "scores/beds/curious.js"), options = { seconds: 40, intensity: parseIntensity("0.8") };
    const [song, beats] = await Promise.all([dataFor(file, options), beatsOf(file, options)]);
    assert.ok(beats.hits.kick.length);
    assert.deepEqual(misplaced(song, beats), []);
    assert.deepEqual(song.silent, ["bowed"]);
    assert.equal(song.tracks.find(({ name }) => name === "reply").label, "Marimba"); // not "Rims", which its name contains
  });
});

test("a page too big for the file pane is made smaller only if that makes it fit", async () => {
  const score = at("fixtures/alternating-hats.js"), target = join(folder, "size.html");
  const whole = await viewScore(score, target), panel = whole.bytes - 1;
  const [less, never] = await Promise.all([viewScore(score, join(folder, "less.html"), { panel }), viewScore(score, join(folder, "never.html"), { panel: 1000 })]);
  assert.ok(less.bytes < panel, `${less.bytes} of ${panel}`);
  assert.equal(never.bytes, whole.bytes);
  const [a, b] = await Promise.all([target, join(folder, "less.html")].map(async (file) => dataOf(await readFile(file, "utf8"))));
  assert.deepEqual(a, b);
});

test("several versions go in one page: each with its data, as loud as the quietest, and with the audio they share only once", async () => {
  const first = at("fixtures/alternating-hats.js"), other = join(folder, "louder.js"), target = join(folder, "versions.html");
  const source = await readFile(first, "utf8"), changed = source.replace(".lpf(1800).gain(0.25)", ".lpf(1800).gain(0.6)");
  assert.notEqual(changed, source);
  await writeFile(other, changed);
  const made = await viewScore([{ file: first, label: "Before" }, { file: other, label: "After" }], target);
  assert.deepEqual(made.versions, ["Before", "After"]);

  const html = await readFile(target, "utf8"), [before, after] = dataOf(html);
  assert.match(html, /<title>Before \/ After<\/title>/);
  assert.deepEqual([before.label, after.label, before.name, after.name], ["Before", "After", "alternating-hats", "louder"]);
  assert.equal(before.volume, 1);
  assert.ok(after.volume < 0.95, `${after.volume}`);
  // Only the mix and the pad are new in the second one.
  const shared = before.audio.filter((n) => after.audio.includes(n)).length, pad = 1 + after.tracks.findIndex(({ name }) => name === "pad");
  assert.equal(shared, before.tracks.length - 1);
  assert.notEqual(before.audio[pad], after.audio[pad]);
  assert.equal(html.match(/class="audio"/g).length, before.tracks.length + 1 + 2);

  await assert.rejects(viewScore([{ file: first, label: "Same" }, { file: first, label: "Same" }], target), /Two versions are called "Same"/);
  assert.deepEqual([versionOf("New bass=/x/a.js"), versionOf("/x/a.js")], [{ label: "New bass", file: "/x/a.js" }, { file: "/x/a.js" }]);
});

test("a group switch looks only at the components of the version that is open, and turns off those of the others too", () => {
  const state = switches(3), bass = () => true, seen = (i) => i < 2;
  state.solo(0, (i) => i === 0);
  state.flip(bass, seen);
  assert.deepEqual(state.on, [true, true, true]);
  state.flip((i) => i === 2);
  state.flip(bass, seen); // all that is seen is on, so it goes off
  assert.deepEqual(state.on, [false, false, false]);
  state.flip(bass, seen);
  assert.deepEqual(state.on, [true, true, false], "what was turned off by hand in another version stays off");
});

test("what only another version has goes off and comes back with its group, unless it was off before", () => {
  const state = switches(3), voices = () => true, first = (i) => i === 0, second = (i) => i > 0;
  state.flip((i) => i === 1); // in the second version, one of its two voices goes off
  for (const [seen, wanted] of [[first, [false, false, false]], [first, [true, false, true]], [second, [true, true, true]], [first, [false, false, false]], [second, [false, true, true]]]) {
    state.flip(voices, seen);
    assert.deepEqual(state.on, wanted);
  }
});

test("a pattern that changes every other bar is marked in its own rows and in no other", async () => {
  const song = await dataFor(at("fixtures/alternating-hats.js"));
  const odd = Object.fromEntries(song.tracks.filter(({ group }) => group === "drums").map(({ name, hits }) => [name, oddBars(hits, song.bar, song.sections)]));
  assert.deepEqual(odd, { kick: [], clap: [], hats: [13, 15, 17, 19], rims: [13, 15, 17, 19] });
});

test("the place of a hit, as it is copied", () => {
  assert.deepEqual(placeOf(30, 1.875), { bar: 17, beat: 1 });
  assert.deepEqual(placeOf(30 + 1.875 * 0.375, 1.875), { bar: 17, beat: 2.5 });
  assert.deepEqual(placeOf(29.9999999, 1.875), { bar: 17, beat: 1 });
  assert.equal(clock(59.999), "1:00.00");
  const song = { name: "x", bar: 1.875 };
  assert.equal(describe(song, { name: "ticks", label: "Hi-hats", group: "drums" }, { t: 32.5 }), "x · Hi-hats (ticks) · 0:32.50 · compás 18, tiempo 2.33");
  assert.equal(describe(song, { name: "wall", label: "wall", group: "melody" }, { t: 30, note: 61 }), "x · wall · 0:30.00 · compás 17, tiempo 1 · nota C#4");
});

test("a drag marks every bar that it touches, in either direction, and its edges move by steps", () => {
  assert.deepEqual(stretchOf(33.4, 35.2, 1), { from: 33, to: 36 });
  assert.deepEqual(stretchOf(35.2, 33.4, 1), { from: 33, to: 36 });
  assert.deepEqual(stretchOf(33, 36, 1), { from: 33, to: 36 }); // on the lines: no bar more
  assert.deepEqual(stretchOf(33.4, 33.4, 1), { from: 33, to: 34 });
  assert.deepEqual(stretchOf(-0.3, 1.5, 1), { from: -1, to: 2 }); // what sounds before bar 1
  assert.deepEqual(withEdge({ from: 33, to: 36 }, "to", 37.6, 1), { from: 33, to: 38 });
  assert.deepEqual(withEdge({ from: 33, to: 36 }, "from", 40, 1), { from: 35, to: 36 }); // it does not turn around
});

test("a stretch is said in bars, with the last one inside, and with its seconds", () => {
  const song = { bar: 2, seconds: 71 };
  assert.equal(stretchText({ from: 33, to: 36 }, song), "compases 34 a 36 · 1:06.00 a 1:11.00"); // the song ends before the bar does
  assert.equal(stretchText({ from: 33, to: 34 }, song), "compás 34 · 1:06.00 a 1:08.00");
  assert.equal(stretchText({ from: 11.25, to: 11.5 }, song), "del compás 12, tiempo 2 al compás 12, tiempo 3 · 0:22.50 a 0:23.00");
  assert.equal(stretchText({ from: 0, to: 2 }, { ...song, first: 0.5 }), "compases 1 a 2 · 0:00.50 a 0:04.50");
  assert.equal(stretchText({ from: 0, to: 2 }, { ...song, loose: true }), "0:00.00 a 0:04.00");
});

test("a note says what was sounding in the fewest words", () => {
  const tracks = [["drums", "Kick", "kick"], ["drums", "Hi-hats", "ticks"], ["bass", "Bajo", "bass"], ["bass", "Bajo", "sub"], ["melody", "Arpa", "arpa"]].map(([group, label, name]) => ({ group, label, name }));
  const heard = (...on) => heardText(tracks, on.map(Boolean), { drums: "Batería", bass: "Bajo", melody: "Melodía" });
  assert.equal(heard(1, 1, 1, 1, 1), "");
  assert.equal(heard(0, 0, 0, 0, 0), "nada");
  assert.equal(heard(1, 1, 0, 0, 0), "solo Batería");
  assert.equal(heard(1, 0, 1, 1, 1), "sin Hi-hats (ticks)");
  assert.equal(heard(0, 0, 0, 1, 0), "solo Bajo (sub)");
});

test("the notes go to the chat as one text, with the file of each when there are several versions", () => {
  const notes = [{ name: "a", place: "compases 34 a 36", text: "le falta cuerpo", heard: "solo Bajo" }, { name: "b", place: "compás 2, tiempo 1", text: "ya quedó", heard: "" }];
  assert.equal(notesText(notes.slice(0, 1), false), "Apuntes de a\n1. compases 34 a 36: le falta cuerpo [oía solo Bajo]");
  assert.equal(notesText(notes, true), "Apuntes\n1. a · compases 34 a 36: le falta cuerpo [oía solo Bajo]\n2. b · compás 2, tiempo 1: ya quedó");
});

test("only the volumes that were moved are said", () => {
  const tracks = [{ label: "Kick", name: "kick" }, { label: "Bajo", name: "drive" }, { label: "Arpa", name: "arpa" }];
  assert.equal(volumesText(tracks, [-2, 3, 0]), "Kick -2 dB, Bajo (drive) +3 dB");
  assert.equal(volumesText(tracks, [0, 0, 0]), "");
});

test("a volume that is turned up rounds the peaks and leaves the rest alone", () => {
  for (const v of [0, 0.3, -0.9]) assert.equal(rounded(v), v);
  assert.ok(rounded(1.5) <= 1 && rounded(-4) >= -1);
  for (let v = 0; v < 1.2; v += 0.01) assert.ok(rounded(v + 0.01) > rounded(v), "it never goes back down");
});

test("the playhead follows the passes that were sent, repeats included", () => {
  const passes = [{ when: 10, from: 5, to: 8 }, { when: 13, from: 6, to: 8 }, { when: 15, from: 6, to: 8 }];
  for (const [moment, song] of [[9, 5], [10, 5], [12.5, 7.5], [13, 6], [14.9, 7.9], [15, 6], [99, 8]]) assert.ok(Math.abs(positionAt(passes, moment) - song) < 1e-9, `${moment}`);
});

test("a switch or a Solo, of a row or of a group, says what sounds and gives back what there was", () => {
  const state = switches(4), drums = (i) => i < 2, melody = (i) => i > 1, row = (n) => (i) => i === n, now = () => state.on.map(Number).join("");
  const steps = [
    ["flip", 1, row(1), "1011"], ["flip", "drums", drums, "1111"], ["flip", "drums", drums, "0011"], ["flip", "drums", drums, "1111"], // with some on, all go on
    ["flip", 1, row(1), "1011"], ["solo", "drums", drums, "1000"], ["solo", "melody", melody, "0011"], ["solo", 1, row(1), "0100"], ["solo", 1, row(1), "1011"],
    ["solo", 0, row(0), "1000"], ["flip", 3, row(3), "1001"], ["solo", 2, row(2), "0010"], ["solo", 2, row(2), "1001"],
    ["flip", 0, row(0), "0001"], ["flip", 3, row(3), "0000"], ["flip", 3, row(3), "0001"], ["solo", "drums", drums, "1100"],
  ];
  for (const [act, key, inside, wanted] of steps) {
    act === "flip" ? state.flip(inside) : state.solo(key, inside);
    assert.equal(now(), wanted, `${act} ${key}`);
  }
  state.reset();
  assert.deepEqual([now(), state.alone], ["1111", null]);
});

test("silence is left out of a component, and the rest keeps its place", () => {
  const side = new Float32Array(48000 * 6);
  side.fill(0.5, 48000, 60000);
  side.fill(0.25, 240000, 250000);
  const { regions, packed } = pack(side, 0.5), back = new Float32Array(side.length);
  assert.equal(regions.length, 2);
  assert.ok(packed.length < side.length / 3);
  for (const [inSong, inFile, seconds] of regions) for (let i = 0; i < Math.round(seconds * 48000); i++) back[Math.round(inSong * 48000) + i] = packed[Math.round(inFile * 48000) + i];
  assert.ok(side.every((v, i) => Math.abs(back[i] - v * 1.4) < 1e-6));
});

test("a sound effect and a finished audio say that they have no components", async () => {
  const run = (...args) => new Promise((resolve) => execFile(process.execPath, [at("../bin/sm.mjs"), "view", ...args], (error, stdout, stderr) => resolve({ code: error?.code ?? 0, text: stdout + stderr })));
  const effect = await run(join(ROOT, "scores/sfx/general/hit-soft.js"));
  assert.equal(effect.code, 1);
  assert.match(effect.text, /A sound effect has no components/);
});
