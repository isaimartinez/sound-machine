// Someone hums close to you in a warm, dark room: the long version. 124 bpm, C minor, every note from one scale.
// The hum is the singer: always in front, long joined notes, low. A hand drum beats like a heart from the first
// bar to the last. Bars 0-14 are those of close-hum.js, which the owner chose out of five sketches.
// 0-6: hum, piano, heart and a chord that opens. 6-14: the kick and a bass note held for two bars; the wall of
// chords falls silent under each kick and swells back. 14-22: the hum answers itself, with more space.
// 22-30: no kick and no bass; the heart stays, the hum is close and the chord opens and closes like a wave.
// 29.5: all stops. 30-38: the kick returns with everything closed, the machine has the hum in pieces, and it opens
// for eight bars. 38-46: the hum is whole again and the bass sings under it. 46-48: hum, piano and heart.
// @sections intro 0-6, drop 6-22, break 22-30, drop 30-46, outro 46-48
// @changes 2, 5.75, 10, 14, 29.5, 34, 38
// @stems drums heart skin kick clap hats lift, bass sub warm, melody hum mouth pieces under piano bed wave stabs
import { degree, rand, song, sound, stack } from "walzerjs";

const BARS = 48;
const at = (steps, octave) => degree(steps).scale(`C${octave}:minor`);
const line = (list) => `<${list.join(" ")}>`;
const all = (n, v) => Array(n).fill(v);
// One value per bar for each part of the song: intro 6, drop 8, answer 8, break 8, return 8, peak 8, outro 2.
// A single value fills its part
const SIZES = [6, 8, 8, 8, 8, 8, 2];
const per = (...parts) => line(parts.flatMap((p, i) => Array.isArray(p) ? p : all(SIZES[i], p)));
// A filter that opens evenly to the ear
const opening = (from, to, bars) => Array.from({ length: bars }, (_, b) => Math.round(from * (to / from) ** (b / (bars - 1))));
const room = (p) => p.bus(2).roomsize(2).roomlp(4200).roompredelay(0.02);
const hall = (p) => p.bus(3).roomsize(4.5).roomlp(3200).roompredelay(0.05);
const drops = "6-22 30-46";

// Cm, Eb, Bb, Ab, two bars each, and Ab, Cm, Bb, Eb in the break; the G on top is almost always there
const Cm = "[0,2,4]", Eb = "[-1,2,4]", Bb = "[-1,1,3]", Ab = "[0,2,5]", turn = [Cm, Cm, Eb, Eb, Bb, Bb, Cm, Cm];
const chords = at(per([Cm, Cm, "[2,4,6]", "[2,4,6]", Ab, Ab], turn, turn, [Ab, Ab, Cm, Cm, Bb, Bb, Eb, Eb], turn, turn, [Cm, Cm]), 4);
const roots = [0, 0, 2, 2, -1, -1, -2, -2];
const sings = ["[0@16]", "[0@10 1@2 2@4]", "[2@16]", "[2@8 1@4 0@4]", "[-1@16]", "[-1@10 0@2 -1@4]", "[-2@16]", "[-2@8 -1@8]"];

const first = ["[4@12 3@2 2@2]", "[4@16]", "[6@10 5@6]", "[4@16]", "[2@8 3@4 4@4]", "[5@11 ~@5]"];
const verse = ["[4@12 3@2 2@2]", "[4@12 ~@4]", "[6@12 5@2 4@2]", "[4@12 ~@4]", "[3@8 4@4 6@4]", "[8@12 ~@4]", "[7@8 6@4 5@4]", "[4@8 2@8]"];
const answer = ["[~@4 7@8 6@4]", "[4@12 ~@4]", "[~@4 6@6 7@6]", "[4@8 2@4 ~@4]", "[~@4 3@6 4@6]", "[6@12 ~@4]", "[5@8 4@4 2@4]", "[0@12 ~@4]"];
const alone = ["[~@4 7@12]", "[5@16]", "[4@12 3@2 2@2]", "[4@16]", "[3@8 4@4 6@4]", "[8@16]", "[7@6 6@10]", "[4@8 ~@8]"];
const last = ["[4@12 3@2 2@2]", "[4@12 ~@4]", "[6@12 5@2 4@2]", "[7@12 ~@4]", "[8@8 7@4 6@4]", "[4@12 ~@4]", "[7@8 6@4 5@4]", "[4@16]"];
const sung = [...first, ...verse, ...answer, ...alone, ...all(4, "~"), "[3@8 4@4 6@4]", "[8@12 ~@4]", "[7@8 6@4 5@4]", "[4@16]", ...last, "[4@12 3@2 2@2]", "[0@16]"];
const tune = at(line(sung), 3);
// A machine that hums with closed lips: a plain wave through the shape of a mouth, with breath, always a little late
// to its note, as a person would be. It is a synthesizer, not a recorded or cloned voice
const slides = (p) => p.penv("[-1.5 -0.4 0.8]").pattack(0.11).pdecay(0.01).psustain(0).vib(5.1, 0.2);
const hum = hall(stack(
  slides(tune.sound("sawtooth").unison(3).detune(0.07).spread(0.25)).vowel(line(sung.map((_, b) => ["o", "u", "o", "a"][b % 4]))).gain(1),
  slides(tune.sound("triangle")).gain(0.55),
).adsr(0.09, 0.2, 0.95, 0.35).gate(1.05).hpf(130).lpf(per([2400, 2700, 3000, 3400, 3800, 4200], 4600, 4800, 4200, 3600, 5400, 3600))
  .gain(per(0.7, 0.9, 0.9, 0.78, 0.85, 0.95, 0.75)).duck(0.6, 0.17).delay(0.22).delaysync(3 / 16).delayfeedback(0.4)).room(0.32).pan(0.48);
const mouth = hall(tune.sound("pink").adsr(0.12, 0.3, 0.6, 0.3).gate(1).bpf(1700).bpq(0.8).gain(0.8).duck(0.5, 0.15)).room(0.4).pan(0.5);
// What the machine leaves of the hum when it takes it: the first verse cut in pieces, always with the same cut
const pieces = hall(at(per("~", "~", "~", "~", verse.map((b) => b.replace(" ~@4]", " 4@4]")), "~", "~"), 3).struct("[x@3 x@3 x@4 x@3 x@3]").sound("sawtooth").unison(5).detune(0.12).spread(0.6).vowel("<o a>").adsr(0.006, 0.16, 0.35, 0.08).gate(0.75).vib(5.1, 0.2)
  .hpf(180).lpf(per(800, 800, 800, 800, opening(600, 4200, 8), 800, 800)).gain(per(0, 0, 0, 0, [1.5, 1.5, 1.6, 1.6, 0.8, 0.8, 0.7, 0.6], 0, 0)).duck(0.6, 0.17).delay(0.35).delaysync(3 / 16).delayfeedback(0.5)).room(0.3).pan(0.55).during("30-38");
// The same tune an octave above, far behind, on both sides
const under = hall(slides(tune.transpose(12).sound("sawtooth").unison(5).detune(0.16).spread(1)).vowel("u").adsr(0.3, 0.2, 0.9, 0.6).gate(1.05).hpf(400).lpf(4500).gain(per([0, 0, 0.16, 0.18, 0.22, 0.25], 0.34, 0.34, [0.1, 0.12, 0.15, 0.18, 0.2, 0.22, 0.24, 0.24], 0.3, 0.5, 0.2)).duck(0.75, 0.24)).room(0.7);
// One low piano note under each chord, left to ring: the only instrument in the room that is real
const steps = ["[0,4]", "[~@10 7@3 6@3]", "[-5,2]", "[~@10 6@3 8@3]", "[-1,3]", "[~@10 8@3 6@3]", "[-2,5]", "[~@10 7@3 4@3]"];
const piano = hall(at(per(["[0,4]", "[~@10 7@3 6@3]", "[-5,2]", "[~@10 7@3 8@3]", "[-2,5]", "[~@10 7@3 4@3]"], ["[0,4]", "[~@10 7@3 6@3]", ...steps.slice(2)], steps,
  ["[-2,5]", "[~@10 7@3 4@3]", "[0,4]", "[~@10 7@3 6@3]", "[-1,3]", "[~@10 8@3 6@3]", "[-5,2]", "~"], steps, steps, ["[0,4]", "[-7,0]"]), 3).sound("piano").gate(2).release(0.6).lpf(per(2600, 3400, 3400, 2800, 2200, 4000, 2600))
  .gain(per(0.9, 0.9, 0.9, 1, 0.6, 0.9, 1)).duck(0.5, 0.18).delay(0.2).delaysync(3 / 16).delayfeedback(0.45)).room(0.35).pan(0.36);

const bed = hall(stack(
  chords.struct("x").transpose(-12).sound("supersaw").unison(7).detune(0.18).spread(0.6),
  chords.struct("x").sound("supersaw").unison(5).detune(0.2).spread(0.8).velocity(0.6),
).adsr(0.2, 0.3, 1, 0.4).gate(1.01).hpf(130).lpf(per([380, 460, 560, 700, 900, 1300], [1300, 1400, 1500, 1650, 1850, 2050, 2300, 2600], [1700, 1800, 1900, 2000, 2200, 2400, 2600, 2800], opening(420, 1300, 8), opening(420, 2400, 8), opening(2400, 3400, 8), [900, 500]))
  .gain(per([0.13, 0.14, 0.15, 0.17, 0.19, 0.22], 0.42, 0.42, [0.16, 0.16, 0.17, 0.18, 0.19, 0.2, 0.22, 0.24], 0.42, 0.46, 0.15)).duck(0.9, 0.34)).room(0.15).during("0-29.5 30-48");
const wave = hall(chords.struct("x").sound("sawtooth").unison(5).detune(0.15).spread(0.9).adsr(0.05, 0.2, 1, 0.3).gate(1.01).hpf(220)
  .lpf(line(Array.from({ length: BARS }, (_, b) => b % 2 ? "[1500 1100 800 600 480 400 360 340]" : "[360 560 900 1500 2400 3000 2600 2000]")))
  .gain(per(0.2, 0.2, 0.2, 0.36, [0.1, 0.12, 0.14, 0.16, 0.2, 0.2, 0.22, 0.24], 0.24, 0.16)).duck(0.88, 0.3)).room(0.3).during("2-29.5 30-48");
// Short notes that move inside the wall; the same bar every time
const stabs = hall(chords.struct("[~ ~ x ~ ~ x ~ ~ ~ ~ x ~ ~ x ~ x]").sound("sawtooth").unison(3).detune(0.1).spread(0.5).adsr(0.003, 0.11, 0.1, 0.08).gate(0.8).hpf(250)
  .lpf(per(800, [1100, 1200, 1300, 1500, 1800, 2100, 2500, 3000], [1800, 1900, 2000, 2200, 2400, 2600, 2800, 3000], 800, opening(500, 2800, 8), opening(2800, 4000, 8), 800)).gain(0.4).duck(0.5, 0.15).delay(0.25).delaysync(3 / 16).delayfeedback(0.4)).room(0.25).during(drops);

const beat = "[x@6 x@4 x@6]", force = "[1 .65 .85]";
const heart = room(stack(
  at("0", 2).struct(beat).velocity(force).sound("sine").penv(10).pattack(0.001).pdecay(0.05).psustain(0).adsr(0.002, 0.24, 0, 0.1).gate(1).gain(1.5),
  sound("framedrum:5").struct(beat).velocity(force).lpf(2400).gain(1.6),
).gain(per(1.1, 0.9, 0.9, 1.15, 0.9, 0.9, 1.1))).room(0.22).during("0-29.5 30-48");
const skin = room(sound("[~@3 framedrum:17@5 ~@5 framedrum:17@3]").velocity("[.7 1]").hpf(300).lpf(8000).gain(4).pan(0.64)).room(0.3).during("0-29.5 30-48");
const kick = stack(sound("kick*4").gain(0.46).shape(0.3).transient(0.25), sound("bd:6*4").lpf(110).gain(0.2)).lpf(per(12000, 12000, 12000, 12000, [500, 700, 1000, 1500, 2400, 4000, 7000, 12000], 12000, 12000)).during(drops);
const clap = room(stack(sound("~ cp ~ cp").hpf(350).lpf(5000).gain(0.4), sound("~ sd:4 ~ sd:4").hpf(180).lpf(4500).gain(0.3))).room(0.3).during("10-22 34-46");
const hats = room(sound("[~ ~ oh:2 ~]*4").cut(1).hpf(3200).lpf(per(9000, 9000, 9000, 9000, opening(3400, 9000, 8), 9000, 9000)).gain(per(0, [0.4, 0.45, 0.5, 0.55, 0.7, 0.75, 0.8, 0.85], 0.8, 0, 0.75, 0.95, 0)).pan(0.56)).room(0.15).during(drops);
const lift = sound("pink*16").gate(1.2).hpf(per([400, 400, 400, 400, 500, 1200], 400, 400, 400, [400, 400, 400, 400, 400, 500, 700, 1200], 400, 400)).lpf(7000).velocity(per([0, 0, 0, 0, 0.12, "[.25 .4 .55 0]"], 0, 0, 0, [0, 0, 0, 0, 0, 0.1, 0.2, "[.3 .4 .55 0]"], 0, 0)).gain(0.6).during("4-6 35-38");

const low = at(per("~", roots, roots, "~", roots, sings, "~"), 1);
const sub = low.sound("sine").shape(0.3).adsr(0.012, 0.1, 1, 0.06).gate(1.01).gain(0.75).duck(0.8, 0.18).during(drops);
const warm = low.transpose(12).sound("sawtooth").unison(3).detune(0.09).spread(0.25).ftype("ladder").drive(1.7).adsr(0.02, 0.1, 1, 0.08).gate(1.01).hpf(80)
  .lpf(per(300, [420, 440, 470, 500, 560, 620, 700, 800], [600, 620, 650, 680, 720, 760, 800, 850], 300, opening(220, 800, 8), opening(800, 1200, 8), 300)).gain(0.8).duck(0.85, 0.22).during(drops);

export default song({
  title: "Close hum, long", bpm: 124, bars: BARS, seed: 301, loop: false, tail: 2.4,
  master: { gain: 1.2, ceiling: -2.8, compressor: { threshold: -14, ratio: 2.5, attack: 0.02, release: 0.14 } },
}, { heart, skin, kick, clap, hats, lift, sub, warm, hum, mouth, pieces, under, piano, bed, wave, stabs });
