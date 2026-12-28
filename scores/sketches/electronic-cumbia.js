// Electronic cumbia sketch. 100 bpm, A minor.
// Bars 0-3: scraper, congas and a filtered organ, then the band stops. 3-11: drop,
// the tune answers higher in its second half. 11: last hit. 30 seconds with the tail.
// @sections intro 0-1, build 1-3, drop 3-11, outro 11-12
// @changes 2.75, 7
// @stems drums guiro congas cowbell kick snare hats roll riser fill crash, bass bass, melody organBuild organDrop reed wobble last
import { note, rand, saw, song, sound, stack } from "walzerjs";

const build = "0-2.75";
const drop = "3-11";
const patio = (p) => p.bus(2).roomsize(1.4).roomlp(5000).roompredelay(0.012);
const hand = (p, k) => p.nudge(rand.seed(k).range(0, 0.005)).accent(rand.seed(k + 0.5).range(0.84, 1));

// Percussion: the scraper's long-short-short is the engine of the groove
// The recordings are very quiet and start 9 to 14 ms late; begin() trims that.
const guiro = hand(sound("[guiro:7@2 guiro:1 guiro:2]*4").begin("[.041@2 .0066 .0063]*4")
  .velocity("[1 .6 .55]*4").hpf(900).gain(20).pan(0.62), 1).during("0-2.75 3-11");
const congas = patio(hand(sound(`<[~ conga:2 ~ conga:2 ~ conga:2 conga:6 conga:7]
  [~ conga:2 ~ conga:2 ~ conga:2 [conga:6 conga:6] conga:7]>`), 2).hpf(110).gain(2.4).pan(0.38))
  .room(0.1).during("1-2.75 3-11");
const cowbell = sound("cb*4").velocity("1 .6 .85 .6").hpf(500).gain(0.4).pan(0.44).during(drop);
const kick = stack(
  sound("kick ~ kick [~ kick]").gain(0.44).shape(0.14).transient(0.15),
  sound("kick808 ~ kick808 [~ kick808]").lpf(95).gain(0.2),
).during(drop);
const snare = patio(stack(
  sound("~ sd:1 ~ sd:1").hpf(200).gain(0.42), sound("~ cp ~ cp").hpf(400).gain(0.45),
)).room(0.14).during(drop);
const hats = hand(sound("[hh:1 oh:2]*4").velocity("[.4 1]*4").cut(1).hpf(2600).gain(1.4), 3).during(drop);

// Bass: root, then third and fifth walking into the next bar
const bassline = note(`<[a1@2 c2 e2] [f1@2 a1 c2] [e1@2 g#1 b1]
  [a1@2 c2 e2] [g1@2 b1 d2] [f1@2 a1 c2] [e1@2 g#1 b1] [a1@2 c2 e2] [g1@2 b1 d2] [f1@2 a1 c2] [e1@2 g#1 b1] [a1@4]>`);
const bass = stack(
  bassline.sound("sine").adsr(0.004, 0.2, 0.8, 0.06).gate(0.8).gain(0.95),
  bassline.sound("sawtooth").ftype("ladder").drive(0.8).adsr(0.004, 0.16, 0.5, 0.05).gate(0.8)
    .hpf(60).lpf(380).lpenv(2).lpdecay(0.12).gain(1),
).duck(0.25, 0.1);

// Organ on the off-beats
const [am, g, f, e] = ["[a3,c4,e4]", "[g3,b3,d4]", "[a3,c4,f4]", "[g#3,b3,e4]"];
const chords = note(`<${[am, f, e, am, g, f, e, am, g, f, e, am].join(" ")}>`);
const organ = patio(chords.struct("[~ x]*4").sound("square").partials([1, 0.6, 0.35, 0.2])
  .adsr(0.004, 0.08, 0.5, 0.05).gate(0.6).hpf(260).chorus(0.3)
  .lpf(saw.slow(3).exp(500, 3400)).gain(0.5)).room(0.14);
const organBuild = organ.during(build);
const organDrop = organ.lpf(3200).during(drop);

// Tune: two detuned reeds, call and answer
const tune = note(`<~ ~ [~ ~ ~ [e5 ~]]
  [a5@3 g5 e5@2 c5 d5] [e5@3 d5 b4@2 ~ b4] [c5 [d5 c5] a4@2 c5@2 e5 f5] [e5@3 d5 b4@2 g#4@2]
  [a5@2 b5 c6 b5 a5 g5 e5] [g5@3 e5 d5@2 b4 d5] [c5 e5 a5@2 g5 f5 e5 c5] [e5 ~ e5 f5 e5 d5 b4 g#4] ~>`);
const reed = patio(stack(
  tune.sound("pulse").pw(0.3).pan(0.42),
  tune.add(0.09).sound("pulse").pw(0.22).pan(0.58),
  tune.add(-12).sound("sawtooth").pan(0.5).velocity(0.5),
).adsr(0.014, 0.1, 0.8, 0.07).gate(0.88).hpf(330).lpf(3600).vib(5.6, 0.12).gain(0.62)
  .delay(0.16).delaysync(3 / 16).delayfeedback(0.3)).room(0.18).during("2.75-11");
const wobble = note(`<~ ~ ~ ~ [~ ~ g3 [b3 d4]] ~ [~ ~ e3 [g#3 b3]] ~ [~ ~ g3 [b3 d4]] ~ [~ ~ e3 [g#3 b3]] ~>`).sound("sawtooth").ftype("ladder")
  .drive(1).lpf(700).lpenv(2).lpdecay(0.09).adsr(0.003, 0.12, 0.2, 0.08).gain(0.9).pan(0.6)
  .bus(2).room(0.15).during(drop);

// Lift and closing hit
const roll = sound("<~ [~ ~ ~ sd:1*4] [sd:1*4 sd:1*8]>").velocity(saw.range(0.45, 1)).hpf(300).gain(0.26)
  .during("1-2.75");
const riser = sound("white*16").gate(1.2).hpf(saw.slow(3).exp(500, 4500))
  .velocity(saw.slow(3).range(0, 1)).gain(0.32).during("1-2.75");
const fill = patio(sound("~ ~ ~ [cb cb]").hpf(500).gain(0.3)).room(0.2).during("2.75-3 6.75-7");
const crash = patio(sound("crash").hpf(700).gain(0.22)).room(0.16).during("3-4 7-8 11-12");
const last = patio(stack(
  sound("kick").gain(0.44), sound("guiro:7").begin(0.041).hpf(800).gain(14),
  note("[a3,c4,e4,a4]").sound("square").partials([1, 0.6, 0.35, 0.2]).adsr(0.004, 2.2, 0, 0.2).hpf(200).lpf(3000).gain(0.38),
)).room(0.3).during("11-12");

export default song({
  title: "Sketch: electronic cumbia", bpm: 100, bars: 12, seed: 31, loop: false, tail: 1.2,
  master: { gain: 1.2, ceiling: -1.4, compressor: { threshold: -12, ratio: 2.5, attack: 0.02, release: 0.13 } },
}, { guiro, congas, cowbell, kick, snare, hats, bass: bass.during("1-2.75 3-12"), organBuild, organDrop, reed, wobble,
  roll, riser, fill, crash, last });
