// The page made by sm view: it plays, draws and copies. The arithmetic is in timeline.js, which goes before this.
// It holds one song or several versions of it. `song`, `tracks` and `voices` are always those of the version that is open.
const versions = JSON.parse(document.getElementById("data").textContent), $ = (id) => document.getElementById(id);
const css = getComputedStyle(document.documentElement), color = (name) => css.getPropertyValue(`--${name}`).trim();
const [LINE, STRONG, TEXT, DIM, ODD, NOTE] = ["line", "strong", "text", "dim", "odd", "note"].map(color);
const GROUPS = { drums: "Drums", bass: "Bass", melody: "Melody", voice: "Voice", other: "Melody and chords" };
const SECTIONS = { intro: "Intro", build: "Build", drop: "Drop", break: "Break", outro: "Outro" }, IN_BED = { drop: "Body", outro: "Final chord" };
const sectionName = ({ name }) => (song.type === "bed" && IN_BED[name]) || (SECTIONS[name] ?? name);
const GROUP = 30, STEP = 0.02, RULER = 22, LANE = 18, CHORDS = 20; // pixels, but for STEP: seconds
const taken = () => song.type === "apart"; // a finished song that sm apart took apart: its marks are estimates
const SMALLEST = matchMedia("(pointer: coarse)").matches ? 30 : 20; // pixels of a row: a finger needs more
// A component is on or off in all the versions at once, so the switches are for every component of any of them.
const idOf = ({ group, name }) => `${group}/${name}`, ids = [...new Set(versions.flatMap(({ tracks }) => tracks.map(idOf)))];
const groups = [...new Set(versions.flatMap(({ tracks }) => tracks.map(({ group }) => group)))];
for (const version of versions) version.tracks = version.tracks.map((track) => ({ ...track, id: ids.indexOf(idOf(track)), whole: ids.length + groups.indexOf(track.group), color: color(track.group) }));
// A component can start switched off, when the finished mix is made without it: a second copy of something that is already there.
const starts = ids.map((_, i) => !versions.some(({ tracks }) => tracks.some(({ id, off }) => id === i && off)));
const state = switches(ids.length, starts), LOUDEST = 6, SOFTEST = -24;
let volumes = [...ids, ...groups].map(() => 0), before = null; // dB of each component and then of each group, which add up; and the ones that Hear all put back to 0
let song = versions[0], tracks = song.tracks;

// ---- Sound. Everything is started on one clock, the one of the AudioContext.
const FADE = 0.003, AHEAD = 2.5, SOON = 0.06; // seconds: the crossfade between passes, how early the next one is sent, and how soon a jump sounds
let ctx, output, voices = [], sources = [], passes = [], playing = false, resting = 0, loop = null, jumping = null, speed = 1;

function buildSound() {
  ctx = new AudioContext();
  output = ctx.createGain();
  output.connect(ctx.destination);
  // The components together, with a volume up, can pass what a file holds. Over 0.9 this rounds the peaks instead of cutting them; under it, it changes nothing.
  const soft = ctx.createWaveShaper(), less = ctx.createGain(), ROOM = 4, HALF = 8192;
  less.gain.value = 1 / ROOM;
  soft.curve = Float32Array.from({ length: 2 * HALF + 1 }, (_, i) => rounded((i / HALF - 1) * ROOM));
  less.connect(soft).connect(output);
  for (const voice of versions.flatMap((version) => version.voices)) {
    voice.gate = ctx.createGain();
    voice.gate.connect(voice.track ? less : output);
  }
  route(true);
}
const heard = (track) => state.on[track.id], raised = (track) => 10 ** ((volumes[track.id] + volumes[track.whole]) / 20);
const apart = () => tracks.some((track) => heard(track) !== starts[track.id] || volumes[track.id] || volumes[track.whole]);
/** With every switch as it starts and no volume moved, the finished mix sounds and the components are closed. If not, the opposite. */
const gainOf = ({ track }) => song.volume * (track ? (apart() && heard(track) ? track.gain * raised(track) : 0) : apart() ? 0 : 1);
function route(now) {
  if (ctx) for (const voice of voices) now ? (voice.gate.gain.value = gainOf(voice)) : voice.gate.gain.setTargetAtTime(gainOf(voice), ctx.currentTime, 0.008);
}

/** Sends a stretch of the song to every voice, to sound at `when`. Its edges cross with the stretch before and after. */
function send(pass) {
  passes.push(pass = { ...pass, speed });
  // `inSong` and `seconds` are of the song, and `inFile` is of the audio: in a slower one they do not go at the same pace.
  for (const { buffer, zero, regions, gate } of speed < 1 ? [slowVoice()] : voices) for (const [inSong, inFile, seconds] of regions) {
    const from = Math.max(pass.from - FADE * speed, inSong), to = Math.min(pass.to, inSong + seconds);
    if (to - from < 0.001) continue;
    const source = ctx.createBufferSource(), edge = ctx.createGain(), when = pass.when + (from - pass.from) / speed, long = (to - from) / speed;
    source.buffer = buffer;
    source.connect(edge).connect(gate);
    if (from < pass.from) edge.gain.setValueAtTime(0, when).linearRampToValueAtTime(1, pass.when);
    if (to === pass.to && pass.to < song.seconds) edge.gain.setValueAtTime(1, when + long - FADE).linearRampToValueAtTime(0, when + long);
    source.start(when, zero + inFile + (from - inSong) / speed, long);
    const entry = { source, edge };
    sources.push(entry);
    source.onended = () => { sources = sources.filter((other) => other !== entry); edge.disconnect(); };
  }
}
function silence(at) {
  for (const { source, edge } of sources) {
    edge.gain.cancelScheduledValues(at - FADE);
    edge.gain.setValueAtTime(1, at - FADE).linearRampToValueAtTime(0, at);
    source.stop(at);
  }
}
/** Starts from a second of the song, or goes on from where it will be. What was already sent stops at that moment. */
function restart(from, when) {
  if (speed < 1) slowVoice(); // it takes a moment, so the clock is read after it
  when = Math.max(when ?? 0, ctx.currentTime + (when ? 0.01 : SOON));
  jumping = from === undefined ? null : { when, from };
  from ??= positionAt(passes, when);
  silence(when);
  passes = passes.filter((pass) => pass.when < when);
  send({ when, from, to: loop ? loop.to : song.seconds });
  keepSending();
}
function keepSending() {
  if (!playing) return;
  for (let last = passes.at(-1); loop && last.when + lasts(last) < ctx.currentTime + AHEAD; last = passes.at(-1))
    send({ when: last.when + lasts(last), from: loop.from, to: loop.to });
  const old = passes.findLastIndex((pass) => pass.when < ctx.currentTime - 2);
  if (old > 0) passes.splice(0, old);
}
setInterval(keepSending, 400); // a tab behind another does not draw, but it must keep sounding

// ---- Slower: only what repeats, as it sounds now, made again at each change. All the rows go in one audio, so they stay together.
let slow = null, waiting = null;
const slowKey = () => JSON.stringify([versions.indexOf(song), loop.from, loop.to, speed, ...voices.map(gainOf)]);
function slowVoice() {
  const key = slowKey();
  if (slow?.key === key) return slow;
  const RATE = 48000, LEAD = 4800, size = Math.round((loop.to - loop.from) * RATE), first = Math.round(loop.from * RATE) - LEAD, open = voices.filter((voice) => gainOf(voice) > 0);
  const sides = Array.from({ length: Math.max(1, ...open.map(({ buffer }) => buffer.numberOfChannels)) }, () => new Float32Array(size + 2 * LEAD));
  for (const voice of open) for (const [inSong, inFile, seconds] of voice.regions) for (const [c, side] of sides.entries()) {
    const data = voice.buffer.getChannelData(Math.min(c, voice.buffer.numberOfChannels - 1)), start = Math.round(inSong * RATE), shift = Math.round((voice.zero + inFile) * RATE) - start, gain = gainOf(voice);
    for (let i = Math.max(first, start), end = Math.min(first + side.length, start + Math.round(seconds * RATE)); i < end; i++) side[i - first] += data[i + shift] * gain;
  }
  if (apart()) for (const side of sides) for (let i = 0; i < side.length; i++) side[i] = rounded(side[i]);
  // The attacks that stay as they are: all that sound. In a finished song the notes are estimates and the drums are surer, so with drums only theirs count.
  const sounding = tracks.filter(heard), drums = sounding.filter(struck), hits = (taken() && drums.length ? drums : sounding).flatMap(({ hits }) => hits.filter(({ t }) => t >= loop.from && t < loop.to).map(({ t }) => Math.round((t - loop.from) * RATE)));
  const made = slower(sides, speed, hits, LEAD), buffer = ctx.createBuffer(made.length, made[0].length, RATE), lead = (LEAD / RATE) * speed;
  for (const [c, side] of made.entries()) buffer.copyToChannel(side, c);
  return (slow = { key, buffer, zero: 0, regions: [[loop.from - lead, 0, loop.to - loop.from + 2 * lead]], gate: output });
}
/** A slower audio has the switches and the volumes inside, so a change makes it again: a moment after the last one, as a drag has many. */
function refresh() {
  clearTimeout(waiting);
  if (speed < 1 && playing) waiting = setTimeout(() => { if (speed < 1 && playing && slowKey() !== slow?.key) restart(); }, 80);
}
/** Slower needs something that repeats: the last range that was marked, or else this bar. */
function setSpeed(next) {
  if (next < 1 && !loop) loop = boundsNow(stretch && lineOf(stretch.from) < song.seconds - 0.05 ? "stretch" : "bar");
  speed = next;
  showLoop();
  const t = position();
  $("said").textContent = next < 1 ? `At ${next * 100}% of the speed, with the same pitch. It works on what loops.` : "At normal speed.";
  if (loop && (t < loop.from - 1e-4 || t >= loop.to)) return jump(loop.from);
  if (playing) restart();
  drawAll();
}
const boundsNow = (kind) => ({ ...boundsOf(kind, position()), kind });

/** The moment of the audio clock that is coming out of the speakers now, with the delay the browser knows of. */
function speakers() {
  const { contextTime, performanceTime } = ctx.getOutputTimestamp?.() ?? {};
  const moment = contextTime + (performance.now() - performanceTime) / 1000;
  if (contextTime > 0 && Math.abs(moment - ctx.currentTime) < 1) return Math.min(moment, ctx.currentTime);
  return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
}
/** After a jump the old place still sounds for a moment. The page is already at the new one, so that two quick jumps add up. */
const position = () => (!playing ? resting : jumping && speakers() < jumping.when ? jumping.from : positionAt(passes, speakers()));

async function toggle() {
  if ($("play").disabled) return;
  if (!ctx) buildSound();
  await ctx.resume();
  if (playing) {
    resting = position();
    playing = false;
    silence(ctx.currentTime + 0.01);
  } else {
    playing = following = true;
    passes = [];
    restart(resting >= song.seconds - 0.05 ? 0 : resting);
    requestAnimationFrame(frame);
  }
  $("play").textContent = playing ? "Pause" : "Play";
  drawOver();
}
function jump(t) {
  t = Math.min(song.seconds - 0.05, Math.max(0, t));
  // Out of a bar or a section, the repeat goes along. Out of a stretch it stops: the button brings the stretch back.
  if (loop && (t < loop.from || t >= loop.to)) loop = loop.kind === "stretch" ? null : { ...boundsOf(loop.kind, t), kind: loop.kind };
  showLoop();
  if (playing) restart(t);
  else resting = t;
  follow(t);
  drawAll();
}

// ---- Repeat
let stretch = null; // the last stretch that was marked, in bars from 0, so that every version has it in its place
function boundsOf(kind, t) {
  if (kind === "stretch") return { from: Math.max(0, lineOf(stretch.from)), to: Math.min(lineOf(stretch.to), song.seconds) };
  const b = barAt(t), section = sectionAt(t);
  return kind === "bar" ? { from: Math.max(0, lineOf(b)), to: Math.min(lineOf(b + 1), song.seconds) } : { from: section.from, to: section.to };
}
const sectionAt = (t) => song.sections.findLast(({ from }) => from <= t + 1e-4) ?? song.sections[0];
function setLoop(kind) {
  if (kind === "stretch" && !stretch) return void ($("said").textContent = "Mark a range first: drag over the bars.");
  if (kind === "stretch" && lineOf(stretch.from) > song.seconds - 0.05) return void ($("said").textContent = "This version ends before that range.");
  repeat(loop?.kind === kind ? null : kind);
}
function repeat(kind) {
  const t = position();
  loop = kind && { ...boundsOf(kind, t), kind };
  if (loop && (t < loop.from - 1e-4 || t >= loop.to)) return jump(loop.from);
  showLoop();
  if (playing) restart();
  drawAll();
}
const showLoop = () => {
  if (!loop) speed = 1;
  $("speed").value = speed;
  for (const [id, kind] of [["loopBar", "bar"], ["loopSection", "section"], ["loopStretch", "stretch"]]) $(id).ariaPressed = loop?.kind === kind;
};
/** An arrow moves one bar. In a stretch that repeats it goes around, and does not leave it. */
function step(bars) {
  const t = position() + bars * song.bar, size = loop?.to - loop?.from;
  jump(loop?.kind === "stretch" ? loop.from + ((((t - loop.from) % size) + size) % size) : t);
}

// ---- Rows
let chosen = 0, first = 0, row = 24, marks = [], picked = null, tall = null; // `tall`: the id of the row that shows its notes
const folded = new Set(), heads = new Map(); // the groups that are only one line, and the line of each group
// Bars are counted from 0 here. A finished song may start before its first bar line: that stretch is the bar -1.
const lineOf = (b) => (song.first ?? 0) + b * song.bar, barAt = (t) => Math.floor((t - (song.first ?? 0)) / song.bar + 1e-4);
const lowest = () => ((song.first ?? 0) > song.bar / 50 ? -1 : 0), bars = () => Math.ceil((song.seconds - (song.first ?? 0)) / song.bar - 1e-4);
let span = 8, following = true, last = null; // bars in view, and 0 is all of them; whether the view goes with the sound; and the view before Z
const count = () => span || bars() - lowest();
const rowsAt = () => RULER + LANE + (song.chords ? CHORDS : 0);
const struck = (track) => track.group === "drums" || track.struck; // its marks are hits, with no length and no pitch
const controls = []; // a switch and a Solo button for each group and each row
/** `key` is the id of a component for a row and the name for a group. A group is also the components that only other versions have. */
function controlsFor(key, label, color) {
  const inside = typeof key === "number" ? (id) => id === key : (id) => ids[id].startsWith(`${key}/`), seen = (id) => tracks.some((track) => track.id === id);
  const make = (className, title, act) => {
    const button = Object.assign(document.createElement("button"), { className, title, ariaLabel: `${title}: ${label}` });
    button.onclick = () => {
      if (typeof key === "number") choose(tracks.findIndex(({ id }) => id === key));
      act === "flip" ? state.flip(inside, seen) : state.solo(key, inside);
      switched();
    };
    return button;
  };
  const flip = make("switch", "On or off", "flip"), solo = make("solo", "Hear only", "solo");
  flip.role = "checkbox";
  flip.append(document.createElement("i"));
  flip.style.setProperty("--on", color);
  solo.textContent = "Solo";
  controls.push({ key, inside, flip, solo });
  return [solo, flip];
}
/** The number that shows a volume, and can be dragged, over a bar that shows the sound. */
function meterFor(id, color, label, pick) {
  const meter = document.createElement("span"), bar = document.createElement("i"), number = document.createElement("b");
  meter.className = "meter";
  meter.append(bar, number);
  bar.style.background = color;
  volumeOn(meter, id, label, pick);
  return { meter: bar, number, box: meter };
}
function makeRows() {
  controls.length = 0;
  heads.clear();
  $("names").replaceChildren($("names").firstElementChild);
  for (const [i, track] of tracks.entries()) {
    const nameOf = (text) => Object.assign(document.createElement("span"), { className: "name", textContent: text });
    if (track.group !== tracks[i - 1]?.group) {
      const head = document.createElement("div"), name = Object.assign(document.createElement("button"), { className: "name", textContent: GROUPS[track.group], title: "Fold or open the group" });
      const parts = meterFor(track.whole, track.color, allOf(track.group), () => { if (folded.has(track.group)) choose(i); });
      head.className = "group";
      name.style.color = track.color;
      name.onclick = () => fold(track.group);
      heads.set(track.group, { line: head, name, id: track.whole, ...parts });
      head.append(parts.box, name, ...controlsFor(track.group, GROUPS[track.group], track.color));
      $("names").append(head);
    }
    const line = document.createElement("div"), parts = meterFor(track.id, track.color, track.label, () => choose(i)), name = nameOf(track.label);
    const taller = Object.assign(document.createElement("button"), { className: "taller", textContent: "↕", title: "Make it tall, to read its notes", ariaLabel: `Tall row: ${track.label} (${track.name})` });
    taller.onclick = () => grow(track);
    line.className = "row";
    if (ownName(track)) name.append(Object.assign(document.createElement("small"), { textContent: ownName(track) }));
    name.title = track.about ?? `${track.name}: ${track.sounds.join(", ")}`;
    Object.assign(track, { line, taller, ...parts });
    track.odd = new Set(track.group === "drums" && !taken() ? oddBars(track.hits, song.bar, song.sections) : []);
    line.append(parts.box, name, taller, ...controlsFor(track.id, `${track.label} (${track.name})`, track.color));
    line.onclick = () => choose(i);
    $("names").append(line);
  }
}
function choose(i) {
  chosen = Math.max(0, Math.min(tracks.length - 1, i));
  tracks.forEach((track, k) => track.line.classList.toggle("chosen", k === chosen));
  for (const [group, { line }] of heads) line.classList.toggle("chosen", folded.has(group) && tracks[chosen]?.group === group);
}
/** The next line that is seen: a folded group is one, and stands for all its rows. */
function chooseNext(by) {
  const lines = [...tracks.keys()].filter((i) => !folded.has(tracks[i].group) || tracks[i].group !== tracks[i - 1]?.group);
  const now = lines.findLastIndex((i) => i <= chosen);
  choose(lines[Math.max(0, Math.min(lines.length - 1, now + by))]);
}
function fold(group) {
  folded.delete(group) || folded.add(group);
  choose(chosen);
  layout();
}
/** One row at a time is tall enough to read its notes. */
function grow(track) {
  if (tall === track.id) tall = null;
  else {
    tall = track.id;
    folded.delete(track.group);
  }
  choose(tracks.indexOf(track));
  layout();
  if (tall !== null) track.line.scrollIntoView({ block: "nearest" });
}
/** Presses the switch ("flip") or the Solo button ("solo") of a row, by its number, or of a group, if the song has it. */
const press = (key, which) => controls.find((control) => control.key === (folded.has(tracks[key]?.group) ? tracks[key].group : tracks[key]?.id ?? key))?.[which].click();
/** The finished mix. The volumes that were moved go to 0 and are remembered: pressed again, they come back, to compare. */
function hearAll() {
  const back = !apart() && before;
  state.reset();
  before = back ? null : volumes.some(Boolean) ? volumes : before;
  volumes = back || volumes.map(() => 0);
  if (back) $("said").textContent = `Your volumes: ${volumesNow()}. Hear all: the final mix.`;
  else if (before) $("said").textContent = "The final mix, with everything at 0. Hear all again brings your volumes back.";
  switched();
}
const allOf = (group) => `${GROUPS[group]} (all)`;
function volumesNow() {
  const own = [...heads.keys()].map((group) => ({ label: allOf(group), tag: "", id: heads.get(group).id }));
  return volumesText([...own, ...tracks], [...own, ...tracks].map(({ id }) => volumes[id]));
}
/** `id` is that of a row or of a whole group. */
function setVolume(id, label, db) {
  db = Math.max(SOFTEST, Math.min(LOUDEST, Math.round(db)));
  if (db === volumes[id]) return;
  volumes = volumes.with(id, db);
  before = null;
  switched();
  $("said").textContent = `${label}: ${signed(db)} dB`;
}
const copyVolumes = () => (volumesNow() ? copy([song.name, `volume: ${volumesNow()}`].join(" · ")) : ($("said").textContent = "All the volumes are at 0."));
/** A drag to the right or up raises it, 4 pixels for each dB, and two clicks put it back to 0. */
function volumeOn(meter, id, label, pick) {
  let from = null;
  meter.title = "Volume, in dB: drag it. Double click: 0";
  meter.onpointerdown = (event) => {
    if (event.button) return;
    pick();
    meter.setPointerCapture(event.pointerId);
    from = { at: event.clientX - event.clientY, db: volumes[id] };
  };
  meter.onpointermove = (event) => { if (from) setVolume(id, label, from.db + (event.clientX - event.clientY - from.at) / 4); };
  meter.onpointerup = meter.onpointercancel = () => {
    if (from && volumes[id] !== from.db) copyVolumes();
    from = null;
  };
  meter.ondblclick = () => { if (volumes[id]) { setVolume(id, label, 0); copyVolumes(); } };
}
function nudge(db) {
  const track = tracks[chosen], whole = folded.has(track.group), id = whole ? track.whole : track.id;
  setVolume(id, whole ? allOf(track.group) : track.label, volumes[id] + db);
  copyVolumes();
}
function switched() {
  for (const { key, inside, flip, solo } of controls) {
    const on = tracks.filter(({ id }) => inside(id)).map(heard);
    flip.ariaChecked = on.every(Boolean) ? "true" : on.some(Boolean) ? "mixed" : "false";
    solo.ariaPressed = state.alone === key;
  }
  for (const track of tracks) {
    track.line.classList.toggle("off", !heard(track));
  }
  for (const { id, number, box } of [...heads.values(), ...tracks]) {
    number.textContent = signed(volumes[id]);
    box.classList.toggle("set", volumes[id] !== 0);
  }
  route();
  refresh();
  $("all").disabled = !apart() && !before;
  $("note").textContent = !tracks.some(heard) ? "Nothing plays: everything in this version is off." : taken() ? (apart() ? "You hear the separated parts, in mono." : "You hear the original file.") : apart() ? "You hear the loose components, in mono and without the final polish." : "You hear the final mix.";
  const aside = tracks.filter(({ id }) => !starts[id]).map(({ label }) => label);
  if (!apart() && aside.length) $("note").textContent += ` It is without ${aside.join(", ")}, which starts switched off.`;
  layout();
}

// ---- Drawing. `view` is drawn when something changes; `over`, with what moves, in every frame.
const start = () => lineOf(first), width = () => count() * song.bar;
const inView = (t) => barOf(t) + 1e-4 >= first && barOf(t) + 1e-4 < first + count();
/** Turns the page to the one that has this moment. The pages start on a round bar, unless the view was moved by hand: then they go on from there. */
function follow(t) {
  following = true;
  if (inView(t)) return false;
  const b = barOf(t) + 1e-4, by = Number.isInteger(first) && Number.isInteger(span) ? 0 : first;
  first = b < 0 || !span ? lowest() : Math.max(lowest(), by + Math.floor((b - by) / span) * span);
  return true;
}
/** Shows from this bar, as many as `wide`. The sound goes on, and the view waits for it to come by. */
function look(from, wide = span) {
  span = wide >= bars() - lowest() ? 0 : Math.max(0.5, wide);
  first = Math.max(lowest(), Math.min(bars() - count(), from));
  following = inView(position());
  const known = [...$("zoom").options].some(({ value }) => +value === span);
  $("free").textContent = `${+span.toFixed(1)} bars`;
  $("free").hidden = known;
  $("zoom").value = known ? span : "free";
  drawAll();
}
/** `by` times the bars in view, and the bar under the fingers stays there. `x` goes from 0 to 1. */
function zoomAt(x, by) {
  const wide = Math.max(0.5, Math.min(bars() - lowest(), count() * by));
  look(first + x * (count() - wide), wide);
}
/** Only what repeats, or the marked range, on the whole width; again, what there was. */
function zoomRange() {
  const wanted = loop ? { from: barOf(loop.from), to: barOf(loop.to) } : stretch;
  if (!wanted) return void ($("said").textContent = "Mark a range first: drag over the bars.");
  const now = { first, span }, wide = wanted.to - wanted.from;
  look(wanted.from, wide);
  if (Math.abs(first - now.first) < 1e-3 && Math.abs(span - now.span) < 1e-3 && last) look(last.first, last.span || Infinity), (last = null);
  else last = now;
}
function fit(canvas, height) {
  const ratio = devicePixelRatio || 1, wide = canvas.clientWidth, [w, h] = [Math.round(wide * ratio), Math.round(height * ratio)];
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const g = canvas.getContext("2d");
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, wide, height);
  g.font = "11px system-ui";
  return [g, wide];
}
const pitch = ({ note }) => Math.round(note ?? 0);
/** The height of a tall row: a lane for each semitone between its lowest note and its highest. */
function lanesOf(track) {
  if (struck(track)) return { h: 110 };
  const all = track.hits.map(pitch), low = Math.min(...all), high = Math.max(...all), lane = Math.max(7, Math.min(16, Math.floor(260 / (high - low + 1))));
  return { h: Math.max(90, (high - low + 1) * lane + 12), lane, high };
}
function layout() {
  const open = tracks.filter(({ id, group }) => !folded.has(group) && id !== tall), one = tracks.find(({ id, group }) => id === tall && !folded.has(group)), lanes = one && lanesOf(one);
  row = Math.max(SMALLEST, Math.min(taken() ? 60 : 38, Math.floor((innerHeight - $("grid").getBoundingClientRect().top - scrollY - rowsAt() - heads.size * GROUP - (lanes?.h ?? 0) - 90) / Math.max(1, open.reduce((sum, { tall }) => sum + (tall ?? 1), 0)))));
  let y = rowsAt();
  for (const [i, track] of tracks.entries()) {
    if (track.group !== tracks[i - 1]?.group) y += GROUP;
    const closed = folded.has(track.group);
    track.lanes = track === one ? lanes : null;
    track.y = closed ? y - GROUP : y; // the rows of a folded group are drawn one over another, on the line of the group
    track.h = closed ? GROUP : track.lanes?.h ?? row * (track.tall ?? 1); // some rows are as tall as several
    track.line.hidden = closed;
    track.line.style.height = `${track.h}px`;
    track.taller.ariaPressed = track.lanes !== null;
    y = track.y + track.h;
  }
  for (const [group, { name }] of heads) name.ariaExpanded = !folded.has(group);
  $("stage").style.height = `${y}px`;
  drawAll();
}
function drawAll() { drawMap(); drawView(); drawOver(); }

/** The map of the song, or one for each version: { canvas, song }. */
let maps = [{ canvas: $("map"), song }];
function drawMap() { for (const map of maps) drawOneMap(map); }
function drawOneMap({ canvas, song: { level, seconds, sections }, song: drawn }) {
  const tall = canvas.clientHeight, now = drawn === song, [g, w] = fit(canvas, tall), x = (t) => (t / seconds) * w;
  g.fillStyle = "#252b30";
  if (now) g.fillRect(x(start()), 0, x(width()), tall);
  g.fillStyle = "#6d7881";
  for (let i = 0; i < w; i += 2) {
    const h = ((level[Math.floor((i / w) * level.length)] ?? 0) / 99) * (tall - 18);
    g.fillRect(i, tall - h, 1.4, h);
  }
  for (const section of sections) {
    const { from, to } = section, name = sectionName(section);
    g.fillStyle = STRONG;
    g.fillRect(x(from), 0, 1, tall);
    g.fillStyle = TEXT;
    if (g.measureText(name).width + 8 < x(to - from)) g.fillText(name, x(from) + 5, 12);
  }
  for (const { from, to } of notes.filter(({ name }) => name === drawn.name)) {
    const [a, b] = [from, to ?? from].map((bar) => x((drawn.first ?? 0) + bar * drawn.bar));
    g.fillStyle = NOTE;
    g.fillRect(a - 1, tall - 4, Math.max(3, b - a), 4);
  }
  const marked = drag?.now ?? loop;
  if (marked && now) { g.strokeStyle = TEXT; g.strokeRect(x(marked.from) + 0.5, 0.5, Math.max(3, x(marked.to - marked.from) - 1), tall - 1); }
}

function drawView() {
  const height = tracks.at(-1).y + tracks.at(-1).h, [g, w] = fit($("view"), height), from = start(), n = count(), x = (t) => ((t - from) / width()) * w;
  const steps = n <= 8 ? 16 : n <= 16 ? 4 : 1, barWide = w / n;
  for (let i = Math.ceil(first * steps - 1e-6); i <= (first + n) * steps; i++) {
    const isBar = i % steps === 0, isBeat = i % (steps / 4) === 0;
    g.fillStyle = isBar ? STRONG : isBeat ? "#30373d" : "#1d2226";
    g.fillRect((i / steps - first) * barWide, isBar ? 0 : rowsAt(), 1, height);
  }
  for (const track of tracks) for (const b of track.odd) if (!folded.has(track.group) && b + 1 > first && b < first + n) {
    g.fillStyle = ODD;
    g.globalAlpha = 0.2;
    g.fillRect(x(lineOf(b)), track.y, barWide, track.h - 1);
    g.globalAlpha = 1;
    g.fillRect(x(lineOf(b)), track.y, barWide, 2);
  }
  const every = Math.ceil(26 / barWide);
  for (let b = Math.floor(first); b < Math.min(first + n, bars()); b++) if (b % every === 0 || (b < 0 && barWide > 26)) {
    const section = song.sections.find((s) => Math.abs(s.from - Math.max(0, lineOf(b))) < 0.01);
    const label = song.loose ? clock(lineOf(b)).slice(0, -3) : barWide > 70 ? `Bar ${b + 1}` : `${b + 1}`;
    g.fillStyle = section ? TEXT : DIM;
    g.fillText(section && barWide > 110 ? `${label} · ${sectionName(section)}` : label, (b - first) * barWide + 5, 14);
  }
  for (const s of song.sections) if (s.from >= from && s.from < from + width()) { g.fillStyle = TEXT; g.fillRect(x(s.from), 0, 2, height); }

  g.fillStyle = "#1b1f23";
  g.fillRect(0, RULER, w, LANE - 2);
  for (const { name, from: a, to } of song.chords ?? []) if (to > from && a < from + width()) {
    const left = Math.max(0, x(a)), wide = Math.min(w, x(to)) - left;
    g.fillStyle = "#252b30";
    g.fillRect(left + 1, rowsAt() - CHORDS + 1, wide - 2, CHORDS - 4);
    g.fillStyle = TEXT;
    if (g.measureText(name).width + 6 < wide) g.fillText(name, left + 5, rowsAt() - 7);
  }

  marks = [];
  for (const [i, track] of tracks.entries()) {
    const bottom = track.y + track.h;
    g.fillStyle = LINE;
    g.fillRect(0, bottom - 1, w, 1);
    g.fillStyle = track.color;
    const closed = folded.has(track.group), size = closed || track.lanes ? track.h : row, lanes = track.lanes?.lane && track.lanes;
    if (lanes) drawLanes(g, w, track, lanes);
    g.globalAlpha = (heard(track) ? 0.2 : 0.06) / (closed ? 2 : 1);
    for (let px = 0; px < w; px += 2) { // what really sounds, behind the marks
      const h = Math.sqrt((track.level[Math.floor((from + (px / w) * width()) / STEP)] ?? 0) / 99) * (track.h - 3);
      if (h > 1) g.fillRect(px, bottom - 1 - h, 2, h);
    }
    g.globalAlpha = heard(track) ? 1 : 0.25;
    const notes = (closed ? tracks.filter(({ group, struck }) => group === track.group && !struck) : [track]).flatMap(({ hits }) => hits.map((hit) => hit.note ?? 0)), low = Math.min(...notes), high = Math.max(...notes);
    for (const hit of track.hits) {
      if (hit.t + hit.d < from || hit.t >= from + width()) continue;
      const left = x(hit.t), mark = struck(track)
        ? { h: 4 + hit.force * (size - 8), wide: Math.max(2, Math.min(5, barWide / 40)) }
        : { h: lanes ? lanes.lane - 1 : closed ? 2.5 : Math.max(3, Math.min(5, row / 6)) * (taken() && track.group === "other" ? 0.5 + 0.8 * hit.force : 1), wide: Math.max(2, (hit.d / width()) * w - 1.5) };
      const y = struck(track) ? bottom - 2 - mark.h : lanes ? track.y + 6 + (lanes.high - pitch(hit)) * lanes.lane : track.y + 3 + (high > low ? (high - (hit.note ?? 0)) / (high - low) : 0.5) * (track.h - 7 - mark.h);
      g.fillRect(left, y, mark.wide, mark.h);
      if (lanes && lanes.lane > 9 && mark.wide > 26) { g.fillStyle = "#121417"; g.fillText(noteName(hit.note), Math.max(0, left) + 3, y + mark.h - (lanes.lane - 9) / 2); g.fillStyle = track.color; }
      else if (!lanes && taken() && hit.note !== undefined && mark.wide > 24 && track.h >= 34 && track.name !== "back") g.fillText(noteName(hit.note), left + 1, y - track.y > 14 ? y - 3 : y + mark.h + 10);
      marks.push({ i, track, hit, x: left, y, w: mark.wide, h: mark.h });
    }
    g.globalAlpha = 1;
    if (lanes) nameLanes(g, track, lanes, from);
  }
}

/** Behind the notes of a tall row: the lanes of the black keys, darker, and a line over each C. */
function drawLanes(g, w, track, { lane, high, h }) {
  for (let k = 0; k * lane < h - 12; k++) {
    const note = high - k, y = track.y + 6 + k * lane;
    g.fillStyle = "#171b1f";
    if ([1, 3, 6, 8, 10].includes(((note % 12) + 12) % 12)) g.fillRect(0, y, w, lane);
    g.fillStyle = "#3a434b";
    if (note % 12 === 0) g.fillRect(0, y + lane - 1, w, 1);
  }
  g.fillStyle = track.color;
}
/** On the left, the name of each note that is in view, unless the one above leaves no place for it. */
function nameLanes(g, track, { lane, high }, from) {
  let under = -Infinity;
  for (const note of [...new Set(track.hits.filter(({ t, d }) => t + d > from && t < from + width()).map(pitch))].sort((a, b) => b - a)) {
    const y = track.y + 6 + (high - note) * lane, text = noteName(note);
    if (y < under) continue;
    g.fillStyle = "rgba(18,20,23,.85)";
    g.fillRect(0, y + lane / 2 - 6, g.measureText(text).width + 6, 12);
    g.fillStyle = TEXT;
    g.fillText(text, 3, y + lane / 2 + 4);
    under = y + 12;
  }
}

function drawOver() {
  const t = position(), height = tracks.at(-1).y + tracks.at(-1).h, [g, w] = fit($("over"), height), x = ((t - start()) / width()) * w;
  const marked = drag?.now ?? loop, kept = marked ?? (stretch && boundsOf("stretch"));
  if (kept && kept.to > kept.from) {
    const [a, b] = [kept.from, kept.to].map((s) => Math.max(0, Math.min(w, ((s - start()) / width()) * w)));
    if (marked) {
      g.fillStyle = "rgba(0,0,0,.38)";
      g.fillRect(0, RULER + LANE, a, height);
      g.fillRect(b, RULER + LANE, w - b, height);
    }
    if (b > a) { // the brace of what repeats, or of the stretch that can be repeated again
      g.fillStyle = marked ? TEXT : STRONG;
      g.fillRect(a, RULER + 5, b - a, 5);
      if (kept.from >= start() - 1e-4) g.fillRect(a, RULER, 4, LANE - 2);
      if (kept.to <= start() + width() + 1e-4) g.fillRect(b - 4, RULER, 4, LANE - 2);
    }
  }
  for (const { x: left, wide, number } of pins()) {
    g.fillStyle = NOTE;
    g.fillRect(left, RULER + LANE - 5, wide, 3);
    g.fillRect(left, RULER, PIN, LANE - 2);
    g.fillStyle = "#121417";
    g.textAlign = "center";
    g.fillText(number, left + PIN / 2, RULER + 12);
    g.textAlign = "left";
  }
  g.fillStyle = "#fff";
  if (playing) for (const { track, hit, ...m } of marks) if (heard(track) && t >= hit.t && t < hit.t + Math.max(hit.d, 0.09)) g.fillRect(m.x - 1, m.y - 1, m.w + 2, m.h + 2);
  if (picked) for (const m of marks) if (m.hit === picked) { g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.strokeRect(m.x - 4, m.track.y + 1, Math.max(m.w, 3) + 8, m.track.h - 3); }
  if (x >= 0 && x <= w) g.fillRect(x - 1, 0, 2, height);
  for (const { canvas, song: drawn } of maps) canvas.style.background = drawn === song ? `linear-gradient(#fff,#fff) ${(t / song.seconds) * (canvas.clientWidth - 2)}px 0/2px 100% no-repeat` : "";
  const loud = new Map();
  for (const track of tracks) {
    const now = playing && heard(track) ? Math.min(1, ((track.level[Math.floor(t / STEP)] ?? 0) / 99) * raised(track)) : 0;
    track.meter.style.transform = `scaleX(${now})`;
    loud.set(track.group, Math.max(loud.get(track.group) ?? 0, now));
  }
  for (const [group, { meter }] of heads) meter.style.transform = `scaleX(${loud.get(group)})`;
  $("time").replaceChildren(Object.assign(document.createElement("b"), { textContent: clock(t) }), [song.loose ? "" : placeText(Math.floor(((t - lineOf(0)) / song.bar) * 16 + 1e-3) / 16 * song.bar + lineOf(0), song), sectionName(sectionAt(t)), song.chords?.find(({ from, to }) => t >= from && t < to)?.name].filter(Boolean).join(" · "));
}
function frame() {
  if (!playing) return;
  keepSending();
  const t = position();
  if (!loop && t >= song.seconds - 0.001) {
    playing = false;
    resting = 0;
    $("play").textContent = "Play";
    follow(0);
    drawAll();
    return;
  }
  if (inView(t)) following = true;
  else if (following && follow(t)) { drawMap(); drawView(); }
  drawOver();
  requestAnimationFrame(frame);
}

// ---- Pointing and copying
function markAt({ offsetX: x, offsetY: y }) {
  let best = null, least = 7; // pixels
  for (const m of marks) {
    if (y < m.track.y || y >= m.track.y + m.track.h) continue;
    const aside = Math.max(m.x - x, 0, x - m.x - m.w), over = struck(m.track) ? 0 : Math.max(m.y - y, 0, y - m.y - m.h);
    const far = aside + over / 100 + Math.abs(x - m.x) / 1e5; // the closest one aside, then the closest note, then the closest start
    if (far < least) [best, least] = [m, far];
  }
  return best;
}
async function copy(text) {
  let done = false;
  try { await navigator.clipboard.writeText(text); done = true; } catch {
    const area = Object.assign(document.createElement("textarea"), { value: text });
    document.body.append(area);
    area.select();
    done = document.execCommand("copy");
    area.remove();
  }
  $("said").textContent = done ? `Copied: ${text}` : `Could not copy it. Select it here: ${text}`;
}
const copyMoment = () => { const t = position(); return copy([song.name, clock(t), placeText(t, song)].filter(Boolean).join(" · ")); };
$("stage").onclick = (event) => {
  const pin = pinAt(event);
  if (pin) return goTo(pin.note);
  const mark = markAt(event), i = tracks.findIndex((track) => event.offsetY >= track.y && event.offsetY < track.y + track.h);
  if (i >= 0) choose(mark?.i ?? i);
  if (!mark) {
    picked = null;
    return jump(start() + (event.offsetX / $("stage").clientWidth) * width());
  }
  picked = mark.hit;
  pickedAt = performance.now();
  drawOver();
  copy(describe(song, mark.track, mark.hit));
};
$("stage").onmousemove = (event) => {
  const mark = markAt(event);
  const pin = pinAt(event);
  $("stage").title = pin ? pin.note.text : mark ? describe(song, mark.track, mark.hit) : "";
  $("stage").style.cursor = drag?.moved || edgeAt(event, $("stage"), start(), width()) ? "ew-resize" : mark && !pin ? "copy" : "pointer";
};

// ---- A stretch: a drag marks it, and its edges can be dragged. A finger scrolls the page instead.
const DRAG = 6; // pixels: less than that is a click
let drag = null, dragged = false;
/** What a drag holds on to: whole bars from far away, beats at 4 bars, sixteenths at 1 or 2. */
const gridStep = () => (count() > 4 ? 1 : count() > 2 ? 1 / 4 : 1 / 16);
const barOf = (t) => (t - lineOf(0)) / song.bar;
/** The edge of the stretch that repeats under the mouse, on an element that shows `seconds` of the song from `from`. */
function edgeAt({ clientX }, element, from, seconds) {
  if (loop?.kind !== "stretch") return null;
  const { left, width: wide } = element.getBoundingClientRect(), far = (edge) => Math.abs(left + ((loop[edge] - from) / seconds) * wide - clientX);
  const edge = far("from") < far("to") ? "from" : "to";
  return far(edge) < DRAG ? edge : null;
}
function markOn(element, from, seconds, grid, open = () => true) {
  const at = ({ clientX }) => { const { left, width: wide } = element.getBoundingClientRect(); return barOf(from() + Math.max(0, Math.min(1, (clientX - left) / wide)) * seconds()); };
  element.addEventListener("pointerdown", (event) => {
    dragged = false;
    if (event.button || event.pointerType === "touch" || !open()) return;
    drag = { element, x: event.clientX, at: at(event), edge: edgeAt(event, element, from(), seconds()) };
  });
  element.addEventListener("pointermove", (event) => {
    if (drag?.element !== element || (!drag.moved && Math.abs(event.clientX - drag.x) < DRAG)) return;
    if (!drag.moved) element.setPointerCapture(event.pointerId);
    drag.moved = true;
    const wanted = drag.edge ? withEdge(stretch, drag.edge, at(event), grid()) : stretchOf(drag.at, at(event), grid());
    drag.stretch = { from: Math.max(lowest(), Math.min(wanted.from, bars() - grid())), to: Math.min(bars(), wanted.to) };
    drag.now = { from: Math.max(0, lineOf(drag.stretch.from)), to: Math.min(song.seconds, lineOf(drag.stretch.to)) };
    $("said").textContent = stretchText(drag.stretch, song);
    drawMap();
    drawOver();
  });
  element.addEventListener("pointerup", () => {
    const { moved, stretch: made } = drag ?? {};
    drag = null;
    if (!moved) return;
    dragged = true; // the click that comes now is the end of the drag
    stretch = made;
    picked = null;
    repeat("stretch");
    copy([song.name, stretchText(stretch, song)].join(" · "));
  });
  element.addEventListener("pointercancel", () => { drag = null; drawAll(); });
  element.addEventListener("click", (event) => { if (dragged) event.stopImmediatePropagation(); dragged = false; }, true);
}
markOn($("stage"), start, width, gridStep);
markOn($("map"), () => 0, () => song.seconds, () => 1);
$("map").onclick = (event) => jump((event.offsetX / $("map").clientWidth) * song.seconds);

// ---- Notes: what the owner writes about a moment, a stretch or a hit, in bars from 0. All of them go to the chat as one text.
const PIN = 16, SAVED = `comments ${versions.map(({ name }) => name).join(", ")}`; // by song: a page that is made again finds them
let notes = [], anchor = null, pickedAt = 0;
let kept = /^(file|https?):$/.test(location.protocol); // the pane of the Claude app has an address of its own, and forgets them when its tab closes
try { notes = JSON.parse(localStorage.getItem(SAVED)) ?? []; } catch { kept = false; }
/** Where a note goes: the hit that was just chosen, or the stretch that repeats, or this moment. */
function placeNow() {
  const mark = picked && (!playing || performance.now() - pickedAt < 8000) && tracks.find(({ hits }) => hits.includes(picked)), t = position();
  if (mark) return { from: barOf(picked.t), track: idOf(mark), place: describe({ ...song, name: "" }, mark, picked) };
  if (loop?.kind === "stretch") return { ...stretch, place: stretchText(stretch, song) };
  return { from: barOf(t), place: [placeText(t, song), clock(t)].filter(Boolean).join(" · ") };
}
function writeNote(open) {
  anchor = open ? { name: song.name, label: song.label, ...placeNow() } : null;
  $("writing").hidden = !open;
  $("said").hidden = open;
  $("noteAt").textContent = anchor?.place ?? "";
  $("noteText").value = "";
  open ? $("noteText").focus() : $("noteText").blur();
}
$("writing").onsubmit = (event) => {
  event.preventDefault();
  const text = $("noteText").value.trim();
  if (text) notes.push({ ...anchor, text, heard: [heardText(tracks, tracks.map(heard), GROUPS), volumesNow()].filter(Boolean).join("; ") });
  writeNote(false);
  if (text) changed(), copyNotes();
};
$("noteText").onkeydown = (event) => { if (event.key === "Escape") writeNote(false); };
async function copyNotes() {
  await copy(notesText(notes, versions.length > 1));
  if ($("said").textContent.startsWith("Copied")) $("said").textContent = notes.length > 1 ? `Your ${notes.length} comments are copied: paste them in the chat.` : "Saved and copied: paste it in the chat, or keep commenting.";
}
/** After a note comes or goes: the list, the button, the drawing and what the browser keeps. */
function changed() {
  try { localStorage.setItem(SAVED, JSON.stringify(notes)); } catch { kept = false; }
  $("kept").textContent = kept ? "They stay saved in this browser." : "They are deleted when you close this tab: copy them first.";
  $("notesButton").disabled = !notes.length;
  $("notesButton").textContent = notes.length ? `Comments (${notes.length})` : "Comments";
  $("notes").firstElementChild.replaceChildren(...notes.map((note, i) => {
    const line = document.createElement("li"), go = Object.assign(document.createElement("button"), { className: "go", title: "Go there" }), drop = Object.assign(document.createElement("button"), { className: "drop", textContent: "Delete", ariaLabel: `Delete comment ${i + 1}` });
    go.append(Object.assign(document.createElement("small"), { textContent: `${i + 1}. ${versions.length > 1 ? `${note.label} · ` : ""}${note.place}` }), note.text);
    go.onclick = () => goTo(note);
    drop.onclick = () => { notes = notes.filter((other) => other !== note); changed(); if (!notes.length) $("notes").hidePopover(); };
    line.append(go, drop);
    return line;
  }));
  drawMap();
  drawOver();
}
/** Goes back to where a note was made: its version, and its stretch or its moment. */
function goTo(note) {
  const version = versions.find(({ name, label }) => name === note.name && label === note.label) ?? versions.find(({ name }) => name === note.name);
  if (!version) return void ($("said").textContent = `This page no longer has the version of that comment: ${note.label}.`);
  change(version);
  const t = lineOf(note.from);
  picked = tracks.find((track) => idOf(track) === note.track)?.hits.find((hit) => Math.abs(hit.t - t) < 1e-4) ?? null;
  pickedAt = performance.now();
  if (note.to === undefined) { if (loop?.kind === "stretch") loop = null; } else { stretch = { from: note.from, to: note.to }; loop = { ...boundsOf("stretch"), kind: "stretch" }; }
  jump(Math.max(0, t));
}
/** The numbers over the bars of the version that is open. */
const pins = () => notes.map((note, i) => {
  const [a, b] = [note.from, note.to ?? note.from].map((bar) => ((lineOf(bar) - start()) / width()) * $("stage").clientWidth);
  return { note, number: i + 1, x: Math.max(0, a), from: a, to: b, wide: Math.min(b, $("stage").clientWidth) - Math.max(0, a) };
}).filter(({ note, from, to }) => note.name === song.name && from < $("stage").clientWidth && to >= 0);
const pinAt = ({ offsetX, offsetY }) => (offsetY >= RULER && offsetY < RULER + LANE ? pins().findLast(({ x }) => offsetX >= x && offsetX < x + PIN) : undefined);

// ---- Versions
/** Opens another version at the same bar, sounding or not. What is off, alone or repeated stays so. */
function change(next) {
  if (next === song) return;
  const when = ctx ? ctx.currentTime + SOON : 0; // read once: the clock can move on while this runs
  const bar = ((playing ? positionAt(passes, when) : resting) - lineOf(0)) / song.bar, name = tracks[chosen] && idOf(tracks[chosen]);
  show(next);
  const t = Math.max(0, Math.min(song.seconds - 0.05, lineOf(bar)));
  if (loop) loop = { ...boundsOf(loop.kind, t), kind: loop.kind };
  if (loop && loop.to - loop.from < 0.05) loop = null; // a shorter version may not have those bars
  showLoop();
  choose(tracks.findIndex((track) => idOf(track) === name));
  if (ctx) route(true); // before anything of this version sounds
  if (playing) restart(t, when);
  else resting = t;
  first = Math.min(first, Math.floor((bars() - 1) / count()) * count());
  follow(t);
  switched();
}
function show(next) {
  ({ tracks, voices = [] } = song = next);
  picked = null;
  makeRows();
  for (const { line, song: own } of maps) if (line) {
    line.classList.toggle("now", own === song);
    line.firstChild.ariaPressed = own === song;
  }
  $("names").firstElementChild.style.height = `${rowsAt()}px`;
  $("names").firstElementChild.replaceChildren(...["Range: drag here", ...(song.chords ? ["Chords (estimated)"] : [])].map((textContent) => Object.assign(document.createElement("span"), { textContent })));
  $("odd").hidden = taken();
  $("more").textContent = song.about ?? (song.silent.length ? `Silent in this version: ${song.silent.join(", ")}.` : "");
}
if (versions.length > 1) {
  $("map").hidden = true;
  $("change").hidden = false;
  $("keys").firstElementChild.append(Object.assign(document.createElement("dt"), { textContent: "V" }), Object.assign(document.createElement("dd"), { textContent: "the next version" }));
  maps = versions.map((version, i) => {
    const line = document.createElement("div"), button = Object.assign(document.createElement("button"), { textContent: `${i + 1}. ${version.label}`, title: version.label });
    const canvas = Object.assign(document.createElement("canvas"), { role: "img", ariaLabel: `The whole version ${version.label}. A click opens it; if it is already open, it jumps to that point.` });
    line.className = "version";
    button.onclick = () => change(version);
    canvas.onclick = (event) => (version === song ? jump((event.offsetX / canvas.clientWidth) * song.seconds) : change(version));
    markOn(canvas, () => 0, () => song.seconds, () => 1, () => version === song);
    line.append(button, canvas);
    $("versions").append(line);
    return { canvas, song: version, line };
  });
}
$("play").onclick = toggle;
$("all").onclick = hearAll;
$("loopBar").onclick = () => setLoop("bar");
$("loopSection").onclick = () => setLoop("section");
$("loopStretch").onclick = () => setLoop("stretch");
$("speed").onchange = () => { $("speed").blur(); setSpeed(+$("speed").value); }; // without the blur, the space bar would open the list again
$("here").onclick = copyMoment;
$("write").onclick = () => writeNote(true);
$("copyNotes").onclick = copyNotes;
$("zoom").onchange = () => { $("zoom").blur(); span = +$("zoom").value; $("free").hidden = true; first = -count(); follow(position()); drawAll(); };

// ---- Two fingers: apart or together they zoom, and aside they move the view. A trackpad sends wheels, with Control in a pinch, and Safari its own events.
const across = (x) => { const { left, width: wide } = $("stage").getBoundingClientRect(); return (x - left) / wide; }, touches = new Map();
let pinch = 1;
$("stage").addEventListener("wheel", (event) => {
  const { deltaX, deltaY, deltaMode, ctrlKey, clientX } = event, unit = deltaMode ? 16 : 1;
  if (!ctrlKey && Math.abs(deltaX) <= Math.abs(deltaY)) return; // the page scrolls
  event.preventDefault();
  if (ctrlKey) zoomAt(across(clientX), Math.exp(Math.max(-30, Math.min(30, deltaY * unit)) / 100));
  else look(first + ((deltaX * unit) / $("stage").clientWidth) * count());
}, { passive: false });
$("stage").addEventListener("gesturestart", (event) => { event.preventDefault(); pinch = 1; });
$("stage").addEventListener("gesturechange", (event) => { event.preventDefault(); zoomAt(across(event.clientX), pinch / event.scale); pinch = event.scale; });
$("stage").addEventListener("pointerdown", (event) => { if (event.pointerType === "touch") touches.set(event.pointerId, across(event.clientX)); });
$("stage").addEventListener("pointermove", (event) => {
  if (!touches.has(event.pointerId)) return;
  const old = [...touches.values()];
  touches.set(event.pointerId, across(event.clientX));
  const now = [...touches.values()], middle = (list) => list.reduce((a, b) => a + b, 0) / list.length, wide = (list) => Math.max(0.02, Math.abs(list[0] - list[1]));
  look(first - (middle(now) - middle(old)) * count());
  if (now.length === 2) zoomAt(middle(now), wide(old) / wide(now));
});
for (const end of ["pointerup", "pointercancel", "pointerleave"]) $("stage").addEventListener(end, (event) => touches.delete(event.pointerId));

const KEYS = {
  Space: toggle, ArrowRight: () => step(1), ArrowLeft: () => step(-1),
  ArrowDown: () => chooseNext(1), ArrowUp: () => chooseNext(-1),
  KeyS: () => press(chosen, "solo"), KeyM: () => press(chosen, "flip"),
  Digit1: () => press("drums", "flip"), Digit2: () => press("bass", "flip"), Digit3: () => press(taken() ? "voice" : "melody", "flip"), Digit4: () => press("other", "flip"), Digit0: hearAll, KeyR: () => setLoop("bar"), KeyT: () => setLoop("stretch"), KeyZ: zoomRange, KeyF: () => fold(tracks[chosen].group), KeyN: () => grow(tracks[chosen]), KeyH: () => setSpeed(speed < 1 ? 1 : 0.5), KeyC: copyMoment, KeyA: () => writeNote(true), "+": () => nudge(1), "=": () => nudge(1), "-": () => nudge(-1),
  KeyV: () => change(versions[(versions.indexOf(song) + 1) % versions.length]),
};
addEventListener("keydown", (event) => {
  if (["SELECT", "INPUT"].includes(event.target.tagName) || event.metaKey || event.ctrlKey || event.altKey || !(KEYS[event.code] ?? KEYS[event.key])) return;
  event.preventDefault();
  // + and - by what they write: their place changes with the keyboard.
  if (!event.repeat || event.code.startsWith("Arrow") || KEYS[event.key]) (KEYS[event.code] ?? KEYS[event.key])();
}, true);
addEventListener("keyup", (event) => { if (event.code === "Space" && event.target.tagName === "BUTTON") event.preventDefault(); }, true);
addEventListener("resize", layout);

// ---- Loading
async function decode(text) {
  const raw = atob(text), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const buffer = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(bytes.buffer);
  // The mark is the loudest sample of the first 0.15 s; the sound starts at a known distance from it. See src/view.mjs.
  const side = buffer.getChannelData(0);
  let mark = 0;
  for (let i = 0; i < 7200; i++) if (Math.abs(side[i]) > Math.abs(side[mark])) mark = i;
  if (Math.abs(side[mark]) < 0.3) throw new Error("the start mark of an audio is missing");
  return { buffer, zero: mark / 48000 + song.lead };
}
async function load() {
  const files = [...document.querySelectorAll(".audio")], sounds = [];
  for (const [i, file] of files.entries()) {
    $("note").textContent = `Loading ${i + 1} of ${files.length}…`;
    sounds.push(await decode(file.textContent));
    file.remove();
  }
  // The first audio of a version is its mix, and the rest are its components. Versions share the ones that are the same.
  for (const version of versions) version.voices = version.audio.map((n, i) => ({ ...sounds[n], track: version.tracks[i - 1], regions: (version.tracks[i - 1] ?? version).regions }));
  voices = song.voices;
  $("play").disabled = false;
  switched();
}
show(song);
document.body.classList.toggle("taken", taken());
if (taken()) {
  $("groupKeys").previousElementSibling.textContent = "1 2 3 4";
  $("groupKeys").textContent = "drums, bass, voice, melody and chords";
}
choose(0);
follow(0);
layout();
changed();
load().catch((error) => { $("note").textContent = `The audio could not be loaded: ${error.message}`; });
