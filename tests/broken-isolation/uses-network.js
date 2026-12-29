// Wrong on purpose: it calls a server. The test starts it on this computer, 127.0.0.1, and nothing goes out.
import { song, sound } from "walzerjs";

fetch("SERVER_URL");

export default song({ bpm: 120, bars: 1 }, { kick: sound("bd*4") });
