# Decisions

## 1. Walzer from npm, pinned to exactly 0.2.0 (2026-12-27)

All use of Walzer lives in `src/engines/walzer.mjs`. The npm package does **not** include the WAV
export command: `scripts/render.ts` is only in the Walzer repository. The package does ship the
compiler and the WASM engine, so our module drives the engine directly.

The Walzer repository has already moved past 0.2.0 with a different score format (`orbits` became
`buses`, `cps` became `bpm`, parameters were renamed). Never mix files from the two. Its public
docs describe the newer version.

## 2. Only cleared recordings (2026-12-27)

The engine module refuses any recording whose licence is not CC0, MIT or Unlicense. The URL and
SHA-256 of every recording used go into the render report. The full `assets.json` registry, with
authors, belongs to phase 1.

## 3. No real voices (2026-12-27)

Walzer bundles CC0 syllables from a real singer (`voxAh`, `voxOh`, …). The sketches do not use them.

## 4. Phase 0 compares two engines (2026-12-27)

The owner changed phase 0: the same three sketches are also made with ACE Music v1 Flash
(instrumental, 30 s, same tempo and key, fixed seed) and judged blind as files A to F.
SheetSage2 and YuE2 must not be installed: their weights are CC BY-NC 4.0.

Weights licence, read in full on 2026-12-27 (ACE Music v1 Flash Community License Agreement,
model revision `24af681c6be59f85cca8213a898de2e0b854ea04`). In our words, not legal advice:

- Running the model means accepting the agreement.
- Commercial use is allowed. Above USD 500,000 of yearly gross revenue, affiliates included, the
  licensor must be told within 30 days and a separate licence is needed after 90 days.
- The licensor claims no rights in the audio, gives no warranty, and the user answers for any
  infringement and indemnifies the licensor.
- Outputs must not train or improve other AI models. No imitation of real singers or artists.
- A service whose main purpose is generating music needs a separate licence.
- A product that uses the model and is available to others must show "ACE Music" linked to
  https://acemusic.ai, in its README and its help output too. Audio files do not need it.

Download on Apple silicon: `lm-mlx-4bit`, `drafter`, `dit` and `decoder`, about 10.9 GB. Nothing is
installed until the owner agrees.
