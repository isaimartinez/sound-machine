import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, copyFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { exportFinal, loadAssets } from "../src/licenses.mjs";

const folder = await mkdtemp(join(tmpdir(), "licenses-"));
after(() => rm(folder, { recursive: true }));
const at = (name) => join(folder, name);
const registry = at("assets.json");
const entry = (text, use, licence) => ({
  sha256: createHash("sha256").update(text).digest("hex"), title: `The ${text}`, source: "a test", author: "nobody", licence, use,
});
const UNCONFIRMED = "solo prueba, licencia comercial sin confirmar";
const assets = [
  entry("original song", "test-only", UNCONFIRMED), entry("cut for the blind test", "test-only", UNCONFIRMED),
  entry("cleared song", "final", "CC0"), entry("listed twice", "final", "CC0"), entry("listed twice", "test-only", UNCONFIRMED),
];
const save = (list, path = registry) => writeFile(path, JSON.stringify({ version: 1, assets: list }));
await save(assets);
for (const [name, text] of [["lyria.wav", "original song"], ["G.mp3", "cut for the blind test"], ["cleared.wav", "cleared song"],
  ["twice.wav", "listed twice"], ["unknown.wav", "something else"], ["changed.wav", "cleared song."]]) await writeFile(at(name), text);

let count = 0;
/** Tries the export, checks that a refusal leaves no file behind. */
async function refused(name, message, options = { registry }) {
  const target = at(`final-${count++}`);
  await assert.rejects(exportFinal(at(name), target, options), message);
  await assert.rejects(access(target), { code: "ENOENT" });
}

test("a cleared file is exported unchanged", async () => {
  const asset = await exportFinal(at("cleared.wav"), at("final.wav"), { registry });
  assert.equal(asset.licence, "CC0");
  assert.equal(await readFile(at("final.wav"), "utf8"), "cleared song");
});

test("an imported test song is refused, and the message says why", () => refused("lyria.wav", /licencia comercial sin confirmar/));
test("a blind test file made from it is refused too", () => refused("G.mp3", /licencia comercial sin confirmar/));

test("a renamed test-only file is still refused", async () => {
  for (const name of ["lyria.wav", "G.mp3"]) {
    await copyFile(at(name), at("my-own-walzer-song.wav"));
    await refused("my-own-walzer-song.wav", /licencia comercial sin confirmar/);
  }
});

test("a file with the name of a cleared one is refused", async () => {
  await copyFile(at("cleared.wav"), at("cleared-backup.wav"));
  await copyFile(at("lyria.wav"), at("cleared.wav"));
  await refused("cleared.wav", /licencia comercial sin confirmar/);
  await copyFile(at("cleared-backup.wav"), at("cleared.wav"));
});

test("an unregistered file is refused", () => refused("unknown.wav", /not in assets\.json/));
test("a cleared file with one byte changed is unregistered", () => refused("changed.wav", /not in assets\.json/));
test("when a file is listed twice, the strictest entry wins", () => refused("twice.wav", /licencia comercial sin confirmar/));
test("without a registry nothing gets out", () => refused("cleared.wav", { code: "ENOENT" }, { registry: at("missing.json") }));

for (const [what, change, message] of [
  ["an unknown use", (a) => (a.use = "Final"), /use must be "final" or "test-only", not "Final"/],
  ["no use", (a) => delete a.use, /use must be/],
  ["no licence", (a) => (a.licence = " "), /licence is missing/],
  ["a bad hash", (a) => (a.sha256 = a.sha256.toUpperCase()), /sha256 must be/],
]) test(`a registry entry with ${what} blocks every export`, async () => {
  const broken = structuredClone(assets);
  change(broken[2]);
  await save(broken, at("broken.json"));
  await refused("cleared.wav", message, { registry: at("broken.json") });
});

test("the real registry is valid, and nothing from Lyria is cleared in it", async () => {
  for (const asset of await loadAssets())
    if (/lyria|flow music/i.test(JSON.stringify(asset))) assert.equal(asset.use, "test-only", asset.title);
});
