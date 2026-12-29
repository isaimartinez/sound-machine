// Checks a finished folder. The audio is measured again here; report.json is not trusted.
// Passing means there are no technical faults. It does not mean that it sounds good.
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { format, loudness, readPcm, saturation, silences, stepAt } from "./audio.mjs";
import { validateBeats } from "./beats.mjs";
import { checkBed } from "./check-bed.mjs";
import { checkSfx } from "./check-sfx.mjs";
import { clicksInFile, compareClicks } from "./clicks.mjs";
import { open } from "./engines/index.mjs";
import { exportScore, hashOf } from "./export.mjs";
import { WORK } from "./folders.mjs";
import { checkFinal, loadAssets } from "./licenses.mjs";

const SM = fileURLToPath(new URL("../bin/sm.mjs", import.meta.url));

export const LIMITS = {
  lufs: { track: [-16, -8], bed: [-26, -14] }, // a cue is too short for loudness: its peak is checked instead
  cuePeakDb: -12,
  truePeakDb: -1,
  flat: 3, // equal samples in a row at the very top
  pressed: 0.02, // share of samples within 1 dB of the peak
  silence: { start: { track: 300, cue: 20, bed: 100 }, end: { track: 1500, cue: 1500, bed: 800 } }, // ms
  silentBeats: 2, // inside the music
  seam: { step: 0.003, ratio: 4 },
};
const scratch = async () => {
  await mkdir(join(WORK, ".cache"), { recursive: true });
  return mkdtemp(join(WORK, ".cache", `check-${process.pid}-`)); // whose it is, for who has to clean up after a process that was stopped;
};
const seconds = (ms) => `${(ms / 1000).toFixed(2)} s`;

/** Exports a score to a folder that is thrown away and checks it. A score that cannot be exported fails too. */
export async function checkScore(file, options = {}) {
  const parent = await scratch();
  try {
    try {
      await exportScore(file, join(parent, "export"), options);
    } catch (error) {
      return [{ name: error.check ?? "score", status: "fail", detail: error.message }];
    }
    return await checkFolder(join(parent, "export"), options);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

/** A list of { name, status: "ok" | "fail" | "skip", detail }. */
export async function checkFolder(folder, { registry } = {}) {
  const at = (name) => join(folder, name);
  const made = await readFile(at("report.json"), "utf8").then(JSON.parse).catch(() => undefined); // a broken one is named below
  if (made?.type === "sfx") return checkSfx(folder, made, () => exportAgain(join(WORK, made.score.file), made, registry));

  const results = [];
  const add = (name, problem, detail) => results.push({ name, status: problem ? "fail" : "ok", detail: problem || detail });
  const skip = (name, detail) => results.push({ name, status: "skip", detail });

  let report, beats, credits, audio;
  try {
    [report, beats, credits] = await Promise.all(["report.json", "beats.json", "credits.json"].map(async (name) => {
      const text = await readFile(at(name), "utf8").catch(() => { throw new Error(`${name} is missing`); });
      try { return JSON.parse(text); } catch { throw new Error(`${name} is not JSON`); }
    }));
    const wanted = ["audio.wav", "audio.mp3", ...(report.bed ? ["loop.wav"] : []), ...(report.stems?.names ?? []).map((name) => `stems/${name}.wav`)];
    for (const name of [...wanted, "beats.json", "credits.json"]) {
      const sha256 = await hashOf(at(name)).catch(() => { throw new Error(`${name} is missing`); });
      if (sha256 !== report.files?.[name]) throw new Error(`${name} changed after it was exported`);
    }
    for (const name of wanted.filter((name) => name.endsWith(".wav"))) {
      const { codec, sampleRate, channels } = await format(at(name));
      if (codec !== "pcm_s24le" || sampleRate !== 48000 || channels !== 2) throw new Error(`${name} is ${codec}, ${sampleRate} Hz, ${channels} channels; it must be 24-bit stereo at 48000 Hz`);
    }
    audio = await readPcm(at("audio.wav"));
    add("files", undefined, `${wanted.length + 3} files, complete`);
  } catch (error) {
    add("files", error.message);
    return results; // the rest would only repeat this
  }

  const { type, loop } = report;
  const length = (audio.left.length / audio.sampleRate) * 1000;
  const errors = validateBeats(beats);
  if (!errors.length && Math.abs(beats.duration - length) > 1) errors.push(`duration is ${beats.duration} ms and the audio lasts ${length.toFixed(1)} ms.`);
  if (!errors.length && (beats.source === "score") !== (report.engine === "code")) errors.push(`source is "${beats.source}", but the engine is ${report.engine}.`);
  add("beats", errors.join(" "), `${beats.source}: ${beats.hits?.kick?.length} kicks, ${beats.hits?.snare?.length} snares or claps`);

  const [wav, mp3] = await Promise.all([loudness(at("audio.wav")), loudness(at("audio.mp3"))]);
  const range = LIMITS.lufs[type];
  if (range) add("loudness", !(wav.lufs >= range[0] && wav.lufs <= range[1]) && `${wav.lufs ?? "under -70"} LUFS; a ${type} must be between ${range[0]} and ${range[1]}`, `${wav.lufs} LUFS`);
  else add("loudness", !(wav.truePeakDb >= LIMITS.cuePeakDb) && `the peak is ${wav.truePeakDb ?? "under -70"} dB; a ${type} must reach ${LIMITS.cuePeakDb}`, `peak ${wav.truePeakDb} dB`);

  const { flat, pressed } = saturation(audio);
  const peak = Math.max(wav.truePeakDb, mp3.truePeakDb);
  const share = `${(pressed * 100).toFixed(1)} % of the audio is within 1 dB of its peak`;
  add("clipping", [
    peak > LIMITS.truePeakDb && `true peak ${wav.truePeakDb} dB in the WAV and ${mp3.truePeakDb} in the MP3; the most allowed is ${LIMITS.truePeakDb}`,
    flat >= LIMITS.flat && `${flat} equal samples in a row at the peak: the wave is cut flat`,
    pressed > LIMITS.pressed && `${share}: the limiter never rests`,
  ].filter(Boolean).join("; "), `true peak ${wav.truePeakDb} dB, MP3 ${mp3.truePeakDb} dB`);

  const longest = beats.bpm ? Math.max(300, (LIMITS.silentBeats * 60000) / beats.bpm) : 1000;
  const odd = silences(audio, 0.01).filter(({ start, end, channel }) => {
    if (channel !== "both") return true;
    if (start === 0) return end > LIMITS.silence.start[type] || end >= length - 1;
    return end - start > (end >= length - 1 ? LIMITS.silence.end[type] : longest + 10);
  }).map(({ start, end, channel }) => `${channel === "both" ? "" : `${channel} channel, `}${seconds(start)} to ${seconds(end)}`);
  add("silences", odd.length && `silent where it should not be: ${odd.slice(0, 5).join("; ")}`, "none out of place");

  let cleared = false;
  try {
    const listed = checkFinal((credits.recordings ?? []).map(({ title, sha256 }) => ({ name: title, sha256 })), await loadAssets(registry));
    for (const [i, asset] of listed.entries()) for (const field of ["title", "source", "author", "licence", "link"])
      if (asset[field] !== credits.recordings[i][field]) throw new Error(`credits.json and assets.json do not agree on the ${field} of ${asset.title}`);
    cleared = true;
    add("licences", undefined, `${listed.length} recordings, all registered`);
  } catch (error) {
    add("licences", error.message);
  }

  const score = join(WORK, report.score.file);
  const now = await hashOf(score).catch(() => undefined);
  const job = cleared && now === report.score.sha256 ? await open(score, report.bed && { seconds: report.bed.seconds, intensity: report.bed.intensity }) : undefined;

  if (type === "bed") await checkBed({ add, skip, report, audio, loop: await readPcm(at("loop.wav")), job });
  else if (!loop) skip("loop", "it does not loop");
  else {
    const end = await job?.loopEnd?.();
    const steps = [stepAt(audio, 0), ...(end ? [stepAt(end.audio, end.at)] : [])];
    const bad = steps.find(({ step, ratio }) => step > LIMITS.seam.step && ratio > LIMITS.seam.ratio);
    add("loop", bad && `there is a cut when it starts again: a step of ${bad.step.toFixed(3)}, ${bad.ratio.toFixed(0)} times the biggest one near it`, "no cut where it starts again");
  }

  if (!report.stems) skip("stems", `the ${report.engine} engine does not separate them`);
  else {
    const stems = await Promise.all(report.stems.names.map((name) => readPcm(at(`stems/${name}.wav`))));
    const wrong = stems.findIndex((stem) => stem.left.length !== audio.left.length);
    const silent = stems.findIndex((stem) => silences(stem, 0.3).some((s) => s.channel === "both" && s.start === 0 && s.end >= length - 1));
    add("stems", (wrong >= 0 && `${report.stems.names[wrong]} does not last as long as the mix`) || (silent >= 0 && `${report.stems.names[silent]} is silent`),
      `${report.stems.names.join(", ")}; their sum is ${report.stems.differenceDb} dB from the mix`);
  }

  if (now !== report.score.sha256) {
    add("identical", now ? `${report.score.file} changed after this export; render it again` : `${report.score.file} is gone, so it cannot be exported again`);
    skip("clicks", "the score is not the one that made this audio");
  } else if (!cleared) {
    skip("identical", "it cannot be exported again until the licences pass");
    skip("clicks", "it cannot be rendered until the licences pass");
  } else {
    const [again, clicks] = await Promise.all([exportAgain(score, report, registry), job.hitStarts && !errors.length ? landing(job, audio, beats) : undefined]);
    add("identical", again, `a second export in another process gives the same ${Object.keys(report.files).length} files`);
    if (clicks) add("clicks", clicks.problem, `${clicks.count} hits, heard at most ${clicks.worst.toFixed(1)} ms after their time${clicks.slow ? `; ${clicks.slow} take over 2 ms` : ""}`);
    else skip("clicks", errors.length ? "beats.json is not valid" : "the times are estimates, there is nothing exact to compare them with");
  }
  return results;
}

/** Exports the score again in another process. Says which files are different, or nothing. */
async function exportAgain(score, report, registry) {
  const parent = await scratch();
  const asked = report.bed ? ["--seconds", String(report.bed.seconds), "--intensity", report.bed.intensity.map((point) => point.join(":")).join()] : [];
  try {
    await promisify(execFile)(process.execPath, [SM, "render", score, "--out", join(parent, "export"), ...(registry ? ["--registry", registry] : []), ...asked]);
    const { files } = JSON.parse(await readFile(join(parent, "export", "report.json"), "utf8"));
    const names = new Set([...Object.keys(files), ...Object.keys(report.files)]);
    const different = [...names].filter((name) => files[name] !== report.files[name]);
    return different.length ? `a second export gives different files: ${different.join(", ")}` : "";
  } catch (error) {
    return `it could not be exported again: ${error.stderr?.trim() || error.message}`;
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

async function landing(job, audio, beats) {
  const [clicks, starts] = await Promise.all([clicksInFile(audio, beats.hits), job.hitStarts()]);
  return compareClicks(clicks, starts);
}

/** True when the path is an exported folder and not a score. */
export const isFolder = (path) => readdir(path).then(() => true, () => false);
