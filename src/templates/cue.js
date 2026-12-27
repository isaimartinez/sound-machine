// Starter cue: one hit exactly at zero, with a chord that rings out. Say here what it is for.
// @type cue
// @sections drop 0-1
// @stems drums kick clap, bass sub, melody stab
import { note, song, sound } from "walzerjs";

const kick = sound("kick ~ ~ ~").gain(0.7);
const clap = sound("cp ~ ~ ~").gain(0.4).room(0.25);
const sub = note("[a1 ~ ~ ~]").sound("sine").adsr(0.004, 0.5, 0, 0.1).gain(0.5);
const stab = note("[[a3,c4,e4,b4] ~ ~ ~]").sound("supersaw").unison(5).detune(0.15).spread(1).adsr(0.003, 0.45, 0, 0.1)
  .hpf(250).lpf(6000).gain(0.4).room(0.3);

export default song({
  title: "TITLE", bpm: 120, bars: 1, seed: 1, loop: false, tail: 0.5, master: { gain: 1, ceiling: -2.8 },
}, { kick, clap, sub, stab });
