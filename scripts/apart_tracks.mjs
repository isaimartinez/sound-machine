// Every synth of our songs on its own, which is the truth for splitting what the model calls "other".
//   node scripts/apart_tracks.mjs scores/edm/big-room-2.js …
//   node scripts/apart_tracks.mjs scores/edm/big-room-2.js=pressure …   only those tracks, of any group; more than one with commas
// Writes out/apart-truth/NAME/tracks/TRACK.wav for each track of the melody group, before the master chain. See docs/take-apart.md.
import { mkdir, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { open } from "../src/engines/index.mjs";
import { compile, renderPart } from "../src/engines/walzer.mjs";
import { ROOT } from "../src/export.mjs";
import { wav24 } from "../src/wav.mjs";

for (const [path, only] of process.argv.slice(2).map((arg) => arg.split("="))) {
  const file = resolve(path);
  const name = basename(file, ".js"), folder = join(ROOT, "out/apart-truth", name, "tracks"), compiled = await compile(file);
  const { score, groups } = (await open(file)).components(), names = score.tracks.map((track) => track.name);
  const wanted = only?.split(",") ?? groups.melody;
  await mkdir(folder, { recursive: true });
  for (const track of wanted) {
    const events = score.events.map((e) => (names[e.track] === track ? e : { ...e, p: { ...e.p, gain: 0 } }));
    await writeFile(join(folder, `${track}.wav`), wav24(await renderPart({ ...compiled, score: { ...compiled.score, events } }, names)));
  }
  console.log(name, wanted.join(" "));
}
