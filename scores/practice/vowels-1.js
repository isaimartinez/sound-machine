// A short song to hear the three sung vowels of the library at work: each one leads in its own bars, and then the three together. The tune is ours.
// The rows with the name of a vowel are sung by it only with `node scripts/sung.mjs scores/practice/vowels-1.js`. With the commands of sm, a synth plays them.
// @type track
// @sections intro 0-2, break 2-6, drop 6-10, break 10-14, drop 14-22, outro 22-24
// @stems drums kick clap hats, bass sub, melody vowel_soul vowel_bright vowel_soft echoes pad swell
import { bass_tied, chord_pad, chord_swell, lead_aah, lead_pluck_open } from "../../library/instruments.js";
import { note, song, sound } from "walzerjs";

const BPM = 100, bar = 240 / BPM;
const hall = (p) => p.bus(2).roomsize(2.2).roomlp(6000).roompredelay(0.02);

// Four bars that turn around F sharp minor, from bar 3 on. Notes that touch are one breath: the voice slides from one to the next.
const vowel_soul = hall(lead_aah(note(`<[~]!2
  [c#5@6 b4@2 a4@4 ~@4] [a4@3 b4@3 a4@2 f#4@6 ~@2] [e4@2 a4@6 c#5@4 b4@4] [b4@6 g#4@4 ~@6]
  [~]!8
  [c#5@6 b4@2 a4@4 ~@4] [a4@3 b4@3 a4@2 f#4@6 ~@2] [e4@2 a4@6 c#5@4 b4@4] [b4@6 g#4@4 ~@6]
  [c#5@6 b4@2 a4@4 ~@4] [a4@3 b4@3 a4@2 f#4@6 ~@2] [e4@2 a4@6 c#5@4 b4@4] [b4@4 c#5@4 b4@2 a4@6]
  [~]!2>`))).room(0.22).gain("<1!14 0.85!10>");
const vowel_bright = hall(lead_aah(note(`<[~]!6
  [~@4 e5@2 f#5@6 e5@2 c#5@2] [d5@6 c#5@2 a4@6 ~@2] [~@4 c#5@2 e5@6 c#5@2 b4@2] [b4@4 c#5@2 b4@2 g#4@6 ~@2]
  [~]!4
  [~@11 c#5@2 e5@3] [f#5@3 e5@3 ~@10] [~@16] [~@9 e5@2 f#5@2 e5@3]
  [e5@6 d5@2 c#5@4 ~@4] [c#5@3 d5@3 c#5@2 a4@6 ~@2] [g#4@2 c#5@6 e5@4 d5@4] [d5@4 e5@4 d5@2 c#5@6]
  [~]!2>`))).room(0.22).gain("<0.65!14 0.5!4 0.6!6>");
const vowel_soft = hall(lead_aah(note(`<[~]!10
  [a4] [f#4] [e4@8 a4@8] [g#4@14 ~@2]
  [f#4,a4] [f#4,a4] [e4,a4] [e4,g#4@14 ~@2] [f#4,a4] [f#4,a4] [e4,a4] [e4,g#4]
  [f#4,a4] [f#4,a4@12 ~@4]>`))).room(0.3).gain("<1!14 0.4!8 0.75!2>");

const chords = "<[a3,c#4,e4] [e3,g#3,b3] [f#3,a3,c#4] [d3,f#3,a3]>";
const echoes = hall(lead_pluck_open(note("<[e4 ~ ~ a4 ~ ~ c#5 ~] [e4 ~ ~ g#4 ~ ~ b4 ~] [f#4 ~ ~ a4 ~ ~ c#5 ~] [f#4 ~ ~ a4 ~ ~ d5 ~]>"))).room(0.14).gain("<0.8!2 0.5!4 0.4!4 0.5!4 0.32!8 0.7!2>").duck(0.3, 0.15);
const pad = hall(chord_pad(note(chords))).room(0.15).gain(0.2).duck(0.5, 0.25).during("2-22");
const swell = hall(chord_swell(note(chords), bar * 0.4, bar * 0.55)).room(0.2).gain(0.4).during("0-2,22-24");
const sub = bass_tied(note("<a1 e1 f#1 d2>")).gain(0.42).duck(0.8, 0.2).during("4-22");

const kick = sound("<[kick_full ~ ~ ~ ~ ~ ~ kick_full ~ ~ kick_full ~ ~ ~ ~ ~] [kick_full ~ ~ ~ ~ ~ ~ kick_full ~ ~ ~ ~ ~ kick_full ~ ~]>").gain(0.6).during("6-10,14-22");
const clap = hall(sound("~ clap_room ~ clap_room")).room(0.06).gain(0.32).during("6-10,14-22");
const hats = sound("[hat_crisp hat_crisp hat_short hat_crisp]*2").velocity("[1 .5 .8 .55]*2").gain(0.2).during("6-10,14-22");

export default song({ title: "Three sung vowels", bpm: BPM, bars: 24, seed: 4, loop: false, tail: 1.2, master: { gain: 1.2, ceiling: -2 } },
  { kick, clap, hats, sub, vowel_soul, vowel_bright, vowel_soft, echoes, pad, swell });
