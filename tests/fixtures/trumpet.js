import { note, song } from "walzerjs";

export default song({ title: "Trumpet", bpm: 120, bars: 1, loop: false }, { trumpet: note("g#4 c#5").sound("gm_trumpet") });
