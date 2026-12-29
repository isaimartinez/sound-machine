// sm apart: the page of a finished song. What the separation gets right is measured in docs/take-apart.md, with songs of ours.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { apartData, idOf, voiceNote } from "../src/apart.mjs";
import { demucs } from "../src/engines/import.mjs";
import { ROOT } from "../src/export.mjs";
import { dataOf, withAudio, writePage } from "../src/view.mjs";
import { describe, placeOf, placeText } from "../src/view/timeline.js";

const skip = await demucs().then(() => false, () => "demucs is not installed");

let folder;
before(async () => {
  await mkdir(join(ROOT, ".cache"), { recursive: true });
  folder = await mkdtemp(join(ROOT, ".cache", "test-apart-"));
});
after(() => rm(folder, { recursive: true }));

const row = (name, group, kind, more) => ({ name, group, kind, share_db: -6, faint: false, hits: [], file: `row-${name}.wav`, ...more });
const found = (more) => ({
  seconds: 9, bpm: 120, bar: 2, first: 0.5, problems: [], quality: { codec: "mp3", kbps: 128, faults: ["compressed"] }, harmony: { key: "C minor", sure: true, runner_up: "Eb major" },
  sections: [{ name: "light", from: 0, to: 4.5 }, { name: "full", from: 4.5, to: 9 }], chords: [{ name: "Cm", from: 0.5, to: 2.5 }],
  rows: [row("kick", "drums", "split", { hits: [{ t: 0.5, d: 0.05, force: 1 }] }), row("snare", "drums", "split", { share_db: -120 }), row("bass", "bass", "separated", { hits: [{ t: 2.5, d: 1, note: 36, force: 1 }] }), row("vocals", "voice", "separated", { share_db: -40, faint: true })],
  ...more,
});

test("a file is known by ref-N or by its hash, and never by its name", () => {
  assert.equal(idOf("/x/ref-12.mp3", Buffer.from("a")), "ref-12");
  assert.equal(idOf("/x/Some Artist - Some Title.mp3", Buffer.from("a")), "song-ca978112");
  assert.equal(idOf("/x/ref-1 Some Title.mp3", Buffer.from("a")), "song-ca978112");
});

test("each row says if it is separated or a further split, and one that hardly sounds says so", () => {
  const song = apartData("ref-12", found());
  assert.deepEqual(song.tracks.map(({ label, tag }) => [label, tag]), [["Kick", "división"], ["Bajo", "separado"], ["Voz", "casi nada"]]);
  assert.match(song.tracks[2].about, /pueden ser restos/);
  assert.match(song.about, /No se encontró: Snare o clap\./);
  assert.match(song.about, /128 kbps/);
  assert.equal(song.title, "ref-12 · 120.0 bpm · Cm");
});

test("beside the voice go the tempo, the key, the seconds to listen to, and the permission that a remix needs", () => {
  const voice = { voice: "ref-12-voz.wav", without: "ref-12-sin-voz.wav", rate: 48000, gain_db: -1.5, worst_voice: [[61, 63], [70, 71]], worst_without: [] };
  const text = voiceNote("ref-12", found({ voice }));
  assert.match(text, /120\.00 bpm, el primer compás empieza en el segundo 0\.500\. Tono: Cm\./);
  assert.match(text, /48000 Hz.*bajado 1\.5 dB/);
  assert.match(text, /La voz sola: 1:01 a 1:03, 1:10\. La canción sin voz: ninguno\./);
  assert.match(text, /permiso/);
});

test("a key that is not sure is shown with the other one", () => {
  assert.match(apartData("ref-12", found({ harmony: { key: "C minor", sure: false, runner_up: "Eb major" } })).title, /Cm \(o Eb, no es seguro\)/);
});

test("bars are counted from the first bar line of the song, and what comes before is bar 0", () => {
  const song = apartData("ref-12", found()), [kick, bass] = song.tracks;
  assert.equal(describe(song, kick, kick.hits[0]), "ref-12 · Kick (división) · 0:00.50 · compás 1, tiempo 1");
  assert.equal(describe(song, bass, bass.hits[0]), "ref-12 · Bajo (separado) · 0:02.50 · compás 2, tiempo 1 · nota C2");
  assert.deepEqual(placeOf(-0.5, 2), { bar: 0, beat: 4 });
  assert.equal(placeText(0, song), "compás 0, tiempo 4");
});

test("a song with no steady pulse gets no bars, no chords and no invented tempo", () => {
  const song = apartData("ref-12", found({ bpm: null, bar: null, first: 0, sections: [], chords: [], problems: ["not in 4/4"] }));
  assert.equal(song.chords, undefined);
  assert.equal(song.title, "ref-12 · Cm");
  assert.equal(describe(song, song.tracks[0], song.tracks[0].hits[0]), "ref-12 · Kick (división) · 0:00.50");
  assert.match(song.about, /No se marcaron compases/);
  assert.deepEqual(song.sections, [{ name: "Sin compases", from: 0, to: 9 }]);
});

test("the page holds the original first and then one audio for each row, as loud together as the original", async () => {
  const tone = (hertz, gain) => Float32Array.from({ length: 48000 * 9 }, (_, i) => gain * Math.sin((2 * Math.PI * hertz * i) / 48000));
  const parts = { kick: tone(60, 0.3), bass: tone(110, 0.2), vocals: tone(500, 0.01) }, sum = parts.kick.map((v, i) => v + parts.bass[i] + parts.vocals[i]);
  const both = (side) => Promise.resolve({ left: side, right: side });
  const { song, sounds } = await withAudio(apartData("ref-12", found()), () => both(sum), ({ name }) => both(parts[name]), false, "7");
  const target = join(folder, "page.html");
  await writePage([{ ...song, label: "ref-12", volume: 1, audio: sounds.map((_, i) => i) }], sounds.map(({ audio }) => audio), sounds.map(({ less }) => less), target);
  const html = await readFile(target, "utf8"), [data] = dataOf(html);
  assert.equal(html.match(/class="audio"/g).length, 4);
  assert.ok(Math.abs(data.partsDb) < 0.2, `${data.partsDb}`);
  assert.equal(data.type, "apart");
});

test("a file that is not audio is refused, and nothing is written", { skip }, async () => {
  const file = join(folder, "ref-99.mp3");
  await writeFile(file, "no audio here");
  const { code, stderr } = await new Promise((resolve) => execFile(process.execPath, [fileURLToPath(new URL("../bin/sm.mjs", import.meta.url)), "apart", file, "--out", join(folder, "none.html")], (error, stdout, stderr) => resolve({ code: error?.code, stderr })));
  assert.equal(code, 1);
  assert.match(stderr, /could not be taken apart/);
  await assert.rejects(readFile(join(folder, "none.html")));
});
