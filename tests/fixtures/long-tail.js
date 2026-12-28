// For tests/clicks.test.mjs: a soft kick rings for longer than the time to the next one.
import { song, sound } from "walzerjs";

const kick = sound("kickSoft ~ [~ kickSoft] ~").lpf(400).gain(0.4);

export default song({ title: "Fixture: long tail", bpm: 124, bars: 2, seed: 1, loop: false, tail: 1 }, { kick });
