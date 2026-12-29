# Blind test of the reverb

Asked by the owner on 2026-12-29: is a better reverb worth it? They judge by ear, on one page, without knowing which one plays.
**Result, 2026-12-29: 0 of 3. They do not hear the difference, so nothing changes.** The present reverb stays, in new songs too.

## The rule, fixed before they listen

In each of the three stretches, A, B and C are three reverbs and D is an exact copy of one of them. Finding D by luck is 1 in 3.

| D found in | By luck | What follows |
| --- | --- | --- |
| 3 of 3 | 1 in 27 | they hear the difference |
| 2 of 3 (2 or more by luck: about 1 in 4) | 6 in 27 | a second short round, with a new draw |
| 1 or none | 20 in 27 | they do not hear it, and nothing changes |

"No distingo" counts as not found. Even when they hear it, something changes only if they prefer the same alternative with some
consistency. If the present reverb wins, nothing changes. If an alternative wins, it is proposed for new songs only: the approved ones stay.

## The answers

| | A | B | C | D was | They said | They prefer |
| --- | --- | --- | --- | --- | --- | --- |
| Piano | present | network | church | A, the present one | "No distingo" | no preference |
| Hum | present | network | church | A, the present one | "No distingo" | no preference |
| Drums | network | church | present | B, the church | "No distingo" | no preference |

What it says: with the same loudness, tail and balance, the kind of reverb does not matter to this listener in these stretches.
What it does not say: nothing here tried more or less reverb, or a longer or shorter one. Those were made equal on purpose.
It is one listener and one sitting.

## The three reverbs

| | What it is | Author and licence |
| --- | --- | --- |
| Present | Walzer 0.2.0, `roomtype` "generated", which every score uses. Noise that dies away through a filter, the same at every hit. A plain convolution: our own copy of it matches the engine to -108 dB or better | Dominik Scholz, MIT |
| Network | Walzer 0.2.0, `roomtype` "algorithmic", never used here: delays that feed each other. Its tail is about twice as long as `roomsize` says, and it takes no notice of `roompredelay` | Dominik Scholz, MIT |
| Church | 1st Baptist Church, Nashville (`1st_baptist_nashville_balcony.wav`), a recorded room, by convolution. Its direct sound is taken out, and it is played slower or faster to be a bigger or smaller church | Adam Townsell, public domain, in the [OpenAIR library](https://webfiles.york.ac.uk/OPENAIR/IRs/1st-baptist-nashville/) |

The licence of the church was read on 2026-12-29 in the archived copy of its page (openair.hosted.york.ac.uk, page 406, December 2019), since
the site itself does not answer now. Most other rooms there are Attribution Share Alike and some forbid commercial use: check each one.
Cloud Seed (Ghost Note Audio, MIT) was the first idea for the algorithm. It was not used: it means building a program from downloaded code.

## The stretches

| | Rows | Bars | Reverb against dry sound |
| --- | --- | --- | --- |
| Piano | No Wall: `muffled` | 12 to 16, and 5 s of tail | +1.2 dB |
| Hum | No Words: `hum`, `mouth`, `under` | 30 to 34, and 4.5 s | -2.2 dB |
| Drums | No Words: `skin`, `clap` | 14 to 18, and 2.5 s | -10.7 dB |

The rest of each song is left out. No kick ducks these rows there. There is no compressor or limiter in any version.

## What is equal, measured

- Dry sound: the same samples in the three, up to the first echo. Same first sample, same length, same format (MP3, 320 kb/s, no tags).
- Loudness of the 12 files that are heard: -23 LUFS, at most 0.02 apart in a stretch.
- Tail, from 350 to 2800 Hz: within 0.11 s of the present one. It starts where the score asks.
- Balance of lows and highs of the reverb: a smooth filter brings it within 2.7 dB in the piano, 2.2 in the hum and 0.8 in the drums.
- Amount of reverb: the same, but for up to 0.7 dB. The same reverb gives a mix that is louder or softer depending on how its waves meet the dry
  ones; half of that gap goes to the reverb and half to the volume of the file. What is left is a dry sound up to 0.6 dB apart in the piano
  and 0.2 in the other two.
- The page has no names of reverbs, and the two equal sounds are stored scrambled in different ways.

## Making it again

`reverb_test_render.mjs` (the engine), `reverb_test_mix.py` (the three reverbs), `reverb_test_pack.py` (draw, page, `--check`), all in `scripts/`.
The size of the network that gives the same tail was 0.446 for the piano, 0.437 for the hum and 0.382 for the drums. The same input gives the
same audio; only the draw changes. `pack` refuses to draw while a key exists.
