// Adds the recordings that scores use to assets.json, with the source and author that Walzer's notices
// give. It stops when the notices do not name an author. Read what it adds before committing it.
//   node scripts/register-sounds.mjs scores/edm/festival-zither.js [more scores …]
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { compile, provenance, recordings } from "../src/engines/walzer.mjs";
import { loadAssets, REGISTRY } from "../src/licenses.mjs";

await loadAssets(); // a broken registry stops here
const registry = JSON.parse(await readFile(REGISTRY, "utf8"));
const added = [];
for (const file of process.argv.slice(2)) {
  for (const recording of await recordings((await compile(resolve(file))).sources)) {
    if (registry.assets.some((asset) => asset.sha256 === recording.sha256)) continue;
    const { source, author, link } = await provenance(recording);
    added.push({ sha256: recording.sha256, title: recording.name, source, author, licence: recording.licence, link, use: "final", added: new Date().toISOString().slice(0, 10) });
    registry.assets.push(added.at(-1));
  }
}
await writeFile(REGISTRY, `${JSON.stringify(registry, null, 2)}\n`);
for (const { title, author, licence, link } of added) console.log(`${title}: ${author}, ${licence}, ${link}`);
console.log(`${added.length} added`);
