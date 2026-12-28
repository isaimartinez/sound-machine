// No Words, version 3. Someone hums close to you in a warm, dark room. 124 bpm, C minor, every note from one scale.
// The hum is the singer: always in front, long joined notes, low. A hand drum beats like a heart and stops only
// once. The owner approved close-hum-long.js; its tune and its parts are here, with another order of chords (the
// third one is G minor, so the bass climbs C, E flat, G, A flat) and a new second half.
// What the owner likes most is the return with the hum in pieces (bar 30 of that version, bar 34 here): it is
// hinted at in bar 22, it comes back at 34 closed as before, and the second half is built on it.
// 0-4: the heart, a piano and the room, closed. 4-10: the hum. 10-18: the kick and a bass note held for two bars; the
// wall of chords falls silent under each kick and swells back. 18-26: the hum answers itself. 26-34: only the heart,
// the hum and a chord that opens and closes. 33.5: all stops. 34-42: it returns closed, with the hum in pieces, and
// opens. 42-50: the pieces play their eight bars again, now also an octave above, with the hum whole and the bass
// that sings. 50-54: no bass and no hum. 54-62: the hum and the piano alone, and for four bars not even the heart.
// 62-70: closed again, the pieces lead and the hum comes back over them at 66. 70-78: a second hum joins it, with the
// pieces under both. 78-82: the end.
// @sections intro 0-10, drop 10-26, break 26-34, drop 34-54, break 54-62, drop 62-78, outro 78-82
// @changes 4, 9.75, 14, 18, 22, 33.5, 38, 42, 50, 58, 61.5, 66, 70
// @stems drums hit heart skin kick clap hats lift, bass sub warm, melody hum second mouth pieces shine under piano bed wave stabs
import { degree, rand, song, sound, stack } from "walzerjs";

const BARS = 82;
const at = (steps, octave) => degree(steps).scale(`C${octave}:minor`);
const line = (list) => `<${list.join(" ")}>`;
const all = (n, v) => Array(n).fill(v);
// One value per bar for each part of the song. A single value fills its part, and a part that is left out has `rest`
const PARTS = { open: 4, intro: 6, drop: 8, answer: 8, rest: 8, back: 8, peak: 8, drift: 4, bare: 8, both: 8, last: 8, end: 4 };
const per = (other, parts) => line(Object.entries(PARTS).flatMap(([name, bars]) => {
  const p = parts[name] ?? other;
  return Array.isArray(p) ? p : all(bars, p);
}));
// A filter that opens evenly to the ear
const opening = (from, to, bars) => Array.from({ length: bars }, (_, b) => Math.round(from * (to / from) ** (b / (bars - 1))));
const room = (p) => p.bus(2).roomsize(2).roomlp(4200).roompredelay(0.02);
const hall = (p) => p.bus(3).roomsize(4.5).roomlp(3200).roompredelay(0.05);
const drops = "10-26 34-54 62-78", lows = "10-26 34-50 62-78";
const alive = "0-33.5 34-61.5 62-82"; // everything stops for half a bar, twice

// Cm, Eb, Gm, Ab, two bars each; the G on top is almost always there
const Cm = "[0,2,4]", Eb = "[-1,2,4]", Gm = "[-1,1,4]", Bb = "[-1,1,3]", Ab = "[0,2,5]";
const turn = [Cm, Cm, Eb, Eb, Gm, Gm, Cm, Cm], away = [Ab, Ab, Cm, Cm, Bb, Bb, Eb, Eb];
const chords = at(per(Cm, { intro: [Cm, Cm, "[2,4,6]", "[2,4,6]", Ab, Ab], drop: turn, answer: turn, rest: away, back: turn, peak: turn, drift: [Ab, Ab, Gm, Gm], bare: away, both: turn, last: turn }), 4);
const roots = [0, 0, 2, 2, 4, 4, 5, 5];
const sings = ["[0@16]", "[0@10 1@2 2@4]", "[2@16]", "[2@8 3@4 4@4]", "[4@16]", "[4@10 5@2 4@4]", "[5@16]", "[5@8 4@4 2@4]"];

const first = ["[4@12 3@2 2@2]", "[4@16]", "[6@10 5@6]", "[4@16]", "[2@8 3@4 4@4]", "[5@11 ~@5]"];
const verse = ["[4@12 3@2 2@2]", "[4@12 ~@4]", "[6@12 5@2 4@2]", "[4@12 ~@4]", "[3@8 4@4 6@4]", "[8@12 ~@4]", "[7@8 6@4 5@4]", "[4@8 2@8]"];
const answer = ["[~@4 7@8 6@4]", "[4@12 ~@4]", "[~@4 6@6 7@6]", "[4@8 2@4 ~@4]", "[~@4 3@6 4@6]", "[6@12 ~@4]", "[5@8 4@4 2@4]", "[0@12 ~@4]"];
const alone = ["[~@4 7@12]", "[5@16]", "[4@12 3@2 2@2]", "[4@16]", "[3@8 4@4 6@4]", "[8@16]", "[7@6 6@10]", "[4@8 ~@8]"];
const last = ["[4@12 3@2 2@2]", "[4@12 ~@4]", "[6@12 5@2 4@2]", "[7@12 ~@4]", "[8@8 7@4 6@4]", "[4@12 ~@4]", "[7@8 6@4 5@4]", "[4@16]"];
const slowly = ["[4@16]", "[3@8 2@8]", "[0@16]", "[~@8 2@8]", "[3@16]", "[4@8 6@8]", "[4@16]", "[4@8 ~@8]"];
const sung = [...all(4, "~"), ...first, ...verse, ...answer, ...alone, ...all(4, "~"), "[3@8 4@4 6@4]", "[8@12 ~@4]", "[7@8 6@4 5@4]", "[4@16]", ...last, ...all(4, "~"), ...slowly, ...all(4, "~"), ...verse.slice(4), ...last,
  "[4@12 3@2 2@2]", "[4@16]", "[2@8 1@8]", "[0@16]"];
const tune = at(line(sung), 3);
// A machine that hums with closed lips: a plain wave through the shape of a mouth, with breath, always a little late
// to its note, as a person would be. It is a synthesizer, not a recorded or cloned voice
const slides = (p) => p.penv("[-1.5 -0.4 0.8]").pattack(0.11).pdecay(0.01).psustain(0).vib(5.1, 0.2);
const hum = hall(stack(
  slides(tune.sound("sawtooth").unison(3).detune(0.07).spread(0.25)).vowel(line(sung.map((_, b) => ["o", "u", "o", "a"][b % 4]))).gain(1),
  slides(tune.sound("triangle")).gain(0.55),
).adsr(0.09, 0.2, 0.95, 0.35).gate(1.05).hpf(130).lpf(per(4600, { intro: [2400, 2700, 3000, 3400, 3800, 4200], answer: 4800, rest: 4200, back: 3600, peak: 5400, bare: 3800, both: 5000, last: 5800, end: 3600 }))
  .gain(per(0.9, { intro: 0.7, rest: 0.78, back: 0.85, peak: 1.05, bare: 0.75, last: 1.05, end: 0.75 })).duck(0.6, 0.17).delay(0.22).delaysync(3 / 16).delayfeedback(0.4)).room(0.32).pan(0.48);
const mouth = hall(tune.sound("pink").adsr(0.12, 0.3, 0.6, 0.3).gate(1).bpf(1700).bpq(0.8).gain(0.8).duck(0.5, 0.15)).room(0.4).pan(0.5);
// What the machine leaves of the hum when it takes it: the first verse cut in pieces, always with the same cut
const cuts = verse.map((b) => b.replace(" ~@4]", " 4@4]"));
const short = "[x@3 x@3 x@4 x@3 x@3]";
const cutLine = at(per("~", { answer: [...all(4, "~"), ...answer.slice(4).map((b) => b.replace("[~@4", "[3@4").replace(" ~@4]", " 4@4]"))], back: cuts, peak: cuts, drift: ["[4@8 5@8]", "[7@8 5@8]", "[4@8 6@8]", "[8@8 4@8]"], both: cuts, last: cuts }), 3).struct(short);
const cutting = (p) => p.sound("sawtooth").unison(5).detune(0.12).spread(0.6).vowel("<o a>").adsr(0.006, 0.16, 0.35, 0.08).gate(0.75).vib(5.1, 0.2);
// It leads alone for four bars; when the hum comes back it stays, a little lower, until the end of the drop
const pieces = hall(cutting(cutLine)
  .hpf(180).lpf(per(800, { answer: 1400, back: opening(600, 4200, 8), peak: opening(4600, 7500, 8), drift: opening(4200, 1200, 4), both: opening(700, 4400, 8), last: opening(4800, 8000, 8) }))
  .gain(per(0, { answer: [0, 0, 0, 0, 0.4, 0.45, 0.5, 0.55], back: [1.7, 1.7, 1.8, 1.8, 2.1, 2.1, 2, 2], peak: 2, drift: [1.2, 1.2, 1.2, 1.1], both: [1.8, 1.8, 1.8, 1.8, 2.1, 2.1, 2, 2], last: 1.9 }))
  .duck(0.6, 0.17).delay(0.35).delaysync(3 / 16).delayfeedback(0.5)).room(0.3).pan(per(0.55, { answer: 0.72 })).during("22-26 34-54 62-78");
// Its double, an octave above and to the sides, only the second time that the phrase plays
const shine = hall(cutting(cutLine.transpose(12)).spread(1).hpf(500).lpf(8000).gain(0.95).duck(0.7, 0.2).delay(0.35).delaysync(3 / 16).delayfeedback(0.5)).room(0.45).during("42-50 70-78");
// The second hum, a third above, only at the end
const second = hall(slides(at(line(sung), 3).add(2).sound("sawtooth").unison(3).detune(0.09).spread(0.4)).vowel("u").adsr(0.14, 0.2, 0.9, 0.4).gate(1.04).hpf(200).lpf(4200).gain(0.42).duck(0.65, 0.2)).room(0.45).pan(0.7).during("70-78");
// The same tune an octave above, far behind, on both sides
const under = hall(slides(tune.transpose(12).sound("sawtooth").unison(5).detune(0.16).spread(1)).vowel("u").adsr(0.3, 0.2, 0.9, 0.6).gate(1.05).hpf(400).lpf(4500).gain(per(0.34, { intro: [0, 0, 0.16, 0.18, 0.22, 0.25], rest: [0.1, 0.12, 0.15, 0.18, 0.2, 0.22, 0.24, 0.24], back: 0.3, peak: 0.5, bare: [0, 0, 0, 0, 0.1, 0.13, 0.16, 0.2], both: 0.4, last: 0.55, end: 0.2 })).duck(0.75, 0.24)).room(0.7);
// One low piano note under each chord, left to ring: the only instrument in the room that is real
const steps = ["[0,4]", "[~@10 7@3 6@3]", "[-5,2]", "[~@10 6@3 8@3]", "[-3,1]", "[~@10 8@3 6@3]", "[-2,5]", "[~@10 7@3 4@3]"];
const others = ["[-2,5]", "[~@10 7@3 4@3]", "[0,4]", "[~@10 7@3 6@3]", "[-1,3]", "[~@10 8@3 6@3]", "[-5,2]", "~"];
const piano = hall(at(per("~", { open: ["[0,4]", "[~@10 7@3 6@3]", "[-2,5]", "[~@10 7@3 4@3]"], intro: ["[0,4]", "[~@10 7@3 6@3]", "[-5,2]", "[~@10 7@3 8@3]", "[-2,5]", "[~@10 7@3 4@3]"],
  drop: steps, answer: steps, rest: others, back: steps, peak: steps, drift: ["[-2,5]", "~", "[-3,1]", "~"], bare: others, both: steps, last: steps, end: ["[0,4]", "[~@10 7@3 6@3]", "[-2,5]", "[-7,0]"] }), 3).sound("piano").gate(2).release(0.6)
  .lpf(per(3400, { open: [900, 1200, 1600, 2100], intro: 2600, rest: 2800, back: 2200, peak: 4000, bare: 4200, last: 4000, end: 2600 }))
  .gain(per(0.9, { rest: 1, back: 0.6, both: 0.6, drift: 0.7, bare: 1.15, end: 1 })).duck(0.5, 0.18).delay(0.2).delaysync(3 / 16).delayfeedback(0.45)).room(0.35).pan(0.36);

const bed = hall(stack(
  chords.struct("x").transpose(-12).sound("supersaw").unison(7).detune(0.18).spread(0.6),
  chords.struct("x").sound("supersaw").unison(5).detune(0.2).spread(0.8).velocity(0.6),
).adsr(0.2, 0.3, 1, 0.4).gate(1.01).hpf(130).lpf(per(400, { open: [240, 270, 300, 340], intro: [380, 460, 560, 700, 900, 1300], drop: [1300, 1400, 1500, 1650, 1850, 2050, 2300, 2600], answer: [1700, 1800, 1900, 2000, 2200, 2400, 2600, 2800],
    rest: opening(420, 1300, 8), back: opening(420, 2400, 8), peak: opening(2400, 3400, 8), drift: opening(2600, 700, 4), bare: opening(260, 1100, 8), both: opening(420, 2800, 8), last: opening(2800, 4000, 8), end: [1200, 800, 500, 350] }))
  .gain(per(0.42, { open: [0.13, 0.13, 0.13, 0.13], intro: [0.13, 0.14, 0.15, 0.17, 0.19, 0.22], rest: [0.16, 0.16, 0.17, 0.18, 0.19, 0.2, 0.22, 0.24], peak: 0.46, bare: [0.07, 0.07, 0.08, 0.09, 0.12, 0.15, 0.18, 0.22], last: 0.48, end: 0.15 })).duck(0.9, 0.34)).room(0.15).during(alive);
const wave = hall(chords.struct("x").sound("sawtooth").unison(5).detune(0.15).spread(0.9).adsr(0.05, 0.2, 1, 0.3).gate(1.01).hpf(220)
  .lpf(line(Array.from({ length: BARS }, (_, b) => b % 2 ? "[1500 1100 800 600 480 400 360 340]" : "[360 560 900 1500 2400 3000 2600 2000]")))
  .gain(per(0.2, { open: 0.14, rest: 0.36, back: [0.1, 0.12, 0.14, 0.16, 0.2, 0.2, 0.22, 0.24], both: [0.1, 0.12, 0.14, 0.16, 0.2, 0.2, 0.22, 0.24], peak: 0.24, drift: 0.34, bare: [0, 0, 0, 0, 0.12, 0.16, 0.2, 0.26], last: 0.26, end: 0.16 })).duck(0.88, 0.3)).room(0.3).during("0-4 6-33.5 34-61.5 62-82");
// Short notes that move inside the wall; the same bar every time
const stabs = hall(chords.struct("[~ ~ x ~ ~ x ~ ~ ~ ~ x ~ ~ x ~ x]").sound("sawtooth").unison(3).detune(0.1).spread(0.5).adsr(0.003, 0.11, 0.1, 0.08).gate(0.8).hpf(250)
  .lpf(per(800, { drop: [1100, 1200, 1300, 1500, 1800, 2100, 2500, 3000], answer: [1800, 1900, 2000, 2200, 2400, 2600, 2800, 3000], back: opening(500, 2800, 8), peak: opening(2800, 4000, 8), drift: opening(3600, 1500, 4), both: opening(500, 3400, 8), last: opening(3400, 4600, 8) })).gain(0.4).duck(0.5, 0.15).delay(0.25).delaysync(3 / 16).delayfeedback(0.4)).room(0.25).during(drops);

const beat = "[x@6 x@4 x@6]", force = "[1 .65 .85]";
const heart = room(stack(
  at("0", 2).struct(beat).velocity(force).sound("sine").penv(10).pattack(0.001).pdecay(0.05).psustain(0).adsr(0.002, 0.24, 0, 0.1).gate(1).gain(1.5),
  sound("framedrum:5").struct(beat).velocity(force).lpf(2400).gain(1.6),
).gain(per(0.9, { open: 1.05, intro: 1.1, rest: 1.15, drift: 1.1, bare: 1.15, end: 1.1 }))).room(0.22).during("0-33.5 34-54 58-61.5 62-82");
// The answer to the heart: a bongo held with the hand, dry. In version 1 it was an open frame drum, which rang like metal
const skin = room(sound("[~@3 bongo:22@5 ~@5 bongo:22@3]").velocity("[.7 1]").hpf(160).lpf(5000).gain(2.1).pan(0.64)).room(0.3).during("2-33.5 34-54 58-61.5 62-81");
// The blow after each silence: a big hand drum, very low, and a breath of air
const hit = hall(stack(sound("framedrum:7").note("c1").lpf(420).gain(2.6), sound("pink").adsr(0.002, 0.5, 0, 0.3).gate(0.5).hpf(120).lpf(2200).gain(1.2))).room(0.5).during("34-35 62-63");
const kick = stack(sound("kick*4").gain(per(0.46, { back: 0.53, peak: 0.55, both: 0.53, last: 0.55 })).shape(0.3).transient(0.25), sound("bd:6*4").lpf(110).gain(per(0.2, { back: 0.24, peak: 0.25, both: 0.24, last: 0.25 }))).lpf(per(12000, { back: [500, 700, 1000, 1500, 2400, 4000, 7000, 12000], both: [500, 700, 1000, 1500, 4000, 7000, 12000, 12000] })).during(drops);
const clap = room(stack(sound("~ cp ~ cp").hpf(350).lpf(5000).gain(0.4), sound("~ sd:4 ~ sd:4").hpf(180).lpf(4500).gain(0.3))).room(0.3).during("14-26 38-54 66-78");
const hats = room(sound("[~ ~ oh:2 ~]*4").cut(1).hpf(3200).lpf(per(9000, { back: opening(3400, 9000, 8), both: opening(3400, 9000, 8) })).gain(per(0, { drop: [0.4, 0.45, 0.5, 0.55, 0.7, 0.75, 0.8, 0.85], answer: 0.8, back: 0.75, peak: 0.95, drift: 0.8, both: 0.85, last: 1 })).pan(0.56)).room(0.15).during(drops);
const lift = sound("pink*16").gate(1.2).hpf(per(400, { intro: [400, 400, 400, 400, 500, 1200], back: [400, 400, 400, 400, 400, 500, 700, 1200], bare: [400, 400, 400, 400, 400, 400, 600, 1200] })).lpf(7000).velocity(per(0, { intro: [0, 0, 0, 0, 0.12, "[.25 .4 .55 0]"], back: [0, 0, 0, 0, 0, 0.1, 0.2, "[.3 .4 .55 0]"], bare: [0, 0, 0, 0, 0, 0.08, 0.18, "[.3 .5 0 0]"] })).gain(0.6).during("8-10 39-42 59-62");

const low = at(per("~", { drop: roots, answer: roots, back: roots, peak: sings, both: sings, last: sings }), 1);
const sub = low.sound("sine").shape(0.3).adsr(0.012, 0.1, 1, 0.06).gate(1.01).gain(per(0.75, { back: 0.84, peak: 0.86, both: 0.84, last: 0.86 })).duck(0.8, 0.18).during(lows);
const warm = low.transpose(12).sound("sawtooth").unison(3).detune(0.09).spread(0.25).ftype("ladder").drive(1.7).adsr(0.02, 0.1, 1, 0.08).gate(1.01).hpf(80)
  .lpf(per(300, { drop: [420, 440, 470, 500, 560, 620, 700, 800], answer: [600, 620, 650, 680, 720, 760, 800, 850], back: opening(220, 800, 8), peak: opening(800, 1200, 8), both: opening(220, 1000, 8), last: opening(1000, 1400, 8) })).gain(per(0.8, { back: 0.98, peak: 1, both: 0.98, last: 1 })).duck(0.85, 0.22).during(lows);

export default song({
  title: "No Words", bpm: 124, bars: BARS, seed: 301, loop: false, tail: 2.4,
  master: { gain: 1.08, ceiling: -2.8, compressor: { threshold: -14, ratio: 2.5, attack: 0.02, release: 0.14 } },
}, { hit, heart, skin, kick, clap, hats, lift, sub, warm, hum, second, mouth, pieces, shine, under, piano, bed, wave, stabs });
