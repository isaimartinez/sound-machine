// The "code" engine: a score of this repo, rendered by Walzer. The times in beats.json are exact.
import { arrange, bedShape, busiestLine, DEFAULTS, fadeOut, loopOf } from "../bed.mjs";
import { buildBeats, declaration, scoreHits } from "../beats.mjs";
import { stemGroups } from "../stems.mjs";
import { compile, CREDIT, hitStarts, loopEnd, recordings, renderApart, renderPart, renderParts } from "./walzer.mjs";

/** What the comments of a compiled score say: its type, the tracks of each stem and, but for a bed, its beats. A score that does not say it is an error. */
export function declared(compiled) {
  const { program, score } = compiled;
  const type = declaration(program.source, "type") ?? "track";
  if (!["track", "cue", "bed"].includes(type)) throw new Error(`@type must be track, cue or bed, not "${type}".`);
  return { type, groups: stemGroups(program.source, score.tracks.map((track) => track.name)), beats: type === "bed" ? undefined : buildBeats(compiled) };
}

export async function open(file, { seconds, intensity } = {}) {
  const compiled = await compile(file), { score } = compiled, { type, groups, beats } = declared(compiled);
  if (type !== "bed" && (seconds ?? intensity) !== undefined) throw new Error(`--seconds and --intensity are only for beds, and this score is a ${type}.`);
  const about = { engine: "code", title: score.title, type, loop: score.loop, credits: [CREDIT], recordings: await recordings(compiled.sources) };
  if (type === "bed") return { ...about, ...bed(compiled, groups, { seconds: seconds ?? DEFAULTS.seconds, intensity: intensity ?? DEFAULTS.intensity }) };
  return {
    ...about,
    async render() {
      const { mix, parts } = await renderParts(compiled, groups);
      return { mix, stems: parts, beats };
    },
    components: () => components(compiled, groups, beats),
    hitStarts: () => heard(compiled),
    loopEnd: () => loopEnd(compiled),
  };
}

/** What sm view needs: the notes, the times, and the sound of the mix or of one track, each rendered when asked. */
function components({ score, sources, frames }, groups, beats, finish = () => {}) {
  const finished = async (rendering) => {
    const audio = await rendering;
    finish(audio);
    return audio;
  };
  return {
    score, groups, beats,
    mix: () => finished(renderApart({ score, sources, frames })),
    part: (name) => finished(renderPart({ score, sources, frames }, [name])),
  };
}

async function heard(compiled) {
  const listen = async (hits) => (await hitStarts(compiled, hits)).map((start, i) => ({ time: hits[i].time, heard: start }));
  const { kick, snare } = scoreHits(compiled.score);
  const [kicks, snares] = await Promise.all([listen(kick), listen(snare)]);
  return { kick: kicks, snare: snares };
}

function bed(compiled, groups, { seconds, intensity }) {
  const { bar, body, levels } = bedShape(compiled);
  const { compiled: arranged, beats, bars, startBar, line, fadeFrom } = arrange(compiled, { seconds, intensity });
  const { events, tracks } = arranged.score; // a stem that does not play at this intensity is not written
  const playing = Object.fromEntries(Object.entries(groups).filter(([, names]) => events.some((e) => names.includes(tracks[e.track].name))));
  const renderLoop = (level) => renderApart(loopOf(compiled, level));
  const loopLevel = intensity[0][1];
  return {
    bed: {
      seconds, intensity, bars, startBar, finalChord: Math.round(line * 1000),
      loop: { seconds: body * bar, bars: body, intensity: loopLevel },
    },
    async render() {
      const [{ mix, parts }, loop] = await Promise.all([renderParts(arranged, playing), renderLoop(loopLevel)]);
      for (const audio of [mix, ...Object.values(parts)]) fadeOut(audio, fadeFrom);
      return { mix, stems: parts, beats, loop };
    },
    components: () => components(arranged, groups, beats, (audio) => fadeOut(audio, fadeFrom)),
    hitStarts: () => heard(arranged),
    levels, renderLoop,
    /** What still rings after the body when nothing follows it, from its last bar line on. */
    async loopTail() {
      const { score, sources } = loopOf(compiled, loopLevel), end = Math.round(score.seconds * 48000), frames = end + 4800;
      const { left, right, sampleRate } = await renderApart({ sources, frames, score: { ...score, loop: false, tail: 1 } });
      return { left: left.subarray(end), right: right.subarray(end), sampleRate };
    },
    busiestLine: () => busiestLine(compiled),
  };
}
