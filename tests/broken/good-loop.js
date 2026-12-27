// Nothing is wrong: the chord rings over the end and is already there when it starts again.
// @sections drop 0-4
// @stems drums kick, bass bass, melody lead
import { note, song, sound } from "walzerjs";

const kick = sound("kick*4").gain(0.5);
const bass = note("[~ a1 a1 a1]*4").sound("sawtooth").lpf(700).gain(0.45);
const lead = note("[a3,c4,e4]*2").sound("supersaw").unison(3).adsr(0.005, 0.1, 0.8, 0.6).gain(0.35).room(0.3);

export default song({ title: "good-loop", bpm: 128, bars: 4, seed: 1, loop: true, master: { gain: 1.2, ceiling: -3 } }, { kick, bass, lead });
