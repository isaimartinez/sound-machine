# Status

**sound-machine as an MCP.** Phase 0, the starting point, is measured (2026-12-29). Phase 1, folders apart and compilation in isolation, is approved (2026-12-29). Phase 2, the MCP itself, is installed and approved (2026-12-29). Phase 3, whether it is of use to a session that does not know this repo, is done: its seven sketches were liked, and one became a whole song that the owner approved (2026-12-29). See [mcp.md](mcp.md) and [mcp-trial.md](mcp-trial.md).

| Part | State |
| --- | --- |
| Baseline of the three published songs | No Wall, No Words and No Lights, rendered with `main` at `5d4a69f`, Node 24.24.0 and the `recordings.json` of each one. The three WAV files are identical to the approved ones, by SHA-256. |
| The three songs with the new code | The three WAV files are identical to the approved ones, by SHA-256, with Node 24.24.0 (2026-12-29). |
| Folders | The program, the work and the cache of recordings are apart: `sm --work`. With nothing said, all is as before. |
| Isolation | Every score compiles in a process without files, network, programs or environment, 10 seconds at most. See [isolation.md](isolation.md). The five bad scores fail, each with its message. |
| Node 26 | The project uses 26.15.1 since 2026-12-29. With it the three songs give the same hashes, 77 of 78 scores compile the same as with 24.24.0 (the other is random on purpose, for a test), and Node alone stops the network too. The whole suite passes with it: 382 tests, none skipped, and the three slow ones of `scripts/`. |
| `sm mcp` | Eight tools, tested with the official client from a folder that is not the repo, without a `PATH`, in the present protocol and in an older one. The five bad scores fail there too. The three songs still give the same hashes. The owner uses it in Claude Code; the first sketch was "Muy decente la verdad". Not tried in the chats of the Claude app. |
| The trial of `sm mcp` | Finished without help: 5 of 5, and 2 of 2 with the improved guide. Liked by the owner: 5 of 5, and 2 of 2 ("OK todos OK", 2026-12-29). The favourite became a whole song of 2:47 in three steps: "Ya quedó" (2026-12-29). |
| If something covers the melody | New in `check` of the MCP. Agrees with the few verdicts that we have; not proven with others. |
| Pages over 20 MB in the Claude app | Asked by the owner (2026-12-29). `view` of the MCP gives an address on this computer for them, and `sm view --serve` too. Tried with 37.3 MB in the Browser pane: it loads and plays. The owner has not tried it yet. See [view.md](view.md#limits). |

**Taste and style: the practice.** Built (2026-12-27). See [taste.md](taste.md#taste-and-style-the-practice). Skill: `.claude/skills/taste-and-style/`.

| Part | State |
| --- | --- |
| Grade of the input | Works. The five references are MP3 at about 128 kbps, and that spoils nothing that we measure. |
| Style, committed brief, check of tunes | Work, with the limits written in taste.md. |
| `study.py family` | Sees six of eight pairs made on purpose. With real songs it is not proven. |
| Round 1 | The owner prefers "dos" (the safe one) as a whole and for its intro, and the bass and the drums of the drop of "uno" (the bold one). |
| Round 6 | `scores/practice/round-6.js` joined both. The owner still prefers "dos" of round 1, `scores/practice/round-1-a.js`, and gave no reason. |
| Round 7 | `scores/practice/round-7.js`, the long version of that sketch, 97 s. The owner: "Va por ahí". |
| Round 8 | The full song, 2:47. "Me gusta, pero siento que le falta algo", maybe more movement or more drop. Its score goes to the repository `0xisai` and not here. |
| Round 9 | Three drops for that song: the chords, the bass or the drums move (`scores/practice/round-9-*.js`). "podemos mezclar acordes con bajo suena cabron!" |
| Round 10 | The full song, version 2, with both, and the running bass coming in from before. Approved: "Ya quedó" (2026-12-28). Its title is No Lights, and its score goes to `0xisai`. What it taught is in [song-lessons.md](song-lessons.md). |

**Remixes of ours.** Three approved (the third on 2026-12-30). What they taught, and how the next one starts, is in [remix-method.md](remix-method.md). It is written after them, so no remix has been made with it from the start yet. The skill `remix-two-songs` puts it in the order that the owner set: taste and library, the two remakes, and then ours. It carries what the three remixes taught, and it is a draft until a remix is made with it from the start.

**The library of sounds: `sm library`.** The four steps are built (2026-12-28). See [library.md](library.md).

| Part | State |
| --- | --- |
| Catalogue | Every sound that a score may use, with its measures, in `library/catalogue.json` and on a private page. The owner has not marked any yet. |
| Drums | 19 sounds of ours made of layers, from 116 new CC0 recordings. Heard as a kit in one song, and not one by one. |
| New kit against the present one | `scores/practice/kit-1.js`: an approved song with only its drums changed. Asked which one sounds better, the owner chose "El nuevo" (2026-12-28). |
| Instruments of ours | 42 by name in `library/instruments.js`: 34 are the sound of a track of an approved score, proved by a test, and 8 are new, wider and brighter. Asked if the 8 new ones stay, the owner said "Sí, se quedan" (2026-12-29). They have not been heard in a song yet. |
| What two remakes missed | 9 more (2026-12-29): `lead_pluck`, `lead_pluck_open`, `lead_rise`, `lead_aah`, `bass_drum`, `chord_hold`, `chord_swell`, `kick_full` and `hat_short`. All in one short song, `scores/practice/missing-1.js`. Asked if they stay, the owner said "SE QUEDAN; DUROOOOOO" (2026-12-29). |
| Sung vowels | 3, played by `scripts/vowel.py`. Their audio is on the owner's machine only. The owner liked the main line of `ref-1` made with them, in that song (2026-12-28); a short song has each one in its own bars, `scores/practice/vowels-1.js` . Asked if they stay, the owner said "Sí, las tres" (2026-12-29). |
| Search by likeness | `sm like`. It says close, in doubt or nothing close. How often it is right is in [library.md](library.md); it is weak with leads that play together with chords. |

A song that is made again will start by choosing its sounds here, one for each role, before any note is written. So the catalogue, the search and the scores use the same names and the same groups.

`gm_fx_goblins` is the only sound that the engine cannot play: its loop is not valid. No score uses it.

**Live view: `sm view`.** Built (2026-12-27). See [view.md](view.md). A page that plays a song and shows every component; the owner uses it to listen to every song (2026-12-28). It also takes several versions of a song and changes between them while they play (2026-12-28). Since 2026-12-29 it marks and repeats any stretch, keeps notes that are copied together, and has a volume for each row; the owner tried them that same day and asked for the rest: slower with the same pitch, zoom with two fingers, folded groups, a volume for each group and a tall row with its notes. Those five are built, and the owner tried them that day too and approved the upload. Why each one, and what was left out: [view-tools.md](view-tools.md).

**Taking a song apart: `sm apart`.** Built (2026-12-28). The owner on `ref-2`: the drums "pretty much solved", the bass "de lujo"; what is missing is detail in the voice and the rest. See [take-apart.md](take-apart.md). Kick, bass and the drums as a whole separate well; snare and hats roughly; a lead synth can pass for a voice. The rest is split into the line that is heard most and the chords behind it: it works when the tune leads, and not when it is buried. The chords have notes, also under a voice: the owner likes that. Since then the rest has three rows, "Línea principal", "Acordes" and "Fondo", and a fourth, "Segunda línea", where two tunes sound at once; soft passages count like loud ones. `--not-voice` corrects by hand a synth that was taken for a voice. On `ref-5` the owner says that the line and the chords are "perfecto"; of the arpeggio apart from the horns, in bars 51 and 52: "INCREÏBLE". Keep both as they are. "Fondo" still holds some of the body of the chords. The owner said of the voice of `ref-5`: "la separación de voz en ref-5 es increíble". `--voice` gives the voice alone and the song without it, as WAV files for another program; not heard by the owner yet. The three songs were made again with our own sounds, as a private study that is never published; the owner says that `ref-5` came out best, and that `ref-1` and `ref-2` do not reach the original sound. What they taught: [three-songs.md](three-songs.md#what-remaking-them-taught).

**Sound effects: the `sfx` type and two packs.** Built (2026-12-27). See [sfx.md](sfx.md). `sm render` and `sm check` cover them; `sm new` does not.

| Pack | State |
| --- | --- |
| `general` | 12 effects, 3 variants each. The owner listened to them and keeps them all. |
| `guardian` | 8 materials, 3 variants each, second version. The owner listened to them and approved them all. |

**Phase 3: ready for content-machine.** Done here (2026-12-27). Nothing was changed in content-machine.

| Part | State |
| --- | --- |
| Example folder | [examples/content-machine](../examples/content-machine/README.md): one bed and one song. `npm run example` makes the audio, and a test compares it with the committed reports. |
| Guide | [content-machine.md](content-machine.md). The levels under a voice are the ones of content-machine, cited and not repeated as ours. Its ffmpeg command, only for listening, is run by a test. |
| Prompt | [content-machine-prompt.md](content-machine-prompt.md), for the owner to paste. Not sent, and nobody has tried it. |
| Test video | 63 hits, at most 16.6 ms between picture and sound: half a frame. See [test-video.md](test-video.md). |

Left from the original list:

- The README opens with a picture and not with an audio.
- One line for the CV, one for LinkedIn and a post for X.
- content-machine does not read `beats.json` yet, and does not accept a song of the owner as `own`. The prompt asks for both.
- The fade that content-machine puts at the end of a video makes the final chord of a bed 1.0 to 4.5 dB softer when it starts less than 1.5 s before the end.
  Measured in [the guide](content-machine.md#lowering-the-music-under-a-voice), and not decided what to do.

**Phase 2, step 1: the `bed` type.** Built and merged (2026-12-27). See [beds.md](beds.md).

| Part | State |
| --- | --- |
| Exact length | Any length from a bar and a half to 30 minutes, to the sample, with a final chord. |
| Loop | `loop.wav` in the same folder. |
| Intensity | From 0 to 1, fixed or changing over time. It decides which layers play. |
| Room for the voice | Measured and enforced from 1 to 4 kHz. The limit comes from synthetic voices, not from the owner's. |
| No competing melody | Only the speed of a line is checked. The rest is a rule for whoever writes the score. |
| `scores/beds/starter.js` | Only proves the type. It is not one of the six beds, and nobody has judged it. |

**Phase 2, step 2: six beds.** Done (2026-12-27). The owner listened to the six and keeps them all.
`calm`, `curious`, `tense`, `playful`, `kitchen` and `technology` pass `sm check`. See [the six beds](beds.md#the-six-beds).

On hold: the mix with the owner's real voice, so the voice limit is provisional.

**Phase 1: the whole path.** Built (2026-12-27).

| Part | State |
| --- | --- |
| `sm new`, `sm render`, `sm check` | Work for `track`, `cue` and `bed`. |
| Finished folder | Complete from one command. See [output.md](output.md). |
| Engines | `code` (Walzer) and `import` work. `model` only says that it is not available. |
| Licences | 96 recordings registered with author and link. Every export goes through the gate. |
| Tests | Each check has a score or a folder that is broken on purpose and must fail for that reason. |
| The song | `festival-zither-long`, 88 seconds, passes every check. The owner approved it. |

Pending:

- Every score in `scores/` renders with `sm render`, with the same audio as before. Three of the first
  sketches do not pass `sm check`, and fixing them would change their audio: `electronic-cumbia` and
  `festival-edm` peak over -1 dB, and `tribal-electronic` does too and ends in 1.8 s of silence.

**Phase 0: does it sound good?** The owner approved four EDM pieces made with Walzer and asked to start
phase 1 with it. The blind comparison is still open:

| Engine | State |
| --- | --- |
| Walzer 0.2.0 | Used for phase 1. |
| ACE Music v1 Flash | Installed in `.engines/`. Waiting for a free machine to measure it and make its songs. |
| Lyria 4 | Two songs, for testing only. They can never be exported. |

Not measured yet: memory, time per song and repeatability of ACE Music on the M2 Pro.
