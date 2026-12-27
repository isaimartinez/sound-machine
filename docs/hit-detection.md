# Finding kicks and snares in finished audio

`scripts/detect_hits.py` estimates when each kick and each snare or clap sounds, using only the
audio. It is for engines that do not tell us the times. Scores made with Walzer do not need it.

**In short:** main snare and clap hits are reliable when the drums are not crowded, and land within
about 2 ms. Among hand drums, about half of what it reports as snares are not snares. Soft snare
rolls are not found.

## Method

1. htdemucs separates the drums, with no random shift, so a run can be repeated.
2. **Kicks:** a jump in 35-110 Hz that keeps sounding, placed at a fifth of its climb.
3. **Snares and claps:** each jump in 1-4 kHz is placed at the steepest climb of the drums' level
   and kept only if it has the shape of a snare or clap. A snare fills the middle of the spectrum
   with noise; other drums leave a hole there or ring at a few pitches.

| Test | Rejects |
| --- | --- |
| 1-4 kHz jumps 20 dB or more | hand drums and shakers |
| 2-4 kHz is at most 15 dB below 150-400 Hz | kicks, toms, congas |
| 1-2 kHz is at most 13 dB below the strongest band above 4 kHz | hi-hats |
| 2-4 kHz is noise (flatness 0.45 or more) | claves, marimba |
| at most 17 dB below the song's strongest snare | quiet leftovers |

Levels are measured 15 to 75 ms after the hit, when the click of a kick has gone.

## Results

Measured on 2026-12-27 against the exact times from `scripts/true-hits.mjs`. A hit counts as found
within 50 ms. The rules were tuned on the first three songs. `festival-edm` was held out and run once,
after the detector was committed; nothing was changed afterwards.

### Snares and claps

| Song | | Found | Extra | Single hits | Roll hits | Median | Worst |
| --- | --- | --- | --- | --- | --- | --- | --- |
| melodic-house | before | 34/43 | 34 | 15/15 | 19/28 | 1.0 ms | 2.0 ms |
| | after | 16/43 | 0 | 15/15 | 1/28 | 0.0 ms | 2.0 ms |
| tribal-electronic | before | 16/16 | 92 | 16/16 | none | 1.4 ms | 9.8 ms |
| | after | 16/16 | 15 | 16/16 | none | 1.4 ms | 9.8 ms |
| electronic-cumbia | before | 16/28 | 0 | 16/16 | 0/12 | 1.0 ms | 2.0 ms |
| | after | 16/28 | 0 | 16/16 | 0/12 | 1.0 ms | 2.0 ms |
| **festival-edm (held out)** | before | 17/39 | 0 | 11/15 | 6/24 | 1.0 ms | 2.3 ms |
| | after | 17/39 | 0 | 13/15 | 4/24 | 0.8 ms | 2.3 ms |

The gain is in the extras: 126 before, 15 after. The total found did not go up. It fell in
melodic-house and stayed the same in the held-out song.

### Kicks

The kick code did not change, and every kick time is identical before and after.

| Song | Found | Extra | Median | Worst |
| --- | --- | --- | --- | --- |
| melodic-house | 47/47 | 1 | 2.0 ms | 9.0 ms |
| tribal-electronic | 39/41 | 30 | 5.9 ms | 15.8 ms |
| electronic-cumbia | 25/25 | 0 | 0.0 ms | 7.0 ms |
| festival-edm (held out) | 16/16 | 0 | 0.5 ms | 4.7 ms |

Two full runs on each of the three tuning songs wrote byte-identical `found.json` files. The held-out
song was run only once, so its repeatability was not checked.

## What the misses and extras were

- **The reference is right.** `true-hits.mjs` leaves out no snare or clap recording, and every hit it
  lists is in the score. It did not need changes.
- **All 34 extras in melodic-house were open hi-hats.** The 92 in tribal-electronic were congas,
  darbuka, toms, claves, kicks and hi-hats.
- **Every miss in the tuning songs was in a snare roll.** The main hits were all found, also those on
  top of a kick, so masking by the kick was not the cause.
- **Rolls are soft, not silent.** Most of their hits are 10 to 20 dB below the main hits. In
  electronic-cumbia they still stand above the other instruments over 4 kHz; in melodic-house much of
  the roll is level with the hi-hat or under it.
- **Some old roll matches were luck.** 8 of the 19 in melodic-house fell on an open hi-hat, which is
  probably what the old detector heard.

One thing in the comparison was wrong. A "single hit" was any hit with no neighbour within 0.2 s, so
rolls with a hit every 0.25-0.3 s counted as single hits. A roll is now four or more hits in a row,
each within 0.35 s of the last. Both rows of the table use the new definition. With the old one, single
hits go from 21/23 to 15/23 in melodic-house and from 15/23 to 17/23 in festival-edm.

## Limits

- **Busy hand percussion:** 15 of the 31 snares reported in tribal-electronic are false, mostly
  darbuka and conga together. Stricter limits removed them only by losing real soft claps in
  melodic-house. Do not cut a video on these without checking them.
- **Rolls:** a search for evenly spaced, similar soft hits found 5 to 10 of the 27 roll hits it could
  see in melodic-house and invented 14 to 33 in tribal-electronic, so it was left out.
- **Start and end of the file:** a hit in the first 20 ms or the last 90 ms is never reported. One of
  the two single hits missed in festival-edm is at 0 s. The other is a soft clap on a kick, at 8.9 s.
- **Tight margins:** the limits on the jump and on the lows sit 1 to 3 dB from real hits or from false
  ones.
- **Little variety:** the four songs share the same snare and clap recordings, so even the held-out
  result says little about other sounds. It has not been tested on ACE Music audio, where nobody
  knows the true times.

## Repeat it

```bash
node scripts/render-sketches.mjs melodic-house
node scripts/true-hits.mjs melodic-house
python scripts/detect_hits.py --truth out/sketches/melodic-house.a.wav
```

Python needs demucs. The results go to `out/hits/`, which is not in git.
