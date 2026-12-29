// Reading, writing and measuring audio files. The numbers catch technical faults; they say nothing
// about how it sounds.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const SILENCE = 10 ** (-60 / 20), WINDOW = 480; // -60 dBFS, in steps of 10 ms

/** A file as stereo Float32 at 48 kHz. */
export async function readPcm(file) {
  const { stdout } = await run("ffmpeg", ["-v", "error", "-i", file, "-map", "0:a:0", "-ac", "2", "-ar", "48000", "-f", "f32le", "-"],
    { encoding: "buffer", maxBuffer: 2 ** 31 - 1 });
  const frames = Math.floor(stdout.length / 8);
  const pcm = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + frames * 8));
  const side = (c) => Float32Array.from({ length: frames }, (_, i) => pcm[i * 2 + c]);
  return { left: side(0), right: side(1), sampleRate: 48000 };
}

export async function writeMp3(wav, mp3, rate = "320k") {
  await run("ffmpeg", ["-v", "error", "-y", "-i", wav, "-map_metadata", "-1", "-codec:a", "libmp3lame", "-b:a", rate, mp3]);
}

/** Codec, sample rate and channels, as ffprobe names them. */
export async function format(file) {
  const { stdout } = await run("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_name,sample_rate,channels", "-of", "json", file]);
  const { codec_name, sample_rate, channels } = JSON.parse(stdout).streams[0];
  return { codec: codec_name, sampleRate: Number(sample_rate), channels };
}

/** Integrated loudness (LUFS) and true peak (dBTP). Under 0.4 s there is no loudness: null. */
export async function loudness(file) {
  const { stderr } = await run("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"], { maxBuffer: 1 << 26 });
  const summary = stderr.slice(stderr.lastIndexOf("Summary:"));
  const value = (pattern) => Number(summary.match(pattern)?.[1] ?? NaN);
  const lufs = value(/I:\s+(-?[\d.]+) LUFS/), truePeakDb = value(/Peak:\s+(-?[\d.]+) dBFS/);
  return { lufs: lufs > -70 ? lufs : null, truePeakDb: Number.isFinite(truePeakDb) ? truePeakDb : null };
}

/** Stretches of `seconds` or more under -60 dBFS, in ms. A side that is silent on its own counts too. */
export function silences({ left, right, sampleRate }, seconds = 0.3) {
  const found = [];
  const scan = (channel, loud) => {
    let from = 0;
    const close = (to) => {
      if (to - from >= seconds * sampleRate) found.push({ start: Math.round((from / sampleRate) * 1000), end: Math.round((to / sampleRate) * 1000), channel });
    };
    for (let at = 0; at < left.length; at += WINDOW) {
      const end = Math.min(at + WINDOW, left.length);
      let quiet = true;
      for (let i = at; i < end && quiet; i++) quiet = loud(i) < SILENCE;
      if (!quiet) { close(at); from = end; }
    }
    close(left.length);
  };
  scan("both", (i) => Math.max(Math.abs(left[i]), Math.abs(right[i])));
  for (const [name, side] of [["left", left], ["right", right]])
    if (side.every((v) => Math.abs(v) < SILENCE) && !found.some((s) => s.channel === "both" && s.start === 0 && s.end >= (left.length / sampleRate) * 1000 - 1))
      scan(name, (i) => Math.abs(side[i]));
  return found;
}

/**
 * Two signs of saturation. `flat`: the longest run of equal samples at the very top, which is how a
 * clipped wave looks. `pressed`: the share of samples within 1 dB of the peak, which is how a wave
 * looks after a limiter that never rests.
 */
export function saturation({ left, right }) {
  let peak = 0;
  for (const side of [left, right]) for (const v of side) if (Math.abs(v) > peak) peak = Math.abs(v);
  let near = 0, flat = 0;
  for (const side of [left, right]) {
    let run = 0;
    for (const [i, v] of side.entries()) {
      if (Math.abs(v) > peak * 0.891) near++;
      run = Math.abs(v) >= peak * 0.9999 && i && Math.abs(v - side[i - 1]) < 1e-6 ? run + 1 : 0;
      if (run + 1 > flat && run) flat = run + 1;
    }
  }
  return { flat, pressed: near / (left.length * 2) };
}

/**
 * The step in the wave at sample `i`: how far it is from where the samples before it were heading, and
 * how that compares with the biggest such step in the 10 ms on each side. The audio is read as a circle,
 * so at 0 this is the step you would hear when it starts again.
 */
export function stepAt({ left, right }, i) {
  let worst = { step: 0, ratio: 0 };
  for (const side of [left, right]) {
    const n = side.length, reach = Math.min(480, Math.floor(n / 2));
    const at = (k) => side[(i + k + n) % n];
    const bend = (k) => Math.abs(at(k) - 2 * at(k - 1) + at(k - 2));
    let around = 1e-6;
    for (let k = 2; k < reach; k++) around = Math.max(around, bend(k), bend(-k));
    const step = bend(0);
    if (step / around > worst.ratio) worst = { step, ratio: step / around };
  }
  return worst;
}
