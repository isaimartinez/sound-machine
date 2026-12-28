// The page made by sm view: it plays, draws and copies. The arithmetic is in timeline.js, which goes before this.
const song = JSON.parse(document.getElementById("data").textContent), $ = (id) => document.getElementById(id);
const css = getComputedStyle(document.documentElement), color = (name) => css.getPropertyValue(`--${name}`).trim();
const [LINE, STRONG, TEXT, DIM, ODD] = ["line", "strong", "text", "dim", "odd"].map(color);
const GROUPS = { drums: "Batería", bass: "Bajo", melody: "Melodía" };
const SECTIONS = { intro: "Intro", build: "Subida", drop: song.type === "bed" ? "Cuerpo" : "Drop", break: "Pausa", outro: song.type === "bed" ? "Acorde final" : "Final" };
const tracks = song.tracks.map((track) => ({ ...track, color: color(track.group) }));
const BARS = Math.ceil(song.seconds / song.bar - 1e-4), TOP = 22, GROUP = 30, STEP = 0.02;
const SMALLEST = matchMedia("(pointer: coarse)").matches ? 30 : 20; // pixels of a row: a finger needs more
const state = switches(tracks.length);

// ---- Sound. Everything is started on one clock, the one of the AudioContext.
const FADE = 0.003, AHEAD = 2.5; // seconds: the crossfade between passes, and how early the next one is sent
let ctx, output, voices = [], sources = [], passes = [], playing = false, resting = 0, loop = null, jumping = null;

function buildSound() {
  ctx = new AudioContext();
  output = ctx.createGain();
  output.connect(ctx.destination);
  for (const voice of voices) {
    voice.gate = ctx.createGain();
    voice.gate.connect(output);
  }
  route(true);
}
const apart = () => state.on.includes(false);
const heard = (track) => state.on[tracks.indexOf(track)];
/** With everything on, the finished mix sounds and the components are closed. With any component off, the opposite. */
const gainOf = ({ track }) => (track ? (apart() && heard(track) ? track.gain : 0) : apart() ? 0 : 1);
function route(now) {
  if (ctx) for (const voice of voices) now ? (voice.gate.gain.value = gainOf(voice)) : voice.gate.gain.setTargetAtTime(gainOf(voice), ctx.currentTime, 0.008);
}

/** Sends a stretch of the song to every voice, to sound at `when`. Its edges cross with the stretch before and after. */
function send(pass) {
  passes.push(pass);
  for (const { buffer, zero, regions, gate } of voices) for (const [inSong, inFile, seconds] of regions) {
    const from = Math.max(pass.from - FADE, inSong), to = Math.min(pass.to, inSong + seconds);
    if (to - from < 0.001) continue;
    const source = ctx.createBufferSource(), edge = ctx.createGain(), when = pass.when + from - pass.from;
    source.buffer = buffer;
    source.connect(edge).connect(gate);
    if (from < pass.from) edge.gain.setValueAtTime(0, when).linearRampToValueAtTime(1, pass.when);
    if (to === pass.to && pass.to < song.seconds) edge.gain.setValueAtTime(1, when + to - from - FADE).linearRampToValueAtTime(0, when + to - from);
    source.start(when, zero + inFile + from - inSong, to - from);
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
function restart(from) {
  const when = ctx.currentTime + 0.06;
  jumping = from === undefined ? null : { when, from };
  from ??= positionAt(passes, when);
  silence(when);
  passes = passes.filter((pass) => pass.when < when);
  send({ when, from, to: loop ? loop.to : song.seconds });
  keepSending();
}
function keepSending() {
  if (!playing) return;
  for (let last = passes.at(-1); loop && last.when + last.to - last.from < ctx.currentTime + AHEAD; last = passes.at(-1))
    send({ when: last.when + last.to - last.from, from: loop.from, to: loop.to });
  const old = passes.findLastIndex((pass) => pass.when < ctx.currentTime - 2);
  if (old > 0) passes.splice(0, old);
}
setInterval(keepSending, 400); // a tab behind another does not draw, but it must keep sounding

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
    playing = true;
    passes = [];
    restart(resting >= song.seconds - 0.05 ? 0 : resting);
    requestAnimationFrame(frame);
  }
  $("play").textContent = playing ? "Pausa" : "Play";
  drawOver();
}
function jump(t) {
  t = Math.min(song.seconds - 0.05, Math.max(0, t));
  if (loop && (t < loop.from || t >= loop.to)) loop = { ...boundsOf(loop.kind, t), kind: loop.kind };
  if (playing) restart(t);
  else resting = t;
  follow(t);
  drawAll();
}

// ---- Repeat
function boundsOf(kind, t) {
  const b = Math.floor(t / song.bar + 1e-4), section = sectionAt(t);
  return kind === "bar" ? { from: b * song.bar, to: Math.min((b + 1) * song.bar, song.seconds) } : { from: section.from, to: section.to };
}
const sectionAt = (t) => song.sections.findLast(({ from }) => from <= t + 1e-4) ?? song.sections[0];
function setLoop(kind) {
  loop = loop?.kind === kind ? null : { ...boundsOf(kind, position()), kind };
  $("loopBar").ariaPressed = loop?.kind === "bar";
  $("loopSection").ariaPressed = loop?.kind === "section";
  if (playing) restart();
  drawAll();
}

// ---- Rows
let chosen = 0, first = 0, row = 24, marks = [], picked = null;
const count = () => +$("zoom").value || BARS;
const controls = []; // a switch and a Solo button for each group and each row
/** `key` is a number for a row and the name for a group. */
function controlsFor(key, label, color) {
  const inside = typeof key === "number" ? (i) => i === key : (i) => tracks[i].group === key;
  const make = (className, title, act) => {
    const button = Object.assign(document.createElement("button"), { className, title, ariaLabel: `${title}: ${label}` });
    button.onclick = () => {
      if (typeof key === "number") choose(key);
      act === "flip" ? state.flip(inside) : state.solo(key, inside);
      switched();
    };
    return button;
  };
  const flip = make("switch", "Prender o apagar", "flip"), solo = make("solo", "Oír solo", "solo");
  flip.role = "checkbox";
  flip.append(document.createElement("i"));
  flip.style.setProperty("--on", color);
  solo.textContent = "Solo";
  controls.push({ key, inside, flip, solo });
  return [solo, flip];
}
for (const [i, track] of tracks.entries()) {
  const nameOf = (text) => Object.assign(document.createElement("span"), { className: "name", textContent: text });
  if (track.group !== tracks[i - 1]?.group) {
    const head = document.createElement("div"), name = nameOf(GROUPS[track.group]);
    head.className = "group";
    name.style.color = track.color;
    head.append(name, ...controlsFor(track.group, GROUPS[track.group], track.color));
    $("names").append(head);
  }
  const line = document.createElement("div"), meter = document.createElement("span"), name = nameOf(track.label);
  line.className = "row";
  meter.className = "meter";
  meter.append(document.createElement("i"));
  meter.firstChild.style.background = track.color;
  if (ownName(track)) name.append(Object.assign(document.createElement("small"), { textContent: track.name }));
  name.title = `${track.name}: ${track.sounds.join(", ")}`;
  Object.assign(track, { line, meter: meter.firstChild });
  track.odd = new Set(track.group === "drums" ? oddBars(track.hits, song.bar, song.sections) : []);
  line.append(meter, name, ...controlsFor(i, `${track.label} (${track.name})`, track.color));
  line.onclick = () => choose(i);
  $("names").append(line);
}
function choose(i) {
  chosen = Math.max(0, Math.min(tracks.length - 1, i));
  tracks.forEach((track, k) => track.line.classList.toggle("chosen", k === chosen));
}
/** Presses the switch ("flip") or the Solo button ("solo") of a row or a group, if the song has it. */
const press = (key, which) => controls.find((control) => control.key === key)?.[which].click();
function hearAll() {
  state.reset();
  switched();
}
function switched() {
  for (const { key, inside, flip, solo } of controls) {
    const on = state.on.filter((_, i) => inside(i));
    flip.ariaChecked = on.every(Boolean) ? "true" : on.some(Boolean) ? "mixed" : "false";
    solo.ariaPressed = state.alone === key;
  }
  for (const track of tracks) track.line.classList.toggle("off", !heard(track));
  route();
  $("all").disabled = !apart();
  $("note").textContent = apart() ? "Oyes los componentes sueltos, en mono y sin el acabado final." : "Oyes la mezcla final.";
  layout();
}

// ---- Drawing. `view` is drawn when something changes; `over`, with what moves, in every frame.
const start = () => first * song.bar, width = () => count() * song.bar;
function follow(t) {
  const b = Math.floor(t / song.bar + 1e-4);
  if (b >= first && b < first + count()) return false;
  first = Math.floor(b / count()) * count();
  return true;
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
function layout() {
  const groups = new Set(tracks.map((track) => track.group)).size;
  row = Math.max(SMALLEST, Math.min(38, Math.floor((innerHeight - $("grid").getBoundingClientRect().top - scrollY - TOP - groups * GROUP - 90) / tracks.length)));
  let y = TOP;
  for (const [i, track] of tracks.entries()) {
    if (track.group !== tracks[i - 1]?.group) y += GROUP;
    track.y = y;
    track.line.style.height = `${row}px`;
    y += row;
  }
  $("stage").style.height = `${y}px`;
  drawAll();
}
function drawAll() { drawMap(); drawView(); drawOver(); }

function drawMap() {
  const [g, w] = fit($("map"), 46), x = (t) => (t / song.seconds) * w;
  g.fillStyle = "#252b30";
  g.fillRect(x(start()), 0, x(width()), 46);
  g.fillStyle = "#6d7881";
  for (let i = 0; i < w; i += 2) {
    const h = ((song.level[Math.floor((i / w) * song.level.length)] ?? 0) / 99) * 28;
    g.fillRect(i, 46 - h, 1.4, h);
  }
  for (const { name, from, to } of song.sections) {
    g.fillStyle = STRONG;
    g.fillRect(x(from), 0, 1, 46);
    g.fillStyle = TEXT;
    if (g.measureText(SECTIONS[name] ?? name).width + 8 < x(to - from)) g.fillText(SECTIONS[name] ?? name, x(from) + 5, 12);
  }
  if (loop) { g.strokeStyle = TEXT; g.strokeRect(x(loop.from) + 0.5, 0.5, Math.max(3, x(loop.to - loop.from) - 1), 45); }
}

function drawView() {
  const height = tracks.at(-1).y + row, [g, w] = fit($("view"), height), from = start(), n = count(), x = (t) => ((t - from) / width()) * w;
  const steps = n <= 8 ? 16 : n <= 16 ? 4 : 1, barWide = w / n;
  for (let i = 0; i <= n * steps; i++) {
    const isBar = i % steps === 0, isBeat = i % (steps / 4) === 0;
    g.fillStyle = isBar ? STRONG : isBeat ? "#30373d" : "#1d2226";
    g.fillRect((i / steps) * barWide, isBar ? 0 : TOP, 1, height);
  }
  for (const track of tracks) for (const b of track.odd) if (b >= first && b < first + n) {
    g.fillStyle = ODD;
    g.globalAlpha = 0.2;
    g.fillRect(x(b * song.bar), track.y, barWide, row - 1);
    g.globalAlpha = 1;
    g.fillRect(x(b * song.bar), track.y, barWide, 2);
  }
  const every = Math.ceil(26 / barWide);
  for (let i = 0; i < n; i++) if (i % every === 0 && first + i < BARS) {
    const b = first + i, section = song.sections.find((s) => Math.abs(s.from - b * song.bar) < 0.01), label = barWide > 70 ? `Compás ${b + 1}` : `${b + 1}`;
    g.fillStyle = section ? TEXT : DIM;
    g.fillText(section && barWide > 110 ? `${label} · ${SECTIONS[section.name] ?? section.name}` : label, i * barWide + 5, 14);
  }
  for (const s of song.sections) if (s.from >= from && s.from < from + width()) { g.fillStyle = TEXT; g.fillRect(x(s.from), 0, 2, height); }

  marks = [];
  for (const [i, track] of tracks.entries()) {
    const bottom = track.y + row;
    g.fillStyle = LINE;
    g.fillRect(0, bottom - 1, w, 1);
    g.fillStyle = track.color;
    g.globalAlpha = heard(track) ? 0.2 : 0.06;
    for (let px = 0; px < w; px += 2) { // what really sounds, behind the marks
      const h = Math.sqrt((track.level[Math.floor((from + (px / w) * width()) / STEP)] ?? 0) / 99) * (row - 3);
      if (h > 1) g.fillRect(px, bottom - 1 - h, 2, h);
    }
    g.globalAlpha = heard(track) ? 1 : 0.25;
    const notes = track.hits.map((hit) => hit.note ?? 0), low = Math.min(...notes), high = Math.max(...notes);
    for (const hit of track.hits) {
      if (hit.t + hit.d < from || hit.t >= from + width()) continue;
      const left = x(hit.t), mark = track.group === "drums"
        ? { h: 4 + hit.force * (row - 8), wide: Math.max(2, Math.min(5, barWide / 40)) }
        : { h: Math.max(3, Math.min(5, row / 6)), wide: Math.max(2, (hit.d / width()) * w - 1.5) };
      const y = track.group === "drums" ? bottom - 2 - mark.h : track.y + 3 + (high > low ? (high - (hit.note ?? 0)) / (high - low) : 0.5) * (row - 7 - mark.h);
      g.fillRect(left, y, mark.wide, mark.h);
      marks.push({ i, track, hit, x: left, y, w: mark.wide, h: mark.h });
    }
    g.globalAlpha = 1;
  }
}

function drawOver() {
  const t = position(), height = tracks.at(-1).y + row, [g, w] = fit($("over"), height), x = ((t - start()) / width()) * w;
  if (loop) {
    const [a, b] = [loop.from, loop.to].map((s) => Math.max(0, Math.min(w, ((s - start()) / width()) * w)));
    g.fillStyle = "rgba(0,0,0,.38)";
    g.fillRect(0, 0, a, height);
    g.fillRect(b, 0, w - b, height);
  }
  g.fillStyle = "#fff";
  if (playing) for (const { track, hit, ...m } of marks) if (heard(track) && t >= hit.t && t < hit.t + Math.max(hit.d, 0.09)) g.fillRect(m.x - 1, m.y - 1, m.w + 2, m.h + 2);
  if (picked) for (const m of marks) if (m.hit === picked) { g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.strokeRect(m.x - 4, m.track.y + 1, Math.max(m.w, 3) + 8, row - 3); }
  if (x >= 0 && x <= w) g.fillRect(x - 1, 0, 2, height);
  $("map").style.background = `linear-gradient(#fff,#fff) ${(t / song.seconds) * ($("map").clientWidth - 2)}px 0/2px 100% no-repeat`;
  for (const track of tracks) track.meter.style.transform = `scaleX(${playing && heard(track) ? (track.level[Math.floor(t / STEP)] ?? 0) / 99 : 0})`;
  $("time").replaceChildren(Object.assign(document.createElement("b"), { textContent: clock(t) }), `${placeText(Math.floor((t / song.bar) * 16 + 1e-3) / 16 * song.bar, song.bar)} · ${SECTIONS[sectionAt(t).name] ?? sectionAt(t).name}`);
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
  if (follow(t)) { drawMap(); drawView(); }
  drawOver();
  requestAnimationFrame(frame);
}

// ---- Pointing and copying
function markAt({ offsetX: x, offsetY: y }) {
  let best = null, least = 7; // pixels
  for (const m of marks) {
    if (y < m.track.y || y >= m.track.y + row) continue;
    const aside = Math.max(m.x - x, 0, x - m.x - m.w), over = m.track.group === "drums" ? 0 : Math.max(m.y - y, 0, y - m.y - m.h);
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
  $("said").textContent = done ? `Copiado: ${text}` : `No se pudo copiar. Selecciónalo aquí: ${text}`;
}
const copyMoment = () => { const t = position(); return copy(`${song.name} · ${clock(t)} · ${placeText(t, song.bar)}`); };
$("stage").onclick = (event) => {
  const mark = markAt(event), i = tracks.findIndex((track) => event.offsetY >= track.y && event.offsetY < track.y + row);
  if (i >= 0) choose(i);
  if (!mark) return jump(start() + (event.offsetX / $("stage").clientWidth) * width());
  picked = mark.hit;
  drawOver();
  copy(describe(song, mark.track, mark.hit));
};
$("stage").onmousemove = (event) => {
  const mark = markAt(event);
  $("stage").title = mark ? describe(song, mark.track, mark.hit) : "";
  $("stage").style.cursor = mark ? "copy" : "pointer";
};
$("map").onclick = (event) => jump((event.offsetX / $("map").clientWidth) * song.seconds);
$("play").onclick = toggle;
$("all").onclick = hearAll;
$("loopBar").onclick = () => setLoop("bar");
$("loopSection").onclick = () => setLoop("section");
$("here").onclick = copyMoment;
$("zoom").onchange = () => { first = -count(); follow(position()); drawAll(); };

const KEYS = {
  Space: toggle, ArrowRight: () => jump(position() + song.bar), ArrowLeft: () => jump(position() - song.bar),
  ArrowDown: () => choose(chosen + 1), ArrowUp: () => choose(chosen - 1),
  KeyS: () => press(chosen, "solo"), KeyM: () => press(chosen, "flip"),
  Digit1: () => press("drums", "flip"), Digit2: () => press("bass", "flip"), Digit3: () => press("melody", "flip"), Digit0: hearAll, KeyR: () => setLoop("bar"), KeyC: copyMoment,
};
addEventListener("keydown", (event) => {
  if (event.target.tagName === "SELECT" || event.metaKey || event.ctrlKey || event.altKey || !KEYS[event.code]) return;
  event.preventDefault();
  if (!event.repeat || event.code.startsWith("Arrow")) KEYS[event.code]();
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
  if (Math.abs(side[mark]) < 0.3) throw new Error("falta la marca de inicio de un audio");
  return { buffer, zero: mark / 48000 + song.lead };
}
async function load() {
  const files = [...document.querySelectorAll(".audio")];
  for (const [i, file] of files.entries()) {
    $("note").textContent = `Cargando ${i + 1} de ${files.length}…`;
    const track = tracks[i - 1]; // the first one is the mix
    voices.push({ ...(await decode(file.textContent)), track, regions: track ? track.regions : song.regions });
    file.remove();
  }
  $("play").disabled = false;
  switched();
}
if (song.silent.length) $("more").textContent = `No suenan en esta versión: ${song.silent.join(", ")}.`;
choose(0);
layout();
load().catch((error) => { $("note").textContent = `No se pudo cargar el audio: ${error.message}`; });
