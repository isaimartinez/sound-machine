import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { compileSource, render } from "../src/engines/walzer.mjs";
import { instruments, withInstruments } from "../src/instruments.mjs";

const IMPORT = (name) => `import { ${name} } from "../../library/instruments.js";\n`;

// The approved scores with one track written with the instrument that came from it: [score, what it said, what it says now].
// The compiled score has to be the same one, event by event, so the audio is the same too.
const TWINS = {
  bass_sub: ["edm/drum-and-bass-2", `words.sound("sine").shape(0.25).adsr(0.004, 0.1, 0.9, 0.02).gate(0.92).gain(0.58)`, `bass_sub(words).gain(0.58)`],
  bass_tied: ["practice/round-9-a", `sung(notes.sound("sine").shape(0.25)).gain(1.2)`, `bass_tied(notes).gain(1.2)`],
  bass_ladder: ["practice/round-9-a", `sung(notes.transpose(12).sound("sawtooth").unison(3).detune(0.08).spread(0.1)).ftype("ladder").drive(1.5).hpf(75)`, `bass_ladder(notes.transpose(12))`],
  bass_lean: ["edm/piano-wall-full", `legato(bassLine.transpose(12).sound("sawtooth").unison(3).detune(0.09).spread(0.15)).ftype("ladder").drive(1.7).hpf(75)`, `bass_lean(bassLine.transpose(12))`],
  bass_roller: ["practice/round-9-b", `.sound("sawtooth").unison(2).detune(0.07).adsr(0.003, 0.11, 0.25, 0.04).gate(0.85).ftype("ladder").drive(2).hpf(90)
  .lpf(per([...same(400, 4), ...opening(700, 4200, 8)])).lpenv(2).lpdecay(0.09).lpsustain(0.1).gain(1.35).duck(0.6, 0.08).during("4-12");`,
  `; const rolling = bass_roller(roller).lpf(per([...same(400, 4), ...opening(700, 4200, 8)])).duck(0.6, 0.08).during("4-12");`, [`line, roller, wall`, `line, roller: rolling, wall`]],
  bass_reese: ["edm/drum-and-bass-2", `stack(
  words.transpose(12).sound("sawtooth").unison(3).detune(0.34).spread(0.4).ftype("ladder").drive(1.8).lpf(bite)
    .lpenv(1.4).lpdecay(0.1),
  words.transpose(12).sound("sine").fm("[3 6 2 8]*4").fmh(2).fmdecay(0.12).fmsustain(0.3).distort(1.2).lpf(4500).velocity(0.5),
).adsr(0.003, 0.1, 0.85, 0.02).gate(0.88).hpf(115).gain(0.85)`, `bass_reese(words.transpose(12))`],
  bass_talk: ["edm/future-bass-c-major", `const growl = stack(
  talk(roots.transpose(12).struct("<[~@10 x@2 x x x@2] [~@10 x x ~ x@3]>")).during(one),
  talk(roots.transpose(12).struct("<[~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ x x ~ x] [~ ~ ~ ~ ~ ~ ~ x ~ x ~ ~ x ~ x x]>")).during(two),`, `const growl = stack(
  bass_talk(roots.transpose(12).struct("<[~@10 x@2 x x x@2] [~@10 x x ~ x@3]>")).during(one),
  bass_talk(roots.transpose(12).struct("<[~ ~ ~ ~ ~ ~ ~ x ~ ~ ~ ~ x x ~ x] [~ ~ ~ ~ ~ ~ ~ x ~ x ~ ~ x ~ x x]>")).during(two),`],
  bass_gallop: ["edm/big-room-2", `const growl = growlTone(stack(`, `const growl = ((p) => bass_gallop(p).duck(0.5, 0.1))(stack(`],
  bass_drive: ["edm/festival-zither-long", `const running = (p) => p.sound("sawtooth").unison(3).detune(0.15).spread(0.3).ftype("ladder").drive(1.4).adsr(0.003, 0.1, 0.7, 0.03).gate(0.85).hpf(80);`,
    `const running = (p) => bass_drive(p);`, [`running(roots.transpose(12).struct("[~ x x x]*4")).lpf`, `roots.transpose(12).struct("[~ x x x]*4").sound("sawtooth").unison(3).detune(0.15).spread(0.3).ftype("ladder").drive(1.4).adsr(0.003, 0.1, 0.7, 0.03).gate(0.85).hpf(80).lpf`]],
  bass_answer: ["edm/festival-zither-long", `bend(at(per("~", { 19: [answers[0]], 23: [answers[1]], 39: [answers[1]], 43: [answers[2]] }), 2).sound("sawtooth").unison(3).detune(0.2)
  .spread(0.6), 5, 0.04).ftype("ladder").drive(1.8).adsr(0.002, 0.14, 0.6, 0.03).gate(0.85).hpf(110).lpf(2600).lpenv(1.5).lpdecay(0.1)
  .gain(1)`, `bass_answer(at(per("~", { 19: [answers[0]], 23: [answers[1]], 39: [answers[1]], 43: [answers[2]] }), 2))`],
  bass_fall: ["edm/piano-wall-full", `.sound("sine").shape(0.4)
  .penv(19).pattack(0.002).pdecay(0.7).psustain(0).adsr(0.01, 0.2, 0.9, 0.12).gain(0.75);`, `; const falling = bass_fall(slide);`, [`far, slide, muffled`, `far, slide: falling, muffled`]],
  lead_festival: ["edm/festival-zither-long", `bend(stack(
  tune.sound("supersaw").unison(7).detune(0.18).spread(1),
  tune.transpose(12).sound("supersaw").unison(5).detune(0.2).spread(1).velocity(0.4),
), 4, 0.045).adsr(0.002, 0.18, 0.72, 0.05).gate(0.9).distort(0.4).hpf(480).lpf(9500).gain(0.9)`, `lead_festival(tune)`],
  lead_square: ["edm/drum-and-bass-2", `stack(
  line.sound("supersaw").unison(5).detune(0.13).spread(0.6),
  line.transpose(-12).sound("square").velocity(0.55),
).adsr(0.002, 0.14, 0.6, 0.06).gate(0.9).distort(0.4).hpf(360).lpf(8500).gain(0.66)`, `lead_square(line)`],
  lead_bend: ["edm/future-bass-c-major", `stack(
  tune.transpose(12).sound("supersaw").unison(5).detune(0.16).spread(0.6),
  tune.sound("square").velocity(0.6),
).penv(-3).pattack(0.03).pdecay(0.01).psustain(1).adsr(0.002, 0.14, 0.75, 0.05).gate(0.92).distort(0.5)
  .hpf(420).lpf(10000).gain(0.5)`, `lead_bend(tune.transpose(12))`],
  lead_above: ["edm/festival-zither-long", `second.sound("supersaw").unison(3).detune(0.1).spread(0.9)
  .adsr(0.03, 0.2, 0.7, 0.2).hpf(500).lpf(7000).vib(5, 0.1).gain(0.42)`, `lead_above(second)`],
  lead_glide: ["edm/piano-wall-full", `.sound("sawtooth").unison(3).detune(0.12).spread(0.2))
  .adsr(0.06, 0.2, 0.85, 0.3).gate(1.02).hpf(260).lpf`, `).lpf`, [`deep(bent(at(`, `deep(lead_glide(at(`]],
  lead_soft: ["practice/round-9-a", `at(tune, 4).sound("triangle").unison(2).detune(0.07).adsr(0.05, 0.2, 0.85, 0.25).gate(0.98)`, `lead_soft(at(tune, 4))`],
  lead_halo: ["practice/round-9-a", `at(tune, 5).sound("sine").adsr(0.08, 0.2, 0.8, 0.4).gate(1).gain(0.14)`, `lead_halo(at(tune, 5))`],
  lead_hum: ["edm/festival-zither-long", `second.sound("triangle").adsr(0.08, 0.2, 0.8, 0.4).vib(5, 0.12).hpf(400).gain(0.13)`, `lead_hum(second)`],
  chord_wall: ["edm/festival-zither-long", `driven(chords.struct(\`<\${chopped}>\`)).during("16-24"), driven(chords.struct(\`<\${threes}>\`)).during("36-44"))
  .adsr(0.003, 0.2, 0.8, 0.04).gate(0.9).hpf(560).lpf(10000).gain(0.5)`, `arena(chord_wall(chords.struct(\`<\${chopped}>\`))).during("16-24"), arena(chord_wall(chords.struct(\`<\${threes}>\`))).during("36-44"))`],
  chord_haze: ["edm/festival-zither-long", `chords.sound("supersaw").unison(5).detune(0.3).spread(1).adsr(0.02, 0.2, 1, 0.05).hpf(1500).lpf(13000).gain(0.42)`, `chord_haze(chords)`],
  chord_pad: ["edm/festival-zither-long", `chords.sound("supersaw").unison(5).detune(0.16).spread(1).adsr(0.12, 0.3, 0.9, 0.3).hpf(220)`, `chord_pad(chords)`],
  chord_breath: ["edm/future-bass-c-major", `driven(chords.struct("<[~ x@7 ~@8] [~ x@7 ~@6 x x]>")).adsr(0.3, 0.05, 1, 0.012).gate(0.98)
  .vib(0.8, 0.08).lpf(900).lpenv(3).lpattack(0.34).lpdecay(0.1).lpsustain(1)`, `chord_breath(chords.struct("<[~ x@7 ~@8] [~ x@7 ~@6 x x]>"))`],
  chord_cuts: ["edm/future-bass-c-major", `driven(chords.struct("<[x ~ x ~ ~ x x ~ x ~ ~ x ~ ~ x ~] [x ~ x ~ ~ x x ~ x ~ ~ x ~ x x x]>"))
  .adsr(0.002, 0.08, 0.8, 0.012).gate(0.85).lpf(9000)`, `chord_cuts(chords.struct("<[x ~ x ~ ~ x x ~ x ~ ~ x ~ ~ x ~] [x ~ x ~ ~ x x ~ x ~ ~ x ~ x x x]>"))`],
  chord_jabs: ["edm/drum-and-bass-2", `chords.struct("<[~@6 x@2 ~@5 x ~@2] ~>").sound("supersaw").unison(7).detune(0.2).spread(1).distort(0.4)
  .adsr(0.003, 0.14, 0.3, 0.06).hpf(280).lpf(5000).gain(0.5)`, `chord_jabs(chords.struct("<[~@6 x@2 ~@5 x ~@2] ~>"))`],
  chord_bed: ["edm/piano-wall-full", `stack(
  chords.struct("x").sound("supersaw").unison(5).detune(0.14).spread(0.28),
  chords.struct("x").transpose(-12).sound("sawtooth").unison(3).detune(0.1).spread(0.12).velocity(0.6),
).adsr(0.25, 0.3, 1, 0.35).gate(1).hpf(180)`, `chord_bed(chords.struct("x"))`],
  chord_wave: ["practice/round-9-a", `chords.struct("x*16").sound("sawtooth").unison(5).detune(0.16).spread(0.9).adsr(0.012, 0.05, 1, 0.05).gate(1.05).hpf(260)`, `chord_wave(chords.struct("x*16"))`],
  chord_stabs: ["practice/round-9-a", `.sound("sawtooth").unison(3).detune(0.1).spread(0.6)
  .adsr(0.003, 0.13, 0.05, 0.08).gate(0.8).hpf(300).lpf`, `).lpf`, [`const stabs = deep(chords`, `const stabs = deep(chord_stabs(chords`]],
  bass_tuba: ["beds/playful", `const tuba = stack(
  note(\`<`, `const tuba = stack(
  bass_tuba(note(\`<`, [`[g1,g2]@2>\`)
    .sound("square").adsr(0.006, 0.16, 0.25, 0.05).lpf(480).lpenv(1).lpdecay(0.08).lpsustain(0).gain(1.15),`, `[g1,g2]@2>\`)),`]],
  bass_engine: ["beds/tense", `const engine = note("<c2 c2 c2 c2 g#1 g#1 a#1 a#1 c2 c2 c2 c2 f2 f2 c#2 c#2>").struct("x*16").sound("sawtooth").adsr(0.003, 0.08, 0.15, 0.03)`,
    `const engine = bass_engine(note("<c2 c2 c2 c2 g#1 g#1 a#1 a#1 c2 c2 c2 c2 f2 f2 c#2 c#2>").struct("x*16"))`],
  lead_cells: ["beds/technology", `const cells = clean(stack(`, `const cells = clean(lead_cells(stack(`, [`).sound("sine").fm(1.1).fmh(3).fmdecay(0.12).fmsustain(0.1).adsr(0.003, 0.22, 0, 0.08)).lpf(1400).gain(0.72)`, `))).lpf(1400).gain(0.72)`]],
  chord_calm: ["beds/calm", `const pad = hall(note(`, `const pad = hall(chord_calm(note(`, [`d#4,f4] ~>\`)
  .sound("supersaw").unison(3).detune(0.09).spread(1).adsr(0.9, 0.6, 0.85, 1.6).lpf`, `d#4,f4] ~>\`)).lpf`]],
  chord_glow: ["beds/calm", `const glow = hall(stack(`, `const glow = hall(chord_glow(stack(`, [`).sound("supersaw").unison(5).detune(0.14).spread(1).adsr(1.1, 0.5, 0.9, 1.6)).lpf(640).gain(0.31)`, `)))`]],
  chord_strings: ["beds/tense", `const strings = cave(note(`, `const strings = cave(chord_strings(note(`, [`.struct("<x*16!16 x x>").sound("supersaw").unison(5).detune(0.14).spread(1).adsr(0.02, 0.1, 0.7, 0.12))`, `.struct("<x*16!16 x x>")))`]],
};
const swap = (text, from, to) => { assert.equal(text.split(from).length, 2, `not once in the score: ${from.slice(0, 60)}`); return text.replace(from, () => to); };

for (const [name, [file, from, to, also]] of Object.entries(TWINS)) test(`${name} is the sound of the approved score`, async () => {
  const text = await readFile(new URL(`../scores/${file}.js`, import.meta.url), "utf8");
  let twin = swap(text, from, to);
  if (also) twin = swap(twin, ...also);
  assert.match(twin, new RegExp(`\\b${name}\\(`));
  const [before, after] = [await compileSource(text), await compileSource(IMPORT(name) + twin)];
  assert.deepEqual(after.score, before.score);
  assert.deepEqual(after.sources, before.sources);
});
test("every instrument that came from a score is compared with it", () => {
  assert.deepEqual(Object.entries(instruments()).filter(([, { from }]) => from).map(([name]) => name).sort(), Object.keys(TWINS).sort());
});

const PLAY = (name, notes = "[c3 e3 g3 e3]", more = "") => `${IMPORT(name)}import { note, song } from "walzerjs";\nexport default song({ bpm: 120, bars: 1, loop: false }, { a: ${name}(note("${notes}")${more}) });`;
test("the new instruments play, and give the same audio twice", async () => {
  for (const [name, { from }] of Object.entries(instruments())) if (!from) {
    const [one, two] = [await render(await compileSource(PLAY(name))), await render(await compileSource(PLAY(name)))];
    assert.deepEqual(one.left, two.left, name);
    assert.ok(one.left.some((v) => Math.abs(v) > 0.05), name);
  }
});
const hum = async (name, notes, more) => { const { left } = await render(await compileSource(PLAY(name, notes, more))); return (from, to) => { let sum = 0; for (let i = from * 48000; i < to * 48000; i++) sum += left[i] ** 2; return 10 * Math.log10(sum / (48000 * (to - from)) + 1e-12); }; };
const crossings = async (name, from) => { const { left } = await render(await compileSource(PLAY(name, "a3", ", 2").replace(/\)\) \}\);/, ")).lpf(20000) });"))); let count = 0; for (let i = from * 48000; i < (from + 0.2) * 48000; i++) if (left[i] < 0 && left[i + 1] >= 0) count++; return count; };
test("chord_hold keeps its level and is silent as soon as its note ends", async () => {
  const level = await hum("chord_hold", "[[a3,e4] ~]");
  assert.ok(Math.abs(level(0.1, 0.4) - level(0.6, 0.95)) < 4);
  assert.ok(level(1.02, 1.5) < -80);
});
test("chord_swell opens and then closes, in the seconds that it is told", async () => {
  const level = await hum("chord_swell", "[a3,c4,e4]", ", 0.5, 1");
  assert.ok(level(0.45, 0.6) > level(0, 0.1) + 6 && level(0.45, 0.6) > level(1.5, 1.7) + 6);
});
test("lead_rise goes up for as long as it is told", async () => {
  assert.ok(await crossings("lead_rise", 1.7) > 1.5 * await crossings("lead_rise", 0.4));
});
test("the echoes of lead_pluck_open come after the note, in bars", async () => {
  const level = await hum("lead_pluck_open", "[a4 ~ ~ ~]", ", 1/4");
  assert.ok(level(0.5, 0.6) > level(0.42, 0.49) + 3);
});
test("what a score writes after an instrument wins", async () => {
  const { score } = await compileSource(PLAY("bass_ladder").replace(`e3]"))`, `e3]")).lpf(333)`));
  assert.ok(score.events.every(({ p }) => p.cutoff === 333));
});
test("a score without instruments runs as it is, and a name that is not there is said", () => {
  assert.equal(withInstruments("const a = 1;"), "const a = 1;");
  assert.throws(() => withInstruments(IMPORT("bass_nothing")), /no instrument "bass_nothing"/);
  assert.equal(withInstruments(`a\n${IMPORT("bass_sub")}b`).split("\n")[2], "b");
});
