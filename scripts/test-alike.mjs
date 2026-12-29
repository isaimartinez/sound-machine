// How often `sm like` finds a sound of ours whose name is known, after spoiling it as a finished song would. One line for each kind:
//   node scripts/test-alike.mjs [kind …]      a kind takes about half a minute
// "other take" asks with one recording of a hit and leaves that one out: another take of the same sound is the right answer.
// "gone" leaves the sound out: how far is what is left. From those two, LIMITS in src/alike.mjs.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KINDS, hitProfiles, played, profile, rank, sounded, verdict } from "../src/alike.mjs";
import { readPcm, writeMp3 } from "../src/audio.mjs";
import { hits, ours } from "../src/catalogue.mjs";
import { soundList } from "../src/engines/walzer.mjs";
import { loadAssets } from "../src/licenses.mjs";
import { filter, noise, randomFrom, RATE, room } from "../src/synth.mjs";
import { wav24 } from "../src/wav.mjs";

const folder = await mkdtemp(join(tmpdir(), "alike-")), random = randomFrom(7);
const both = (audio, change) => ({ left: Float32Array.from(change(audio.left, 0)), right: Float32Array.from(change(audio.right, 1)), sampleRate: RATE });
const top = ({ left, right }) => Math.max(...[left, right].map((side) => side.reduce((m, v) => Math.max(m, Math.abs(v)), 0)), 1e-9);
const SPOIL = {
  "mp3 128": async (audio, i) => {
    const wav = join(folder, `${i}.wav`), mp3 = join(folder, `${i}.mp3`), scale = 0.8 / top(audio);
    await writeFile(wav, wav24(both(audio, (side) => side.map((v) => v * scale))));
    await writeMp3(wav, mp3, "128k");
    return readPcm(mp3);
  },
  // Darker by a gentle filter, thinner below, with a room behind and another thing sounding 20 dB under it, from a second before.
  "in a mix": async (audio) => {
    const pad = both(audio, (side) => { const out = new Float32Array(side.length + 1.2 * RATE); out.set(side, RATE); return out; });
    const wet = room({ left: Float64Array.from(pad.left), right: Float64Array.from(pad.right) }, { seconds: 0.5, wet: 0.12 }), level = top(audio) * 0.1;
    return both(wet, (side) => { const under = filter(noise(random, side.length / RATE + 0.01), "low", 3000); return filter(filter(Float64Array.from(side), "low", 11000), "high", 60).map((v, i) => v + under[i] * level); });
  },
};
const middle = (list) => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)], part = (list, p) => list.toSorted((a, b) => a - b)[Math.floor(p * (list.length - 1))];
const percent = (list) => (list.length ? `${Math.round((100 * list.filter(Boolean).length) / list.length)} %` : "-");

const kinds = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(KINDS), table = {};
for (const kind of kinds) {
  let list, sounds;
  const pitched = ["bass", "lead", "chord"].includes(kind);
  if (pitched) {
    list = await played(kind, { bass: [33], lead: [64], chord: [48, 55, 60, 63] }[kind], 0.5);
    if (kind !== "chord") list = list.filter((_, i, all) => all.findIndex(({ call }) => call === all[i].call) === i); // the note itself, and not its octaves
    sounds = list.map(({ call, family, audio }) => ({ call, family, audio }));
  } else {
    const assets = await loadAssets(), family = Object.fromEntries((await hitProfiles(kind)).map((entry) => [entry.call, entry.family]));
    list = await hitProfiles(kind);
    sounds = await ours(assets, [kind]);
    for (const entry of await soundList()) if (entry.group === kind && entry.count) sounds.push(...await hits(entry, assets));
    sounds = sounds.map(({ call, audio }) => ({ call, family: family[call], audio }));
  }
  if (sounds.length > 90) sounds = sounds.filter((_, i) => i % Math.ceil(sounds.length / 90) === 0);
  const row = { sounds: sounds.length }, right = [], gone = [];
  for (const [name, spoil] of Object.entries(SPOIL)) {
    const first = [], three = [];
    await Promise.all([0, 1, 2, 3].map(async (lane) => { for (let i = lane; i < sounds.length; i += 4) {
      const { family, audio } = sounds[i], spoiled = await spoil(audio, `${kind}${i}`), at = name === "in a mix" ? RATE : 0;
      const ranked = rank(profile({ left: spoiled.left.slice(at), right: spoiled.right.slice(at) }, at ? sounded(spoiled, at) : undefined), list, kind);
      first.push(ranked[0].entry.family === family);
      three.push(ranked.slice(0, 3).some(({ entry }) => entry.family === family));
      right.push(ranked.find(({ entry }) => entry.family === family).distance);
      gone.push(ranked.find(({ entry }) => entry.family !== family).distance);
    } }));
    row[name] = percent(first); row[`${name}, first 3`] = percent(three);
  }
  const takes = [], far = [];
  if (!pitched) for (const { call, family, audio } of sounds) {
    const rest = list.filter((entry) => entry.call !== call);
    if (!rest.some((entry) => entry.family === family)) continue;
    const ranked = rank(profile(audio), rest, kind);
    takes.push(ranked[0].entry.family === family);
    far.push(ranked.find(({ entry }) => entry.family === family).distance);
  }
  row["other take"] = percent(takes);
  row["right, dB"] = `${middle(right).toFixed(1)} (90 %: ${part(right, 0.9).toFixed(1)})`;
  if (far.length) row["take, dB"] = `${middle(far).toFixed(1)} (90 %: ${part(far, 0.9).toFixed(1)})`;
  row["gone, dB"] = `${middle(gone).toFixed(1)} (10 %: ${part(gone, 0.1).toFixed(1)})`;
  const said = (list) => ["close", "in doubt", "nothing close"].map((one) => percent(list.map((v) => verdict(v) === one))).join(" / ");
  row["right, said"] = `${said(right)}   close / in doubt / nothing close`;
  row["gone, said"] = said(gone);
  table[kind] = row;
}
console.log(Object.entries(table).map(([kind, row]) => `${kind}\n${Object.entries(row).map(([name, value]) => `  ${name.padEnd(18)}${value}`).join("\n")}`).join("\n"));
await rm(folder, { recursive: true });
