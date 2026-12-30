---
name: remix-two-songs
description: Make a remix of our own from two songs, an original and somebody else's remix of it. First the taste and the sound library of both, then the two remakes, and only when the owner says that they are right, ideas for the new one. Use when the owner gives an original and a remix and wants a third version, ours, or a better remix.
---

# Remix from two songs

An original and a remix of it come in. A third version comes out, ours, with the original voice.
The order is the owner's: "primero definimos el taste y la librería de la canción. y despues rehacemos las refs. hasta que esten bien podemos empezar a proponer ideas de lo nuevo".

This file says the order, the gates and when to stop. Read the two recipes whole before starting: [remake-method.md](../../../docs/remake-method.md) for each song, and [remix-method.md](../../../docs/remix-method.md) for ours.

**A draft, not proven.** No remix has been made with it from the start. Phases 1 and 2 come from remakes that the owner approved, but the taste was never written first. Phase 3 comes from two approved remixes and one still open. Say so if they ask, and count the rounds.

Speak Mexican Spanish with the owner, short and plain. They judge by ear, and you cannot hear: say what you measured, and never that it sounds good.

## Limits

- Those of the skill `remake-a-song`: the songs are `ref-N`, everything stays in `out/remake/`, no titles or artists in files, commits, messages or searches, one heavy command at a time, and ask before installing, downloading or pushing.
- In ours, **only the voice comes from the original.** No melody, chord sequence, sample or other separated part, of either song.
- It is private until there is written permission. Say it at the start. If the original is itself a cover, those who wrote it are other people.

## The three gates

| Phase | Ends when | Until then |
| --- | --- | --- |
| 1. Taste and library | `taste.md` and the two `palette.md` are written, and the owner has heard the core sound of each song | No score |
| 2. The two remakes | The owner says that **both** are right | No idea, sketch or concept of ours, not even in words |
| 3. Ours | The owner chooses | Nothing is grown into a whole song |

A gate opens only with their words. Silence, or a check that passes, does not open it: ask for each page by its name. If they are away at gate 1, go on to the remakes and say that the core sound is not confirmed. **Gate 2 is never skipped:** in two remixes the sketches went first, and both times the owner stopped it.

## Phase 1. The taste and the library

1. Copy both files to `references/ref-N.mp3`, and take them apart (steps 1 to 3 of the remake method).
2. Ask, together and once: what they like of each version, which sound is its body and in which second, and which phrase of the voice cannot be missing. Go on while they answer.
3. **The taste.** `scripts/study.py read --group NAME` with both, and their words in `--likes`. Then `out/remake/taste.md`:
   - what they like, in their words, and what they have not said;
   - what both versions keep: that is the song;
   - what the remix changed, by bars: what leads the drop, how it is announced, bass, drums, chords, voice, how the last drop grows;
   - our reading, marked as ours.
4. **The library.** One `palette.md` for each song (step 4 of the remake method): each role, what it does, our sound for it, what is missing. `npx sm like` first; if nothing is close, make it now. They allow it: "si es necesario inventa nuevos assets".
5. **Stop.** Send the core sound of each song, original and ours, in its page. Measure it by one kind of note at a time: how it starts, how it changes, where it is cut. In `ref-11` and `ref-12` the average of the bar was already close, and the owner still heard the wrong sound.

## Phase 2. The two remakes

Follow the skill `remake-a-song` from its step 5, with each song in its own page.

- The sound that leads the drop gets a round of its own. In `ref-11` it took three of the five.
- Their words are exact descriptions: "cuerdas vibrantes", "chasquido". Look in the measures for that word.
- After each round write their words, the bar, what was wrong, what mended it, and the lesson.
- **Stop.** Ask for both by name, in one line: is `ref-A` right, is `ref-B` right? When they say yes, keep the audio and do not touch them again.

## Phase 3. Ours

Only now. The steps are in the remix method; these are the decisions.

1. **Read `taste.md` again with what they said during the remakes.** The sound that they praised most is the centre of the first sketches. Remix 3 began with concepts instead: five sketches, and none was chosen.
2. **Fix what is fixed,** and write it: the phrases of the voice, what they singled out, and **the voice at its own speed. Never slower.**
3. **A library for ours,** with new sounds where the idea asks for them. A sound that follows curves measured on a recording is only for the remake: make another one with the idea and with numbers of our own.
4. **Two or three sketches of about 30 s,** in one page, far from each other but with that centre in all of them. Say which one you would choose and why.
5. **Before sending,** compare tune, bass and the top note of held chords with both references, without the voice, and go through the list of step 8 of the remix method.
6. **When they answer:** what they single out is fixed, and the rest is open. Rejected without a reason: do not mend it, make others.
7. When they choose, grow the whole song around it, and compare the approved bars again.

**What they have not decided is theirs:** the phrase, the feeling, which sketch, when it is finished, and if it is published.

## At the end

- Add to `docs/remix-method.md` what it taught, as its last section says, without names, lyrics or notes. Correct this file where the order or a gate did not work.
- The song, its score and its log go to the private repository `0xisai`. Agree with the session that keeps that profile, and ask before pushing.
- Tell the owner how many rounds each phase took.
