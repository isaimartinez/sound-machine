// Renders one score in its own thread, so several can run at once.
import { parentPort, workerData } from "node:worker_threads";
import { render } from "./walzer.mjs";

const { left, right, sampleRate } = await render(workerData);
parentPort.postMessage({ left, right, sampleRate }, [left.buffer, right.buffer]);
