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
   Write the answers as judgement, not as facts.
4. **Commit.** The brief pushes the three traits that are furthest from what we usually write. With `--on 2`, those of the second song of the group. If the owner's sentence points to others, choose them with
   `--push 2 5 6`: their sentence wins over the ranking. Two or three traits, never more, and the list of what must not appear.
5. **Write** two sketches of 15 to 30 s in `scores/practice/round-N-a.js` and `-b.js`, with the same idea: one safe (the values of the references) and one
   bold (past them). Write new notes. Register new sounds with `scripts/register-sounds.mjs`, then `sm render` and `sm check`.
6. **Compare before showing.** `scripts/study.py check out/practice/round-N-a/audio.wav --group NAME`, with `--quick` while you change things
   and whole at the end. Look at its spectrogram too: the numbers missed a filter that opened in steps. If a pushed trait is MISSING or a line is TOO CLOSE, fix it
   and check again. Keep the number of the FIRST attempt: it is the one that says whether we improve.
7. **Send both** as MP3 at the same loudness, never more than two, under names that do not say which is which, drawn at random. Tell them that it is blind, and
   keep the key out of git and out of the conversation until they choose. Then stop and wait.
8. **Write down the round** with `scripts/study.py round`, before sending, and with `--number N` when they answer: their verdict in their own words, and one lesson that comes only from what they said.
   If they gave no reason, there is no lesson: leave it empty, or ask one short question.

Read the lessons before starting: `scripts/study.py log`. Method, tests and what is not proven: `docs/taste.md`.
