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

## 5. Lyria 4 joins the blind test as G and H, for testing only (2026-12-27)

The owner makes two songs by hand on the Google Flow Music website, with the free plan: melodic house
(120 bpm, F# minor) and tribal electronic (124 bpm, D minor). No API and no keys.
`scripts/import_test.py` measures them and packs them like files A to F. Which one is G and which is H
is random, but the owner has heard both while making them, so **G and H are not really blind**.

**The rule: a narrow win for G or H still means Walzer or ACE Music.** The owner decides what is narrow.
Even a clear win does not clear the songs for a video; that needs the licence question settled first.

Why test only: Google does not say that songs from the free plan may be used commercially. What its
public pages said on 2026-12-27, in our words, not legal advice:

- The help pages of the paid Google AI plans list commercial use rights among their Flow Music
  benefits, without defining them: [Plus](https://support.google.com/googleone/answer/16882689?hl=en),
  [Pro](https://support.google.com/googleone/answer/14534406?hl=en) and
  [Ultra](https://support.google.com/googleone/answer/16286513?hl=en). They say nothing about the free plan.
- The [Flow Music pricing page](https://www.flowmusic.app/pricing) and the
  [Lyria 4 page](https://www.flowmusic.app/how-it-works/lyria) never mention commercial use, for any plan.
  They offer the free plan unlimited downloads, which is not a licence.
- [Google's terms](https://policies.google.com/terms) (in force since 30 July 2026; Flow Music's own terms
  link leads there) make no claim of ownership over what its services generate. They neither allow nor
  forbid selling it, and Flow Music leaves the user responsible for other people's rights.
- The same terms forbid using the output to develop AI models, and passing it off as made by a human.

So the free plan is **unclear**: not forbidden, but not granted, and listed as a benefit only of the
paid plans. We found no page that says whether paying later covers songs made before.

How the block works: `assets.json` lists each original and each file cut from it by SHA-256, as
"solo prueba, licencia comercial sin confirmar" (test only, commercial licence not confirmed).
`exportFinal()` in `src/licenses.mjs` refuses those, whatever their name, and also anything that is not
listed, such as a converted copy or a mix. What it cannot do:

- It guards only code in this repository that calls it, and nothing calls it yet: the final export does
  not exist. That export must use `exportFinal()`.
- `content-machine` is another repository and knows nothing of this. Nor does anything stop a person from
  copying a file by hand.
- It trusts the list. Whoever lists a mix as `final` must first check everything that went into it.
