// The gate between a render and a finished folder. exportFinal() is the only thing in this repo that
// writes one, and it lets through only audio whose every recording is in assets.json as "use": "final".
//
// Recordings are known by the SHA-256 of their bytes, so a new name or folder changes nothing. A
// converted, trimmed or remixed copy has another hash: it is unregistered, and also refused.
// Nothing here stops a person, or another repo, from copying a file by hand; see docs/decisions.md.
import { mkdir, mkdtemp, readdir, readFile, rename, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const REGISTRY = fileURLToPath(new URL("../assets.json", import.meta.url));
const refusal = (message) => Object.assign(new Error(message), { check: "licences" });

/** Reads the registry. A broken one is an error, never an empty list. */
export async function loadAssets(path = REGISTRY) {
  const { version, assets } = JSON.parse(await readFile(path, "utf8"));
  if (version !== 1 || !Array.isArray(assets)) throw refusal(`${path}: not a version 1 asset registry`);
  assets.forEach((asset, i) => {
    if (!/^[0-9a-f]{64}$/.test(asset.sha256)) throw refusal(`assets[${i}]: sha256 must be 64 lowercase hex digits`);
    if (!["final", "test-only"].includes(asset.use)) throw refusal(`assets[${i}]: use must be "final" or "test-only", not "${asset.use}"`);
    // What is only for testing may come without a link; what goes out may not.
    for (const field of ["title", "source", "author", "licence", ...(asset.use === "final" ? ["link"] : [])])
      if (typeof asset[field] !== "string" || !asset[field].trim()) throw refusal(`assets[${i}]: ${field} is missing`);
    if (asset.use === "final" && !/^https?:\/\/\S+$/.test(asset.link)) throw refusal(`assets[${i}]: link must be a web address, not "${asset.link}"`);
  });
  return assets;
}

/** The registry entry of each recording ({ name, sha256 }), or an error that names every one that is not cleared. */
export function checkFinal(recordings, assets) {
  const problems = [];
  const cleared = recordings.map(({ name, sha256 }) => {
    const entries = assets.filter((asset) => asset.sha256 === sha256);
    const blocked = entries.find((asset) => asset.use !== "final"); // the strictest entry wins
    if (!entries.length) problems.push(`${name} is not in assets.json (sha256 ${sha256})`);
    else if (blocked) problems.push(`${name} is for testing only: ${blocked.licence}. ${blocked.title}, from ${blocked.source}`);
    return entries[0];
  });
  if (problems.length) throw refusal(`Refusing to export: ${problems.join("; ")}`);
  return cleared;
}

/**
 * Checks everything that sounds, and only then calls `write(folder, cleared)` with an empty folder to
 * fill. The folder takes the place of `target` when it is complete. On any error nothing is written.
 */
export async function exportFinal(recordings, target, write, { registry } = {}) {
  const cleared = checkFinal(recordings, await loadAssets(registry));
  const old = await readdir(target).catch((error) => { if (error.code !== "ENOENT") throw error; });
  if (old?.length && !old.includes("report.json")) throw new Error(`${target} has files that sm did not make; it will not be replaced`);
  await mkdir(dirname(target), { recursive: true });
  const folder = await mkdtemp(join(dirname(target), ".sm-"));
  try {
    const result = await write(folder, cleared);
    await rm(target, { recursive: true, force: true });
    await rename(folder, target);
    return result;
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
}
