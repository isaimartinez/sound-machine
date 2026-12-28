# Taking a finished song apart

`sm apart song.mp3` writes one page, `out/apart/<id>.html`: the song in the [live view](view.md), with a row per part that can really be separated.
It is for hearing what a song is made of. Everything on the page is an estimate from the audio, and the page says so.

**In short:** the kick, the bass and the drums as a whole come out well, and tempo, bar lines and most chords are right. The snare and the hats are only a rough split.
A lead synth can land in the voice row when nobody sings. The line in front of the rest can be followed when it leads, and not when it is buried. Two synths that play the same chords cannot be told apart.

It runs on this machine, on the processor, and sends nothing. It needs demucs, with weights that are already on disk.

## Private

The songs belong to others. The page and the parts stay in `out/`, which git ignores, and the page has a number or a piece of a hash (`ref-5`, `song-4c6a2f47`), never the name of the song or the artist.
No separated audio goes into a song of ours. See decisions 15 and 16 in [decisions.md](decisions.md).

## What the page shows

| Row | Where it comes from | Marks |
| --- | --- | --- |
| Kick, Snare o clap, Hats y agudos | A **split** of the drums | Each hit |
| Otro golpe grave | A split, only when there is one | Hits of a low drum that is higher than the kick. Which drum it is, nobody knows |
| Lo que sobra | What no hit explains: toms, noise, hand drums, leftovers | None |
| Bajo | **Separated** by the model | Estimated notes, with their names |
| Voz | Separated | Where something sounds, not the words or the notes |
| Línea principal | A **split** of the rest: the note that is heard most, with its overtones | Its notes. The octave can be wrong |
| Acordes y fondo | What is left of the rest: chords, effects and leftovers of the line | Where something enters, not which note |

Each row says "separado", "división", or "casi nada" when it is 30 dB or more under the song. Above them, an estimated chord for each stretch, and the sections by how full they are: a computer hears that, not which one is the hook.
With everything on, it plays the original file. With anything off, it plays the parts, in mono. The controls are the ones of the live view, with 3 for the voice and 4 for the rest.

A song without a steady beat of four gets a line every few seconds, and no bars or chords.

## How it works

1. `htdemucs` separates drums, bass, voice and the rest, with no random shift.
2. Kicks and snares come from `detect_hits.py` ([hit-detection.md](hit-detection.md)), with softer limits. Hats are jumps over 6 kHz that are not the click of another drum.
3. Kicks that sound 1.3 times or more above the usual pitch of the kicks, when there are at least 8, are another drum.
4. Each drum gets one or two sounds, learnt first from the moments when it plays alone. The drums are then shared between them. The rows add up to the separated drums, sample by sample.
5. The bass gives notes from its pitch. Tempo, bar line, key and sections come from `taste.py` ([taste.md](taste.md)), and the chords from the notes of all but the drums, half a bar at a time or longer.
6. In what is neither drums, bass nor voice, the note that is heard most is followed, by itself and by its overtones; the line prefers to move little.
   The row takes the sound around that note and its overtones, and the other row is what is left. The two add up to the separated part.

What stays on disk is the page, `apart.json`, and the four separated parts in FLAC, so that a second run does not separate again. The rows are inside the page.

No language model and no chance: the same file gives the same page. Made twice, the page of `ref-5` was the same byte by byte.

## Is it right?

Measured on 2026-12-28 with songs of ours, where the true parts and the true times are known: `node scripts/apart_truth.mjs scores/…`, then `scripts/apart_test.py separate` and `score`.

The limits of the hits were chosen while looking at the first five songs, and the rule of the other low drum at `tribal-electronic` and `big-room-2`. The rest were not used to choose anything.

**The audio of each row.** First, how much of what sounds in the row belongs there; then, how much of the true part is in it, and not in other rows. In brackets, a row for a part that the song does not have: its level under the song.

| Song | drums | kick | snare | hats | lo que sobra + otro golpe grave | bass | other | vocals |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| big-room-2 | 82%, 84% | 79%, 88% | 73%, 58% | 78%, 80% | 47%, 23% | 70%, 77% | 86%, 90% | (-61 dB) |
| drum-and-bass-2 | 95%, 96% | 95%, 96% | 81%, 72% | 52%, 48% | (-18 dB) | 84%, 83% | 80%, 87% | (-60 dB) |
| electronic-cumbia | 86%, 85% | 94%, 95% | 82%, 88% | 55%, 75% | 43%, 14% | 98%, 97% | 82%, 94% | (-62 dB) |
| future-bass-c-minor | 91%, 94% | 94%, 91% | 66%, 52% | 74%, 68% | 0%, 4% | 57%, 47% | 76%, 88% | (-15 dB) |
| piano-wall-full | 97%, 98% | 97%, 97% | 66%, 57% | 79%, 72% | 4%, 11% | 94%, 92% | 89%, 93% | (-26 dB) |
| melodic-house | 94%, 97% | 91%, 85% | 37%, 57% | 76%, 83% | 1%, 11% | 96%, 93% | 94%, 93% | (-62 dB) |
| festival-edm | 92%, 97% | 94%, 98% | 72%, 53% | 44%, 74% | 1%, 12% | 92%, 67% | 83%, 89% | (-60 dB) |
| guardian-watch | 50%, 95% | (-31 dB) | (-16 dB) | (-5 dB) | 18%, 11% | 66%, 47% | 77%, 75% | (-41 dB) |
| festival-zither-long | 90%, 94% | 92%, 90% | 65%, 37% | 24%, 36% | 0%, 11% | 93%, 89% | 84%, 83% | (-14 dB) |
| festival-zither-long-voice | 90%, 93% | 92%, 91% | 64%, 37% | 24%, 34% | 0%, 11% | 92%, 87% | 82%, 82% | 69%, 89% |
| future-bass-b-aggressive | 92%, 95% | 91%, 86% | 69%, 53% | 40%, 68% | 0%, 6% | 65%, 55% | 79%, 88% | (-16 dB) |
| tribal-electronic | 93%, 92% | 88%, 80% | 53%, 79% | 45%, 83% | 60%, 42% | 86%, 71% | 70%, 93% | (-55 dB) |
| round-7 | 98%, 98% | 97%, 98% | 44%, 58% | 66%, 57% | 1%, 3% | 96%, 96% | 97%, 98% | (-62 dB) |

`guardian-watch` has no kick, snare or hats, and no beat.

**The marks.** Found of true, and `+` those that are not there. A hit counts within 50 ms. "Attacks" are the moments when something enters in the rest: the marks of "Acordes y fondo". `?` is a key that the page gives as unsure.

| Song | bpm | line, in beats | kicks | another low drum | snares | hats | bass notes: found, right, octave | attacks | chords, roots | key |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| big-room-2 | 127.99 of 128 | -0.01 | 37/37 +8 | none | 18/26 +0 | 60/62 +46 | 53, 51, 41 of 75 +6 | 68/82 +3 | 13, 13 of 13 | F minor? |
| drum-and-bass-2 | 174.03 of 174 | 0.01 | 45/45 +0 | none | 21/97 +4 | 174/261 +13 | 55, 53, 52 of 128 +11 | 91/160 +8 | 22, 22 of 25 | E minor? |
| electronic-cumbia | 100.00 of 100 | 0.0 | 25/25 +0 | none | 16/28 +2 | 29/64 +55 | 30, 30, 30 of 30 +0 | 65/74 +1 | 15, 15 of 19 | A minor |
| future-bass-c-minor | 150.01 of 150 | 0.0 | 53/53 +0 | none | 17/32 +0 | 87/115 +17 | 51, 45, 44 of 97 +16 | 102/154 +13 | 26, 26 of 29 | D minor |
| piano-wall-full | 118.01 of 118 | 0.02 | 212/226 +1 | none | 81/82 +0 | 616/870 +0 | 144, 101, 101 of 232 +181 | 238/437 +289 | 79, 79 of 102 | E minor |
| melodic-house | 120.02 of 120 | 0.01 | 47/47 +1 | none | 9/43 +0 | 115/168 +6 | 40, 40, 40 of 40 +4 | 121/205 +0 | 8, 8 of 16 | C# minor? |
| festival-edm | 128.00 of 128 | 0.0 | 16/16 +0 | none | 17/39 +0 | 17/64 +37 | 29, 29, 29 of 48 +1 | 42/48 +10 | 8, 8 of 8 | Bb major? |
| guardian-watch | 45% of its kicks miss a steady grid and they slide 0.11 sixteenths: the tempo drifts, or there is no clear pulse | – | 0/0 +29 | none | 0/0 +1 | 0/0 +71 | 20, 16, 16 of 73 +9 | 67/249 +3 | – | C major? |
| festival-zither-long | 128.02 of 128 | 0.01 | 80/105 +1 | none | 32/140 +0 | 201/339 +52 | 128, 112, 55 of 293 +35 | 163/310 +74 | 87, 87 of 90 | E major? |
| festival-zither-long-voice | 128.02 of 128 | 0.01 | 80/105 +1 | none | 31/140 +0 | 185/339 +53 | 129, 110, 54 of 293 +36 | 158/310 +63 | 86, 86 of 90 | E major? |
| future-bass-b-aggressive | 155.08 of 155 | 0.02 | 64/67 +0 | none | 19/28 +0 | 94/115 +26 | 53, 47, 46 of 95 +6 | 107/169 +9 | 20, 20 of 26 | D major? |
| tribal-electronic | 123.97 of 124 | -0.01 | 39/41 +10 | 19/170 +0 | 16/16 +9 | 124/184 +1 | 41, 37, 37 of 56 +11 | 50/74 +11 | 14, 14 of 14 | D minor? |
| round-7 | 117.00 of 117 | 0.0 | 108/108 +0 | none | 52/56 +0 | 254/282 +1 | 40, 20, 20 of 58 +41 | 111/267 +96 | 40, 40 of 48 | E major? |

In `festival-zither-long-voice`, with two sung takes on top, the voice sounds in 37% of the time; marked in 89% of it, and in 40% of the rest.

### The rest, split in two

The owner asked for it: "veo mucho valor en que desmenuzes 'Lo demás' tambien". Measured against each synth rendered alone (`node scripts/apart_tracks.mjs scores/…`).
"Before" is how much of the separated rest was the tune: the row has to be purer than that to be worth something. The method was chosen on the last nine songs; the first two were kept apart.

| Song | there is a tune | before | Línea principal: right, caught | Acordes y fondo: right, caught | a note is written | right note | right octave | written with no tune |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| round-7 | 94% | 8% | 8%, 44% | 72%, 66% | 99% | 42% | 24% | 48% |
| piano-wall-full | 89% | 31% | 24%, 43% | 50%, 70% | 98% | 86% | 82% | 79% |
| big-room-2 | 61% | 56% | 59%, 67% | 37%, 67% | 97% | 75% | 46% | 73% |
| drum-and-bass-2 | 64% | 66% | 75%, 80% | 31%, 77% | 100% | 94% | 86% | 71% |
| future-bass-c-minor | 68% | 42% | 56%, 68% | 44%, 81% | 95% | 83% | 63% | 52% |
| future-bass-b-aggressive | 41% | 30% | 44%, 66% | 50%, 76% | 92% | 88% | 85% | 54% |
| festival-zither-long | 90% | 54% | 51%, 66% | 41%, 72% | 97% | 79% | 70% | 60% |
| electronic-cumbia | 55% | 56% | 84%, 82% | 47%, 84% | 100% | 98% | 98% | 53% |
| festival-edm | 65% | 37% | 57%, 76% | 50%, 69% | 100% | 84% | 56% | 69% |
| melodic-house | 85% | 48% | 66%, 71% | 67%, 87% | 100% | 88% | 79% | 66% |
| tribal-electronic | 28% | 65% | 50%, 45% | 9%, 70% | 94% | 60% | 52% | 75% |

- **When the tune leads, it works:** in seven of the nine songs the row is purer than what it came from, and in six of the nine the note is right 83 to 98 % of the time, without counting the octave. In `festival-zither-long` and `tribal-electronic` the row is less pure than the part it came from.
- **When the tune is buried, it does not:** in `round-7` the note is right 42 % of the time and the row holds 8 % of tune. In `piano-wall-full` the notes are right (86 %), and the audio is less pure than before.
- **It also writes notes where there is no tune:** in half to four fifths of that time. That is why the row is called "Línea principal" and not "Melodía".
- **Tried and left out:** held against struck sounds (hardly better than cutting the part in half), what is in the centre against what is wide (no better than that), and what moves against what stays (a little better, and less than following the note).

### The voice alone, and the song without it

The owner asked for it: "en ocasiones o te pediré que extraigas la voz para hacer un remix, o que la quites de la pista". `sm apart song.mp3 --voice` also writes, in the folder of the song:

- `ref-5-voz.wav`, the voice alone, and `ref-5-sin-voz.wav`, the original minus that voice. Stereo, 24 bits, at the rate of the original, from the same sample as the original. Together they add up to it.
- `ref-5-voz.txt`: tempo, first bar line, key, and the seconds that may sound worst.

They are written only when asked. A program that does not remove the silence that an MP3 has at its start puts the MP3 some 25 ms late against them: line it up by ear, or use the two files and not the MP3.

Measured on 37 s of five songs of ours, with a sung take on top, 4 dB under the song (`scripts/apart_test.py without SUNG.wav 48.7-86.3 NAME=START …`). Less is better.

| `htdemucs` | piano-wall-full | future-bass-c-minor | electronic-cumbia | melodic-house | festival-zither-long |
| --- | --- | --- | --- | --- | --- |
| Voice alone: song left in it | -27 dB | -21 dB | -32 dB | -33 dB | -21 dB |
| Voice alone: what is neither | -12 dB | -8 dB | -13 dB | -13 dB | -10 dB |
| Without voice: voice left, original minus voice | -17.6 dB | -20.8 dB | -14.0 dB | -12.8 dB | -15.3 dB |
| Without voice: voice left, sum of the other parts | -17.8 dB | -21.2 dB | -14.2 dB | -12.9 dB | -15.5 dB |
| Wrong while nobody sings, original minus voice | -22.1 dB | -10.9 dB | -30.1 dB | -29.6 dB | -15.5 dB |
| Wrong while nobody sings, sum of the other parts | -22.1 dB | -10.7 dB | -28.3 dB | -28.8 dB | -15.2 dB |

- **Original minus voice** was chosen. Both ways leave the same voice, within half a dB, and this one does less damage where nobody sings in four of five songs, and the same in the fifth.
- **`htdemucs`, not `htdemucs_6s`.** The second takes a little more voice out in four of the five songs, and does more damage: in `electronic-cumbia`, -24.6 dB and not -30.1 while nobody sings, and more song left in the voice in three of the five.
- **What to expect:** with the voice 13 to 21 dB under what it was, it can still be heard where the song is thin. The worst are songs with loud supersaws: the model takes some for a voice, so they are missing from the song and are in the voice.
- **The seconds that may sound worst are a guess.** For the voice alone, where it is lowest against the song: its order agrees with the true one (0.68 to 0.94, where 1 is the same). For the song without voice, where both models disagree: 0.46 to 0.83 in four songs, and nothing in `melodic-house`. Synths taken for a voice are in the list too.
- **It may be better here than with a real song.** The sung takes were separated once before, and nothing here is a real singer in a finished mix.

### What failed

- **A voice that is not there.** Without a singer, the loud lead of `festival-zither-long` and the supersaws of both future bass songs land in the voice row, only 14 to 16 dB under the song. The page warns about it, but cannot tell.
- **The snare.** Soft ghost hits and rolls are missed, and what the row holds is often half other drums.
- **The hats.** Those on top of a kick or a snare are missed, and a guiro or a noise sweep gives extra ones.
- **Lo que sobra** rarely holds the true percussion. It is a row for leftovers.
- **Short bass notes.** Notes of 50 ms and quick repeats of one note are lost. In `drum-and-bass-2` and `future-bass-b-aggressive`, more than half.
- **The key** was given as sure and wrong: E major for C# minor, which has the same notes. Now it is sure only when the chord of its home lasts half as long again as that of the other home. The three that are still sure are right (A minor, D minor, E minor). This rule was chosen after seeing that song fail.
- **A song without drums.** `guardian-watch` gets kicks that are not there. It gets no bars, which is right.

### Guitar and piano: tried, and left out

`htdemucs_6s` also gives a guitar and a piano. It was tried on 2026-12-28 on pieces of five songs of ours, and the page does not use it:

- In `piano-wall-full` a real upright piano plays 8 dB under the song. The piano row got none of it (62 dB under), and the guitar row 5 %. All of it stayed in the rest.
- In four songs with neither, it invents little: 24 dB under the song at most, a harp that it takes for a guitar.
- For drums, bass and the rest it is no better on the whole: a cleaner bass in `future-bass-c-minor` (74 % right, not 57 %), and less of the lead in `festival-zither-long` (63 % caught, not 84 %).

It is one song with a piano, chopped and with effects, so a plain piano could do better. If a song that matters has a clear piano or guitar, it is worth another try by ear.

The models: `htdemucs` and `htdemucs_6s`, of Demucs 4 (MIT). Weights of the second: `5c90dfd2-34c22ccb.th`, SHA-256 `34c22ccb381c6f9fdbf324f04e1e2fe21aaaf293f5ded163a162697ff9a02ddd`. No separate licence for the weights was looked for.

### What is not proven

- That it works as well with songs of others. All the truth is from songs of ours, made with one engine; only the ear can judge the rest.
- The voice. It was tried with two takes on top of one song, and they had been separated from another backing before, which may make them easier.
- A guitar. No song of ours has one.
- That what is sent to the speakers is on time with the marks, for these pages. It uses the clock of `sm view`, where it was measured.
