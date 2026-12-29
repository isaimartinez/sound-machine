// Builds and checks beats.json, the file that tells a video when things happen in an audio.
// The format is described in docs/beats-schema.md; keep the two in step.

export const VERSION = 1;
const SECTIONS = ["intro", "build", "drop", "break", "outro"];
const SAME_HIT_MS = 20; // closer than this, two drum sounds are layers of one hit

// Which sounds of a score count as a kick and as a snare or clap: recordings by id, synths by name.
const KICK = /^(library\/kick\/|uzu\/bd|sp-bd-|kick$)/;
const SNARE = /^(library\/(snare|clap)\/|uzu\/(sd|cp)\/|sp-sn-|sp-drum-snare|vcsl\/handclap|(snare|clap)$)/;

/** Seconds to whole milliseconds. Going through microseconds makes x.5 ms always round up. */
const ms = (seconds) => Math.round(Math.round(seconds * 1e6) / 1000);
const sorted = (times) => [...new Set(times)].sort((a, b) => a - b);
/** Sorted hits, with the layers of one hit joined at the earliest. */
const joined = (hits) => hits.sort((a, b) => a.time - b.time).reduce((kept, hit) => {
  if (!kept.length || hit.time - kept.at(-1).time >= SAME_HIT_MS) kept.push(hit);
  else kept.at(-1).events.push(...hit.events);
  return kept;
}, []);

/** Every kick and every snare or clap of a compiled score: { time (ms), t (seconds), events (indexes) }. */
export function scoreHits({ events }) {
  const hits = (sound) => joined(events.flatMap(({ t, p = {}, src }, i) =>
    p.gain !== 0 && p.velocity !== 0 && p.postgain !== 0 && sound.test(src.sample ?? src.wave ?? "") ? [{ time: ms(t), t, events: [i] }] : []));
  return { kick: hits(KICK), snare: hits(SNARE) };
}

/** Builds beats.json from what `compile()` returns for a score with a `// @sections` comment. */
export function buildBeats({ program, score }) {
  const barSeconds = 240 / program.bpm; // a bar of a score is always four beats
  const every = (step) => Array.from({ length: Math.ceil(score.seconds / step - 1e-6) }, (_, i) => ms(i * step));
  const duration = ms(score.seconds + (score.loop ? 0 : score.tail ?? 0));
  const sections = declaredSections(program.source, score.cycles).map(({ name, from, to }) =>
    ({ name, start: ms(from * barSeconds), end: to === score.cycles ? duration : ms(to * barSeconds) }));
  const changes = declaredChanges(program.source, score.cycles).map((bar) => ms(bar * barSeconds));
  const hits = scoreHits(score);
  return checked({
    version: VERSION, source: "score", unit: "ms", duration, bpm: program.bpm,
    bars: every(barSeconds), beats: every(barSeconds / 4), sections,
    changes: sorted([...sections.slice(1).map((s) => s.start), ...changes]),
    hits: { kick: hits.kick.map((hit) => hit.time), snare: hits.snare.map((hit) => hit.time) },
  });
}

/** Builds beats.json for a bed, whose parts are already placed in time. Everything comes in seconds. */
export function timedBeats({ bpm, duration, bars, beats, sections, changes, hits }) {
  const drum = (name) => hits[name].map((hit) => hit.time);
  return checked({
    version: VERSION, source: "score", unit: "ms", duration: ms(duration), bpm, bars: bars.map(ms), beats: beats.map(ms),
    sections: sections.map(({ name, start, end }) => ({ name, start: ms(start), end: ms(end) })),
    changes: sorted(changes.map(ms)), hits: { kick: drum("kick"), snare: drum("snare") },
  });
}

/**
 * Builds beats.json from hits detected in audio, in seconds. `grid` is the steady tempo found in it, as
 * { bpm, firstBar }, when there is one. What was not measured is null.
 */
export function fromDetectedHits({ kick, snare }, durationSeconds, grid) {
  const duration = ms(durationSeconds);
  // A detector can place a hit at the very start slightly before zero.
  const hits = (times) => joined(times.map((t) => ({ time: ms(Math.max(t, 0)), events: [] }))).map((hit) => hit.time);
  let bars = null, beats = null;
  if (grid) {
    const beat = 60 / grid.bpm, first = Math.max(0, grid.firstBar), before = Math.floor(first / beat); // beats before the first bar line
    beats = Array.from({ length: Math.ceil(durationSeconds / beat) + 1 }, (_, i) => ms(first + (i - before) * beat)).filter((t) => t < duration);
    bars = beats.filter((_, i) => (i - before) % 4 === 0);
  }
  return checked({
    version: VERSION, source: "estimated", unit: "ms", duration, bpm: grid?.bpm ?? null,
    bars, beats, sections: null, changes: null, hits: { kick: hits(kick), snare: hits(snare) },
  });
}

function checked(beats) {
  const errors = validateBeats(beats);
  if (errors.length) throw new Error(`beats.json would be invalid:\n${errors.join("\n")}`);
  return beats;
}

/** The text after `// @name` in a score. Undefined when absent. */
export function declaration(source = "", name) {
  const found = [...source.matchAll(new RegExp(`^[ \\t]*//[ \\t]*@${name}\\b(.*)$`, "gm"))];
  if (found.length > 1) throw new Error(`The score has ${found.length} @${name} comments; write one.`);
  return found[0]?.[1].trim();
}

/** The sections a score declares, in bars: { name, from, to }. */
export function declaredSections(source, bars) {
  const text = declaration(source, "sections");
  if (text === undefined)
    throw new Error('The score does not say its sections. Add a comment such as "// @sections intro 0-4, drop 4-12".');
  const sections = text.split(",").map((entry) => {
    const [, name, from, to] = entry.trim().match(/^(\w+)\s+(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/) ?? [];
    if (!name) throw new Error(`@sections: cannot read "${entry.trim()}"; write a name and bars, such as "drop 4-12".`);
    return { name, from: Number(from), to: Number(to) };
  });
  let end = 0;
  for (const { name, from, to } of sections) {
    if (from !== end) throw new Error(`@sections: "${name}" starts at bar ${from}, but it must start at bar ${end}.`);
    if (to <= from) throw new Error(`@sections: "${name}" must end after bar ${from}.`);
    end = to;
  }
  if (end !== bars) throw new Error(`@sections: they end at bar ${end}, but the song ends at bar ${bars}.`);
  return sections;
}

function declaredChanges(source, bars) {
  const text = declaration(source, "changes");
  if (text === undefined) return [];
  return text.split(",").map((entry) => {
    const bar = /^\s*\d+(\.\d+)?\s*$/.test(entry) ? Number(entry) : NaN;
    if (!(bar > 0 && bar < bars))
      throw new Error(`@changes: "${entry.trim()}" must be a bar number after 0 and before ${bars}.`);
    return bar;
  });
}

/** Every problem found in a parsed beats.json, one sentence each. Empty means valid. */
export function validateBeats(data) {
  if (data === null || typeof data !== "object" || Array.isArray(data)) return ["The file must hold a JSON object."];
  if (data.version === undefined) return ["version is missing."];
  if (data.version !== VERSION)
    return [`version ${JSON.stringify(data.version)} is not supported; this reader knows version ${VERSION}.`];

  const errors = [];
  const { source, unit, duration, bpm, bars, beats, sections, changes, hits } = data;
  if (!["score", "estimated"].includes(source))
    errors.push(`source must be "score" or "estimated", not ${JSON.stringify(source)}.`);
  if (unit !== "ms") errors.push(`unit must be "ms", not ${JSON.stringify(unit)}.`);

  const wrongTime = (value) => {
    if (typeof value !== "number" || !Number.isFinite(value)) return `is ${JSON.stringify(value)}, not a number`;
    if (!Number.isInteger(value)) return `is ${value}, not a whole number of milliseconds (is it in seconds?)`;
    if (value < 0) return `is ${value}, before the start of the audio`;
  };
  const badDuration = wrongTime(duration) ?? (duration === 0 ? "is 0" : undefined);
  if (badDuration) errors.push(`duration ${badDuration}.`);
  const end = badDuration ? Infinity : duration;

  /** True when `value` was measured. Null means "not measured", which only an estimate may say. */
  const known = (name, value) => {
    if (value === undefined) errors.push(`${name} is missing.`);
    else if (value === null && source !== "estimated") errors.push(`${name} is null; only an estimated file may leave it unknown.`);
    return value !== undefined && value !== null;
  };
  /** Checks a list of times; true when it can be used in later checks. */
  const times = (name, list, gap = 1) => {
    if (!Array.isArray(list)) return void errors.push(`${name} must be a list of times.`);
    for (const [i, t] of list.entries()) {
      const wrong = wrongTime(t) ?? (t >= end ? `is ${t}, at or past the end of the audio (${end})` : undefined);
      if (wrong) return void errors.push(`${name}[${i}] ${wrong}.`);
      if (i && t < list[i - 1]) return void errors.push(`${name} is not sorted: ${t} comes after ${list[i - 1]}.`);
      if (i && t === list[i - 1]) return void errors.push(`${name} repeats ${t}.`);
      if (i && t - list[i - 1] < gap)
        return void errors.push(`${name} has ${list[i - 1]} and ${t}, less than ${gap} ms apart: one hit listed twice, or times in seconds.`);
    }
    return true;
  };
  const within = (name, list, whole, wholeName) => {
    const set = new Set(whole);
    const stray = list.find((t) => !set.has(t));
    if (stray !== undefined) errors.push(`${name} has ${stray}, which is not in ${wholeName}.`);
  };

  const bpmKnown = known("bpm", bpm);
  const bpmOk = bpmKnown && Number.isFinite(bpm) && bpm > 0;
  if (bpmKnown && !bpmOk) errors.push(`bpm must be a number above 0, not ${JSON.stringify(bpm)}.`);
  const barsOk = known("bars", bars) && times("bars", bars);
  const beatsOk = known("beats", beats) && times("beats", beats);
  if (barsOk && beatsOk) within("bars", bars, beats, "beats");
  if (beatsOk && bpmOk && source === "score") {
    // Each beat is rounded on its own, so it can be half a millisecond from the exact grid.
    const i = beats.findIndex((t, i) => Math.abs(t - beats[0] - (i * 60000) / bpm) > 1.001);
    if (i > 0) errors.push(`beats[${i}] is ${beats[i]}, which does not fit ${bpm} bpm.`);
  }

  const sectionsOk = known("sections", sections) && checkSections(sections, end, wrongTime, errors);
  const changesOk = known("changes", changes) && times("changes", changes);
  if (sectionsOk && changesOk)
    within("sections", sections.slice(1).map((s) => s.start), changes, "changes");

  if (hits === null || typeof hits !== "object") errors.push("hits must hold the lists kick and snare.");
  else for (const name of ["kick", "snare"]) times(`hits.${name}`, hits[name], SAME_HIT_MS);
  return errors;
}

function checkSections(sections, end, wrongTime, errors) {
  if (!Array.isArray(sections) || !sections.length) return void errors.push("sections must be a list with at least one section.");
  let last = 0;
  for (const [i, section] of sections.entries()) {
    const at = `sections[${i}]`;
    if (!SECTIONS.includes(section?.name))
      return void errors.push(`${at}.name must be one of ${SECTIONS.join(", ")}, not ${JSON.stringify(section?.name)}.`);
    for (const key of ["start", "end"]) {
      const wrong = wrongTime(section[key]);
      if (wrong) return void errors.push(`${at}.${key} ${wrong}.`);
    }
    const label = `${at} (${section.name})`;
    if (section.end <= section.start) return void errors.push(`${label} ends at ${section.end}, not after its start ${section.start}.`);
    if (section.start < last) return void errors.push(`${label} overlaps the one before: it starts at ${section.start}, before ${last}.`);
    if (section.start > last) return void errors.push(`${label} leaves a gap: it starts at ${section.start}, not at ${last}.`);
    last = section.end;
  }
  if (end !== Infinity && last !== end) return void errors.push(`sections end at ${last}, but the audio ends at ${end}.`);
  return true;
}
