// Writes a starter score. The templates are complete scores that render and pass sm check.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { TYPES } from "./engines/index.mjs";
import { WORK } from "./folders.mjs";

export async function newScore(name, type, folder = join(WORK, "scores", `${type}s`)) {
  if (!TYPES.includes(type)) throw new Error(`--type must be ${TYPES.join(", ")}, not ${JSON.stringify(type)}`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name ?? "")) throw new Error("The name must be lowercase words joined by hyphens, such as night-drive");
  const file = join(folder, `${name}.js`);
  const template = await readFile(new URL(`templates/${type}.js`, import.meta.url), "utf8");
  await mkdir(dirname(file), { recursive: true });
  const title = name[0].toUpperCase() + name.slice(1).replaceAll("-", " ");
  await writeFile(file, template.replace("TITLE", title), { flag: "wx" }).catch((error) => {
    throw error.code === "EEXIST" ? new Error(`${file} already exists`) : error;
  });
  return file;
}
