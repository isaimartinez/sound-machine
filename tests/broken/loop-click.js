// Broken: it loops, but the last note is cut dead and the first starts elsewhere in its wave.
// @sections drop 0-4
// @stems drums kick, bass bass, melody lead
import { note, song, sound } from "walzerjs";

const kick = sound("kick*4").gain(0.5);
const bass = note("a2").sound("sine").adsr(0, 0, 1, 0).gate(1).gain(0.35);
const lead = note("e3").sound("triangle").adsr(0, 0, 1, 0).gate(1).gain(0.25);

export default song({ title: "loop-click", bpm: 128, bars: 4, seed: 1, loop: true, master: { gain: 1.2, ceiling: -3 } }, { kick, bass, lead });
