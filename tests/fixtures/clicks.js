// For the click test. 174 bpm, so almost no beat falls on a whole millisecond. It has what makes
// timing hard: a held chord under the drums, a sidechain, layers, swing, a roll, the soft kick,
// a synthesized clap, a master compressor and hits that start before the last one has faded.
// @sections intro 0-2, build 2-4, drop 4-7, outro 7-8
// @changes 3.75
import { note, song, sound, stack } from "walzerjs";

const softKick = sound("kickSoft ~ [~ kickSoft] ~").gain(0.5).during("0-2");
const roll = sound("<sd:1*8 sd:1*16>").gain(0.4).during("2-3.75");
const kick = stack(sound("kick*4").gain(0.4), sound("kick808*4").lpf(90).gain(0.2)).during("4-7");
const clap = stack(sound("~ cp ~ cp:1").gain(0.5), sound("~ sd:1 ~ sd:1").gain(0.3)).room(0.2).during("4-7");
const ghost = sound("[~ ~ ~ snare]*4").gain(0.3).swing(0.3).during("5-6");
const lastKick = sound("kick ~ ~ ~").gain(0.5).during("7-8");
const lastClap = sound("~ ~ clap ~").gain(0.5).during("7-8");
const pad = note("[g3,bb3,d4]").sound("supersaw").unison(3).adsr(0.05, 0.2, 0.9, 0.3).lpf(3000)
  .gain(0.4).duck(0.6, 0.15).during("0-3.75 4-8");

export default song({
  title: "Clicks", bpm: 174, bars: 8, seed: 5, loop: false, tail: 1,
  master: { gain: 1.2, ceiling: -1.4, compressor: { threshold: -12, ratio: 2.5, attack: 0.02, release: 0.11 } },
}, { softKick, roll, kick, clap, ghost, lastKick, lastClap, pad });
