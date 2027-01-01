# How to make a finished song again

A recipe for a song that nobody has worked on: an MP3 comes in, and out come the song in parts, a remake with our own sounds beside it, and what the song teaches.
It is written for somebody who was not there. Why each step exists is in [remake-record.md](remake-record.md): almost all of them are something that the owner heard and we had not looked at.

**It is still not proven.** It comes from three songs, and its checks were written after knowing their answers. Two more were made with it on 2026-12-29: in `ref-7` the owner corrected one fault, in one round, and `ref-6` needed no correction: "esta decente" ([record](remake-record.md#the-first-two-songs-made-with-the-method)). Count the rounds of every new song and compare with the eight of the first three.

## What it is for, and its limits

To understand how a song of that quality is made, not to have a copy. The remake copies a melody and chords, so it is private: it stays in `out/`, and it is never published or put in git.
Titles and artists are only in the private page and in the index of the repository `0xisai`. Here, in commits and in web searches, a song is `ref-N`.
In the remake every sound is ours. The voice of the original may be there in rows of its own, because the owner asked for it, and never inside a beat of ours.

## The five questions

Most corrections were one of these. Ask them of **every sound**, before writing its notes and again before delivering.

1. **Does it slide, or is it tied?** A list of notes cannot say it. If the pitch moves without a step, it is a curve.
2. **Is it one instrument or two?** Look at the harmonics of its low and its high notes, and at the two halves of the bar.
3. **Who comes in first?** To a sixteenth, at every bar where a section starts. And was it already there before, soft, under the others?
4. **Where does it come back?** What is found in one bar is done in every bar where it returns, on the same day.
5. **Is it in the row where it belongs?** A synth can be in the voice row, a voice in the instruments, a tail in the tune.

## Before starting

```bash
. .engines/env.sh
PY=.engines/demucs/venv/bin/python
```

Both are in the main checkout. One song takes 2 to 3 GB of temporary files; check the disk. Heavy commands go one at a time.

## The steps

Bars count from 1, steps are sixteenths and go from 1 to 16.

### 1. Take it apart

`npx sm apart references/ref-N.mp3`, then `node scripts/remake.mjs start references/ref-N.mp3`.

- **Look at:** the tempo, bar 1 and the sections, on the page. Play the voice row alone, or ask the owner to: is somebody singing in every bar where it sounds?
- **Passes when** the bar lines are on the beat from the first bar to the last, and each bar with sound in the voice row has a voice or is in the list of those that do not.
- **If not:** the list of bars without a voice is often known only after step 2. Then, in this order: `npx sm apart` with `--not-voice 1-10,30`, `start`, `look` again, and `voices` if it was already run. Without a steady beat of four, stop: everything after this goes by bars.
- **If the bar line is wrong,** and the drop does not start on one: `npx sm apart` with `--bar-at 68.07`, a second where a bar begins, before `--not-voice`, which counts bars. The folder remembers it.
- **A held line in the voice row, where nobody speaks or sings, can be a part of the song.** Do not put it aside as a leak before looking: if it holds its own notes for many bars, at one level, it is a sound to make. In `ref-8` it was a choir behind the whole song. It was taken for a leak of another synth, and the owner heard that it was missing.
- **The separator moves one sound from row to row,** from one bar to the next: a low drum and a held low note, for example. "Missing" in one row and "only ours" in another can be the same sound.

### 2. Read the song before writing a note

`$PY scripts/remake.py look ref-N`, and **open every picture** that it writes, eight bars in each, before the next step. What it prints helps to read them and is not the reading.

- **Look at:** who comes in first in each section; what rings after it stops; which lines are curves and not steps; how the drums take turns; which bars are new and which come back.
- **Passes when** you can say in one line, for each section, every sound that plays and what it does. Write it down: it is the plan of the score, and what the index will need.
- **If not:** a closer picture, `$PY scripts/remake.py picture ref-N 12-13 --row tune`.

**Then look for every line before the bar where it seems to come in.** In `ref-7` a line was under the chords eight bars earlier, about 18 dB softer and opening. The owner heard it, and nothing here looked for it.

- `$PY scripts/remake.py under ref-N 19-24`, with bars where the line is clear. It looks for their rhythm in every bar before, band by band, and says how loud it is there. `--row tune` for one row, and `--unit 2` if the pattern lasts two bars.
- **How far to trust it:** it found the line of `ref-7`, but it was written knowing that answer. With lines of one song looked for in another, where they cannot be, it answered in 3 of 264 searches. It does not see a tune whose rhythm changes: it missed the soft one of `ref-2`, bars 5 to 16. "Not found" is not a proof, so look at the picture too.

### 3. Find the sound that the song is built on

This was the last thing found and should have been the first. A song of this kind often has one sound that carries it, and it usually plays alone somewhere: the first bar, the end, a stop before a drop.

- `look` prints the bars where one group plays alone. Take the best one and run `$PY scripts/remake.py again ref-N BAR`: it finds, by its waveform, every place where that recording comes back, whole, cut, moved or pumped, and how loud.
- Do the same with every other sound that plays alone for half a bar.
- **Passes when** there is a list: this sound, in these bars, from this step to this one, at this level.
- **If nothing comes back:** either it is played again each time, or at another pitch. Look for its shape in the pictures.
- **Ask the owner one thing here:** which sound is the body of the song for them. In `ref-1` they had said it in the first round, and it was read as something else.

### 4. Choose the sounds of the song: the palette

Before any note. The owner's idea: "tal vez parte de este proceso de rehacer una cancion sea definir el sistema de audio(libreria) a usar en la cancion".
In the three songs the sounds were chosen while the notes were written, and most rounds were about a sound and not about a note.

`out/remake/ref-N/palette.md`, one line for each role that the song has: kick, clap, hats, each bass, the core sound, each line, chords, voices, rises, effects.

| Column | What goes in it |
| --- | --- |
| Role, and bars | From the lines of step 2 and the list of step 3 |
| What it does in the original | Does it slide, is it tied, one instrument or two, length, width, brightness, who enters first |
| Our sound | Its name in the library, or `new` with the name that it will have |
| How far | What is different, in the bar where it was tried: attack, length, level by band, width, movement |
| Missing | What it does not do yet. Never empty because nobody looked |

**The core sound goes first, and it is not finished until the owner says so.**

- Work on the one bar where it plays by itself. Compare it with the picture, and then the strength of its harmonics, note by note.
- **Before sending it, `picture` of all the bars of its phrase, and not of one.** In `ref-6` it was sent as one repeated note, and it makes a small turn at the end of six bars.
- **If it slides and holds like a voice,** a synth with a list of notes will not do it: use [`scripts/vowel.py`](../scripts/vowel.py), a held vowel of a voice that we invented, which follows a curve of pitch: `named("vowel_soul")`, `vowel_bright` or `vowel_soft` ([library.md](library.md#sung-vowels)). Three synths failed before it.
- **Send the owner that bar, original and ours, before the rest.** It is the cheapest question of the whole method: the main line of `ref-1` was still wrong in the eighth round.

**To choose one of ours, ask first:** `npx sm like <part> --as <kind> --from <s> --to <s>` gives the closest five and what is different in each, or says that nothing is close ([library.md](library.md#finding-the-closest-sound)).

**Then each of the others, alone,** in one or two bars where the original is clearest, with its row beside it:

```bash
node scripts/remake.mjs render ref-N hook --parts try
$PY scripts/remake.py bands ref-N 5-8 --row tune --ours hook --parts try
```

One component renders in 1 to 6 seconds and does not need the lock of the heavy commands. `bands` prints theirs and ours, one line under the other, for each band and each sixteenth.

- **Passes when** its attack, its length, its brightness, its width and its movement are those of the original, or the column "Missing" says what is not.
- **If nothing of ours is close enough,** it is made now, and not when the song is finished. If it needs a recording that we do not have, say what it is and its size, and ask before downloading.
- **What was made for a song goes to the library with a name,** so that the next song starts with more. Only the sound: no phrase, no notes, and nothing that took its colour from the original. A filter or a level that was measured on somebody's recording stays in `out/remake/`; the library gets the instrument with a colour of its own. A remix of ours, while it is private, does use the approved sound as it is ([remix-method.md](remix-method.md#limits)).

This step is new. It is not known yet how much it saves.

### 5. Write the score

`out/remake/ref-N/score.js`, a Walzer score of type `track` whose bar 1 is the first bar line of the song, and `rows.json`, which says in which row each component goes ([format](../src/remake.mjs)). Every sound comes from the palette; if the score needs another one, it goes through step 4 first. In this order:

1. **The core sound** in every bar of the list of step 3, with its cuts and its pulse.
2. **The low end.** Whether the bass is silent when the kick sounds, or is cut by it; whether it is one bass or two; where it stops. Leave the low end to it: chords and lines have a high-pass.
3. **The drums,** one pattern for each stretch that `look` prints. A rise can be an engine of two drums that take turns, and not a kick. Few claps.
4. **The chords and the lines,** which make room for the core: in `ref-1` they are 11 dB under it over 700 Hz when it plays.
5. **The voice,** as a synth in a row of its own, with its phrases tied until the level falls. The second voice is another row.
   If the original voice **talks**, it has no tune to copy: write `"voice": "spoken"` in `rows.json`. Its rows show when it talks, without notes, and what is ours in the voice row, a choir for example, is "Voices behind", which stays on and in the mix.
6. **The ends:** tails, what grows before a drop, what is taken away, the last bar.

Then `node scripts/remake.mjs render ref-N`, and `$PY scripts/remake.py voices ref-N` for the two voices of the original.
With names, `render` writes only those components, and **the mix stays the old one**, which is what the page plays. Render without names before the page.

**Limits of the score that were found by failing:**

| What | Limit |
| --- | --- |
| `// @stems` | Only `drums`, `bass` and `melody`, and each component in one of them |
| `// @sections` | Only `intro`, `build`, `drop`, `break` and `outro`, each with its bars, `drop 4-12`, with no hole between them; bars from 0 |
| `@` in a pattern | Up to 256 |
| `.duck()` | Up to 0.9 |
| `.late(n)` | Counts bars of the song, also in a pattern made slower with `.slow()`, before or after it |
| `.during()` | One outside wins over one inside. For a layer of a stack that plays only in some bars, use a gain of 0 in the others |

**Audio of `vowel.py` in the song.** A score cannot play it.

1. In the score, the component that it takes the place of keeps its notes: the page draws them.
2. `render` everything.
3. Write the sung line as one WAV that starts at our bar 1, and `$PY scripts/remake.py put ref-N hook sung.wav`. It takes the place of the component and makes the mix again, only where that part changed. What the score had rendered stays in `parts-rendered/`.
4. After each `render` that writes that component again, `put` again.

### 6. Check it against the song

`$PY scripts/remake.py check ref-N`. Each list has the biggest first:

| List | What it finds | What it does not |
| --- | --- | --- |
| Sounds missing, or only in ours | Notes that the other one does not have, with every bar where it happens; some slides | Whether the sound is the same. A wrong synth with the right notes passes |
| Who comes in first | The sixteenth in which each group enters | An entry inside a group. Read what `look` prints for each section too |
| Silence where the other sounds | Tails, long holes, something that nobody sings | A phrase cut in short pieces |
| Strokes of the drums | Another pattern, by low, middle and high | Which drum it is |
| Level of each row | A row too loud or too bright. Our rows are split in another way, so many of its lines are nothing | Whether the row had what it should |
| Rows that are empty in ours | Every row with sound in the song and none in ours, and where that sound may be | A line that is soft under others in its own row: that is `under` |
| The mix, by section | Balance of the bands, and width | |

- Go through all of them once. For each line: mend it, or write in one sentence why it does not matter. They are hundreds, and a sound in the wrong row makes several.
- **An empty row is never "a matter of rows" in silence.** Mend it, or tell the owner when the page is sent. In `ref-7` the check said it, it was put aside, and it was the first thing that the owner saw.
- When something is mended, look for it in every bar that the line names and in what `again` lists, and mend them together.
- Then `picture` for each section, by row, the song on top and ours below. **Two pictures that do not look alike are a fault even if no list names it.**
- **Compare row against row, not from the mix.** One answer to the owner was the wrong way round for that.

### 7. Make the page, and try it

`node scripts/remake.mjs page ref-N` writes `out/remake/ref-N.html`: "Original" and "Remade", the same rows, the same bar. Under 20 MB, or the file pane of the app does not open it (`--cut 0.95`).

- Open a copy, change version, use the solo of each row, and look for errors in the console. Do not touch the tab in which the owner is listening.
- Switch off a row in bars where it is silent: nothing may go down. The owner heard that once as a voice that took the body of the song with it.
- If the owner has already heard a page of this song, compare the data of both: only what was meant to change may differ.
- If it says that some component is newer than the mix, stop: the page would play the old one.
- "Voice on synth" starts switched off when the original voice is there, and the mix of "Remade" is without it. Switch it on to compare both: from then on the page plays the parts, in mono.
- **One page for each song, always the same file.** Not a page for each trial.

### 8. Let the owner listen

Say which bars to compare first and what is known to be different, in plain words, with every row that is empty in ours. Never that it sounds good, nor that it is close because a number is.

- Every thing that they say is written in their words, with its bar, before touching anything. If it is a sound and not a bar, ask of it question 4: where else does it come back?
- What they approve is closed: keep a copy of `parts/`, and after each change run
  `$PY scripts/remake.py keep ref-N COPY --bars 10-11,36-51`. Render only the component that changed.
- Count the rounds.

### 9. Take what it teaches

- **The taste of the song,** with the reader that exists: `scripts/study.py read`, and the skill `taste-and-style`. There is no second one.
- **The entry in the index** of `0xisai`, with the form of the three examples in [song-cards.md](song-cards.md): how the bass, the drums, the chords, the lines, the voices, the rises and the drops are made, the sound that it is built on, its palette in words and without audio, what was hard, what the owner likes in their words, and what of it we could use. Style and ways of working only.

## If the owner asks for a remix after it

A remix is another work, with its own score. It has a method of its own, from the ones made so far: [remix-method.md](remix-method.md). It uses the separated voice, so it is private too ([decisions.md](decisions.md)).

## Before the owner hears the first version

All of these, or the reason why not, in writing:

- [ ] Every bar of the voice row has a voice, or is marked as not voice.
- [ ] What holds in the voice row where nobody sings was made, or there is a reason to say that it is a leak.
- [ ] Every picture of `look` was opened, and each section has its list of sounds.
- [ ] Every line was looked for before the bar where it comes in, with `under` and in the picture.
- [ ] The core sound has its list of bars from `again`, and ours plays it in all of them, with its slides.
- [ ] The palette has a line for each role, each sound was tried alone before its notes, and "Missing" is filled in.
- [ ] The owner heard the core sound alone, in one bar, and said yes.
- [ ] No row is silent where the original sounds, or it is in the message to the owner. Nothing of ours sounds alone.
- [ ] Every bar where a section starts was compared by sixteenths: who comes in first.
- [ ] Every tail and every last bar was compared: what rings, for how long.
- [ ] The pattern of the drums is the same in each stretch, above all in the rises.
- [ ] Every sound that slides is a curve; every phrase that is tied has no holes.
- [ ] No sound plays twice: the voice row, our lines and our synth of the voice were compared with each other.
- [ ] Each gesture that repeats was compared in every bar where it comes back, and not only in the first.
- [ ] The bar before each drop has its low body.
- [ ] Level and brightness, row against row.
- [ ] Silences and transitions compared **sixteenth by sixteenth**, not by section. In `ref-9` a burst of noise and a rising note of a quarter of a second were missing before a block, and the owner heard it. In the stops, our held notes went on: `during` stops the new notes and not those already held.
- [ ] The main line compared **where there is a voice over it**, at its own notes, on each stroke and between strokes. In `ref-9` the total level was right, and each stroke stood 7 to 14 dB over what is between them; in the song, 1 to 3.
- [ ] The main sound compared **one kind of note at a time**, every few milliseconds: how it starts, how late, how it changes, where it is cut and how it comes back after the kick. In `ref-11` and `ref-12` the average of the bar was within 2 or 3 dB and the owner still heard it wrong.
- [ ] Hits looked for outside the drums row too: one that is on the grid in every bar is a drum (`ref-12`).
- [ ] The original voice is in "Remade", also when it talks.
- [ ] Each line of `check` is mended or has its reason.
- [ ] The mix was made after the last change of a sound.
- [ ] The page was opened and tried, and it is under 20 MB.

## What one attempt can reach

With the three songs that we have, and no more than that:

- **It can be right the first time:** tempo, bars, sections, the notes of the bass and most chords, the pattern of the drums, who is silent and when, the tails, the levels. `ref-5`, whose drop lives on its notes, was nearly there in its first version.
- **It gets better with this method,** and still can fail: the core sound in all its bars, two instruments in one line, things in the wrong row.
- **It still needs the owner's ear:** if a sound is *that* sound. Which of all the parts is the body of the song. Slides that are short or covered. Whether a difference matters. On the first versions of the three songs, the scripts missed 5 of their 19 corrections, and pointed only vaguely at 3.

So the aim for the next song is not zero rounds. It is that the first round is about colour and taste, and not about something missing.

## The scripts

| Script | What for |
| --- | --- |
| `scripts/remake.mjs` with `src/remake.mjs` | `start`, `render`, `page` |
| `scripts/remake.py` | `look`, `again`, `under`, `voices`, `bands`, `put`, `check`, `picture`, `keep` |
| `scripts/vowel.py` | A vowel of an invented singer that follows a curve; the strength of its harmonics, note by note |

Their tests are `tests/remake.test.mjs` and `tests/test_remake.py`: small signals whose answer is known, one for each kind of fault that a check says it finds.

The three songs were made with some 40 other files, in `out/remake/tools/`, which are not in git. What happened to them:

- **Now general:** the page, the parts, the two voices, the pictures, the comparison by bars, the search by waveform, the vowel.
- **Repeated or for one use,** and not needed: some 25 that measured one thing of one bar, or were older versions of the ones above.
- **Of one song, and they stay there:** the voice of `ref-1` with its phrases, and the engine of its rise. The engine is two tuned drums with a noise in front. If another song asks for one, it is worth making general then, with two cases and not one.

The three vowels of `vowel.py` are in `.engines/voices` of the main checkout, on this machine only. They were cut from the singing trials, and `library/voices.json` says from where.
