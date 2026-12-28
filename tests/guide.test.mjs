// What docs/content-machine.md promises: its ffmpeg command does what its table says, and its frames are as exact as it says.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { readPcm } from "../src/audio.mjs";
import { wav24 } from "../src/wav.mjs";

const guide = await readFile(new URL("../docs/content-machine.md", import.meta.url), "utf8");
const RATE = 48000;

test("the ducking command of the guide lowers the music where it says", async (t) => {
  const command = guide.match(/```bash\n(ffmpeg -i voice\.wav[\s\S]*?)```/)[1];
  const folder = await mkdtemp(join(tmpdir(), "sm-guide-"));
  t.after(() => rm(folder, { recursive: true }));
  // Two tones that do not share a frequency, so the music can be measured under the voice: 1 s has whole cycles of both.
  const speech = [[1.0, 5.35], [8.15, 12.91], [15.84, 17.73]];
  const tone = (hz, level, on = () => true) => Float32Array.from({ length: 23.5 * RATE }, (_, i) => (on(i / RATE) ? level * Math.sin((2 * Math.PI * hz * i) / RATE) : 0));
  const voice = tone(3000, 0.3, (s) => speech.some(([from, to]) => s >= from && s < to)), music = tone(1000, 0.3);
  await writeFile(join(folder, "voice.wav"), wav24({ left: voice, right: voice, sampleRate: RATE }));
  await writeFile(join(folder, "audio.wav"), wav24({ left: music, right: music, sampleRate: RATE }));
  await promisify(execFile)("bash", ["-c", command], { cwd: folder });

  const mix = await readPcm(join(folder, "mix.wav"));
  assert.equal(mix.left.length, voice.length);
  const gainAt = (second) => {
    const from = Math.round(second * RATE), rms = (list) => Math.sqrt(list.reduce((sum, v) => sum + v * v, 0) / list.length);
    return 20 * Math.log10(rms(mix.left.subarray(from, from + 480).map((v, i) => v - voice[from + i])) / rms(music.subarray(from, from + 480)));
  };
  const near = (second, db) => assert.ok(Math.abs(gainAt(second) - db) < 0.4, `at ${second} s the music is at ${gainAt(second).toFixed(1)} dB, not ${db}`);
  for (const [from, to] of speech) {
    near(from - 0.3, -15.2);
    near(from - 0.1385, -20.2); // halfway down
    for (const second of [from, (from + to) / 2, to - 0.02]) near(second, -25.2);
    near(to + 0.1285, -20.2); // halfway back
    near(to + 0.28, -15.2);
  }
  near(0.1615, -15.2 - 6); // half of the fade, at each end
  near(22.745, -15.2 - 6);
});

test("the frame of a time is as exact as the guide says", async () => {
  const beats = JSON.parse(await readFile(new URL("../examples/content-machine/song/beats.json", import.meta.url), "utf8"));
  for (const [fps, most] of [[24, 20.8], [30, 16.7], [60, 8.3]]) {
    assert.match(guide, new RegExp(`\\| ${fps} \\| .* \\| ${most} ms`));
    for (const time of [...beats.beats, ...beats.hits.kick, ...beats.hits.snare])
      assert.ok(Math.abs((Math.round((time * fps) / 1000) * 1000) / fps - time) <= most + 0.05);
  }
});
