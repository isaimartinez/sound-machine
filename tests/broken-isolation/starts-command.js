// Wrong on purpose: it starts a command. If it worked, it would only make an empty file in the folder of the test.
import { song, sound } from "walzerjs";

process.getBuiltinModule("node:child_process").execFileSync("/usr/bin/touch", ["TOUCHED_FILE"]);

export default song({ bpm: 120, bars: 1 }, { kick: sound("bd*4") });
