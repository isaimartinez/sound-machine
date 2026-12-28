// The score behind the example in docs/beats-schema.md. 128 bpm, 5 bars and a second of tail.
// @sections intro 0-1, build 1-2, drop 2-4, outro 4-5
// @changes 1.75
// @stems drums kick last snare hats
import { song, sound, stack } from "walzerjs";

const kick = stack(sound("kick*2").gain(0.5), sound("kick808*2").gain(0.2)).during("2-4");
const last = sound("kick").gain(0.5).during("4-5");
const snare = sound("~ cp").gain(0.5).during("1-4");
const hats = sound("hh*8").gain(0.3).during("0-1.75 2-4");

export default song({ title: "Example", bpm: 128, bars: 5, loop: false, tail: 1 }, { kick, last, snare, hats });
