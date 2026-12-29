// sm apart: one HTML page, like that of sm view, for a finished song that the owner gives. See docs/take-apart.md.
// scripts/apart.py takes the song apart; here the page is made. Everything stays in out/, and the page never has the name of the file.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, rm, writeFile } from "node:fs/promises";
import { basename, extname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { readPcm } from "./audio.mjs";
import { demucs } from "./engines/import.mjs";
import { PROGRAM, WORK } from "./folders.mjs";
import { withAudio, writePage } from "./view.mjs";

const run = promisify(execFile);

/** ref-5.mp3 is "ref-5". Any other file is known by the start of its hash, so that no title gets out. */
export function idOf(file, bytes) {
  const name = basename(file, extname(file));
  return /^ref-\d+$/.test(name) ? name : `song-${createHash("sha256").update(bytes).digest("hex").slice(0, 8)}`;
}

const ROWS = { kick: "Kick", low: "Other low hit", snare: "Snare or clap", hats: "Hats and highs", percussion: "Leftovers", bass: "Bass", vocals: "Voice", tune: "Main line", second: "Second line", back: "Chords", air: "Background", other: "Melody and chords" };
const KINDS = { full: "Full", light: "Light", rising: "Rising", beat: "Beat only" };
const KIND = { separated: "separated", split: "split" };
const LOOSE = 4; // seconds that stand for a bar when the bars could not be found
const lists = new Intl.ListFormat("en", { type: "conjunction" });
const chordOf = (key) => { const [note, mode] = key.split(" "); return `${note}${mode === "minor" ? "m" : ""}`; };

/** What the page draws, from the contents of apart.json. */
export function apartData(id, { seconds, bpm, bar, first, problems, quality, harmony, sections, chords, rows, not_voice = [], bar_at }) {
  const loose = !bar, key = `${chordOf(harmony.key)}${harmony.sure ? "" : ` (or ${chordOf(harmony.runner_up)}, not sure)`}`;
  const present = rows.filter(({ share_db }) => share_db > -90), missing = rows.filter((row) => !present.includes(row)).map(({ name }) => ROWS[name]);
  const tracks = present.map(({ name, group, kind, faint, share_db, hits }) => ({
    name, group, label: ROWS[name], tag: faint ? "almost nothing" : KIND[kind], sounds: [], hits, struck: name === "other", tall: { tune: 1.8, second: 1.8, back: 2.5 }[name], // rows that have to show how high each note is
    about: `${kind === "separated" ? "Part separated by the model" : group === "drums" ? "Split of the drums by hits and bands: less certain" : "Our split of what is not drums, bass or voice: less certain"}. It plays ${Math.abs(share_db).toFixed(0)} dB under the whole song.${name === "percussion" ? " It is what no hit explains: toms, noise, hand percussion or remains." : ""}${name === "low" ? " Another low drum, higher in pitch than the kick: nobody knows which." : ""}${name === "tune" ? " It follows the note that is heard most, with its overtones. If the melody is in front, it is the melody; if it is buried, it can be a note of the chords. The octave can be wrong." : ""}${name === "back" ? " The other notes that play at once. Each mark is a note: a long one, a held chord; a short one, an arpeggio or a stab. Some are missing and some should not be there." : ""}${name === "air" ? " What is no written note: air, noise, reverb tails, effects, and some of the body of the chords." : ""}${name === "vocals" ? " If the song has no voice, what plays here is a synth that the model took for one." : ""}${faint ? " It is so little that it can be remains of other parts." : ""}`,
  }));
  const about = [
    `Everything marked here is estimated from the audio. Separated: a model separates the bass, the voice, the melody with the chords and the whole drums, and each keeps remains of the others. Split: those rows are divided afterwards and are less certain; the drums, by hits and bands, and the melody, by following the note that is heard most. "Leftovers" is what no hit explains: toms, noise, hand percussion or remains. The rows of a group, together, sound the same as the separated part.`,
    `A finished mix cannot be divided into each instrument that was recorded: two synths that play the same chords stay together in "Chords". The notes and the chords are the best guess, not the score. And if the song has no voice, the row Voice can hold a synth that the model took for one.`,
    present.some(({ name }) => name === "second") && `"Second line": where two melodies play at once, the upper one goes in "Main line" and the lower one in this row. If it is a long note over an arpeggio, the long one goes in "Main line" and the arpeggio here.`,
    bar_at != null && `Corrected by hand: a bar begins at second ${bar_at}.`,
    not_voice.length && `Corrected by hand: nobody sings in ${not_voice.length > 1 || not_voice[0][0] !== not_voice[0][1] ? "bars" : "bar"} ${lists.format(not_voice.map(([a, b]) => (a === b ? `${a}` : `${a} to ${b}`)))}, and what the model took for a voice is in "Melody and chords".`,
    loose && `No bars or chords are marked, because no steady pulse of four beats was found. The lines come every ${LOOSE} seconds.`,
    missing.length && `Not found: ${lists.format(missing)}.`,
    quality.faults.length && `The file is ${quality.codec} at ${quality.kbps} kbps. A better one may separate more cleanly.`,
  ].filter(Boolean).join("\n");
  return {
    name: id, type: "apart", title: [id, bpm && `${bpm.toFixed(1)} bpm`, key].filter(Boolean).join(" · "), bpm, bar: bar ?? LOOSE, first, loose, seconds, silent: [], tracks, about, problems,
    sections: loose ? [{ name: "No bars", from: 0, to: seconds }] : sections.map(({ name, from, to }) => ({ name: KINDS[name], from, to })),
    ...(chords.length ? { chords } : {}),
  };
}

/** What goes beside the two files of the voice, for whoever opens them in another program. */
export function voiceNote(id, { bpm, first, harmony, voice }) {
  const key = `${chordOf(harmony.key)}${harmony.sure ? "" : ` (o ${chordOf(harmony.runner_up)}, no es seguro)`}`;
  const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, spans = (list) => list.map(([from, to]) => (to - from > 1 ? `${clock(from)} a ${clock(to)}` : clock(from))).join(", ") || "ninguno";
  return [
    `${id}: ${bpm ? `${bpm.toFixed(2)} bpm, el primer compás empieza en el segundo ${first.toFixed(3)}` : "sin tempo fijo"}. Tono: ${key}. Todo es estimado.`,
    `${voice.voice}: la voz sola.\n${voice.without}: la canción sin la voz.`,
    `Los dos son WAV estéreo de 24 bits a ${voice.rate} Hz, empiezan en la misma muestra que el original y juntos suman el original${voice.gain_db ? `, bajado ${Math.abs(voice.gain_db)} dB para que nada sature` : ""}.`,
    `Donde pueden sonar peor. La voz sola: ${spans(voice.worst_voice)}. La canción sin voz: ${spans(voice.worst_without)}. Es una guía, no una medida: el oído decide.`,
    "Uso privado. Para publicar un remix hace falta permiso de la grabación y de la canción, salvo que sea nuestra.",
  ].join("\n\n") + "\n";
}

export async function apartSong(file, target, options = {}) {
  const id = idOf(file, await readFile(file)), folder = join(WORK, "out/apart", id);
  target ??= join(WORK, "out/apart", `${id}.html`);
  const { python, env } = await demucs();
  await run(python, [join(PROGRAM, "scripts/apart.py"), resolve(file), "--out", folder, ...(options.voice ? ["--voice"] : []), ...(options.notVoice ? ["--not-voice", options.notVoice] : []), ...(options.barAt ? ["--bar-at", options.barAt] : [])], { env, maxBuffer: 1 << 26 })
    .catch(({ stderr, message }) => { throw new Error(`The song could not be taken apart:\n${(stderr || message).trim().split("\n").slice(-4).join("\n")}`); });
  const found = JSON.parse(await readFile(join(folder, "apart.json"), "utf8")), files = new Map(found.rows.map((row) => [row.name, row.file]));
  const { song, sounds } = await withAudio(apartData(id, found), () => readPcm(file), ({ name }) => readPcm(join(folder, files.get(name))), false, "7", "128k");
  const page = await writePage([{ ...song, label: id, volume: 1, audio: sounds.map((_, i) => i) }], sounds.map(({ audio }) => audio), sounds.map(({ less }) => less), target, options.panel, sounds.map(({ least }) => least));
  await Promise.all([...files.values()].map((name) => rm(join(folder, name)))); // they are in the page, and take 70 MB each
  if (found.voice) await writeFile(join(folder, `${id}-voz.txt`), voiceNote(id, found));
  return { ...page, id, folder, problems: found.problems, voice: found.voice && [found.voice.voice, found.voice.without, `${id}-voz.txt`].map((name) => join(folder, name)) };
}
