// The arithmetic of the page made by sm view: no drawing and no sound. It is copied into the page, and the
// tests import it, so that both use the same code. Times are in seconds unless they say otherwise.

export const clock = (t) => {
  const hundredths = Math.round(t * 100);
  return `${Math.floor(hundredths / 6000)}:${((hundredths % 6000) / 100).toFixed(2).padStart(5, "0")}`;
};

/** Bar and beat, both counted from 1. Halfway between the beats 2 and 3 is 2.5. What comes before the first bar line is bar 0. */
export function placeOf(t, bar) {
  const beats = Math.round((t / bar) * 400) / 100; // in hundredths of a beat, which also hides rounding
  return { bar: Math.floor(beats / 4) + 1, beat: Math.round((((beats % 4) + 4) % 4) * 100) / 100 + 1 };
}
/** `first` is where bar 1 starts, in a song that did not start on it. A song is `loose` when its bars could not be found: nothing is said then. */
export const placeText = (t, { bar, first = 0, loose }) => {
  if (loose) return "";
  const place = placeOf(t - first, bar);
  return `bar ${place.bar}, beat ${+place.beat.toFixed(2)}`;
};

/** The stretch that a drag from `a` to `b` marks, in bars from 0: every step of the grid that it touches, and one at least. */
export function stretchOf(a, b, step) {
  const from = Math.floor(Math.min(a, b) / step + 1e-6) * step, to = Math.ceil(Math.max(a, b) / step - 1e-6) * step;
  return { from, to: Math.max(to, from + step) };
}
/** A stretch with its start ("from") or its end ("to") at the step closest to `at`, and never shorter than a step. */
export const withEdge = ({ from, to }, edge, at, step) => {
  const near = Math.round(at / step) * step;
  return edge === "from" ? { from: Math.min(near, to - step), to } : { from, to: Math.max(near, from + step) };
};
/** Whole bars are said as people do: bars 34 to 36 are three, with the last one inside. */
export function stretchText({ from, to }, song) {
  const [a, b] = [from, to].map((at) => (song.first ?? 0) + at * song.bar), times = `${clock(Math.max(0, a))} to ${clock(Math.min(song.seconds ?? b, b))}`;
  if (song.loose) return times;
  if (Number.isInteger(from) && Number.isInteger(to)) return `${to - from === 1 ? `bar ${to}` : `bars ${from + 1} to ${to}`} · ${times}`;
  return `from ${placeText(a, song)} to ${placeText(b, song)} · ${times}`;
}

const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const noteName = (note) => `${NOTES[Math.round(note) % 12]}${Math.floor(Math.round(note) / 12) - 1}`;

/** "Kick" says enough for the track "kick"; "Hi-hats" does not for "ticks". */
export const ownName = ({ label, name, tag }) => tag ?? (label.toLowerCase() === name ? "" : name);

const fullName = (track) => (ownName(track) ? `${track.label} (${ownName(track)})` : track.label);

/** The rows whose volume was moved, for the chat: "Bass (drive) +3 dB, Kick -2 dB". `volumes` has one for each track, in dB. */
export const volumesText = (tracks, volumes) => tracks.map((track, i) => volumes[i] && `${fullName(track)} ${signed(volumes[i])} dB`).filter(Boolean).join(", ");
export const signed = (db) => (db > 0 ? `+${db}` : `${db}`);

/** The text to paste in a chat. The name of the track in the score goes too: that is what has to be edited. */
export const describe = (song, track, hit) => [
  song.name, fullName(track), clock(hit.t), placeText(hit.t, song),
  ...(hit.note === undefined || track.group === "drums" ? [] : [`note ${noteName(hit.note)}`]),
].filter(Boolean).join(" · ");

/** What was sounding, in the fewest words: "only Bass", "without Kick, Snare", or nothing when all of it was. `groups` gives the names of whole groups. */
export function heardText(tracks, on, groups) {
  const lists = { true: [], false: [] };
  for (const group of new Set(tracks.map((track) => track.group))) {
    const own = tracks.map((track, i) => [track, on[i]]).filter(([track]) => track.group === group);
    if (own.every(([, sounds]) => sounds === own[0][1])) lists[own[0][1]].push(groups[group]);
    else for (const [track, sounds] of own) lists[sounds].push(fullName(track));
  }
  if (!lists.false.length) return "";
  if (!lists.true.length) return "nothing";
  return lists.true.length <= lists.false.length ? `only ${lists.true.join(", ")}` : `without ${lists.false.join(", ")}`;
}

/** All the notes of the owner as one text for the chat. With several versions, each line says which file it is about. */
export function notesText(notes, several) {
  const lines = notes.map(({ name, place, text, heard }, i) => `${i + 1}. ${several ? `${name} · ` : ""}${place}: ${text}${heard ? ` [heard: ${heard}]` : ""}`);
  return [several ? "Comments" : `Comments on ${notes[0]?.name}`, ...lines].join("\n");
}

/**
 * The bars where a component does not play the rhythm it plays most in that section. When two rhythms
 * appear as often, the first one is the usual. Bars where it is silent do not count. Bars from 0.
 */
export function oddBars(hits, bar, sections) {
  const rhythms = new Map();
  for (const { t } of hits) {
    const step = Math.round((t / bar) * 96), at = Math.floor(step / 96);
    if (!rhythms.has(at)) rhythms.set(at, new Set());
    rhythms.get(at).add(step % 96);
  }
  const odd = [];
  for (const { from, to } of sections) {
    const count = new Map(), own = [];
    for (const [at, steps] of [...rhythms].sort(([a], [b]) => a - b)) {
      if (at < Math.floor(from / bar + 0.01) || at >= to / bar - 0.01) continue;
      const rhythm = [...steps].sort((a, b) => a - b).join();
      own.push([at, rhythm]);
      count.set(rhythm, (count.get(rhythm) ?? 0) + 1);
    }
    const most = Math.max(...count.values()), usual = [...count.keys()].find((rhythm) => count.get(rhythm) === most);
    for (const [at, rhythm] of own) if (rhythm !== usual) odd.push(at);
  }
  return [...new Set(odd)];
}

/**
 * Where the song is at a moment of the audio clock. `passes` says what was sent to the speakers, in order:
 * at `when` of that clock, the song sounds from `from` to `to`. A repeat is several passes in a row.
 */
export function positionAt(passes, moment) {
  const pass = passes.findLast(({ when }) => when <= moment) ?? passes[0];
  return Math.min(pass.to, pass.from + Math.max(0, moment - pass.when) * (pass.speed ?? 1));
}
/** How many seconds of the audio clock a pass takes. */
export const lasts = ({ from, to, speed = 1 }) => (to - from) / speed;

/**
 * Where a slower copy reads: for a sample `at` of the copy, the sample of the original, the marks around it and whether it is `close` to one.
 * Every mark stays exactly in its place, and next to it the copy goes at the speed of the original, so that an attack is heard once and as it is.
 * `marks` are samples in order, the start and the end of the stretch included. `half` is how far a mark reaches, and less when two are together.
 */
export function readAt(at, marks, speed, half) {
  const i = Math.max(0, Math.min(marks.length - 2, marks.findLastIndex((mark) => mark / speed <= at))), [a, b] = [marks[i], marks[i + 1]];
  const edge = Math.min(half, (b - a) * 0.3), after = at - a / speed, left = b / speed - at;
  if (after < edge || left < edge) return { from: after < left ? a + after : b - left, close: true, a, b };
  return { from: a + edge + ((after - edge) * (b - a - 2 * edge)) / ((b - a) / speed - 2 * edge), close: false, a, b };
}

/**
 * The same sound, slower and with the same pitch: short pieces of the original, one over the next, each taken where it continues the last one best.
 * `sides` are the channels, with `lead` samples before the stretch and as many after it, and the copy has them too. `hits`: samples from the start of the stretch.
 */
export function slower(sides, speed, hits, lead, rate = 48000) {
  const size = sides[0].length - 2 * lead, total = Math.round(size / speed) + 2 * lead, COARSE = 6, marks = [0];
  for (const hit of [...hits].sort((a, b) => a - b)) if (hit - marks.at(-1) > rate / 100 && size - hit > rate / 100) marks.push(hit); // layers of one hit are one mark
  marks.push(size);
  const mono = sides[0].map((_, i) => sides.reduce((sum, side) => sum + side[i], 0)), rough = new Float32Array(Math.floor(mono.length / COARSE));
  for (let i = 0; i < rough.length; i++) for (let k = 0; k < COARSE; k++) rough[i] += mono[i * COARSE + k];
  /** Of the pieces that end between `from` and `to`, the one that looks most like the piece that ends at `x`. */
  const best = (list, x, from, to, long, step) => {
    let found = from, most = -Infinity;
    for (let y = from; y <= to; y++) {
      let xy = 0, yy = 1e-9;
      for (let i = 1; i <= long; i += step) { const a = list[x - i] ?? 0, b = list[y - i] ?? 0; xy += a * b; yy += b * b; }
      if (xy / Math.sqrt(yy) > most) [found, most] = [y, xy / Math.sqrt(yy)];
    }
    return found;
  };
  /** The copy from the sample `begin` to `end`, with a piece at every `hop`, each twice as long. */
  const lay = (hop, begin, end) => {
    const out = sides.map(() => new Float32Array(end - begin)), fade = Float32Array.from({ length: 2 * hop }, (_, i) => Math.sin((Math.PI * i) / (2 * hop)) ** 2);
    let last = null; // the middle of the last piece, in the original
    for (let at = begin; at - hop < end; at += hop) {
      const { from, close, a, b } = readAt(at - lead, marks, speed, hop), aim = Math.round(from) + lead, far = close ? Math.round(hop / 10) : hop >> 1;
      // No piece away from a hit may hold its attack: it would be heard twice.
      const low = close ? aim - far : Math.min(aim, Math.max(aim - far, a + lead + hop)), high = close ? aim + far : Math.max(aim, Math.min(aim + far, b + lead - hop));
      let middle = last === null ? aim : last + hop; // where the last piece goes on by itself
      if (middle < low || middle > high) {
        const from = Math.ceil(low / COARSE), guess = COARSE * best(rough, Math.round(middle / COARSE), from, Math.max(from, Math.floor(high / COARSE)), hop / COARSE, 1);
        middle = best(mono, middle, Math.max(low, guess - COARSE), Math.min(high, guess + COARSE), hop, 2);
      }
      const start = at - begin - hop;
      for (const [c, side] of sides.entries()) for (let i = Math.max(0, -start); i < 2 * hop && start + i < end - begin; i++) out[c][start + i] += (side[middle - hop + i] ?? 0) * fade[i];
      last = middle;
    }
    return out;
  };
  const LONG = Math.round(rate / 40), SHORT = LONG / 4, out = lay(LONG, 0, total);
  // Two hits that are nearly together need short pieces: a long one holds both. The rest keeps the long ones, which are better for low notes.
  for (let i = 1; i < marks.length; i++) if (marks[i] - marks[i - 1] < 2 * LONG) {
    const begin = Math.max(0, lead + Math.round(marks[i - 1] / speed) - 2 * LONG);
    while (i + 1 < marks.length && marks[i + 1] - marks[i] < 2 * LONG) i++;
    const end = Math.min(total, lead + Math.round(marks[i] / speed) + 2 * LONG), short = lay(SHORT, begin, end);
    for (const [c, side] of short.entries()) for (let k = 0; k < side.length; k++) { const part = Math.min(1, k / SHORT, (side.length - k) / SHORT); out[c][begin + k] += (side[k] - out[c][begin + k]) * part; }
  }
  return out;
}

/** A sample over 0.9 bends towards 1 and never gets there; the rest stays as it is. */
export const rounded = (v) => (Math.abs(v) <= 0.9 ? v : Math.sign(v) * (0.9 + 0.1 * Math.tanh((Math.abs(v) - 0.9) / 0.1)));

/**
 * Which components are on. `inside` says which ones a switch or a Solo button is for: one row, or a whole group.
 * A switch turns them all on, unless all that are `seen` already are: then it turns them off.
 * What is not seen, because only another version has it, goes off with the rest and comes back with them, but only if it was on: what was turned off by hand stays off. Solo leaves only them, and a second Solo brings back what there was.
 */
export function switches(size) {
  let on = Array(size).fill(true), before = null, alone = null;
  const along = new Set(); // not seen, and off only because their group went off
  const all = () => Array(size).fill(true);
  return {
    get on() { return on; },
    get alone() { return alone; },
    flip(inside, seen = () => true) {
      const every = on.every((v, i) => v || !inside(i) || !seen(i));
      on = on.map((v, i) => {
        if (!inside(i)) return v;
        if (seen(i)) return along.delete(i), !every;
        if (every && v) along.add(i);
        return every ? false : v || along.delete(i) || (alone !== null && before[i]);
      });
      alone = null;
    },
    solo(key, inside) {
      if (alone === key) {
        on = before;
        alone = null;
        return;
      }
      if (alone === null) before = on;
      const some = before.some((v, i) => v && inside(i));
      on = before.map((v, i) => inside(i) && (v || !some));
      alone = key;
    },
    reset() {
      on = all();
      along.clear();
      alone = null;
    },
  };
}
