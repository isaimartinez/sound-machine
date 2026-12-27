// Starter track: a house groove in A minor to write over. Say here what the song is about.
// @type track
// @sections intro 0-4, build 4-6, drop 6-14, outro 14-16
// @changes 5.75
// @stems drums kick clap hats roll crash, bass sub, melody lead pad
import { degree, song, sound } from "walzerjs";

const at = (steps, octave) => degree(steps).scale(`A${octave}:minor`); // 0 is the A of that octave

const kick = sound("kick*4").gain(0.55).during("6-14");
const clap = sound("~ cp ~ cp").gain(0.5).room(0.15).during("6-14");
const hats = sound("[~ hh:3]*4").hpf(4000).gain(0.9).pan(0.55).during("2-5.75 6-14");
const roll = sound("<sd:1*8 [sd:1*16]>").velocity("<.5 [.6 .7 .8 1]>").hpf(200).gain(0.3).during("4-5.75");
const crash = sound("cr:1").hpf(500).gain(0.6).room(0.2).during("6-7 14-15");

const sub = at("<0 5 2 6>", 1).struct("[~ x x x]*4").sound("sawtooth").adsr(0.004, 0.1, 0.7, 0.04).lpf(420).gain(0.6)
  .duck(0.7, 0.14).during("6-14");
const pad = at("<[0,2,4] [-2,0,2] [2,4,6] [-1,1,3]>", 3).sound("supersaw").unison(5).detune(0.15).spread(1)
  .adsr(0.05, 0.2, 0.9, 0.4).hpf(200).lpf("<900 900 1200 1600 2400 4000 5000!8 1500 900>").gain(0.4).duck(0.6, 0.15)
  .room(0.25).during("0-5.75 6-16");
const lead = at("[0 ~ 4 ~ 3 2 ~ 4]", 4).sound("sawtooth").unison(3).detune(0.1).adsr(0.004, 0.15, 0.5, 0.1).hpf(300)
  .lpf(5000).gain(0.4).delay(0.2).delaysync(3 / 16).delayfeedback(0.35).duck(0.3, 0.1).during("6-14");

export default song({
  title: "TITLE", bpm: 124, bars: 16, seed: 1, loop: false, tail: 1.5,
  // The ceiling does not hold the true peak: leave room under the -1 dB that sm check allows.
  master: { gain: 1.4, ceiling: -2.8, compressor: { threshold: -14, ratio: 3, attack: 0.012, release: 0.1 } },
}, { kick, clap, hats, roll, crash, sub, pad, lead });
