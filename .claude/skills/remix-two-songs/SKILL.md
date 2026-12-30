---
name: remix-two-songs
description: Make a remix of our own from two songs, an original and somebody else's remix of it. First the taste and the sound library of both, then the two remakes, and only when the owner says that they are right, ideas for the new one. Use when the owner gives an original and a remix and wants a third version, ours, or a better remix.
---

# Remix from two songs

An original and a remix of it come in. A third version comes out, ours, with the original voice.
A third song may come in only for its voice or its way of working, as in remix 2. It is remade whole too.
The order is the owner's: "primero definimos el taste y la librería de la canción. y despues rehacemos las refs. hasta que esten bien podemos empezar a proponer ideas de lo nuevo".

This file says the order, the gates and when to stop. Read the two recipes whole before starting: [remake-method.md](../../../docs/remake-method.md) for each song, and [remix-method.md](../../../docs/remix-method.md) for ours.

The remakes come first for a reason, also the owner's: "PARA ESO PRIMERO SE AFINAN LAS REFS. PARA PODER TOMAR LO QUE NOS SIRVE DE AHÍ". **The sounds that they approve in the remakes are what ours is built with.**

**A draft, not proven.** No remix has been made with it from the start, and the taste was never written first. Say so if they ask, and count the rounds.

It is made of three remixes. In this file, (1), (2) and (3) say from which one each thing comes:

| | Songs | Rounds of the remakes | Rounds of ours | What decided it |
| --- | --- | --- | --- | --- |
| 1, approved | `ref-6`, original, and `ref-7`, remix | 0 and 1 | 4 | One phrase, whole and nearly alone, and then its words cut as rhythm |
| 2, approved | `ref-8` and `ref-9`, one narrated song in two languages, and `ref-10` | 3 for the pair; the third was right in the first | 8 | The narration, a sung line as the hook, and drops that share a tune |
| 3, open | `ref-11`, original, and `ref-12`, remix | 5 and 3 | 5 so far, none chosen | Not known yet. They love the strings and the voice |

Speak Mexican Spanish with the owner, short and plain. They judge by ear, and you cannot hear: say what you measured, and never that it sounds good.

## Limits

- Those of the skill `remake-a-song`: the songs are `ref-N`, everything stays in `out/remake/`, no titles or artists in files, commits, messages or searches, one heavy command at a time, and ask before installing, downloading or pushing.
- In ours, **the voice is the only recording that comes from the songs.** No melody, chord sequence, sample or other separated part, of either one. The sounds that **we** made for the remakes do come in, with other notes and another rhythm.
- It is private until there is written permission. Say it at the start. If the original is itself a cover, those who wrote it are other people.

## The three gates

| Phase | Ends when | Until then |
| --- | --- | --- |
| 1. Voice, taste and library | The words of the voice are written and checked, `taste.md` and the two `palette.md` too, and the owner has heard the core sound of each song | No score |
| 2. The two remakes | The owner says that **both** are right, and `sounds.md` lists what they approved | No idea, sketch or concept of ours, not even in words |
| 3. Ours | The owner chooses | Nothing is grown into a whole song |

A gate opens only with their words. Silence, or a check that passes, does not open it: ask for each page by its name. If they are away at gate 1, go on to the remakes and say that the core sound is not confirmed. **Gate 2 is never skipped:** in two remixes the sketches went first, and both times the owner stopped it.

## Phase 1. The voice, the taste and the library

1. Copy both files to `references/ref-N.mp3`, and take them apart (steps 1 to 3 of the remake method).
2. Ask, together and once: what they like of each version, which sound is its body and in which second, and which phrase of the voice cannot be missing. Go on while they answer.
3. **The words of the voice, before cutting anything.** The owner calls it fundamental: "de las cosas fundamentales es sacar el transcript para entender lo que dice la voz y no cortar palabras por equivocación". In (3) one phrase was cut in five by its loudness, without knowing the words: for four rounds its last word was missing wherever that piece was used, and one join fell inside a word. The owner marked five joins to the beat.
   - A transcription of the separated voice, with the start and the end of each word. Then **read it whole, and write what each phrase says.**
   - Check it against the audio. Its times were wrong by seconds around silences (2), and it did not read a sung line at all (2). Where it is in doubt, do not guess: ask the owner what the voice says.
   - Mark the real silences: they are the only places for an edge.
   - It is somebody else's lyric. It stays in `out/remake/`, never in git, in a commit or in a message to another session.
4. **The taste.** `scripts/study.py read --group NAME` with both, and their words in `--likes`. Then `out/remake/taste.md`:
   - what they like, in their words, and what they have not said;
   - what both versions keep: that is the song;
   - what the remix changed, by bars: what leads the drop, how it is announced, bass, drums, chords, voice, how the last drop grows;
   - our reading, marked as ours.
5. **The library.** One `palette.md` for each song (step 4 of the remake method): each role, what it does, our sound for it, what is missing. `npx sm like` first; if nothing is close, make it now. They allow it: "si es necesario inventa nuevos assets".
   Look also for what plays **behind the voice**, in its own row: in (2) a choir held for the whole song was taken for a leak, and the owner heard that it was missing as soon as the core sound was sent.
6. **Stop.** Send the core sound of each song, original and ours, in its page. Measure it by one kind of note at a time: how it starts, how it changes, where it is cut. In `ref-11` and `ref-12` the average of the bar was already close, and the owner still heard the wrong sound.

## Phase 2. The two remakes

Follow the skill `remake-a-song` from its step 5, with each song in its own page.

- The sound that leads the drop gets a round of its own. In `ref-11` it took three of the five.
- **The original voice is always in "Remade",** also when it is spoken (2): "porque en las remade no hay voz original?".
- Look for what an average by section hides, because the owner hears it: a transition of a quarter of a second, a silence where our held notes go on, and the main line too loud **under the voice** (2); a line that is already there, very soft, eight bars before it comes in (1); how each note starts, and how late (3).
- Their words are exact descriptions: "cuerdas vibrantes", "chasquido". Look in the measures for that word.
- After each round write their words, the bar, what was wrong, what mended it, and the lesson.
- **Stop.** Ask for both by name, in one line: is `ref-A` right, is `ref-B` right? When they say yes, keep the audio and do not touch them again.
- **Then write `out/remake/sounds.md`,** the approved sounds of both songs, the ones that they praised first. For each one: their words, the code that makes it, its register, how dense it is, how much it moves, its level against the kick, and if any curve in it was measured on the recording. It is what phase 3 starts from.

## Phase 3. Ours

Only now. The steps are in the remix method; these are the decisions.

**No first sketch has been chosen whole, in three remixes,** and what we recommended was rejected once (2). So make them short, and listen for the one thing that they single out. That is how the two approved ones were found: a mix of both sketches (1); the intro of one, and the intro and the drop of the other (2).

1. **Read `taste.md` again with what they said during the remakes.** The sound that they praised most is the centre of the first sketches, **and it is that very sound, not another one like it.** Remix 3 began with concepts instead: five sketches, and none was chosen. Then came three with new strings, made from zero, and the verdict was "No escuché ninguna cuerda", and "y las cuerdas de ref-11? esas no sirven o que". In (2), after a first one was rejected, they asked to start from the taste of the remix that they had already approved, and both sketches gave something that stayed.
2. **Fix what is fixed,** and write it: the phrases of the voice, what they singled out, and **the voice at its own speed. Never slower.**
3. **The library of ours is `sounds.md`,** playing a tune of our own. Invent a sound only for what is missing there.
   Some approved sounds follow curves measured on the recording, with no audio of it. They are for the private sketches; **if they can stay in something that is published is not decided.** Tell the owner which ones they are, and ask before publishing.
4. **Two or three sketches of about 30 s,** in one page, far from each other but with that centre in all of them. Say which one you would choose and why.
5. **Before sending,** compare tune, bass and the top note of held chords with both references, without the voice, and go through the list of step 8 of the remix method.
   Read the words of each take in the finished mix against the transcript: the first and the last word of every phrase are there and whole.
   Compare the sound that leads with the approved one, in register, density and movement. In (3) its level was right, and it was not recognised: it played higher, with long holes, and moved less.
6. **When they answer:** what they single out is fixed, and the rest is open. Rejected without a reason: do not mend it, make others.
7. **If they like a part but not how it is done,** change only that and send three ways of doing it. In (2) it was the play with the voice over one drop: "ahora los 3 estan bien", and the next version used the three.
8. When they choose, **grow it by steps,** each one heard: 98 s and then the whole song in (1); 1:36, 1:56, 2:51, 3:19 and 3:31 in (2). After each step compare the approved bars again, part by part.

### The voice

- **The phrase that matters goes whole, almost alone, before the drop.** Then whole again, and then its syllables as rhythm, with holes. It is what they liked most in (1), and it worked again in (2).
- **It goes in as whole takes, with its edges in real silences.** One take is not made of pieces joined again.
- Cut only on purpose, as rhythm, with the words in front of you and never to make a phrase fit. Cut exactly where a syllable starts, end before the next cut, and let the last one die away. They heard 44 ms of overlap (1), and starts 40 ms late went with a play that did not work (2).
- **Sung syllables hold in a drop. Spoken words tire:** in (2) all of them went out, one round after another.
- One speaker at a time. Voices from different recordings get one tone, one loudness and one room **before** anything else (2).
- A phrase that leads to a drop does not close one (2).
- With a narration: it starts where its idea starts, with some bars of music before it, and it can be long. They asked for more in two places; before the first drop it went from 18 to 38 s.

### The drops

- **They are a family, and each one does something else.** In (1) the first opens slowly, the second is heavy and broken, and the last joins both. In (2) the last has a tune of ours and no voice, and the first had to be made again with a hint of that tune: before, "ya no cabe en la canción".
- The play with the voice is not for all of them (2).
- Do not wait long inside a drop: one with eight heavy bars before the cut syllables did not work, "no termina de cuajar", and with four it stayed (2).
- The lows leave 3 to 8 bars before. **Never a dry silence:** something goes on under the last words, a chord, a rise or a tail (2), or the voice itself (1).
- The last drop measures louder than the first: 1 dB in (1). In (2) each one grows a little, and the end of the last is the loudest.

**A rule of ours that takes away something they love is told to them, and not kept in silence.** In (3) the approved strings were left out by a rule that nobody had asked them about.

**What they have not decided is theirs:** the phrase, the feeling, which sketch, when it is finished, and if it is published.

## At the end

- Add to `docs/remix-method.md` what it taught, as its last section says, without names, lyrics or notes. Correct this file where the order or a gate did not work.
- The song, its score and its log go to the private repository `0xisai`. Agree with the session that keeps that profile, and ask before pushing.
- Keep the separate sounds, the places of the voice and the score of the final version until its video is approved: the drawings start on them.
- Tell the owner how many rounds each phase took.
