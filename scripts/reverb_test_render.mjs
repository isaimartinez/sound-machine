// The sound for the blind test of the reverb: some tracks of a score, from one bar to another, with nothing after them, so that
// the tail is heard whole. It never writes to a score. Three files for each stretch, 48 kHz float, before the master:
//   dry.wav    without reverb        now.wav    with the reverb of the engine, as the score asks for it
//   room.wav   the room of the engine on its own: one click through it, to measure its tail and its colour
//   other.wav, other-room.wav   the same two with the other reverb inside the engine, a network of delays ("algorithmic")
//   send.wav   what the engine sends to its reverb, on its own: the same input for any other reverb
// Usage: node scripts/reverb_test_render.mjs <score.js> <out folder> <from seconds> <to seconds> <tail seconds> <track,track…> <size of the other reverb>
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { compileSource, renderApart, SAMPLE_RATE } from "../src/engines/walzer.mjs";

const [file, out, from, to, tail, names, size] = process.argv.slice(2);
const [start, end, rest] = [from, to, tail].map(Number), keep = names.split(",");

function wav(channels) {
  const frames = channels[0].length, head = Buffer.alloc(44), data = new Float32Array(frames * 2);
  for (let i = 0; i < frames; i++) for (const c of [0, 1]) data[i * 2 + c] = channels[c][i];
  head.write("RIFF", 0); head.writeUInt32LE(36 + data.byteLength, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(3, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(SAMPLE_RATE, 24); head.writeUInt32LE(SAMPLE_RATE * 8, 28);
  head.writeUInt16LE(8, 32); head.writeUInt16LE(32, 34); head.write("data", 36); head.writeUInt32LE(data.byteLength, 40);
  return Buffer.concat([head, Buffer.from(data.buffer)]);
}

// A room that gives back exactly what goes in: one sample at full scale. The renderer reads recordings from its cache by the hash of
// their address, so it is left there under an address that does not exist.
const CLICK = "https://click.invalid/click.wav", LATE = "https://click.invalid/late.wav"; // the late one clears the attack of a note
const CLICK_AT = 960; // samples
const cache = fileURLToPath(new URL("../.cache/samples/", import.meta.url));
const click = new Float32Array(64);
click[0] = 1;
const late = new Float32Array(4800);
late[CLICK_AT] = 1;
await mkdir(cache, { recursive: true });
for (const [url, sound] of [[CLICK, click], [LATE, late]]) await writeFile(join(cache, `${createHash("sha256").update(url).digest("hex")}.wav`), wav([sound, sound]));

const { score, sources } = await compileSource(await readFile(file, "utf8"));
const wanted = score.tracks.map(({ name }) => keep.includes(name));
if (wanted.filter(Boolean).length !== keep.length) throw new Error(`Tracks are ${score.tracks.map(({ name }) => name)}`);
if (score.orbits.some((orbit) => orbit.changes?.length)) throw new Error("The buses of this score change with time: not supported here.");
const events = score.events.filter((e) => wanted[e.track] && e.t >= start - 1e-6 && e.t < end - 1e-6).map((e) => ({ ...e, t: Math.max(0, e.t - start) }));
const buses = new Set(events.map((e) => e.orbit));
if (score.events.some((e) => e.t >= start - 1 && e.t < end && [e.p.duckorbit ?? []].flat().some((bus) => buses.has(bus)))) throw new Error("A kick ducks one of these tracks here: take other bars.");
const ids = new Set(events.map((e) => e.src.sample)), pick = (table) => Object.fromEntries(Object.entries(table).filter(([id]) => ids.has(id)));
const base = { ...score, loop: false, events, assets: pick(score.assets), master: { gain: 1, dc: 0, limiter: "none", ceiling: 0 } };
const frames = Math.round((end - start + rest) * SAMPLE_RATE);

const rooms = [...new Set(events.filter((e) => e.p.room > 0).map((e) => e.orbit))].map((i) => score.orbits[i]);
const through = { ...base, assets: { ...base.assets, click: { ...Object.values(score.assets)[0], name: "click" } },
  orbits: score.orbits.map(({ roomsize, roomlp, roompredelay, ...orbit }) => ({ ...orbit, ir: "click", roompredelay: 0 })) };
const dry = { ...base, events: events.map((e) => ({ ...e, p: { ...e.p, room: 0 } })) };
const some = pick(sources), withClick = { ...some, click: { url: CLICK, format: "wav", license: "CC0-1.0" } };
// One click in each bus gives its room; they must all be the same room, or one tail could not be matched to another
const [bus] = events.filter((e) => e.p.room > 0).map((e) => e.orbit);
if (new Set(rooms.map(({ roomsize = 2, roomlp, roompredelay }) => [roomsize, roomlp, roompredelay].join())).size !== 1) throw new Error("These tracks are in different rooms: take one room at a time.");
const tap = (room) => ({ ...base, assets: { click: through.assets.click }, events: [{ t: 0, d: 1, track: events[0].track, orbit: bus, src: { sample: "click", root: 48 }, note: 48, p: { gain: 1, room } }] });
// The other kind rings about twice as long as its number says, so its size is a part of the present one: the part that gives the same
// tail in the notes of reverb_test_mix.py. It has no use for the predelay: that script lines it up
const network = (orbit) => ({ ...orbit, roomtype: "algorithmic", roomsize: (orbit.roomsize ?? 2) * Number(size) });
const other = (scene) => ({ ...scene, orbits: scene.orbits.map(network) });
const [a, b, c, o, wet, bare, otherWet] = await Promise.all([renderApart({ score: dry, sources: some, frames }), renderApart({ score: base, sources: some, frames }), renderApart({ score: through, sources: withClick, frames }),
  renderApart({ score: other(base), sources: some, frames: frames + SAMPLE_RATE / 10 }),
  ...[tap(1), tap(0), other(tap(1))].map((scene) => renderApart({ score: scene, sources: { click: { ...withClick.click, url: LATE } }, frames: SAMPLE_RATE * 9 }))]);
await mkdir(out, { recursive: true });
const minus = (x, y) => x.map((v, i) => v - y[i]);
await Promise.all([writeFile(join(out, "dry.wav"), wav([a.left, a.right])), writeFile(join(out, "now.wav"), wav([b.left, b.right])),
  writeFile(join(out, "send.wav"), wav([minus(c.left, a.left), minus(c.right, a.right)])),
  writeFile(join(out, "room.wav"), wav([minus(wet.left, bare.left).slice(CLICK_AT), minus(wet.right, bare.right).slice(CLICK_AT)])),
  writeFile(join(out, "other.wav"), wav([o.left, o.right])),
  writeFile(join(out, "other-room.wav"), wav([minus(otherWet.left, bare.left).slice(CLICK_AT), minus(otherWet.right, bare.right).slice(CLICK_AT)])),
  writeFile(join(out, "room.json"), JSON.stringify({ rooms, events: events.length, seconds: frames / SAMPLE_RATE }))]);
console.log(keep.join(" "), "events", events.length, "rooms", JSON.stringify(rooms));
