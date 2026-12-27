// The gate between a finished audio file and a final video. The only way out for final use is
// exportFinal(), and it lets through only files that assets.json lists as "use": "final".
//
// Files are known by the SHA-256 of their bytes, so a new name or folder changes nothing. A
// converted, trimmed or remixed copy has another hash: it is unregistered, and also refused.
// This works only for code that calls it. Nothing here stops a person, or another repo, from
// copying a file by hand; see docs/decisions.md.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const REGISTRY = fileURLToPath(new URL("../assets.json", import.meta.url));

/** Reads the registry. A broken one is an error, never an empty list. */
export async function loadAssets(path = REGISTRY) {
  const { version, assets } = JSON.parse(await readFile(path, "utf8"));
  if (version !== 1 || !Array.isArray(assets)) throw new Error(`${path}: not a version 1 asset registry`);
  assets.forEach((asset, i) => {
    if (!/^[0-9a-f]{64}$/.test(asset.sha256)) throw new Error(`assets[${i}]: sha256 must be 64 lowercase hex digits`);
    for (const field of ["title", "source", "author", "licence"])
      if (typeof asset[field] !== "string" || !asset[field].trim()) throw new Error(`assets[${i}]: ${field} is missing`);
    if (!["final", "test-only"].includes(asset.use)) throw new Error(`assets[${i}]: use must be "final" or "test-only", not "${asset.use}"`);
  });
  return assets;
}

/** Throws unless these exact bytes are registered for final use. `name` is only for the message. */
export function checkFinal(bytes, assets, name = "audio") {
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const entries = assets.filter((asset) => asset.sha256 === sha256);
  if (!entries.length) throw new Error(`Refusing to use ${name} in a final video: it is not in assets.json (sha256 ${sha256})`);
  const blocked = entries.find((asset) => asset.use !== "final"); // the strictest entry wins
  if (blocked) throw new Error(`Refusing to use ${name} in a final video: ${blocked.licence}. ${blocked.title}, from ${blocked.source}`);
  return entries[0];
}

/** Copies a file for final use, or throws and writes nothing. The bytes checked are the bytes written. */
export async function exportFinal(source, target, { registry } = {}) {
  const bytes = await readFile(source);
  const asset = checkFinal(bytes, await loadAssets(registry), source);
  await writeFile(target, bytes, { flag: "wx" });
  return asset;
}
