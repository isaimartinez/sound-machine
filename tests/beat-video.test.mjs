// The test video: its check passes when the shapes move on the beat, and fails when one hit or the sound is out of place.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { promisify } from "node:util";
import { exportScore, ROOT } from "../src/export.mjs";
import { makeVideo } from "../scripts/beat-video.mjs";
import { checkVideo, flashes } from "../scripts/check-beat-video.mjs";

let folder;
const at = (name) => join(folder, name);
const video = (name, options) => makeVideo(at("song"), 2000, 8000, at(name), options);
before(async () => {
  await mkdir(join(ROOT, ".cache"), { recursive: true });
  folder = await mkdtemp(join(ROOT, ".cache", "video-"));
  await exportScore(join(ROOT, "tests", "fixtures", "example.js"), at("song"));
  await video("good.mp4");
});
after(() => rm(folder, { recursive: true }));

describe("the test video", { concurrency: 2 }, () => {
  test("every shape moves on the frame of its hit", async (t) => {
    const { hits, marks, problems, frame, frames } = await checkVideo(at("good.mp4"));
    assert.deepEqual(problems, []);
    assert.equal(frames, 180);
    assert.deepEqual([hits.filter((h) => h.drum === "kick").length, hits.filter((h) => h.drum === "snare").length], [5, 3]);
    assert.ok(marks.length > 12);
    const worst = Math.max(...hits.map((hit) => Math.abs(hit.error)));
    t.diagnostic(`${hits.length} hits, at most ${worst.toFixed(1)} ms between the picture and the sound`);
    assert.ok(worst < frame);
    assert.equal((await flashes(at("good.mp4"))).often, 0);
  });

  test("one kick 100 ms late is named", async () => {
    await video("kick.mp4", { move: { drum: "kick", index: 2, by: 100 } });
    const { problems } = await checkVideo(at("kick.mp4"));
    assert.equal(problems.length, 1, problems.join("\n"));
    assert.match(problems[0], /^kick 3, .* not on the nearest frame/);
  });

  test("sound that is 50 ms late is found, hit by hit", async () => {
    await promisify(execFile)("ffmpeg", ["-v", "error", "-i", at("good.mp4"), "-c:v", "copy", "-af", "adelay=50:all=1,atrim=0:6", "-c:a", "aac", "-b:a", "256k", at("sound.mp4")]);
    await copyFile(at("good.mp4.json"), at("sound.mp4.json"));
    const { hits, problems } = await checkVideo(at("sound.mp4"));
    for (const hit of hits) assert.ok(Math.abs(hit.codec - 50) < 1, `${hit.drum} ${hit.number}: ${hit.codec} ms`);
    for (const hit of hits) assert.ok(problems.some((problem) => problem.startsWith(`${hit.drum} ${hit.number},`)), `${hit.drum} ${hit.number} passed`);
  });
});
