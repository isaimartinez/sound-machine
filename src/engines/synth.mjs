// The "synth" engine: sound effects written in plain code, with src/synth.mjs. No Walzer and no recordings.
// The file says "// @type sfx" and its default export is:
//
//   title     what it is
//   hit       what its hit is: "attack", "loudest", "end", or null for an ambience
//   level     "main", "detail" or "background": how loud it is beside the others
//   loop      true for an ambience
//   variants  [{ seed, ... }]: a fixed seed for each one, and whatever else make() wants
//   make      (variant, random) => { left, right }, with random from that seed
import { basename } from "node:path";
import { pathToFileURL } from "node:url";
import { admit } from "../folders.mjs";
import { HITS, level, LEVELS } from "../sfx.mjs";
import { randomFrom } from "../synth.mjs";

export async function open(file) {
  const { path, own } = await admit(file);
  // Its code runs here, with everything this program can do, and also while it renders. So it is only for effects of this repo.
  if (!own) throw new Error(`Refusing to run a sound effect of a work folder: an effect is code that runs without isolation, so only those of this repo do. ${path}`);
  const effect = (await import(pathToFileURL(path))).default;
  const name = basename(path, ".js");
  const wrong = problem(effect);
  if (wrong) throw new Error(`${name}: ${wrong}`);
  const { title, hit, loop = false, variants, make } = effect;
  return {
    engine: "synth", type: "sfx", name, title, hitIs: hit, loop, level: effect.level, credits: [], recordings: [],
    render: () => variants.map((variant, i) => {
      const audio = make(variant, randomFrom(variant.seed));
      if (audio?.left?.length !== audio?.right?.length || !(audio.left.length > 0) || audio.left.length % 48) throw new Error(`${name}: make() must give { left, right }, as long as each other and a whole number of milliseconds`);
      if (![audio.left, audio.right].every((side) => side.every(Number.isFinite))) throw new Error(`${name}: variant ${i + 1} has samples that are not numbers`);
      if (![audio.left, audio.right].some((side) => side.some((v) => v !== 0))) throw new Error(`${name}: variant ${i + 1} is silent`);
      return { name: `${name}-${i + 1}`, variant: i + 1, seed: variant.seed, audio: level(audio, effect.level) };
    }),
  };
}

function problem(effect) {
  if (!effect || typeof effect.make !== "function") return "an effect exports an object with a make() function";
  if (typeof effect.title !== "string" || !effect.title.trim()) return "title is missing";
  if (!HITS.includes(effect.hit)) return `hit must be "attack", "loudest", "end" or null, not ${JSON.stringify(effect.hit)}`;
  if (!Object.hasOwn(LEVELS, effect.level)) return `level must be ${Object.keys(LEVELS).join(", ")}, not ${JSON.stringify(effect.level)}`;
  if ((effect.hit === null) !== (effect.loop === true)) return "an ambience has loop: true and hit: null, and nothing else has them";
  if (!Array.isArray(effect.variants) || !effect.variants.length) return "variants is missing";
  const seeds = effect.variants.map((variant) => variant.seed);
  if (!seeds.every(Number.isInteger) || new Set(seeds).size < seeds.length) return "each variant needs its own seed, a whole number";
}
