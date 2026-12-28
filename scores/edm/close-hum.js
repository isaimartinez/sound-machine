// Someone hums close to you in a warm, dark room. 124 bpm, C minor, every note from one scale.
// The hum is the singer: always in front, long joined notes, low. A hand drum beats like a
// heart from the first bar to the last. Bars 0-6: hum, piano, heart and a chord that opens. 6-14: the kick and a bass
// note held for two bars; the whole wall of chords falls silent under each kick and swells back.
// @sections intro 0-6, drop 6-14
// @changes 2, 5.75, 10
// @stems drums heart skin kick clap hats lift, bass sub warm, melody hum mouth under piano bed wave stabs
import { degree, rand, song, sound, stack } from "walzerjs";

const BARS = 14;
const at = (steps, octave) => degree(steps).scale(`C${octave}:minor`);
const line = (list) => `<${list.join(" ")}>`;
const per = (intro, drop) => line([...intro, ...drop]);
const all = (n, v) => Array(n).fill(v);
const room = (p) => p.bus(2).roomsize(2).roomlp(4200).roompredelay(0.02);
const hall = (p) => p.bus(3).roomsize(4.5).roomlp(3200).roompredelay(0.05);

// Cm, Eb, Bb, Ab, two bars each; the G on top is almost always there
const chords = at(per(["[0,2,4]", "[0,2,4]", "[2,4,6]", "[2,4,6]", "[0,2,5]", "[0,2,5]"], ["[0,2,4]", "[0,2,4]", "[-1,2,4]", "[-1,2,4]", "[-1,1,3]", "[-1,1,3]", "[0,2,4]", "[0,2,4]"]), 4);
const roots = [0, 0, 2, 2, -1, -1, -2, -2];

const sung = ["[4@12 3@2 2@2]", "[4@16]", "[6@10 5@6]", "[4@16]", "[2@8 3@4 4@4]", "[5@11 ~@5]",
  "[4@12 3@2 2@2]", "[4@12 ~@4]", "[6@12 5@2 4@2]", "[4@12 ~@4]", "[3@8 4@4 6@4]", "[8@12 ~@4]", "[7@8 6@4 5@4]", "[4@8 2@8]"];
const tune = at(line(sung), 3);
// A machine that hums with closed lips: a plain wave through the shape of a mouth, with breath, always a little late
// to its note, as a person would be. It is a synthesizer, not a recorded or cloned voice
const slides = (p) => p.penv("[-1.5 -0.4 0.8]").pattack(0.11).pdecay(0.01).psustain(0).vib(5.1, 0.2);
const hum = hall(stack(
  slides(tune.sound("sawtooth").unison(3).detune(0.07).spread(0.25)).vowel(line(sung.map((_, b) => ["o", "u", "o", "a"][b % 4]))).gain(1),
  slides(tune.sound("triangle")).gain(0.55),
).adsr(0.09, 0.2, 0.95, 0.35).gate(1.05).hpf(130).lpf(per([2400, 2700, 3000, 3400, 3800, 4200], all(8, 4600)))
  .gain(per(all(6, 0.7), all(8, 0.9))).duck(0.6, 0.17).delay(0.22).delaysync(3 / 16).delayfeedback(0.4)).room(0.32).pan(0.48);
const mouth = hall(tune.sound("pink").adsr(0.12, 0.3, 0.6, 0.3).gate(1).bpf(1700).bpq(0.8).gain(0.8).duck(0.5, 0.15)).room(0.4).pan(0.5);
// The same tune an octave above, far behind, on both sides
const under = hall(slides(tune.transpose(12).sound("sawtooth").unison(5).detune(0.16).spread(1)).vowel("u").adsr(0.3, 0.2, 0.9, 0.6).gate(1.05).hpf(400).lpf(4500).gain(per([0, 0, 0.16, 0.18, 0.22, 0.25], all(8, 0.34))).duck(0.75, 0.24)).room(0.7);
// One low piano note under each chord, left to ring: the only instrument in the room that is real
const piano = hall(at(line(["[0,4]", "[~@10 7@3 6@3]", "[-5,2]", "[~@10 7@3 8@3]", "[-2,5]", "[~@10 7@3 4@3]", "[0,4]", "[~@10 7@3 6@3]", "[-5,2]", "[~@10 6@3 8@3]", "[-1,3]", "[~@10 8@3 6@3]", "[-2,5]", "[~@10 7@3 4@3]"]), 3).sound("piano").gate(2).release(0.6).lpf(per(all(6, 2600), all(8, 3400)))
  .gain(per(all(6, 0.9), all(8, 0.9))).duck(0.5, 0.18).delay(0.2).delaysync(3 / 16).delayfeedback(0.45)).room(0.35).pan(0.36);

const bed = hall(stack(
  chords.struct("x").transpose(-12).sound("supersaw").unison(7).detune(0.18).spread(0.6),
  chords.struct("x").sound("supersaw").unison(5).detune(0.2).spread(0.8).velocity(0.6),
).adsr(0.2, 0.3, 1, 0.4).gate(1.01).hpf(130).lpf(per([380, 460, 560, 700, 900, 1300], [1300, 1400, 1500, 1650, 1850, 2050, 2300, 2600]))
  .gain(per([0.13, 0.14, 0.15, 0.17, 0.19, 0.22], all(8, 0.42))).duck(0.9, 0.34)).room(0.15);
const wave = hall(chords.struct("x").sound("sawtooth").unison(5).detune(0.15).spread(0.9).adsr(0.05, 0.2, 1, 0.3).gate(1.01).hpf(220)
  .lpf(line(Array.from({ length: BARS }, (_, b) => b % 2 ? "[1500 1100 800 600 480 400 360 340]" : "[360 560 900 1500 2400 3000 2600 2000]")))
  .gain(per(all(6, 0.2), all(8, 0.2))).duck(0.88, 0.3)).room(0.3).during("2-14");
// Short notes that move inside the wall; the same bar every time
const stabs = hall(chords.struct("[~ ~ x ~ ~ x ~ ~ ~ ~ x ~ ~ x ~ x]").sound("sawtooth").unison(3).detune(0.1).spread(0.5).adsr(0.003, 0.11, 0.1, 0.08).gate(0.8).hpf(250)
  .lpf(per(all(6, 800), [1100, 1200, 1300, 1500, 1800, 2100, 2500, 3000])).gain(0.4).duck(0.5, 0.15).delay(0.25).delaysync(3 / 16).delayfeedback(0.4)).room(0.25).during("6-14");

const beat = "[x@6 x@4 x@6]", force = "[1 .65 .85]";
const heart = room(stack(
  at("0", 2).struct(beat).velocity(force).sound("sine").penv(10).pattack(0.001).pdecay(0.05).psustain(0).adsr(0.002, 0.24, 0, 0.1).gate(1).gain(1.5),
  sound("framedrum:5").struct(beat).velocity(force).lpf(2400).gain(1.6),
).gain(per(all(6, 1.1), all(8, 0.9)))).room(0.22);
const skin = room(sound("[~@3 framedrum:17@5 ~@5 framedrum:17@3]").velocity("[.7 1]").hpf(300).lpf(8000).gain(4).pan(0.64)).room(0.3);
const kick = stack(sound("kick*4").gain(0.46).shape(0.3).transient(0.25), sound("bd:6*4").lpf(110).gain(0.2)).during("6-14");
const clap = room(stack(sound("~ cp ~ cp").hpf(350).lpf(5000).gain(0.4), sound("~ sd:4 ~ sd:4").hpf(180).lpf(4500).gain(0.3))).room(0.3).during("10-14");
const hats = room(sound("[~ ~ oh:2 ~]*4").cut(1).hpf(3200).lpf(9000).gain(per(all(6, 0), [0.4, 0.45, 0.5, 0.55, 0.7, 0.75, 0.8, 0.85])).pan(0.56)).room(0.15).during("6-14");
const lift = sound("pink*16").gate(1.2).hpf(per([400, 400, 400, 400, 500, 1200], all(8, 400))).lpf(7000).velocity(per([0, 0, 0, 0, 0.12, "[.25 .4 .55 0]"], all(8, 0))).gain(0.6).during("4-6");

const low = at(per(all(6, "~"), roots), 1);
const sub = low.sound("sine").shape(0.3).adsr(0.012, 0.1, 1, 0.06).gate(1.01).gain(0.75).duck(0.8, 0.18).during("6-14");
const warm = low.transpose(12).sound("sawtooth").unison(3).detune(0.09).spread(0.25).ftype("ladder").drive(1.7).adsr(0.02, 0.1, 1, 0.08).gate(1.01).hpf(80)
  .lpf(per(all(6, 300), [420, 440, 470, 500, 560, 620, 700, 800])).gain(0.8).duck(0.85, 0.22).during("6-14");

export default song({
  title: "Close hum", bpm: 124, bars: BARS, seed: 301, loop: false, tail: 2.4,
  master: { gain: 1.2, ceiling: -2.8, compressor: { threshold: -14, ratio: 2.5, attack: 0.02, release: 0.14 } },
}, { heart, skin, kick, clap, hats, lift, sub, warm, hum, mouth, under, piano, bed, wave, stabs });
