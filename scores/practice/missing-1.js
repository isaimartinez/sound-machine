// A short song to hear nine new sounds of the library at work, each one in the bars where it leads. The tune is ours.
// @type track
// @sections intro 0-4, break 4-8, build 8-12, drop 12-20, outro 20-24
// @stems drums kick clap hats drum, bass sub, melody pluck echoes voice rise hold swell
import { bass_drum, bass_tied, chord_hold, chord_swell, lead_aah, lead_pluck, lead_pluck_open, lead_rise } from "../../library/instruments.js";
import { note, song, sound } from "walzerjs";

const BPM = 124, bar = 240 / BPM;
const hall = (p) => p.bus(2).roomsize(2).roomlp(6000).roompredelay(0.02);

// Four bars that turn around A minor
const tune = "<[a4 ~ e4 a4 ~ c5 ~ b4] [g4 ~ e4 g4 ~ b4 ~ a4] [f4 ~ c4 f4 ~ a4 ~ g4] [e4 ~ g4 b4 ~ e5 d5 b4]>";

const pluck = lead_pluck(note(tune)).velocity("[1 .6 .8 .9 .6 1 .6 .8]").gain(2).duck(0.3, 0.12).during("0-4,8-20");
const echoes = hall(lead_pluck_open(note("<[a4 ~ ~ c5] [b4 ~ ~ g4] [a4 ~ ~ f4] [g4 ~ e5 ~]>"))).room(0.12).gain(1.1).duck(0.3, 0.12).during("4-8,20-24");
const voice = hall(lead_aah(note("<[~ ~ e5@2] [~ ~ d5@2] [~ ~ c5@2] [~ ~ b4@2]>"))).room(0.3).gain("<0.4!12 0.26!8 0.4!4>").duck(0.4, 0.16).during("4-8,12-24");
const drum = bass_drum(note("<[a1 ~ ~ a2 ~ ~ e2 ~ a1 ~ c2 ~ e2 ~ g2 ~] [g1 ~ ~ g2 ~ ~ d2 ~ g1 ~ b1 ~ d2 ~ g2 ~] [f1 ~ ~ f2 ~ ~ c2 ~ f1 ~ a1 ~ c2 ~ f2 ~] [e1 ~ ~ e2 ~ ~ b1 ~ e2 ~ g2 ~ b2 ~ e3 ~]>")).gain(0.5).during("8-12,16-20");
const hold = hall(chord_hold(note("<[~ [a3,e4]@3] [~ [g3,d4]@3] [~ [f3,c4]@3] [~ [e3,b3]@3]>"))).room(0.05).gain(0.34).duck(0.75, 0.2).during("12-20");
const swell = hall(chord_swell(note("<[a3,c4,e4] [g3,b3,d4] [f3,a3,c4] [e3,g3,b3]>"), bar / 3, bar * 0.6)).room(0.2).gain(0.55).during("4-8,20-24");
const rise = lead_rise(note("a4").slow(4), 4 * bar).gain(0.65).during("8-12");
const sub = bass_tied(note("<a1 g1 f1 e1>")).gain(0.55).duck(0.9, 0.2).during("12-20");

const kick = sound("kick_full*4").gain(0.72).during("2-4,12-20");
const clap = hall(sound("~ clap_wide ~ clap_wide")).room(0.08).gain(0.4).during("12-20");
const hats = sound("[~ hat_short]*4").gain(0.3).during("2-4,8-20");

export default song({ title: "Nine new sounds", bpm: BPM, bars: 24, seed: 3, loop: false, tail: 2, master: { gain: 1.2, ceiling: -2 } },
  { kick, clap, hats, drum, sub, pluck, echoes, voice, rise, hold, swell });
