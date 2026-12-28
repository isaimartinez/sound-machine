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
