// Broken: only the echo of the kick sounds, so it is heard 30 ms after the time that beats.json gives.
// @sections drop 0-4
// @stems drums kick, bass bass, melody lead
import { note, song, sound } from "walzerjs";

const kick = sound("kick*4").dry(0).delay(1).delaytime(0.03).delayfeedback(0).gain(0.6);
const bass = note("[~ a1 a1 a1]*4").sound("sawtooth").lpf(700).gain(0.45);
const lead = note("[a3,c4,e4]*8").sound("supersaw").unison(3).gate(0.8).gain(0.3);

export default song({ title: "late-hit", bpm: 128, bars: 4, seed: 1, loop: false, tail: 0.5, master: { gain: 1.2, ceiling: -3 } }, { kick, bass, lead });
