// Broken: it starts with a bar of silence.
// @sections drop 0-4
// @stems drums kick, bass bass, melody lead
import { note, song, sound } from "walzerjs";

const kick = sound("kick*4").gain(0.5).during("1-4");
const bass = note("[~ a1 a1 a1]*4").sound("sawtooth").lpf(700).gain(0.45).during("1-4");
const lead = note("[a3,c4,e4]*8").sound("supersaw").unison(3).gate(0.8).gain(0.3).during("1-4");

export default song({ title: "late-start", bpm: 128, bars: 4, seed: 1, loop: false, tail: 0.5, master: { gain: 1.2, ceiling: -3 } }, { kick, bass, lead });
