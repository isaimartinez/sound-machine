// The example folder that docs/content-machine.md points at: its command must give the files its reports describe.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { validateBeats } from "../src/beats.mjs";
import { hashOf, ROOT } from "../src/export.mjs";
import { committed, differences, EXAMPLES, FOLDER, make } from "../scripts/example.mjs";

let folder;
before(async () => {
  await mkdir(join(ROOT, ".cache"), { recursive: true });
  folder = await mkdtemp(join(ROOT, ".cache", "example-"));
});
after(() => rm(folder, { recursive: true }));

describe("the example folder", { concurrency: 2 }, () => {
  for (const name of Object.keys(EXAMPLES)) test(`${name}: the command gives the files that the committed report describes`, async () => {
    const report = await committed(name);
    for (const file of ["beats.json", "credits.json"]) assert.equal(await hashOf(join(FOLDER, name, file)), report.files[file], `${file} in git is not the one in the report`);
    assert.deepEqual(validateBeats(JSON.parse(await readFile(join(FOLDER, name, "beats.json"), "utf8"))), []);

    const again = await make(name, join(folder, name));
    assert.deepEqual(differences(report, again), []);
    assert.deepEqual(again, report);
  });
});

test("a file that is not the one in the report is named", async () => {
  const report = await committed("bed");
  assert.deepEqual(differences(report, { ...report, files: { ...report.files, "loop.wav": "0" } }), ["loop.wav"]);
});
