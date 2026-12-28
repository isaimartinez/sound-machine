// Calm: nobody is in a hurry. A pad that breathes once a chord and a muffled piano that leaves most of the bar empty.
// No drums and no pulse at any intensity. It grows by getting wider and deeper, never faster.
// 62 bpm, D flat major. The body is 12 bars, 46 seconds, and each bar has its own chord or its own touches.
// @type bed
// @sections drop 0-12, outro 12-14
// @stems bass floor, melody pad piano harp glow
import { note, song, stack } from "walzerjs";

const hall = (p) => p.roomsize(2.6).roomlp(2600).roompredelay(0.02);

const pad = hall(note(`<[c#3,g#3,d#4,f4] [c#3,g#3,c4,f4] [a#2,g#3,c4,f4] [a#2,f3,g#3,c#4] [f#2,c#3,a#3,f4] [f#2,c#3,a#3,d#4]
  [g#2,d#3,g#3,c#4] [g#2,d#3,g#3,c4] [f#2,c#3,a#3,c#4] [f3,g#3,c#4] [d#3,f#3,a#3,f4] [g#2,f#3,a#3,d#4] [c#3,g#3,d#4,f4] ~>`)
  .sound("supersaw").unison(3).detune(0.09).spread(1).adsr(0.9, 0.6, 0.85, 1.6).lpf("<620 700 640 560 700 760 620 560 720 640 700 580 620>")
  .gain(0.26)).room(0.35).during("0-13");
// Two or three touches a bar, always on notes of the chord
const piano = hall(note(`<[[c#3,g#3] ~ ~ d#4] [[c#3,f3] ~ [g#3,c4] ~] [[a#2,f3] ~ ~ c4] [~ [g#3,c#4] ~ ~] [[f#2,c#3] ~ ~ a#3] [~ ~ [a#3,d#4] ~]
  [[g#2,d#3] ~ ~ c#4] [~ [g#3,c4] ~ ~] [[f#2,c#3] ~ a#3 ~] [[f3,g#3] ~ ~ c#4] [[d#3,a#3] ~ ~ ~] [[g#2,f#3] ~ [a#3,d#4] ~] [c#2,g#2,f3,c4] ~>`)
  .sound("piano").gate(3).adsr(0.012, 2.6, 0, 0.5)).accent("[1 .75 .85 .7]").lpf(680).gain(0.7).room(0.3);

const floor = note("<c#2 c#2 a#1 a#1 f#1 f#1 g#1 g#1 f#1 f2 d#2 g#1 c#2 ~>")
  .sound("triangle").adsr(0.35, 0.8, 0.8, 1.2).lpf(300).gain(0.62);
// One slow handful of harp, in a different place each bar
const harp = hall(note(`<[~ g#3 c#4 f4] [~ ~ g#3 c4] [~ f3 g#3 c4] [~ f3 ~ g#3] [~ c#3 a#3 c#4] [~ ~ f3 a#3] [~ d#3 g#3 c#4] [~ ~ d#3 g#3]
  [~ f3 a#3 c#4] [~ g#3 ~ f3] [~ f#3 a#3 c#4] [~ ~ d#3 f#3] [c#3 g#3 c4 f4] ~>`)
  .sound("harp").gate(2.5).adsr(0.004, 2.4, 0, 0.5)).lpf(760).gain(0.92).pan(0.62).room(0.35);
const glow = hall(stack(
  note("<[g#4,c#5] [g#4,c5] [g#4,c5] [f4,c#5] [a#4,c#5] [a#4,c#5] [g#4,c#5] [g#4,c5] [f4,a#4] [g#4,c#5] [f#4,a#4] [f#4,a#4] [g#4,c#5] ~>"),
  note("<[c#3,g#3] [c#3,g#3] [a#2,f3] [a#2,f3] [f#2,c#3] [f#2,c#3] [g#2,d#3] [g#2,d#3] [f#2,c#3] [f3,g#3] [d#3,a#3] [g#2,d#3] [c#3,g#3] ~>"),
).sound("supersaw").unison(5).detune(0.14).spread(1).adsr(1.1, 0.5, 0.9, 1.6)).lpf(640).gain(0.31).room(0.4);

export default song({
  title: "Calm", bpm: 62, bars: 14, seed: 11, loop: false, master: { gain: 0.7, ceiling: -4 },
}, { pad, piano, 0.35: { floor }, 0.6: { harp }, 0.85: { glow } });
