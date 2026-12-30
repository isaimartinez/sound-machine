// The address of a page that is too big to open as a file.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { request } from "node:http";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { listen } from "../src/mcp-tools.mjs";
import { addressOf, stopPages } from "../src/page-server.mjs";
import { PANEL } from "../src/view.mjs";

let folder, page;
before(async () => { folder = await realpath(await mkdtemp(join(tmpdir(), "sm-page-"))); await writeFile(page = join(folder, "v1-v2.html"), "<!doctype html><p>ñ</p>"); await writeFile(join(folder, "other.html"), "secret"); });
after(async () => { await stopPages(); await rm(folder, { recursive: true }); });
const ask = (url, options = {}) => new Promise((resolve, reject) => request(url, options, (response) => { let text = ""; response.setEncoding("utf8").on("data", (part) => { text += part; }).on("end", () => resolve({ code: response.statusCode, headers: response.headers, text })); }).on("error", reject).end());

test("the page comes whole from its address, and always the same one", async () => {
  const url = await addressOf(page), { code, headers, text } = await ask(url);
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f-]{36}\/v1-v2\.html$/);
  assert.deepEqual([code, text, headers["content-type"], headers["content-length"]], [200, "<!doctype html><p>ñ</p>", "text/html; charset=utf-8", "24"]);
  assert.equal((await ask(url, { method: "HEAD" })).text, "");
  assert.equal(await addressOf(page), url);
  await writeFile(page, "made again");
  assert.equal((await ask(url)).text, "made again");
});
test("nothing else comes out: no other file, no other name of this computer, no writing", async () => {
  const url = await addressOf(page), { origin, port } = new URL(url), base = url.slice(0, url.lastIndexOf("/"));
  for (const wrong of [origin, `${origin}/v1-v2.html`, `${base}/other.html`, `${base}/%2e%2e/other.html`, `${url}?a=1`]) assert.equal((await ask(wrong)).code, 404, wrong);
  assert.equal((await ask(url, { headers: { host: `somewhere.example:${port}` } })).code, 403);
  assert.equal((await ask(url, { method: "POST" })).code, 405);
  const outside = Object.values(networkInterfaces()).flat().find(({ family, internal }) => family === "IPv4" && !internal);
  if (outside) await assert.rejects(ask(url.replace("127.0.0.1", outside.address), { timeout: 2000 }), /ECONNREFUSED/);
});
test("a page that is gone is not found, and the server goes on", async () => {
  const gone = join(folder, "gone.html");
  await writeFile(gone, "x");
  const url = await addressOf(gone);
  await rm(gone);
  assert.equal((await ask(url)).code, 404);
  assert.equal((await ask(await addressOf(page))).code, 200);
});
test("view gives an address only for a page that does not open as a file", async () => {
  assert.doesNotMatch(await listen(page, PANEL), /http/);
  const [url] = (await listen(page, PANEL + 1)).match(/http:\S+/);
  assert.equal(url, await addressOf(page));
});
test("sm view --serve gives the address until it is stopped", { timeout: 120000 }, async () => {
  const at = (path) => fileURLToPath(new URL(path, import.meta.url));
  const command = spawn(process.execPath, [at("../bin/sm.mjs"), "view", at("fixtures/alternating-hats.js"), "--out", join(folder, "served.html"), "--serve"], { stdio: ["ignore", "pipe", "inherit"] });
  const ended = new Promise((resolve) => command.once("exit", resolve));
  let said = "";
  for await (const part of command.stdout) if (/Ctrl\+C/.test(said += part)) break;
  const [url] = said.match(/http:\S+/);
  assert.match((await ask(url)).text, /<html/);
  command.kill("SIGINT");
  await ended;
  await assert.rejects(ask(url), /ECONNREFUSED/);
});
