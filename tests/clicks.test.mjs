// The click test: does each time in beats.json land on the hit you hear?
//
// Clicks are placed from beats.json alone and measured in the finished WAV. The hits are measured
// apart, in the finished mix: a few are muted at a time, and what is missing from the new render
// is those hits. The first sample above 1 % of a hit's peak is where it starts.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildBeats, scoreHits } from "../src/beats.mjs";
import { clicksInFile } from "../src/clicks.mjs";
import { compile, hitStarts, render, renderApart } from "../src/engines/walzer.mjs";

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

  await mkdir(OUT, { recursive: true });
  const clicks = await clicksInFile(full, beats.hits, OUT);
  const quick = scoreHits(compiled.score);
  const measured = await Promise.all(Object.values(DRUMS).map((tracks) => hitsInMix(compiled, full, tracks)));
  let worst = 0;
  for (const [d, drum] of Object.keys(DRUMS).entries()) {
    const hits = measured[d];
    assert.equal(clicks[drum].length, hits.length, `${drum}: as many clicks as hits`);
    const errors = clicks[drum].map((click, i) => click - hits[i]);
    const largest = errors.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a));
    t.diagnostic(`${drum}: ${hits.length} hits, largest error ${largest.toFixed(2)} ms`);
    if (Math.abs(largest) > Math.abs(worst)) worst = largest;
    // sm check measures each hit on its own, which is much faster. Both ways must agree.
    const alone = await hitStarts(compiled, quick[drum]);
    assert.equal(alone.length, hits.length);
    const apart = Math.max(...alone.map((start, i) => Math.abs(start - hits[i])));
    t.diagnostic(`${drum}: alone and in the mix, at most ${apart.toFixed(2)} ms apart`);
    assert.ok(apart <= 0.5, `${drum}: ${apart} ms between the two ways of measuring`);
  }
  t.diagnostic(`largest error ${worst.toFixed(2)} ms (negative: the click comes first)`);
  assert.ok(Math.abs(worst) <= LIMIT_MS, `a click is ${worst.toFixed(2)} ms away from its hit`);
});

test("the tail of one hit is not taken for the start of the next", async () => {
  const compiled = await compile(at("fixtures/long-tail.js"));
  const { kick } = scoreHits(compiled.score);
  assert.equal(kick.length, 4);
  for (const [i, start] of (await hitStarts(compiled, kick)).entries()) {
    const late = start - kick[i].t * 1000;
    assert.ok(late > -1 && late < 5, `kick ${i + 1} is measured ${late.toFixed(1)} ms after its time`);
  }
});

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
