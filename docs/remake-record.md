# Three songs made again: what happened, round by round

On 2026-12-28 `ref-1`, `ref-2` and `ref-5` were taken apart and made again with our own sounds, as a private study. This is the record of every round, so that the next song needs fewer.
The method that came out of it is in [remake-method.md](remake-method.md), and what the songs do is in [three-songs.md](three-songs.md).

The owner judged by ear; whoever made the remakes cannot hear them, and only measured. Their words are quoted in Spanish, with typing slips mended. There is no title, melody or chord sequence here.

**How to read a verdict.** *Approved*: the owner said so. *Rejected*: they said so. *Not heard*: it was delivered and there is no answer yet, whatever the numbers say.

**Sources.** The transcript of the session, the messages of the owner in it, the commits, and the versions kept in `out/remake/`. The messages, the figures and the times were read there again. The column "why we had not seen it" is our own reading, and nothing confirms it.

## In short

- **The first versions of the three songs took 36 minutes. Correcting them took about 215, in eight rounds.** Every round started because the owner heard something that we had not looked at.
- **The numbers were good from the first version.** The notes of the bass were alike by 0.89 to 0.98, of 1. Two of the three songs were still "no le llegaste al sonido original".
- **The biggest finding came last.** The body of `ref-1` is one recording of a voice that slides. It plays alone in bar 1 and comes back in 14 other bars and in both rises. We wrote it as a list of flat notes in most of them. Looking for its waveform takes 13 seconds, and was done in the eighth round.
- **Run on the first versions, the checks that exist now name about 11 of 19 corrections of the owner,** point vaguely at 3, and miss 5. See [the last section](#would-the-checks-have-found-it).

## Where the time went

From the times of the transcript, in minutes of work, without the hours in which nobody was working.

| Stretch | Minutes |
| --- | --- |
| Taking apart, first version | 49 |
| "Lo demás" in two rows, with two sketches of a beat | 65 |
| Notes behind the voice | 51 |
| Three rows | 26 |
| Two lines, false voices | 26 |
| `ref-5`: dots and horns | 17 |
| `ref-1`: the drop in two halves, and the study of the three | 10 |
| **First versions of the three remakes** | **36** |
| Titles, and why two fall short | 6 |
| **Corrections of the remakes, seven rounds** | **about 180** |
| **The eighth, on the main line of `ref-1`** | **about 35** |

## Part 1: taking them apart

Each of these changed what a remake could see. The tool is `sm apart`; its measures are in [take-apart.md](take-apart.md).

| Round | What the owner heard | What was wrong | What fixed it | Verdict |
| --- | --- | --- | --- | --- |
| 1 | (first page, `ref-5`) | "Lo demás" was one row: chords, tunes and effects together | | "veo mucho valor en que desmenuzes "Lo demás" tambien. la separación de voz en ref-5 es increíble" |
| 2 | "falto un poco de detalle"; under a voice nothing could be read | The row was split in two, but the second only said when something sounded | Notes for the chords. On songs of ours with a voice, 84 % of the notes written were right and 80 % of the real ones were found | "me gusta que acordes y fondo trae sus notas" |
| 3 | In the rise of `ref-5` "no se distingue el arpegio"; in the calm part, horns "que no logras distinguir"; in `ref-1`, bars 10 and 11, "siento no es linea principal si no parte del fondo" | Everything was judged against the loudest part of the song, so what was soft was thrown away. A tail was read as a tune | Each passage counts against its own loudness. A third row for the background | Went on to the next detail |
| 4 | "como que hay dos lineas principales, no?"; and "en solo ritmo 2 no hay voces" | One line was followed, and it jumped between two. A hum had been separated as a voice | A second line; `--not-voice`, for the bars where nobody sings | Went on |
| 5 | `ref-5`: "unos puntos pequeños [...] que no van"; from bar 51 an arpeggio and long horns "se fusionan" | The attack of a sound was read as several very short notes. Two instruments in one row | Short notes that come two or more at once are left out. What stays for half a second is followed apart from what comes and goes | "INCREÏBLE" |
| 6 | (asked to go on with `ref-1`) | In its drop the chords have the first half of each bar and the tune the second; the line was written over the chords | Found by comparing each half of the bar | Not said |

**What it means for a remake.** A row of a separation is an opinion. In `ref-1`, `ref-2` and `ref-5` there was, at some point, an instrument in the voice row, a voice in the instruments, a tail in the tune, and two instruments in one row.

## Part 2: the remakes

### Round 0. First versions of the three

Order: `ref-5`, `ref-1`, `ref-2`. The rows gave the notes; the scores used our synths and one small drum kit.

| | Bass alike | The rest alike | Loudness against the original |
| --- | --- | --- | --- |
| ref-5 | 0.98 | 0.79 | -1.5 dB |
| ref-1 | 0.94 | 0.72 | -3 dB |
| ref-2 | 0.89 | 0.74 | -3 dB |

Two errors were caught before delivering, because the notes were compared by bars: a loop that starts again at bar 79 (the bass went from 0.30 to 0.98), and chords two bars late. The levels had been right in both.

**Verdict:** "de las 3 la que salió mejor fue ref-5"; the other two, "no le llegaste al sonido original. como que los assets faltan". Later: "la Ref-5 está de lujo".

**What we thought, and was only partly right:** that it was the recordings, since our drums had 7 dB less brightness in `ref-2`, our chords 4 dB less in `ref-1`, and all was 3 to 6 dB narrower. No recording was added afterwards. What moved the songs was how the sounds behave.

### Round 1. `ref-2` from the start, the line of `ref-1`, phrases

**Heard:** `ref-2`, "la primer parte del 1 al 4 el arpegio ese. y del 5 al 16 que solo tocas acordes y siento que lleva algo mas"; "todo lo del compas 30, y lo ultimo del 29 no va, no es voz"; "del 13 al 14 [...] es la misma frase seguida sin un silencio". `ref-1`: "le falte encontrar el asset adecuado para la linea principal. porque las notas las tienes"; in the rise, "hay sonidos que son continuos pero los separas en pequeños".

| Really wrong | Why we had not seen it | Fixed with | What would have found it |
| --- | --- | --- | --- |
| Bars 1 to 4 of `ref-2` are not notes: one tone falls about four semitones in every eighth, and each one starts a little higher | `sm apart` writes notes, so it gave a list of wrong ones, and the list was believed | A tone with a falling pitch | A picture of pitch against time |
| Bars 5 to 16 have a high layer that breathes, chants, slides, and the tune of the drop, very softly | The tune row was empty in ours for ten bars, and nobody compared rows with nothing in them | Four parts more | "Ours is silent" by row |
| Bars 29 and 30 are that same falling sound, which comes back four more times. Our synth sang it | It was in the voice row | Moved to its own part, in the five places | Looking for the sound again in the whole song |
| The voice was cut between notes | A place where the pitch cannot be read was written as a silence | Notes tied until the level falls: they cover 98 % of the sung time, from 82 % | Holes of a sixteenth or two in ours where the original sounds |
| The line of `ref-1` is two sounds that take turns, one almost a voice and one plucked | One row, so one synth | Two synths | Comparing the harmonics of its low and its high notes |

**Verdict:** `ref-2`, no more complaints about these (never approved in words, except the drop, "muy decente"). `ref-1`: "aun no das con la clave para hacer los efectos de la voz con degradado del compas 1, que es realmente el core de la cancion porque tambien se usa en el drop y en la subida".

That sentence already said what round 8 found. It was read as "bar 1 is wrong", and not as "look for bar 1 in the whole song".

### Round 2. The voice that slides, the tail, second voices

**Heard:** the sentence above; "del comp 10 al 11 en el original tiene como un fade out que va bajando y en la rehecha es silencio puro"; "toma en cuenta que hay voces que son segunda voz".

| Really wrong | Why we had not seen it | Fixed with | What would have found it |
| --- | --- | --- | --- |
| Bar 1 is a voice that goes from note to note without stopping, and sinks on every beat | We had tried three synths. No synth with a list of notes does that | A held vowel of one of our invented singers, that follows a curve of pitch | Asking of every sound: does it slide? |
| After bar 9 the song rings for two bars | A level was compared for each section, and the tail is in a section of its own | A room of 10 s, there and after the first drop and at the end | "Ours is silent", by sixteenths |
| Two voices in one row | Nothing looked at the sides | What is only at the sides and sings another note is the second voice | `voices` |

**Verdict:** "LA VOZ DEL COMPAS ESTÁ CERRRRCA, mejor que antes, le falta pulir". Bars 10 and 11, in round 4: "ya quedo de lujoooo". And "no me gusto que hicsite otros 3 htmls": everything goes in the one page of the song.

### Round 3. The voice polished, and both lines made with it

**Asked:** "despues de pulir esto tienes que reacer la linea principal y secundaria de ref-1 con lo que haz encontrado y pulido".

The harmonics of each note were compared with the original and the vowel got one shape of mouth for each note. The high notes were a voice that falls from above, not a pluck. The second line, until then almost silent outside the drops, was made with the same voice.
Also found: the page put its rows in mono, and in mono a voice that is only at the sides cancels itself.

**Verdict:** *not heard* in words. In round 8 the main line was still not right.

### Round 4. Who comes in first

**Heard:** "mira como el bajo entra primero en el compas 12".

In the original the bass strikes alone, and the rest comes a sixteenth later. It is also two basses: a very low one that hardly moves, and one an octave above that sinks on each beat. Ours was one flat note, with the chords at once.
**Why not seen:** levels were compared by bars and half bars, and this lasts a sixteenth. **Fixed with** steps of a sixteenth at each bar where a section starts, and in bar 54 too, where the same entry comes back.

**Verdict:** *not heard*.

### Round 5. The engine of the rise

**Heard:** "en el subiendo original, es como un reloj o un motor, no solo la base sencilla que tenemos"; "en la original mira como son mas trompetas que platos en la subida".

The engine is two tuned drums that take turns: eighths for four bars, sixteenths for two, only the heavy one for one bar, and then it stops. Ours had one stroke on each beat. **Why not seen:** the kick, the claps and the hats were compared as counts and levels, and the drum of the engine was in a row called "another low hit".
The cymbals that the owner heard were the breath noise of our own voice, once for each note. It was taken out, and the high phrase of the brass went to the front.

**Verdict:** the drop "esta al 95% accurate". The brass and the end of the rise, in round 6: "ref-1 del 34 al 36. SI ESO ERA". The engine itself, bars 28 to 33: *not heard* apart.

### Round 6. Low body, the brass of bars 19 and 23, the background of `ref-2`

**Heard:** "pule el compás 35, le falta el cuerpo grave. aparte la trompeta del compas 19 o 23, no estan al nivel de las originales"; `ref-2`: "hay algo que no es de la voz del sinte, pero si debería de sonar en el fondo"; "suena una tipo trompeta de transicion que en la rehecha no está".

| Really wrong | Why we had not seen it | Fixed with |
| --- | --- | --- |
| Bar 35 has a low, wide note that grows until the drop | Everything there was compared over 200 Hz, for the brass | That note, also in bar 77 |
| The brass of 19 and 23 slid between two wrong notes. In the original it is the gesture of the drop | It had been written before the drop was solved, and nobody went back | The recipe of the drop. **The same gesture was wrong in eight more bars** |
| Under the voice of `ref-2` (33 to 38) there is a soft pulse and a siren that climbs. Our synth sang both | They were in the voice row | Two parts, and out of the voice, also before the second drop |
| In bar 39 one note slides a whole octave up | It was in the middle of a fill of drums | That slide, in 39 and 91 |

**Verdict:** "ref-1 del 34 al 36. SI ESO ERA"; "ref-2 SI. ESO ERA". The brass of 19 and 23: *not heard*. What was changed in the synth that doubles the voice of `ref-2`: *not heard*.

### Round 7. The moan twice, the horn of `ref-5`, the level of its line

**Heard:** "en el 21 y 25 se repite doble el gemido ese. solo es una vez"; `ref-5`, "de compas 38 a 39, suena una tipo trompeta de transicion que en la rehecha no está"; "siento la linea principal en el contodo [...] es mas bajo y menos agudo".

- The moan was in the voice row of the original, in our main line, and in our synth of the voice. We wrote it in both lines, and again a bar later.
- The horn is the long phrase of the calm part, which in the original goes on over the drop. It was missing in 35 to 50 and 95 to 110.
- The line of `ref-5` was the other way round from what we first answered: row against row, **ours** was 3 to 6 dB louder and brighter. We had answered from the whole mix.

**Verdict:** *not heard*.

### Round 8. The main line of `ref-1` is one recording

**Heard:** "lo que yo considero que es el cuerpo/melodia principal de la cancion es esta voz combinada con trompeta estirada para arriba y para abajo que cuando chilla suena con alma. Realmente el unico o de los pocos lugares donde lograste hacerme sentir esa voz estirada con alma fue en el compas 101".

**Really wrong:** bar 101 was one of the only three bars where our sliding voice played its whole phrase. In the original **the same recording** comes back whole in 9, 20, 24, 26, 62, 66, 68 and 101, cut after some notes in 12, 14, 16, 18, 22 and 64, and in every bar of both rises, sinking with the pulse. Ours had flat notes in all of those, sung by the same voice.
The moan of round 7 is the second half of that phrase. The separation had left it in the voice row, and that is why it seemed to be another instrument.

**Why we had not seen it:** the notes were right. We compared bar by bar, each against the original, and never one bar of the original against another. The owner had said it in round 1.

**Fixed with:** the waveform of bar 1, sixteenth by sixteenth, looked for in the whole song (now `scripts/remake.py again ref-1 1`). Our phrase, sung by our own invented voice, went to those bars, with their cuts and their pulse. What said the same notes flat was taken out, and in those bars the chords step back, as in the original.

| In the twelve bars of the verses | The song itself | Ours before | Ours now |
| --- | --- | --- | --- |
| How much of the time the main pitch follows the phrase of bar 1 | 0.80 | 0.50 | 0.87 |

The approved bars were compared before and after: 1 to 11, 37 to 54 and 79 to 104 are the same, and 34 to 36 and 76 to 78 have the same level.

**Verdict:** "ref-1 OTRO PEDOOOOOOO". Approved.

### After round 8. The page took the level down, not the voice

"la voz con sinte, al desactivarla se lleva consigo parte del cuerpo de la cancion, cuando lo muteo siento que baja el volumen de la cancion". It read as a voice that carried what is not its own.
Measured on what the page plays: switching off **any** row, even a silent one, took 3 to 9 dB from the remake in all three songs. The page changes there from the finished mix to the separate rows, and one gain for the whole song, held down by its highest peak, left them low.
**Fix:** the gain of the rows follows the mix along the song ([`docs/view.md`](view.md#what-you-hear)). Now the synth voice takes 0 to 2 dB, which is what it plays. **Why not seen:** the page was tested by opening it, and never by measuring its sound with a row off.
**Verdict:** *not heard*.

**Found on the way:** `scripts/remake.py voices` does not cut the second voice of `ref-2` in the same bars as the tool of round 2, which made the page that the owner heard. Nobody has judged which one is right, and `ref-2` and `ref-5` keep the cut of round 2.

## The first two songs made with the method

On 2026-12-29 another session made `ref-6` and `ref-7` with the skill, without having been in the first three.

| | Rounds of corrections | What the owner said |
| --- | --- | --- |
| `ref-6` | 0 | "la ref-6 la escuché desde un principio y esta decente". It is a pass, and not praise |
| `ref-7` | 1, for one fault | After it, "sí, propón el remix". It is a yes to go on, and not a verdict on the whole song |

Both remakes took about an hour together, and the correction 20 minutes. The core sound was sent alone, as the method asks; there was no answer, and the work went on without it.
**So there is one song with no correction and one with one round,** against up to eight. It is good evidence and not a proof: they are two versions of one song, and not two different ones.

**Heard:** "porque en ref-7 no está la linea principal hasta el compas 19?", and then "si hay una linea es lo del compas 19 pero muuuuuuuy por debajo subiendo poco a poco".

- **Really wrong:** the line of bar 19 is under the chords from bar 11, about 18 dB softer, and its highs open little by little. Ours started in 19.
- **Why it was not seen:** `check` compares rows, and `again` compares recordings. Neither looks for a line under others. `check` did say "ours is silent" in that row; it was put aside as a matter of rows, the owner was not told, and the first answer to them was wrong.
- **Fixed with** the shape of a bar where the line is clear, against every bar before it, by bands. It is now `under`.

**What else the test changed,** in the method and in the scripts: `bands`, because the tool that compared theirs and ours by band was the one used most; `put`, because nothing said how sung audio enters a song; the warning of an old mix; the list of rows that are empty in ours; the order of the commands after `--not-voice`; the limits of the score.
**What did help:** the pictures, `check` for a slide in the wrong bars and for two low notes, and "who comes in first" for a bass that enters two steps after the kick. The list of levels had 105 lines and was of little use.

**After it:** the synth of the voice starts switched off in "Remade", and the mix of that version is made without it, because the original voice is there too. In `ref-2` this shows something that the synth was covering: in bars 5 to 24 the rest of ours is about 2 dB softer than in the song. *Not heard*, and not mended.

## What the owner added to the method

After the eighth round: "tal vez parte de este proceso de rehacer una cancion sea definir el sistema de audio(libreria) a usar en la cancion. no crees?". It is step 4 of the method. No round of these three songs was made with it.

## Would the checks have found it?

`scripts/remake.py check` was run on the first version of each song, which was kept. The question was if the list says the thing that the owner said later, in the right bars.

| Correction of the owner | In the list? |
| --- | --- |
| ref-1, tail of 10 and 11 | Yes: "ours is silent" |
| ref-1, engine of the rise | Yes, with the pattern of the strokes |
| ref-1, second line | Yes, first of its list |
| ref-1, brass of 19 and 23 | Yes: a wrong high note in the bars of that gesture |
| ref-1, low body of 35 | Yes, far down |
| ref-1, one recording in the whole song | Yes, but by `again`, not by `check` |
| ref-1, the bass alone in 12 | Yes, but by `look`: the bass on step 1, the rest on step 2 |
| ref-2, something else in 5 to 16 | Yes: "ours is silent" in the main line |
| ref-2, bar 30 is not a voice | Yes |
| ref-2, pulse and siren under the voice | Yes, as strokes of drums that ours does not have |
| ref-5, level of the line | Yes, and with the right sign |
| ref-1, the voice of bar 1 | Vaguely: only that the air is missing |
| ref-1, the moan in 21 and 25 | Vaguely |
| ref-2, falling sound of 1 to 4 | Vaguely: a pulse that ours lacks, not that it falls |
| ref-1, brass and not cymbals in 34 | No |
| ref-1, a continuous sound cut in pieces | No |
| ref-2, phrase cut in 13 and 14 | No |
| ref-2, slide of 39 | No |
| ref-5, horn over the drop | No |

Eleven of 19 named, three hinted, five not. Two warnings go with that number:

- **The checks were written, and their limits adjusted, after knowing the answers,** on these three songs. A new song will do worse.
- **The lists are long:** 400 to 475 lines for each first version, and many of them do not matter. The drop of `ref-1`, which the owner puts at 95 %, also has lines. They say where to look, and somebody has to look.
