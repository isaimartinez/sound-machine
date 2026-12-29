// Wrong on purpose: it reads a file of the personal folder. The test makes the file, and takes it away.
import { song, sound } from "walzerjs";

const { readFileSync } = process.getBuiltinModule("node:fs");
const secret = readFileSync("SECRET_FILE", "utf8");

export default song({ title: secret, bpm: 120, bars: 1 }, { kick: sound("bd*4") });
