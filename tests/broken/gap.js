// Broken: a whole bar without sound in the middle.
// @sections drop 0-4
// @stems drums kick, bass bass, melody lead
import { note, song, sound } from "walzerjs";

const kick = sound("kick*4").gain(0.5).during("0-1 2-4");
const bass = note("[~ a1 a1 a1]*4").sound("sawtooth").lpf(700).gain(0.45).during("0-1 2-4");
const lead = note("[a3,c4,e4]*8").sound("supersaw").unison(3).gate(0.8).gain(0.3).during("0-1 2-4");

export default song({ title: "gap", bpm: 128, bars: 4, seed: 1, loop: false, tail: 0.5, master: { gain: 1.2, ceiling: -3 } }, { kick, bass, lead });
