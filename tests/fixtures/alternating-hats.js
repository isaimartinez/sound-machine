// For sm view: a drop with a fault on purpose, like one the owner once heard. From bar 13 on, the hats and the rims change
// their pattern every other bar while the kick and the clap stay the same. 100 bpm: 0:28.8 is bar 13, and 0:38.4 is bar 17.
// @sections intro 0-4, build 4-12, drop 12-20
// @stems drums kick clap hats rims, bass sub, melody pad
import { note, song, sound } from "walzerjs";

const kick = sound("kick*4").gain(0.4).during("4-20");
const clap = sound("~ cp ~ cp").gain(0.5).during("4-20");
const hats = sound("<[hh hh hh hh hh hh hh hh] [hh ~ hh hh ~ hh hh hh]>").gain(0.5).during("12-20");
const rims = sound("<[~ ~ ~ rim ~ ~ rim ~] [~ rim ~ ~ rim ~ ~ rim]>").gain(0.4).during("12-20");
const sub = note("<a1 f1 g1 e1>").sound("sine").adsr(0.01, 0.1, 1, 0.05).gain(0.5).duck(0.6, 0.15).during("4-20");
const pad = note("<[a3,c4,e4] [f3,a3,c4] [g3,b3,d4] [e3,g3,b3]>").sound("supersaw").unison(3).adsr(0.05, 0.2, 0.9, 0.3).lpf(1800).gain(0.25);

export default song({ title: "Hats that alternate", bpm: 100, bars: 20, seed: 3, loop: false, tail: 1, master: { gain: 1, ceiling: -2 } },
  { kick, clap, hats, rims, sub, pad });
