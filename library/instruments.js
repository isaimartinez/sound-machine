// Our instruments: each one takes a part and gives it a sound. A score imports the ones it needs:
//
//   import { bass_ladder } from "../../library/instruments.js";
//   const line = bass_ladder(notes).lpf("<600 900>").gain(0.6).duck(0.9, 0.2);
//
// What the score writes after it wins, so an instrument only holds the sound: no notes, no ducking, no room and no bars.
// `about` says the group of each one, what the page says of it, and the approved score that it comes from, if there is one.
// Never change an instrument that a score uses: write another one with a new name. How to add one: docs/library.md.
import { stack } from "walzerjs";

// ---------------------------------------------------------------- basses

export function bass_sub(p) { return p.sound("sine").shape(0.25).adsr(0.004, 0.1, 0.9, 0.02).gate(0.92).gain(0.6); }
export function bass_tied(p) { return p.sound("sine").shape(0.25).adsr(0.012, 0.1, 1, 0.06).gate(1.01).gain(0.9); }
export function bass_ladder(p) {
  return p.sound("sawtooth").unison(3).detune(0.08).spread(0.1).adsr(0.012, 0.1, 1, 0.06).gate(1.01).ftype("ladder").drive(1.5).hpf(75).lpf(800).gain(0.62);
}
export function bass_lean(p) {
  return p.sound("sawtooth").unison(3).detune(0.09).spread(0.15).adsr(0.012, 0.1, 1, 0.06).gate(1.01).ftype("ladder").drive(1.7).hpf(75).lpf(600).lpenv(0.8).lpdecay(0.25).gain(0.62);
}
export function bass_roller(p) {
  return p.sound("sawtooth").unison(2).detune(0.07).adsr(0.003, 0.11, 0.25, 0.04).gate(0.85).ftype("ladder").drive(2).hpf(90).lpf(2000).lpenv(2).lpdecay(0.09).lpsustain(0.1).gain(1.35);
}
export function bass_reese(p) {
  return stack(
    p.sound("sawtooth").unison(3).detune(0.34).spread(0.4).ftype("ladder").drive(1.8).lpf("[600@3 1500@2 900 2400@2 700@2 1800@2 3200@2 1100 2600]").lpenv(1.4).lpdecay(0.1),
    p.sound("sine").fm("[3 6 2 8]*4").fmh(2).fmdecay(0.12).fmsustain(0.3).distort(1.2).lpf(4500).velocity(0.5),
  ).adsr(0.003, 0.1, 0.85, 0.02).gate(0.88).hpf(115).gain(0.85);
}
export function bass_talk(p) {
  return stack(
    p.sound("sine").fm("[2 7 4 9]*4").fmh("<1 2>").fmdecay(0.18).fmsustain(0.35).distort(1.6),
    p.transpose(12).sound("sawtooth").vowel("[a o e i]*4").distort(1.2).velocity(0.8),
  ).penv("[12 -5 0 7]*4").pdecay(0.06).psustain(0).adsr(0.003, 0.1, 0.8, 0.02).gate(0.86).hpf(90).lpf(5200).gain(0.42);
}
export function bass_gallop(p) {
  return p.sound("sawtooth").ftype("ladder").drive(1.5).adsr(0.003, 0.1, 0.6, 0.03).gate(0.8).hpf(110).lpf(750).lpenv(2.2).lpdecay(0.08).gain(1.05);
}
export function bass_drive(p) {
  return p.sound("sawtooth").unison(3).detune(0.15).spread(0.3).ftype("ladder").drive(1.4).adsr(0.003, 0.1, 0.7, 0.03).gate(0.85).hpf(80).lpf(450).lpenv(1.8).lpdecay(0.08).gain(0.62);
}
export function bass_answer(p) {
  return p.sound("sawtooth").unison(3).detune(0.2).spread(0.6).penv(-5).pattack(0.04).pdecay(0.01).psustain(1).ftype("ladder").drive(1.8)
    .adsr(0.002, 0.14, 0.6, 0.03).gate(0.85).hpf(110).lpf(2600).lpenv(1.5).lpdecay(0.1).gain(1);
}
export function bass_fall(p) {
  return p.sound("sine").shape(0.4).penv(19).pattack(0.002).pdecay(0.7).psustain(0).adsr(0.01, 0.2, 0.9, 0.12).gain(0.75);
}
export function bass_tuba(p) { return p.sound("square").adsr(0.006, 0.16, 0.25, 0.05).lpf(480).lpenv(1).lpdecay(0.08).lpsustain(0).gain(1.15); }
export function bass_engine(p) { return p.sound("sawtooth").adsr(0.003, 0.08, 0.15, 0.03).lpf(560).gain(2.3); }

// ---------------------------------------------------------------- leads

export function lead_festival(p) {
  return stack(
    p.sound("supersaw").unison(7).detune(0.18).spread(1),
    p.transpose(12).sound("supersaw").unison(5).detune(0.2).spread(1).velocity(0.4),
  ).penv(-4).pattack(0.045).pdecay(0.01).psustain(1).adsr(0.002, 0.18, 0.72, 0.05).gate(0.9).distort(0.4).hpf(480).lpf(9500).gain(0.9);
}
export function lead_square(p) {
  return stack(
    p.sound("supersaw").unison(5).detune(0.13).spread(0.6),
    p.transpose(-12).sound("square").velocity(0.55),
  ).adsr(0.002, 0.14, 0.6, 0.06).gate(0.9).distort(0.4).hpf(360).lpf(8500).gain(0.66);
}
export function lead_bend(p) {
  return stack(
    p.sound("supersaw").unison(5).detune(0.16).spread(0.6),
    p.transpose(-12).sound("square").velocity(0.6),
  ).penv(-3).pattack(0.03).pdecay(0.01).psustain(1).adsr(0.002, 0.14, 0.75, 0.05).gate(0.92).distort(0.5).hpf(420).lpf(10000).gain(0.5);
}
export function lead_above(p) {
  return p.sound("supersaw").unison(3).detune(0.1).spread(0.9).adsr(0.03, 0.2, 0.7, 0.2).hpf(500).lpf(7000).vib(5, 0.1).gain(0.42);
}
export function lead_glide(p) {
  return p.sound("sawtooth").unison(3).detune(0.12).spread(0.2).penv("[-3 -2 2 -3]").pattack(0.12).pdecay(0.01).psustain(1).vib(4.6, 0.22)
    .adsr(0.06, 0.2, 0.85, 0.3).gate(1.02).hpf(260).lpf(2200).gain(0.4);
}
export function lead_soft(p) { return p.sound("triangle").unison(2).detune(0.07).adsr(0.05, 0.2, 0.85, 0.25).gate(0.98).lpf(4000).gain(0.9); }
export function lead_halo(p) { return p.sound("sine").adsr(0.08, 0.2, 0.8, 0.4).gate(1).gain(0.14); }
export function lead_hum(p) { return p.sound("triangle").adsr(0.08, 0.2, 0.8, 0.4).vib(5, 0.12).hpf(400).gain(0.13); }
export function lead_cells(p) { return p.sound("sine").fm(1.1).fmh(3).fmdecay(0.12).fmsustain(0.1).adsr(0.003, 0.22, 0, 0.08).lpf(1400).gain(0.72); }

// ---------------------------------------------------------------- chords and pads

export function chord_wall(p) {
  return p.sound("supersaw").unison(7).detune(0.23).spread(1).distort(0.5).adsr(0.003, 0.2, 0.8, 0.04).gate(0.9).hpf(560).lpf(10000).gain(0.5);
}
export function chord_haze(p) { return p.sound("supersaw").unison(5).detune(0.3).spread(1).adsr(0.02, 0.2, 1, 0.05).hpf(1500).lpf(13000).gain(0.42); }
export function chord_pad(p) { return p.sound("supersaw").unison(5).detune(0.16).spread(1).adsr(0.12, 0.3, 0.9, 0.3).hpf(220).lpf(2000).gain(0.27); }
export function chord_breath(p) {
  return stack(p.sound("supersaw").unison(7).detune(0.24).spread(1), p.transpose(-12).sound("sawtooth").velocity(0.5)).distort(0.9).hpf(210)
    .adsr(0.3, 0.05, 1, 0.012).gate(0.98).vib(0.8, 0.08).lpf(900).lpenv(3).lpattack(0.34).lpdecay(0.1).lpsustain(1).gain(0.28);
}
export function chord_cuts(p) {
  return stack(p.sound("supersaw").unison(7).detune(0.24).spread(1), p.transpose(-12).sound("sawtooth").velocity(0.5)).distort(0.9).hpf(210)
    .adsr(0.002, 0.08, 0.8, 0.012).gate(0.85).lpf(9000).gain(0.31);
}
export function chord_jabs(p) { return p.sound("supersaw").unison(7).detune(0.2).spread(1).distort(0.4).adsr(0.003, 0.14, 0.3, 0.06).hpf(280).lpf(5000).gain(0.5); }
export function chord_bed(p) {
  return stack(
    p.sound("supersaw").unison(5).detune(0.14).spread(0.28),
    p.transpose(-12).sound("sawtooth").unison(3).detune(0.1).spread(0.12).velocity(0.6),
  ).adsr(0.25, 0.3, 1, 0.35).gate(1).hpf(180).lpf(1800).gain(0.42);
}
export function chord_wave(p) {
  return p.sound("sawtooth").unison(5).detune(0.16).spread(0.9).adsr(0.012, 0.05, 1, 0.05).gate(1.05).hpf(260)
    .lpf("[500 700 1050 1600 2300 1700 1100 700 500 800 1300 2100 3200 2300 1400 800]").gain(0.62);
}
export function chord_stabs(p) { return p.sound("sawtooth").unison(3).detune(0.1).spread(0.6).adsr(0.003, 0.13, 0.05, 0.08).gate(0.8).hpf(300).lpf(4000).gain(1.15); }
export function chord_calm(p) { return p.sound("supersaw").unison(3).detune(0.09).spread(1).adsr(0.9, 0.6, 0.85, 1.6).lpf(660).gain(0.26); }
export function chord_glow(p) { return p.sound("supersaw").unison(5).detune(0.14).spread(1).adsr(1.1, 0.5, 0.9, 1.6).lpf(640).gain(0.31); }
export function chord_strings(p) { return p.sound("supersaw").unison(5).detune(0.14).spread(1).adsr(0.02, 0.1, 0.7, 0.12).lpf(900).gain(0.5); }

// ---------------------------------------------------------------- wider and brighter, in layers
// What our songs made again lacked: as much at the sides as in the middle over 2 kHz, air from 4 to 14 kHz, sounds that slide,
// and two instruments in one line. Two copies out of tune with each other, one at each side, are what makes them wide.

export function chord_wide(p) {
  return stack(
    p.sound("supersaw").unison(5).detune(0.18).spread(1).hpf(300).lpf(2500),
    p.sound("sawtooth").transpose(-0.09).pan(0).hpf(1200).lpf(15000).velocity(1),
    p.sound("sawtooth").transpose(0.09).pan(1).hpf(1200).lpf(15000).velocity(1),
    p.transpose(12.07).sound("sawtooth").pan(0).hpf(4000).velocity(1),
    p.transpose(11.93).sound("sawtooth").pan(1).hpf(4000).velocity(1),
  ).adsr(0.004, 0.2, 0.85, 0.08).gate(0.95).gain(0.4);
}
export function chord_air(p) {
  return stack(
    p.sound("supersaw").unison(7).detune(0.2).spread(1).hpf(400).lpf(2200),
    p.transpose(12.08).sound("sawtooth").pan(0).hpf(3000).velocity(0.9),
    p.transpose(11.92).sound("sawtooth").pan(1).hpf(3000).velocity(0.9),
    p.sound("white").pan(0).hpf(5000).lpf(14000).velocity(0.1),
    p.sound("pink").pan(1).hpf(5000).lpf(14000).velocity(0.32),
  ).adsr(0.15, 0.3, 0.95, 0.4).gate(1).gain(0.35);
}
export function chord_rush(p) {
  return stack(
    p.sound("supersaw").unison(7).detune(0.35).spread(1).distort(0.7).hpf(350).lpf(3500),
    p.sound("pulse").pw(0.2).transpose(0.12).pan(0).hpf(2000).velocity(0.9),
    p.sound("pulse").pw(0.3).transpose(-0.12).pan(1).hpf(2000).velocity(0.9),
    p.transpose(12.1).sound("sawtooth").pan(0).hpf(4000).velocity(1),
    p.transpose(11.9).sound("sawtooth").pan(1).hpf(4000).velocity(1),
  ).penv(-2).pattack(0.05).pdecay(0.01).psustain(1).adsr(0.003, 0.15, 0.7, 0.05).gate(0.85).gain(0.35);
}
export function lead_wide(p) {
  return stack(
    p.sound("supersaw").unison(5).detune(0.14).spread(0.8).hpf(350).lpf(2800),
    p.transpose(-0.1).sound("sawtooth").pan(0).hpf(1500).velocity(0.8),
    p.transpose(0.1).sound("sawtooth").pan(1).hpf(1500).velocity(0.8),
    p.transpose(12.08).sound("square").pan(0.05).hpf(4500).velocity(0.5),
    p.transpose(11.92).sound("square").pan(0.95).hpf(4500).velocity(0.5),
  ).adsr(0.003, 0.16, 0.75, 0.07).gate(0.95).gain(0.45);
}
/** Every note slides from the one before it: .penv("[0 3 -5 2]") says how many semitones the line moves to get to each note. */
export function lead_slide(p) {
  return stack(
    p.sound("sawtooth").unison(3).detune(0.1).spread(0.7).hpf(250).lpf(2800),
    p.transpose(-0.08).sound("square").pan(0.1).hpf(1800).velocity(0.7),
    p.transpose(0.08).sound("square").pan(0.9).hpf(1800).velocity(0.7),
  ).penv("[-3 2 -4 3]").pattack(0.09).pdecay(0.01).psustain(1).adsr(0.012, 0.1, 0.95, 0.06).gate(1.01).gain(0.45);
}
/** Two instruments that take turns in one line, by where they are in the bar: `low` and `high` say with 1 and 0 who plays. */
export function lead_turns(p, low = "1 0", high = "0 1") {
  return stack(
    stack(
      p.sound("sine").velocity(0.35), p.transpose(12).sound("triangle").velocity(1),
      p.transpose(12.07).sound("sawtooth").pan(0).hpf(2500).velocity(0.45), p.transpose(11.93).sound("sawtooth").pan(1).hpf(2500).velocity(0.45),
    ).adsr(0.03, 0.1, 1, 0.06).gate(1.01).mask(low),
    stack(
      p.sound("sine").adsr(0.002, 0.25, 0.5, 0.06), p.sound("white").adsr(0.0005, 0.012, 0, 0.005).hpf(5000).velocity(0.5),
    ).gate(0.9).mask(high),
  ).gain(0.6);
}
/** One tone that falls four semitones in every note: an arpeggio that is not notes. */
export function lead_drops(p) {
  return stack(
    p.sound("sawtooth").unison(3).detune(0.08).spread(0.8).lpf(3000), p.transpose(12.06).sound("sawtooth").pan(0.05).hpf(3000).velocity(0.8), p.transpose(11.94).sound("sawtooth").pan(0.95).hpf(3000).velocity(0.8),
  ).penv(-4).pattack(0.24).pdecay(0.01).psustain(1).adsr(0.004, 0.1, 0.8, 0.04).gate(0.95).hpf(250).gain(0.4);
}
export function bass_wide(p) {
  return stack(
    p.sound("sine").shape(0.3).velocity(1),
    p.transpose(12).sound("sawtooth").ftype("ladder").drive(1.8).hpf(120).lpf(1400).lpenv(1).lpdecay(0.15).velocity(0.6),
    p.transpose(12.1).sound("sawtooth").pan(0).hpf(1200).lpf(9000).velocity(0.3),
    p.transpose(11.9).sound("sawtooth").pan(1).hpf(1200).lpf(9000).velocity(0.3),
  ).adsr(0.004, 0.1, 0.9, 0.04).gate(0.96).gain(0.7);
}

/** Short and dark, as a string held with the palm. */
export function lead_pluck(p) {
  return stack(
    p.sound("sawtooth").unison(3).detune(0.09).spread(0.9).lpf(500).lpenv(2.4).lpdecay(0.045).lpsustain(0).lpq(2),
    p.sound("triangle").lpf(900).velocity(0.7),
    p.sound("pink").adsr(0.0005, 0.008, 0, 0.004).hpf(900).lpf(3500).velocity(0.25),
  ).adsr(0.002, 0.085, 0, 0.025).gate(0.9).hpf(130).gain(1.2);
}
/** The same one without the palm, with two echoes at the sides that keep the time of the song: `apart` is in bars. */
export function lead_pluck_open(p, apart = 3 / 16) {
  const string = (one) => stack(
    one.sound("sawtooth").unison(3).detune(0.09).lpf(1100).lpenv(2.6).lpdecay(0.16).lpsustain(0.1).lpq(2),
    one.sound("triangle").lpf(1500),
  );
  return stack(
    string(p).spread(0.9).velocity(1), string(p.late(apart)).spread(0).pan(0.12).velocity(0.42), string(p.late(2 * apart)).spread(0).pan(0.88).velocity(0.2),
  ).adsr(0.002, 0.42, 0, 0.12).gate(1).hpf(130).gain(0.8);
}
/** A drum that plays notes: each hit falls from an octave and a half over its note. */
export function bass_drum(p) {
  return stack(
    p.sound("sine").shape(0.35).penv(-18).pattack(0.045).pdecay(0.01).psustain(1).adsr(0.001, 0.34, 0, 0.06).velocity(1),
    p.transpose(19).sound("sine").penv(-12).pattack(0.03).pdecay(0.01).psustain(1).adsr(0.001, 0.07, 0, 0.02).velocity(0.3),
    p.sound("pink").adsr(0.0005, 0.02, 0, 0.01).hpf(500).lpf(5000).velocity(0.4),
  ).gate(1).gain(0.8);
}
/** Holds at one level and ends with its note, with no tail: the silence after it is part of the sound. */
export function chord_hold(p) {
  return stack(
    p.sound("supersaw").unison(5).detune(0.16).spread(1).hpf(200).lpf(4200),
    p.sound("pulse").pw(0.3).pan(0.5).hpf(200).lpf(2600).velocity(0.5),
    p.transpose(12.07).sound("sawtooth").pan(0).hpf(3500).velocity(0.6), p.transpose(11.93).sound("sawtooth").pan(1).hpf(3500).velocity(0.6),
  ).distort(0.4).adsr(0.002, 0.05, 0.92, 0.003).gate(1).gain(0.38);
}
/** Brass that opens and closes once in each note: `opens` and `closes` are seconds. */
export function chord_swell(p, opens = 0.4, closes = 0.8) {
  return stack(
    p.sound("sawtooth").unison(5).detune(0.12).spread(0.9).velocity(1), p.transpose(-12).sound("sawtooth").pan(0.5).velocity(0.4),
  ).hpf(150).lpf(320).lpq(1.5).lpenv(3.6).lpattack(opens).lpdecay(closes).lpsustain(0).vib(4.6).vibmod(0.06)
    .adsr(opens * 0.8, closes, 0, 0.1).gate(1).gain(0.42);
}
/** One curve from two octaves under the note up to it, tone and wind together. `seconds` is how long it takes: the length of the note. */
export function lead_rise(p, seconds = 1) {
  return stack(
    p.sound("sawtooth").unison(3).detune(0.15).spread(1).penv(24).pattack(seconds).pdecay(0.01).psustain(1).hpf(200).lpf(700).lpenv(3).lpattack(seconds).lpdecay(0.01).lpsustain(1).velocity(1),
    p.sound("white").pan(0.1).bpf(500).bpq(1.2).bpenv(4).bpattack(seconds).bpdecay(0.01).bpsustain(1).velocity(0.5),
    p.sound("pink").pan(0.9).bpf(500).bpq(1.2).bpenv(4).bpattack(seconds).bpdecay(0.01).bpsustain(1).velocity(0.7),
  ).adsr(seconds * 0.9, 0.01, 1, 0.01).gate(1).gain(0.75);
}
/** A held "ah" made by code, to sit behind a voice and in its silences. For one that slides there is scripts/vowel.py. */
export function lead_aah(p) {
  return stack(
    p.sound("sawtooth").vowel("a").pan(0.5).velocity(1),
    p.transpose(0.09).sound("sawtooth").vowel("a").pan(0.1).velocity(0.7), p.transpose(-0.09).sound("sawtooth").vowel("a").pan(0.9).velocity(0.7),
    p.sound("pink").hpf(3000).lpf(9000).velocity(0.05),
  ).vib(5.2).vibmod(0.12).adsr(0.09, 0.2, 0.9, 0.22).gate(1).hpf(180).gain(1.2);
}

export const about = {
  bass_sub: { group: "bass", note: "grave limpio, notas sueltas", from: "edm/drum-and-bass-2.js", track: "sub" },
  bass_tied: { group: "bass", note: "grave limpio, notas ligadas", from: "practice/round-9-a.js", track: "sub" },
  bass_ladder: { group: "bass", note: "redondo y ligado", from: "practice/round-9-a.js", track: "line" },
  bass_lean: { group: "bass", note: "redondo, con un poco de ataque", from: "edm/piano-wall-full.js", track: "line" },
  bass_roller: { group: "bass", note: "corre entre los bombos", from: "practice/round-9-b.js", track: "roller" },
  bass_reese: { group: "bass", note: "áspero, cambia en cada nota", from: "edm/drum-and-bass-2.js", track: "reese" },
  bass_talk: { group: "bass", note: "como si hablara", from: "edm/future-bass-c-major.js", track: "growl" },
  bass_gallop: { group: "bass", note: "seco, para galopar", from: "edm/big-room-2.js", track: "growl" },
  bass_drive: { group: "bass", note: "sostenido, empuja", from: "edm/festival-zither-long.js", track: "drive" },
  bass_answer: { group: "bass", note: "contesta, con un salto al entrar", from: "edm/festival-zither-long.js", track: "answer" },
  bass_fall: { group: "bass", note: "cae desde arriba", from: "edm/piano-wall-full.js", track: "slide" },
  bass_tuba: { group: "bass", note: "tuba de juguete", from: "beds/playful.js", track: "tuba" },
  bass_engine: { group: "bass", note: "motor de notas cortas", from: "beds/tense.js", track: "engine" },
  bass_wide: { group: "bass", note: "nuevo: centro grave y lados con aire" },
  lead_festival: { group: "lead", note: "grande, dos octavas", from: "edm/festival-zither-long.js", track: "lead" },
  lead_square: { group: "lead", note: "duro, con cuadrada abajo", from: "edm/drum-and-bass-2.js", track: "lead" },
  lead_bend: { group: "lead", note: "duro, cae al entrar", from: "edm/future-bass-c-major.js", track: "lead" },
  lead_above: { group: "lead", note: "segunda voz, con vibrato", from: "edm/festival-zither-long.js", track: "above" },
  lead_glide: { group: "lead", note: "resbala hasta su lugar", from: "edm/piano-wall-full.js", track: "glide" },
  lead_soft: { group: "lead", note: "suave, casi voz", from: "practice/round-9-a.js", track: "voice" },
  lead_halo: { group: "lead", note: "brillo lejano", from: "practice/round-9-a.js", track: "halo" },
  lead_hum: { group: "lead", note: "tarareo", from: "edm/festival-zither-long.js", track: "hum" },
  lead_cells: { group: "lead", note: "campanitas suaves", from: "beds/technology.js", track: "cells" },
  lead_wide: { group: "lead", note: "nuevo: abierto, con aire" },
  lead_slide: { group: "lead", note: "nuevo: cada nota llega resbalando" },
  lead_turns: { group: "lead", note: "nuevo: dos instrumentos se turnan una línea" },
  lead_drops: { group: "lead", note: "nuevo: un tono que resbala en cada nota" },
  chord_wall: { group: "chord", note: "pared ancha y dura", from: "edm/festival-zither-long.js", track: "wall" },
  chord_haze: { group: "chord", note: "solo la parte de arriba", from: "edm/festival-zither-long.js", track: "haze" },
  chord_pad: { group: "chord", note: "lento, se abre", from: "edm/festival-zither-long.js", track: "pad" },
  chord_breath: { group: "chord", note: "entra respirando y se corta", from: "edm/future-bass-c-major.js", track: "wall" },
  chord_cuts: { group: "chord", note: "cortes secos", from: "edm/future-bass-c-major.js", track: "wall" },
  chord_jabs: { group: "chord", note: "golpes cortos", from: "edm/drum-and-bass-2.js", track: "jabs" },
  chord_bed: { group: "chord", note: "cama grande y oscura", from: "edm/piano-wall-full.js", track: "bed" },
  chord_wave: { group: "chord", note: "el filtro va como ola", from: "practice/round-9-a.js", track: "wave" },
  chord_stabs: { group: "chord", note: "acordes cortos entre bombos", from: "practice/round-9-a.js", track: "stabs" },
  chord_calm: { group: "chord", note: "muy lento y oscuro", from: "beds/calm.js", track: "pad" },
  chord_glow: { group: "chord", note: "brillo lento", from: "beds/calm.js", track: "glow" },
  chord_strings: { group: "chord", note: "cuerdas repetidas", from: "beds/tense.js", track: "strings" },
  chord_wide: { group: "chord", note: "nuevo: tanto a los lados como en medio" },
  chord_air: { group: "chord", note: "nuevo: lento, con aire arriba" },
  chord_rush: { group: "chord", note: "nuevo: áspero, cae al entrar" },
  lead_pluck: { group: "lead", note: "nuevo: punteo apagado y corto" },
  lead_pluck_open: { group: "lead", note: "nuevo: el mismo punteo, abierto y con eco" },
  bass_drum: { group: "bass", note: "nuevo: tambor grave que toca notas" },
  chord_hold: { group: "chord", note: "nuevo: se sostiene y corta en seco" },
  chord_swell: { group: "chord", note: "nuevo: metal que se abre y se cierra" },
  lead_rise: { group: "lead", note: "nuevo: sube de corrido, tono y viento" },
  lead_aah: { group: "lead", note: "nuevo: un \"ah\" sostenido, hecho con código" },
};
