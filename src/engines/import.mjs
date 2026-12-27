// The "import" engine: a finished audio that the owner brings, with its licence. The score is a small
// JSON file, { "engine": "import", "audio": "imports/song.wav", "title": "Song" }; "type" and "loop"
// are optional. The audio must be in assets.json as "use": "final", known by its SHA-256.
//
// Nobody wrote down when things happen in it, so its beats.json is estimated: hits by
// scripts/detect_hits.py, tempo and bar lines by scripts/taste.py. Its stems are not separated.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { readPcm } from "../audio.mjs";
import { fromDetectedHits } from "../beats.mjs";
import { wav24 } from "../wav.mjs";

const run = promisify(execFile);
const ROOT = fileURLToPath(new URL("../..", import.meta.url));

export async function open({ audio, title, type = "track", loop = false }, file) {
  if (typeof audio !== "string" || !audio) throw new Error(`${file}: "audio" must be the path of the file to import`);
  const path = resolve(ROOT, audio);
  const bytes = await readFile(path); // the bytes that are checked are the bytes that are used
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  return {
    engine: "import", title: title ?? basename(path, extname(path)), type, loop, credits: [],
    recordings: [{ name: basename(path), sha256 }],
    async render() {
      const folder = await mkdtemp(join(tmpdir(), "sm-import-"));
      try {
        const copy = join(folder, `original${extname(path)}`), name = `import-${sha256.slice(0, 12)}`;
        await writeFile(copy, bytes);
        const mix = await readPcm(copy);
        // The times must fit the exported audio, so they are measured in it and not in the original.
        await writeFile(join(folder, `${name}.wav`), wav24(mix));
        return { mix, stems: null, beats: await estimate(folder, name, mix.left.length / mix.sampleRate) };
      } finally {
        await rm(folder, { recursive: true });
      }
    },
    hitStarts: null, loopEnd: null,
  };
}

async function estimate(folder, name, seconds) {
  const { python, env } = await demucs();
  const audio = join(folder, `${name}.wav`);
  const script = (file, ...args) => run(python, [join(ROOT, "scripts", file), ...args], { env, maxBuffer: 1 << 26 });
  await script("detect_hits.py", "--out", folder, audio);
  const hits = JSON.parse(await readFile(join(folder, `${name}.found.json`), "utf8"));
  let grid;
  try {
    await script("taste.py", "read", audio, "--name", name);
    const [song] = JSON.parse(await readFile(join(ROOT, "out", "taste", name, "profile.json"), "utf8")).songs;
    // A song with problems has no steady tempo, so it gets no beats.
    if (!song.problems.length) grid = { bpm: song.tempo.bpm, firstBar: song.first_bar_at };
  } catch (error) {
    // Without drums, or under four bars, the reader stops with a message. Anything else is a fault.
    if (!/no drums found|too short/.test(error.stderr ?? "")) throw error;
  }
  return fromDetectedHits(hits, seconds, grid);
}

/** demucs lives in .engines of the main checkout, which a git worktree does not have. */
async function demucs() {
  const { stdout } = await run("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: ROOT });
  const home = join(dirname(stdout.trim()), ".engines", "demucs"), python = join(home, "venv", "bin", "python");
  await readFile(python).catch(() => { throw new Error(`The import engine needs demucs to estimate the beats; it is not in ${home}`); });
  return { python, env: { ...process.env, TORCH_HOME: join(home, "torch"), PYTHONDONTWRITEBYTECODE: "1" } };
}
