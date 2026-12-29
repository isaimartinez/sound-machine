# What three finished songs do

Read on 2026-12-28 from `ref-1`, `ref-2` and `ref-5`, songs that the owner gave, with `sm apart` and the notes of its rows. The owner asked how their producers use the bass, the arpeggios, the voice against the lines, and the chords.
There is no title, melody or chord sequence here: what may be taken is the way of working.

**Three songs are few.** This says what is common in what the owner listens to, not what is good.

## In short

1. The bass gives rhythm and not tune, and it waits for the kick.
2. Something stays above while the bass changes under it.
3. The voice has the calm parts, and the drop is for the synth.
4. Four chords or fewer, one per bar, in a loop, in natural minor.
5. There is air between phrases: a third to half of a bar.

## Bass in the drops

| | notes per bar | with the kick | level just after the kick | same note as before | on the root | calm parts |
| --- | --- | --- | --- | --- | --- | --- |
| ref-1 | 6 | 14 % | -16 dB | 76 % | 95 % | one long note per bar |
| ref-2 | 7 | 0 % | -30 dB | 88 % | 89 to 92 % | half of the time |
| ref-5 | 4 | 3 % | -10 dB | 82 % | 68 to 72 % | none |

It is back in 0.2 to 0.24 s. The chords go down with the kick too, by 9 dB in two songs and 20 in `ref-2`.

## Arpeggios

- In `ref-5` one arpeggio is the thread: 7 notes per bar in the rise and in both drops, where it sounds 93 to 96 % of the time.
- It is a zigzag: it turns back in about 85 % of its moves, mostly by three to five semitones.
- Three notes are 76 % of all that is played there, over four or five roots of the bass. In `ref-2` one note is 36 % of all.

## Voice and lines

- In the drops the voice is 16 to 26 dB under the whole, or there is none.
- The rest goes down 2 dB at most when the voice sings, and the lines do not stop.
- What leaves room is a simple voice: in `ref-5` it repeats the note in 58 % of its moves, and 87 to 90 % of its notes belong to the chord (by chance, about 43 %). In `ref-2`, 64 %.
- No rule was found for the interval between the voice and the line.
- The parts with voice are silent 39 to 43 % of the time in `ref-2` and 18 to 41 % in `ref-5`.

## Chords

- 93 to 99 % of the notes are in one natural minor scale. `ref-2` and `ref-5` fit G minor best, while `sm apart` says C major and D minor, not sure.
- The loop is 4 bars in two songs and 8 in the other.
- In `ref-2` the bass of the drop never plays the home note. That is a way to keep a drop open.

## How far to trust it

- **Sure:** bass, levels, scale, the arpeggio of `ref-5`.
- **Less sure:** anything that needs the chords, which are estimated, and everything about the notes of the voice.
- The reader of the voice was tried on two takes of ours with known notes: 88 and 69 % were found on time and on pitch. It cuts long notes with vibrato, and it misses how a phrase ends. So nothing is said about those, nor about syncopation.
- The scripts that made these figures were for one use and are not in the repository. Those that compare a remake with its song are: `scripts/remake.py`, in [remake-method.md](remake-method.md).

## What remaking them taught

On the same day each song was made again with our own synths and drums, as a private study: "esto es mas que nada no para copiar, sino para entender como hacer algo de esa calidad de nuestro lado". The remakes copy melodies and chords, so they stay in `out/` and are never published.
Each one was measured against the original by section, by part and by frequency band. The owner's verdict: `ref-5` came out best; of the other two, "no le llegaste al sonido original. como que los assets faltan. no sé".

What had to change before the numbers came close:

1. **Make room, do not turn down.** In the drop of `ref-2` the bass is not low when the kick sounds: it is not there. The bass has a rest on the first sixteenth of every beat, and the ducking only rounds the edge. In `ref-5` the bass is one held note that the kick cuts by about 12 dB. Written as off-beat notes it was wrong.
2. **The low end belongs to two parts.** In the drops of `ref-1` and `ref-2` the chords and lines have very little under 120 Hz, and are thin from 300 to 700. Ours had too much there in all three songs, and still have 4 to 11 dB more. A high-pass on chords and leads is the first thing to try when a mix of ours is thick.
3. **Wide on top, narrow below.** In the drop of `ref-2` the chords and the lead have as much at the sides as in the middle. Bass and kick are in the middle. Ours are 5 dB narrower.
4. **One bar, two halves.** `ref-1` cuts the bar of its drop in two: a wide, noisy chord first, then a narrow line that slides. They take turns, so both can be loud.
5. **The kick is long, and has a click.** In `ref-2` it takes about 200 ms at 48 to 53 Hz, and a click above 5 kHz lets it be heard on a small speaker.
6. **Few claps.** In `ref-5` a low tuned drum does that work.
7. **A change of section is something that goes away.** The low end leaves before the drop: in `ref-2`, six bars with no bass while the snare climbs.
8. **The calm part of `ref-2` carries the tune of its drop,** softer and far away, so the tune is known when the drop comes.
9. **The pattern is not as long as the bar.** The arpeggio of `ref-5` has three notes over eight steps, and starts again every 16 bars. So it falls on another step each time. That this is why it does not tire is our guess.

| | loudness of the original | ours | notes of the bass alike | notes of the rest alike |
| --- | --- | --- | --- | --- |
| ref-1 | -8.1 LUFS | -11.3 | 0.94 | 0.72 |
| ref-2 | -9.1 LUFS | -12.1 | 0.89 | 0.74 |
| ref-5 | -11.8 LUFS | -13.3 | 0.98 | 0.79 |

Alike goes from -1 to 1; the same notes moved to another key give 0.1 to 0.36.

**What is still missing in ours:** 1.5 to 3 dB of loudness, width, and air above 8 kHz in the calm parts of `ref-2`, which in the original is in the voice. The rows cannot say if the sounds are good. Only the ear can.

**Check the notes too, not only the level.** Twice every level was right and the notes were not: a loop that starts again at bar 79, and chords two bars late.

**Why two of them fall short, as far as it can be measured.** The notes and the levels are as close in `ref-1` and `ref-2` as in `ref-5`, so that is not it. One bar range of a drop was compared per song.

- The drop of `ref-5` is dark and lives on its notes. The other two are bright, and live on the sound itself: from 4 to 14 kHz they have about 10 dB more, against the whole, than `ref-5`.
- That bright part is where ours are poor. In the drums of `ref-2`, the space between the tones is 14 dB emptier in ours, and 4 to 14 kHz is 7 dB lower. In the chords and lines of `ref-1`, 4 dB lower.
- The chords and lines of the drops are 3 to 6 dB narrower in ours.
- Our drums are too narrow above 6 kHz in all three songs, `ref-5` too, so that alone does not explain the verdict.

So it is partly the recordings, mostly in the drums: ours is one small kit, one sample per hit. The rest looks like layers and processing that our synths do not have yet. This is a reading of the numbers; the ear has to confirm it.

## What was missing in two of them

The owner then listened by bars, and pointed at places: the arpeggio at the start of `ref-2`, "algo más" behind its calm part, the line of `ref-1`. Each time a measure had missed something that the ear had not. All of it was made again with synths, no new recordings. That was the first of eight rounds; all of them, with their verdicts, are in [remake-record.md](remake-record.md).

1. **An arpeggio that is not notes.** At the start of `ref-2` one tone falls about four semitones in every eighth, and every eighth begins a little higher. `sm apart` writes notes, so it gave a row of wrong ones. A picture of pitch against time showed it at once.
2. **It comes back.** The same sound climbs again under the voice and through the drops, four times, always close to three semitones a bar. The separation had left it in the voice, and our synth sang it: "no es voz quitalo".
3. **One line, two sounds.** The line of `ref-1` is played by two instruments that take turns. The low notes have the second harmonic about 10 dB over the first, enter softly and are tied. The high ones are almost a pure tone with a click in front. With one synth the notes were right and the song was not there.
4. **Continuous is not repeated.** In the rises of `ref-1` a tone never stops: it slides up two semitones on every beat. Read as notes it was small pieces with holes.
5. **A phrase does not end where its pitch cannot be read.** The voice of `ref-2` went on at full level between notes and over the bar line, and ours was silent there. Notes now cover 98 % of the sung time, from 82 %, before what was not voice was taken out.

6. **The line of `ref-1` is one recording,** found last. It plays alone in the first bar and comes back whole, cut or pumped in most bars of the verses and the rises. Its slides are what the owner calls its soul, and a list of the right notes has none of them.

So when a remake has the right notes and does not sound like the song: look at the picture, not at the list of notes. Ask of every sound if it slides, if it is tied, and if it is one instrument or two.
