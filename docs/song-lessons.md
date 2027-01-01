# What approved songs taught us

Notes from songs that the owner approved, with what they said on the way. **Each one is one song and one listener: evidence, not rules.**
The songs of the profile 0xisai live in their own repository, with what is needed to make them again; here stays only what they taught.
No measure here says that a song is good. The quotes are the owner's words. References are not named.

## No Words

The score is in the repository `0xisai`, `songs/no-words/score.js`. Dark and warm, 124 bpm, C minor, 2:41, -12.9 LUFS. Approved on 2026-12-28, third version. The
measures were made on the exported audio by the session that wrote it.

### How it got there

| Step | What it was | What the owner said |
| --- | --- | --- |
| Two sketches | Two careful variations of one idea | "siento que ninguno de los dos dame mas" |
| Three sketches | Three ideas far apart, each with a clear lead | "E1, tarareo" |
| Long version | The hum comes back in pieces after a silence | "me GUSTA MUCHO LA VIBRA DESPUES DEL COMPAS 31" |
| Version 1 | The full song | "Sí, me convence", then, about the hand drum, "muy metalico" |
| Version 2 | A dry bongo in place of the open frame drum | "Sí, ya quedó", "el drop esta increíble" |
| Version 3 | The hook plays through the whole drop | "Con la v3" |

### In the music

1. **The lead was in front.** In the rejected sketches it was 3 dB under the chords. In the approved song the hum is about 4 dB over
   the biggest layer of chords.
2. **The chords of the drop are three layers with three jobs:** a wall that drops under each kick and swells back (`bed`), a filter
   that opens and closes like a wave (`wave`), and short notes inside (`stabs`). The owner singled out these three.
3. **The return they liked most** is half a bar of silence, then the kick with everything closed, the lead cut always in the same way
   (3-3-4-3-3 sixteenths), and filters that open over eight bars.
4. **The hook stayed once it had landed.** In version 2 it led for four bars, went low for four and was gone for eight. The owner asked
   to hear it twice: "no dejes el vacio". The second time it changes: a double an octave above, and the whole hum on top.
5. **"Metallic" was a drum that rings high.** The numbers are of the drum alone:

   | Drum | Over 1.2 kHz, 60 ms after the hit | Time to fall 20 dB |
   | --- | --- | --- |
   | Open frame drum, rejected | -24 dB | 370 ms |
   | Muted bongo, approved | -46 dB | 80 ms |

6. **One part got bigger only after the limiter had room.** With everything pushed, all the drops measured the same within 0.2 dB.
   With 0.9 dB less into the master and only the core pushed, the core came out 0.7 dB over the first drop, and 2.7 dB over it between
   300 and 900 Hz.
7. **The bass stays over about 32 Hz.** The first order of chords took it down to 26 to 29 Hz. The chords changed and not the octave:
   the roots are now from C1 to A flat 1, 33 to 52 Hz.
8. **The hum is a synthesizer**, not a recording or a model of a voice: long joined notes, low, that slide a little before each one.

### In the way of working

- **When every option is rejected, change the idea and not the details.** Three sketches far apart got an answer in one turn.
- **Show songs with `sm view`** ([view.md](view.md)). The owner answers with a bar and the name of a component, and that made versions 2
  and 3 quick.
- **Ask what must not move, write it down as the core, and change things around it.**
- **A reference is studied, not copied.** A script compared the tune with it and with shuffled versions of itself. The order of the
  chords was changed, because three of its four steps moved like those of the reference.

### Limits of the tool that it found

- Walzer's GM instruments (`gm_cello` and the like) cannot be exported. Recordings in WAV or FLAC can.
- The page of this song weighs 28 MB. The browser pane of the Claude app did not open it as a local file, and opened it when it was served
  on 127.0.0.1. The limit seems to be about 20 MB.

## No Lights

The score is in the repository `0xisai`, `songs/no-lights/score.js`. Dark, 117 bpm, F sharp minor, 2:47, -13.7 LUFS. Approved on 2026-12-28, second version. It grew from
the practice of the skill `taste-and-style`; every round is in [practice-log.jsonl](practice-log.jsonl).

### How it got there

| Step | What it was | What the owner said |
| --- | --- | --- |
| Two blind sketches | One careful, one bold | "me gusta mucho el bajo de la dos", "el boceto 2 está mas completo" |
| Both joined | The intro of one with the bass and drums of the other | "Prefiero la dos" |
| Long version | A break, a silence and a drop that opens | "Va por ahí" |
| Version 1 | The full song | "Me gusta, pero siento que le falta algo, ams movimiento mas drop? no se" |
| Three drops | The chords, the bass or the drums move | "podemos mezclar acordes con bajo suena cabron!, tal vez ir metiendo el bajo desde antes" |
| Version 2 | Both, with the running bass from before | "Ya quedó" |

### In the music

1. **A drop that did not move measured flat.** In version 1 every sixteenth of the bar had the same level, within 1 dB: the low bass filled the holes of the kick.
2. **What moved it was two parts together:** chords with a filter like a wave and short notes off the kick, and a bass that runs between the kicks. The low bass also falls deeper under the kick.
3. **The running bass is announced.** Closed in the first drop, near and without its lows in the breaks, whole in the last drop. Without lows, the break does not spend the arrival of the floor.
4. **A slow recording needs help to be the lead.** The bowed vibraphone starts so slowly that its short notes were not heard. A soft triangle plays the same line under it.
5. **An intro needs chords that change.** One held chord was "muy como simple".

### In the way of working

- **When the owner feels that something is missing and cannot name it, show it and do not ask.** Three versions that change one thing each, on one page that switches while it plays, got a precise answer in one turn.
- **Parts that are liked in two sketches do not make a better one when they are joined.**
- **Measure each part inside the mix before sending.** A harp was 17 to 24 dB under the rest, and the owner asked if it was missing on purpose.

## A private remix, from two versions of one song (`ref-11` and `ref-12`)

119 bpm, 2:56, -13.1 LUFS. Approved on 2026-12-30, in the seventeenth round. It is not ours to publish, so its score is not named here. The two references were
made again first, in five and three rounds.

### How it got there

| Rounds | What it was | What happened |
| --- | --- | --- |
| 1 to 5 | Sketches around ideas of ours | All rejected. Two things stayed: a low bass, and the strings of a remake |
| 6 | Three drops from the only one that was "creativo" | One chosen |
| 7 and 8 | The whole song, and then four new tunes for its drop | The form was right. No tune landed |
| 9 to 11 | A tune that the owner proposed, and variations | Three drops chosen, for one song |
| 12 to 15 | The whole song, and what was too much in it | Two rises, a silence and the first drop went out |
| 16 and 17 | One instrument for the tune, and a review that looked for faults | Approved |

### In the music

1. **The best break was the voice with almost nothing around it.** Rises made of filling took away from it and from the drop.
2. **A break is the same song only if something of the drop stays.** With chords of its own, and with everything leaving at once, it felt like "otra cancion". The chords and the bass of the drop, low, mended it.
3. **A stop before a drop separates.** A phrase of the voice that crosses the bar joins, or the lead that plays the start of its own tune.
4. **A join that has to be forced can mean that the part is not needed.** Three rounds went into the way to the first drop. The song was better without it.
5. **One instrument for the tune in the whole song** made two drops sound like one song.
6. **A long break needs something that opens.** 33 bars had the same level, and the voice was not enough to hide it.

### In the way of working

- **A sound that the owner already loves goes in the first sketch.** Leaving it out cost three rounds.
- **Write down the words of the voice with their times before the first cut,** and make the check fail when an edge is not in silence. The owner heard every word that was cut.
- **Measure what of the voice is in no take,** and not only that each take is whole.
- **Two rounds of tunes without one that lands: stop varying and ask for a tune that they love.**
- **Review the song against beginner's faults before asking for the approval.** The review found four, and the biggest was a last drop without its tune.
- **An average hides what the owner hears.** This was true of the strings (one kind of note at a time), of the voice (bar by bar) and of a fit (check first that it looks at the right moment).
- **When a part is taken out, compare the level of every other row again.** Rows that are written at one peak move.
