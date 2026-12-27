// Broken: beats.json lists claps that nobody can hear.
// @sections drop 0-4
// @stems drums kick clap, bass bass, melody lead
import { note, song, sound } from "walzerjs";

const kick = sound("kick*4").gain(0.5);
const clap = sound("~ cp ~ cp").gain(0.0001);
const bass = note("[~ a1 a1 a1]*4").sound("sawtooth").lpf(700).gain(0.45);
const lead = note("[a3,c4,e4]*8").sound("supersaw").unison(3).gate(0.8).gain(0.3);

export default song({ title: "mute-hit", bpm: 128, bars: 4, seed: 1, loop: false, tail: 0.5, master: { gain: 1.2, ceiling: -3 } }, { kick, clap, bass, lead });
