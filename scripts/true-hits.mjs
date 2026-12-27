// Phase 0: writes the exact time of every kick and snare/clap of each sketch, read from the
// compiled score. These are the reference for scripts/detect_hits.py.
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { compile } from "../src/engines/walzer.mjs";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const KICK = /^(sp-bd-haus|sp-bd-808|sp-bd-jazz|uzu\/bd)/;
const SNARE = /^(uzu\/(sd|cp)|sp-sn)/;
// sp-bd-jazz is the soft kick of the tribal build. Layers of one hit are a few ms apart at most.
const distinct = (times) => times.sort((a, b) => a - b).filter((t, i, all) => !i || t - all[i - 1] > 0.02);

await mkdir(at("out/hits"), { recursive: true });
for (const name of process.argv.slice(2)) {
  const { score } = await compile(at(`scores/sketches/${name}.js`));
  const times = (pattern) => distinct(score.events.filter((e) => pattern.test(e.src.sample ?? "")).map((e) => e.t));
  const hits = { kick: times(KICK), snare: times(SNARE) };
  await writeFile(at(`out/hits/${name}.true.json`), JSON.stringify(hits));
  console.log(name, "kicks", hits.kick.length, "snares/claps", hits.snare.length);
}
