// Wrong on purpose: it never ends.
import { song, sound } from "walzerjs";

for (;;);

export default song({ bpm: 120, bars: 1 }, { kick: sound("bd*4") });
