// The "code" engine: a score of this repo, rendered by Walzer. The times in beats.json are exact.
import { buildBeats, declaration, scoreHits } from "../beats.mjs";
import { stemGroups } from "../stems.mjs";
import { compile, CREDIT, hitStarts, loopEnd, recordings, renderParts } from "./walzer.mjs";

export async function open(file) {
  const compiled = await compile(file);
  const { program, score } = compiled;
  const type = declaration(program.source, "type") ?? "track";
  if (!["track", "cue"].includes(type)) throw new Error(`@type must be track or cue, not "${type}".`);
  const groups = stemGroups(program.source, score.tracks.map((track) => track.name));
  const beats = buildBeats(compiled);
  return {
    engine: "code", title: score.title, type, loop: score.loop, credits: [CREDIT],
    recordings: await recordings(compiled.sources),
    async render() {
      const { mix, parts } = await renderParts(compiled, groups);
      return { mix, stems: parts, beats };
    },
    async hitStarts() {
      const heard = async (hits) => (await hitStarts(compiled, hits)).map((start, i) => ({ time: hits[i].time, heard: start }));
      const { kick, snare } = scoreHits(score);
      const [kicks, snares] = await Promise.all([heard(kick), heard(snare)]);
      return { kick: kicks, snare: snares };
    },
    loopEnd: () => loopEnd(compiled),
  };
}
