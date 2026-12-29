// A finished song and our remake of it, to learn how it is made: the parts of the remake, and one page to change between both at the same bar.
// Private study. Everything stays in out/remake/<id>/, which git ignores. The method is in docs/remake-method.md; scripts/remake.mjs is the command.
//   score.js     the remake, a Walzer score of type track; its bar 1 is the first bar line of the song
//   rows.json    { note, rows: { row of sm apart: [component, or { name, bars: [[from, to]…] }] } }, with bars counted from 1, both ends included
//                "voice": "spoken" when the original voice talks: it has no notes to draw, and what is ours in its row sounds behind it and is not a copy of it
//   original/    what sm apart found, with one FLAC for each row
//   voices/      the main voice and the second one (scripts/remake.py voices)
//   parts/       our components and our mix, in WAV
import { execFile, spawn } from "node:child_process";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { promisify } from "node:util";
import { apartData } from "./apart.mjs";
import { readPcm } from "./audio.mjs";
import { open } from "./engines/index.mjs";
import { demucs } from "./engines/import.mjs";
import { ROOT } from "./export.mjs";
import { ceiling, takeAway } from "./level.mjs";
import { songData, withAudio, writePage } from "./view.mjs";
import { wav24 } from "./wav.mjs";

const run = promisify(execFile), RATE = 48000, FADE = 480; // samples that a row takes to come in when a component changes rows
const SIDES = ["left", "right"];
const JOIN = { hats: ["hats", "snare", "percussion"], back: ["back", "air"] }; // small rows go with their neighbour, or the page is too heavy
const LOW = ["kick", "low", "bass"]; // rows that sound the same in fewer bits
export const folderOf = (id) => join(ROOT, "out", "remake", id);
const exists = (file) => readFile(file).then(() => true, () => false);
const json = async (file) => JSON.parse(await readFile(file, "utf8"));
const quiet = (frames) => ({ left: new Float32Array(frames), right: new Float32Array(frames) });

/** Copies what sm apart found and writes one FLAC for each row, which sm apart keeps only inside its page. */
export async function start(id, song) {
  const folder = folderOf(id), from = join(ROOT, "out", "apart", id), original = join(folder, "original");
  if (!(await exists(join(from, "separated.json")))) throw new Error(`First: npx sm apart ${id === basename(song, ".mp3") ? `${id}.mp3` : "<song>"}`);
  await cp(from, original, { recursive: true });
  const { python, env } = await demucs();
  await run(python, [join(ROOT, "scripts", "apart.py"), song, "--out", original], { env, maxBuffer: 1 << 26 });
  const rows = (await readdir(original)).filter((name) => /^row-\w+\.wav$/.test(name)).map((name) => join(original, name));
  await Promise.all(rows.map((file) => run("ffmpeg", ["-v", "error", "-y", "-i", file, "-sample_fmt", "s16", file.replace(/wav$/, "flac")])));
  await Promise.all(rows.map((file) => rm(file)));
  await writeFile(join(folder, "remake.json"), `${JSON.stringify({ id, song })}\n`);
  return { folder, rows: rows.length };
}

/** Renders the remake to parts/, or only the components named. The mix is never written for a few: it would not hold the others as they are. */
export async function render(id, { score = "score.js", parts = "parts", only = [] } = {}) {
  const folder = folderOf(id), target = join(folder, parts), { groups, mix, part } = (await open(join(folder, score), {})).components();
  const all = Object.values(groups).flat(), unknown = only.filter((name) => !all.includes(name));
  if (unknown.length) throw new Error(`${score} has no ${unknown.join(", ")}. It has: ${all.join(", ")}`);
  await mkdir(target, { recursive: true });
  const save = async (name, audio) => writeFile(join(target, `${name}.wav`), wav24({ sampleRate: RATE, ...audio }));
  await Promise.all([...(only.length ? only : all).map(async (name) => save(name, await part(name))), ...(only.length ? [] : [mix().then((audio) => save("mix", audio))])]);
  return { target, components: only.length || all.length };
}

/** How open each sample is for a component that is in a row only in some bars. */
export function gateOf(bars, bar, frames, rate = RATE, fade = FADE) {
  const gate = new Float32Array(frames).fill(bars ? 0 : 1);
  for (const [a, b] of bars ?? []) {
    const from = Math.round((a - 1) * bar * rate), to = Math.min(frames, Math.round(b * bar * rate));
    for (let i = Math.max(0, from - fade); i < to; i++) gate[i] = Math.max(gate[i], Math.min(1, (i - from + fade) / fade, (to - i) / fade));
  }
  return gate;
}

/** Turns down only the peaks, 5 ms ahead. Turning the whole song down for a few of them would make it too quiet. */
export function limit(audio, top = 0.95, rate = RATE) {
  const gain = ceiling((i) => Math.max(Math.abs(audio.left[i]), Math.abs(audio.right[i])), audio.left.length, top, rate);
  for (const side of SIDES) for (let i = 0; i < gain.length; i++) audio[side][i] *= gain[i];
  return gain.reduce((least, v) => Math.min(least, v), 1);
}

/** The rows of the song as the page shows them: small ones joined, and the voice in two when a second one was found. */
export function theirRows(id, found, sung) {
  const whole = apartData(id, found), small = new Set(Object.entries(JOIN).flatMap(([to, from]) => from.filter((name) => name !== to)));
  const has = (name) => whole.tracks.some((track) => track.name === name);
  const tracks = whole.tracks.filter(({ name }) => !small.has(name) || !has(Object.keys(JOIN).find((to) => JOIN[to].includes(name)))).flatMap((track) => {
    if (track.name === "hats") return [{ ...track, label: "Cymbals and effects", hits: whole.tracks.filter(({ name }) => ["hats", "snare"].includes(name)).flatMap(({ hits }) => hits).sort((a, b) => a.t - b.t) }];
    if (track.name !== "vocals" || !sung) return [track];
    const main = { ...track, label: sung.bars.length ? "Main voice" : "Voice", hits: sung.main, tall: 1.5 };
    return sung.bars.length ? [main, { ...main, name: "voice2", label: "Second voice", hits: sung.second, about: secondVoice(sung.bars) }] : [main];
  });
  return { ...whole, tracks };
}
const secondVoice = (bars) => `Another voice behind the main one: it sings another note, or sings when the main one is silent. It can only be separated when it is wide to the sides. Bars: ${bars.map(([a, b]) => (a === b ? a : `${a} to ${b}`)).join(", ")}.`;

/** The voices of a song where somebody talks: when each phrase sounds, without the tune that talking does not have. */
export function spoken(sung) {
  const joined = (hits) => hits.reduce((out, { t, d }) => {
    const last = out.at(-1);
    if (last && t - (last.t + last.d) < 0.3) last.d = Math.max(last.d, t + d - last.t);
    else out.push({ t, d, force: 1 });
    return out;
  }, []);
  return { ...sung, main: joined(sung.main), second: joined(sung.second), spoken: true };
}

/** Our rows, with the names and the order of theirs. `off` names the components of the score that were silenced on purpose. The voice of the original is there too, in rows of its own: the owner asked for it. */
export function ourRows(theirs, song, rows, found, sung, off = []) {
  const all = new Map(song.tracks.map((track) => [track.name, track]));
  const unknown = Object.entries(rows).flatMap(([row, list]) => list.map((piece) => piece.name ?? piece).filter((name) => !all.has(name)).map((name) => `${row}: ${name}`));
  if (unknown.length) throw new Error(`rows.json names components that the score does not have: ${unknown.join(", ")}`);
  const lost = song.tracks.filter(({ name }) => !off.includes(name) && !Object.values(rows).flat().some((piece) => (piece.name ?? piece) === name)).map(({ name }) => name);
  if (lost.length) throw new Error(`These components are in no row of rows.json, so nobody could switch them off: ${lost.join(", ")}`);
  const inside = ({ bars }, t) => !bars || bars.some(([a, b]) => t >= (a - 1) * song.bar - 0.02 && t < b * song.bar - 0.02);
  const pieces = (name) => (rows[name] ?? []).map((piece) => (typeof piece === "string" ? { name: piece } : piece));
  const nowhere = Object.keys(rows).filter((name) => rows[name].length && !theirs.tracks.some((track) => track.name === name));
  if (nowhere.length) throw new Error(`The song has no row called ${nowhere.join(", ")}. It has: ${theirs.tracks.map(({ name }) => name).join(", ")}`);
  const tracks = theirs.tracks.filter(({ name }) => pieces(name).length).map(({ name, group, label, tall }) => ({
    name, group, label, tall, sounds: [], pieces: pieces(name), about: `What is ours in this row: ${pieces(name).map(({ name }) => name).join(", ")}. All of them are our own sounds.`,
    hits: pieces(name).flatMap((piece) => all.get(piece.name).hits.filter(({ t }) => inside(piece, t))).sort((a, b) => a.t - b.t),
  }));
  if (!sung) return tracks;
  const at = tracks.findIndex(({ name }) => name === "vocals"), group = theirs.tracks.find(({ name }) => name === "vocals")?.group ?? "voice";
  const moved = (hits) => hits.map((hit) => ({ ...hit, t: ((hit.t - found.first) / found.bar) * song.bar })).filter(({ t }) => t >= 0);
  if (at >= 0) Object.assign(tracks[at], sung.spoken ? { name: "behind", label: "Voices behind" } : { name: "synth", label: "Voice on synth", off: true }); // off at the start: the original voice sings the same. Its own name: rows with one name share one switch in both versions
  tracks.splice(at < 0 ? tracks.length : at, 0,
    { name: "vocals", group, label: "Original voice", tall: 1.5, sounds: [], about: "The main voice, separated from the original song. The original voices are the only thing in this version that is not ours.", hits: moved(sung.main) },
    ...(sung.bars.length ? [{ name: "voice2", group, label: "Original second voice", tall: 1.5, sounds: [], about: secondVoice(sung.bars), hits: moved(sung.second) }] : []));
  return tracks;
}

// Two songs with their parts are over 20 MB as MP3, and the app does not open that. Opus takes half.
const opus = (text, kbps) => new Promise((resolve, reject) => {
  const ffmpeg = spawn("ffmpeg", ["-v", "error", "-f", "mp3", "-i", "pipe:0", "-map_metadata", "-1", "-c:a", "libopus", "-b:a", `${kbps}k`, "-f", "ogg", "pipe:1"]), out = [];
  ffmpeg.stdout.on("data", (bytes) => out.push(bytes));
  ffmpeg.stderr.on("data", (line) => console.error(`${line}`));
  ffmpeg.on("error", reject);
  ffmpeg.stdin.on("error", () => {});
  ffmpeg.on("close", (code) => (code ? reject(new Error("ffmpeg could not write Opus")) : resolve(Buffer.concat(out).toString("base64"))));
  ffmpeg.stdin.end(Buffer.from(text, "base64"));
});

/** ref-N and the name of the song, from the tags of the file. Only for the private page: it is never printed. */
async function heading(id, song) {
  const read = async (tag) => (await run("ffprobe", ["-v", "error", "-show_entries", `format_tags=${tag}`, "-of", "default=nw=1:nk=1", song])).stdout.trim();
  const [title, artist] = [(await read("title")).replace(/\s*\[.*?\]/g, ""), (await read("artist")).replace(/ - Topic$/, "")];
  return [id, title, artist].filter(Boolean).join(" · ").replaceAll("&", "&amp;").replaceAll("<", "&lt;");
}

const power = ({ left, right }) => { let sum = 0; for (let i = 0; i < left.length; i++) sum += left[i] ** 2 + right[i] ** 2; return sum / left.length; };
const add = (to, from, gain = null) => { for (const side of SIDES) for (let i = 0; i < to[side].length; i++) to[side][i] += (from[side][i] ?? 0) * (gain ? gain[i] : 1); };

/** One page with "Original" and "Remade". `cut` under 1 makes the rows lighter, never the two mixes. */
export async function page(id, { score = "score.js", cut = 1, target = join(ROOT, "out", "remake", `${id}.html`) } = {}) {
  const folder = folderOf(id), at = (...path) => join(folder, ...path), { song: file } = await json(at("remake.json"));
  const { rows, note, off, voice: kind = "sung" } = await json(at("rows.json")), found = await json(at("original", "apart.json"));
  if (!["sung", "spoken"].includes(kind)) throw new Error(`rows.json: "voice" is "sung" or "spoken", not "${kind}"`);
  const voices = await json(at("voices", "voices.json")).catch(() => null), sung = voices && kind === "spoken" ? spoken(voices) : voices;
  if (!found.bar) throw new Error("sm apart found no bars in this song, so both versions cannot be put side by side.");
  const theirs = theirRows(id, found, sung), { score: written, groups, beats } = (await open(at(score), {})).components(), song = songData("score", { type: "track", score: written, groups, beats });
  const tracks = ourRows(theirs, song, rows, found, sung, off), frames = Math.round(song.seconds * RATE);
  if (sung && !(await exists(at("voices", "main.wav")))) throw new Error(`The voices of ${id} are not on disk. First: scripts/remake.py voices ${id}`);
  const has = new Set(found.rows.map(({ name }) => name));
  const voice = (name) => readPcm(at("voices", `${name === "vocals" ? "main" : "second"}.wav`));
  async function theirPart({ name }) {
    if (sung && (name === "vocals" || name === "voice2")) return voice(name);
    const [first, ...more] = await Promise.all((JOIN[name] ?? [name]).filter((one) => has.has(one)).map((one) => readPcm(at("original", `row-${one}.flac`))));
    for (const one of more) add(first, one);
    return first;
  }
  // The voices of the original, on our bars and at the level that they have in their song
  const lent = new Map(), ourMix = await readPcm(at("parts", "mix.wav"));
  if (sung) {
    const gain = Math.sqrt(power(ourMix) / power(await readPcm(file))), first = Math.round(found.first * RATE);
    for (const { name } of tracks.filter(({ name }) => name === "vocals" || name === "voice2")) {
      const from = await voice(name), to = quiet(frames);
      for (const side of SIDES) for (let i = 0; i < frames; i++) to[side][i] = (from[side][Math.round(first + (i * found.bar) / song.bar)] ?? 0) * gain;
      lent.set(name, to);
    }
  }
  // The synth starts switched off, so the mix is without it
  async function mixed() {
    const out = quiet(frames), all = quiet(frames), synth = tracks.find(({ off }) => off);
    add(out, ourMix);
    if (synth) {
      for (const track of tracks.filter(({ name }) => !lent.has(name))) add(all, await ourPart(track));
      takeAway(out, all, await ourPart(synth), RATE);
    }
    for (const one of lent.values()) add(out, one);
    limit(out);
    return out;
  }
  async function ourPart({ name, pieces }) {
    if (lent.has(name)) return lent.get(name);
    const out = quiet(frames);
    for (const piece of pieces) add(out, await readPcm(at("parts", `${piece.name}.wav`)), gateOf(piece.bars, song.bar, frames));
    return out;
  }
  const place = (t) => Math.max(0, Math.min(song.seconds, Math.round((t - found.first) / found.bar) * song.bar));
  const ours = { ...theirs, ...song, first: 0, loose: false, name: `${id}-ours`, type: "apart", title: `${id}, remade · ${song.bpm} bpm`, about: note ?? "Remade with our own sounds to study how it is made. It is private: it copies the melody and the chords, and is not published.", problems: [], tracks,
    sections: theirs.sections.map(({ name, from, to }) => ({ name, from: place(from), to: place(to) })).filter(({ from, to }) => to > from) };
  delete ours.chords;
  const made = [];
  for (const [data, mix, part] of [[theirs, () => readPcm(file), theirPart], [ours, mixed, ourPart]]) made.push(await withAudio(data, mix, part, true, "0", "320k"));
  const quietest = Math.min(...made.map(({ lufs }) => lufs));
  const audios = await Promise.all(made.flatMap(({ song, sounds }) => sounds.map(({ less, least }, i) => (i ? opus(less, Math.round((LOW.includes(song.tracks[i - 1].name) ? 15 : 24) * cut)) : opus(least, 78)))));
  let next = 0;
  const versions = made.map(({ song, sounds, lufs }, i) => ({ ...song, tracks: song.tracks.map(({ pieces, ...track }) => track), label: ["Original", "Remade"][i], volume: 10 ** ((quietest - lufs) / 20), audio: sounds.map(() => next++) }));
  const { bytes } = await writePage(versions, audios, null, target);
  await writeFile(target, (await readFile(target, "utf8")).replaceAll("You hear the original file", "You hear the whole mix").replaceAll("Original / Remade", await heading(id, file)));
  return { target, bytes, lufs: made.map(({ lufs }) => lufs), rows: versions.map(({ tracks }) => tracks.length) };
}
