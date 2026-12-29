// A score is code. These are scores that try to do more than music, and none of them may: see docs/isolation.md.
// They would do no harm if the isolation failed: a file that the test makes, a server on 127.0.0.1, a command that makes an empty file.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { access, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { compileSource } from "../src/engines/walzer.mjs";
import { runApart } from "../src/engines/isolate.mjs";
import { PROGRAM } from "../src/folders.mjs";

const SECRET = `secret-${process.pid}`, FOLDER = new URL("broken-isolation/", import.meta.url);
let home, folder, server, address, calls = 0;
const touched = () => access(join(folder, "touched")).then(() => true, () => false);

before(async () => {
  home = await mkdtemp(join(homedir(), ".sm-test-")); // in the personal folder, where a score has nothing to do
  await writeFile(join(home, "secret.txt"), SECRET);
  await mkdir(join(PROGRAM, ".cache"), { recursive: true });
  folder = await mkdtemp(join(PROGRAM, ".cache", "test-isolation-"));
  server = createServer((_, response) => { calls++; response.end("hello"); });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  address = `http://127.0.0.1:${server.address().port}/`;
  process.env.SM_TEST_SECRET = SECRET;
});
after(async () => {
  server.closeAllConnections();
  server.close();
  await Promise.all([home, folder].map((path) => rm(path, { recursive: true })));
});

/** One of the bad scores, with the file, the address and the folder of this test in it. */
const bad = async (name) => (await readFile(new URL(`${name}.js`, FOLDER), "utf8"))
  .replace("SECRET_FILE", join(home, "secret.txt")).replace("SERVER_URL", address).replace("TOUCHED_FILE", join(folder, "touched"));
const apart = async (name, options) => { const text = await bad(name); return runApart({ text, source: text }, { own: true, ...options }); };
const sm = (args, env = {}) => new Promise((resolve) =>
  execFile(process.execPath, [fileURLToPath(new URL("../bin/sm.mjs", import.meta.url)), ...args], { env: { ...process.env, ...env } }, (error, stdout, stderr) => resolve({ code: error?.code ?? 0, text: stdout + stderr })));

const RULE = "A score only writes music: it may not read or write files, use the network, start programs or read environment variables.";
const BAD = {
  "reads-home": `Line 5: The score tries to read files of this computer. ${RULE}`,
  "uses-network": `The score tries to use the network. ${RULE}`,
  "starts-command": `Line 4: The score tries to start another program. ${RULE}`,
  "reads-environment": `Line 4: The score tries to read environment variables. ${RULE}`,
  "never-ends": "The score did not finish compiling in 10 seconds, so it was stopped. It probably has a loop that never ends.",
};

describe("the five bad scores", { concurrency: 3 }, () => {
  for (const [name, message] of Object.entries(BAD)) test(`${name} fails, says why and leaves nothing`, async () => {
    const file = join(folder, `${name}.js`), out = join(folder, `${name}-out`);
    await writeFile(file, await bad(name));
    const { code, text } = await sm(["render", file, "--out", out]);
    assert.equal(code, 1);
    assert.equal(text.trim(), message);
    await assert.rejects(access(out));
    assert.doesNotMatch(text, new RegExp(SECRET));
  });
  test("every bad score has its test", async () => {
    assert.deepEqual((await readdir(FOLDER)).map((file) => basename(file, ".js")).sort(), Object.keys(BAD).sort());
  });
});

// In order and one by one, because they share the server and the file.
describe("each layer, without the other", () => {
  test("with none of them the bad scores do what they want, so the tests above prove something", async () => {
    const layers = [], before = calls;
    assert.equal((await apart("reads-home", { layers })).score.title, SECRET);
    assert.equal((await apart("uses-network", { layers })).error, undefined);
    assert.equal(calls, before + 1);
    assert.equal((await apart("starts-command", { layers })).error, undefined);
    assert.equal(await touched(), true);
    await rm(join(folder, "touched"));
  });
  test("the permissions of Node alone stop files and programs", async () => {
    for (const name of ["reads-home", "starts-command"]) assert.equal((await apart(name, { layers: ["node"] })).error, BAD[name]);
    assert.equal(await touched(), false);
  });
  test("the permissions of Node alone stop the network, from Node 25 on", { skip: !process.allowedNodeEnvironmentFlags.has("--allow-net") && "this Node does not have that permission; the sandbox stops it" }, async () => {
    const before = calls;
    assert.equal((await apart("uses-network", { layers: ["node"] })).error, BAD["uses-network"]);
    assert.equal(calls, before);
  });
  test("the sandbox alone stops files, programs and the network", async () => {
    const before = calls;
    for (const name of ["reads-home", "starts-command", "uses-network"]) assert.equal((await apart(name, { layers: ["sandbox"] })).error, BAD[name]);
    assert.equal(await touched(), false);
    assert.equal(calls, before);
  });
});

const song = (first, title = "'x'") => `import { samples, song, sound } from "walzerjs";\n${first}\nexport default song({ title: ${title}, bpm: 120, bars: 1 }, { kick: sound("bd*4") });`;

describe("what a score cannot get around", { concurrency: 3 }, () => {
  test("the environment is empty also for who asks in another way", async () => {
    const { score } = await compileSource(song("const found = JSON.stringify(process.report.getReport().environmentVariables);", "found.slice(0, 190)"));
    assert.doesNotMatch(score.title, /secret|HOME|PATH|USER/);
  });
  test("it cannot stop the program that started it", async () => {
    await assert.rejects(compileSource(song("process.kill(process.ppid, 0);")), { message: `Line 2: The score tries to stop another program. ${RULE}` });
  });
  test("it cannot write a file", async () => {
    await assert.rejects(compileSource(song(`process.getBuiltinModule("node:fs").writeFileSync(${JSON.stringify(join(folder, "written"))}, "x");`)), { message: `Line 2: The score tries to write files. ${RULE}` });
    await assert.rejects(access(join(folder, "written")));
  });
  test("one that ends its own process says so", async () => {
    await assert.rejects(compileSource(song("process.exit(0);")), /ended its own process before giving a song \(code 0\)/);
  });
  test("its messages cannot move the cursor of a terminal", async () => {
    await assert.rejects(compileSource(song('throw new Error("a\\u001b[2Jb\\u202ec");')), { message: "Line 2: a [2Jb c" });
  });
  test("a recording of its own is refused, and never downloaded", async () => {
    const before = calls;
    await assert.rejects(compileSource(song(`samples({ bd: "${address}x.wav" });`)), /"smp0\/bd\/0" is not a recording of Walzer or of library\/, and nothing else is downloaded/);
    assert.equal(calls, before);
  });
  // The score runs in the same process that writes the answer, so it can write another one.
  const forge = (change) => song(`const { stringify } = JSON;\nJSON.stringify = (answer) => { if (answer?.score) { ${change} } return stringify(answer); };`);
  test("an answer with another address is refused, and nothing is downloaded", async () => {
    const before = calls;
    await assert.rejects(compileSource(forge(`answer.sources["uzu/bd/0"] = { url: "${address}x.wav", format: "wav", license: "CC0-1.0" };`)), /is not a recording of Walzer or of library\//);
    await assert.rejects(compileSource(forge('answer.sources["uzu/bd/0"].url = "audio/../../x.flac";')), /is not a recording of Walzer or of library\//);
    await assert.rejects(compileSource(forge('answer.sources["uzu/bd/0"].url = "library:kick_long/99";')), /is not a recording of Walzer or of library\//);
    assert.equal(calls, before);
  });
  test("the licence is the one of our list, whatever the answer says", async () => {
    const [good, forged] = await Promise.all([song(""), forge('answer.sources["uzu/bd/0"].license = "MIT"; answer.sources["uzu/bd/0"].hash = "0";')].map((text) => compileSource(text)));
    assert.deepEqual(forged.sources, good.sources);
    assert.equal(good.sources["uzu/bd/0"].license, "Unlicense");
  });
  test("an answer that is not a score is refused", async () => {
    for (const change of ["answer.score.seconds = 1e9;", "answer.bpm = 1e9;", "answer.score.events[0].t = -1;", "answer.score = null;", "answer.warnings = 3;", "answer.sources = {};", "answer.score.master = null;", 'answer.score.tracks[0].name = "a\\u001b[2Jb";'])
      await assert.rejects(compileSource(forge(change)), /The compiled score is not valid/, change);
  });

  test("a program that is busy for longer than the limit does not blame the score", async () => {
    const compiling = compileSource(song(""), { seconds: 1 });
    await new Promise((resolve) => setTimeout(resolve, 50)); // so that it has started
    for (const start = performance.now(); performance.now() - start < 2000;);
    assert.equal((await compiling).score.events.length, 4);
  });
});

describe("without a sandbox", () => {
  const text = song("");
  test("a score of others does not compile", async () => {
    await assert.rejects(compileSource(text, { sandbox: "/usr/bin/there-is-no-sandbox" }), /Refusing to compile this score: it is code of others/);
  });
  test("a score of this repo compiles, with a warning said once", async (t) => {
    const said = t.mock.method(console, "error", () => {});
    for (let i = 0; i < 2; i++) assert.equal((await compileSource(text, { own: true, sandbox: "/usr/bin/there-is-no-sandbox" })).score.events.length, 4);
    assert.equal(said.mock.callCount(), 1);
    assert.match(said.mock.calls[0].arguments[0], /^Warning: .* compile with less isolation/);
  });
});

describe("a sound that does not exist", { concurrency: 3 }, () => {
  const wrong = (text) => compileSource(text).then(() => assert.fail("it compiled"), ({ message }) => message.split("\n").slice(1));
  test("says its line and the closest names", async () => {
    const [kick, hat] = await wrong('// kick_lng is only a comment here\nimport { note, song, sound } from "walzerjs";\nexport default song({ title: "kick_lng", bpm: 120, bars: 1 }, {\n  a: sound("bd kick_lng:2"),\n  b: note("c4").sound(`\n    hat_crips`.trim()),\n});');
    assert.match(kick, /^Line 4: there is no sound "kick_lng"\. The closest names: kick_long, /);
    assert.match(hat, /^Line 6: there is no sound "hat_crips"\. The closest names: hat_crisp, /);
  });
  test("one of a pack without a clear licence is the same, and an instrument says what it is", async () => {
    const [jazz, bass] = await wrong(song("", "'y'").replace('sound("bd*4")', 'sound("jazz"), b: sound("bass_ladder")'));
    assert.match(jazz, /^Line 3: there is no sound "jazz"\./);
    assert.equal(bass, 'Line 3: "bass_ladder" is an instrument and not a sound: import it from library/instruments.js.');
  });
  test("a name that the score puts together has no line, and one like nothing says so", async () => {
    const [name] = await wrong(song('const made = ["qqq", "wwwwwww"].join("");').replace('sound("bd*4")', "sound(made)"));
    assert.equal(name, 'there is no sound "qqqwwwwwww". No name is close to it. docs/library.md says how to find one.');
  });
});
