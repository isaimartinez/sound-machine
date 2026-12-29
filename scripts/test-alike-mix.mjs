// How often `sm like` finds the sounds of a finished song: three short songs of ours are mixed, taken apart by demucs, and asked for
// by the parts, as the remake method does. Needs demucs, and three minutes of processor.
//   node scripts/test-alike-mix.mjs [kind,kind …]
import { execFile } from "node:child_process";
import { access, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { alike } from "../src/alike.mjs";
import { readPcm } from "../src/audio.mjs";
import { demucs } from "../src/engines/import.mjs";
import { compileSource, renderApart } from "../src/engines/walzer.mjs";
import { ROOT } from "../src/export.mjs";
import { wav24 } from "../src/wav.mjs";

const SONGS = [
  { kick: "kick_tight", clap: "clap_wide", hat: "hat_air", open: "hat_open", bass: "bass_roller", lead: "lead_square", chord: "chord_wide" },
  { kick: "kick_long", snare: "snare_crack", hat: "hat_crisp", open: "oh:2", bass: "bass_ladder", lead: "lead_festival", chord: "chord_stabs" },
  { kick: "kick", clap: "cp:0", hat: "hh:0", open: "hat_half", bass: "bass_reese", lead: "lead_soft", chord: "chord_pad" },
];
const score = (s) => `import { ${s.bass}, ${s.lead}, ${s.chord} } from "library/instruments.js";
import { note, song, sound } from "walzerjs";
export default song({ bpm: 120, bars: 8, seed: 5, loop: false, tail: 1, master: { gain: 0.9, ceiling: -3 } }, {
  kick: sound("${s.kick}*4").gain(0.5),
  clap: sound("~ ${s.clap ?? s.snare} ~ ${s.clap ?? s.snare}").gain(0.4),
  hats: sound("[~ ${s.hat} ~ ${s.hat}]*4").gain(0.4),
  open: sound("[~ ~ ${s.open} ~]*4").gain(0.4),
  low: ${s.bass}(note("<[~ a1 a1 a1]*2 [~ f1 f1 g1]*2>")).gain(0.6).duck(0.7, 0.1),
  lead: ${s.lead}(note("<[a4 c5 e5 c5] [f4 a4 c5 ~]>")).gain(0.4).duck(0.3, 0.1).during("2-8"),
  chords: ${s.chord}(note("<[a3,c4,e4] [f3,a3,c4]>").struct("x ~ x ~")).gain(0.3).duck(0.6, 0.15),
});
`;
// Where each one is heard, in seconds, and for how long. The clap is always over a kick and the hats over its tail; the lead
// and the chords are asked for where the other one is silent, because demucs leaves both in one part.
const ASK = { kick: ["drums", [1, 3, 5], 0.24], clap: ["drums", [0.5, 1.5, 2.5], 0.24], snare: ["drums", [0.5, 1.5, 2.5], 0.24], hat: ["drums", [0.125, 1.125, 2.125], 0.12], open: ["drums", [0.25, 1.25, 2.25], 0.12], bass: ["bass", [0.25, 0.75, 1.25], 0.24, [33]], lead: ["other", [4.5, 8.5, 12.5], 0.48, [72]], chord: ["other", [0, 1], 0.48, [57, 60, 64]] };

const only = process.argv[2]?.split(",") ?? Object.keys(ASK), { python, env } = await demucs(), tally = {};
for (const [i, sounds] of SONGS.entries()) {
  const folder = join(ROOT, "out/like-test", `song-${i + 1}`), wav = join(folder, "mix.wav");
  await mkdir(folder, { recursive: true });
  if (!(await access(join(folder, "other.flac")).then(() => true, () => false))) {
    await writeFile(wav, wav24(await renderApart(await compileSource(score(sounds), { own: true }))));
    await promisify(execFile)(python, [join(ROOT, "scripts/apart.py"), wav, "--out", folder], { env, maxBuffer: 1 << 26 });
  }
  for (const source of ["whole song", "parts"]) for (const [role, name] of Object.entries(sounds)) {
    if (!only.includes(role)) continue;
    const [part, times, seconds, notes] = ASK[role], kind = role === "open" ? "hat" : role;
    const audio = await readPcm(source === "parts" ? join(folder, `${part}.flac`) : wav);
    for (const from of times) {
      const { answer, results } = await alike(audio, kind, { from, to: from + seconds, notes, count: 200 });
      const place = results.findIndex(({ call }) => call.split(":")[0] === name.split(":")[0]);
      console.log(`${source.padEnd(11)} ${i + 1} ${role.padEnd(6)}${name.padEnd(14)} ${String(from).padEnd(6)} place ${place + 1} of ${results.length}, ${results[place].distance} dB; first ${results[0].call}, ${results[0].distance} dB, ${answer}`);
      (tally[`${source}, ${kind}`] ??= []).push({ place, answer });
    }
  }
}
for (const [name, list] of Object.entries(tally).sort()) console.log(`${name.padEnd(20)} first ${list.filter(({ place }) => place === 0).length}, in the first 5 ${list.filter(({ place }) => place < 5).length}, of ${list.length}. Said: ${["close", "in doubt", "nothing close"].map((one) => `${one} ${list.filter(({ answer }) => answer === one).length}`).join(", ")}. Close and wrong: ${list.filter(({ place, answer }) => place && answer === "close").length}`);
