// Does a video of beat-video.mjs move on the beat? It reads the finished MP4 and nothing that says where the shapes should be:
//   node scripts/check-beat-video.mjs <video.mp4>
// - When each shape jumps: found in the decoded frames, with the time that the file gives to each frame.
// - When each hit sounds: each hit of the score is rendered alone to find when it is heard, and the audio around it is then
//   looked for in the decoded audio of the MP4. What it moved is the delay of the codec and of the file.
// Then it compares them, hit by hit. beats.json is not read here: the video is what has to agree with the sound.
import { execFile, spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { readPcm } from "../src/audio.mjs";
import { buildBeats, scoreHits } from "../src/beats.mjs";
import { compile, hitStarts } from "../src/engines/walzer.mjs";
import { hashOf, ROOT } from "../src/export.mjs";
import { HEIGHT, LAYOUT, WIDTH } from "./beat-video.mjs";

const run = promisify(execFile);
const RATE = 48000, REACH = 4800; // samples: a sound is looked for up to 100 ms from its place
const SAME = 0.95; // how alike two pieces of audio must be to say that they are the same one

/** The time of each frame, in ms, as written in the file. */
async function frameTimes(file) {
  const { stdout } = await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", file]);
  return stdout.trim().split("\n").map((line) => parseFloat(line) * 1000).sort((a, b) => a - b);
}

/** The size in pixels of every shape on every frame, measured in the red of the picture: the shapes have it and the backgrounds do not. */
async function sizes(file) {
  const ffmpeg = spawn("ffmpeg", ["-v", "error", "-i", file, "-an", "-vf", "scale=in_color_matrix=bt709,format=gbrp,extractplanes=r", "-f", "rawvideo", "-pix_fmt", "gray", "-"], { stdio: ["ignore", "pipe", "inherit"] });
  const ended = new Promise((ok, no) => ffmpeg.on("error", no).on("close", (code) => (code ? no(new Error("the video cannot be decoded")) : ok())));
  const { kick, snare, beat } = LAYOUT, found = [];
  const measure = (red) => {
    const background = red[20 * WIDTH + 20];
    const line = (x, y, dx, dy, count) => {
      let size = 0;
      for (let i = 0; i < count; i++) size += Math.min(1, Math.max(0, (red[(y + dy * i) * WIDTH + x + dx * i] - background) / (255 - background)));
      return size;
    };
    const middle = (b) => snare.left + b * snare.step + (snare.width >> 1), bars = Array.from({ length: snare.count }, (_, b) => middle(b));
    found.push({
      background, kick: [line(0, kick.y, 1, 0, WIDTH)],
      up: bars.map((x) => line(x, snare.up - 1, 0, -1, 400)), down: bars.map((x) => line(x, snare.down, 0, 1, 400)),
      beat: beat.x.map((x) => line(x - 50, beat.y, 1, 0, 100)),
    });
  };
  const frame = new Uint8Array(WIDTH * HEIGHT);
  let filled = 0;
  for await (const chunk of ffmpeg.stdout) for (let at = 0; at < chunk.length; ) {
    const count = Math.min(chunk.length - at, frame.length - filled);
    frame.set(chunk.subarray(at, at + count), filled);
    at += count; filled += count;
    if (filled === frame.length) { measure(frame); filled = 0; }
  }
  await ended;
  return found;
}

/**
 * How much of the picture flashes. A flash is a pair of opposite changes of 10 % or more of the brightest light, as in WCAG 2.3.1,
 * which allows three a second over up to a quarter of the centre of the view. Gives shares of the whole picture, from 0 to 1.
 */
export async function flashes(file, fps = 30) {
  const size = 108 * 192;
  const { stdout } = await run("ffmpeg", ["-v", "error", "-i", file, "-an", "-vf", "scale=108:192:flags=area:in_color_matrix=bt709,format=rgb24", "-f", "rawvideo", "-"], { encoding: "buffer", maxBuffer: 1 << 30 });
  const linear = Float32Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const count = stdout.length / size / 3, atOnce = new Uint32Array(count), often = new Uint8Array(size);
  for (let p = 0; p < size; p++) {
    let extreme, way = 0;
    const changes = [];
    for (let f = 0; f < count; f++) {
      const k = (f * size + p) * 3, light = 0.2126 * linear[stdout[k]] + 0.7152 * linear[stdout[k + 1]] + 0.0722 * linear[stdout[k + 2]];
      if (f === 0) { extreme = light; continue; }
      if (Math.abs(light - extreme) >= 0.1 && Math.sign(light - extreme) !== way) { way = Math.sign(light - extreme); extreme = light; changes.push(f); atOnce[f]++; }
      else if (way && (light - extreme) * way > 0) extreme = light;
    }
    if (changes.some((f, i) => changes[i + 6] - f < fps)) often[p] = 1; // seven changes are more than three flashes
  }
  return { often: often.reduce((a, b) => a + b, 0) / size, atOnce: Math.max(...atOnce) / size };
}

/** Frames where a size jumps up: by more than a quarter of the largest movement that this kind of shape makes. */
const jumps = (list, range) => list.flatMap((size, f) => (f && size - list[f - 1] > range / 4 ? [f] : []));

/** How far `piece` of the original is from its place in the audio of the video, in samples, and how alike they are, up to 1. */
function shiftAt(original, video, from, length, reach) {
  const compare = (shift, step) => {
    let ab = 0, aa = 0, bb = 0;
    for (const side of ["left", "right"]) for (let i = from; i < from + length; i += step) {
      const a = original[side][i] ?? 0, b = video[side][i + shift] ?? 0;
      ab += a * b; aa += a * a; bb += b * b;
    }
    return { shift, alike: ab / Math.sqrt(aa * bb || 1) };
  };
  const best = (list) => list.sort((a, b) => b.alike - a.alike);
  // Every shift with one sample of every 13, and then the best forty with all of them
  const quick = best(Array.from({ length: 2 * reach + 1 }, (_, i) => compare(i - reach, 13)));
  return best(quick.slice(0, 40).map(({ shift }) => compare(shift, 1)))[0];
}

/** Compares every hit. Gives { hits, problems, ... }: `hits` has { drum, number, time, heard, frame, moves, error }, in ms. */
export async function checkVideo(file) {
  const { score, audio, from, to } = JSON.parse(await readFile(`${file}.json`, "utf8"));
  if ((await hashOf(join(ROOT, score.file))) !== score.sha256) throw new Error(`${score.file} is not the score that made this audio`);
  const compiled = await compile(join(ROOT, score.file));
  // To know when these hits are heard, only the bars of the stretch have to be rendered, with one before.
  const { cps, cycles, events } = compiled.score;
  const first = Math.max(0, Math.floor((from / 1000) * cps) - 1) / cps, last = Math.min(cycles, Math.ceil((to / 1000 + 0.2) * cps)) / cps;
  const part = events.filter(({ t }) => t >= first - 1e-6 && t < last - 1e-6).map((e) => ({ ...e, t: Math.max(0, e.t - first) }));
  const short = { ...compiled, score: { ...compiled.score, cycles: Math.round((last - first) * cps), seconds: last - first, events: part } };
  const inside = ({ t }) => (first + t) * 1000 >= from - 0.5 && (first + t) * 1000 < to - 0.5;
  const wanted = Object.fromEntries(["kick", "snare"].map((drum) => [drum, scoreHits(short.score)[drum].filter(inside)]));
  const [times, shapes, original, video, late, ...starts] = await Promise.all([
    frameTimes(file), sizes(file), readPcm(resolve(ROOT, audio)), readPcm(file),
    run("ffmpeg", ["-v", "error", "-ignore_editlist", "1", "-i", file, "-map", "0:a:0", "-ac", "2", "-ar", String(RATE), "-f", "f32le", "-"], { encoding: "buffer", maxBuffer: 1 << 30 }),
    ...Object.values(wanted).map((hits) => hitStarts(short, hits)),
  ]);
  const problems = [];
  if (times.length !== shapes.length) problems.push(`the file has ${times.length} frame times and ${shapes.length} frames`);
  const cut = (side) => original[side].subarray(from * 48, to * 48), piece = { left: cut("left"), right: cut("right") };

  const { kick, snare } = LAYOUT, one = times[1] - times[0];
  const column = (name, i) => shapes.map((shape) => shape[name][i]);
  const found = {
    kick: jumps(column("kick", 0), 2 * kick.jump),
    // The bars take turns, and the ones above and below must move together
    snare: Array.from({ length: snare.count }, (_, b) => {
      const [up, down] = ["up", "down"].map((name) => jumps(column(name, b), snare.jump));
      if (up.join() !== down.join()) problems.push(`bar ${b + 1} does not move the same above and below: frames ${up} and ${down}`);
      return up.map((frame, turn) => ({ frame, index: turn * snare.count + b }));
    }).flat().sort((a, b) => a.index - b.index).map(({ frame }) => frame),
  };

  const hits = Object.keys(wanted).flatMap((drum, d) => {
    if (found[drum].length !== wanted[drum].length) {
      const near = (list, time) => list.some((other) => Math.abs(other - time) <= one);
      const [moves, sounds] = [found[drum].map((f) => times[f]), wanted[drum].map(({ t }) => (first + t) * 1000 - from)];
      const lost = [...sounds.flatMap((t, i) => (near(moves, t) ? [] : [`${drum} ${i + 1}, at ${t.toFixed(1)} ms, moves nothing`])), ...moves.filter((t) => !near(sounds, t)).map((t) => `something moves at ${t.toFixed(1)} ms with no hit`)];
      problems.push(`${moves.length} ${drum} movements in the picture and ${sounds.length} ${drum} hits in the sound: ${lost.join("; ")}`);
      return [];
    }
    return wanted[drum].map(({ t }, i) => {
      const time = (first + t) * 1000 - from, at = Math.max(0, Math.round((time - 5) * 48));
      const { shift, alike } = shiftAt(piece, video, at, Math.min(4800, piece.left.length - at), REACH);
      const codec = shift / 48, heard = first * 1000 + starts[d][i] - from + codec, frame = found[drum][i], moves = times[frame];
      if (alike < SAME) problems.push(`${drum} ${i + 1}: its audio is not in the video at ${Math.round(time)} ms (${alike.toFixed(2)} alike)`);
      return { drum, number: i + 1, time, heard, codec, alike, frame, moves, error: moves - heard, rounding: moves - (time + codec) };
    });
  });
  for (const hit of hits) {
    const name = `${hit.drum} ${hit.number}, heard at ${hit.heard.toFixed(1)} ms, moves at ${hit.moves.toFixed(1)} ms (frame ${hit.frame})`;
    // The nearest frame is never over half a frame from the time of the hit; the sound itself can be a little later.
    if (Math.abs(hit.rounding) > one / 2 + 1) problems.push(`${name}: it is not on the nearest frame`);
    else if (Math.abs(hit.error) > one) problems.push(`${name}: over one frame away`);
  }

  // The dots and the background have no sound of their own: they are compared with the beats and the changes of the score.
  const codec = hits.length ? hits.reduce((sum, hit) => sum + hit.codec, 0) / hits.length : 0;
  const marks = [
    ...Array.from({ length: cycles * 4 }, (_, i) => ({ what: `beat ${i % 4 + 1} of bar ${Math.floor(i / 4)}`, time: (i / 4 / cps) * 1000 - from, dot: i % 4 })),
    ...buildBeats(compiled).changes.map((time) => ({ what: `the change at ${time} ms`, time: time - from })),
  ].filter(({ time }) => time > 0 && time < to - from);
  const dots = [0, 1, 2, 3].map((i) => jumps(column("beat", i), 2 * LAYOUT.beat.jump));
  const turns = shapes.flatMap(({ background }, f) => (f && Math.abs(background - shapes[f - 1].background) > 6 ? [f] : []));
  for (const mark of marks) {
    const frame = (mark.dot === undefined ? turns : dots[mark.dot]).shift();
    mark.error = times[frame] - mark.time - codec;
    if (!(Math.abs(mark.error) <= one / 2 + 1)) problems.push(`${mark.what}, at ${mark.time.toFixed(1)} ms: ${frame === undefined ? "nothing moves" : `moves at ${times[frame].toFixed(1)} ms`}`);
  }
  if (turns.length || dots.flat().length) problems.push("a dot or the background moves when it should not");

  // How late everything is in a player that ignores the edit list of the MP4
  const raw = new Float32Array(late.stdout.buffer.slice(late.stdout.byteOffset, late.stdout.byteOffset + late.stdout.length));
  const side = (c) => Float32Array.from({ length: raw.length / 2 }, (_, i) => raw[i * 2 + c]);
  const without = shiftAt(piece, { left: side(0), right: side(1) }, Math.min(48000, piece.left.length - 4800), 4800, REACH).shift / 48;
  return { hits, marks, problems, frame: one, frames: shapes.length, withoutEditList: without, shapes, times };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [{ hits, marks, problems, frame, frames, withoutEditList }, { often, atOnce }] = await Promise.all([checkVideo(resolve(process.argv[2])), flashes(resolve(process.argv[2]))]);
  if (often > 0) problems.push(`${(often * 100).toFixed(1)} % of the picture flashes more than 3 times in a second`);
  const worst = (list, key) => list.reduce((a, b) => (Math.abs(b[key]) > Math.abs(a[key]) ? b : a));
  const say = (hit, key) => `${hit[key].toFixed(1)} ms, ${(hit[key] / frame).toFixed(2)} frames (${hit.drum} ${hit.number})`;
  console.log(`${frames} frames of ${frame.toFixed(2)} ms`);
  for (const drum of new Set(hits.map((hit) => hit.drum))) {
    const list = hits.filter((hit) => hit.drum === drum);
    console.log(`${drum}: ${list.length} hits; the picture against the sound, at most ${say(worst(list, "error"), "error")}; from ${Math.min(...list.map((h) => h.error)).toFixed(1)} to ${Math.max(...list.map((h) => h.error)).toFixed(1)} ms`);
  }
  if (hits.length) {
    console.log(`against the exact time of each hit, at most ${say(worst(hits, "rounding"), "rounding")}`);
    console.log(`the codec moves the sound ${worst(hits, "codec").codec.toFixed(2)} ms at most; ${withoutEditList.toFixed(1)} ms in a player that ignores the edit list; the least alike piece, ${Math.min(...hits.map((h) => h.alike)).toFixed(3)}`);
  }
  if (marks.length) console.log(`${marks.length} beats and changes of colour: at most ${worst(marks, "error").error.toFixed(1)} ms from their time`);
  console.log(`flashes: ${(often * 100).toFixed(1)} % of the picture over 3 a second; at most ${(atOnce * 100).toFixed(1)} % changes its light in one frame`);
  for (const problem of problems) console.log(`FAIL  ${problem}`);
  if (!problems.length) console.log("ok    every movement is on the nearest frame to its hit, and under one frame from its sound");
  process.exitCode = problems.length ? 1 : 0;
}
