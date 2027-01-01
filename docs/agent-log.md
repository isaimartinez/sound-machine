# Agent log

## 2026-12-27: phase 0

- Created the private GitHub repository and this folder.
- Read Walzer's API and sound design docs. Checked the npm package: no WAV exporter in it.
- Wrote an offline renderer for the 0.2.0 WASM engine and three original sketches.
- Balanced the sketches from per-track levels. Nobody has judged the sound yet.
- Added the format of `beats.json` with its tests, a detector of kicks and snares, the taste reader and
  ten EDM scores. The owner approved four of them.
- Installed ACE Music, not measured yet. Two Lyria 4 songs joined the blind test, for testing only.

## 2026-12-27: phase 1

- Built `sm new`, `sm render` and `sm check`, the finished folder, the stems and three engines.
- Registered 67 recordings with the authors that Walzer's notices and the VCSL README give.
- Broken scores found faults in the checks themselves: a loop cut hidden by the kick that opens the next
  pass, a crash when a hit makes no sound, and scores that loop treated as if they did not.
- The long song found one more: fast snare rolls confused the click test. It also showed that muffled
  kicks are heard up to 10 ms after their time, so that limit is now one frame of video.
- Rendered `festival-zither-long` with `sm render`: same audio, byte for byte, as the version approved.

## 2026-12-27: the older scores in sm render

- Gave the 14 older scores their `@sections`, `@changes` and `@stems`. All of them render the same audio as before.
- `tribal-electronic` found a fault in the click test: the tail of a soft kick was taken for the start of the
  next one. Hits that seem early are now measured again, each one alone.

## 2026-12-27: phase 2, step 1

- Built the `bed` type: exact length, `loop.wav`, intensity and the checks for them. Ten beds broken on purpose.
- Measured Walzer's `intensity` before using it, and left it out.
- Wrote a crossfade for the loop, believing that the engine changed from pass to pass. The first measurement was wrong: it
  compared copies of the notes, not a loop. Passes are the same, so the crossfade was removed.
- The checks found two faults: a layer of the starter that could barely be heard, and silent stems at low intensity.

## 2026-12-27: phase 2, step 2

- Wrote six beds and registered 28 CC0 recordings for them, all from VCSL.
- `kitchen` found a fault in the `bed` type: a score with `.humanize()` or `rand` could not make its loop, because the whole
  program was sent to the render thread, functions included. Only the score is sent now.
- Balanced each layer from its own loudness: the first versions had layers that could not be heard.
- Read the notes of every track for tunes, which `sm check` cannot see. Two top layers jumped an octave every bar; fixed.
- `playful` failed at 23.77 s, for two reasons. Its final bass stopped a bar early, so a long final ring ended in silence: fixed in the
  score, and the longest ring was then tried on all seven beds. And the `loop` check called a gap what was only a bass going up and
  down: it compared a single 10 ms. It now takes the quietest of three, and a test covers both sides.
- The owner listened to the six, 30 seconds each from 0.2 to 1, and keeps them all. Not heard under a real voice yet.

## 2026-12-27: phase 3

- Made the example folder, the guide, the prompt and the test video. Read content-machine to get the names right and wrote nothing there.
- Two things in it do not fit yet: it listens to the song instead of reading `beats.json`, and it does not accept a song as `own`. They are in the guide and in the prompt.
- The guide first gave its own levels under a voice. Now it cites the ones of content-machine. Its own `musicEnvelope()` was run on seven renders of the six
  beds: 28 dB under the voice, which is on the safe side, and a final chord up to 4.5 dB softer.
- Tried the command that lowers the music with a macOS voice (Paulina). Nobody has judged the levels.
- The check of the video was slow, 99 s on a busy Mac. It now renders only the bars of the stretch and looks for the audio in two passes: 14 s, and
  the same numbers for the 63 hits.
- Broken on purpose: a kick 100 ms late, a snare one frame late, the sound 50 ms late. With the last one, the first version said that the audio was not
  there, because it only looked 40 ms away. It looks 100 now.
- ffmpeg warned about a cut packet: it takes what waits in the socket of Node for the size of a file. The video goes through a pipe now.

## 2026-12-27: sound effects

- Built the `sfx` type and 12 effects with 3 variants each. Twelve effects broken on purpose. The owner listened to them and keeps the 12.
- The checks found faults in the first versions: silence at the start of the sweeps, a riser that did not reach zero, a shimmer with a silent end.
- The spectrograms found two more: birds hidden under the wind, and a room tone with nothing over 400 Hz.
- A first client asked for short, dry hits: the cut now starts with its snap, the low hit lasts 0.8 s and the riser stops at its hit.

## 2026-12-27: music for the piñata video

- Wrote two options for one video, `scores/video/pinata-marimba.js` and `pinata-strings.js`: 38.267 s under a voice, with the hit on a beat at 35.267 s. They are of type `track`, because a `bed` fades its final chord and cannot place a hit and a celebration. The voice limits of beds were measured apart, up to the hit. The owner chose the strings, by listening to both with the video.

## 2026-12-27: the guardian pack

- Wrote 8 textures and measured them inside the mix that will use them, over its song. Three were too low there and one was all peak; fixed.
- The first wood creak had long clean resonances that would sound like a note. Its modes are now short and change with each slip.
- The owner listened to the 8: they do not sound like what they are called. No check here measures whether a sound can be recognised.
- Second version, still only code: three drafts of wood and three of fibre, modelled from their movement. The owner approved the six, and they are the variants of those two effects, byte for byte.
- Remade the other six in the same way. The owner approved them all.

## 2026-12-27: the live view

- The draft was never run. Its idea stayed and most of the code was written again: its repeat had a gap, and its compressor delayed the components.
- Made a score with the fault that started this, hats and rims that change every other bar. It is seen in the screenshot without listening.
- Tried the comparison with `beats.json` on the 24 scores: it found a mark that is a kick and a snare at once. Two quick jumps while playing counted as one; fixed.

## 2026-12-27: taste and style

- Built the grade, the style reader, the brief that commits, the check of tunes, the log of rounds and the skill.
- Damaged eight of our songs in seven ways. The surprise: 128 kbps changes nothing that we measure.
- The first random songs had a bass that could not be heard, so the reader was right to miss it. Made them again.
- Demucs is fast enough on the CPU: the turn of the GPU was given back.
- The first ranking pushed the same trait three times (dark, dark and dark). Now each one comes from another family.
- The numbers of the first sketches were fine, and their spectrogram showed a filter that opened in one step per bar. Each chord now opens by itself.
- Round 1: safe 0.85 and bold 1.21 at the first attempt, 0.70 and 0.98 when sent. What we usually write is at 1.17.
- The owner, on the blind pair: "me gusta mucho el bajo de la dos".

## 2026-12-28: more rounds, the viewer and families

- The two sketches of round 1 went to the owner as pages of the live view. The title of the page said which one was which, so it is replaced by the blind name.
- Wrote down the four rounds of `ref-5`, made in another session. Checked if the brief would have pointed at what worked: no. What decided was who leads, and that is not measured.
- Added `study.py family`. It sees six of eight pairs made on purpose, and does not see two approved songs of ours that go in one direction.
- The owner asked if the harp of "uno" was missing on purpose. It was not: it played, 17 to 24 dB under the rest. The parts were never measured one against another before sending. Now that is in the skill.
- Round 6 joins the intro of one sketch with the bass and drums of the other. The bass has the same wave as in the one that they liked.
- Round 6: "Prefiero la dos". What they praised in two sketches did not make a better one when it was joined.
- Round 7, the chosen sketch in 97 s. `sm check` passed at the first try, and two faults were found only by measuring part by part: the bowed tune was 15 to 30 dB under the chords, and the half bar of
  silence was full, because `during` does not cut a note that has already started. A chord that has to stop needs a shorter `struct`.
- Round 8, the full song of the chosen sketch, 2:47. Its score is not in this repository: full songs of the profile live in `0xisai`. Its page uses the new switches of the live view.
- Compared it with No Wall, which came from the same reference. Bass and tune are not more alike than chance, but as a whole it is 0.73 steps away, and the nearest pair of our other seven songs is at 0.76. The owner decides by ear.
- Its page, 22 MB, did not open in the file pane of the app ("Preview isn't available"). Served on 127.0.0.1 it does.
- Round 9: the drop of round 8 measured the same in every sixteenth of the bar, which fits "le falta movimiento". Three drops that move in one thing each, beside the old one, on one page that changes between them at the same instant.
- Round 10: the chords and the running bass in the full song. The owner asked for the viewer to compare versions, as the page of round 9 does.
- `sm view` with several scores, as the owner asked. The first build lost 5 ms in some changes: the audio clock was read twice, and it moves on while the page works.
- The page of round 10, 24.7 MB, did not open in the file pane: the second time that the owner met it. `sm view` now writes smaller audio when that is enough to pass under 20 MB: 18.8 MB, every component 0.99 or more alike and with no sample of delay.
- Round 10: "Ya quedó". The full song of the chosen sketch is approved after one round of three drops: showing three ways to move told more than asking what was missing.

## 2026-12-28: lessons of an approved song

- Wrote [song-lessons.md](song-lessons.md) from the notes of the session that made No Words. Checked against its score and its report: key, speed, length, loudness, range of the bass, the cut of the lead and the silences. The levels of the layers and of the drums come from that session and were not measured again.

## 2026-12-28: taking a finished song apart

- The owner asked to hear any song with its instruments apart: "inclusive me gustaría que le hicieras ing inversa a cualquier rola que te pase, y que pueda verla en el viewer con todos los instrumentos desacoplados". Built `sm apart`, on the page of `sm view`. See [take-apart.md](take-apart.md).
- Measured on 13 mixes of ours, where the truth is known. The drums, the kick, the bass, the tempo and the bar lines hold; the snare and the hats are rough.
- The key came out as sure and wrong once: E major for C# minor. The first fix did not catch it, and the final table showed that. Now a near tie between the chords of both homes makes it unsure.
- In `ref-5` the kick row held two drums, one at 38 Hz and one at 110 Hz. The numbers of our songs did not show it: only looking at the marks, almost two in each beat, did. The higher one has its own row now. The same rule takes the hand drums of `tribal-electronic` out of its kicks.
- The page of a song changed by a few bytes from one run to the next, because its parts were added as they finished. They are added in order now.
- Tried `htdemucs_6s` for guitar and piano, with the permission of the owner. It put none of our piano in the piano row, so those rows are not on the page.
- The owner saw the page of `ref-5`: "veo mucho valor en que desmenuzes 'Lo demás' tambien. la separación de voz en ref-5 es increíble". The rest is two rows now, "Línea principal" and "Acordes y fondo". Of four ways tried, following the note that is heard most was the best. Measured on 11 songs of ours with each synth rendered alone (`scripts/apart_tracks.mjs`).
- The first measure of that split gave zero to everything, even to a plain half: the truth was at 48 kHz and the parts at 44.1. A measure needs one case with a known answer.

## 2026-12-28: round 11, two sketches from a group of three songs

- The owner gave three songs of one artist, with no sentence about them yet: `ref-1`, `ref-2` and `ref-5`. `study.py family` found one shared trait, and chance gives a median of three, so the numbers do not see a family. Measured on the parts of each, and judged by the session: a kick alone on every beat, the bass a sixteenth later, chords that sink at each kick, one long chord per bar, and the tune in the part without kick.
- Two sketches: `round-11-a` (open and bright) and `round-11-b` (dark and closed).
- In the first builds the chords sank only 1 to 4 dB at each kick, and the silences still held the reverb. The levels of each part had looked right. Now they sink 6 and 7 dB, and the silences are more than 20 dB under the drop.
- `similar.py` called the bass of `round-11-a` "too simple to tell" against `ref-1`, and in the next build, with the same notes, "100 % alike, TOO CLOSE". So "too simple to tell" clears nothing: look at the raw match, and at the notes. It was right: three roots in a row, with the same rhythm. That descent was written again.
- `round-11-b` had the same problem hidden: with its first bass, 100 % like `ref-1` where chance gives 69 %. Two hand-made fixes were flagged as well. Then 112 lines with the same rhythm were measured against the five songs: half of them are 74 % like `ref-1` or `ref-2`, so in this style a match of 70 % is what any line gives. The one that passed with the most room goes under the same chords by B flat, D flat, G flat, A flat. The horn and the chords did not change.
- The owner, on an earlier build of both: "De noche definitivamente tiene mejor taste" (`round-11-b`).

## 2026-12-28: the voice alone, and the song without it

- The owner will ask for either: "en ocasiones o te pediré que extraigas la voz para hacer un remix, o que la quites de la pista". Added `sm apart --voice`. Two ways and two models were measured on five songs of ours; see [take-apart.md](take-apart.md).
- `sm apart` left 850 MB for each song: the rows in 32-bit WAV, which are in the page too. It removes them now and keeps the four parts in FLAC, about 50 to 140 MB.

## 2026-12-28: the notes behind the voice

- The owner on `ref-2`: "en general las baterías las tienes pretty much solved. el bajo tambien está de lujo. estamos entrando en el detalle fino de separar bien bien que es cada coza en voz y lo demas". Two points: a rise in the intro that is mostly in the drums, and an arpeggio behind the voice that cannot be made out.
- The arpeggio was in the audio of the rest, thinner under the voice. What was missing was the drawing: "Acordes y fondo" had ticks with no pitch. It has notes now, in a taller row. Measured on 13 mixes of ours, and on five with a voice on top; see [take-apart.md](take-apart.md).
- The drums and the bass were not touched: their table came out the same.
- Four other ideas were measured and left out: long and short notes as two sounds, a row for the rises, the voice cleaned with a second model, and filling what the voice covers from other bars.

## 2026-12-28: line, chords and background

- The owner, on the notes of the chords: "me gusta que acordes y fondo trae sus notas. pero me gustaría que se separara acordes de fondo. ya casi lo tenemos". And four places where the line was wrong: the arpeggio of `ref-5` before the drop, "unas tipo trompetas con degradado" in its first light part, "un tarareo con 'voz pianezca'" in `ref-1` that was drawn as an even G#4, and an arrangement at its bars 10 and 11 that "no es linea principal si no parte del fondo".
- Three causes. Everything was measured against the loudest part of the song, so soft passages had no notes. A pad on top of an arpeggio pulled the line. And the tail of a chord counted as a tune. See [take-apart.md](take-apart.md).
- The hum does stay on one note. What was missing was how it swells.
- A test with a soft passage right before a loud one failed after the first fix: the loudness was averaged over both. Now the softer side counts.
- One measure gave zero to the line and the chords everywhere: `from scipy.ndimage import *` had replaced Python's `sum`. It was the second time that a plain zero was a mistake of the measure.
- The page of `ref-5` went over the 20 MB that the app opens, with one row more. When it does not fit, the whole song goes at 128 kbps; the rows keep their quality.
- "De noche" waits: "aun no hagas de noche completa. primero ajustamos".

## 2026-12-28: two tunes at once, and a synth that is no voice

- The owner, on `ref-1`: "en subiendo 2 sigues mesclando la linea principal y los acordes. como que hay dos lineas principales, no? [...] te pasa lo mismo en el Con todo. en solo ritmo 2 no hay voces. y tu tienes en el comp 101 y 102 voces, igual 98 y 99".
- They were right about the two lines. The line is one note at a time, so it leapt between a high tune and a low one. The leaps are the sign that is used now to look for two. How loud both are was no good as a sign.
- First version: a single G#4 changed rows all the time, because the second path had nothing to follow and took it. Now there are two rows only where both sound for a while.
- Bars 98 and 99 were leftovers, 28 dB under the song. Bars 101 and 102 are the same recording as the hum of bars 1 and 9 (alike 0.87 to 0.89, where 1 is identical), so all of them went to the tune, by hand, with `--not-voice`.
- The group is called "Melodía y acordes" now: "cambiale el nombre a 'lo demas'".
- A new test class with the name of an old one hid it again. The number of tests that ran gave it away.

## 2026-12-28: dots in the chords, and horns over an arpeggio

- The owner, on `ref-5`: "separaste perfecto la linea principal de los acordes. solo en los acordes qudaron unos puntos pequeños como los del compas 1 y 2 que no van". They were the attack of a sound, read as five notes at once.
- And: "al inicio es como el arpegio, pero luego son unas trompetas alargadas sonando sonan. justo en el compas 51 se fusionan las dos". What stays and what moves are followed apart there.
- The first sign for it went off in half of `ref-2`. A horn is one note and a held chord is several: that told them apart.
- A click of ours went to the page that the owner was playing, because they had changed tabs. Now each click names its tab.
- A loop that waited for a job read its own output and wrote 5 GB before it was stopped. Name the file to wait for, never "the latest one".
- The owner, on the arpeggio alone in "Segunda línea", bars 51 and 52: "INCREÏBLE".

## 2026-12-28: the full parts of ref-1, and what the three songs do

- The holes in the line of `ref-1` were not lost notes: the tune takes turns with the chords, and the line went on through them.
- The owner asked how the producers use bass, arpeggios, voice and chords. It is in [three-songs.md](three-songs.md), and it was passed to the session of the sung voice, for "Don't let go".
- **Read a known case with the same reader before comparing.** Our tune never ends a phrase lower, and the reader said that half of our sung phrases do, the same as in the references. That difference was taken out before it was sent.
- The terminal was left in the folder of another session after a read. Nothing was written there. Use absolute paths and do not change folder.

## 2026-12-28: the three songs made again

- The owner asked for it, as a study: "rehaz las 3 referencias que venimos iterando empezando por la 5". The scores and pages are private, in `out/remake/`. What they taught is in [three-songs.md](three-songs.md#what-remaking-them-taught).
- On the first one: "en la rehecha me gusta que sacas los vocals con piano, estaría bien tener la voz original ahí tmb". So the page has two rows of voice, "Voz original" and "Voz con sinte", each with its switch.
- Both versions are in one page and share the names of their rows, so a solo stays when the version changes.
- The first page had 32 MB and the app opens 20. Opus at 24 kbps per row and fewer rows brought it to 16 to 19 MB.
- Adding the original voice raised the peaks, and turning the whole song down for them made it quiet. A limiter does it now.
- In `ref-2` the voice of some bars is syllables and effects with no clear note. The synth is silent there and nothing was invented.
- The owner, after hearing the three: "la que salió mejor fue ref-5", and of the other two "no le llegaste al sonido original. como que los assets faltan. no sé". What the numbers say about it is in the same document.
- The picture of the viewer in the README is of a song of ours, taken with Chrome without a window. The page needs its audio decoded before the picture: with a virtual clock it was taken too soon.

## 2026-12-28: ready to be public

- Read the whole history, every branch and the text of every pull request before opening the repository. What was looked for and what stays visible is in [decisions.md](decisions.md), section 18.
- Ran the tests in a new clone, with no recordings and no demucs: two failed that never fail here. One needed demucs, and now it is skipped without it. The other was a fault of ours: two renders at once downloaded the same recording twice, and the second found its file gone. Now the second waits for the first.

## 2026-12-28: the library of sounds, steps 1 and 2

- The hat that 26 scores use, `hh:3`, is mono, is one recording and its file ends while it sounds. The clap that 24 use, `cp:0`, is mono and one recording too.
- The first new kicks had less click than the old one: 4 to 14 kHz was at -44 dB of the whole, against -26. It was seen in the catalogue, and raised before the owner heard them.
- A snare played backwards before the beat went on after it in the new kit, because the new recording is longer. Measured in steps of 50 ms, and cut where the old one ends.
- One soundfont instrument, `gm_fx_goblins`, stopped the whole catalogue after five minutes with "Invalid sample loop". A sound that cannot be played is now a line that says so.

## 2026-12-28: the library of sounds, steps 3 and 4

- The owner chose the new kit: "El nuevo".
- 34 instruments were taken out of the approved scores. Each one is proved by writing its score again with it: the compiled score has to be equal. Two of those tests failed at first because the text that they replaced was not that of the score.
- The search was right on clean sounds from the first version, and nearly useless in a finished song: it took the tail of the kick for part of the hat. What fixed it came from a test with three songs of ours, mixed and then taken apart by demucs. Before: 5 of 18 hats in the first place. After: 12 of 18, and all of them in the first five.
- One of those fixes was a new fault. "Take away what was already sounding" also took away the note before, which in a line is the same instrument. It answered "close" with a wrong sound 7 times of 9. Now it is only for hits.
- A lead that shares its part with chords is still not found. It is said in [library.md](library.md) and not hidden in an average.
- The vowels of the invented singers were in the folder of another session, and would have been lost with it. They are copied, with their hashes, to a place that no worktree owns.
- Asked if the 8 new instruments stay, the owner said "Sí, se quedan" (2026-12-29). The sung vowels were not part of the question.

## 2026-12-29: the sounds that two remakes missed

- The list came from the session that made `ref-6` and `ref-7` again. Only the roles were taken: no notes, and no level or filter measured on them.
- `lead_rise` went down in its first version. In Walzer a positive `penv` with an attack starts under the note, and a negative one starts over it. A test now asks that it goes up.
- `kick_full` has 4 to 5 dB more between 80 and 250 Hz than `kick_long`, against what each one has under 80. `hat_short` lasts 100 ms, and `hat_open` 260.
- The owner heard the nine in the short song: "SE QUEDAN; DUROOOOOO". And of the row of `lead_pluck_open`: "los echoes están cabrones".

## 2026-12-29: how a sound starts, in the search

- The complaint was that `sm like` gave an organ, whole at once, for a brass that opens slowly. The start now has a weight of its own. It helps with sounds whose answer is known, and it did not change that answer.
- The answer was right for what was asked: the piece began on the bar line, where the brass was already open. Asked from half a bar before, the organ is not first, with the new weight or without it. The rule is in [library.md](library.md).
- What did mislead was the line of the differences: "whole after 1840 ms". It measured until the loudest moment, which was of another instrument. Now it is until the louder quarter.
- The first try cut the reference a second too early, and its numbers were thrown away. What showed it: with the old weight it did not give the old answer.

## 2026-12-29: a song for the sung vowels

- `scripts/sung.mjs` lets a score be sung by the vowels of the library. The three hit the notes within 0.1 semitones.
- Moving a pattern with `.early(2)` in a song that does not loop takes away its last two bars. Turn the list of bars instead.
- A step from one sample to the next as big as two thirds of the peak looked like a click. It is the pulse of the voice: the take has it too, every few periods.
- The owner heard the song and keeps the three: "Sí, las tres".

## 2026-12-29: tools from Ableton and Blender for the live view

- Three were built: any stretch, notes and a volume for each row. The rest is in [view-tools.md](view-tools.md). The owner tried them and asked for the rest.
- The first message about notes said "they are kept in this browser", and in the pane of the Claude app it was false: they lasted through a reload and were gone after closing the tab. It was seen because it was tried, and the page now says which case it is.
- Clicks of a test in the page write to the clipboard of the owner, and the measure of the playhead sounds in their headphones. Replace `navigator.clipboard` in the page before clicking, and use an `OfflineAudioContext` for levels.
- A page that already exists can be tried with a new viewer without rendering again: take its data and its audio out and put them in the present `page.html`. It took a second, while the heavy lock was busy for 13 minutes.
- The owner asked for the whole interface in English. `src/remake.mjs` looks for sentences of the finished page and changes them, so translating only the viewer would have broken that without an error. Both were changed together.
- Second round, the five that waited. A test that takes the clock twice, once for the moment and once for the place, gave up to 4.9 ms of error in the playhead that were not there: read it once.
- To measure sound in the page without playing it: `output.disconnect()`, and then connect it only to the recorder.

## 2026-12-29: what the first test of the method changed

- Another session made two new songs with the skill and left 11 proposals. The owner corrected one fault in one of them, and said of the other "esta decente".
- `under` looks for a line before the bar where it comes in. The first rule found the known line, and also one in 83 of 264 searches where there could be none. That was measured by looking for the lines of one song in another. The rule that stayed fails in 3, and finds the same bars of the known line.
- It does not see the soft tune of `ref-2`, with any of the rules tried.
- `put` first made the whole mix again, 23 dB away from the old one, also where nothing had changed. Now it only touches the moments where the part is different, so an approved bar stays as it is.
- The synth of the voice starts switched off in the page. Only the switch would have been a mistake: with any row off, the page plays the parts in mono and not the mix. So the mix is made without it too, and what starts off does not count as a change.

## 2026-12-29: what the remake of `ref-8` and `ref-9` found

- The bar line of `ref-8` came out half a bar late, and that of `ref-9`, made with the same drums, was right. The bar line goes where the level jumps most, and the biggest jump was a soft sound after the end, out of silence, 35 dB under the song.
- Now anything 15 dB or more under the loud parts counts as the same silence. With any limit from 8 to 22 dB, `ref-8` is right and 27 other songs stay as they were: 8 finished ones and 19 of ours, whose bars are known. It was found on one song, so `--bar-at` says it by hand.
- A cap on each jump was tried too and is worse: at 6, 8 and 12 dB it broke between two and four songs that were right.
- A choir of ours behind a narration was shown as "Voice on synth", switched off and out of the mix. The code took everything of ours in the voice row for a copy of the voice.
- `sm apart` trusted the list of the separated parts without looking for them. After somebody deleted the parts to make room, it failed with an error of the sound library. Now it separates again, and keeps what was corrected by hand.

## 2026-12-29: what the remixes taught, in one place

- The owner asked for it: "ve documentando lo que vamos aprendiendo de hacer remixes pardiendo de una cancion original y un remix". It was in the logs of three sessions, and it is now in [remix-method.md](remix-method.md), each lesson with the remix it comes from.
- The logs keep the lyrics, the names and the notes, and they stay where they were. Here there is only how it was made.
- Before closing the session of remix 1 it was read again from start to end. What was missing went to remix-method.md, and how the videos of the viewer were made to [record-the-viewer.md](record-the-viewer.md).
- The owner asked for a skill of the whole way, two songs in and a better remix out, and set its order. It is `remix-two-songs`: three phases with a gate each. It points to the two methods and does not repeat them. It is written before remix 3 is finished, so its third phase is the weakest.
- Then the owner asked that the skill carry what the two approved remixes taught, and not only the open one: "que añada la experiencia [de los otros dos], aparte de lo de aquí". Each thing in it now says from which remix it comes.
- The first draft was wrong in one rule. It took from the log of remix 3 that a sound measured on a recording was only for the remake, and to make another one. That is what had been done there with the strings that the owner loved, and the owner did not hear any strings. Their rule is the opposite: the references are refined first to take from them what works. The sounds go in and the notes do not. What may be published is still to be decided by them.
- A step was missing in both: to write down what the voice says before cutting it. A phrase lost its last word for four rounds, and the owner had to find it. The transcript now comes right after the separation.

## 2026-12-30: the third remix is approved, and the skill has its third phase

- Remix 3 was approved in its round 17. Its session sent one message with the lessons, and they were checked against its log before writing them here. They are in [remix-method.md](remix-method.md) and in the skill `remix-two-songs`.
- New in the skill: ask for a loved tune after two rounds that do not land, take out what is too much, look for beginner's faults before asking for the approval, and compare every row after a change of notes.
- Two lessons go against older ones, and both stay written: under the breaks of remix 3 the chords and the bass of the drop go on, low, while remixes 1 and 2 take the lows away; and one drop kept its half bar of silence.
- Remix 3 plays the tune of `ref-1`, because the owner asked for it by name. It is an exception to "never copy a melody", for that remix and in private.
- The skill is still a draft: no remix has been made with it from the start.
