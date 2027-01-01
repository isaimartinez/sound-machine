---
name: remake-a-song
description: Take a finished song apart, make it again with our own sounds beside the original, and write down its taste and how it is made. Use when the owner gives an MP3 and asks to remake it, to understand how it is made, to analyse an artist, or to add a song to the index of artists.
---

# Remake a song

One MP3 comes in. Four things come out: the song in parts, one page with "Original" and "Remade", its taste, and its entry in the index of `0xisai`.
The recipe is `docs/remake-method.md`: **read it whole before starting**, and follow its steps in order. This file is what to decide and when to stop. Why each step exists is in `docs/remake-record.md`.

Speak Mexican Spanish with the owner, short and plain. They judge by ear, and you cannot hear: say what you measured and that you measured it.

**Not proven yet.** It was written from three songs, and tried with two: one needed one correction, and the other none ("esta decente"). Say so if they ask, and count the rounds of corrections of every new one.

## Limits

- Private study. The remake copies a melody and chords, so everything stays in `out/remake/`. Never in git, never published, and its notes are never a base for a song of ours. The sounds that we made for it, and the owner approved, are what a remix of ours is built with: see `remix-two-songs`.
- Titles and artists go only in the private page and in the index of `0xisai`. In files, commits, messages to other sessions and web searches it is `ref-N`.
- Every sound of the remake is ours. No sample of the song. No imitation of a real voice: `scripts/vowel.py` sings with takes of voices that we invented.
- Do not look for songs or download them. The owner gives the file. If it is weak, say it in one line and go on.
- Ask before installing or downloading, and before each push. Never write that something sounds good.
- One heavy command at a time. Under 15 GB of free disk, stop and say so.

## Start

1. Copy the file to `references/ref-N.mp3`, with the next free number. Is it already in the index? Then say so and ask what they want from it.
2. **Ask two things, together:** what they like most of the song, in one sentence; and which sound is the body of it for them, and in which second it is clearest.
   The second answer is worth more than any measure. If they do not know, go on and ask it again at the stop below.
3. Put the steps of the method on the task list.

## The work

| Step of the method | Command | You decide |
| --- | --- | --- |
| 1. Apart | `npx sm apart`, `scripts/remake.mjs start` | In which bars of the voice row nobody sings |
| 2. Read it | `scripts/remake.py look`, `under` | Open every picture. One line for each section: every sound, and what it does. Then each line, before the bar where it seems to come in |
| 3. The core sound | `scripts/remake.py again ref-N BAR` | Which sound the song is built on, and the list of its bars |
| 4. The palette | `palette.md`; the library, `scripts/vowel.py` or a synth; `scripts/remake.py bands` | One sound of ours for each role, tried alone. The core first, and then **stop** |
| 5. The score | `score.js`, `rows.json`, `scripts/remake.mjs render`; `scripts/remake.py put` for sung audio | The order in which to write it: the core first |
| 6. The checks | `scripts/remake.py check`, `picture` | Each line: mend it, or one sentence why not |
| 7. The page | `scripts/remake.mjs page` | |

**Stop at step 4, when the core sound is made,** look at the `picture` of its whole phrase, and send that one bar, original and ours, in the page of the song. Go on when they say that it is that sound. It is the only stop before the first version, and it is there because the main line of one song was still wrong in the eighth round.
If they are away, go on with the rest and say clearly that this is not confirmed.

While you work, ask of every sound the five questions of the method: does it slide, is it one or two, who comes in first and was it there before, where does it come back, is it in its row.

**Before showing the first version,** go through "Before the owner hears the first version" in the method, line by line, and write what did not pass. Do not call it finished with a line in silence.
**In the message that goes with the page,** name every row that is empty in ours and not in the song. They will see it, and it can be a real fault.

## When the owner answers

- Write their words and the bar before touching anything.
- Look at the picture of that place, theirs and ours, **row against row**. If you cannot see what they hear, say so and ask for the second where it is clearest. Do not guess from the mix. **Do not answer that something is not there** before looking for it with `under`: once that answer was wrong and the owner was right.
- Look for the same thing in every bar where it comes back, and mend all of them in the same round.
- What they approved is closed: `scripts/remake.py keep` after each change, and render only what you touched.
- Everything goes in the same `out/remake/ref-N.html`. Never another page for a trial. Do not reload or click the tab in which they are listening.
- Add one line to the record of the song: round, their words, what was wrong, what fixed it. If a check could have found it, propose the check.

## The taste

With what exists, and nothing new: the skill `taste-and-style`, steps 1 to 3, and `scripts/study.py read --group NAME references/ref-N.mp3 --likes "their words"`.
What the remake taught goes with it as judgement and not as a measure.

## The index

One page for each artist in the repository `0xisai`, folder `learned/`, and one entry for each song. Its `README.md` has the limits, and [song-cards.md](../../../docs/song-cards.md) has three entries as examples. It has names, so it stays in that private repository.
Agree with the session that keeps that profile before writing, use your own worktree, commit there, and ask before pushing.

- **For the song:** bass, drums, chords, lines, voices, rises, drops; the sound that it is built on; its palette, in words; what was hard to make again; what the owner likes, in their words; what of it we could use.
- **For the artist:** only what repeats between their songs, and with how many songs it is said. With one song nothing repeats: say that.
- **Never:** a melody, a chord sequence, a lyric, separated audio, or the score of the remake.
- What the owner has not said is marked as our reading.

## If they want a remix of ours

If there are two songs, an original and a remix of it, use the skill `remix-two-songs` from the start. If not, read [remix-method.md](../../../docs/remix-method.md) whole, before separating anything: its first question, which phrase of the voice cannot be missing, is asked at the start. When the remix is approved, or stops, add what it taught there.

## At the end

Tell them, in Spanish and point by point: which bars to compare first, what did not pass, how many rounds it took, and what of the song we could use. Give the library the sounds that are worth keeping, with the limits of step 4. Then delete only the temporary files that you made, and keep `original/`, `palette.md`, `score.js`, `rows.json`, the page and the approved `parts/`.
