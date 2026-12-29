// Compiles a score in a process that cannot touch the computer. A score is code, and compiling is the only moment when it runs.
//
// Two layers, and each one is enough for most of it:
//   1. The permissions of Node: it may read Walzer and compile-apart.mjs, and that is all. Node 24 does not stop the network; from 25 on it does.
//   2. sandbox-exec of macOS, which forbids everything that is not in PROFILE, the network too.
// Besides, the environment is empty, the memory has a limit and it is killed after LIMIT seconds. What this does not cover: docs/isolation.md.
import { execFile, spawn } from "node:child_process";
import { realpath } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { PROGRAM } from "../folders.mjs";

const LIMIT = 10; // seconds; a score takes under half of one
const MOST = 1 << 26; // bytes of the answer; the longest score of this repo gives under one million
const MEMORY = 1024; // MB
const CHILD = fileURLToPath(new URL("compile-apart.mjs", import.meta.url));
const WALZER = join(PROGRAM, "node_modules", "walzerjs");
const SANDBOX = "/usr/bin/sandbox-exec";
const PROFILE = `(version 1)
(deny default)
(allow process-exec (literal (param "NODE")))
(allow file-read* (literal (param "NODE")) (literal (param "CHILD")) (subpath (param "WALZER"))
  (subpath "/usr/lib") (subpath "/System/Library") (literal "/") (literal "/dev/null") (literal "/dev/random") (literal "/dev/urandom"))
(allow file-read-metadata)
(allow sysctl-read)`;

const works = new Map();
/** If the sandbox is there and works. It is not when this program already runs inside another one. */
const sandboxWorks = (path) => works.get(path) ?? works.set(path, promisify(execFile)(path, ["-p", "(version 1)(allow default)", "/usr/bin/true"]).then(() => true, () => false)).get(path);

let warned = false;
/**
 * Runs `job`, { text, source, sounds }, and gives the answer of compile-apart.mjs as it came: data of a program that nobody trusts.
 * `own` says that the score is of this repo: without a sandbox those still compile, with a warning, and no other does.
 * `layers`, `sandbox` and `seconds` are for the tests, to try one layer without the other.
 */
export async function runApart(job, { own = false, layers = ["node", "sandbox"], sandbox = SANDBOX, seconds = LIMIT } = {}) {
  // Its own Node, if SM_COMPILE_NODE says one: the audio is still made by the Node that runs the program.
  const [node, child, walzer] = await Promise.all([process.env.SM_COMPILE_NODE ?? process.execPath, CHILD, WALZER].map((path) => realpath(path)));
  const command = [node, `--max-old-space-size=${MEMORY}`];
  if (layers.includes("node")) command.push("--permission", `--allow-fs-read=${walzer}/`, `--allow-fs-read=${child}`);
  command.push(child, join(walzer, "dist-lib", "index.js"));
  if (layers.includes("sandbox")) {
    if (await sandboxWorks(sandbox)) command.unshift(sandbox, "-p", PROFILE, "-D", `NODE=${node}`, "-D", `CHILD=${child}`, "-D", `WALZER=${walzer}`);
    else if (!own) throw new Error(`Refusing to compile this score: it is code of others, and ${sandbox} does not work here, so nothing would keep it from the network. It comes with macOS, and it does not work inside another sandbox.`);
    else if (!warned) {
      warned = true;
      console.error(`Warning: ${sandbox} does not work here, so the scores of this repo compile with less isolation, and those of another work folder do not compile.`);
    }
  }

  const apart = spawn(command[0], command.slice(1), { cwd: "/", env: {}, stdio: ["pipe", "ignore", "pipe", "pipe"] });
  return new Promise((resolve, reject) => {
    const parts = [], said = [];
    let size = 0, late = false, ticks = 0;
    // Counted in ticks, and not with one timer: while this program is busy with audio it reads no answer, and that time is not of the score.
    const timer = setInterval(() => { if (++ticks >= seconds * 10) { late = true; apart.kill("SIGKILL"); } }, 100);
    apart.stdio[3].on("data", (part) => { if ((size += part.length) > MOST) apart.kill("SIGKILL"); else parts.push(part); });
    apart.stderr.on("data", (part) => { if (said.length < 20) said.push(part); });
    apart.stdin.on("error", () => {}); // it ended before reading: "close" says how
    apart.once("error", (error) => { clearInterval(timer); reject(error); });
    apart.once("close", (code, signal) => {
      clearInterval(timer);
      if (late) return reject(new Error(`The score did not finish compiling in ${seconds} seconds, so it was stopped. It probably has a loop that never ends.`));
      if (size > MOST) return reject(new Error(`The score gives more than ${MOST >> 20} MB of notes, so it was stopped.`));
      try {
        resolve(JSON.parse(Buffer.concat(parts).toString("utf8")));
      } catch {
        const last = clean(Buffer.concat(said).toString("utf8")).trim().split("\n").filter(Boolean).slice(-3).join(" ").slice(0, 300);
        reject(new Error(`The score ended its own process before giving a song (${signal ?? `code ${code}`}).${last && ` It said: ${last}`}`));
      }
    });
    apart.stdin.end(JSON.stringify(job));
  });
}

/** Text of a score, to show: without what would move the cursor or change the colours of a terminal, and not too long. */
export const clean = (text) => String(text).replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/g, " ").slice(0, 4000);
