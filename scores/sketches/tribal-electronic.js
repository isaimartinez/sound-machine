// Tribal electronic sketch. 124 bpm, D minor pentatonic.
// Bars 0-4: hand drums gather over a low drone, tom roll, half a bar of air. 4-12: drop,
// the call moves up in its second half. 12: drums alone. 13: last hit. 30 seconds with the tail.
// @sections intro 0-2, build 2-4, drop 4-12, outro 12-14
// @changes 3.5, 8, 13
// @stems drums kick heart congas darbuka toms claves clap hats shaker roll riser pickup last crash, bass drone bass, melody marimba answer stab
import { note, rand, saw, song, sound, stack } from "walzerjs";

const build = "0-3.5";
const drop = "4-12";
const groove = "4-7.5 8-13";
const cave = (p) => p.bus(2).roomsize(2.2).roomlp(4200).roompredelay(0.015);
const hand = (p, k) => p.nudge(rand.seed(k).range(0, 0.004)).accent(rand.seed(k + 0.5).range(0.82, 1));

// Drums
const kick = stack(
  sound("kick*4").gain(0.36).shape(0.16).transient(0.2),
  sound("kick808*4").lpf(95).gain(0.18),
).during(groove);
const heart = sound("kickSoft ~ [~ kickSoft] ~").lpf(400).gain(0.4).during("0-3");
const congas = cave(hand(sound(`<[~ ~ conga:6 ~ ~ conga:2 conga:6 ~ ~ conga:6 ~ conga:2 conga:6 ~ conga:3 conga:2]
  [~ ~ conga:6 ~ ~ conga:2 conga:6 ~ conga:3 ~ conga:6 ~ conga:2 conga:6 conga:7 conga:3]>`), 1)
  .hpf(120).gain(2.6).pan(0.36)).room(0.12).during("0-3.5 4-13");
const darbuka = cave(hand(sound("[darbuka:2 ~ ~ darbuka:6 ~ ~ darbuka:2 ~ darbuka:6 ~ darbuka:7 ~ ~ darbuka:2 darbuka:6 darbuka:7]"), 2)
  .hpf(200).gain(0.58).pan(0.66)).room(0.12).during("1-3.5 4-13");
const toms = cave(hand(stack(
  sound("[~ ~ ~ lt ~ ~ lt ~ ~ ~ ~ mt ~ ~ lt ~]").gain(0.36),
  sound("<~ ~ ~ [~ ~ ~ [ht ht mt lt]]>").gain(0.4),
), 3)).room(0.2).during(drop);
// The recording starts 8.7 ms late; begin() trims that.
const claves = cave(sound("claves:2(5,16)").begin(0.0067).hpf(700).gain(2.4).pan(0.7)).room(0.16).during("2-3.5 4-12");
const clap = cave(stack(sound("~ cp ~ cp").hpf(350).gain(0.52), sound("~ sd:1 ~ sd:1").hpf(240).gain(0.22)))
  .room(0.16).during(drop);
const hats = sound("[~ ~ oh:2 ~]*4").hpf(2600).gain(1.4).cut(1).during(drop);
const shaker = hand(sound("shaker*16").velocity("[.55 .28 .8 .4]*4"), 4)
  .hpf(3000).pan(0.42).gain(0.55).swing(0.1, 8).during("1-3.5 4-13");

// Low end
const drone = note("<[d2,a2]>").sound("sawtooth").unison(2).detune(0.08).adsr(0.05, 0.1, 1, 0.2)
  .hpf(70).lpf(saw.slow(4).exp(140, 1100)).gain(0.36).during(build);
const bass = note(`<[~ ~ d2 d2 ~ ~ d2 ~ ~ ~ d2 f2 ~ ~ d2 c2] [~ ~ d2 d2 ~ ~ d2 ~ ~ ~ a1 c2 ~ ~ d2 ~]>`)
  .sound("sawtooth").ftype("ladder").drive(1).adsr(0.003, 0.12, 0.55, 0.04).gate(0.9)
  .hpf(34).lpf(360).lpenv(2.4).lpdecay(0.1).lpq(2).gain(1.6).duck(0.45, 0.14).during(drop);

// A wooden call; in the drop a hollow synth answers it
const low = "[d4 ~ ~ f4 ~ ~ g4 ~ a4 ~ g4 ~ f4 ~ d4 ~] [c5 ~ ~ a4 ~ ~ g4 ~ f4 ~ g4 ~ ~ ~ ~ ~]";
const high = "[a4 ~ ~ c5 ~ ~ d5 ~ f5 ~ d5 ~ c5 ~ a4 ~] [g4 ~ ~ a4 ~ ~ c5 ~ a4 ~ g4 ~ f4 ~ d4 ~]";
const call = note(`<${low} ${low} ${low} ${low} ${high} ${high}>`);
const marimba = cave(hand(call.sound("marimba").gain(0.62).hpf(180), 5))
  .room(0.22).during("2-3.5 4-12");
const answer = cave(note(`<~ [~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ d5 ~ c5 a4]>`).sound("square").fm(0.8).fmh(1)
  .adsr(0.004, 0.16, 0.25, 0.12).hpf(400).lpf(2600).gain(0.75).pan(0.6)
  .delay(0.35).delaysync(3 / 16).delayfeedback(0.42)).room(0.3).during(drop);
const stab = cave(note("[d3,a3,d4,f4]").struct("<[~ ~ ~ x ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ ~] [~ ~ ~ x ~ ~ ~ ~ ~ ~ ~ ~ ~ x ~ ~]>")
  .sound("supersaw").unison(5).detune(0.2).spread(0.8).adsr(0.003, 0.16, 0.2, 0.12)
  .hpf(240).lpf(1500).lpenv(1.4).lpdecay(0.12).gain(0.75).duck(0.4, 0.15)).room(0.28).during(drop);

// Lift and closing hit
const roll = cave(sound("<[lt*4 lt*4] [lt*8 mt*8]>").velocity(saw.range(0.4, 1)).gain(0.4))
  .room(0.2).during("2-3.5");
const riser = sound("white*16").gate(1.2).hpf(saw.slow(4).exp(400, 4200))
  .velocity(saw.slow(4).range(0, 1)).gain(0.32).during("1-3.5");
const pickup = cave(sound("~ ~ ~ [conga:7 conga:6 conga:3 conga:7]").gain(3)).room(0.25).during("3.5-4 7.5-8");
const last = cave(stack(
  sound("kick").gain(0.42), sound("lt").gain(0.5), sound("crash").hpf(600).gain(0.24),
  note("[d2,d3,a3]").sound("sawtooth").adsr(0.004, 2.2, 0, 0.4).gate(1.4).lpf(700).gain(0.42),
)).room(0.4).during("13-14");
const crash = cave(sound("crash").hpf(700).gain(0.24)).room(0.2).during("4-5 8-9");

export default song({
  title: "Sketch: tribal electronic", bpm: 124, bars: 14, seed: 21, loop: false, tail: 2.9033,
  master: { gain: 1.2, ceiling: -1.4, compressor: { threshold: -12, ratio: 2.5, attack: 0.02, release: 0.12 } },
}, { kick, heart, congas, darbuka, toms, claves, clap, hats, shaker, drone, bass, marimba, answer, stab,
  roll, riser, pickup, last, crash });
