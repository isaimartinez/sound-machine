// Practice, round 11: a beat in the style of three songs of one producer, the open side. 128 bpm, E flat major.
// What the three share: the kick plays alone, the bass and the chords fill the hole after it, one long chord a bar, hardly a clap in the drop.
// The idea here: a piano sings the tune in the verse, over a bass that climbs a step each bar, and in the drop the same piano is the edge of a big lead.
// 0-4: the piano, with room for a voice. 4-6: it closes in on two notes. 5.75: a beat of nothing. 6-14: the drop, the long tune once.
// @type track
// @sections break 0-4, build 4-6, drop 6-14, outro 14-15
// @changes 5.75, 10
// @stems drums kick clap open ticks ride roll wind crash, bass sub drive floor, melody piano hands pad lead edge octave wall gap shine last
import { degree, rand, song, sound, stack } from "walzerjs";

const BARS = 14;
const at = (steps, octave) => degree(steps).scale(`Eb${octave}:major`); // 0 is the E flat of that octave
const per = (cells) => {
  if (cells.length !== BARS) throw new Error(`${cells.length} bars, and not ${BARS}`);
  return `<${cells.join(" ")}>`;
};
const same = (value, bars) => Array(bars).fill(value);
const [quiet, drop] = ["0-5.75", "6-14"];
const hall = (p) => p.bus(2).roomsize(2.8).roomlp(7000).roompredelay(0.025);
const near = (p) => p.bus(3).roomsize(1.2).roomlp(5000).roompredelay(0.012);

// F minor, E flat over G, A flat, B flat, and one step more to C minor before the drop. In the drop it leaps to C minor first, and then ends on B flat.
// It never goes A flat, B flat, F: that descent, with this rhythm, is the bass of one of the three songs.
const [two, one, four, five, six] = ["[3,5,7,8]", "[2,4,7,9]", "[3,5,7,9]", "[4,6,8,11]", "[2,5,7,9]"];
const chords = at(per([two, one, four, five, six, five, two, one, four, six, two, one, four, five]), 3);
const roots = at(per([1, 2, 3, 4, 5, 4, 1, 2, 3, 5, 1, 2, 3, 4]), 1);

// The tune: two knocks on one note and a leap; it answers itself by steps
const sung = ["[5@3 5@3 8@6 7@4]", "[9@6 8@2 7@8]", "[5@3 5@3 9@6 8@4]", "[8@4 6@2 4@6 ~@4]"];
const leap = [...sung.slice(0, 3), "[7@4 6@2 7@6 ~@4]"];
const second = ["[5@3 5@3 8@6 9@4]", "[11@6 9@2 7@8]", "[10@6 9@2 8@4 7@4]", "[6@10 ~@6]"]; // it waits on D, and the last chord answers
const tune = at(per([...sung, "[5@3 5@3 8@2 5@3 5@3 8@2]", "[[5 8]*6 ~@4]", ...leap, ...second]), 4);

const piano = near(tune.sound("uprightpiano").gate(1.3).release(0.5).hpf(180).lpf(per([2600, 3000, 3500, 4200, 4500, 6000, ...same(5000, 8)])).velocity(0.9).gain(per([...same(5.4, 4), 4.4, 3.6, ...same(4, 8)]))
  .delay(0.16).delaysync(3 / 16).delayfeedback(0.35)).room(0.3).during(quiet);
const hands = near(chords.struct(per([...same("[x@10 x@6]", 4), "x*4", "[x x x x x x ~ ~]", ...same("x", 8)])).sound("triangle").unison(2).detune(0.05).adsr(0.004, 0.9, 0.15, 0.3).gate(1).hpf(150).lpf(1400).lpenv(1.5).lpdecay(0.15).velocity(rand.seed(5).range(0.8, 1)).gain(0.3)).room(0.3).during(quiet);
const pad = hall(chords.struct(per([...same("x", 5), "[x@12 ~@4]", ...same("x", 8)])).sound("supersaw").unison(5).detune(0.15).spread(1).adsr(0.25, 0.3, 0.9, 0.3).hpf(200).lpf(per([500, 650, 850, 1100, "[1500 2200]", "[3200 5000]", ...same(900, 8)]))
  .gain(per([0.16, 0.18, 0.2, 0.22, 0.26, 0.3, ...same(0.2, 8)]))).room(0.3).during(quiet);

// The lead: a wide saw that sings where the piano sang, a body an octave below, and the piano itself as its edge
const lead = hall(stack(
  tune.sound("supersaw").unison(7).detune(0.16).spread(0.9),
  tune.transpose(-12).sound("sawtooth").unison(3).detune(0.08).spread(0.3).velocity(0.75),
).penv(-2).pattack(0.04).pdecay(0.01).psustain(1).adsr(0.004, 0.25, 0.8, 0.12).gate(0.95).distort(0.3).hpf(230).lpf(per([...same(6000, 6), 7000, 7000, 7500, 7500, 8500, 8500, 9000, 9000])).gain(1.35)
  .duck(0.9, 0.17).delay(0.1).delaysync(3 / 16).delayfeedback(0.3)).room(0.13).during(drop);
const edge = near(tune.sound("uprightpiano").gate(0.9).release(0.15).hpf(450).distort(0.2).gain(5).pan(0.47).duck(0.7, 0.14)).room(0.12).during(drop);
const octave = hall(tune.transpose(12).sound("triangle").adsr(0.01, 0.2, 0.7, 0.2).gain(0.3).duck(0.4, 0.12)).room(0.4).during("10-14");

// Chords: a wall that every kick pushes away and that swells back, and short ones in the hole
const wall = hall(chords.sound("supersaw").unison(7).detune(0.22).spread(1).adsr(0.01, 0.2, 1, 0.08).gate(1).distort(0.3).hpf(300).lpf(per([...same(3000, 6), 4200, 4200, 5000, 5000, 6500, 6500, 7500, 7500])).gain(0.46).duck(0.9, 0.3)).room(0.1).during(drop);
const gap = hall(chords.struct(per([...same("~", 6), ...same("[~ x@2 ~]*4", 4), ...same("[~ x x ~]*4", 4)])).sound("sawtooth").unison(5).detune(0.18).spread(0.8).adsr(0.003, 0.12, 0.3, 0.05).gate(0.85).hpf(450).lpf(6500).lpenv(1).lpdecay(0.08).gain(0.5)).room(0.18).during(drop);
const shine = hall(chords.transpose(12).sound("supersaw").unison(5).detune(0.3).spread(1).adsr(0.02, 0.2, 1, 0.05).hpf(2200).lpf(12000).gain(0.36).duck(0.9, 0.28)).room(0.2).during("10-14");

// Low end: it never plays with the kick, it comes in a sixteenth later
const sub = roots.struct("[~ x@3]*4").sound("sine").shape(0.2).adsr(0.006, 0.1, 1, 0.03).gate(0.98).gain(0.8).duck(0.85, 0.1).during(drop);
const drive = roots.transpose(12).struct(per([...same("~", 6), ...same("[~ x x@2]*4", 4), ...same("[~ x x x]*4", 4)])).sound("sawtooth").unison(3).detune(0.12).spread(0.2).ftype("ladder").drive(1.5)
  .adsr(0.003, 0.12, 0.6, 0.03).gate(0.85).hpf(85).lpf(per([...same(400, 6), 620, 620, 700, 700, 850, 850, 950, 950])).lpenv(1.8).lpdecay(0.09).gain(0.72).duck(0.7, 0.08).during(drop);
const floor = roots.transpose(12).struct(per([...same("x", 5), "[x@12 ~@4]", ...same("x", 8)])).sound("triangle").adsr(0.03, 0.2, 0.9, 0.15).lpf(380).gain(per([0.75, 0.75, 0.75, 0.75, 0.5, 0.25, ...same(0.3, 8)])).during(quiet);

const kick = stack(sound("kick*4").gain(0.46).shape(0.3).transient(0.4), sound("bd:6*4").lpf(110).gain(0.22)).during("6-9.75 10-14 14-14.2");
const clap = hall(sound("~ cp ~ cp:1").hpf(420).gain(0.7)).room(0.16).during("10-14");
const open = sound("[~ ~ oh:2 ~]*4").cut(1).hpf(3500).gain(1.5).pan(0.54).during(drop);
const ticks = sound("hh:3*16").velocity("[.25 .7 .4 .8]*4").accent(rand.seed(4).range(0.75, 1)).hpf(5000).gain(per([...same(0.4, 6), ...same(1.3, 8)])).pan(0.4).during("2-5 6-14");
const ride = sound("rd*8").velocity("[1 .6]*4").hpf(4500).gain(0.8).pan(0.6).during("10-14");
const roll = hall(sound(per([...same("~", 4), "cp*4", "[cp*8 cp*8 cp*16 ~]", ...same("~", 8)])).velocity(per([...same(1, 4), "[.3 .35 .4 .45]", "[.5 .65 .85 0]", ...same(1, 8)])).hpf(500).gain(0.28)).room(0.2).during("4-6");
const wind = sound("pink*16").gate(1.2).hpf(per([...same(400, 4), "[500 700 1000 1500]", "[2200 3200 4500 6000]", ...same(400, 8)])).velocity(per([...same(0.05, 4), "[.12 .16 .2 .26]", "[.35 .5 .7 0]", ...same(0, 8)])).gain(0.5).during("0-6");
const crash = hall(sound("cr:1").hpf(500).gain(0.8)).room(0.22).during("6-7 10-11 14-15");
const last = hall(at("[-7,2,4,7,9]", 3).sound("supersaw").unison(5).detune(0.15).spread(1).adsr(0.004, 1.3, 0, 0.3).hpf(90).lpf(4000).lpenv(1).lpdecay(0.4).gain(0.4)).room(0.4).during("14-15");

export default song({
  title: "Abierta", bpm: 128, bars: BARS + 1, seed: 211, loop: false, tail: 1,
  master: { gain: 0.95, ceiling: -3.4, compressor: { threshold: -13, ratio: 2.8, attack: 0.014, release: 0.1 } },
}, { kick, piano, hands, pad, lead, edge, octave, wall, gap, shine, sub, drive, floor, clap, open, ticks, ride, roll, wind, crash, last });
