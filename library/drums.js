// Our drums, made of layers: a body, a click or crack, and a tail. What each word of a layer means is in src/library.mjs.
// Never change a sound that a score uses: write another one with a new name, so that finished songs stay as they are.
import { add, filter, noise, shape, silence, tone } from "../src/synth.mjs";

/** The low part of a kick: a tone that falls from `high` to `low` Hz, in the middle. `quick` is how fast it falls, in seconds. */
const thump = ({ high, low, quick, seconds }) => () => {
  const wave = shape(tone(seconds, (t) => low + (high - low) * Math.exp(-t / quick), 0), (t) => Math.min(1, t / 0.0008));
  return { left: wave, right: wave };
};
/** Noise that is another one on each side, so it is as wide as it can be, between two frequencies. */
const hiss = ({ high, low = 18000, seconds, fall }) => (random) => {
  const side = () => shape(filter(filter(noise(random, seconds), "high", high), "low", low), (t) => Math.min(1, t / 0.0005) * Math.exp((-6.9 * t) / fall));
  return { left: side(), right: side() };
};
/** The tail of a clap: a few quick bursts, a little apart on each side, and then the room. */
const hands = ({ seconds, fall }) => (random) => {
  const side = () => {
    const out = silence(seconds);
    for (const at of [0, 0.009, 0.019, 0.028]) add(out, shape(noise(random, 0.02), (t) => Math.exp(-t / 0.003)), { at: Math.max(0, at + random.between(-0.0015, 0.0015)) });
    add(out, shape(noise(random, seconds - 0.03), (t) => 0.6 * Math.exp((-6.9 * t) / fall)), { at: 0.028 });
    return filter(filter(out, "high", 1100), "low", 15000);
  };
  return { left: side(), right: side() };
};
/** Six square waves that do not fit each other, as in a drum machine, a hair apart on each side. */
const metal = ({ seconds, fall }) => (random) => {
  const tones = [317, 465, 565, 822, 1090, 1411].map((hertz) => hertz * random.between(0.995, 1.005));
  const side = (bend) => {
    const out = silence(seconds);
    for (const hertz of tones) add(out, tone(seconds, hertz * 3.1 * bend, random()).map((v) => Math.tanh(v * 6)));
    return shape(filter(filter(out, "high", 7000), "high", 6000), (t) => Math.exp((-6.9 * t) / fall));
  };
  return { left: side(1), right: side(1.004) };
};

const four = [1, 2, 3, 4];

export const sounds = {
  kick_long: {
    group: "kick", note: "largo, 50 Hz, con clic", bus: { drive: 3 },
    takes: four.map((n) => [
      { make: thump({ high: 230, low: 50, quick: 0.022, seconds: 0.5 }), hold: 170, fall: 230 },
      { from: "fsa/kicks/x0xproc1-kick", high: 140, low: 3500, gain: -11, fall: 90 },
      { from: `meadowlark/Snappy/Kickmess Snappy ${n}`, high: 2200, gain: -11, fall: 25 },
      { make: hiss({ high: 4500, seconds: 0.03, fall: 0.022 }), gain: -2 },
    ]),
  },
  kick_full: {
    group: "kick", note: "con cuerpo, de 80 a 250 Hz", bus: { drive: 3 },
    takes: four.map((n) => [
      { make: thump({ high: 230, low: 52, quick: 0.022, seconds: 0.45 }), gain: -3, hold: 130, fall: 200 },
      { make: thump({ high: 260, low: 110, quick: 0.05, seconds: 0.25 }), high: 85, low: 400, gain: 0, hold: 40, fall: 130 },
      { from: `meadowlark/Snappy/Kickmess Snappy ${n}`, high: 2200, gain: -10, fall: 25 },
      { make: hiss({ high: 4500, seconds: 0.03, fall: 0.022 }), gain: -2 },
    ]),
  },
  kick_deep: {
    group: "kick", note: "hondo y suave, 45 Hz", bus: { drive: 2 },
    takes: four.map((n) => [
      { make: thump({ high: 150, low: 45, quick: 0.03, seconds: 0.6 }), hold: 200, fall: 300 },
      { from: `rusty/kick_24_nodamp/kick/oh/k_nodamp_vl6_rr${n}`, high: 300, low: 7000, gain: -17, fall: 90 },
    ]),
  },
  kick_tight: {
    group: "kick", note: "corto y duro, 55 Hz", bus: { drive: 5 },
    takes: four.map((n) => [
      { make: thump({ high: 290, low: 55, quick: 0.016, seconds: 0.26 }), hold: 70, fall: 130 },
      { from: "fsa/kicks/sdbkit-kick", high: 180, low: 6000, gain: -10, fall: 60 },
      { from: `meadowlark/Snappy/Kickmess Snappy ${n + 2}`, high: 3000, gain: -10, fall: 20 },
      { make: hiss({ high: 5000, seconds: 0.03, fall: 0.018 }), gain: -5 },
    ]),
  },
  snare_crack: {
    group: "snare", note: "seca al frente, cola abierta", bus: { drive: 3 },
    takes: four.map((n) => [
      { from: "fsa/snares/distkit-snare", high: 160, gain: 0 },
      { from: `frankensnare/14a_rimshot/oh/sr_vl3_rr${n}`, high: 250, gain: -5, wide: 1.6, fall: 220 },
      { make: hiss({ high: 3500, low: 16000, seconds: 0.22, fall: 0.17 }), gain: -13, at: 4 },
    ]),
  },
  snare_wide: {
    group: "snare", note: "grande y ancha", bus: { drive: 3 },
    takes: four.map((n) => [
      { from: "fsa/snares/x0xproc2-snare", high: 150, gain: 0, wide: 1.5 },
      { from: `rusty/snare_14/rimshot/oh/sn_rims_vl6_rr${n}`, high: 180, gain: -3, wide: 1.4 },
      { make: hiss({ high: 2500, low: 15000, seconds: 0.4, fall: 0.34 }), gain: -15, at: 6 },
    ]),
  },
  snare_dry: {
    group: "snare", note: "de batería, sin cola", bus: { drive: 2 },
    takes: four.map((n) => [
      { from: `virtuosity/mid/snare/mid_snare_center_vl${32 + n}`, high: 120, gain: 0, hold: 40, fall: 200 },
      { from: "fsa/snares/x0xproc1-snare", high: 1800, gain: -9, fall: 90 },
    ]),
  },
  clap_wide: {
    group: "clap", note: "brillante, abierta a los lados", bus: { drive: 2 },
    takes: [[1, 2], [3, 5], [6, 1], [2, 6]].map(([a, b]) => [
      { from: "fsa/claps/distkit-clap", high: 500, gain: -2 },
      { from: `vcsl/Clap_rr${a}`, high: 700, gain: -4, pan: -0.8 },
      { from: `vcsl/Clap_rr${b}`, high: 700, gain: -4, pan: 0.8, at: 3 },
      { make: hiss({ high: 5000, seconds: 0.25, fall: 0.2 }), gain: -15, at: 8 },
    ]),
  },
  clap_tight: {
    group: "clap", note: "corta y al centro", bus: { drive: 3 },
    takes: [1, 3, 5, 6].map((n) => [
      { from: "fsa/claps/x0xproc1-clap", high: 600, gain: 0, hold: 40, fall: 120 },
      { from: `vcsl/Clap_rr${n}`, high: 900, gain: -5, hold: 30, fall: 90 },
    ]),
  },
  clap_room: {
    group: "clap", note: "palmas con cuarto", bus: { drive: 1 },
    takes: [[1, 5], [2, 6], [3, 1], [5, 2]].map(([a, b]) => [
      { make: hands({ seconds: 0.5, fall: 0.42 }), gain: -3 },
      { from: `vcsl/Clap_rr${a}`, high: 500, gain: -2, pan: -0.5 },
      { from: `vcsl/Clap_rr${b}`, high: 500, gain: -2, pan: 0.5, at: 6 },
    ]),
  },
  hat_air: {
    group: "hat", note: "cerrado, de batería, con aire", bus: { level: -3 },
    takes: four.map((n) => [
      { from: `virtuosity/oh/hh/oh_hh_closed_vl4_rr${n}`, high: 3500, gain: 0, hold: 25, fall: 130 },
      { make: hiss({ high: 9000, seconds: 0.07, fall: 0.055 }), gain: -9 },
    ]),
  },
  hat_crisp: {
    group: "hat", note: "cerrado, de máquina, cortito", bus: { level: -3 },
    takes: four.map((n) => [
      { from: "fsa/hihats/x0xproc2-hatclsd", high: 5000, gain: 0 },
      { from: `rusty/hihat_14/tc/oh/ht_tc_vl6_rr${n}`, high: 5000, gain: -4, fall: 70, wide: 1.3 },
    ]),
  },
  hat_metal: {
    group: "hat", note: "metálico, hecho con código", bus: { level: -3 },
    takes: four.map(() => [
      { make: metal({ seconds: 0.12, fall: 0.09 }), gain: -2 },
      { make: hiss({ high: 8000, seconds: 0.08, fall: 0.05 }), gain: -5 },
    ]),
  },
  hat_open: {
    group: "hat", note: "abierto, ancho", bus: { level: -3 },
    takes: [1, 2, 3].map((n) => [
      { from: "fsa/hihats/distkit-hatopen", high: 4500, gain: 0, hold: 130, fall: 260 },
      { from: `virtuosity/oh/hh/oh_hh_open_vl4_rr${n}`, high: 4000, gain: -4, hold: 120, fall: 260 },
    ]),
  },
  hat_short: {
    group: "hat", note: "abierto, corto, para ritmos rápidos", bus: { level: -3 },
    takes: [1, 2, 3].map((n) => [
      { from: "fsa/hihats/distkit-hatopen", high: 4500, gain: 0, hold: 50, fall: 85 },
      { from: `virtuosity/oh/hh/oh_hh_open_vl4_rr${n}`, high: 4000, gain: -4, hold: 45, fall: 85 },
    ]),
  },
  hat_half: {
    group: "hat", note: "medio abierto, de batería", bus: { level: -3 },
    takes: four.map((n) => [{ from: `virtuosity/oh/hh/oh_hh_half_vl4_rr${n}`, high: 3000, hold: 200, fall: 500 }]),
  },
  crash_wide: {
    group: "cymbal", note: "platillo largo y ancho", bus: { level: -3 },
    takes: four.map((n) => [
      { from: `rusty/crash_17/cr/oh/cr_vl5_rr${n}`, high: 500, gain: 0, hold: 1500, fall: 3500 },
      { from: "fsa/cymbals/distkit-crash", high: 2500, gain: -8 },
    ]),
  },
  ride_air: {
    group: "cymbal", note: "ride de batería, con aire", bus: { level: -3 },
    takes: four.map((n) => [{ from: `virtuosity/oh/ride/oh_ride_ride_vl3_rr${n}`, high: 1500, hold: 300, fall: 1200 }]),
  },
  tom_low: {
    group: "perc", note: "tambor grave afinado, 70 Hz", bus: { drive: 3 },
    takes: four.map((n) => [
      { make: thump({ high: 130, low: 70, quick: 0.035, seconds: 0.5 }), hold: 60, fall: 330 },
      { from: `rusty/tom_18/center/oh/t18_vl7_rr${n}`, high: 110, gain: -6, wide: 1.3, fall: 420 },
    ]),
  },
};
