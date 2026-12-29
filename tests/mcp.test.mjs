// sm mcp as a program starts it: another folder, an empty environment, and the official client on the other side of the pipe.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, realpath, rm } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const SM = fileURLToPath(new URL("../bin/sm.mjs", import.meta.url));
// What an app gives to a server: no PATH of a terminal, so nothing is found by its name.
const env = { HOME: homedir(), PATH: "/usr/bin:/bin" };
let home, work, client, transport;
const connect = async () => {
  transport = new StdioClientTransport({ command: process.execPath, args: [SM, "mcp", "--work", work], cwd: home, env, stderr: "pipe" });
  client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(transport);
};
before(async () => { home = await realpath(await mkdtemp(join(tmpdir(), "sm-server-"))); work = join(home, "songs"); await connect(); });
after(async () => { await client.close(); await rm(home, { recursive: true }); });
const use = async (name, args = {}, options) => { const { content, isError } = await client.callTool({ name, arguments: args }, options); return { text: content[0].text, failed: Boolean(isError) }; };
const jobs = async () => (await readdir(join(work, ".cache")).catch(() => [])).filter((name) => name.startsWith("job-"));
const until = async (test, seconds = 5) => { for (const end = Date.now() + seconds * 1000; !(await test());) { assert.ok(Date.now() < end, "it did not happen"); await new Promise((resolve) => setTimeout(resolve, 10)); } };

test("a session sees eight tools and how to begin", async () => {
  const { tools } = await client.listTools();
  assert.equal(tools.length, 8);
  assert.ok(tools.every(({ inputSchema }) => inputSchema.type === "object"));
  assert.match(client.getInstructions(), /Call guide before/);
});
test("the example of the guide goes all the way, from a folder that is not the repo", { timeout: 120000 }, async () => {
  const { text: guide } = await use("guide"), example = [...guide.matchAll(/```js\n(.*?)```/gs)].at(-1)[1];
  const saved = await use("save_score", { song: "first", score: example });
  assert.equal(saved.failed, false, saved.text);
  const rendered = await use("render", { song: "first" });
  assert.equal(rendered.failed, false, rendered.text); // and so ffmpeg was found without a PATH
  const checked = await use("check", { song: "first" });
  assert.match(checked.text, /no technical faults/);
  const page = await use("view", { song: "first" });
  assert.match(await readFile(page.text.split("\n")[0], "utf8"), /<html/);
  assert.equal((await use("verdict", { song: "first", said: "va por ahí" })).failed, false);
  assert.match((await use("open_score", {})).text, /first: 1 version.*"va por ahí"/);
  assert.deepEqual(await readdir(home), ["songs"]);
});
test("a fault is an answer to read, and the server goes on", async () => {
  const { failed, text } = await use("save_score", { song: "bad", score: 'import { song, sound } from "walzerjs";\nexport default song({ bars: 1 }, { a: sound("kik") });' });
  assert.equal(failed, true);
  assert.match(text, /Line 2: there is no sound "kik"/);
  assert.equal((await use("sounds", { role: "kick" })).failed, false);
});
test("a cancelled call leaves nothing half made", async () => {
  await use("save_score", { song: "stopped", score: (await use("open_score", { song: "first", version: 1 })).text });
  const stop = new AbortController(), call = use("render", { song: "stopped" }, { signal: stop.signal });
  await until(async () => (await jobs()).length);
  stop.abort("the user stopped it");
  await assert.rejects(call);
  await until(async () => !(await jobs()).length);
  assert.deepEqual(await readdir(join(work, "out/stopped")), []);
});
test("when the session ends in the middle of a job, the server and the job end too", async () => {
  const { pid } = transport, call = use("render", { song: "stopped" }).catch(() => {});
  await until(async () => (await jobs()).length);
  const job = Number((await jobs())[0].slice(4));
  await client.close();
  await call;
  const gone = (id) => { try { process.kill(id, 0); return false; } catch { return true; } };
  await until(() => gone(pid) && gone(job));
  await until(async () => !(await jobs()).length);
  assert.deepEqual(await readdir(join(work, "out/stopped")), []);
  await connect();
});
test("it does not start on the folder of the program, and says why", async () => {
  const [code, said] = await new Promise((resolve) => execFile(process.execPath, [SM, "mcp", "--work", fileURLToPath(new URL("..", import.meta.url))], { env }, (error, out, err) => resolve([error?.code, err])));
  assert.equal(code, 1);
  assert.match(said, /needs a work folder of its own/);
});
