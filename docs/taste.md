# Taste reader

`scripts/taste.py` reads one to three finished songs and writes down how they behave: speed, groove,
holes, energy, texture, how often harmony moves, how much the second drop changes. The profile is used
to write a new song with the same character. It never stores a melody, a chord sequence, lyrics or a
sound, so it cannot be used to copy the song. Everything is estimated from audio.

    . .engines/env.sh
    .engines/demucs/venv/bin/python scripts/taste.py read references/a.mp3 references/b.mp3 --name mix
    .engines/demucs/venv/bin/python scripts/taste.py compare out/edm/new.mp3 --name mix

`read` writes `out/taste/NAME/profile.json` (numbers) and `brief.md` (tables to write from: traits the
songs share, and traits where one side must be chosen). `compare` says which traits of a new song fall
inside the references' range. Being inside the range says nothing about whether the song is good.

Reference audio goes in `references/`, which git ignores, and song titles stay out of committed files.
Files are listed as S1, S2, S3 and identified by hash.

## Method

1. htdemucs separates drums, bass, voice and the rest (no random shift, so it can be repeated).
2. Tempo: the pulse whose multiples explain the onsets and whose bar of four beats repeats.
3. Beat: where kicks and snares fall. Bar line: most kicks, no snare, biggest jumps in level. The grid
   is then fitted to the exact kick times.
4. A bar is at full force when level, lows and drums are all near their top. Runs of those are the drops.
5. Groove, holes, pumping, change and texture are measured only inside the drops.

## Tests

Songs whose scores we have, so the truth is exact: 13 of our pieces and 24 generated ones with random
tempo, swing, ducking, holes, bass and second drop. The tool was tuned on the 13 pieces and 12 generated
songs. The other 12 were measured once, after tuning (two later changes: the pumping limit, which was
raised because of what they showed, and a second cue for odd meters).

| Trait | Tuning (25) | Held out (12) |
| --- | --- | --- |
| Tempo within 0.1 bpm, bar line right | 25 | 12 |
| Full-force bars all right | 22 (1, 1 and 3 bars wrong) | 12 |
| Kicks per step | within 0.2 in 24, one wrong (hand drums heard as kicks) | exact in 12 |
| Snare on 3, or on 2 and 4 (first drop) | right side in 25 | right side in 12 |
| Swing | worst error 0.11, median 0.006 | worst 0.02 |
| Holes, share of the drop | worst error 0.05 | worst 0.04 |
| Second drop: same song part or a new one | same 1.00, new 0.63 or less | same 1.00, new 0.54 or less |
| Bar like the one before | rank correlation 0.89 | 0.85 |
| Harmony movement | rank correlation 0.79 | 0.98 |
| Key, when marked clear | 10 of 10 right | 4 of 4 right |
| Key, when marked unsure | 9 of 15 right | 3 of 8 right |

- **Pumping** is only reported as a yes (6 dB or more). All ten yeses in the generated songs were heavily
  ducked; two heavily ducked songs and all the others get no answer.
- **Silence before a drop**: where the score has none it reads 0, once 0.25 beats. Two songs with a rest of
  1 and 1.5 beats read 1.75 and 1.25, and two with a very quiet run-in read 1.75.
- **Tempo that drifts**: six songs bent by 2 % or more were reported in 17 of 18 cases. A drift of 0.5 to
  1 % may pass, but then bars still line up. None of the 37 steady songs was reported.
- **Not in 4/4**: 16 songs cut to 3/4 and 5/4 were reported in 25 of 32 cases. The misses have an even
  kick and nothing else that marks the bar.
- **Repeatable**: two runs in separate processes give the same `profile.json`, byte for byte.
- **Full length**: a song of 4:23 took 2 minutes on a busy M2 Pro (34 s of processor time) and 6 GB of
  memory at its peak.

A song that is reported gets no bars: only its key, texture and a guess of the tempo are written.

Levels, stereo width, punch and the frequency bands are plain measurements of the mix, so they have no
truth to test against.

## Traits that were removed

They did not agree with the scores: whether the bass answers the tune, new notes per bar, high drum hits
per bar, notes outside the scale. The old `snap` line followed the click of the kick; it now measures what
is left 25 to 80 ms after each step. In busy grooves its strongest mark is right but its weak ones are not.

## Limits

- All test songs come from one engine and are 30 to 60 seconds long. Commercial masters are denser. No test
  song has a voice, so "share that is voice" is unproven beyond staying near zero without one.
- A song with no drums at all is refused. One with only faint drums has not been tested.
- Hand drums can be counted as kicks.
- Whether the bass or another part answers the tune has to be judged by ear.
