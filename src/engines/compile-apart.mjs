// Runs one score and compiles it, and nothing else. isolate.mjs starts it in a process of its own that cannot touch the computer.
//   node compile-apart.mjs <walzerjs/dist-lib/index.js>      { text, source, sounds } comes in as JSON, and the answer goes out by file 3
//
// The score runs in this process, so it can change anything here, the answer too. Whoever reads the answer has to check it.
import { WriteStream } from "node:fs";
import { text as read } from "node:stream/consumers";
import { pathToFileURL } from "node:url";

const RULE = "A score only writes music: it may not read or write files, use the network, start programs or read environment variables.";
// What a block looks like from inside: the words of Node's permissions, or the error of the system when the sandbox is what stops it.
const BLOCKED = [
  [/--allow-child-process|\bspawn\w* .*EPERM/, "start another program"],
  [/--allow-net|fetch failed|getaddrinfo|\bconnect E/, "use the network"],
  [/--allow-fs-write|EPERM.*\b(mkdir|unlink|rename|rmdir|copyfile|symlink)\b/, "write files"],
  [/--allow-fs-read|EPERM.*\b(open|scandir|l?stat|read\w*|access)\b/, "read files of this computer"],
  [/--allow-(worker|addons|wasi|inspector)/, "leave its own process"],
  [/\bkill EPERM/, "stop another program"],
  [/--allow-env/, "read environment variables"], // the words of closed(), below: Node has no such permission
];

/** The message of an error, or what the score tried when it was stopped. Keeps the line that Walzer gives. */
function explain(error) {
  const message = String(error?.message ?? error), all = `${message} ${error?.cause?.message ?? ""} ${error?.cause?.code ?? ""}`;
  const tried = BLOCKED.find(([words]) => words.test(all))?.[1];
  return tried ? `${message.match(/^Line \d+: /)?.[0] ?? ""}The score tries to ${tried}. ${RULE}` : message;
}

/**
 * The environment is empty already. This makes reading it an error that is said, and not a score that goes on with nothing. Node reads
 * it too, for its own things and in the name of the score, as when fetch() starts: who asks is in the third line of the stack.
 */
function closed() {
  const trap = (name) => (target, ...rest) => {
    if (!/\bnode:/.test(new Error().stack.split("\n")[2])) throw new Error("Use --allow-env.");
    return Reflect[name](target, ...rest);
  };
  return new Proxy({}, Object.fromEntries(["get", "has", "set", "ownKeys", "getOwnPropertyDescriptor", "defineProperty", "deleteProperty"].map((name) => [name, trap(name)])));
}

let answer;
// A promise of the score that fails, such as a fetch, arrives here after its last line.
for (const event of ["uncaughtException", "unhandledRejection"]) process.on(event, (error) => { answer = { error: explain(error) }; });
// Sent when nothing is left to wait for, so that whatever the score left running has failed or has ended.
process.once("beforeExit", () => new WriteStream(null, { fd: 3 }).end(JSON.stringify(answer)));

try {
  const { compileProgram, compileWithPacks, evaluate } = await import(pathToFileURL(process.argv[2]));
  const { text, source, sounds } = JSON.parse(await read(process.stdin));
  const { env } = process;
  let program;
  Object.defineProperty(process, "env", { value: closed(), configurable: true });
  try {
    program = evaluate(text, { maxLength: 1e5 + text.length - source.length });
  } finally {
    Object.defineProperty(process, "env", { value: env, configurable: true });
  }
  program.source = source;
  if (sounds) program.samples.push({ kind: "map", base: "", sounds, overwrite: false });
  const { score, sources, warnings, deferred } = await compileWithPacks(() => compileProgram(program));
  answer ??= { bpm: program.bpm, score, sources, warnings: [...program.warnings, ...warnings], deferred: deferred.length };
} catch (error) {
  answer = { error: explain(error) };
}
