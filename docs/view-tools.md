# Which tools of Ableton and Blender are worth having here

The owner, on 2026-12-29: "mira las herramientas basicas que se usan en apps como blender o ableton que podemos añadir acá. primero haz un scauting, despues con lo que encuentres hay que ir haciendo las features que valgan la pena."

Basic means what a person uses in every session. Here the owner listens and points, and somebody else changes the score. So a tool counts when it helps them hear, compare, point at or explain something, and not because a studio program has it.
The evidence is what they had to say by hand in [remake-record.md](remake-record.md).

## Built

| Tool | Where it comes from | What it answers here |
| --- | --- | --- |
| Mark any stretch, repeat it, move its edges, copy it | The loop brace of Live [1]: its edges drag, and a selection becomes the loop | Nearly every correction named several bars: "del 34 al 36", "la primer parte del 1 al 4", "del comp 10 al 11". The page could only repeat one bar or a whole section, and only copied one moment |
| Notes on a moment, a stretch or a hit, copied together | Locators with a name and a text in Live [1], markers in Blender [2], comments on a moment or a range in Dropbox Replay [3] | Rounds 1, 2, 6 and 7 came as one long message with three to five places typed by hand. Each copy replaced the one before |
| A volume for each row, copied in dB | The mixer of Live [4]; two clicks go back to the default [5] | "la trompeta del compas 19 o 23, no estan al nivel de las originales"; "siento la linea principal [...] es mas bajo". In that last one we first answered with the wrong sign |

All the keys went to a button, as the footer had no room left. Blender shows them in its status bar [6].

The owner tried those three on 2026-12-29 and asked for the ones that were waiting: "continua con lo que dejaste para despues". These are the five:

| Tool | Where it comes from | What it answers here |
| --- | --- | --- |
| Slower, at 75 or 50%, with the same pitch | Warping in Live | A bass that comes in a sixteenth before the rest; "no se distingue el arpegio" |
| Zoom and move with two fingers, and see only the marked stretch | Live has the second on Z [1], Blender in Frame Selected [9] | The zoom had six fixed steps, and to look elsewhere one had to jump there |
| Fold a group | Group tracks of Live | 30 rows do not fit on a screen |
| A volume for a whole group | The same | "súbele a toda la batería" |
| One row made tall, with the names of its notes | The note editor of Live | Saying which note of a melody is wrong |

**How slower works.** The speed of an audio node changes its pitch too [7], and the player that keeps the pitch [8] cannot hold 30 rows on one clock. So the page computes it, in `slower()` of [`timeline.js`](../src/view/timeline.js), with no library:
it adds what is heard into one audio and copies short pieces of it, each where it continues the last one best. All the rows go in the same audio, so they cannot move against each other. Next to each hit of the score it copies at the normal pace, so an attack sounds once. The pieces are of 50 ms, and of 12.5 where two hits are less than 50 ms apart: with the long ones, a hit that comes 20 ms early sounded twice or up to 8 ms out of place.
It is only for what repeats, because the audio is made again at each switch.

## Left out

| Tool | Why |
| --- | --- |
| Move or draw notes, automation curves, and undo with its history | It would make this an editor. The score is the truth, and the page changes nothing in it, so there is nothing to undo |
| Pan for each row | The rows of the page are in mono |
| Spectrum, and meters in numbers | They do not help to say what is heard, and the scripts already measure |
| Metronome | Every bar and beat is drawn, and the songs have a beat |
| Snap to grid as a switch | It is inside the stretch, and follows the zoom |
| Search of commands (Blender) | The keys fit in a short list |
| Colours to choose | The colour already says the group |
| Drawing by hand on the page (Annotate in Blender [10]) | A mark without words does not reach the chat |
| Exporting a stretch | Nobody has needed the audio of a piece. Its bars are what matters |

## Sources

Read on 2026-12-29. The site of the Blender manual refuses programs, so its pages were read in the public repository of the manual.

1. Live 12 manual, [Arrangement View](https://www.ableton.com/en/live-manual/12/arrangement-view/): zoom, loop brace, locators, grid, export of a selection.
2. Blender manual, [Markers](https://projects.blender.org/blender/blender-manual/src/branch/main/manual/animation/markers.rst): M adds one, also while it plays, and a name says what it is for.
3. Dropbox, [feedback in Replay](https://help.dropbox.com/view-edit/dropbox-replay-feedback): a comment at the playhead or on a range, and all of them exported as text.
4. Live 12 manual, [Mixing](https://www.ableton.com/en/live-manual/12/mixing/).
5. Live 12 manual, [Keyboard Shortcuts](https://www.ableton.com/en/live-manual/12/live-keyboard-shortcuts/).
6. Blender manual, [Status Bar](https://projects.blender.org/blender/blender-manual/src/branch/main/manual/interface/window_system/status_bar.rst).
7. MDN, [AudioBufferSourceNode](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode).
8. MDN, [preservesPitch](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/preservesPitch).
9. Blender manual, [Navigating the sequencer](https://projects.blender.org/blender/blender-manual/src/branch/main/manual/editors/video_sequencer/sequencer/navigating.rst).
10. Blender manual, [Annotations](https://projects.blender.org/blender/blender-manual/src/branch/main/manual/interface/annotate_tool.rst).

Logic, REAPER, Frame.io and SoundCloud were looked for too, and the pages that matter could not be read. Nothing here rests on them.
