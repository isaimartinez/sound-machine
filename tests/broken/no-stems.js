// Broken: it does not say its stems.
// @sections drop 0-4
// (no stems here)
import { note, song, sound } from "walzerjs";

const kick = sound("kick*4").gain(0.5);

export default song({ title: "no-stems", bpm: 128, bars: 4, seed: 1, loop: false, tail: 0.5, master: { gain: 1.2, ceiling: -3 } }, { kick });
