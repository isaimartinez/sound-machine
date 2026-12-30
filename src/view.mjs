// sm view: one HTML page that plays a song and draws every component at its real time. See docs/view.md.
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, relative, resolve } from "node:path";
import { scoreHits } from "./beats.mjs";
import { open } from "./engines/index.mjs";
import { inWork, WORK } from "./folders.mjs";
import { evenGain } from "./level.mjs";
import { voiceBand } from "./voice.mjs";

const RATE = 48000, STEP = 960; // a level every 20 ms
const MARK = 2400, LEAD = 7200; // samples: where the mark of each audio is, and where its sound starts
export const PANEL = 20e6; // bytes: the file pane of the Claude app does not open a bigger page
const GAP = 4800, QUIET = 10 ** (-72 / 20); // a component is cut where it is this far under its own peak

/** scores/edm/x.js goes to out/view/edm/x.html, and with other versions to x-versions.html */
export const pageFor = (file, several = false) => resolve(WORK, "out/view", inWork(file).replace(/^scores\//, "").replace(/\.\w+$/, `${several ? "-versions" : ""}.html`));

/** "New bass=scores/x.js" is that score under that name; without a name, the page uses the title of the score. */
export function versionOf(text) {
  const cut = text.lastIndexOf("=");
  return cut > 0 ? { label: text.slice(0, cut).trim(), file: resolve(text.slice(cut + 1)) } : { file: resolve(text) };
}

/** `scores`: one file, or several versions to change between, as { file, label }. */
export async function viewScore(scores, target, options = {}) {
  const list = [scores].flat().map((score) => (typeof score === "string" ? { file: score } : score)), several = list.length > 1;
  target ??= pageFor(list[0].file, several);
  const versions = [], audios = new Map(), small = [], smallest = [];
  for (const { file, label } of list) {
    const { song, sounds, lufs } = await readSong(file, options, several, (options.panel ?? PANEL) / list.length);
    // Versions of one song share most of their components: each audio goes in the page once.
    for (const { audio, less, least } of sounds) {
      if (audios.has(audio)) continue;
      small.push(less), smallest.push(least);
      audios.set(audio, audios.size);
    }
    versions.push({ ...song, label: label ?? song.title, lufs, audio: sounds.map(({ audio }) => audios.get(audio)) });
  }
  const names = versions.map(({ label }) => label), twice = names.find((name, i) => names.indexOf(name) < i);
  if (twice !== undefined) throw new Error(`Two versions are called "${twice}". Give each a name of its own: sm view "Name=score.js" "Other name=score.js".`);
  // All as loud as the quietest one: the louder of two versions seems the better one.
  const quietest = Math.min(...versions.map(({ lufs }) => lufs));
  for (const song of versions) {
    song.volume = Number.isFinite(quietest) ? 10 ** ((quietest - song.lufs) / 20) : 1;
    delete song.lufs;
  }

  return writePage(versions, [...audios.keys()], small, target, options.panel, smallest);
}

/** `small` and `least` are the same audios, less heavy each time, for a page that would not fit in the file pane. */
export async function writePage(versions, audios, small, target, panel = PANEL, least) {
  let html = await page(versions, audios);
  for (const lighter of [small, least]) {
    if (!lighter || Buffer.byteLength(html) <= panel) continue;
    const less = await page(versions, lighter);
    if (Buffer.byteLength(less) <= panel) html = less; // a smaller page that does not open either is only worse
  }
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, html);
  return { target, bytes: Buffer.byteLength(html), versions: versions.map(({ label }) => label), tracks: versions[0].tracks.length, hits: versions[0].tracks.reduce((n, { hits }) => n + hits.length, 0) };
}

/** What the page needs of one score: its data, and its audios as text, the mix first, each also `less` heavy. `light` is for a mix that shares the page, and `room` is its part of the page, in bytes. */
async function readSong(file, options, light, room) {
  const job = await open(file, options);
  if (job.type === "sfx") throw new Error("A sound effect has no components to show: it is one sound, with no tempo and no tracks. Use sm render and listen to its WAV files.");
  if (!job.components) throw new Error("This score points at a finished audio, which has no components to show. sm view needs a score written in code.");
  const { score, groups, beats, mix, part } = job.components();
  const song = songData(basename(file).replace(/\.\w+$/, ""), { ...job, score, groups, beats });
  const wrong = misplaced(song, beats);
  if (wrong.length) throw new Error(`The page would not agree with beats.json:\n${wrong.join("\n")}`);
  return withAudio(song, mix, ({ name }) => part(name), light, undefined, undefined, !light, room);
}

/**
 * The song with its levels, and its audios as text. `mix` and `part(track)` give { left, right } at 48 kHz. `lightest` is for the
 * smaller copy of each component, as an option of ffmpeg. `least` is for one more copy of the mix, the smallest. If the smaller
 * copies do not fit in `room`, as with a whole song of many components, each component gets one more, the smallest, without what is over 15 kHz.
 */
export async function withAudio(song, mix, part, light, lightest = "5", least, even = true, room = Infinity) {
  const frames = Math.round(song.seconds * RATE), sum = new Float32Array(frames);
  const [whole, ...monos] = await Promise.all([
    mix().then(async (audio) => ({ audio, lufs: voiceBand(audio).lufs, level: levels(audio), power: power(audio), regions: [[0, 0, audio.left.length / RATE]], texts: await both(marked([audio.left, audio.right]), ["-b:a", light ? "192k" : "320k"], ["-b:a", "192k"], least && ["-b:a", least]) })),
    ...song.tracks.map(async (track) => {
      const { left, right } = await part(track);
      return { mono: left.map((v, i) => (v + right[i]) / 2), level: levels({ left, right }) };
    }),
  ]);
  // In the order of the tracks: in another order the last decimals change, and so would the page.
  // A component that starts switched off is not in the mix, so it does not count here either.
  for (const [k, { mono }] of monos.entries()) if (!song.tracks[k].off) for (let i = 0; i < frames; i++) sum[i] += mono[i] ?? 0;
  // As loud as the mix, all with the same gain, which keeps their balance. `even`: at every moment. Without it, one number for the whole song, and lower
  // if their sum would clip: then a component is the same audio in every version that has it, and a page with several holds it once.
  const moving = even && evenGain(whole.audio, sum, RATE);
  const gain = moving ? 1 : Math.min(Math.sqrt(whole.power / Math.max(power({ left: sum, right: sum }), 1e-12)), 0.9 / Math.max(peakOf(sum), 1e-6));
  const parts = await Promise.all(monos.map(async ({ mono, level }) => {
    if (moving) mono = mono.map((v, i) => v * (moving[i] ?? 0));
    const peak = Math.max(peakOf(mono), 1e-6), { regions, packed } = pack(mono, peak);
    return { level, peak, regions, packed, texts: await both(marked([packed]), ["-q:a", "4"], ["-q:a", lightest]) };
  }));
  const heavy = [whole, ...parts].reduce((bytes, { texts }) => bytes + texts.less.length, 0) > room * 0.9; // the rest of the page is its data
  if (heavy) await Promise.all(parts.map(async ({ packed, texts }) => { texts.least = await mp3(marked([packed]), ["-q:a", "8"]); }));
  if (moving) for (let i = 0; i < frames; i++) sum[i] *= moving[i];
  song.level = whole.level;
  song.regions = whole.regions;
  song.lead = (LEAD - MARK) / RATE;
  song.partsDb = Math.round(100 * Math.log10(Math.max(gain ** 2 * power({ left: sum, right: sum }), 1e-12) / Math.max(whole.power, 1e-12))) / 10; // all the components against the mix
  song.tracks.forEach((track, i) => Object.assign(track, { level: parts[i].level, regions: parts[i].regions, gain: Number((gain * parts[i].peak / 0.7).toPrecision(6)) }));
  return { song, lufs: whole.lufs, sounds: [whole, ...parts].map(({ texts: { audio, less, least } }) => ({ audio, less, least: least ?? less })) };
}

/** Everything the page draws, from the score and never from the audio. */
export function songData(name, { title, type, score, groups, beats }) {
  const bar = 1 / score.cps, seconds = beats.duration / 1000;
  // beats.json rounds to a millisecond; a section starts on a sixteenth, or anywhere if it does not fit one.
  const exact = (ms) => {
    const near = (Math.round((ms / 1000 / bar) * 16) / 16) * bar;
    return Math.abs(near - ms / 1000) < 0.001 ? near : ms / 1000;
  };
  const drum = new Map();
  for (const [kind, hits] of Object.entries(scoreHits(score))) for (const { events } of hits) for (const i of events) drum.set(i, kind);

  const tracks = [], silent = [];
  for (const [group, names] of Object.entries(groups)) for (const name of names) {
    const index = score.tracks.findIndex((track) => track.name === name), hits = new Map(), sounds = new Map();
    for (const [i, { track, t, d, note, src, p = {} }] of score.events.entries()) {
      const force = (p.velocity ?? 1) * (p.gain ?? 1) * (p.postgain ?? 1);
      if (track !== index || !(force > 0) || t >= seconds) continue;
      const sound = src.sample ?? src.wave;
      sounds.set(sound, (sounds.get(sound) ?? 0) + 1);
      // Layers of one hit are one mark, at the time of the first. In a chord, each note is one.
      const key = `${Math.round(t * 1000)}/${group === "drums" ? "" : note}`, old = hits.get(key);
      if (old) Object.assign(old, { t: Math.min(old.t, t), d: Math.max(old.d, d), force: Math.max(old.force, force) });
      else hits.set(key, { t, d, note, force });
      if (drum.has(i)) hits.get(key)[drum.get(i)] = true; // one mark can be a kick and a snare at once
    }
    if (!hits.size) { silent.push(name); continue; }
    const list = [...hits.values()].sort((a, b) => a.t - b.t), top = Math.max(...list.map(({ force }) => force));
    for (const hit of list) hit.force = Math.round((hit.force / top) * 100) / 100;
    const sound = [...sounds].sort(([, a], [, b]) => b - a)[0][0];
    tracks.push({ name, group, label: labelOf(name, group, sound), sounds: [...sounds.keys()], hits: list });
  }
  return {
    name, title, type, bpm: beats.bpm, bar, seconds, silent, tracks,
    sections: beats.sections.map(({ name, start, end }) => ({ name, from: exact(start), to: exact(end) })), changes: beats.changes.map(exact),
  };
}

/** Where the marks of a page and the hits of beats.json do not agree, one sentence each. Empty means that they do. */
export function misplaced({ tracks }, { hits }) {
  const problems = [];
  for (const [kind, times] of Object.entries(hits)) {
    const drawn = tracks.flatMap((track) => track.hits.filter((hit) => hit[kind]).map(({ t }) => t * 1000)).sort((a, b) => a - b);
    for (const time of times) if (!drawn.some((t) => Math.abs(t - time) <= 0.51)) problems.push(`${kind}: beats.json has ${time} ms, and nothing is drawn there.`);
    // Two layers less than 20 ms apart are one hit in beats.json, at the time of the first.
    for (const t of drawn) if (!times.some((time) => t >= time - 0.51 && t < time + 20)) problems.push(`${kind}: a mark is at ${t.toFixed(1)} ms, and beats.json has nothing there.`);
  }
  return problems;
}

const LABELS = {
  kick: "Kick", snare: "Snare", clap: "Clap", hats: "Hi-hats", open: "Open hi-hat", rims: "Rims", ride: "Ride", shaker: "Shaker", toms: "Toms",
  crash: "Crash", roll: "Roll", fill: "Fill", riser: "Riser", rise: "Riser", wind: "Wind", noise: "Noise", air: "Air", boom: "Boom",
  sub: "Sub", bass: "Bass", lead: "Lead", pad: "Pad", wall: "Chord wall", arp: "Arpeggio", hum: "Hum", last: "Ending",
};
const SOUNDS = [
  [/(^uzu\/bd|^sp-bd|^kick)/, "Kick"], [/(^uzu\/sd|^sp-sn|snare)/, "Snare"], [/(^uzu\/cp|clap)/, "Clap"], [/^uzu\/hh/, "Hi-hats"], [/^uzu\/oh/, "Open hi-hat"],
  [/(^|\/)rim/, "Rims"], [/^uzu\/rd/, "Ride"], [/^uzu\/cr|crash/, "Crash"], [/shaker/, "Shaker"], [/snap/, "Snap"], [/wood|claves/, "Wood"], [/tom|^uzu\/[lmh]t/, "Toms"],
  [/^(white|pink|brown)/, "Noise"], [/dantranh/, "Zither"], [/harp/, "Harp"], [/marimba/, "Marimba"], [/kalimba/, "Kalimba"], [/vibraphone/, "Vibraphone"],
  [/tubular|^bells/, "Bells"], [/piano|keys/, "Piano"], [/timpani/, "Timpani"], [/guitar/, "Guitar"], [/^(super)?(saw|sine|square|triangle|pulse|tri)/, "Synth"],
];
/** A name for the owner: from the name of the track, or from what sounds in it. The page shows the track's own name beside it. */
function labelOf(name, group, sound) {
  if (LABELS[name]) return LABELS[name];
  const label = SOUNDS.find(([pattern]) => pattern.test(sound))?.[1];
  return label === "Synth" && group === "bass" ? "Bass" : label ?? name;
}

function peakOf(side) {
  let peak = 0;
  for (const v of side) if (Math.abs(v) > peak) peak = Math.abs(v);
  return peak;
}
function power({ left, right }) {
  let total = 0;
  for (let i = 0; i < left.length; i++) total += ((left[i] + right[i]) / 2) ** 2;
  return total;
}
/** The peak of every 20 ms, from 0 to 99, where 99 is the loudest of this sound. */
function levels({ left, right }) {
  const list = [];
  for (let i = 0; i < left.length; i += STEP) list.push(Math.max(peakOf(left.subarray(i, i + STEP)), peakOf(right.subarray(i, i + STEP))));
  const top = Math.max(...list, 1e-6);
  return list.map((v) => Math.round((v / top) * 99));
}

/**
 * The stretches where a component sounds, one after another with a gap between them, at 0.7 of full scale. Without this a page
 * holds, and a browser decodes, minutes of silence. `regions`: [second in the song, second in the packed audio, seconds].
 */
export function pack(side, peak) {
  const spans = [];
  for (let at = 0; at < side.length; at += STEP) {
    if (peakOf(side.subarray(at, at + STEP)) < peak * QUIET) continue;
    const from = Math.max(0, at - STEP), to = Math.min(side.length, at + 2 * STEP);
    if (spans.length && from - spans.at(-1)[1] < RATE / 2) spans.at(-1)[1] = to;
    else spans.push([from, to]);
  }
  const packed = new Float32Array(spans.reduce((n, [from, to]) => n + to - from + GAP, 0)), regions = [];
  let at = 0;
  for (const [from, to] of spans) {
    for (let i = from; i < to; i++) packed[at + i - from] = (side[i] / peak) * 0.7;
    regions.push([from / RATE, at / RATE, (to - from) / RATE]);
    at += to - from + GAP;
  }
  return { regions, packed };
}

/**
 * MP3 adds some silence at the start, and browsers do not agree on how much of it they take away. So each audio
 * starts with one loud sample: the page looks for it, and knows where the sound starts whatever the browser did.
 */
function marked(channels) {
  const out = new Float32Array((LEAD + channels[0].length + GAP) * channels.length);
  channels.forEach((side, c) => {
    out[MARK * channels.length + c] = 0.95;
    for (let i = 0; i < side.length; i++) out[(LEAD + i) * channels.length + c] = side[i];
  });
  return { pcm: out, channels: channels.length };
}

async function both(sound, quality, lower, lowest) {
  const [audio, less, least] = await Promise.all([mp3(sound, quality), mp3(sound, lower), lowest && mp3(sound, lowest)]);
  return { audio, less, least };
}

function mp3({ pcm, channels }, quality) {
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn("ffmpeg", ["-v", "error", "-f", "f32le", "-ar", `${RATE}`, "-ac", `${channels}`, "-i", "pipe:0", "-map_metadata", "-1", "-codec:a", "libmp3lame", ...quality, "-f", "mp3", "pipe:1"]);
    const out = [], said = [];
    ffmpeg.stdout.on("data", (bytes) => out.push(bytes));
    ffmpeg.stderr.on("data", (bytes) => said.push(bytes));
    ffmpeg.stdin.on("error", () => {}); // ffmpeg says why when it closes
    ffmpeg.on("error", reject);
    ffmpeg.on("close", (code) => (code ? reject(new Error(`ffmpeg: ${Buffer.concat(said)}`)) : resolve(Buffer.concat(out).toString("base64"))));
    ffmpeg.stdin.end(Buffer.from(pcm.buffer));
  });
}

async function page(versions, audios) {
  const read = (name) => readFile(new URL(`view/${name}`, import.meta.url), "utf8");
  const [html, timeline, script] = await Promise.all(["page.html", "timeline.js", "page.js"].map(read));
  const title = versions.length > 1 ? versions.map(({ label }) => label).join(" / ") : versions[0].title, escaped = title.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const fill = {
    title: escaped, data: JSON.stringify(versions).replaceAll("<", "\\u003c"),
    audio: audios.map((audio) => `<script type="text/plain" class="audio">${audio}</script>`).join("\n"),
    script: `${timeline.replace(/^export /gm, "")}\n${script}`,
  };
  return html.replace(/\{\{(\w+)\}\}/g, (_, name) => fill[name]);
}

/** The versions in a finished page, for the tests. */
export const dataOf = (html) => JSON.parse(html.match(/<script id="data" type="application\/json">(.*?)<\/script>/s)[1]);
