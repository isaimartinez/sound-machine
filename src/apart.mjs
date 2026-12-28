// sm apart: one HTML page, like that of sm view, for a finished song that the owner gives. See docs/take-apart.md.
// scripts/apart.py takes the song apart; here the page is made. Everything stays in out/, and the page never has the name of the file.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, rm, writeFile } from "node:fs/promises";
import { basename, extname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { readPcm } from "./audio.mjs";
import { demucs } from "./engines/import.mjs";
import { ROOT } from "./export.mjs";
import { withAudio, writePage } from "./view.mjs";

const run = promisify(execFile);

/** ref-5.mp3 is "ref-5". Any other file is known by the start of its hash, so that no title gets out. */
export function idOf(file, bytes) {
  const name = basename(file, extname(file));
  return /^ref-\d+$/.test(name) ? name : `song-${createHash("sha256").update(bytes).digest("hex").slice(0, 8)}`;
}

const ROWS = { kick: "Kick", low: "Otro golpe grave", snare: "Snare o clap", hats: "Hats y agudos", percussion: "Lo que sobra", bass: "Bajo", vocals: "Voz", tune: "Línea principal", second: "Segunda línea", back: "Acordes", air: "Fondo", other: "Melodía y acordes" };
const KINDS = { full: "Con todo", light: "Ligera", rising: "Subiendo", beat: "Solo ritmo" };
const KIND = { separated: "separado", split: "división" };
const LOOSE = 4; // seconds that stand for a bar when the bars could not be found
const lists = new Intl.ListFormat("es", { type: "conjunction" });
const spanish = (key) => { const [note, mode] = key.split(" "); return `${note}${mode === "minor" ? "m" : ""}`; };

/** What the page draws, from the contents of apart.json. */
export function apartData(id, { seconds, bpm, bar, first, problems, quality, harmony, sections, chords, rows, not_voice = [] }) {
  const loose = !bar, key = `${spanish(harmony.key)}${harmony.sure ? "" : ` (o ${spanish(harmony.runner_up)}, no es seguro)`}`;
  const present = rows.filter(({ share_db }) => share_db > -90), missing = rows.filter((row) => !present.includes(row)).map(({ name }) => ROWS[name]);
  const tracks = present.map(({ name, group, kind, faint, share_db, hits }) => ({
    name, group, label: ROWS[name], tag: faint ? "casi nada" : KIND[kind], sounds: [], hits, struck: name === "other", tall: { tune: 1.8, second: 1.8, back: 2.5 }[name], // rows that have to show how high each note is
    about: `${kind === "separated" ? "Parte separada por el modelo" : group === "drums" ? "División de la batería por golpes y bandas: menos segura" : "División nuestra de lo que no es batería, bajo ni voz: menos segura"}. Suena ${Math.abs(share_db).toFixed(0)} dB por debajo de la canción completa.${name === "percussion" ? " Es lo que ningún golpe explica: toms, ruido, percusión de mano o restos." : ""}${name === "low" ? " Otro tambor grave, de tono más alto que el kick: no se sabe cuál." : ""}${name === "tune" ? " Sigue la nota que más se oye, con sus armónicos. Si la melodía va al frente, es la melodía; si va enterrada, puede ser una nota de los acordes. La octava puede fallar." : ""}${name === "back" ? " Las demás notas que suenan a la vez. Cada marca es una nota: larga, un acorde sostenido; corta, un arpegio o un golpe. Faltan algunas y sobran otras." : ""}${name === "air" ? " Lo que no es ninguna nota escrita: aire, ruido, colas de reverb, efectos, y algo del cuerpo de los acordes." : ""}${name === "vocals" ? " Si la canción no tiene voz, aquí suena un sinte que el modelo confundió con una." : ""}${faint ? " Es tan poco que pueden ser restos de otras partes." : ""}`,
  }));
  const about = [
    `Todo lo que se marca aquí es estimado del audio. Separado: el bajo, la voz, la melodía con los acordes y la batería completa los separa un modelo, y en cada uno quedan restos de los otros. División: esas filas se parten después y son menos seguras; la batería, por golpes y bandas, y la melodía, siguiendo la nota que más se oye. "Lo que sobra" es lo que ningún golpe explica: toms, ruido, percusión de mano o restos. Las filas de un grupo, juntas, suenan igual que la parte separada.`,
    `Una mezcla terminada no se puede partir en cada instrumento que se grabó: dos sintes que tocan los mismos acordes se quedan juntos en "Acordes". Las notas y los acordes son la mejor aproximación, no la partitura. Y si la canción no tiene voz, la fila Voz puede traer un sinte que el modelo confundió con una.`,
    present.some(({ name }) => name === "second") && `"Segunda línea": donde suenan dos melodías a la vez, la de arriba va en "Línea principal" y la de abajo en esta fila. Si es una nota larga sobre un arpegio, la larga va en "Línea principal" y el arpegio aquí.`,
    not_voice.length && `Corregido a mano: nadie canta en ${not_voice.length > 1 || not_voice[0][0] !== not_voice[0][1] ? "los compases" : "el compás"} ${lists.format(not_voice.map(([a, b]) => (a === b ? `${a}` : `${a} a ${b}`)))}, y lo que el modelo tomó por voz está en "Melodía y acordes".`,
    loose && `No se marcaron compases ni acordes, porque no se encontró un pulso fijo de cuatro tiempos. Las líneas van cada ${LOOSE} segundos.`,
    missing.length && `No se encontró: ${lists.format(missing)}.`,
    quality.faults.length && `El archivo es ${quality.codec} a ${quality.kbps} kbps. Uno mejor puede separar más limpio.`,
  ].filter(Boolean).join("\n");
  return {
    name: id, type: "apart", title: [id, bpm && `${bpm.toFixed(1)} bpm`, key].filter(Boolean).join(" · "), bpm, bar: bar ?? LOOSE, first, loose, seconds, silent: [], tracks, about, problems,
    sections: loose ? [{ name: "Sin compases", from: 0, to: seconds }] : sections.map(({ name, from, to }) => ({ name: KINDS[name], from, to })),
    ...(chords.length ? { chords } : {}),
  };
}

/** What goes beside the two files of the voice, for whoever opens them in another program. */
export function voiceNote(id, { bpm, first, harmony, voice }) {
  const key = `${spanish(harmony.key)}${harmony.sure ? "" : ` (o ${spanish(harmony.runner_up)}, no es seguro)`}`;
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
  const id = idOf(file, await readFile(file)), folder = join(ROOT, "out/apart", id);
  target ??= join(ROOT, "out/apart", `${id}.html`);
  const { python, env } = await demucs();
  await run(python, [join(ROOT, "scripts/apart.py"), resolve(file), "--out", folder, ...(options.voice ? ["--voice"] : []), ...(options.notVoice ? ["--not-voice", options.notVoice] : [])], { env, maxBuffer: 1 << 26 })
    .catch(({ stderr, message }) => { throw new Error(`The song could not be taken apart:\n${(stderr || message).trim().split("\n").slice(-4).join("\n")}`); });
  const found = JSON.parse(await readFile(join(folder, "apart.json"), "utf8")), files = new Map(found.rows.map((row) => [row.name, row.file]));
  const { song, sounds } = await withAudio(apartData(id, found), () => readPcm(file), ({ name }) => readPcm(join(folder, files.get(name))), false, "7", "128k");
  const page = await writePage([{ ...song, label: id, volume: 1, audio: sounds.map((_, i) => i) }], sounds.map(({ audio }) => audio), sounds.map(({ less }) => less), target, options.panel, sounds.map(({ least }) => least));
  await Promise.all([...files.values()].map((name) => rm(join(folder, name)))); // they are in the page, and take 70 MB each
  if (found.voice) await writeFile(join(folder, `${id}-voz.txt`), voiceNote(id, found));
  return { ...page, id, folder, problems: found.problems, voice: found.voice && [found.voice.voice, found.voice.without, `${id}-voz.txt`].map((name) => join(folder, name)) };
}
