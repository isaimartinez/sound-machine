// Melodic house sketch. 120 bpm, F# minor.
// Bars 0-4: arp and pad open up, snare lift, one beat of silence. 4-12: drop, the tune climbs in
// its second half. 12: drums and arp alone. 13: last hit. 30 seconds with the tail.
// @sections intro 0-2, build 2-4, drop 4-12, outro 12-14
// @changes 3.75, 8, 13
// @stems drums kick softKick clap hats shaker roll riser crash, bass bass, melody pad stabs arp lead last
import { note, rand, saw, song, sound, stack } from "walzerjs";

const build = "0-3.75";
const drop = "4-12";
const groove = "4-7.5 8-13";
const hall = (p) => p.bus(2).roomsize(2.6).roomlp(5200).roompredelay(0.02);

const chords = note(`<[f#3,a3,c#4,e4] [e3,g#3,b3,f#4] [a3,c#4,e4,g#4] [g#3,b3,c#4,e4]>`);
const home = note("[f#3,a3,c#4,g#4]");

// Drums
const kick = stack(
  sound("kick*4").gain(0.4).shape(0.12).transient(0.15),
  sound("kick808*4").lpf(100).gain(0.16),
).during(groove);
const softKick = sound("kick*4").lpf(220).gain(0.18).during("0-3");
const clap = hall(stack(
  sound("~ cp ~ cp:1").hpf(320).gain(0.58),
  sound("~ sd:1 ~ sd:1").late(0.002).hpf(240).gain(0.26),
)).room(0.16).during(drop);
const hats = sound("[hh:3 hh:1 oh:2 hh]*4").cut(1).hpf(2200)
  .velocity("[.4 .28 1 .34]*4").accent(rand.seed(3).range(0.85, 1))
  .swing(0.08, 8).pan(0.57).gain(1.4).during("2-3.5 4-13");
const shaker = sound("shaker*16").velocity("[.5 .3 .8 .35]*4").hpf(3200)
  .pan(0.38).gain(0.42).during("4-13");

// Low end: the root holds back on the kick and answers it
const bass = note(`<[~ d2 d2 ~ d2 ~ d2 a1] [~ e2 e2 ~ e2 ~ e2 b1]
  [~ f#1 f#1 ~ f#1 ~ f#2 e2] [~ c#2 c#2 ~ c#2 ~ e2 c#2]>`)
  .sound("sawtooth").ftype("ladder").drive(0.6).adsr(0.004, 0.14, 0.6, 0.05).gate(0.85)
  .hpf(32).lpf(420).lpenv(2).lpdecay(0.12).gain(1.3).duck(0.5, 0.16).during(drop);

// Pad and arp carry the build, then pump in the drop
const pad = hall(chords.sound("supersaw").unison(7).detune(0.16).spread(0.9)
  .adsr(0.08, 0.3, 0.8, 0.4).hpf(210)
  .lpf(saw.slow(4).exp(420, 3600)).gain(0.27)).room(0.3).during(build);
const stabs = hall(chords.struct("<[x@3 x@3 x@2] [x@3 x@2 ~ x@2]>")
  .sound("supersaw").unison(7).detune(0.18).spread(0.92)
  .adsr(0.006, 0.2, 0.6, 0.18).gate(0.85).hpf(220).lpf("<2600 3000 3600 4200>")
  .gain(0.6).duck(0.6, 0.2)).room(0.2).during(drop);
const arp = chords.arp("0 2 1 3 2 0 3 1 0 2 3 1 2 3 1 3").add(12)
  .sound("sawtooth").adsr(0.002, 0.13, 0.08, 0.1).hpf(380)
  .lpf(saw.slow(4).exp(700, 3200)).lpenv(1.8).lpdecay(0.1)
  .velocity("[1 .55 .75 .6]*4").pan(saw.range(0.3, 0.7)).gain(0.8)
  .bus(1).roomsize(1.8).room(0.18).delay(0.26).delaysync(3 / 16).delayfeedback(0.38)
  .during("0-3.75 4-13");

// The tune: a question over two bars, a higher answer over the next two
const lead = hall(note(`<~!4 [c#5@3 e5@2 f#5@3] [e5@3 b4@2 g#4@3]
  [a4@3 c#5@2 g#5@3] [f#5@2 e5@3 c#5@3]
  [f#5@3 a5@2 g#5@3] [e5@3 g#5@2 b4@3] [c#5 e5 a5@2 g#5@2 f#5@2] [g#5@3 e5@3 c#5@2]>`)
  .sound("supersaw").unison(3).detune(0.1).spread(0.6).adsr(0.012, 0.2, 0.7, 0.2)
  .gate(0.92).hpf(380).lpf(4200).vib(5, 0.06).gain(0.8).duck(0.25, 0.14)
  .delay(0.2).delaysync(3 / 16).delayfeedback(0.35)).room(0.26).during(drop);

// Lift into the drop, and the closing hit
const roll = sound("<sd:1*8 sd:1*16>").velocity(saw.range(0.35, 1)).hpf(420).gain(0.34)
  .during("2-3.75 7.5-8");
const riser = sound("white*16").gate(1.2).hpf(saw.slow(4).exp(500, 5000))
  .velocity(saw.slow(4).range(0, 1)).gain(0.3).during("1-3.75");
const crash = hall(sound("crash").hpf(600).gain(0.26)).room(0.2).during("4-5 8-9 13-14");
const last = hall(stack(
  home.sound("supersaw").unison(7).detune(0.16).spread(0.9)
    .adsr(0.005, 2.6, 0, 0.4).gate(1.5).hpf(200).lpf(2600).gain(0.44),
  note("f#1").sound("sine").adsr(0.004, 2, 0, 0.3).gate(1.5).gain(0.5),
  sound("kick").gain(0.4),
)).room(0.32).during("13-14");

export default song({
  title: "Sketch: melodic house", bpm: 120, bars: 14, seed: 11, loop: false, tail: 2,
  master: { gain: 1.2, ceiling: -1.4, compressor: { threshold: -12, ratio: 2.5, attack: 0.02, release: 0.12 } },
}, { kick, softKick, clap, hats, shaker, bass, pad, stabs, arp, lead, roll, riser, crash, last });
