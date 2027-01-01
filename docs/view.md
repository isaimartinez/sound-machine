# The live view of a song

`sm view scores/edm/x.js` writes one page, `out/view/edm/x.html`, that plays the song and draws every component at its real time.
It is for pointing at the exact sound that is wrong. The file has everything inside: it opens with a double click, with no server and no internet.

Several scores make one page with a version in each: `sm view "Before=scores/x.js" "More bass=scores/x2.js"`. See [Several versions](#several-versions).

A finished song by somebody else goes on a page like this with `sm apart`: see [take-apart.md](take-apart.md).

It takes `--out page.html`, and `--seconds` and `--intensity` for a bed. The page is in English since 2026-12-29: the owner asked for it ("ponlo en inglés toda la interfaz"). What they write in it, and the chat, stay in Spanish. It has audio inside, so it never goes to git.

## What it shows

- One row per track of the score, grouped by stem, with the name of the track beside its label. In the drums, a mark is a hit and its height is its force;
  in the rest, a mark is a note. The shade behind is what really sounds.
- A drum bar in purple does not have the rhythm that its component plays most in that section. When two rhythms are as frequent, the first is the usual one,
  so a pattern that changes every other bar shows as stripes. Force and sound are not compared, nor are bass and melody, which change by nature.
- A bed leaves out the layers that do not play at its intensity, and names them below.

## How to use it

| To | Click | Key |
| --- | --- | --- |
| Play and pause | Play | space |
| Jump | an empty place, or the drawing of the whole song | ← → one bar |
| Repeat a bar or a section | Loop: Bar, Section | R, the bar |
| Mark any stretch, repeat it and copy it | drag over the bars, or over the drawing of the whole song | T, stop and repeat again |
| Silence one, or a whole group | its switch; a group with some on goes to all on first | ↑ ↓ to choose the row, then M; 1 drums, 2 bass, 3 melody |
| Hear only one, or only a group | Solo; again to go back to what there was | ↑ ↓, then S |
| Move the volume of one | drag the number beside its name; two clicks put it back to 0 | ↑ ↓, then + or - |
| Move the volume of a whole group | the number beside its name | ↑ ↓ to a folded group, then + or - |
| Hear what repeats slower, with the same pitch | Speed | H, half and back |
| Zoom | two fingers apart or together, or the list | |
| Look elsewhere without moving the sound | two fingers sideways | |
| See only what repeats, or the marked stretch | | Z, and again to go back |
| Fold or open a group | its name | F, the group of the chosen row |
| Make a row tall, to read its notes | ↕ beside its name | N |
| Hear everything again | Hear all; once more, the volumes that were moved come back | 0 |
| Copy a hit | the hit | |
| Open another version | its name, or its drawing | V, the next one |
| Copy the moment that sounds | Copy moment | C |
| Write down what you hear, there | Comment, and Enter; all of them are in Comments | A |

A drag marks every bar that it touches; at 4 bars on the screen it goes by beats, and at 1 or 2 by sixteenths. The edges of the stretch can be dragged. A click outside stops the repeat, and Range brings it back.
While it repeats, the arrows go around inside. Another version repeats the same bars. A finger does not mark. All the keys are in the button Keys.

What is copied: `festival-zither-long · Hi-hats (ticks) · 0:34.57 · bar 19, beat 2.75`, and for a stretch `festival-zither-long · bars 26 to 34 · 0:46.88 to 1:03.75`, with bar 34 inside. Beat 2.75 is three quarters of the way from 2 to 3.

## The volume of each row

For saying how much, and not only "it is too low". It goes from -24 to +6 dB, and what was moved is copied: `festival-zither-long · volume: Bass (drive) +3 dB, Bass (answer) -2 dB`. It also goes with each note.
It changes nothing in the score: whoever edits the score puts those dB in the gain of the track, and the master chain then reacts to them, so the finished mix will not move by exactly that.

Any volume that is not 0 opens the components in place of the finished mix, like a switch does. Measured: +3 and -6 dB on a row alone gave +3.00 and -6.00. Peaks over 0.9 are rounded, because a row turned up can pass what the speakers take:
with the whole bass at +6 dB that was 0.1 % of the drop, and with every row at +6 dB, 3 %.

The volume of a group adds to those of its rows, and is copied as `Drums (all) +3 dB`.

## Slower

At 75 or 50% of the speed, only what repeats: a bar, a section or the marked stretch. If nothing does, it takes the last stretch, or else this bar; a click outside goes back to normal. The page makes that audio each time something changes, so a switch takes about a tenth of a second more to be heard.

Measured in `festival-zither-long` at 50%: 13 to 18 ms to make one bar and 110 ms for twelve; the level 0.1 to 0.35 dB lower; drums, bass and zither at most 2.5 ms from their place; and the playhead 0 ms from the sound in 92 of 93 moments, with the other one too unlike to say.
It is for hearing the order and the place of things. The texture of a held chord or of a cymbal is not that of the song, so it says nothing about how a sound is made.

## Close and far

Two fingers go from half a bar to the whole song, and the bar under them stays there. After moving the view by hand, the page waits for the sound to come by before it follows again; a jump or Play brings it back.
A folded group draws all its rows on one line, and its number, Solo and switch stay. A click there still copies the exact hit. One row at a time can be tall: a lane for each semitone, the names on the left, and in each note when it is wide enough (2 bars or less for sixteenths).
A finger on a touch screen scrolls up and down, and sideways it moves the view.

## Notes

Copy moment copies one place at a time, and the owner often has five things to say. A note goes to the hit that was just chosen, or else to the stretch that repeats, or else to the moment that sounds; its place is shown before writing.
The song keeps playing meanwhile. Each note has its number over the bars, and in Comments a click goes back there, with its version and its stretch.

Saving one copies all of them, so that the last thing to do is always to paste. What was sounding goes too, if it was not everything:

```
Comments on festival-zither-long
1. bars 3 to 5 · 0:03.75 to 0:09.38: le falta cuerpo grave
2. Kick (thud) · 0:00.94 · bar 1, beat 3: este kick entra tarde [heard: only Bass (drive)]
```

They are kept by the browser, by the names of the scores, so a page that is made again still has them. In the file pane of the Claude app they last until the tab is closed, also through a reload, and the page says so. Tried in both on 2026-12-29.

## Several versions

For choosing by ear between versions of one song. Each has a line at the top with its name and its drawing, and a click changes to it at the same bar, while it plays.

- Without `Name=`, a version has the title of its score. Two with the same name are refused. What is copied has the name of the file, so it says which version it was.
- All sound as loud as the quietest one (LUFS of the whole mix), because the louder of two seems the better one.
- What is off, alone or repeated stays so after a change. A group is also the components that only one version has: the solo of the bass in one opens with the new bass in the other.
- If the tempo differs, the change keeps the bar and not the second.
- Audio that is the same in two versions goes in the page once. The mixes are MP3 of 192 kbps here, not 320.

Measured in the built-in browser with two versions of a song of 2:47: ten changes while it played, and after each one the sound was that of the version that opened (likeness 1.000; the other one gave
0.63 to 0.87), with no time lost or gained.

## What you hear

With every switch as it starts, which is on, the finished mix, the same as `audio.wav`, as an MP3 of 320 kbps (192 in a page that would not fit in 20 MB, see [Limits](#limits)). With anything switched off, or a volume moved, the components, which do
[not add up to the mix](output.md#stems): they are before the master chain and in mono. The page says which of the two sounds.

All the components share one gain, so their balance does not change, and that gain follows the mix along the song ([`src/level.mjs`](../src/level.mjs)): together they are as loud as the mix in each part.
Before, it was one number for the whole song, held down by the highest peak. The owner heard it on 2026-12-28: "cuando lo muteo siento que baja el volumen de la cancion". Switching off any row, even a silent one,
took 3 to 9 dB from a remake. What goes down now is what that row was playing.

A page with several scores still uses one number for each, because then a component that two versions share is the same audio and goes in the page once. There the level can still go down.

## Is it on time?

- **The marks** come from the score. Every kick and snare is compared with `beats.json` each time a page is made, and it is not written if one differs.
  `tests/view.test.mjs` does it with an exported folder, and moves and removes hits to see that it fails.
- **The playhead** was at most 0.8 ms from the sound: `scripts/measure-playhead.mjs` records what the page sends to the speakers and looks for each moment in
  `audio.wav`. Hundreds of moments of `festival-zither-long`, in the built-in browser of the Claude app: playing, repeating a bar, and with only the drums
  against `stems/drums.wav`. A page made 20 ms late on purpose measured 20 ms.
- The picture changes every 17 to 20 ms, so what the eye sees can be that late. With the recorder on, a few frames took longer, up to 0.65 s; in the 5 seconds measured without it, none did.
- The delay of the speakers is the one that the browser reports. Nobody measured it with a microphone, and wireless headphones may report it wrong.

MP3 adds silence at the start, and browsers differ in how much they remove. Each audio starts with one loud sample that the page looks for, and that is never played.

The header is as tall in every state, so a button stays under the mouse after a solo. `moved()`, in the page that `scripts/measure-playhead.mjs` serves, gives
how many pixels the buttons move: 0 at 800, 1024, 1280 and 1440 wide.

## Limits

- `festival-zither-long`, 88 seconds and 30 components: 25 s to make and 15 MB. A bed of 40 seconds: 6 s and 4 MB.
- Two versions of a song of 2:47: 92 s to make and 33 MB, too much for a phone. Four of 26 seconds: 12.5 MB.
- The file pane of the Claude app does not open a page over 20 MB. A page that passes it is written with smaller audio if that makes it fit: a song of 2:47 and
  about 20 components goes from 24.7 to 19 MB. If it does not fit even so, the separate parts lose what is over 15 kHz, and the mix does not: a song of 2:47 and
  28 components goes from 28.6 to 17.1 MB. If that is still too much, as with two versions of that song, it keeps the good audio and needs an address, see the next line.
- **A page over 20 MB opens in the Claude app from an address of this computer**, and not as a file. `sm view … --serve` gives it until Ctrl+C, and `sm apart` takes it too.
  Tried with one of 37.3 MB, two whole songs, in the Browser pane of the app (2026-12-29). Without `--serve`, it opens in a browser with a double click.
- A sound effect, or a score that points at a finished audio, has no components: the command says so and writes nothing.
- Only tried in Chromium.
- To make a video of a page, with its sound: [record-the-viewer.md](record-the-viewer.md).
