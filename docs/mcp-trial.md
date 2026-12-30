# Is `sm mcp` of use? The trial

2026-12-29. Requests written before starting, each one in a new session of Claude Opus 5.6 in an empty folder, with no other tool than the eight of `sm mcp`: no files, no terminal, no web. Nobody answered anything until the session asked for a verdict.

Two numbers, apart:

| | Finished without help | Liked by the owner |
| --- | --- | --- |
| First five | **5 of 5** | **5 of 5** |
| Two new ones, with the improved guide | **2 of 2** | **2 of 2** |

To finish is: a score that compiles, its audio, no technical fault in `check`, a page to listen, and a question to the user.

The owner listened to the seven and closed with "OK todos OK" (2026-12-29). Sketch by sketch, in their words:

| Request | What the owner said |
| --- | --- |
| Study at night | Nothing of its own, only the "todos OK" |
| Techno | "suena bien!" |
| Summer | "igual" (as the techno) |
| Trailer | "esta bien tmb el drop esta nice" |
| Sad | "la melodia esta de acuerdo al mood" |
| Drum and bass, the favourite | "de lujo el drop fue el mas interesante de todos" |
| Reggaeton | "es mas regeton electro. esta bien tmb. tal ves la melodia del final del drop puede mejorar" |

An OK for a sketch is not a finished song. The drum and bass went on, in the same session, up to the whole one, and the owner approved it: **"Ya quedó"** (2026-12-29). Each step was asked for with the words of the owner, the length of the next version, and that what they liked had to stay. Nothing was said of notes or sounds.

| Step of the drum and bass | Time | Versions | What failed | What the owner said |
| --- | --- | --- | --- | --- |
| Longer, 84 s, with the liked drop kept | 6:28 | 2 | `@changes` without its commas, refused; and 0.1 s too much of silence at the end, which `check` found | "Esta como para usarla de demo, para catalogo. esta para onda videojuego [...] DE LUJO" |
| The whole song, 2:47, with the liked 74 s kept | 7:13 | 2 | The arpeggio was buried at -26 dB: seen in the levels of `check`. Its page, 28.6 MB, is too big for the file pane, so the owner heard one made lighter by hand | "Ya quedó" |

| Request | Time | Versions | Scores refused before the first one |
| --- | --- | --- | --- |
| Slow and warm, to study at night | 1:51 | 2 | 2 |
| Hypnotic techno that does not stop | 1:46 | 2 | 0 |
| Happy summer, for a travel video | 2:51 | 2 | 2 |
| Epic trailer, from almost silence | 3:34 | 2 | 1 |
| Sad and beautiful, almost without drums | 1:16 | 1 | 2 |
| *Second round:* fast drum and bass | 4:41 | 3 | 0 |
| *Second round:* dark reggaeton to dance | 3:18 | 3 | 0 |

Two sessions ran at a time, so alone they may be faster.

## What failed, and what changed

| What failed | What changed |
| --- | --- |
| Four of the first five wanted a piano, a harp or a marimba, and could not use it: `sounds` showed the instrument, but only some of its notes had a registered licence. Three changed the piano for another sound, and one moved the marimba. | The other 40 recordings of those instruments are registered, all CC0 and of a library that was already in use. A test plays every note of what `sounds` shows. |
| The error gave the names and the SHA-256 of files, and not notes. One session changed the wrong note because of it. | It says the instrument and the notes, as in the score. |
| The drop hardly grew: 0.1 dB in the techno, 0.7 in the summer one, and 0.3 in the first sketch of the owner. Nobody said so. | `check` gives the loudness of each section and warns; the guide asks for a thin build. In the second round the drops grow 2.6 dB, and both sessions made a version more to get there. |
| Quiet audio, around -15 LUFS. | The guide gives a range to aim for, from approved songs. |
| *Second round:* `check` called a short fill silent, and a session lost a version on it. | It is measured with shorter windows. Found after the session, so no session has used this change. |
| *Whole song:* the owner opened its page in the Claude app, and it said that it is too large. | A song that does not fit with the smaller audio has one more size, for the separate parts. |

## What it does not say

- If other people would like it. The second number is one listener, once.
- If the second round is better because of the guide: they are two other requests, and two is few.
- How it goes with a smaller model.
