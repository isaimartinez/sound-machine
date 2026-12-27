// Broken: everything is on the left.
// @sections drop 0-4
// @stems drums kick, bass bass, melody lead
import { note, song, sound } from "walzerjs";

const kick = sound("kick*4").gain(0.6).pan(0);
const bass = note("[~ a1 a1 a1]*4").sound("sawtooth").lpf(700).gain(0.6).pan(0);
const lead = note("[a3,c4,e4]*8").sound("supersaw").gate(0.8).gain(0.4).pan(0);

export default song({ title: "one-side", bpm: 128, bars: 4, seed: 1, loop: false, tail: 0.5, master: { gain: 1.2, ceiling: -3 } }, { kick, bass, lead });
