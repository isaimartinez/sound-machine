// Renders one score in its own thread, so the click test can run several at once.
import { parentPort, workerData } from "node:worker_threads";
import { render } from "../src/engines/walzer.mjs";

const { left, right } = await render(workerData);
parentPort.postMessage({ left, right }, [left.buffer, right.buffer]);
