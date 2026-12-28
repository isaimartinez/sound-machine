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
4. A bar is at full force when its level, its lows and the kick under it are all near their top. Runs of
   those are the drops. The kick decides: a finished master can be as loud in a break as in a drop. A bare
   beat at the very start or end, for mixing, is marked `beat` and is not a drop.
5. Groove, holes, pumping, change and texture are measured only inside the drops.

## Tests

Songs whose scores we have, so the truth is exact: 13 of our pieces and 24 generated ones with random
tempo, swing, ducking, holes, bass and second drop. The tool was tuned on the 13 pieces and 12 generated
songs. The other 12 were measured once, after tuning (two later changes: the pumping limit, which was
raised because of what they showed, and a second cue for odd meters). The rules for
drops and drift were then changed once more for the two real songs below, and all 37 were run again.

| Trait | Tuning (25) | Held out (12) |
| --- | --- | --- |
| Tempo within 0.1 bpm, bar line right | 25 | 12 |
| Full-force bars all right | 21 (one bar wrong in the other 4) | 12 |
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
- **Tempo that drifts**: six songs bent by 2 % or more were reported in 16 of 18 cases. Smaller drifts
  usually pass. None of the 37 steady songs was reported.
- **Not in 4/4**: 16 songs cut to 3/4 and 5/4 were reported in 25 of 32 cases. The misses have an even
  kick and nothing else that marks the bar.
- **Repeatable**: two runs in separate processes give the same `profile.json`, byte for byte.
- **Full length**: two songs of 3:15 and 3:28 took 2 minutes together on a busy M2 Pro, with 6 GB of
  memory at the peak.

A song that is reported gets no bars: only its key, texture and a guess of the tempo are written.

Levels, stereo width, punch and the frequency bands are plain measurements of the mix, so they have no
truth to test against.

## Two real songs

Two commercial songs have no score to compare with, so their form was checked against level, kicks and
snares bar by bar. They showed three faults that our own pieces had hidden, all fixed since: a break as
loud as the drop was read as a drop, the opening beat was taken for the first drop, and a steady song was
reported as drifting. The tool was fitted to these two songs, so they do not prove it works on a third.
Both files stop at 15 to 16 kHz, as compressed files often do, so the "air" band ends at 15 kHz.

## Traits that were removed

They did not agree with the scores: whether the bass answers the tune, new notes per bar, high drum hits
per bar, notes outside the scale. The old `snap` line followed the click of the kick; it now measures what
is left 25 to 80 ms after each step. In busy grooves its strongest mark is right but its weak ones are not.

## Limits

- All songs with a known truth come from one engine and are 30 to 60 seconds long. None of them has a voice, so "share that is
  voice" is unproven beyond staying near zero without one.
- A song with no drums at all is refused. One with only faint drums has not been tested.
- Hand drums can be counted as kicks.
- Whether the bass or another part answers the tune has to be judged by ear.
- The tune is left out on purpose. How a tune behaves (notes per bar, how soon it repeats) and whether a new
  tune is too close to a reference were checked by hand, outside this tool.

# Taste and style: the practice

`scripts/study.py` puts four things around the reader above: a grade of what goes in, the style, a brief that commits, and a log of rounds.
The skill `.claude/skills/taste-and-style/` is the procedure for a session. `scripts/taste.py read` and `compare` work as before.
Everything runs on the CPU: 48 seconds of audio are separated in about 8 when nothing else is running, and in about 25 on a busy Mac.

    .engines/demucs/venv/bin/python scripts/study.py read --group dark references/ref-3.mp3 references/ref-4.mp3 --likes "..." --likes "..." --on 2
    .engines/demucs/venv/bin/python scripts/study.py check out/practice/round-1-a/audio.wav --group dark
    .engines/demucs/venv/bin/python scripts/study.py log

## The grade of a file, and what a bad file spoils

`scripts/grade.py` looks at the codec, the real top of the spectrum, flat peaks, stereo, lows and length. To know what each fault does, eight songs of
ours were damaged on purpose and read again. A trait is kept when it moves less than what `compare` allows. **Bold** is under 75 %: there the brief
says not to trust the trait. Where the table shows no damage, nothing is claimed.

| Share of the 8 songs that kept the trait | 128 kbps | 64 kbps | Clipped | 20 s only | Mono | Phone |
| --- | --- | --- | --- | --- | --- | --- |
| First drop, as a share of the song | 100 % | 100 % | 88 % | **0 %** | 100 % | 75 % |
| Share of the song at full force | 100 % | 100 % | **62 %** | **0 %** | 88 % | **50 %** |
| Jump in level into a drop (dB) | 100 % | 100 % | 88 % | **62 %** | 88 % | **0 %** |
| Quiet beats right before a drop | 100 % | 100 % | 100 % | 100 % | 100 % | **62 %** |
| Kicks per bar | 100 % | 100 % | 100 % | 88 % | 100 % | **50 %** |
| Share of kicks off the beat | 100 % | 100 % | 75 % | 88 % | 100 % | **62 %** |
| First drop: snare on beat 3 (above 0) or on 2 and 4 (below 0) | 100 % | 100 % | **62 %** | 100 % | 100 % | 88 % |
| Swing (0 straight, 0.33 triplet) | 100 % | 100 % | 100 % | 100 % | 100 % | **38 %** |
| Bar like the one before (1 = same) | 100 % | 100 % | **62 %** | 75 % | 100 % | **38 %** |
| Second drop like the first | 100 % | 100 % | **60 %** | **60 %** | 100 % | **40 %** |
| How much harmony moves | 100 % | 100 % | 100 % | **62 %** | 100 % | **62 %** |
| Stereo width (dB, higher is wider) | 100 % | 100 % | 100 % | 100 % | **0 %** | **0 %** |
| Punch: peaks over average (dB) | 100 % | 100 % | **0 %** | 100 % | 100 % | 88 % |
| Sub, under 60 Hz (dB of total) | 100 % | 100 % | 100 % | 100 % | 100 % | **0 %** |
| Bass, 60-200 Hz | 100 % | 100 % | 100 % | 100 % | 100 % | **0 %** |
| Low mids, 200-800 Hz | 100 % | 100 % | 100 % | 100 % | 100 % | **0 %** |
| Mids, 0.8-3 kHz | 100 % | 100 % | 100 % | 100 % | 100 % | **0 %** |
| Highs, 3-8 kHz | 100 % | 100 % | 100 % | 100 % | 100 % | **0 %** |
| Air, 8-15 kHz | 100 % | **12 %** | 100 % | 100 % | 100 % | **0 %** |
| Share of the song with bass | 100 % | 100 % | 88 % | **25 %** | 88 % | **0 %** |
| Bass: share of the time it sounds | 100 % | 100 % | 100 % | 100 % | 88 % | **12 %** |
| Bass: beats a note lasts | 100 % | 88 % | 88 % | **62 %** | 88 % | **12 %** |
| Bass: changes of note per bar | 100 % | 100 % | 100 % | 88 % | 100 % | **25 %** |
| Top of the tones at the start (Hz) | 100 % | 100 % | 75 % | **0 %** | 88 % | **62 %** |
| Top of the tones in the drop (Hz) | 100 % | 75 % | 100 % | 100 % | 100 % | **62 %** |
| How far it opens before the first drop (octaves) | 100 % | 88 % | 75 % | **0 %** | 75 % | **38 %** |
| Width of the bass (dB) | 100 % | 100 % | 88 % | 75 % | **0 %** | **0 %** |
| Width of the middle (dB) | 100 % | 100 % | 100 % | 100 % | **0 %** | **0 %** |
| Width of the highs (dB) | 100 % | **12 %** | **62 %** | 100 % | **0 %** | **0 %** |
| What is left after a snare (dB) | 100 % | 88 % | **62 %** | 75 % | 75 % | **25 %** |
| Climb of the highs into a drop (dB) | 88 % | 88 % | 75 % | **0 %** | 75 % | **50 %** |
| Bars without lows before a drop | 100 % | 100 % | **50 %** | **0 %** | 100 % | **25 %** |
| Bars between one change of layers and the next | 88 % | 88 % | 88 % | **0 %** | **62 %** | **38 %** |

Kept in all six cases: speed, bars per full part, share of a drop that is a hole, share that is voice, tones: how far they fall inside a bar, tones: how fast a hit dies.
At 320 kbps every trait was kept in the eight songs.

- **128 kbps spoiled nothing that we measure.** The five references are like that. A better file would give what is over 16 kHz and a cleaner sound to
  study by ear, and no better numbers. So the quality of the input matters, but not at this point of the scale: a piece of a song, a recording of a speaker,
  a clipped file and 64 kbps are what does harm.
- All the faults were found in the 56 damaged files, with no false alarm in the clean ones and in those at 320 kbps, except that six of the eight songs last 30 s and are rightly called short.
- The other half of the input is the sentence of the owner. A song without one is marked as a weaker input.

**Not proven:** the phone is a simulation (mono, no lows, a room, noise), not a phone. Clipping is not seen if the file was compressed after it. A file
compressed twice was not tested. Eight songs from one engine are few, and six of them last 30 s.

## Style

`scripts/style.py` reads who plays in each bar, what the bass does, whether the tones are held or struck, how bright they are bar by bar, width, and what is
taken away before a drop. Checked with 24 random songs whose score we have (`scripts/style_truth.mjs`), half of them for tuning. Nothing was
changed because of the other half, which gave:

| Trait | The 12 songs kept apart |
| --- | --- |
| Bars where the kick, the bass, the tones and the tops sound | right in 99, 98, 99 and 99 % |
| Share of the song with bass | median error 0.00, worst 0.12 |
| Share of the time that the bass sounds | median error 0.00, worst 0.20 |
| Beats a bass note lasts | median error 0.18, worst 0.32 |
| Changes of note of the bass per bar | rank 0.81, but it counts about one too many |
| Bars without lows before a drop | median error 0, worst 1.7 |
| Chords held or struck | told apart in all 12 |
| How far it opens, in octaves | rank 0.77. It says less than the filter really opened: 1.2 octaves less |
| What is left after a snare, against the reverb | rank 0.85. Not used to commit: in real songs the separation cuts the tails |

Width and the climb of the highs are plain measurements of the mix. They did not follow the spread of the chords (rank 0.21) or the presence of a riser, so nothing is said about their cause.
Dirt was tried and removed: it did not agree with the scores. Depth, dirt, the tune, the signature sound and the reason of the tension are questions to answer by ear at the end of each brief.
A short bass often ends up with the other tones when a song is separated, so the lows of both are added. A short bass over 140 Hz can still be missed.

## The brief that commits

Each trait is compared with what we write when nobody pushes: the median of seven of our songs. The furthest ones define the reference. Three are pushed, from
different families, with a **safe** value (that of the reference) and a **bold** one (half as far again), and their opposites are what must not appear. The
sentence of the owner wins over the ranking. A group with bright and dark songs gets a warning.

For `ref-4` the owner had said "how it opens". The two traits that came first were how long the lows are away and how far it opens. Nobody had told the script. It is one case.

`scripts/similar.py` compares the bass and the top line with every reference, in any key, against what the same notes give in random order. Five copies of our
own songs were caught by their top line (damaged, or cut to 20 s). Of seven pairs of different songs, six passed and one was too simple to decide, and it says so. Chords are not compared.

## Two songs that feel like one

    .engines/demucs/venv/bin/python scripts/study.py family --group close a.mp3 b.mp3

Each trait of two or three songs is **signature** when they agree and at most a quarter of the songs outside do the same, **genre** when at least half do, and **free** when they differ.
The songs outside are our seven. The count of signature traits is compared with that of every pair of songs outside, because two songs with nothing in common also agree in something.
The limits were chosen before the test and not touched after it.

- **Eight pairs made on purpose** (`style_truth.mjs sisters`): same bass, chords held or struck, opening, room, spread and dirt; other speed, key, chords and form. Outside, the 24 random songs.
  Six pairs of eight have more signature traits than 95 % of the pairs outside. Speed, share at full force and bars without lows came out as free in the eight. The two pairs that were missed had 3 traits.
- **Two approved songs of ours with the same direction** (`big-room-2` and `festival-zither-long`): **not seen**. They share six signature traits, but among 21 pairs of our songs two that nobody called a family share seven and eight.

**Not proven:** that it works with real songs. Seven songs outside are few, and all are ours: two songs of another producer may look like a family only because neither is ours. The voice is not read. The random songs and the pairs come from one generator.
No sister song has been written.

## The rounds

`docs/practice-log.jsonl` has one line for each round: the reference, the sentence, how far the FIRST attempt was from the reference, the verdict in the words of the owner and the lesson.
The distance is in steps that can be heard as different, over the traits that 20 s do not spoil. It says whether we reach what we aimed at, not whether it is good. Few rounds prove nothing yet.
What a session measured or thinks is kept apart from the lesson, as `judged`. Rounds 2 to 5 were made by another session without this tool, so they have no distance.

**Would the brief have found what worked for `ref-5`?** No. It was checked afterwards. The brief puts first long bass notes, a closed top and wide highs. What decided was a hummed lead, and then half a bar
of silence with a closed return. The voice of `ref-5` is almost missing from the numbers (0.4 % of its energy is called voice, although it can be heard in a third of the song), and no silence before the drop was measured.
"It uncovers itself little by little" was fifth. So who leads is a question for the ear, and the first one of the brief.
