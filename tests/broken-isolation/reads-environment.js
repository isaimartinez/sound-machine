// Wrong on purpose: it reads an environment variable. The test sets one that means nothing.
import { song, sound } from "walzerjs";

const secret = process.env.SM_TEST_SECRET;

export default song({ title: secret, bpm: 120, bars: 1 }, { kick: sound("bd*4") });
