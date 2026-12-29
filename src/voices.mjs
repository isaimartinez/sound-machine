// The sung vowels of library/voices.json. Their audio is on the owner's machine only, and scripts/vowel.py plays them, so a score of
// Walzer cannot call them: they are for lines made outside, and for the search. Without the audio or demucs there are none.
import { execFile } from "node:child_process";
import { access, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { readPcm } from "./audio.mjs";
import { demucs } from "./engines/import.mjs";
import { ROOT } from "./export.mjs";
import known from "../library/voices.json" with { type: "json" };

const run = promisify(execFile);

/** The vowels that can be played here. */
export async function voices() {
  const home = await demucs().catch(() => undefined);
  if (!home) return [];
  const folder = join(home.home, "voices"), here = await Promise.all(known.voices.map(({ name }) => access(join(folder, `${name}.wav`)).then(() => true, () => false)));
  return known.voices.filter((_, i) => here[i]);
}

/** Plays [[MIDI note or null, seconds], …] with a vowel. */
export async function sing(name, parts) {
  const { python, env } = await demucs(), folder = await mkdtemp(join(tmpdir(), "vowel-")), file = join(folder, "line.wav");
  try {
    await run(python, [join(ROOT, "scripts/vowel.py"), file, name, ...parts.map(([note, seconds]) => `${note ?? "r"}:${seconds}`)], { env });
    return await readPcm(file);
  } finally { await rm(folder, { recursive: true }); }
}
