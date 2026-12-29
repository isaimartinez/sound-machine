// The eight tools of sm mcp, called as the server calls them, in a work folder of their own.
import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";


const work = await realpath(await mkdtemp(join(tmpdir(), "sm-mcp-")));
process.env.SM_WORK = work; // before anything reads src/folders.mjs
const { call, TOOLS, wrong } = await import("../src/mcp-tools.mjs"), { stopAll } = await import("../src/job.mjs"), { growthText } = await import("../src/part-levels.mjs");
const { ffmpegPaths, withPrograms } = await import("../src/programs.mjs"), { compileSource } = await import("../src/engines/walzer.mjs"), { declared } = await import("../src/engines/code.mjs");
after(async () => { stopAll(); await rm(work, { recursive: true }); });

const there = (path) => access(join(work, path)).then(() => true, () => false);
const ok = async (name, args, options) => { const { failed, text } = await call(name, args, options); assert.equal(failed, false, text); return text; };
const fails = async (name, args, pattern) => { const { failed, text } = await call(name, args); assert.equal(failed, true, text); assert.match(text, pattern); return text; };
const score = ({ title = "Small", lead = 0.5, more = "", kick = "kick_full*4" } = {}) => `// @sections intro 0-1, drop 1-2
// @stems drums kick, melody lead pad
import { note, song, sound } from "walzerjs";
${more}
const kick = sound("${kick}").gain(0.6);
const lead = note("e5 g5 b5 g5").sound("triangle").gain(${lead});
const pad = note("[e3,g3,b3]").sound("sawtooth").lpf(600).gain(0.3);
export default song({ title: "${title}", bpm: 120, bars: 2, seed: 1, loop: false, tail: 0.5, master: { gain: 1.2, ceiling: -3 } }, { kick, lead, pad });
`;

test("there are eight tools, and each one says what it takes", () => {
  assert.deepEqual(TOOLS.map(({ name }) => name), ["guide", "sounds", "save_score", "open_score", "render", "check", "view", "verdict"]);
  for (const { description, input } of TOOLS) assert.ok(description.length > 20 && input.additionalProperties === false);
});
test("wrong arguments are said, with the name of what is wrong", async () => {
  await fails("save_score", { song: "x" }, /"score" is missing/);
  await fails("render", { song: "x", version: "1" }, /"version" must be of type integer/);
  await fails("render", { song: "x", version: 0 }, /"version" must be 1 or more/);
  await fails("sounds", { role: "voice" }, /"role" must be one of kick/);
  await fails("view", { song: "x", versions: [1, "2"] }, /list of type integer/);
  await fails("guide", { constructor: 1 }, /There is no "constructor" here/);
  await fails("nothing", {}, /There is no tool/);
  assert.equal(wrong(TOOLS[0].input, {}), undefined);
});

describe("guide", () => {
  test("every score in it compiles as a stranger's, and says its sections and its stems", async () => {
    const text = await ok("guide", {}), scores = [...text.matchAll(/```js\n(.*?)```/gs)].map(([, code]) => code);
    assert.equal(scores.length, 2);
    for (const code of scores) assert.equal(declared(await compileSource(code)).type, "track");
    assert.ok(text.length < 16000, `${text.length} letters`);
  });
  test("what it says of the traps is true", async () => {
    await fails("save_score", { song: "trap", score: score({ more: 'const bad = note("c3").duck(0.95);' }) }, /duck/);
    const bars = async (part) => { const { score: made } = await compileSource(`import { note, song, stack } from "walzerjs";\nexport default song({ bpm: 120, bars: 8 }, { a: ${part} });`); return made.events.map(({ t }) => t / 2); };
    assert.deepEqual(await bars('stack(note("c3").during("0-2"), note("e3").during("4-6")).during("4-8")'), [4, 4, 5, 5, 6, 6, 7, 7]);
    const { score: held } = await compileSource('import { note, song } from "walzerjs";\nexport default song({ bpm: 120, bars: 4 }, { a: note("c3").during("0-0.5") });');
    assert.ok(held.events[0].d > 1.5);
  });
  test("it holds no quote of anybody and does not name the owner's songs", async () => {
    assert.doesNotMatch(await ok("guide", {}), /No Wall|No Words|No Lights|0xisai|\bowner\b|Carmen/i);
  });
});

describe("sounds", () => {
  test("only what an export accepts: twenty at most, no vowels and no effects", async () => {
    const { sounds } = JSON.parse(await readFile(new URL("../library/catalogue.json", import.meta.url), "utf8"));
    const open = new Set(sounds.filter(({ registered }) => registered).map(({ call: name }) => name.split(":")[0]));
    for (const role of TOOLS[1].input.properties.role.enum) {
      const lines = (await ok("sounds", { role })).split("\n").filter((line) => /^(sound|note|\w+_\w+)\(/.test(line));
      assert.ok(lines.length > 0 && lines.length <= 20, `${role}: ${lines.length}`);
      for (const line of lines) assert.ok(open.has(line.match(/sound\("([\w-]+)/)?.[1] ?? line.match(/^\w+/)[0]), line);
    }
    assert.match(await ok("sounds", { words: "vowel" }), /No registered sound/);
    assert.match(await ok("sounds", { words: "strand-snap" }), /No registered sound/);
  });
  test("by words, in English and in Spanish", async () => {
    assert.equal((await ok("sounds", { role: "hat", words: "short" })).replace(/"[^"]*"/g, ""), (await ok("sounds", { role: "hat", words: "corto" })).replace(/"[^"]*"/g, ""));
    assert.match(await ok("sounds", { words: "bombo largo" }), /^sound\("kick_long"\)/m);
    assert.match(await ok("sounds", { role: "bass" }), /import \{ bass_/);
  });
  test("all of them can be played as they are written there", async () => {
    const calls = [];
    for (const role of TOOLS[1].input.properties.role.enum) for (const line of (await ok("sounds", { role })).split("\n")) if (/^(sound|note|\w+_\w+)\(/.test(line)) calls.push(line.split("  [")[0].replace("…", "c3"));
    for (let from = 0; from < calls.length; from += 32) { // the most tracks that a score takes
      const some = calls.slice(from, from + 32), made = some.filter((one) => /^\w+_\w+\(/.test(one)).map((one) => one.match(/^\w+/)[0]);
      await compileSource(`import { note, song, sound } from "walzerjs";\n${made.length ? `import { ${made.join(", ")} } from "library/instruments.js";` : ""}\nexport default song({ bpm: 120, bars: 1 }, { ${some.map((one, i) => `t${i}: ${one}`).join(", ")} });`);
    }
  });
});

describe("saving, reading and verdicts", () => {
  test("each save is another version, also when two arrive at once, and none is written over", async () => {
    assert.match(await ok("save_score", { song: "small", score: score() }), /small v1 is saved.*2 bars.*3 tracks/);
    const both = await Promise.all([ok("save_score", { song: "small", score: score({ lead: 0.4 }) }), ok("save_score", { song: "small", score: score({ lead: 0.3 }) })]);
    assert.deepEqual(both.map((text) => text.match(/v(\d)/)[1]).sort(), ["2", "3"]);
    assert.deepEqual((await readdir(join(work, "scores/small"))).sort(), ["v1.js", "v2.js", "v3.js"]);
    assert.equal(await readFile(join(work, "scores/small/v1.js"), "utf8"), score());
    assert.match(await ok("open_score", { song: "small", version: 1 }), /v1\.js\n\/\/ @sections/);
  });
  test("what does not compile, or has no registered licence, is not saved and says why", async () => {
    await fails("save_score", { song: "bad", score: score({ kick: "kick_ful*4" }) }, /^Score has warnings:\nLine 5: there is no sound "kick_ful"\. The closest names: kick_full/);
    await fails("save_score", { song: "bad", score: score({ more: "const x = sound('bd').revreb(1);" }) }, /Line 4: .*revreb/);
    await fails("save_score", { song: "bad", score: score().replace("intro 0-1", "verse 0-1") }, /name must be one of intro, build, drop, break, outro/);
    await fails("save_score", { song: "bad", score: `// @type sfx\n${score()}` }, /Only songs are made here/);
    await fails("save_score", { song: "bad", score: score({ kick: "brakedrum:12*4" }) }, /These have no registered licence: "brakedrum:12"\. .*tool "sounds"/);
    await fails("save_score", { song: "bad", score: score({ more: 'const x = note("[c4 a5]").sound("glockenspiel");' }).replace("{ kick,", "{ x, kick,").replace("drums kick", "drums kick x") }, /: "glockenspiel" on C4 A5\. /);
    await fails("save_score", { song: "bad", score: " " }, /empty/);
    assert.equal(await there("scores/bad"), false);
  });
  test("every note of the acoustic instruments that sounds shows can be used", { timeout: 60000 }, async () => {
    const names = [...(await ok("sounds", { role: "acoustic" })).matchAll(/\.sound\("(\w+)"\)/g)].map(([, name]) => name), notes = Array.from({ length: 88 }, (_, i) => 21 + i);
    assert.ok(names.includes("grand"));
    for (const name of names) await ok("save_score", { song: "notes", score: score({ more: `const x = note("[${notes.join(" ")}]").sound("${name}");` }).replace("{ kick,", "{ x, kick,").replace("drums kick", "drums kick x") });
  });
  test("the five bad scores are stopped here too", async () => {
    for (const name of ["reads-home", "uses-network", "starts-command", "reads-environment", "never-ends"])
      await fails("save_score", { song: "bad", score: (await readFile(new URL(`broken-isolation/${name}.js`, import.meta.url), "utf8")).replace("SERVER_URL", "http://127.0.0.1:9/") }, /The score (tries to|did not finish)/);
    assert.equal(await there("scores/bad"), false);
  });
  test("no name leads outside the work folder, and no link does", async () => {
    for (const song of ["../out", "a/b", "", "UPPER", ".", "a".repeat(61)]) for (const name of ["save_score", "open_score", "render", "check", "view", "verdict"]) {
      if (name === "open_score" && song === "") continue; // the same as no song: the list
      await fails(name, { song, ...(name === "save_score" && { score: score() }), ...(name === "verdict" && { said: "x" }) }, /lowercase words/);
    }
    const other = await realpath(await mkdtemp(join(tmpdir(), "sm-other-")));
    try {
      await mkdir(join(work, "scores"), { recursive: true });
      await symlink(other, join(work, "scores/linked"));
      await fails("save_score", { song: "linked", score: score() }, /Refusing to write outside the work folder/);
      await writeFile(join(other, "v1.js"), score());
      await fails("open_score", { song: "linked", version: 1 }, /Refusing to run a score outside/);
      assert.deepEqual(await readdir(other), ["v1.js"]);
    } finally {
      await rm(join(work, "scores/linked"));
      await rm(other, { recursive: true });
    }
  });
  test("a verdict is kept word for word, and the lists show it", async () => {
    await ok("save_score", { song: "said", score: score() });
    await ok("verdict", { song: "said", version: 1, said: 'Me gusta, pero "algo" falta\ny ya' });
    assert.match(await ok("open_score", { song: "said" }), /^v1: not rendered\. The user said: "Me gusta, pero "algo" falta\ny ya"$/);
    assert.match(await ok("open_score", {}), /^said: 1 version, the last is v1\. Last verdict, of v1: "Me gusta/m);
    await fails("verdict", { song: "said", version: 7, said: "x" }, /has no version 7. It has v1/);
    await fails("verdict", { song: "never", said: "x" }, /There is no song "never"/);
  });
});

test("a drop that does not grow, or that is quiet, is said, and one like those of the approved songs is not", () => {
  const song = (...lufs) => growthText(["build", "drop", "drop"].map((name, i) => ({ name, bars: `${i}-${i + 1}`, lufs: lufs[i] })));
  assert.doesNotMatch(song(-15.1, -12.8, -12.8), /\n/);
  assert.match(song(-13.8, -13.6, -13.6), /HARDLY GROWS: 1-2 is 0\.2 dB over the build\./);
  assert.match(song(-18, -14.4, -13), /Quiet drop: 1-2\./);
  assert.doesNotMatch(song(null, -13, -13), /\n/);
});

describe("audio", { concurrency: 1 }, () => {
  before(async () => { await ok("save_score", { song: "loud", score: score() }); await ok("save_score", { song: "loud", score: score({ title: "Other", lead: 0.004 }) }); });
  test("a job that is cancelled leaves nothing, and the next one works", async () => {
    const stop = new AbortController(), job = call("render", { song: "loud", version: 1 }, { signal: stop.signal });
    while (!(await readdir(join(work, ".cache")).catch(() => [])).some((name) => name.startsWith("job-"))) await new Promise((resolve) => setTimeout(resolve, 5));
    const waiting = call("render", { song: "loud", version: 2 }, { signal: stop.signal });
    stop.abort();
    await Promise.all([assert.rejects(job, { name: "AbortError" }), assert.rejects(waiting, { name: "AbortError" })]);
    assert.deepEqual(await readdir(join(work, ".cache")), []);
    assert.deepEqual(await readdir(join(work, "out/loud")), []);
  });
  test("render gives a folder for each version, and does not make it twice", async () => {
    assert.match(await ok("render", { song: "loud", version: 1 }), /loud v1: 4\.5 s, -\d.* LUFS/);
    assert.match(await ok("render", { song: "loud", version: 1 }), /was already rendered/);
    assert.match(await ok("render", { song: "loud" }), /loud v2: /);
    assert.deepEqual((await readdir(join(work, "out/loud"))).sort(), ["v1", "v2"]);
    assert.equal(JSON.parse(await readFile(join(work, "out/loud/v1/report.json"), "utf8")).score.file, "scores/loud/v1.js");
  });
  test("check says what fails, how loud each part is, and when the melody is covered", async () => {
    const [good, covered] = [await ok("check", { song: "loud", version: 1 }), await ok("check", { song: "loud" })];
    assert.match(good, /no technical faults in \d+ checks/);
    assert.match(good, /Loudness of each section, in LUFS: intro 0-1: -\d+\.\d; drop 1-2: -\d/);
    assert.match(good, /Melody \(lead\).*\nNothing covers it\./);
    assert.match(covered, /COVERED in intro 0-1, drop 1-2/);
    assert.match(covered, /only the user's ear does/);
    await fails("check", { song: "loud", melody: ["flute"] }, /no track "flute"\. It has kick, lead, pad/);
    await fails("check", { song: "said" }, /not rendered yet/);
    assert.deepEqual(await readdir(join(work, ".cache")), []);
  });
  test("a short fill at the end of a section is not taken for a silent part", async () => {
    await ok("save_score", { song: "fill", score: score({ more: 'const x = sound("<[~ ~ ~ [snare_dry snare_dry]] ~>");' }).replace("{ kick,", "{ x, kick,").replace("drums kick", "drums kick x") });
    await ok("render", { song: "fill" });
    assert.match(await ok("check", { song: "fill" }), /^x +-\d+ +-$/m);
  });
  test("view makes one page with both versions, and answers its path and never its contents", async () => {
    const text = await ok("view", { song: "loud", versions: [1, 2] }), html = await readFile(join(work, "out/view/loud/v1-v2.html"), "utf8");
    assert.ok(text.startsWith(join(work, "out/view/loud/v1-v2.html")) && text.length < 700);
    assert.match(html, /"label":"v1".*"label":"v2"/s);
    await fails("view", { song: "loud", versions: [3] }, /has no version 3/);
  });
  test("a version that somebody changed by hand is not taken for the one of its audio", async () => {
    await writeFile(join(work, "scores/loud/v2.js"), score({ title: "Changed" }));
    await fails("render", { song: "loud", version: 2 }, /changed after it was rendered/);
  });
});

test("ffmpeg is found without a PATH, and an error says how to install it", async () => {
  const { ffmpeg } = ffmpegPaths();
  assert.ok(withPrograms({ PATH: "/nowhere", SM_FFMPEG: join(ffmpeg, "..") }).PATH.startsWith(join(ffmpeg, "..")));
  assert.throws(() => ffmpegPaths({ PATH: "/nowhere" }, []), /ffmpeg and ffprobe are not installed.*brew install ffmpeg/);
  assert.equal(ffmpegPaths({}, [join(ffmpeg, "..")]).ffmpeg, ffmpeg);

});
