// The hash of the finished mix of every score, to prove that a change in the engine or the library leaves the songs as they were.
//   node scripts/hash-scores.mjs out/hashes-before.json            writes them
//   node scripts/hash-scores.mjs out/hashes-before.json --compare  renders again, and exits with 1 if one is not the same
// Run it before the change and after it, on the same computer. It renders everything: about ten minutes.
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { open } from "../src/engines/index.mjs";
import { ROOT } from "../src/export.mjs";

const [target, compare] = process.argv.slice(2);
if (!target) throw new Error("Say which file: node scripts/hash-scores.mjs out/hashes-before.json");
const before = compare && JSON.parse(await readFile(target, "utf8"));
const files = (await readdir(join(ROOT, "scores"), { recursive: true })).filter((name) => name.endsWith(".js") && !name.startsWith("sfx/")).sort();
const hashes = {}, wrong = [];
for (const name of files) {
  let hash;
  try {
    const { mix } = await (await open(resolve(ROOT, "scores", name))).render(), sum = createHash("sha256");
    for (const side of [mix.left, mix.right]) sum.update(new Uint8Array(side.buffer, side.byteOffset, side.byteLength));
    hash = sum.digest("hex");
  } catch (error) { hash = `error: ${error.message.split("\n")[0]}`; }
  hashes[name] = hash;
  const same = before && before[name] === hash;
  if (before && name in before && !same) wrong.push(name);
  console.log(`${before ? (same ? "same     " : name in before ? "DIFFERENT" : "new      ") : hash.slice(0, 12)} ${name}`);
}
if (!before) {
  await mkdir(dirname(resolve(target)), { recursive: true });
  await writeFile(target, `${JSON.stringify(hashes, null, 2)}\n`);
}
const gone = before ? Object.keys(before).filter((name) => !(name in hashes)) : [];
console.log(before ? `${files.length} scores, ${wrong.length} different, ${gone.length} gone` : `${files.length} scores in ${relative(process.cwd(), target)}`);
if (wrong.length || gone.length) process.exitCode = 1;
