// The click test: does each time in beats.json land on the hit you hear?
//
// Clicks are placed from beats.json alone and measured in the finished WAV. The hits are measured
// apart, in the finished mix: a few are muted at a time, and what is missing from the new render
// is those hits. The first sample above 1 % of a hit's peak is where it starts.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { Worker } from "node:worker_threads";
import { buildBeats } from "../src/beats.mjs";
import { compile, render } from "../src/engines/walzer.mjs";
import { wav24 } from "../src/wav.mjs";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const OUT = at("../out/click-test");
const LIMIT_MS = 2;
// Told apart by the fixture's track names, not by the rule that buildBeats uses.
const DRUMS = { kick: ["softKick", "kick", "lastKick"], snare: ["roll", "clap", "ghost", "lastClap"] };

test("a click at every hit lands on the hit", async (t) => {
  const compiled = await compile(at("fixtures/clicks.js"));
  const beats = buildBeats(compiled);
  const full = await render(compiled);
  const rate = full.sampleRate;
  assert.ok(Math.abs((full.left.length / rate) * 1000 - beats.duration) <= 1, "duration is not the length of the audio");

  const clicks = await clicksInFile(full, beats.hits);
  const measured = await Promise.all(Object.values(DRUMS).map((tracks) => hitsInMix(compiled, full, tracks)));
  let worst = 0;
  for (const [d, drum] of Object.keys(DRUMS).entries()) {
    const hits = measured[d];
    assert.equal(clicks[drum].length, hits.length, `${drum}: as many clicks as hits`);
    const errors = clicks[drum].map((click, i) => click - hits[i]);
    const largest = errors.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a));
    t.diagnostic(`${drum}: ${hits.length} hits, largest error ${largest.toFixed(2)} ms`);
    if (Math.abs(largest) > Math.abs(worst)) worst = largest;
  }
  t.diagnostic(`largest error ${worst.toFixed(2)} ms (negative: the click comes first)`);
  assert.ok(Math.abs(worst) <= LIMIT_MS, `a click is ${worst.toFixed(2)} ms away from its hit`);
});

/** Writes the mix with kick clicks on the left and snare clicks on the right, and finds them in the file. */
async function clicksInFile({ left, right, sampleRate }, hits) {
  await mkdir(OUT, { recursive: true });
  const read = async (name, channels) => {
    await writeFile(`${OUT}/${name}.wav`, wav24({ left: channels[0], right: channels[1], sampleRate }));
    const { stdout } = await promisify(execFile)("ffmpeg",
      ["-v", "error", "-i", `${OUT}/${name}.wav`, "-f", "f32le", "-"], { encoding: "buffer", maxBuffer: 1 << 29 });
    return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length));
  };
  // Half volume leaves room for the clicks.
  const quiet = [left, right].map((channel) => channel.map((v) => v / 2));
  const clicked = [hits.kick, hits.snare].map((times, c) => {
    const channel = quiet[c].slice();
    for (const time of times)
      for (let i = 0; i < 48; i++) channel[Math.round((time * sampleRate) / 1000) + i] += i % 24 < 12 ? 0.4 : -0.4;
    return channel;
  });
  const [without, withClicks] = [await read("mix", quiet), await read("mix-with-clicks", clicked)];
  const find = (c) => {
    const found = [];
    for (let i = c; i < withClicks.length; i += 2) {
      const time = ((i - c) / 2 / sampleRate) * 1000;
      if (Math.abs(withClicks[i] - without[i]) > 0.2 && !(time - found.at(-1) < 5)) found.push(time);
    }
    return found;
  };
  return { kick: find(0), snare: find(1) };
}

/** When each hit of these tracks starts in the finished mix, in ms. */
async function hitsInMix(compiled, full, tracks) {
  const { score } = compiled, rate = full.sampleRate;
  const ids = new Set(tracks.map((name) => {
    const id = score.tracks.findIndex((track) => track.name === name);
    assert.ok(id >= 0, `the fixture has no track ${name}`);
    return id;
  }));
  const hits = []; // the events of one hit are layers a few ms apart
  for (const [i, e] of score.events.entries()) {
    if (!ids.has(e.track)) continue;
    if (hits.length && e.t - hits.at(-1).t < 0.02) hits.at(-1).events.add(i);
    else hits.push({ t: e.t, events: new Set([i]) });
  }
  const GROUPS = 6; // muting every sixth hit leaves each one alone
  await Promise.all(Array.from({ length: GROUPS }, async (_, g) => {
    const muted = hits.filter((_, i) => i % GROUPS === g);
    const events = score.events.map((e, i) =>
      muted.some((hit) => hit.events.has(i)) ? { ...e, p: { ...e.p, gain: 0 } } : e);
    const less = await renderApart({ sources: compiled.sources, score: { ...score, events } });
    for (const hit of muted) {
      const from = Math.max(0, Math.round((hit.t - 0.1) * rate)), to = Math.round((hit.t + 0.08) * rate);
      const missing = Array.from({ length: to - from }, (_, i) =>
        Math.max(Math.abs(full.left[from + i] - less.left[from + i]), Math.abs(full.right[from + i] - less.right[from + i])));
      const peak = missing.reduce((a, b) => Math.max(a, b));
      assert.ok(peak > 0.001, `the hit at ${hit.t} s makes no sound`);
      hit.start = ((from + missing.findIndex((v) => v > peak * 0.01)) / rate) * 1000;
    }
  }));
  return hits.map((hit) => hit.start);
}

/** Renders in another thread, at most four at a time. */
let running = 0;
const waiting = [];
async function renderApart(workerData) {
  if (running === 4) await new Promise((resolve) => waiting.push(resolve));
  else running++;
  try {
    return await new Promise((resolve, reject) => {
      const worker = new Worker(new URL("render-worker.mjs", import.meta.url), { workerData });
      worker.once("message", resolve).once("error", reject);
    });
  } finally {
    if (waiting.length) waiting.shift()();
    else running--;
  }
}
