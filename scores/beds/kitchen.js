// Kitchen: a Sunday morning with the window open. Plucked chords in an easy bossa rhythm over soft synth keys,
// like someone playing at the table while the food is made. No shaker, hats or other noise: they would sound like frying.
// 88 bpm, B flat major. The body is 16 bars, 44 seconds, with sixteen chords that only meet again at the return.
// @type bed
// @sections drop 0-16, outro 16-18
// @stems drums hands rim, bass round, melody guitar keys second warm
import { note, song, sound, stack } from "walzerjs";

const room = (p) => p.roomsize(0.8).roomlp(3000).roompredelay(0.007);
const chords = `<[d3,a3,c4,f4] [d3,a#3,c4,f4] [d3,g3,a#3,d4] [d#3,g3,c4,f4] [c3,f3,a3,d#4] [d3,f3,a#3,c4] [d#3,g3,a#3,d4] [d#3,g3,a3,c4]
  [d#3,g3,a#3,f4] [d3,f3,a3,c4] [c3,g3,a#3,d#4] [d3,f3,a#3,d4] [d#3,g3,c4,d4] [d#3,a3,c4,f4] [d3,f3,a3,c4] [d#3,g3,a3,d4] [d3,a3,c4,f4] ~>`;

const guitar = room(note(chords).struct(`<[x ~ ~ x ~ ~ x ~ ~ ~ x ~ ~ x ~ ~] [x ~ ~ x ~ ~ ~ x ~ ~ x ~ ~ ~ x ~] [x ~ ~ x ~ ~ x ~ ~ ~ x ~ ~ ~ ~ ~]
  [x ~ ~ ~ x ~ ~ x ~ ~ x ~ ~ x ~ ~]>`)
  .sound("harp").gate(1).adsr(0.003, 0.75, 0, 0.12)).accent("[1 .7 .8 .7]*4").humanize(0.15).lpf(860).gain(0.55).pan(0.4).room(0.16).during("0-16");
const keys = room(note(chords).sound("keys").gate(1.05).adsr(0.01, 2.4, 0.2, 0.5)).lpf(900).gain(0.23).pan(0.56).room(0.22);
const round = stack(
  note(`<[a#1@3 a#1@3 f2@2] [g1@3 g1@3 d2@2] [g2@3 d2@3 g1@2] [c2@3 c2@3 g1@2] [f1@3 f1@3 c2@2] [a#1@3 f2@3 a#1@2] [d#2@3 d#2@3 a#1@2] [f1@3 c2@3 f1@2]
    [d#2@3 a#1@3 d#2@2] [d2@3 d2@3 a1@2] [c2@3 g1@3 c2@2] [a#1@3 a#1@3 d2@2] [d#2@3 d#2@3 c2@2] [f1@3 f1@3 c2@2] [d2@3 a1@3 g1@2] [c2@3 f1@3 f1@2] a#1 ~>`)
    .sound("triangle").adsr(0.01, 0.5, 0.5, 0.12),
).lpf(420).gain(1.1);
const hands = room(sound(`<[conga:3 ~ ~ conga:7 ~ ~ conga:3 ~] [conga:3 ~ ~ conga:7 ~ conga:7 ~ ~] [conga:3 ~ ~ conga:7 ~ ~ conga:3 ~] [conga:3 ~ conga:7 ~ ~ conga:7 conga:3 ~]>`))
  .accent("[1 .6 .7 .8]*2").lpf(850).gain(3).pan(0.6).room(0.14).during("0-16");
const rim = room(sound("<[rim ~ ~ ~ ~ ~ rim ~ ~ ~ ~ ~ rim ~ ~ ~] [~ ~ ~ ~ rim ~ ~ ~ ~ ~ rim ~ ~ ~ ~ ~]>"))
  .lpf(900).gain(0.75).pan(0.3).room(0.2).during("0-16");
// A second player, an octave lower and on the holes of the first
const second = room(note(chords).add(-12).struct("<[~ ~ x ~ ~ x ~ ~ x ~ ~ ~ x ~ ~ x] [~ ~ x ~ ~ ~ x ~ ~ x ~ ~ x ~ ~ ~]>")
  .sound("harp").gate(1).adsr(0.003, 0.5, 0, 0.1)).accent("[.8 .7 1 .7]*4").lpf(860).gain(0.64).pan(0.68).room(0.16).during("0-16");
const warm = room(note(chords).superimpose((p) => p.add(12)).sound("supersaw").unison(5).detune(0.11).spread(1).adsr(0.12, 0.5, 0.8, 0.7)).lpf(620).gain(0.26).room(0.25);
const last = room(note("<~!16 [a#1,f2,d3,a3,c4,f4] ~>").sound("harp").gate(2).adsr(0.003, 2.2, 0, 0.4)).lpf(1100).gain(0.5).pan(0.42).room(0.22);

export default song({
  title: "Kitchen", bpm: 88, bars: 18, seed: 15, loop: false, master: { gain: 0.7, ceiling: -4 },
}, { guitar: stack(guitar, last), keys, 0.3: { round }, 0.5: { hands }, 0.7: { rim, second }, 0.88: { warm } });
