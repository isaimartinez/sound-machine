// A vertical test video of simple shapes that move with beats.json, with its music. See docs/test-video.md.
//   node scripts/beat-video.mjs <finished folder> <from ms> <to ms> <video.mp4> [--move kick:5:100]
// Every movement comes from beats.json and nothing else. --move takes one hit out of place, to see the check fail.
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ROOT } from "../src/export.mjs";

export const FPS = 30, WIDTH = 1080, HEIGHT = 1920;
export const frameOf = (ms) => Math.round((ms * FPS) / 1000);

const COLORS = { intro: 0x14142b, build: 0x14142b, drop: 0x451a66, break: 0x10283a, outro: 0x14142b, hush: 0x08080f, kick: 0xff6b4a, snare: 0xfff1d6, beat: 0xffc247 };
export const LAYOUT = {
  kick: { x: 540, y: 960, small: 110, rest: 210, jump: 80 }, // a circle, by its radius
  // Snares take turns: the first moves bar 0, the next one bar 1. So two hits in one frame move two different bars.
  snare: { count: 12, left: 102, step: 75, width: 51, up: 560, down: 1360, rest: 60, jump: 240 },
  beat: { x: [360, 480, 600, 720], y: 1790, rest: 14, jump: 20 }, // the four beats of the bar, by their radius
};

const EASE = 3.5; // frames: how slowly a shape comes back
/** From 1, on the frame of the last hit, down to 0. All the movement is on that first frame. */
const push = (frames, frame) => {
  const last = frames.findLast((f) => f <= frame);
  return last === undefined ? 0 : Math.exp((last - frame) / EASE);
};

/** What beats.json says about a stretch, with its times counted from the start of the stretch. */
export function stretch(beats, from, to) {
  const inside = (times) => times.filter((t) => t >= from && t < to).map((t) => t - from);
  const bars = beats.bars;
  return {
    duration: to - from, kick: inside(beats.hits.kick), snare: inside(beats.hits.snare), changes: inside(beats.changes),
    beats: beats.beats.filter((t) => t >= from && t < to).map((t) => {
      const bar = bars.findLast((start) => start <= t);
      return { time: t - from, place: beats.beats.indexOf(t) - beats.beats.indexOf(bar) };
    }),
    sections: beats.sections.map(({ name, start, end }) => ({ name, start: start - from, end: end - from })).filter(({ start, end }) => end > 0 && start < to - from),
  };
}

/** The state of every shape on each frame. */
export function scenes(plan) {
  const { kick, snare, beat } = LAYOUT;
  const kicks = plan.kick.map(frameOf), snares = plan.snare.map(frameOf);
  // A change that does not start a section is a sudden silence: everything goes dark and small until the next change.
  const hushes = plan.changes.filter((t) => !plan.sections.some(({ start }) => start === t))
    .map((t) => [frameOf(t), frameOf(plan.changes.find((next) => next > t) ?? plan.duration)]);
  return Array.from({ length: frameOf(plan.duration) }, (_, frame) => {
    const hush = hushes.some(([from, to]) => frame >= from && frame < to);
    const section = plan.sections.findLast(({ start }) => frameOf(start) <= frame);
    return {
      background: hush ? COLORS.hush : COLORS[section.name],
      radius: hush ? kick.small : kick.rest + kick.jump * push(kicks, frame),
      bars: Array.from({ length: snare.count }, (_, b) => snare.rest + snare.jump * push(snares.filter((_, i) => i % snare.count === b), frame)),
      dots: beat.x.map((_, place) => beat.rest + beat.jump * push(plan.beats.filter((b) => b.place === place).map((b) => frameOf(b.time)), frame)),
    };
  });
}

const swap = (rgb) => (0xff000000 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0; // to little-endian RGBA
const blend = (a, b, part) => [16, 8, 0].reduce((sum, s) => sum | (Math.round(((a >> s) & 255) * (1 - part) + ((b >> s) & 255) * part) << s), 0);

function draw(pixels, { background, radius, bars, dots }) {
  pixels.fill(swap(background));
  const row = (y, from, to, color) => { // from and to can have decimals: the pixel at each end is mixed
    const a = Math.ceil(from), b = Math.floor(to), at = y * WIDTH;
    pixels.fill(swap(color), at + a, at + b);
    if (a > from) pixels[at + a - 1] = swap(blend(background, color, a - from));
    if (b < to) pixels[at + b] = swap(blend(background, color, to - b));
  };
  const circle = (x, y, r, color) => {
    for (let dy = -Math.floor(r); dy <= r; dy++) {
      const half = Math.sqrt(r * r - dy * dy);
      row(y + dy, x - half, x + half, color);
    }
  };
  circle(LAYOUT.kick.x, LAYOUT.kick.y, radius, COLORS.kick);
  for (const [i, height] of bars.entries()) {
    const { left, step, width, up, down } = LAYOUT.snare, x = left + i * step, whole = Math.floor(height);
    for (let k = 0; k <= whole; k++) {
      const color = k < whole ? COLORS.snare : blend(background, COLORS.snare, height - whole);
      row(up - 1 - k, x, x + width, color);
      row(down + k, x, x + width, color);
    }
  }
  for (const [i, r] of dots.entries()) circle(LAYOUT.beat.x[i], LAYOUT.beat.y, r, COLORS.beat);
}

/** Makes the video, and beside it a .json that says where it comes from. `move`: { drum, index, by } in ms. */
export async function makeVideo(folder, from, to, file, { move } = {}) {
  const [beats, report] = await Promise.all(["beats.json", "report.json"].map(async (name) => JSON.parse(await readFile(join(folder, name), "utf8"))));
  if (beats.version !== 1) throw new Error(`beats.json is version ${beats.version}; this reads version 1`);
  if (!(from >= 0 && to > from && to <= beats.duration)) throw new Error(`The stretch must be inside the ${beats.duration} ms of the audio`);
  const plan = stretch(beats, from, to);
  if (move) plan[move.drum][move.index] += move.by;

  await mkdir(dirname(file), { recursive: true });
  const seconds = (to - from) / 1000;
  // Through cat: Node gives a socket, and ffmpeg takes what is waiting in a socket for the size of a file.
  const ffmpeg = spawn("sh", ["-c", 'cat | ffmpeg "$@"', "sh", "-v", "error", "-y",
    "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${WIDTH}x${HEIGHT}`, "-r", String(FPS), "-i", "-", "-i", join(folder, "audio.wav"),
    "-filter_complex", `[0:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v];[1:a]atrim=start_sample=${from * 48}:end_sample=${to * 48},asetpts=PTS-STARTPTS,afade=t=in:d=0.1,afade=t=out:st=${seconds - 0.25}:d=0.25[a]`,
    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "15", "-threads", "4",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
    "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", file], { stdio: ["pipe", "ignore", "inherit"] });
  const done = new Promise((ok, no) => ffmpeg.on("error", no).on("close", (code) => (code ? no(new Error(`ffmpeg ended with ${code}`)) : ok())));
  ffmpeg.stdin.on("error", () => {}); // if ffmpeg stops, `done` says why
  const drawing = (async () => {
    for (const scene of scenes(plan)) {
      const pixels = new Uint32Array(WIDTH * HEIGHT);
      draw(pixels, scene);
      if (!ffmpeg.stdin.write(new Uint8Array(pixels.buffer))) await Promise.race([new Promise((ok) => ffmpeg.stdin.once("drain", ok)), done]);
    }
    ffmpeg.stdin.end();
  })();
  await Promise.all([done, drawing]);
  await writeFile(`${file}.json`, `${JSON.stringify({ score: report.score, audio: relative(ROOT, resolve(folder, "audio.wav")), from, to, fps: FPS, ...(move && { moved: move }) }, null, 2)}\n`);
  return plan;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals: [folder, from, to, file] } = parseArgs({ allowPositionals: true, options: { move: { type: "string" } } });
  if (!file) throw new Error("node scripts/beat-video.mjs <finished folder> <from ms> <to ms> <video.mp4> [--move kick:5:100]");
  const [drum, number, by] = values.move?.split(":") ?? [];
  const plan = await makeVideo(resolve(folder), Number(from), Number(to), resolve(file), { move: drum && { drum, index: number - 1, by: Number(by) } });
  console.log(`${file}: ${frameOf(plan.duration)} frames, ${plan.kick.length} kicks, ${plan.snare.length} snares, sections ${plan.sections.map((s) => s.name).join(", ")}`);
}
