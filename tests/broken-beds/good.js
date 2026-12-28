// A small bed with nothing wrong. The others in this folder are this one with one thing changed.
// @type bed
// @sections drop 0-2, outro 2-4
// @stems drums kick, bass low, melody pad high
import { note, song, sound } from "walzerjs";

const pad = note("<[c3,g3,e4] [g2,d3,b3] [c3,g3,e4] ~>").sound("supersaw").unison(5).detune(0.12).adsr(0.05, 0.3, 0.8, 0.9).lpf(700).gain(0.35).room(0.3);
const low = note("<c2 g1>").struct("x*4").sound("sine").adsr(0.01, 0.2, 0.4, 0.1).gain(0.6).during("0-2");
const kick = sound("kick*2").lpf(900).gain(0.4).during("0-2");
const high = note("<[c4,g4,e5] [b3,d4,g4]>").sound("triangle").adsr(0.02, 0.3, 0.8, 0.5).gain(0.5).during("0-2");

export default song({ title: "Good bed", bpm: 120, bars: 4, seed: 1, loop: false, master: { gain: 0.8, ceiling: -4 } },
  { pad, 0.4: { low }, 0.7: { kick, high } });
