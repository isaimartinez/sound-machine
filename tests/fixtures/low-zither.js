import { note, song } from "walzerjs";

export default song({ title: "Low zither", bpm: 120, bars: 1, loop: false }, { zither: note("b3 c#4").sound("dantranh") });
