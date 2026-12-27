// Broken: the tambourine (uzu/tb/0) is not in assets.json. Never register it: a test needs it out.
// @sections drop 0-4
// @stems drums kick bell, bass bass, melody lead
import { note, song, sound } from "walzerjs";

const kick = sound("kick*4").gain(0.5);
const bell = sound("~ tb ~ tb").gain(0.4);
const bass = note("[~ a1 a1 a1]*4").sound("sawtooth").lpf(700).gain(0.45);
const lead = note("[a3,c4,e4]*8").sound("supersaw").unison(3).gate(0.8).gain(0.3);

export default song({ title: "unregistered", bpm: 128, bars: 4, seed: 1, loop: false, tail: 0.5, master: { gain: 1.2, ceiling: -3 } }, { kick, bell, bass, lead });
