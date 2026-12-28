// Playful: walking on tiptoe with a big body. A fat, short bass goes left and right and a marimba answers on the
// other foot, with a skip now and then where the foot should land. Everything swings.
// 126 bpm, G major with old-time chords. The body is 24 bars, 46 seconds: the middle eight go somewhere else.
// @type bed
// @sections drop 0-24, outro 24-26
// @stems drums snaps boots claps, bass tuba, melody chick pluck toy
import { note, song, sound, stack } from "walzerjs";

const room = (p) => p.roomsize(0.7).roomlp(3400).roompredelay(0.006);
const chords = `<[b3,d4,g4] [b3,d4,g#4] [c4,e4,a4] [c4,d4,f#4] [b3,d4,g4] [b3,d4,g#4] [c#4,e4,g4] [c4,d4,f#4]
  [c4,e4,g4] [c#4,e4,a#4] [b3,d4,g4] [b3,d4,g#4] [c4,e4,g4] [c4,d#4,g4] [b3,d4,g4] [c4,d4,a4]
  [b3,d4,g4] [b3,d4,g#4] [c4,e4,a4] [c4,d#4,f#4] [b3,d4,g4] [b3,d4,g#4] [c4,e4,a4] [c4,d4,f#4] [b3,d4,g4] ~>`;

// Root and fifth, and a small run where the phrase turns
const tuba = stack(
  note(`<[g2 ~ d2 ~] [e2 ~ b2 ~] [a2 ~ e2 ~] [d2 ~ a2 ~] [g2 ~ d2 ~] [e2 ~ b2 ~] [a2 ~ e2 ~] [d2 ~ e2 f#2]
    [c3 ~ g2 ~] [c#3 ~ g2 ~] [d3 ~ b2 ~] [e2 ~ g#2 ~] [c3 ~ g2 ~] [c3 ~ d#2 ~] [d2 ~ g2 ~] [d2 ~ ~ a2]
    [g2 ~ d2 ~] [e2 ~ b2 ~] [a2 ~ e2 ~] [d2 ~ d#2 ~] [g2 ~ d2 ~] [e2 ~ g#2 ~] [a2 ~ e2 ~] [d2 ~ a2 f#2] [g1,g2]@2>`)
    .sound("square").adsr(0.006, 0.16, 0.25, 0.05).lpf(480).lpenv(1).lpdecay(0.08).lpsustain(0).gain(1.15),
).swing(0.3);
const chick = room(note(chords).struct(`<[~ x ~ x] [~ x ~ x] [~ x ~ x] [~ x ~ [x x]] [~ x ~ x] [~ [x x] ~ x] [~ x ~ x] [~ x ~ ~]
  [~ x ~ x] [~ x ~ [~ x]] [~ x ~ x] [~ [x x] ~ x] [~ x ~ x] [~ x ~ x] [~ x [~ x] x] [~ x x ~]
  [~ x ~ x] [~ x ~ x] [~ [x x] ~ x] [~ x ~ [~ x]] [~ x ~ x] [~ x ~ x] [~ [~ x] ~ x] [~ x ~ ~] x ~>`)
  .sound("marimba").gate(1).adsr(0.002, 0.3, 0, 0.06)).swing(0.3).add("<0!24 -12>").lpf(1050).gain(0.9).pan(0.6).room(0.18);

const snaps = room(sound("[~ snap ~ snap]").hpf(6000)).gain(0.55).pan(0.42).room(0.16).during("0-24");
const boots = stack(
  sound("<[kick ~ kick ~] [kick ~ kick [~ kick]]>").lpf(600).gain(0.28),
  sound("<[~ ~ ~ ~] [~ ~ ~ [~ cajon:6]] [~ ~ ~ ~] [~ ~ [~ cajon:6] cajon:6]>").lpf(900).gain(0.5),
).swing(0.3).during("0-24.25");
// Damped strings that fill the other half of the beat, always on one note of the chord
const pluck = room(note("<d3 e3 e3 f#3 d3 e3 e3 f#3 e3 e3 d3 e3 e3 d#3 d3 f#3 d3 e3 e3 f#3 d3 e3 e3 f#3 d3 ~>")
  .struct("<[[~ x]*4]!3 [[~ x] [x x] [~ x] ~] [[~ x]*4]!2 [[~ x] ~ [~ x] [x x]] [[~ x] [~ x] x ~]>")
  .superimpose((p) => p.add(12)).sound("harp").gate(1).adsr(0.002, 0.2, 0, 0.05)).swing(0.3).lpf(880).gain(0.88).pan(0.36).room(0.14).during("0-24");
const claps = room(sound("[~ handclap:3 ~ handclap:3]").hpf(300).lpf(700)).gain(0.8).room(0.2).during("0-24");
const toy = room(stack(
  note(chords).struct("<[x ~ ~ x] [x ~ ~ ~]>").sound("vibraphone").gate(1.5).adsr(0.003, 0.6, 0, 0.1).lpf(800).gain(0.5),
  note(chords).add(-12).sound("supersaw").unison(3).detune(0.1).spread(1).adsr(0.03, 0.3, 0.6, 0.2).lpf(620).gain(0.3),
)).swing(0.3).room(0.22).during("0-24");

export default song({
  title: "Playful", bpm: 126, bars: 26, seed: 14, loop: false, master: { gain: 0.75, ceiling: -4 },
}, { tuba, chick, 0.3: { snaps }, 0.5: { boots }, 0.7: { pluck }, 0.88: { claps, toy } });
