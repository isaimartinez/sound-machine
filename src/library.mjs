// Our own sounds, called by one name in any score: sound("kick_long*4"). They are written in library/*.js, out of
// recordings that are in assets.json and of pieces of src/synth.mjs. See docs/library.md.
//
// Each file of library/ exports `sounds`: { name: { group, note, takes: [[layer, …], …], bus } }. A take is one hit, made of
// layers; see layerOf() for what a layer says. In a score, `name` changes take at every hit and `name:1`, `name:2` is always that one.
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readPcm } from "./audio.mjs";
import { loadAssets } from "./licenses.mjs";
import { filter, randomFrom, RATE } from "./synth.mjs";

const FOLDER = fileURLToPath(new URL("../library", import.meta.url));
const SCHEME = "library:";
const LAYER = ["from", "make", "gain", "high", "low", "at", "hold", "fall", "speed", "pan", "wide", "keepStart"];

let read;
/** Every sound of the library by name. */
export function library() {
  return (read ??= (async () => {
    const all = {};
    for (const file of (await readdir(FOLDER)).filter((name) => name.endsWith(".js")).sort()) {
      const { sounds = {} } = await import(pathToFileURL(join(FOLDER, file)));
      for (const [name, sound] of Object.entries(sounds)) {
        const wrong = name in all ? "there are two with that name" : problem(name, sound);
        if (wrong) throw new Error(`library/${file}, ${name}: ${wrong}`);
        all[name] = sound;
      }
    }
    return all;
  })());
}

/** What is wrong with a sound, or nothing. */
export function problem(name, { group, takes }) {
  if (!/^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(name)) return "a name is written like kick_long, with a low line, so that it is never one of Walzer's";
  if (!["kick", "snare", "clap", "hat", "cymbal", "perc", "fx"].includes(group)) return `group must be a kind of drum, not ${JSON.stringify(group)}`;
  if ((group === "kick") !== name.startsWith("kick_")) return "a kick, and only a kick, has a name that starts with kick_: that is how .duck() finds it";
  if (!takes?.length || !takes.every((layers) => layers.length)) return "takes is missing or one of them is empty";
  for (const layer of takes.flat()) {
    const unknown = Object.keys(layer).find((key) => !LAYER.includes(key));
    if (unknown) return `a layer does not have "${unknown}"`;
    if (!layer.from === !layer.make) return "a layer has a recording (from) or a function (make), one of them";
  }
}

/** The library as a sample map for the compiler. The first file of a name is the one that changes take. */
export async function sampleMap() {
  return Object.fromEntries(Object.entries(await library()).map(([name, { takes }]) => [name, Array.from({ length: takes.length + 1 }, (_, i) => ({ url: `${SCHEME}${name}/${i}` }))]));
}

/**
 * After the compiler: gives our sounds a clear id (library/kick/kick_long/2) and a take to each hit. The takes follow a
 * fixed draw that never repeats the one before, in the order of time, so the same score has the same takes.
 */
export async function settle({ score, sources, ...rest }) {
  if (!Object.values(sources).some(({ url }) => url?.startsWith(SCHEME))) return { score, sources, ...rest };
  const all = await library(), idOf = new Map(), kept = {}, assets = {}, events = [...score.events];
  for (const [id, source] of Object.entries(sources)) {
    if (!source.url?.startsWith(SCHEME)) { kept[id] = source; if (score.assets?.[id]) assets[id] = score.assets[id]; continue; }
    const [name, take] = source.url.slice(SCHEME.length).split("/");
    idOf.set(id, { name, take: Number(take), asset: score.assets?.[id] });
  }
  const draws = new Map(), order = [...events.keys()].filter((i) => idOf.has(events[i].src.sample)).sort((a, b) => events[a].t - events[b].t || a - b);
  for (const i of order) {
    const { name, take, asset } = idOf.get(events[i].src.sample), count = all[name].takes.length;
    if (!draws.has(name)) draws.set(name, { random: randomFrom(seedOf(name)), last: 0 });
    const draw = draws.get(name);
    if (!take) draw.last = count === 1 ? 1 : ((draw.last - 1 + 1 + Math.floor(draw.random() * (count - (draw.last ? 1 : 0)))) % count) + 1;
    const sample = `library/${all[name].group}/${name}/${take || draw.last}`;
    kept[sample] ??= { url: `${SCHEME}${name}/${take || draw.last}`, format: "library" };
    assets[sample] ??= asset;
    events[i] = { ...events[i], src: { ...events[i].src, sample } };
  }
  return { ...rest, sources: kept, score: { ...score, assets, events } };
}
const seedOf = (name) => [...name].reduce((hash, c) => (Math.imul(hash, 31) + c.charCodeAt(0)) >>> 0, 7);

const partsOf = async (url) => {
  const [name, take] = url.slice(SCHEME.length).split("/"), sound = (await library())[name];
  return { name, take: Number(take), sound, layers: sound.takes[Number(take) - 1] };
};
export const isOurs = (source) => source.format === "library";

/** The recordings inside one of our sounds, as sources for the licence gate: { title: { url, format, license } }. */
export async function inside({ url }) {
  const { name, layers } = await partsOf(url), assets = await loadAssets();
  return Object.fromEntries(layers.filter(({ from }) => from).map(({ from }) => {
    const asset = assets.find(({ title, use }) => title === from && use === "final");
    if (!asset) throw new Error(`${name}: "${from}" is not in assets.json as final`);
    return [from, { url: asset.link, format: asset.link.match(/\.(wav|flac)$/i)?.[1].toLowerCase(), license: asset.licence, hash: asset.sha256 }];
  }));
}

/** One of our sounds as stereo at 48 kHz. `files` has the path of each recording by title. */
export async function build({ url }, files) {
  const { name, take, sound, layers } = await partsOf(url), random = randomFrom(seedOf(`${name}/${take}`));
  const ready = [];
  for (const layer of layers) ready.push(layerOf(layer, layer.from ? await readPcm(files[layer.from]) : layer.make(random)));
  const length = Math.max(...ready.map(({ left, at }) => at + left.length)), left = new Float64Array(length), right = new Float64Array(length);
  for (const part of ready) for (let i = 0; i < part.left.length; i++) { left[part.at + i] += part.left[i]; right[part.at + i] += part.right[i]; }
  return finish({ left, right }, sound.bus);
}

/**
 * One layer, with its start at the hit:
 *   from, make   a recording of assets.json by its title, or a function that gives { left, right } with a fixed draw
 *   gain         its peak in dB against full scale, after everything else; 0 if left out
 *   high, low    cuts what is under or over that many Hz, 24 dB per octave
 *   at           ms after the hit
 *   hold, fall   stays whole for `hold` ms and then dies away, 60 dB down in `fall` ms more
 *   speed        2 is an octave higher and half as long
 *   pan, wide    pan from -1 to 1; wide 0 is mono, 1 as it is, 2 twice as much at the sides
 *   keepStart    true leaves the silence before the hit of a recording
 */
function layerOf({ gain = 0, high, low, at = 0, hold, fall, speed = 1, pan = 0, wide = 1, keepStart }, audio) {
  let sides = [audio.left, audio.right].map((side) => Float64Array.from(side));
  if (!keepStart) {
    const top = Math.max(...sides.map(peak)), start = Math.min(...sides.map((side) => { const i = side.findIndex((v) => Math.abs(v) > top * 0.02); return i < 0 ? Infinity : i; }));
    sides = sides.map((side) => side.slice(Math.max(0, start - 24)));
  }
  if (speed !== 1) sides = sides.map((side) => faster(side, speed));
  for (const [kind, hertz] of [["high", high], ["low", low]]) if (hertz) sides = sides.map((side) => filter(filter(side, kind, hertz, { q: 0.5412 }), kind, hertz, { q: 1.3066 }));
  if (fall) {
    const from = ((hold ?? 0) / 1000) * RATE, rate = -6.9078 / ((fall / 1000) * RATE), end = Math.min(sides[0].length, Math.ceil(from + (fall / 1000) * RATE * 1.2));
    sides = sides.map((side) => side.slice(0, end).map((v, i) => (i < from ? v : v * Math.exp((i - from) * rate))));
  }
  let [left, right] = sides;
  if (wide !== 1) [left, right] = [left.map((v, i) => (v + right[i]) / 2 + ((v - right[i]) / 2) * wide), right.map((v, i) => (v + left[i]) / 2 + ((v - left[i]) / 2) * wide)];
  if (pan) { left = left.map((v) => v * Math.min(1, 1 - pan)); right = right.map((v) => v * Math.min(1, 1 + pan)); }
  const scale = 10 ** (gain / 20) / Math.max(peak(left), peak(right), 1e-9);
  return { left: left.map((v) => v * scale), right: right.map((v) => v * scale), at: Math.round((at / 1000) * RATE) };
}
const peak = (side) => side.reduce((top, v) => Math.max(top, Math.abs(v)), 0);

/** Plays a sound at another speed: cubic between samples, and first without what would fold over the top. */
function faster(side, speed) {
  if (speed > 1) side = filter(side, "low", (RATE / 2 / speed) * 0.9);
  const at = (i) => side[i] ?? 0;
  return Float64Array.from({ length: Math.floor(side.length / speed) }, (_, i) => {
    const x = i * speed, k = Math.floor(x), t = x - k, [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  });
}

/** The layers together: `drive` presses the top of the wave (0 to 12 dB), `level` is the peak in dB, and the end is faded. */
function finish({ left, right }, { drive = 0, level = -1 } = {}) {
  let sides = [left, right];
  const push = 10 ** (drive / 20) / Math.max(peak(left), peak(right), 1e-9);
  if (drive) sides = sides.map((side) => side.map((v) => Math.tanh(v * push)));
  const scale = 10 ** (level / 20) / Math.max(...sides.map(peak), 1e-9), n = left.length, fade = Math.min(480, n >> 2);
  const [l, r] = sides.map((side) => Float32Array.from(side, (v, i) => v * scale * Math.min(1, (n - 1 - i) / fade)));
  return { left: l, right: r, sampleRate: RATE };
}
