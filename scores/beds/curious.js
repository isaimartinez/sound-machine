// Curious: someone lifts a lid to look inside. Damped plucks take a few steps, stop, and something answers from
// the other side. The raised fourth (D sharp over A) keeps the question open, and the last beat is often empty.
// 112 bpm, A lydian. The body is 24 bars, 51 seconds: the same eight chords, with three different sets of steps.
// @type bed
// @sections drop 0-24, outro 24-26
// @stems drums ticks snap thump, bass low, melody hum steps reply bowed
import { note, song, sound, stack } from "walzerjs";

const box = (p) => p.roomsize(0.9).roomlp(3200).roompredelay(0.008);
const chords = "<[a3,c#4,e4] [a3,b3,d#4] [a3,c#4,f#4] [a3,b3,d#4] [g#3,c#4,e4] [f#3,a3,e4] [f#3,b3,d#4] [e3,a3,b3]>";

const hum = note("<[a2,e3,c#4] [a2,f#3,b3] [a2,e3,c#4] [a2,f#3,b3] [c#3,g#3,b3] [f#2,e3,a3] [b2,f#3,a3] [e2,b2,a3]>")
  .sound("triangle").adsr(0.08, 0.4, 0.7, 0.35).lpf(800).gain(0.34).room(0.2).during("0-24");
// The steps: low and short, up through the chord, with another rhythm in almost every bar
const steps = box(note("<a2 a2 a2 a2 c#3 f#2 b2 e2>").struct(`<[x ~ ~ x ~ ~ x ~] [x ~ x ~ ~ ~ ~ ~] [x ~ ~ x ~ ~ x ~] [x ~ ~ ~ x x ~ ~]
  [x ~ ~ x ~ ~ x ~] [x ~ x ~ ~ ~ x ~] [x ~ ~ x ~ x ~ ~] [x ~ x ~ x ~ ~ ~]  [x ~ ~ ~ ~ x x ~] [x ~ ~ x ~ ~ ~ ~] [x ~ x ~ ~ x ~ ~] [x ~ ~ ~ ~ ~ x x]
  [x ~ ~ x ~ ~ x ~] [x x ~ ~ ~ ~ x ~] [x ~ ~ ~ x ~ x ~] [x ~ ~ x ~ ~ ~ ~]  [x ~ x ~ ~ x ~ ~] [x ~ ~ x ~ x ~ ~] [x ~ x ~ ~ ~ x ~] [x ~ ~ x ~ ~ ~ ~]
  [x ~ ~ x ~ ~ x ~] [x ~ x ~ ~ x ~ ~] [x ~ ~ x ~ ~ x ~] [x ~ x ~ x x ~ ~]>`).add(`<[0 0 7 7 0 7 12 12] [0 0 2 2 6 6 14 14] [0 0 7 7 0 7 12 12] [0 0 2 2 6 6 14 14]
  [0 0 7 7 0 7 12 12]!4>`)
  .sound("harp").gate(1).adsr(0.002, 0.34, 0, 0.06)).accent("[1 .7 .8 .75]*2").lpf(850).gain(1).pan(0.42).room(0.16).during("0-24");

// The answer, off the beat, on the other side
const reply = box(note(chords).struct(`<[~ ~ ~ ~ ~ x ~ ~] [~ ~ ~ x ~ ~ x ~] [~ ~ ~ ~ ~ x ~ ~] [~ ~ ~ x ~ ~ ~ ~]
  [~ ~ x ~ ~ ~ ~ x] [~ ~ ~ x ~ ~ ~ ~] [~ ~ ~ ~ x ~ ~ x] [~ ~ ~ x ~ ~ ~ ~]>`).sound("marimba").gate(1).adsr(0.002, 0.4, 0, 0.06))
  .lpf(1000).gain(0.85).pan(0.66).room(0.2).during("0-24");
const ticks = box(sound(`<[~ ~ woodblock:3 ~ ~ ~ ~ ~] [~ ~ ~ ~ ~ ~ woodblock:3 woodblock:5] [~ ~ woodblock:3 ~ ~ ~ ~ ~] [~ ~ ~ ~ woodblock:5 ~ ~ ~]>`))
  .lpf(800).gain(0.75).pan(0.3).room(0.15).during("0-24");
const snap = box(sound("[~ snap]*2")).hpf(5200).gain(0.5).pan(0.56).room(0.12).during("0-24");
const thump = sound("<[kick ~ ~ kick ~ ~ ~ ~] [kick ~ ~ ~ ~ kick ~ ~]>").lpf(700).gain(0.25).during("0-24");
const low = note("<a1 a1 a1 a1 c#2 f#1 b1 e2>").struct("<[x ~ ~ x ~ ~ x ~] [x ~ ~ ~ ~ x ~ ~]>")
  .sound("triangle").adsr(0.006, 0.3, 0.35, 0.08).lpf(480).gain(1.05).during("0-24");
const bowed = note(chords).superimpose((p) => p.add(12)).sound("supersaw").unison(3).detune(0.1).spread(1).adsr(0.25, 0.4, 0.8, 0.5)
  .lpf(640).gain(0.28).room(0.3).during("0-24");

// The final chord keeps the question
const lastHum = note("<~!24 [a2,e3,b3,d#4] ~>").sound("triangle").gate(2).adsr(0.01, 1.6, 0.4, 0.8).lpf(800).gain(0.34).room(0.3);
const lastStep = box(note("<~!24 [a1,a2,e3,c#4] ~>").sound("harp").gate(2).adsr(0.002, 1.8, 0, 0.3)).lpf(900).gain(1.1).pan(0.45).room(0.25);

export default song({
  title: "Curious", bpm: 112, bars: 26, seed: 12, loop: false, master: { gain: 0.8, ceiling: -4 },
}, { hum: stack(hum, lastHum), steps: stack(steps, lastStep), 0.3: { reply }, 0.5: { ticks, snap }, 0.7: { thump, low }, 0.88: { bowed } });
