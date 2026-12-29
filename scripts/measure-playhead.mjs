// How far the playhead of a sm view page is from the sound. It serves the page with one more script, which records what the
// page sends to the speakers and looks for each moment in audio.wav, a file the page does not have.
//   node scripts/measure-playhead.mjs out/view/edm/x.html out/edm/x    then open http://localhost:4173 and run measure() or moved()
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const [page, folder] = process.argv.slice(2);

/** Runs inside the page. */
async function measure({ from = 30, seconds = 5, file = "audio.wav" } = {}) {
  if (!ctx) buildSound();
  await ctx.resume();
  if (!window.tap) {
    const code = `registerProcessor("tap", class extends AudioWorkletProcessor { process([[left, right]]) { if (left) this.port.postMessage([currentFrame, left.slice(), (right ?? left).slice()]); return true; } })`;
    await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: "text/javascript" })));
    window.tap = new AudioWorkletNode(ctx, "tap", { numberOfOutputs: 0 });
    output.connect(window.tap);
  }
  const rate = ctx.sampleRate, reference = await ctx.decodeAudioData(await (await fetch(file)).arrayBuffer());
  const truth = mono(reference.getChannelData(0), reference.getChannelData(1)), sound = new Map(), drawn = [], original = drawOver;
  function mono(a, b) { return a.map((v, i) => (v + b[i]) / 2); }
  window.tap.port.onmessage = ({ data: [frame, left, right] }) => sound.set(frame, mono(left, right));
  drawOver = () => { original(); drawn.push([speakers(), position()]); }; // what this frame of the picture shows, and what sounds then
  if (playing) await toggle();
  jump(from);
  await toggle();
  await new Promise((done) => setTimeout(done, seconds * 1000));
  await toggle();
  drawOver = original;

  const frames = [...sound.keys()].sort((a, b) => a - b), first = frames[0], heard = new Float32Array(frames.at(-1) - first + 128);
  for (const [frame, block] of sound) heard.set(block, frame - first);
  const size = Math.round(rate * 0.04), reach = Math.round(rate * 0.06), found = [];
  for (const [moment, shown] of drawn.slice(15, -5).filter((_, i, all) => i % Math.ceil(all.length / 60) === 0)) {
    const end = Math.round(moment * rate) - first, wanted = heard.subarray(end - size, end);
    let best = -1, lag = 0;
    for (let k = -reach; k <= reach; k++) {
      const at = Math.round(shown * rate) - size + k;
      let xy = 0, xx = 1e-9, yy = 1e-9;
      for (let i = 0; i < size; i += 2) { const x = wanted[i], y = truth[at + i] ?? 0; xy += x * y; xx += x * x; yy += y * y; }
      const alike = xy / Math.sqrt(xx * yy);
      if (alike > best) [best, lag] = [alike, k];
    }
    found.push({ shown, ms: (lag / rate) * 1000, alike: best });
  }
  const sure = found.filter(({ alike }) => alike > 0.7), sorted = sure.map(({ ms }) => ms).sort((a, b) => a - b);
  return { moments: found.length, sure: sure.length, least: sorted[0], middle: sorted[sorted.length >> 1], most: sorted.at(-1), worstLikeness: Math.min(...sure.map(({ alike }) => alike)), unsure: found.filter(({ alike }) => alike <= 0.7),
    frameMs: Math.max(...drawn.slice(16, -5).map(([t], i) => (t - drawn[15 + i][0]) * 1000)), latencyMs: (ctx.currentTime - speakers()) * 1000, reportedMs: ctx.outputLatency * 1000 };
}

/** Runs inside the page: how many pixels the buttons of the last row move, at most, when the page changes state. It must be 0. */
function moved() {
  const place = () => { const { x, y } = controls.at(-1).solo.getBoundingClientRect(); return [x, y]; }, start = place();
  const states = [() => press(0, "solo"), () => press(0, "flip"), () => press("drums", "flip"), hearAll, () => nudge(3), hearAll, hearAll, () => nudge(-3), () => setSpeed(0.5), () => setSpeed(1), () => zoomAt(0.5, 0.4), () => zoomAt(0.5, 2.5), () => look(first + 0.3), () => setLoop("bar"), () => setLoop("section"), () => jump(song.seconds - 1), () => setLoop("section"), () => jump(0)];
  return Math.max(...states.map((change) => { change(); const now = place(); return Math.max(Math.abs(now[0] - start[0]), Math.abs(now[1] - start[1])); }));
}

createServer(async ({ url }, answer) => {
  try {
    if (url === "/") answer.setHeader("content-type", "text/html").end((await readFile(page, "utf8")).replace("</body>", () => `<script>${measure}\n${moved}</script></body>`));
    else if (/^\/(audio|stems\/\w+)\.wav$/.test(url)) answer.end(await readFile(join(folder, url)));
    else answer.writeHead(404).end();
  } catch (error) { answer.writeHead(500).end(error.message); }
}).listen(4173, "127.0.0.1", () => console.log("http://localhost:4173"));
