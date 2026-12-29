// Downloads the recordings listed in library/sources.json and writes each one in assets.json, under the name prefix/path.
//   node scripts/add-recordings.mjs            what is new in the list
// Before a source goes in the list: read its licence on its own page, and leave it out if there is any doubt. See docs/library.md.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { recordings } from "../src/engines/walzer.mjs";
import { ROOT } from "../src/export.mjs";
import { loadAssets, REGISTRY } from "../src/licenses.mjs";

/** "a{1,2}.wav" is a1.wav and a2.wav. */
const spread = (path) => { const [whole, inside] = path.match(/\{([^}]+)\}/) ?? []; return whole ? inside.split(",").flatMap((one) => spread(path.replace(whole, one))) : [path]; };

await loadAssets(); // a broken registry stops here
const registry = JSON.parse(await readFile(REGISTRY, "utf8")), { sources } = JSON.parse(await readFile(join(ROOT, "library/sources.json"), "utf8"));
let added = 0;
for (const { prefix, base, files, source, author, licence, licenceUrl, read } of sources) {
  for (const [field, value] of Object.entries({ source, author, licence, licenceUrl, read })) if (!value) throw new Error(`${prefix}: ${field} is missing`);
  const list = files.flatMap(spread).map((path) => ({ title: `${prefix}/${path.replace(/\.\w+$/, "")}`, url: encodeURI(base + path) }));
  const wanted = list.filter(({ title }) => !registry.assets.some((asset) => asset.title === title));
  const found = await recordings(Object.fromEntries(wanted.map(({ title, url }) => [title, { url, format: url.split(".").at(-1).toLowerCase(), license: licence }])));
  for (const { name, sha256, link } of found) {
    const twin = registry.assets.find((asset) => asset.sha256 === sha256);
    if (twin) { console.log(`${name} is the same recording as ${twin.title}: not added`); continue; }
    registry.assets.push({ sha256, title: name, source, author, licence, link, use: "final", added: new Date().toISOString().slice(0, 10) });
    added++;
  }
  console.log(`${prefix}: ${list.length} recordings, ${found.length} new`);
}
await writeFile(REGISTRY, `${JSON.stringify(registry, null, 2)}\n`);
console.log(`${added} added to assets.json`);
