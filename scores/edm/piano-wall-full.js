// Dark and slow to open: the full song. 118 bpm, E minor, every note from one scale.
// The idea: a piano heard through a wall. It rings and never dries up; the wall opens a little with every
// bar, and when the piano is heard whole, a bass that sings long notes arrives and swallows it.
// Bars 0-44 are those of piano-wall-2.js, which the owner approved; the rest is new.
// 0-8: piano and chords behind the wall. 8-16: the bass comes from far away and the filter opens. 16-32: drop;
// from 24 the kick rests for four bars and a machine answers with sliding notes. 32-36: no low end. 36-44: the
// bass breaks its long notes into 3-3-2. 44-48: kick and piano, no bass; at 48 it comes back.
// 52-64: the piano in the same room as you, on the same chords in another order; then the wall closes and opens
// again. 64-80: last drop; the bass climbs from 68, and from 76 the machine has a longer tune. 80-82: piano alone.
// @sections intro 0-8, build 8-16, drop 16-32, break 32-36, drop 36-52, break 52-56, build 56-64, drop 64-80, outro 80-82
// @changes 15.75, 24, 28, 35.75, 40, 44, 48, 63.75, 68, 72, 76
// @stems drums thud kick clap open shuffle rims dust lift crash, bass sub line far slide, melody muffled riff bed pedal glide near
import { degree, rand, song, sound, stack } from "walzerjs";

const BARS = 82;
// One value per bar: each list starts at the bar it is filed under, `rest` fills the others
const per = (rest, lists) => {
  const cells = Array(BARS).fill(rest);
  for (const [bar, list] of Object.entries(lists)) cells.splice(+bar, list.length, ...list);
  return `<${cells.join(" ")}>`;
};
// A filter that opens evenly to the ear, in four steps a bar
const opening = (from, to, bars) => Array.from({ length: bars }, (_, b) =>
  `[${[0, 1, 2, 3].map((q) => Math.round(from * (to / from) ** ((b * 4 + q) / (bars * 4 - 1)))).join(" ")}]`);
const at = (steps, octave) => degree(steps).scale(`E${octave}:minor`); // 0 is the E of that octave
const drops = "16-23.5 24-31.5 36-43.5 44-51.5 64-71.5 72-79.5";
const sung = "16-23.5 24-31.5 36-43.5 48-51.5 64-71.5 72-79.5"; // where the bass sounds
const beats = "16-23.5 28-31.5 36-43.5 44-51.5 64-71.5 72-79.5"; // where the kick and the clap sound
// Which of the four chords each bar has: Em C Am Bm, and C Am Em Bm from 52 to 64
const follow = (four) => `<${Array.from({ length: BARS }, (_, b) => four[(b >= 52 && b < 64 ? [1, 2, 0, 3] : [0, 1, 2, 3])[b % 4]]).join(" ")}>`;
const room = (p) => p.bus(2).roomsize(2.4).roomlp(3000).roompredelay(0.02);
const deep = (p) => p.bus(3).roomsize(5).roomlp(2200).roompredelay(0.04);

// Em C Am Bm, always with a B inside
const chords = at(follow(["[0,2,4,7]", "[0,2,4,5]", "[0,3,4,5]", "[1,3,4,6]"]), 3);
// The tune is the bass: long notes that lean into the next chord
const sings = ["[0@10 2@2 4@4]", "[5@12 4@4]", "[3@10 4@2 3@4]", "[4@6 6@4 4@2 1@4]"];
const breaks = ["[0@3 0@3 0@2 2@3 4@3 4@2]", "[5@3 5@3 5@2 4@3 5@3 4@2]", "[3@3 3@3 3@2 4@3 3@3 2@2]", "[4@3 4@3 6@2 4@3 1@3 1@2]"];
const wanders = ["[5@10 4@2 5@4]", "[3@12 2@4]", "[0@10 2@2 3@4]", "[4@6 6@4 4@2 1@4]"];
const climbs = ["[0@8 2@4 3@4]", "[5@8 6@4 5@4]", "[3@8 4@4 5@4]", "[6@8 4@4 1@4]"];
const bassLine = at(per("~", { 8: [...sings, ...sings], 16: [...sings, ...sings, ...sings, ...sings], 36: [...breaks, ...breaks], 48: breaks,
  56: [...wanders, ...wanders], 64: [...sings, ...climbs, ...breaks, ...breaks] }), 1);

// The piano: the same four bars all along, held down by the pedal
const keys = at(follow(["[4@3 2@3 1@2 0@3 4@3 2@2]", "[4@3 5@3 4@2 2@8]", "[4@3 2@3 3@2 0@3 4@3 3@2]", "[4@3 6@3 5@2 4@6 1@2]"]), 3);
const pedalled = (p) => p.sound("uprightpiano").gate(2.6).release(0.5);
const wallTop = per(700, { 0: opening(260, 5200, 16), 32: ["900", "1100", "1500", "[2100 3000 4200 5200]"], 56: opening(420, 5200, 8) });
const muffled = deep(stack(pedalled(keys), pedalled(at(follow([0, 0, 3, 4]), 2)).velocity(0.8)).lpf(wallTop)
  .gain(per(1, { 0: [1.1, 1.1, 1.1, 1.1, 1.15, 1.2, 1.2, 1.25, 1.2, 1.2, 1.25, 1.25, 1.3, 1.3, 1.35, 1.4], 32: [1.2, 1.2, 1.3, 1.3], 56: [1.2, 1.2, 1.2, 1.25, 1.3, 1.3, 1.35, 1.4] }))).room(0.4)
  .during("0-15.75 32-35.75 56-63.75");
const riff = deep(pedalled(keys).distort(1).hpf(230).lpf(per(3200, { 16: [2400, 2400, 2600, 2600, 2800, 2800, 3000, 3000], 36: [3600, 3600, 3800, 3800, 4200, 4200, 4500, 4500], 44: [4500, 4500, 4500, 4500, 4200, 4200, 4500, 4500],
  64: [3800, 3800, 4000, 4000, 4200, 4200, 4400, 4400, 4600, 4600, 4800, 4800, 5200, 5200, 5600, 5600] }))
  .gain(0.75).duck(0.65, 0.16).delay(0.25).delaysync(3 / 16).delayfeedback(0.5)).room(0.3).during(drops);

// The bed: wide chords that fall silent under each kick and swell back before the next
const bed = deep(stack(
  chords.struct("x").sound("supersaw").unison(5).detune(0.14).spread(0.28),
  chords.struct("x").transpose(-12).sound("sawtooth").unison(3).detune(0.1).spread(0.12).velocity(0.6),
).adsr(0.25, 0.3, 1, 0.35).gate(1).hpf(180)
  .lpf(per(1400, { 0: opening(220, 2000, 16), 16: [1100, 1100, 1150, 1200, 1300, 1400, 1500, 1600, 1500, 1500, 1600, 1600, 1700, 1700, 1800, 1900], 32: [600, 700, 900, 1400], 36: [1800, 1800, 1900, 1900, 2100, 2100, 2300, 2300], 44: [1200, 1300, 1500, 1800, 2000, 2000, 2200, 2200],
    52: [500, 500, 550, 600], 56: opening(420, 2200, 8), 64: [2000, 2000, 2100, 2100, 2200, 2200, 2300, 2300, 2400, 2400, 2500, 2500, 2700, 2700, 2900, 2900] }))
  .gain(per(0.42, { 0: [0.12, 0.12, 0.13, 0.14, 0.15, 0.16, 0.17, 0.18], 32: [0.2, 0.2, 0.22, 0.24], 52: [0.14, 0.14, 0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.2, 0.21, 0.22, 0.24] })).duck(0.9, 0.3)).room(0.25).during(`0-15.75 ${drops} 32-35.75 52-63.75`);
// One note under everything
const pedal = deep(at("4", 3).sound("triangle").adsr(0.3, 0.2, 1, 0.4).gate(1.02).tremolo(5.9).tremolodepth(0.25).lpf(per(1200, { 0: opening(300, 1200, 16) }))
  .gain(0.26).duck(0.7, 0.25)).room(0.4).during(`2-15.75 ${drops} 32-35.75 52-63.75`);

// The bass: a clean low note and, above it, the part small speakers can follow
const legato = (p) => p.adsr(0.012, 0.1, 1, 0.06).gate(1.01);
const sub = legato(bassLine.sound("sine").shape(0.3)).gain(0.9).duck(0.55, 0.14).during(sung);
const line = legato(bassLine.transpose(12).sound("sawtooth").unison(3).detune(0.09).spread(0.15)).ftype("ladder").drive(1.7).hpf(75)
  .lpf(per(420, { 16: [330, 330, 360, 360, 400, 400, 440, 440, 480, 480, 520, 520, 560, 560, 600, 600], 36: [650, 650, 700, 700, 800, 800, 900, 900], 48: [900, 900, 950, 950],
    64: [600, 600, 640, 640, 700, 700, 760, 760, 850, 850, 900, 900, 1000, 1000, 1100, 1100] }))
  .lpenv(0.8).lpdecay(0.25).gain(0.62).duck(0.6, 0.15).during(sung);
const far = deep(legato(bassLine.transpose(12).sound("sawtooth").unison(3).detune(0.09).spread(0.2)).ftype("ladder").drive(1.3)
  .lpf(per(150, { 8: opening(130, 420, 8), 56: opening(130, 460, 8) })).gain(0.5)).room(0.3).during("8-15.75 56-63.75");
// Where the bars run out, the floor gives way
const slide = at(per("~", { 15: ["[~@12 0@4]"], 23: ["[~@8 0@8]"], 31: ["[~@8 0@8]"], 35: ["[~@12 0@4]"], 43: ["[~@8 0@8]"], 51: ["[~@8 0@8]"], 63: ["[~@12 0@4]"], 71: ["[~@8 0@8]"], 79: ["[~@8 0@8]"] }), 1).sound("sine").shape(0.4)
  .penv(19).pattack(0.002).pdecay(0.7).psustain(0).adsr(0.01, 0.2, 0.9, 0.12).gain(0.75);

// The machine answers with notes that slide into place, low and dull
const phrase = ["[~@4 7@8 6@4]", "[4@10 ~@6]", "[~@4 7@6 8@6]", "[6@8 4@8]"];
const longer = ["[7@6 8@2 9@8]", "[9@8 7@4 5@4]", "[7@6 8@2 7@8]", "[8@8 6@4 4@4]"];
const bent = (p) => p.penv("[-3 -2 2 -3]").pattack(0.12).pdecay(0.01).psustain(1).vib(4.6, 0.22);
const glide = deep(bent(at(per("~", { 24: [...phrase, ...phrase, ...phrase], 40: phrase, 44: phrase, 60: [phrase[1], phrase[2], phrase[0], phrase[3]], 68: [...phrase, ...phrase, ...longer] }), 3).sound("sawtooth").unison(3).detune(0.12).spread(0.2))
  .adsr(0.06, 0.2, 0.85, 0.3).gate(1.02).hpf(260).lpf(per(1500, { 32: [900, 1000, 1300, 1900], 40: [2200, 2200, 2400, 2400], 44: [2000, 2000, 2200, 2200], 60: [700, 900, 1300, 1900],
    68: [1900, 1900, 2000, 2000, 2200, 2200, 2400, 2400, 2600, 2600, 2800, 2800] })).gain(0.4).duck(0.45, 0.18)
  .delay(0.3).delaysync(3 / 16).delayfeedback(0.5)).room(0.4).during("24-31.5 32-35.75 40-43.5 44-47.75 60-63.75 68-71.5 72-79.5");

// Drums: next door first, then here
const thud = sound("kick*4").lpf(per(90, { 8: [70, 75, 80, 90, 100, 115, 135, 160], 56: [70, 75, 80, 90, 100, 115, 135, 160] })).gain(per(0.2, { 8: [0.1, 0.13, 0.15, 0.17, 0.19, 0.2, 0.21, 0.2], 56: [0.1, 0.13, 0.15, 0.17, 0.19, 0.2, 0.21, 0.2] })).during("8-15.75 56-63.75");
const kick = stack(sound("kick*4").gain(0.46).shape(0.3).transient(0.25), sound("bd:6*4").lpf(110).gain(0.22)).during(beats);
// Clap, hats and rims repeat the same bar: any hit that moves sounds like the beat is slipping
const clap = room(stack(sound("~ cp ~ cp").hpf(350).lpf(5000).gain(0.42), sound("~ sd:4 ~ sd:4").hpf(180).lpf(4500).gain(0.3))).room(0.3).during(beats);
const open = sound("[~ ~ oh:2 ~]*4").cut(1).hpf(3200).lpf(9000).gain(per(1.2, { 16: [0.8, 0.8, 0.9, 0.9] })).pan(0.52).during(beats);
const shuffle = sound("hh:3*16").velocity("[.3 .75 .45 .9]*4").accent(rand.seed(5).range(0.85, 1)).nudge("[0 .014 0 .014]*4").hpf(3500)
  .lpf(per(8500, { 12: [2200, 3000, 4000, 5500], 60: [2200, 3000, 4000, 5500] })).gain(per(1.5, { 12: [0.5, 0.7, 0.9, 1.1], 60: [0.5, 0.7, 0.9, 1.1] })).pan(0.45).during(`12-15.75 ${drops} 34-35.75 60-63.75`);
const rims = room(sound("[~@3 rim ~@2 rim ~]*2").hpf(400).lpf(3500).velocity("[1 .8]").gain(0.4).pan(0.4)).room(0.4).during("20-23.5 24-31.5 36-43.5 44-51.5 64-71.5 72-79.5");
const dust = sound("pink*8").gate(1.2).hpf(500).lpf(per(3500, { 0: opening(500, 3500, 16) })).velocity(rand.seed(9).range(0.7, 1)).gain(0.7).during("0-15.75 16-31.5 32-35.75 36-63.75 64-82");
const lift = sound("pink*16").gate(1.2).hpf(per(400, { 12: [400, 600, 1000, 2000], 34: [700, 1800], 60: [400, 600, 1000, 2000] })).lpf(7000)
  .velocity(per(0, { 12: [0.1, 0.2, 0.35, "[.5 .6 .7 0]"], 34: [0.25, "[.4 .5 .6 0]"], 60: [0.1, 0.2, 0.35, "[.5 .6 .7 0]"] })).gain(0.7).during("12-16 34-36 60-64");
const crash = deep(sound("cr:1").hpf(400).lpf(6500).gain(0.7)).room(0.35).during("16-17 24-25 36-37 44-45 48-49 52-53 64-65 72-73 80-81");

// No wall left
const near = room(stack(
  pedalled(at(per("~", { 52: ["[4@3 5@3 4@2 2@8]", "[4@3 2@3 3@2 0@8]", "[4@3 2@3 1@2 0@8]", "[4@3 6@3 5@2 4@8]"], 80: ["[4@3 2@3 1@2 0@8]"] }), 3)),
  pedalled(at(per("~", { 52: [5, 3, 0, 4], 80: ["[0,4]"] }), 2)).velocity(0.8),
).gain(1.6)).room(0.18).during("52-56 80-82");

export default song({
  title: "A piano behind the wall", bpm: 118, bars: BARS, seed: 152, loop: false, tail: 2,
  master: { gain: 1, ceiling: -2.8, compressor: { threshold: -14, ratio: 2.5, attack: 0.02, release: 0.14 } },
}, { thud, kick, clap, open, shuffle, rims, dust, lift, crash, sub, line, far, slide, muffled, riff, bed, pedal, glide, near });
