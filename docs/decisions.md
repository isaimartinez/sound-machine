# Decisions

## 1. Walzer from npm, pinned to exactly 0.2.0 (2026-12-27)

All use of Walzer lives in `src/engines/walzer.mjs`. The npm package does **not** include the WAV
export command: `scripts/render.ts` is only in the Walzer repository. The package does ship the
compiler and the WASM engine, so our module drives the engine directly.

The Walzer repository has already moved past 0.2.0 with a different score format (`orbits` became
`buses`, `cps` became `bpm`, parameters were renamed). Never mix files from the two. Its public
docs describe the newer version.

## 2. Only cleared recordings (2026-12-27)

The engine module refuses any recording whose licence is not CC0, MIT or Unlicense. The URL and
SHA-256 of every recording used go into the render report. The full `assets.json` registry, with
authors, came with phase 1 (see 6).

## 3. No real voices (2026-12-27)

Walzer bundles CC0 syllables from a real singer (`voxAh`, `voxOh`, …). The sketches do not use them.

## 4. Phase 0 compares two engines (2026-12-27)

The owner changed phase 0: the same three sketches are also made with ACE Music v1 Flash
(instrumental, 30 s, same tempo and key, fixed seed) and judged blind as files A to F.
SheetSage2 and YuE2 must not be installed: their weights are CC BY-NC 4.0.

Weights licence, read in full on 2026-12-27 (ACE Music v1 Flash Community License Agreement,
model revision `24af681c6be59f85cca8213a898de2e0b854ea04`). In our words, not legal advice:

- Running the model means accepting the agreement.
- Commercial use is allowed. Above USD 500,000 of yearly gross revenue, affiliates included, the
  licensor must be told within 30 days and a separate licence is needed after 90 days.
- The licensor claims no rights in the audio, gives no warranty, and the user answers for any
  infringement and indemnifies the licensor.
- Outputs must not train or improve other AI models. No imitation of real singers or artists.
- A service whose main purpose is generating music needs a separate licence.
- A product that uses the model and is available to others must show "ACE Music" linked to
  https://acemusic.ai, in its README and its help output too. Audio files do not need it.

Download on Apple silicon: `lm-mlx-4bit`, `drafter`, `dit` and `decoder`, about 10.9 GB. Nothing is
installed until the owner agrees.

## 5. Lyria 4 joins the blind test as G and H, for testing only (2026-12-27)

The owner makes two songs by hand on the Google Flow Music website, with the free plan: melodic house
(120 bpm, F# minor) and tribal electronic (124 bpm, D minor). No API and no keys.
`scripts/import_test.py` measures them and packs them like files A to F. Which one is G and which is H
is random, but the owner has heard both while making them, so **G and H are not really blind**.

**The rule: a narrow win for G or H still means Walzer or ACE Music.** The owner decides what is narrow.
Even a clear win does not clear the songs for a video; that needs the licence question settled first.

Why test only: Google does not say that songs from the free plan may be used commercially. What its
public pages said on 2026-12-27, in our words, not legal advice:

- The help pages of the paid Google AI plans list commercial use rights among their Flow Music
  benefits, without defining them: [Plus](https://support.google.com/googleone/answer/16882689?hl=en),
  [Pro](https://support.google.com/googleone/answer/14534406?hl=en) and
  [Ultra](https://support.google.com/googleone/answer/16286513?hl=en). They say nothing about the free plan.
- The [Flow Music pricing page](https://www.flowmusic.app/pricing) and the
  [Lyria 4 page](https://www.flowmusic.app/how-it-works/lyria) never mention commercial use, for any plan.
  They offer the free plan unlimited downloads, which is not a licence.
- [Google's terms](https://policies.google.com/terms) (in force since 30 July 2026; Flow Music's own terms
  link leads there) make no claim of ownership over what its services generate. They neither allow nor
  forbid selling it, and Flow Music leaves the user responsible for other people's rights.
- The same terms forbid using the output to develop AI models, and passing it off as made by a human.

So the free plan is **unclear**: not forbidden, but not granted, and listed as a benefit only of the
paid plans. We found no page that says whether paying later covers songs made before.

How the block works: `assets.json` lists each original and each file cut from it by SHA-256, as
"solo prueba, licencia comercial sin confirmar" (test only, commercial licence not confirmed).
`exportFinal()` in `src/licenses.mjs` refuses those, whatever their name, and also anything that is not
listed, such as a converted copy or a mix. What it cannot do:

- It guards only code in this repository that calls it. `sm render` does, since phase 1 (see 6).
- `content-machine` is another repository and knows nothing of this. Nor does anything stop a person from
  copying a file by hand.
- It trusts the list. Whoever lists a mix as `final` must first check everything that went into it.

## 6. One gate for every export (2026-12-27)

`exportFinal()` in `src/licenses.mjs` is the only code that writes a finished folder. It checks the bytes of
every recording that sounds, not of the finished audio, because a new render has a new hash each time the
score changes. It checks before rendering, and an imported audio is checked and decoded from the same bytes.

Authors come from Walzer's `THIRD_PARTY_NOTICES.txt`. For VCSL the notices give only the library, so the
author is the one its README names, Versilian Studios LLC. `rim` and `shaker` are not listed one by one: they
are registered as Walzer's own because the notices say that its generated sample assets are MIT.

Synthesized sounds have no recording. `credits.json` lists the engine itself, with its licence.

## 7. Stems are taken before the master chain (2026-12-27)

So they add up exactly to something, and their difference from the mix can be measured. Running each stem
through the compressor alone would add up to nothing. The numbers are in [output.md](output.md#stems).

## 8. When a hit counts as on time (2026-12-27)

The first limit in `sm check` was 2 ms between a click and the sound. `festival-zither-long` failed it with 42
kicks behind a low-pass filter, heard 2 to 10.2 ms late. Their times in `beats.json` are right: it is how long a
low sound takes to climb. The check now asks for two things: `beats.json` within 1 ms of the score, and
each hit heard within one frame at 60 fps. `tests/clicks.test.mjs` keeps the limit of 2 ms on its own score, so
a delay in the engine would still be noticed.

## 9. Scores declare their stems and their type (2026-12-27)

In comments, like `@sections`. Guessing a stem from the name of a track would be wrong in silence.

## 10. Beds are arranged as notes, before any sound (2026-12-27)

Length and intensity choose which notes of the score play. So `beats.json`, the stems and the checks stay exact without
special cases, and nothing is cut or stretched as audio. How, and the measurements: [beds.md](beds.md).

- **The tempo never changes to fit a length.** On a bed of 10 seconds it could take over 10 %, and the loop and the full version would
  not match. The start gives up whole bars and the final ring takes the rest.
- **Intensity is ours, not Walzer's.** Its own only turns the volume of a layer, and never quite fully at 1.
- **The loop needs no repair.** The engine plays each pass the same as the one before, to -133 dB. A test keeps it so.
  That is for a pass that lasts a whole number of samples. If not, each pass falls a fraction of a sample away and its noise
  sounds (snaps, claps) are drawn again: another take of the same bar, with no jump where it starts again.
- **The voice limit is a check, not an equalizer.** A filter on the finished mix would hide a score that is wrong and would change
  its sound in silence.

## 11. What a video project gets is files and a guide, not code (2026-12-27)

content-machine and this repo import nothing from each other. The contract is the finished folder and the version of `beats.json`.

- **The example is real output, with its audio left out of git.** The reports have the hash of every file, so a test can prove that the command still
  gives them. If a score or the engine changes, the example has to be made again on purpose.
- **content-machine decides how far the music goes down.** The guide says where its values are and what they do to a bed, and gives no others. The first
  version had its own, and two sets of numbers would end up different.
- **The check of the test video does not read `beats.json`.** The video is made from it, so reading it again would only prove that the file is equal to
  itself. The picture is compared with the sound of the finished MP4.
- **Snares take turns between twelve bars.** Two hits of a roll fall in one frame at 30 fps. With one shape for all of them, the second could not be seen or measured.

## 12. Sound effects are plain code, not Walzer (2026-12-27)

Walzer writes music: its time is in bars, its sounds are notes, and a score needs a tempo and sections. An effect needs a filter that
moves on its own curve, a length in milliseconds and an ambience that closes on itself to the sample. So `src/synth.mjs` has a few pieces of
synthesis, with no new dependency, and `src/engines/synth.mjs` runs them behind the same interface. Nothing in the audio comes from Walzer, so its
credit is not needed. The other types do not use any of this.

- **The pack is balanced over the loudest 0.1 s**, not over the 0.4 s of the standard: that asked a cut of 0.1 s for a peak over the ceiling.
- **The hit is measured in the audio**, so the JSON stays true if a score changes.
- **The JSON says how the sound was made and that commercial use is allowed.** It gives no public licence: that is the owner's decision.

## 13. The live view is one file with the sound inside (2026-12-27)

- **A command, and not a server.** The page can be opened later or sent, and nothing has to be running.
- **All the audio starts on one clock**, and each file has a mark that says where its sound begins. In Chromium it corrects 23 ms.
- **Mono and packed components.** Only the stretches that sound are kept: decoded, the festival song takes 149 MB and not 1019.

## 14. A study commits, and it is graded first (2026-12-27)

- **What a weak file spoils is measured, not supposed.** The table comes from our own songs, damaged on purpose. It showed that 128 kbps spoils none of our traits, which is not what we expected, and the brief says so.
- **The opposite of the average.** Three traits, chosen for being far from what we usually write, and not the middle of all of them.
- **One song for each round.** The group is context. The average of three songs had three names for the same darkness and nothing else.
- **`taste.py` keeps its own rule for tempo.** The study accepts a small slide of the kicks (`lenient`), because a muffled kick that takes turns with a clear one was called a drift.
- **Nothing of a reference is kept.** The check of tunes separates them again each time. It takes minutes, and `--quick` leaves it out.
- **The rounds are blind**, and the key stays out of git.
- **A family is compared with pairs that are not one.** Without that, "they share six rare traits" sounds like a finding: pairs of our songs with nothing in common share up to eight.
- **The lesson is only what the owner said.** What a session measured goes in `judged`.

## 15. A finished song can be taken apart, for study and in private (2026-12-28)

The owner asked for it: "que le hicieras ing inversa a cualquier rola que te pase, y que pueda verla en el viewer con todos los instrumentos desacoplados". See [take-apart.md](take-apart.md).

- **The page says less than was asked, on purpose.** A finished mix cannot be split into every instrument that was recorded. A row is either separated by the model or a further split of the drums, and it says which.
  No row has the name of an instrument that was not measured.
- **The rows of the drums add up to the separated drums**, sample by sample. What no hit explains is a row too, so nothing is hidden.
- **Its folder may hold notes and chords of a song that is not ours.** Until now nothing of a reference was written down. This is only in `out/apart/`, which git ignores, and it is for looking and listening:
  no score reads it, and the study tools do not either.
- **On the CPU, with the weights that are already there.** It takes no turn of the GPU, and it is told not to use the network.
- **A file is `ref-N` or a piece of its hash**, on the page too, because what is copied from the page goes to chats and notes.

## 16. The style of an artist is allowed for the beats that the owner asks for (2026-12-28)

The first spec said "Nada de imitar. Ni artistas, ni canciones, ni voces reales". The owner changed it for this work: "Ubicas el formato TYPE BEAT?. te paso yo unas rolas del mismo artista y me ayudas a hacer el beat".

- **Allowed:** tempo, groove, weight, kind of sounds, space and form, learnt from several songs of one artist, in a beat that is written from zero.
- **Still forbidden:** copying a melody, a chord sequence with its rhythm, a lyric or a sample; using any separated audio inside a beat; imitating a real voice.
- **`similar.py` runs against every song that they gave**, before anything is shown.
- **A remix is another thing.** It does use the separated voice of the song, because the owner asks for it: "te pediré que extraigas la voz para hacer un remix, o que la quites de la pista". It is for private use. Before one is published, tell them that it needs permission for the recording and for the song, unless it is ours.
- **The title is the owner's.** "[Artist] type beat" uses the name of a real person. No session writes such a title by itself, and nothing may suggest that the artist took part.

## 17. A finished song can be made again, to learn from it and in private (2026-12-28)

The owner asked for it: "esto es mas que nada no para copiar, sino para entender como hacer algo de esa calidad de nuestro lado", and then for a method: "la idea es pasar un mp3 y que rehaga la cancion como hicimos, y extraiga el taste de la cancion". See [remake-method.md](remake-method.md).

- **It is an exception to 16, and only here.** A remake copies a melody and chords. So its score, its sounds and its page stay in `out/remake/`, which git ignores, and nothing of it goes into a song of ours.
- **The voice of the original may be heard in the page,** in rows of its own that say so. The owner asked for it, to compare.
- **What is general is in the repository; what is of one song is not.** The scripts read, compare and draw. The score of a remake would hold the tune, so not even its numbers are here.
- **No language model in the code.** The scripts say where ours is different. Whether it matters, and what to do, is judged by whoever follows the skill `remake-a-song`, and by the owner's ear.
- **The checks were run on the first versions too,** to know what they would have found: 11 of 19 corrections. It is written down because a check that finds what it was made for proves little.
- **What is learned of an artist goes to `0xisai`,** which is private, with names. Here a song is `ref-N`. The first three songs stay here as examples, without names: [song-cards.md](song-cards.md).

## 18. The repository opens as it is, and the music keeps its rights (2026-12-28)

The owner: "siento que ya es momento de hacer publico el repo". A copy without history was offered; they chose to open this one: "no tengo problema, que se usen como sample".

- **The history stays**, with the scores of No Wall and No Words (the second in the closed pull request 17), and with what remaking three songs of others taught. The remakes themselves are not in git.
- **Checked before:** no keys, no email addresses, no audio in any commit, and no title or artist of the references in the history or in the pull requests.
- **MIT for the code, rights reserved for `scores/`.** A licence cannot be taken back from who already has it, so the music starts closed. It can be opened later.
- **Songs that are not published stay out**, on branches too: a branch of a public repository is public.
- **One exception, on 2026-12-29:** the owner wants the video of a remake in the README, with its sound, and uploads it by hand. The artists are credited beside it. The scores and pages of the remakes stay private.

## 19. Versions are few, and not for each change (2026-12-29)

The owner asked if versions were too much. A full practice would be: nobody depends on this yet. So there is one from time to time.

- **0.1.0 is the first one.** The next comes with something big, like the sound library once it is approved. It stays at 0.x while the scores or the output may still change.
- **No npm package, no changelog file and no new number for each pull request.** What changed goes in the release on GitHub.
- **A song does not need it:** its recipe keeps the exact commit that made it.

## 20. Our own sounds are made of layers when a score is read (2026-12-28)

The owner, on two of the songs made again: "no le llegaste al sonido original. como que los assets faltan. no sé".

- **A sound is a recipe and not a file.** The layers are joined each time from registered recordings and from code. So no audio is in git, and the licence gate sees every recording inside.
- **A name of ours has a low line and only adds names.** A score without one compiles as before, and the hashes of the finished scores prove it.
- **The takes follow a fixed draw.** A hat that repeats the same recording is what the old one does; one that changes at random would not give the same audio twice.
- **A source is pinned to one revision, and its licence was read there.** Kits under CC-BY and those with terms of their own are left out, also when they are free.
- **In a comparison, each drum is as loud as the one it replaces**, and so are the two mixes. Without that the louder one wins.

## 21. An instrument of ours is a function that a score imports, and a search may say that nothing is close (2026-12-28)

- **A function and not a preset.** A score is still Walzer code: the functions that it uses are copied under its text before it is compiled. A score without the import is not touched.
- **The same sound, by test.** For each instrument that came from an approved score, that track is written again with it and the compiled score has to be equal.
- **Sounds, and no notes.** `library/` is under MIT, like the code. It has the settings of the synths and never a melody: those stay in `scores/`, with their rights reserved.
- **The search measures and does not learn.** Bands of frequency by moments, compared in dB. No model, so the same piece gives the same answer.
- **It has three answers: close, in doubt and nothing close.** The third one says what is missing. The least bad sound given as if it were good is how a remake ends far from its song.
- **The vowels are pieces of our invented singers.** They are only on this machine, outside git and outside any worktree; `library/voices.json` has their note, their hash and where they came from.

## 22. The page is for pointing, and not for editing (2026-12-29)

The owner asked for the basic tools of Ableton and Blender that are worth it here. What was built, what waits and what was left out: [view-tools.md](view-tools.md).

- **Chosen by the corrections that the owner had to type,** and not by what a studio program has: any stretch of bars, notes that go to the chat together, and a volume for each row.
- **A volume in the page changes nothing in the score.** It is a way to say "3 dB more". Whoever edits the score decides how.
- **No editing in the page.** Writing back to the score would need a server and two truths. It is not discarded for ever, but the owner decides it.
- **A drag marks whole bars from far away,** because that is how the owner speaks, and beats or sixteenths from near.
- **Saving a note copies all of them.** The pane of the Claude app forgets them when its tab closes, so the clipboard always has the last list.
- **The page is in English,** because the owner asked for it on 2026-12-29. The text that it copies is too. The page of the library and the note beside the voice files of `sm apart` stay in Spanish: they were not part of it.
- **Slower is one audio with everything that sounds,** and not one for each row: rows that are stretched apart move against each other, and the place of things is what one listens for.

## 23. A score compiles in isolation, and the program is apart from the work (2026-12-29)

The first step to use sound-machine from any session, as an MCP. The owner's plan: "Aísla solo la compilación". How it works and what it does not cover: [isolation.md](isolation.md).

- **Every score, also ours.** One way to compile is easier to trust than two, and it costs about a tenth of a second.
- **Two layers, because each one has a hole.** The permissions of Node are not made against code that wants to break them, and `sandbox-exec` is only in macOS.
- **Node 26 for everything, and not only to compile.** Node 24 does not stop the network. The three published songs give the same SHA-256 with both, so the owner chose to move the project ("Pasa a Node 26").
- **The sandbox forbids everything and allows a short list.** Allowing everything and forbidding what is known to be bad would leave out what nobody thought of.
- **The answer of a score is not trusted.** The addresses, the hashes and the licences come from the lists of Walzer and of `library/`. Before, the licence that came with the compiled score was what let a download start.
- **An effect does not run outside this repo.** It is code during the render too, so isolating its compilation would not be enough.
- **Without a sandbox, only the scores of this repo compile.** They are as trusted as the program that reads them.
- **The recordings are in a cache of the user.** A new worktree does not download them again.
- **A sound that does not exist says its line and the closest names,** and only names that are registered.

## 24. The MCP is a thin door, and its user cannot hear (2026-12-29)

The owner's plan: "El ciclo es el producto, no la canción de un solo intento". How to use it: [mcp.md](mcp.md).

- **The tools are plain functions, apart from the protocol.** They are tested without a server, and `sm mcp` only passes them on.
- **The official SDK, with an exact version.** The tools have their own JSON Schema, so no second library describes them.
- **A song has versions, and none is written over.** The user's words are kept beside them, because they are what the next version starts from.
- **The licences are looked at when a score is saved,** and not only when it is rendered: a session learns at once that it has to choose another sound.
- **A slow job is a process and not a thread.** Killing it is the only way to stop ffmpeg and the engine in the middle and leave nothing.
- **Never on the folder of the program.** There a score would be trusted as one of ours.
- **If the melody is covered is measured by bands,** after the plain level called covered some melodies that are heard.
- **The guide has no quotes and no names of songs.** It says what worked with one listener, and says that it is one listener.

## 25. A big page has an address, only while somebody listens (2026-12-29)

- **The limit is of the app.** The Claude app opens a file of up to 20 MB, and two whole songs in one page take 37. From an address of this computer there is no such limit.
- **The file stays as in decision 13,** with everything inside: the address only serves that same file, so it can still be opened later or sent.
- **Audio files apart from the page were not needed,** and would break "one file".
- **Closed by default.** Only 127.0.0.1, only the pages asked for, a random name for each, and no answer to a website that points its name at this computer. It ends with the session, or with Ctrl+C.
