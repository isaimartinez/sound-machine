// Two renders at once in one process, on a machine with no recordings yet.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { RECORDINGS, recordings } from "../src/engines/walzer.mjs";

test("two scores that need the same recording at once download it once", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    await new Promise((done) => setTimeout(done, 20));
    return new Response("a recording");
  });
  const source = { one: { url: `https://example.test/${process.pid}-${Date.now()}.wav`, format: "wav", license: "CC0-1.0" } };
  const [a, b] = await Promise.all([recordings(source), recordings(source)]);
  t.after(() => rm(join(RECORDINGS, `${createHash("sha256").update(source.one.url).digest("hex")}.wav`), { force: true }));
  assert.deepEqual(a, b);
  assert.equal(calls, 1);
});
