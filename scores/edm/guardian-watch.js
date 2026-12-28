// Fifteen seconds for a silent video: a guardian covered in fibre, watched by something that scans it. A
// line crosses it and turns it into bare mesh. It loops.
// The character: surveillance, mystery, data. No tune, no claps, no drop to dance to. A cold choir and a low
// drone hold still; a muffled sequence opens little by little; a sonar pings; telemetry chatters. Twice the
// signal is lost, dead silent but for the sonar, and comes back as bursts of broken bass while the line moves.
// Felt at 120 bpm around C, with D flat and G flat rubbing against it. The cuts of the picture, at 3, 6, 9.5
// and 12 seconds, are not whole bars of 4/4, so one bar here is ONE SECOND and "bpm: 240" counts eighths.
// Each time the line passes a point of the body, one tone sounds, on the side of the picture where it is.
// @sections intro 0-3, build 3-6, drop 6-9.5, break 9.5-12, drop 12-14.25, outro 14.25-15
// @changes 5.5, 11.5
// @stems drums clock boom rise wind, bass drone burst, melody choir pulse sonar data scan broken
import { note, saw, seq, song, sound, stack } from "walzerjs";

const SECONDS = 15;
// One pattern for the whole piece from a list of [second, length, value]. It counts 120ths of a second: a
// sixteenth is 15 of them, a frame of the video is 5. Long notes need a coarser count: no step holds over 256
const place = (list, ticks = 120) => {
  const cells = [];
  let now = 0;
  const wait = (until) => { for (; now < until; now += Math.min(256, until - now)) cells.push(`~@${Math.min(256, until - now)}`); };
  for (const [second, length, value] of list) {
    const from = Math.round(second * ticks), to = Math.min(SECONDS * ticks, Math.max(from + 1, Math.round((second + length) * ticks)));
    if (from < now) continue;
    wait(from);
    cells.push(`${value}@${to - from}`);
    now = to;
  }
  wait(SECONDS * ticks);
  return `[${cells.join(" ")}]`;
};
const notes = (list, ticks) => note(place(list, ticks)).slow(SECONDS);
const values = (list) => seq(place(list)).slow(SECONDS);
const film = (value) => saw.slow(SECONDS).map((t) => value(t * SECONDS)); // read whenever a note starts
const count = (from, to, by) => Array.from({ length: Math.round((to - from) / by) }, (_, i) => from + i * by);
// Straight lines between [second, value] points
const path = (points) => (s) => {
  const i = Math.max(1, points.findIndex(([at]) => at >= s)), [a, x] = points[i - 1], [b, y] = points[i];
  return x + (y - x) * Math.min(1, Math.max(0, (s - a) / (b - a)));
};
// The same dice on every render
let dice = 20261227;
const chance = () => { dice = (dice * 1103515245 + 12345) % 2147483648; return dice / 2147483648; };

// The line in the video, from its own code: [starts, stops, from, to], in seconds and metres. It eases in and out
const passes = [[146 / 24, 220 / 24, 1.15, 0], [230 / 24, 282 / 24, 0, -0.34], [289 / 24, 342 / 24, -1, 1.15]];
const ease = (t) => t * t * (3 - 2 * t);
const when = (share) => {
  let low = 0, high = 1;
  for (let i = 0; i < 40; i++) ease((low + high) / 2) < share ? (low = (low + high) / 2) : (high = (low + high) / 2);
  return low;
};
const points = [24, 12, 30].flatMap((total, pass) => {
  const [starts, stops, from, to] = passes[pass];
  return Array.from({ length: total }, (_, i) => {
    const share = (i + 0.5) / total, t = when(share);
    return { second: starts + t * (stops - starts), x: from + (to - from) * share, i, pass };
  });
});

// The signal is lost here; only the sonar and what it leaves in the air go on
const LOST = [[5.5, 6], [11.5, 12]];
const alive = (s) => !LOST.some(([from, to]) => s >= from - 1e-6 && s < to - 1e-6);
// The bursts: [second, length, force, note]. The long ones end exactly when the line stops
const BURSTS = [[6, 0.5, 0.9, 36], [6.75, 0.25, 0.7, 36], [7, 0.25, 0.75, 42], [7.5, 0.375, 0.95, 37], [8, 55 / 48, 1, 36],
  [12, 0.5, 0.95, 36], [12.5, 0.25, 0.8, 37], [12.75, 0.125, 0.8, 36], [13, 0.125, 0.85, 43], [13.125, 0.125, 0.8, 42], [13.25, 0.125, 0.9, 37], [13.5, 0.75, 1, 36]];
const cave = (p) => p.bus(2).roomsize(3.8).roomlp(4000).roompredelay(0.02);

// What holds still. Each stretch ends dead at the silence
const stretches = [[0, 5.5], [6, 5.5], [12, 3]];
const still = (p, by = 0.75) => p.duck(by, 0.45, "boom");
const drone = still(stack(
  notes(stretches.map(([s, l]) => [s, l, 36]), 8).sound("sine").gain(0.22),
  notes(stretches.map(([s, l]) => [s, l, 48]), 8).sound("sine").gain(0.125),
  notes(stretches.map(([s, l]) => [s, l, 55]), 8).sound("sine").gain(0.06),
  notes(stretches.map(([s, l]) => [s, l, 60]), 8).sound("sine").gain(0.043),
).adsr(0.05, 0.1, 1, 0.05).shape(0.25).tremolo(0.4).tremolodepth(0.25));
const chords = [[0, 3, "[48,51,61]"], [3, 2.5, "[47,54,60]"], [6, 3.5, "[44,51,62]"], [9.5, 2, "[47,54,60]"], [12, 3, "[48,51,61]"]];
const throat = (at, q, gain) => notes(chords, 8).sound("sawtooth").unison(6).detune(0.2).spread(1).bpf(at).bpq(q).gain(gain);
const choir = still(stack(throat(420, 2.6, 0.58), throat(900, 3.4, 0.45), throat(2500, 3.5, 0.24)).adsr(0.35, 0.1, 1, 0.05).vib(0.6, 0.06).lpf(2600));
const wind = still(sound("pink*24").gate(1.6).adsr(0.02, 0.02, 1, 0.03).bpf(film((s) => 620 + 260 * Math.sin((2 * Math.PI * s) / 7.5))).bpq(0.8)
  .pan(film((s) => 0.5 + 0.25 * Math.sin((2 * Math.PI * s) / 5))).gain(film((s) => (alive(s) ? 0.16 : 0))));

// The sequence: closed at first, open before each silence, closed again for the loop
const STEPS = [36, 0, 36, 43, 0, 37, 36, 0, 48, 36, 42, 0, 36, 37, 0, 49];
const opening = path([[0, 0], [3, 0.3], [5.5, 0.85], [6, 0.5], [9.5, 0.25], [11.5, 1], [12, 0.6], [14.25, 0.3], [15, 0]]);
const run = count(0, SECONDS, 0.125).map((s, k) => [s, 0.125, STEPS[k % 16]]).filter(([, , n]) => n);
const echo = (steps) => run.map(([s, l, n]) => [(s + steps * 0.125) % SECONDS, l, n]).filter(([s]) => alive(s)).sort(([a], [b]) => a - b);
const pulse = still(stack(
  notes(echo(0)).velocity(film((s) => (Math.abs((s * 2) % 1) < 0.05 ? 1 : 0.7))),
  notes(echo(3)).velocity(0.6).pan(0.95).lpf(1500), notes(echo(6)).velocity(0.42).pan(0.05).lpf(1200),
).sound("sawtooth").adsr(0.001, 0.2, 0, 0.02).lpf(film((s) => 260 * 2 ** (opening(s) * 3.2))).gain(0.5));

// Sonar: one tone, a half step higher when the signal is lost and when the line goes out
const PINGS = [[0, 84], [3, 84], [5.625, 85], [9.5, 84], [11.625, 85], [14.25, 85]];
const sonar = cave(stack(
  notes(PINGS.map(([s, n]) => [s, 0.1, n])).sound("sine").adsr(0.002, 1.5, 0, 0.6).gate(9).gain(0.3),
  notes(PINGS.map(([s, n]) => [s, 0.1, n + 12])).sound("sine").adsr(0.002, 0.4, 0, 0.2).gate(4).gain(0.09),
)).room(0.55);

// Telemetry: chatter on a grid of thirty-seconds, and one tone for each point the line passes
const TONES = [84, 91, 97, 101, 103];
const busy = path([[0, 0.12], [3, 0.25], [5.5, 0.6], [6, 0.25], [9.5, 0.55], [11.5, 0.85], [12, 0.3], [14.25, 0.3], [15, 0.1]]);
const chatter = count(0, SECONDS, 0.0625).filter((s) => chance() < busy(s) && alive(s)).map((s) => [s, 0.0625, TONES[Math.floor(chance() * 5)]]);
const blip = (p) => p.sound("sine").fm(1.5).fmh(1.5).adsr(0.001, 0.035, 0, 0.01);
const data = blip(notes(chatter)).velocity(values(chatter.map(([s, l]) => [s, l, (0.35 + 0.65 * chance()).toFixed(2)])))
  .pan(values(chatter.map(([s, l]) => [s, l, (0.05 + 0.9 * chance()).toFixed(2)]))).gain(0.62);
const passed = points.filter(({ second }) => alive(second));
const side = (x) => (0.5 + 0.4 * Math.max(-1, Math.min(1, x))).toFixed(3);
const scan = notes(passed.map(({ second, i, pass }) => [second, 0.025, [96, 84, 91][pass] + [0, 1, 6][i % 3]])).sound("sine").fm(1.2).fmh(2.01).adsr(0.001, 0.09, 0, 0.02).gate(4)
  .pan(values(passed.map(({ second, x }) => [second, 0.025, side(x)]))).gain(0.24);

// The bursts: bass chopped 16 times a second and pushed until it breaks, and over it data that cannot be read
const chop = BURSTS.flatMap(([s, l, f, n]) => count(0, Math.round(l * 16) / 16, 0.0625).map((d) => ({ s: s + d, l: 0.0625, f: f * (1 - 0.45 * (d / l)), n, first: d === 0 })));
const force = values(chop.map(({ s, l, f }) => [s, l, f.toFixed(2)]));
const burst = stack(
  notes(chop.map(({ s, l, n }) => [s, l, n])).sound("sine").shape(0.6).gain(0.5),
  notes(chop.map(({ s, l, n }) => [s, l, n + 12])).sound("sawtooth").distort(1.2).lpf(1900).gain(0.2),
).adsr(0.002, 0.05, 0.75, 0.012).gate(0.72).velocity(force);
const torn = BURSTS.flatMap(([s, l, f]) => count(0, l, 1 / 30).filter((d) => d + 1 / 30 <= l + 1e-6).map((d) => [s + d, 1 / 30, [72, 73, 79, 84, 85][Math.floor(chance() * 5)], f * (1 - 0.45 * (d / l))]));
const broken = stack(
  notes(torn).sound("square").crush(4).pan(0.35).gain(0.36),
  sound(place(torn.map(([s, l]) => [s, l, "white"]))).slow(SECONDS).crush(3).coarse(7).pan(0.65).gain(0.8),
).adsr(0.001, 0.02, 0.8, 0.004).velocity(values(torn.map(([s, l, , f]) => [s, l, f.toFixed(2)]))).hpf(1000).lpf(5200);
// Far, heavy hits under every burst; the other tracks make way for them
const boom = cave(stack(
  notes(BURSTS.map(([s, l]) => [s, Math.min(l, 0.125), 31])).sound("sine").penv(15).pattack(0.001).pdecay(0.07).psustain(0).adsr(0.001, 0.9, 0, 0.2).gate(4).shape(0.45).gain(0.42),
  sound(place(BURSTS.map(([s]) => [s, 0.1, "pink"]))).slow(SECONDS).adsr(0.001, 0.12, 0, 0.02).lpf(700).gain(0.4),
).velocity(values(BURSTS.map(([s, l, f]) => [s, Math.min(l, 0.125), (l >= 0.25 ? f : f * 0.6).toFixed(2)])))).room(0.12);

const clock = sound(place(count(0, SECONDS, 0.5).filter(alive).map((s) => [s, 0.03, "white"]))).slow(SECONDS).adsr(0.001, 0.014, 0, 0.004)
  .bpf(5000).bpq(0.7).velocity(film((s) => ((s % 2) < 0.05 ? 1 : 0.66))).pan(0.57).gain(1.1);
const swell = (s) => LOST.reduce((sum, [end]) => sum + (s >= end - 1.75 && s < end ? ((s - end + 1.75) / 1.75) ** 3 : 0), 0);
const rise = sound("white*24").gate(1.6).adsr(0.015, 0.01, 1, 0.02).bpf(2600).bpq(0.6).gain(film((s) => 1.2 * swell(s)));

export default song({
  title: "Guardian watch", bpm: 240, bars: SECONDS, seed: 77,
  master: { gain: 1.25, ceiling: -2.8, compressor: { threshold: -10, ratio: 2.5, attack: 0.012, release: 0.12 } },
}, { clock, boom, rise, wind, drone, burst, choir, pulse, sonar, data, scan, broken });
