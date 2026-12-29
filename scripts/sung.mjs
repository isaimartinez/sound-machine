// A score whose rows are sung by the vowels of the library, as a page and a WAV file: node scripts/sung.mjs scores/practice/vowels-1.js
// A row is sung if it has the name of a vowel (vowel_soul). Walzer cannot do it, so it plays the rest; scripts/sung.py sings the notes of those
// rows, each one as loud as the synth that the score has in its place, and the two are added. Only on the owner's machine: the vowels are not in git.
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, relative, resolve } from "node:path";
import { promisify } from "node:util";
import { loudness, readPcm } from "../src/audio.mjs";
import { scoreHits } from "../src/beats.mjs";
import { open } from "../src/engines/index.mjs";
import { demucs } from "../src/engines/import.mjs";
import { compile, renderApart, renderPart } from "../src/engines/walzer.mjs";
import { ROOT } from "../src/export.mjs";
import { limit } from "../src/remake.mjs";
import { pageFor, songData, withAudio, writePage } from "../src/view.mjs";
import { voices } from "../src/voices.mjs";
import { wav24 } from "../src/wav.mjs";

const LABEL = { vowel_soul: "Round voice", vowel_bright: "Bright voice", vowel_soft: "Soft voice" }, TOP = 10 ** (-2.2 / 20);
const file = resolve(process.argv[2] ?? ""), known = (await voices()).map(({ name }) => name);
const compiled = await compile(file), { score, sources } = compiled, indexOf = (name) => score.tracks.findIndex((track) => track.name === name);
const sung = score.tracks.map(({ name }) => name).filter((name) => name.startsWith("vowel_")), missing = sung.filter((name) => !known.includes(name));
if (!sung.length || missing.length) throw new Error(sung.length ? `These vowels are not on this machine: ${missing.join(", ")}` : "No row of this score has the name of a vowel.");

const folder = await mkdtemp(join(tmpdir(), "sung-"));
try {
  const kicks = scoreHits(score).kick.map(({ t }) => [t, 0.3]), seconds = score.seconds + (score.tail ?? 0);
  // lead_aah has several layers for each note: one of them is enough.
  const notes = (name) => { const seen = new Map(); for (const { track, t, d, note, p = {} } of score.events) if (track === indexOf(name) && note != null) seen.set(`${t.toFixed(3)}/${Math.round(note)}`, [t, t + d, Math.round(note), p.gain ?? 1]); return [...seen.values()]; };
  const lines = sung.map((name) => ({ name, out: join(folder, `${name}.wav`), seconds, kicks, room: 0.35, notes: notes(name) }));
  const { python, env } = await demucs();
  await Promise.all(lines.map(async (line) => { const job = join(folder, `${line.name}.json`); await writeFile(job, JSON.stringify({ lines: [line] })); await promisify(execFile)(python, ["-B", join(ROOT, "scripts/sung.py"), job], { env }); }));

  const loud = async (audio) => { const path = join(folder, `${Math.random()}.wav`); await writeFile(path, wav24({ sampleRate: 48000, ...audio })); return (await loudness(path)).lufs; };
  const parts = Object.fromEntries(await Promise.all(sung.map(async (name) => {
    const [synth, voice] = await Promise.all([renderPart(compiled, [name]), readPcm(join(folder, `${name}.wav`))]), gain = 10 ** ((await loud(synth) - await loud(voice)) / 20);
    return [name, { left: voice.left.map((v) => v * gain), right: voice.right.map((v) => v * gain) }];
  })));
  const rest = await renderApart({ sources, score: { ...score, events: score.events.filter(({ track }) => !sung.includes(score.tracks[track].name)) } });
  for (const part of Object.values(parts)) for (const side of ["left", "right"]) for (let i = 0; i < rest[side].length; i++) rest[side][i] += part[side][i] ?? 0;
  const pressed = limit(rest, TOP), name = basename(file, ".js"), job = await open(file), { groups, beats, part } = job.components();
  const target = join(ROOT, "out", "sung", relative(join(ROOT, "scores"), file).replace(/\.js$/, ".wav"));
  await mkdir(resolve(target, ".."), { recursive: true });
  await writeFile(target, wav24({ ...rest, sampleRate: 48000 }));
  const song = songData(name, { ...job, score, groups, beats });
  for (const track of song.tracks) track.label = LABEL[track.name] ?? track.label;
  const { sounds, song: ready, lufs } = await withAudio(song, async () => rest, ({ name }) => parts[name] ?? part(name));
  ready.volume = 1; ready.label = ready.title;
  ready.audio = sounds.map((_, i) => i);
  const page = await writePage([ready], sounds.map(({ audio }) => audio), sounds.map(({ less }) => less), pageFor(file));
  const { lufs: all, ...more } = await loudness(target);
  console.log(`${relative(ROOT, page.target)}: ${(page.bytes / 1e6).toFixed(1)} MB, ${page.tracks} rows\n${relative(ROOT, target)}: ${all} LUFS, ${JSON.stringify(more)}; the limiter took at most ${(-20 * Math.log10(pressed)).toFixed(1)} dB`);
} finally { await rm(folder, { recursive: true }); }
