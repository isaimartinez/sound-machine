// A work folder apart from the program: scores and results go there, and the program folder stays as it was.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { access, cp, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PROGRAM, WORK } from "../src/folders.mjs";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
let work, link;
before(async () => {
  work = join(await realpath(await mkdtemp(join(tmpdir(), "sm-work-"))), "songs");
  link = join(work, "..", "link");
  await mkdir(work);
  await symlink(work, link);
});
after(() => rm(join(work, ".."), { recursive: true }));

const run = (args, options) => new Promise((resolve) =>
  execFile(process.execPath, args, options, (error, stdout, stderr) => resolve({ code: error?.code ?? 0, text: stdout + stderr })));
const sm = (args, options) => run([at("../bin/sm.mjs"), ...args], options);
/** The three folders as a program sees them with those variables. */
const folders = async (env) => {
  const code = `const { PROGRAM, WORK, CACHE } = await import(${JSON.stringify(pathToFileURL(at("../src/folders.mjs")).href)}); console.log(JSON.stringify({ PROGRAM, WORK, CACHE }));`;
  return JSON.parse((await run(["--input-type=module", "-e", code], { env: { HOME: homedir(), ...env } })).text);
};

test("with nothing said, the work folder is the program's and the recordings go to a folder of the user", async () => {
  const { SM_WORK, SM_CACHE, XDG_CACHE_HOME, ...env } = process.env, all = await folders(env);
  assert.equal(all.WORK, all.PROGRAM);
  assert.equal(all.CACHE, join(homedir(), process.platform === "darwin" ? "Library/Caches" : ".cache", "sound-machine"));
  assert.equal(WORK, PROGRAM);
});
test("both can be chosen when it starts", async () => {
  const all = await folders({ SM_WORK: link, SM_CACHE: "/somewhere/else" });
  assert.equal(all.WORK, work); // without links, so that a score has one name whichever way it is written
  assert.equal(all.CACHE, "/somewhere/else");
});

test("new, render, check and view work in another folder, and leave nothing in the program's", async () => {
  const seen = async () => (await Promise.all(["scores", "out", ".cache"].map((name) => readdir(join(PROGRAM, name)).catch(() => [])))).flat().filter((name) => /work-cue|^cues$/.test(name));
  const before = await seen(), cues = await readdir(join(PROGRAM, "scores/cues")).catch(() => []);
  const made = await sm(["new", "work-cue", "--type", "cue", "--work", link]);
  assert.equal(made.code, 0, made.text);
  const score = join(work, "scores/cues/work-cue.js");
  // From inside the folder and through a link, which is how a person may write it.
  const rendered = await sm(["render", join(link, "scores/cues/work-cue.js"), "--work", work], { cwd: work });
  assert.equal(rendered.code, 0, rendered.text);
  const out = join(work, "out/cues/work-cue");
  assert.equal(JSON.parse(await readFile(join(out, "report.json"), "utf8")).score.file, "scores/cues/work-cue.js");
  for (const path of [out, score]) {
    const checked = await sm(["check", path], { env: { ...process.env, SM_WORK: work } });
    assert.equal(checked.code, 0, checked.text);
    assert.match(checked.text, /ok {2} {2}identical/);
  }
  const page = await sm(["view", score, "--work", work]);
  assert.equal(page.code, 0, page.text);
  await access(join(work, "out/view/cues/work-cue.html"));
  assert.deepEqual(await readdir(join(work, ".cache")), []);
  assert.deepEqual(await seen(), before);
  assert.deepEqual(await readdir(join(PROGRAM, "scores/cues")).catch(() => []), cues);
});

test("a score of another folder is never run, not even one of the program", async () => {
  await symlink(at("fixtures/example.js"), join(work, "link.js"));
  for (const path of [at("fixtures/example.js"), join(work, "link.js")]) {
    const { code, text } = await sm(["render", path, "--work", work]);
    assert.equal(code, 1);
    assert.match(text, /Refusing to run a score outside the work folder/);
  }
});

test("a sound effect of a work folder is never run: it would run without isolation", async () => {
  await cp(at("broken-sfx/good.js"), join(work, "effect.js"));
  await writeFile(join(work, "bad.js"), '// @type sfx\nthrow new Error("it ran")');
  for (const name of ["effect.js", "bad.js"]) {
    const { code, text } = await sm(["render", join(work, name), "--work", work]);
    assert.equal(code, 1);
    assert.match(text, /Refusing to run a sound effect of a work folder/);
  }
});

test("a work folder that is not there, or is not said, is an error that says so", async () => {
  const none = join(work, "none");
  const { code, text } = await sm(["render", join(work, "scores/cues/work-cue.js"), "--work", none]);
  assert.equal(code, 1);
  assert.match(text, /The work folder does not exist: .*none/);
  assert.match((await sm(["new", "x", "--type", "cue", "--work", " "])).text, /--work: say which folder/);
});
