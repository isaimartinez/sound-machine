// Songs whose style is known, to test scripts/style.py. Writes out/style-truth/NAME.wav and NAME.json.
//   node scripts/style_truth.mjs seed 1 2 3        random songs: what is held or struck, how far the filter opens, room, what leaves and when
//   node scripts/style_truth.mjs sisters 101 102    pairs that share how they are built and nothing else: other speed, key, chords and form
//   node scripts/style_truth.mjs score FILE...     pieces of ours, rendered from their scores
// The JSON has every note with the name of its track. Method and results: docs/taste.md.
import { mkdir, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compile, render } from "../src/engines/walzer.mjs";
import { wav24 } from "../src/wav.mjs";

const OUT = fileURLToPath(new URL("../out/style-truth/", import.meta.url));
await mkdir(OUT, { recursive: true });
const [kind, ...wanted] = process.argv.slice(2);
if (!["seed", "sisters", "score"].includes(kind)) throw new Error("Say seed, sisters or score, and which ones.");

/** 24 bars: opening 0-8, drop 8-14, break 14-16, drop 16-24. In the second drop one part leaves for four bars. */
function song(seed, sister) {
  let x = seed; // mulberry32: seeds that follow each other give songs that do not look alike
  const next = () => {
    x = (x + 0x6d2b79f5) | 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (a) => a[Math.floor(next() * a.length)];
  const p = {
    bpm: pick([112, 118, 123, 128, 140]), root: pick(["C", "D", "E", "F", "G", "A"]), mode: pick(["major", "minor"]),
    bass: pick(["sung", "sung", "stabs", "eighths"]), chords: pick(["held", "struck"]), openFrom: pick([250, 500, 1000, 4000]), openTo: 4000,
    room: pick([0, 0.25, 0.6]), leaves: pick(["bass", "kick", "chords", "none"]), bassIn: pick([4, 8]), riser: pick([true, false]), spread: pick([0, 0.4, 0.9]), dirt: pick([0, 1, 2.5]),
  };
  if (sister) {
    // What is not the signature is drawn again, so two sisters never have the same speed or key
    for (let i = 0; i < 7; i++) next();
    p.bpm = [[112, 118, 123], [128, 134, 140]][sister - 1][Math.floor(next() * 3)];
    p.root = [["C", "D", "E"], ["F", "G", "A"]][sister - 1][Math.floor(next() * 3)];
    [p.mode, p.leaves, p.bassIn, p.riser] = [["major", "minor"][sister - 1], ["bass", "kick"][sister - 1], [4, 8][sister - 1], sister === 2];
  }
  const four = sister ? [[0, 5, 2, 6], [5, 3, 0, 4]][sister - 1] : pick([[0, 5, 2, 6], [0, 3, 4, 4], [5, 3, 0, 4]]);
  const line = {
    sung: four.map((r) => `[${r}@10 ${r + 2}@2 ${r + 1}@4]`),
    stabs: four.map((r) => `[${r} ~ ~ ${r} ~ ~ ${r} ~ ~ ~ ${r} ~ ~ ~ ${r} ~]`),
    eighths: four.map((r) => `[~ ${r} ~ ${r} ~ ${r} ~ ${r}]`),
  }[p.bass];
  const without = (part, more) => (p.leaves === part ? `${more} 16-20` : `${more} 16-24`);
  const open = Array.from({ length: 24 }, (_, b) => `[${[0, 1, 2, 3].map((q) => Math.round(p.openFrom * (p.openTo / p.openFrom) ** Math.min((b * 4 + q) / 31, 1))).join(" ")}]`);
  const text = `import { degree, rand, song, sound, stack } from "walzerjs";
const at = (s, o) => degree(s).scale(\`${p.root}\${o}:${p.mode}\`);
const wet = (p) => p.bus(2).roomsize(3).room(${p.room});
const chords = at("<${four.map((r) => `[${r},${r + 2},${r + 4}]`).join(" ")}>", 4);
const kick = sound("kick*4").gain(0.45).during("${without("kick", "8-14")}");
const clap = wet(sound("~ cp ~ cp").hpf(300).gain(0.5)).during("8-14 16-24");
const hats = sound("hh:3*8").velocity("[.5 1]*4").hpf(3200).gain(1.8).during("8-14 16-24");
const bass = at("<${line.join(" ")}>", 2).sound("sawtooth").adsr(0.005, 0.1, 0.9, 0.04).gate(${p.bass === "sung" ? 1 : 0.6}).lpf(700).gain(1.6).duck(0.4, 0.12).during("${without("bass", `${p.bassIn}-14`)}");
const pad = wet(chords${p.chords === "struck" ? '.struct("x ~ ~ x ~ ~ x ~")' : ""}.sound("supersaw").unison(5).detune(0.14).spread(${p.spread}).distort(${p.dirt})
  .adsr(${p.chords === "struck" ? "0.003, 0.14, 0, 0.05" : "0.05, 0.2, 1, 0.2"}).hpf(200).lpf("<${open.join(" ")}>").gain(${(p.chords === "struck" ? 0.5 : 0.25) / (1 + p.dirt)}).duck(0.4, 0.12)).during("${without("chords", "0-16")}");
const riser = sound("pink*16").gate(1.2).hpf("<${Array(24).fill(400).map((v, b) => (b === 6 || b === 14 ? "[500 1000]" : b === 7 || b === 15 ? "[2000 4000]" : v)).join(" ")}>").gain(${p.riser ? 0.6 : 0}).during("6-8 14-16");
export default song({ title: "style ${seed}", bpm: ${p.bpm}, bars: 24, seed: ${seed}, loop: false, tail: 1,
  master: { gain: 1, ceiling: -3, compressor: { threshold: -12, ratio: 2, attack: 0.012, release: 0.1 } } }, { kick, clap, hats, bass, pad, riser });
`;
  return { p, text };
}

for (const one of kind === "sisters" ? wanted.flatMap((n) => [`${n}-1`, `${n}-2`]) : wanted) {
  let file = resolve(one), name = basename(one, ".js"), p = null;
  if (kind !== "score") {
    const [seed, sister] = one.split("-").map(Number), made = song(seed, sister);
    [name, p] = [`${kind === "seed" ? "seed" : "sister"}-${one}`, made.p];
    file = `${OUT}${name}.js`;
    await writeFile(file, made.text);
  }
  const compiled = await compile(file), { score } = compiled, names = score.tracks.map((t) => t.name);
  await writeFile(`${OUT}${name}.json`, JSON.stringify({ name, p, bar: 1 / score.cps, bars: score.cycles,
    events: score.events.filter((e) => e.p?.gain !== 0).map((e) => ({ t: e.t, d: e.d, track: names[e.track], note: e.note ?? null, sound: e.src.sample ?? e.src.wave ?? null })) }));
  await writeFile(`${OUT}${name}.wav`, wav24(await render(compiled)));
  console.log(name, p ? JSON.stringify(p) : "");
}
