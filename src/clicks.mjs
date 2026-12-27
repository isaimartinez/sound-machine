// The click test: does each time in beats.json land on the hit you hear?
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readPcm } from "./audio.mjs";
import { wav24 } from "./wav.mjs";

const USUAL_MS = 2, FRAME_MS = 1000 / 60;

/** Adds a click at every hit, kicks on the left and snares on the right, and finds them in the written file, in ms. */
export async function clicksInFile({ left, right, sampleRate }, hits, keep) {
  const folder = keep ?? (await mkdtemp(join(tmpdir(), "sm-clicks-")));
  try {
    const through = async (name, [l, r]) => {
      await writeFile(join(folder, name), wav24({ left: l, right: r, sampleRate }));
      return readPcm(join(folder, name));
    };
    const quiet = [left, right].map((side) => side.map((v) => v / 2)); // leaves room for the clicks
    const clicked = [hits.kick, hits.snare].map((times, c) => {
      const side = quiet[c].slice();
      for (const time of times)
        for (let i = 0; i < 48; i++) side[Math.round((time * sampleRate) / 1000) + i] += i % 24 < 12 ? 0.4 : -0.4;
      return side;
    });
    const [without, withClicks] = [await through("mix.wav", quiet), await through("mix-with-clicks.wav", clicked)];
    const find = (side) => withClicks[side].reduce((found, v, i) => {
      const time = (i / sampleRate) * 1000;
      if (Math.abs(v - without[side][i]) > 0.2 && !(time - found.at(-1) < 5)) found.push(time);
      return found;
    }, []);
    return { kick: find("left"), snare: find("right") };
  } finally {
    if (!keep) await rm(folder, { recursive: true });
  }
}

/**
 * Two things must hold. beats.json says what the score says, to the millisecond; and each hit is heard
 * within a frame of video of its time. Most are heard within 2 ms. A muffled kick climbs slowly and
 * needs some more: `slow` counts those. `hits` is { kick, snare }, lists of { time, heard } in ms.
 */
export function compareClicks(clicks, hits) {
  const all = { count: clicks.kick.length + clicks.snare.length, worst: 0, slow: 0 };
  for (const drum of ["kick", "snare"]) {
    const silent = hits[drum].findIndex(({ heard }) => Number.isNaN(heard));
    if (silent >= 0) return { ...all, problem: `${drum} ${silent + 1} of the score makes no sound` };
    if (clicks[drum].length !== hits[drum].length)
      return { ...all, problem: `beats.json has ${clicks[drum].length} ${drum} hits and the score has ${hits[drum].length}` };
    for (const [i, click] of clicks[drum].entries()) {
      const { time, heard } = hits[drum][i], late = heard - click;
      if (Math.abs(click - time) > 1) return { ...all, problem: `beats.json puts ${drum} ${i + 1} at ${Math.round(click)} ms and the score at ${time}` };
      if (late > FRAME_MS || late < -USUAL_MS) return { ...all, problem: `${drum} ${i + 1}, at ${time} ms, is heard ${late.toFixed(1)} ms after its time` };
      if (late > USUAL_MS) all.slow++;
      if (Math.abs(late) > Math.abs(all.worst)) all.worst = late;
    }
  }
  return all;
}
