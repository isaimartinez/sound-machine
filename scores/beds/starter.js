// Starter bed: calm chords in C major under a speaking voice. Say here what it is for.
// Tracks in a numbered group play from that intensity up. No track may carry a tune: see docs/beds.md.
// @type bed
// @sections drop 0-8, outro 8-10
// @stems drums kick shaker, bass sub steps, melody pad pulse air
import { note, song, sound } from "walzerjs";

// Two bars per chord. The last one is the final chord, in the outro: it only has to ring.
const chords = "<[c3,g3,b3,e4] [a2,e3,g3,c4] [f2,c3,a3,e4] [g2,d3,a3,c4] [c3,g3,b3,e4]>";

const pad = note(chords).slow(2).sound("supersaw").unison(5).detune(0.12).spread(1).adsr(0.06, 0.5, 0.8, 0.9)
  .lpf(750).gain(0.34).room(0.3);
const sub = note("<c2 a1 f1 g1 c2>").slow(2).sound("sine").adsr(0.02, 0.6, 0.7, 0.4).gain(0.3);

const pulse = note(chords).slow(2).struct("x*16").sound("triangle").accent("[1 .6 .8 .6]*4").adsr(0.004, 0.16, 0, 0.08)
  .lpf(900).gain(0.42).room(0.2).during("0-8");
const kick = sound("kick ~ kick ~").lpf(900).gain(0.34).during("0-8.25");
const shaker = sound("shaker*8").accent("[.5 1]*4").hpf(6500).gain(0.45).pan(0.6).during("0-8");
const steps = note("<c3 a2 f2 g2>").slow(2).struct("[~ x]*8").sound("sawtooth").adsr(0.004, 0.12, 0.4, 0.05)
  .lpf(700).gain(1.2).during("0-8");
const air = note(chords).slow(2).add(12).sound("supersaw").unison(5).detune(0.15).spread(1).adsr(0.06, 0.5, 0.8, 0.9)
  .hpf(300).lpf(900).gain(0.26).room(0.35);

export default song({
  title: "Starter", bpm: 90, bars: 10, seed: 1, loop: false, master: { gain: 0.7, ceiling: -4 },
}, { pad, sub, 0.25: { pulse }, 0.5: { kick, shaker }, 0.75: { steps }, 0.9: { air } });
