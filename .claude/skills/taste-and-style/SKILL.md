---
name: taste-and-style
description: Learn the taste and the style of one to three reference songs and practise them with short sketches in Walzer. Use when the owner gives a song as a reference, asks to practise, asks for something "with this vibe", or wants the taste or the style of a song studied.
---

# Taste and style

Taste is what the owner likes and why. Style is how the music is built. The numbers are a floor: only the owner's ear decides.

Speak Mexican Spanish with the owner, short and plain. Before each command: `. .engines/env.sh`, and use `.engines/demucs/venv/bin/python`.
In a worktree, both are in the main checkout. Everything here runs on the CPU.

## Limits

- Never store or reproduce a melody, a chord sequence, a lyric or a sound of a reference. Never imitate an artist or a voice.
- Titles and artists stay out of files, commits, messages to other sessions and web searches. Copy each song to `references/ref-N.mp3` and call it that.
- One group for each kind of music. Never put a bright song and a dark one in the same group.
- Never write that something sounds good. Send the file.

## One round

1. **Ask for one sentence** for each song: what they like most in it. Offer two or three plain options if they do not know. A song without a sentence is a weaker input: say so.
2. **Study.** `scripts/study.py read --group NAME references/ref-N.mp3 --likes "their words"`.
   Read what the brief says about the file. If it is weak, tell the owner in one line what is wrong and which file would fix it, and go on.
3. **Look closely**, because the numbers are not enough. Make a spectrogram
   (`ffmpeg -i X -lavfi showspectrumpic=s=1500x420:fscale=log:start=30:stop=16000 X.png`), open it, and answer the questions at the end of the brief.
   Write the answers as judgement, not as facts. The first one, which part carries the tune, is never measured: in ref-5 it was a voice, no number said so, and it was what decided.
4. **Commit.** The brief pushes the three traits that are furthest from what we usually write. With `--on 2`, those of the second song of the group. If the owner's sentence points to others, choose them with
   `--push 2 5 6`: their sentence wins over the ranking. Two or three traits, never more, and the list of what must not appear.
5. **Write** two sketches of 15 to 30 s in `scores/practice/round-N-a.js` and `-b.js`, with the same idea: one safe (the values of the references) and one
   bold (past them). Write new notes. Register new sounds with `scripts/register-sounds.mjs`, then `sm render` and `sm check`.
6. **Compare before showing.** `scripts/study.py check out/practice/round-N-a/audio.wav --group NAME`, with `--quick` while you change things
   and whole at the end. Look at its spectrogram too: the numbers missed a filter that opened in steps. If a pushed trait is MISSING or a line is TOO CLOSE, fix it
   and check again. Listen to who leads: compare the level of the lead with that of the chords, since a sketch can be near the reference with nobody in front. Then every other part, in the drop too: play it alone in `sm view` and find it again in the mix. One that cannot be heard is raised or taken out. Keep the number of the FIRST attempt: it is the one that says whether we improve.
7. **Show both in the viewer**, in one page, with the MP3s as well: `sm view "Uno=FILE" "Dos=FILE" --out PAGE.html` changes between them at the same moment and the same loudness. Never more than two, under names that do not say which
   is which, drawn at random. The page holds the title and the file name of each score, so make it from copies whose title and file name are the blind name. A page over 30 MB does not reach the phone. One over 20 MB does not open in the file pane of the app, and `sm view` says so when it cannot make it smaller:
   serve a folder with only that page on 127.0.0.1 and open it in the Browser pane, or the owner sees "Preview isn't available".
   Tell them that it is blind, and keep the key out of git and out of the conversation until they choose. Then stop and wait.
   They can click a hit and paste it: `name · component · time · bar, beat`. That is the best form of a verdict, so keep it as it comes.
8. **Write down the round** with `scripts/study.py round`, before sending, and with `--number N` when they answer: their verdict in their own words, and one lesson that comes only from what they said.
   If they gave no reason, there is no lesson: leave it empty, or ask one short question.
   What you measured or think goes in `--judged`, never in the lesson.

## After the verdict

- **Rejected with no reason:** two versions of one idea were not enough to say why. Send three ideas that are far apart, 30 s each, once. This is the only time with more than two.
- **Chosen:** 30 s, then about 95 s, then the whole song, with a verdict at each step.
- **They name a moment:** build the rest around it.
- **It becomes a full song for the profile:** its score and the steps to make it again go to the repository `0xisai`, not here. Agree on it first with the session that keeps that profile.
  Before asking for the verdict, compare it with the songs that the profile already has, above all with those of the same reference: two uploads must not be nearly the same.
  Here stay the tool, the practice log and the short sketches. What an approved full song taught goes in `docs/song-lessons.md`; the log links to it and does not repeat it.

## Two songs that feel like one

`scripts/study.py family --group NAME a.mp3 b.mp3` sorts the traits into signature (they share it and other songs do not), genre (any song does it) and free (they differ).
A sister song keeps the signature and gets a new melody, new chords and new words. Write one only if the owner asks. It is a hint and not proof: with real songs it is not proven, and it does not read a voice. Find by ear what ties them, and start from the words of the owner.

Read the lessons before starting: `scripts/study.py log`. Method, tests and what is not proven: `docs/taste.md`.
