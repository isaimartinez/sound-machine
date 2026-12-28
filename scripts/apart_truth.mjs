// Songs of ours taken apart by the score, which is the truth that scripts/apart_test.py compares with.
//   node scripts/apart_truth.mjs scores/edm/big-room-2.js …
// Writes out/apart-truth/NAME/: mix.wav, one WAV for each true part, before the master chain, and truth.json with every hit and note.
// Method and results: docs/take-apart.md.
import { mkdir, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { scoreHits } from "../src/beats.mjs";
import { open } from "../src/engines/index.mjs";
import { compile, renderPart } from "../src/engines/walzer.mjs";
import { ROOT } from "../src/export.mjs";
import { wav24 } from "../src/wav.mjs";

const HATS = /^uzu\/(hh|oh|rd|cr)|^sp-(hh|oh|rd|cr)|crash|hihat|cymbal|shaker/;
const OUT = join(ROOT, "out/apart-truth");
const silent = (p = {}) => p.gain === 0 || p.velocity === 0 || p.postgain === 0;

for (const file of process.argv.slice(2).map((path) => resolve(path))) {
  const name = basename(file, ".js"), folder = join(OUT, name), job = await open(file), compiled = await compile(file);
  const { score, groups, beats, mix } = job.components(), names = score.tracks.map((track) => track.name);
  const hits = scoreHits(score), kinds = new Map();
  for (const kind of ["kick", "snare"]) for (const { events } of hits[kind]) for (const i of events) kinds.set(i, kind);
  const group = (e) => Object.keys(groups).find((key) => groups[key].includes(names[e.track]));
  // One recording is one kind of drum, also when a track has several.
  const partOf = (e, i) => (group(e) !== "drums" ? group(e) : kinds.get(i) ?? (HATS.test(e.src.sample ?? "") ? "hats" : "percussion"));
  const parts = score.events.map(partOf);

  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "mix.wav"), wav24(await mix()));
  for (const part of new Set(parts)) {
    const events = score.events.map((e, i) => (parts[i] === part ? e : { ...e, p: { ...e.p, gain: 0 } }));
    await writeFile(join(folder, `${part}.wav`), wav24(await renderPart({ ...compiled, score: { ...compiled.score, events } }, names)));
  }
  const events = score.events.flatMap((e, i) => (silent(e.p) || e.t >= score.seconds ? [] : [{ t: e.t, d: e.d, part: parts[i], track: names[e.track], note: e.note ?? null, sound: e.src.sample ?? e.src.wave, force: (e.p?.velocity ?? 1) * (e.p?.gain ?? 1) }]));
  await writeFile(join(folder, "truth.json"), JSON.stringify({ name, bpm: beats.bpm, bar: 240 / beats.bpm, seconds: beats.duration / 1000, sections: beats.sections, kick: hits.kick.map(({ t }) => t), snare: hits.snare.map(({ t }) => t), events }));
  console.log(name, (beats.duration / 1000).toFixed(1), "s", [...new Set(parts)].join(" "));
}
