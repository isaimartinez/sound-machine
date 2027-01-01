# sound-machine

Turn a score into finished audio, with exact beat timings. Runs locally on a Mac.

![Waveforms of the drums, bass and melody stems of an 88-second song, under its sections: intro, build, drop, break, build, drop and outro. Below, two bars of the first drop with a mark on every kick and snare, each at the start of its peak in the drums.](docs/images/rendered-song.png)

One score, rendered: the stems, sections and hit times of [festival-zither-long.js](scores/edm/festival-zither-long.js), drawn from its output folder by `scripts/readme_image.py`.

![The live view of the same song, stopped in the first drop. On top, the whole song with its sections; below, bars 17 to 20 with one row per component, in three groups: drums, bass and melody. Every hit and note is a mark at its real time, and each row has a Solo button and a switch.](docs/images/viewer.png)

The same song in the live view, `sm view`: one page to play it, turn each component on and off, and point at the sound that is wrong. The page is in English.

The name is provisional. What works today and what is next: [docs/STATUS.md](docs/STATUS.md).

## Music and the viewer

<!-- VIDEO: drag the file here in the GitHub editor, in place of this line. -->



A remake in the viewer: a tribute to "Carmen" by Airmow & Reiyo The Giant (8181 Enzo Remix). The voices are theirs, from the original recording; everything else was made again with this tool.

The music is written as code and judged by ear. Somebody listens in the viewer, points at the sound that is wrong, and the score changes. In one page you can:

- See every hit and every note at its real time, one row for each part, and hear any part alone or without it.
- Repeat a bar, a section or any stretch that you mark, and copy the exact moment to say where something is wrong.
- Pin comments to a moment, a stretch or a hit, and copy them all together.
- Change the volume of each row, and copy the change in dB.
- Change between versions of a song at the same bar, all equally loud.
- Open a finished song taken apart with `sm apart`, and put a remake with other sounds beside the original.

Songs made this way, by 0xisai: [No Wall](https://soundcloud.com/0xisai/no-wall), [No Words](https://soundcloud.com/0xisai/no-words) and [No Lights](https://soundcloud.com/0xisai/no-lights).
The score of the first one is here: [piano-wall-full.js](scores/edm/piano-wall-full.js).

For new songs there is [a library](docs/library.md): every sound that a score may use, measured, with drums and instruments of our own.

## Try it

Needs Node 26 and ffmpeg.

```bash
npm ci --ignore-scripts
npx sm new night-drive --type track
npx sm render scores/tracks/night-drive.js
npx sm check out/tracks/night-drive
```

The first render downloads the recordings it needs (CC0, MIT or Unlicense) to a cache folder of the user.
Scores and results go in this repo, or in another folder with `--work <folder>`.

| Command | What it does |
| --- | --- |
| `sm new <name> --type track\|cue\|bed` | Writes a small starter score. `track` is a song; `cue` is a short hit; `bed` is music under a voice. |
| `sm render <score>` | Writes the finished folder in `out/`, which is not in git. |
| `sm check <score or folder>` | Says what passes and what fails. Exits with 1 if anything fails. |
| `sm view <score>` | Writes a page that plays the song and shows every component, to find a sound that is wrong. With several scores, one page that changes between them at the same moment. See [docs/view.md](docs/view.md). |
| `sm apart <audio>` | Takes a finished song apart: drums (split further), bass, voice and the rest (split into its main line, its chords and the background), on a page like the one of `sm view`, with estimated hits, notes (also those of the chords), chords and bars. `--voice` also gives the voice alone and the song without it, and `--not-voice 1-10` says in which bars nobody sings. See [docs/take-apart.md](docs/take-apart.md). |
| `sm like` | Finds the sound of ours that is closest to a short piece of audio, and says how far it is. See [docs/library.md](docs/library.md). |
| `sm library` | Measures every sound that a score may use, and writes a page to listen to them. See [docs/library.md](docs/library.md). |
| `sm mcp` | Gives eight tools to a session of Claude. See [docs/mcp.md](docs/mcp.md). |

The folder has `audio.wav`, `audio.mp3`, `beats.json`, `stems/`, `credits.json` and `report.json`.
[docs/output.md](docs/output.md) explains each one, the stems and every check.
A bed also has `loop.wav`. It takes any length and an intensity from 0 to 1:

```bash
npx sm render scores/beds/starter.js --seconds 47.3 --intensity 0:0.2,35:0.2,44:1
```

[docs/beds.md](docs/beds.md) explains it.
[docs/beats-schema.md](docs/beats-schema.md) is the format of `beats.json`.
[docs/content-machine.md](docs/content-machine.md) is how to use the folder in a video, with [an example](examples/content-machine/README.md).

Short sound effects are another type, `sfx`: each score gives three variants, as WAV and JSON. [docs/sfx.md](docs/sfx.md) explains it.

[docs/song-lessons.md](docs/song-lessons.md) collects what the approved songs taught us, and [docs/three-songs.md](docs/three-songs.md) what three finished songs of others do. Making those three again with our own sounds, in private, gave a [method](docs/remake-method.md), its scripts (`scripts/remake.mjs`, `scripts/remake.py`) and a [record of every round](docs/remake-record.md). Two more songs have been made again with it since. How well it works on a new song is still being written down. From a song and a remix of it comes a remix of our own, with the original voice and in private: [docs/remix-method.md](docs/remix-method.md) is what the first ones taught, and the skill `remix-two-songs` is the order to work in, still a draft.

```bash
npx sm render scores/sfx/general/hit-soft.js
```

Passing the checks means there are no technical faults. It does not mean that it sounds good.

## Use it from Claude

`sm mcp` gives eight tools to a session of Claude, so that you can ask for a song from any project: it writes a sketch, you listen to it on a page and say what you think, and it corrects it.

1. Install Node 26 and ffmpeg (`brew install ffmpeg`). It works on macOS.
2. In a copy of this repo: `npm ci --ignore-scripts`.
3. In Claude Code, with full paths: `claude mcp add --scope user sound-machine -- /path/of/node /path/of/sound-machine/bin/sm.mjs mcp`
4. In a new session: "make me a dark sketch of 30 seconds".

The songs go to `~/Music/sound-machine`. **A score is code:** it compiles isolated from your files and the network, but read [what that does not cover](docs/isolation.md).
[docs/mcp.md](docs/mcp.md) has the tools and how to add it to the Claude app.

## Scores

For a whole song, read [piano-wall-full.js](scores/edm/piano-wall-full.js): it is No Wall, published by 0xisai, and it renders with one command.

A score is a JavaScript file for [Walzer](https://github.com/DominikScholz/walzer). It is code, so
only files of the work folder are run, and each one compiles in a process that cannot read your files or use the network.
See [docs/isolation.md](docs/isolation.md), also for what that does not cover. A score says a few things in comments:

```js
// @type track
// @sections intro 0-4, build 4-6, drop 6-14, outro 14-16
// @changes 5.75
// @stems drums kick clap hats, bass sub, melody lead pad
```

`@type` is `track` when it is left out, and `@changes` is optional. `@sections` and `@stems` are required.

To use an audio of your own, write a JSON score instead:

```json
{ "engine": "import", "audio": "imports/song.wav", "title": "Song", "type": "track" }
```

It needs demucs, in `.engines/demucs`, and it must be in `assets.json` first.

## Licences

The code is [MIT](LICENSE). The music is not: the scores in `scores/` are examples to read, render and learn from, and [their rights are reserved](scores/LICENSE.md).
What you write with the tool is yours.

Every recording must be in `assets.json` with its source, author, licence and link, as `"use": "final"`.
`sm render` refuses anything else and gives the SHA-256 to register. For the recordings of Walzer:

```bash
node scripts/register-sounds.mjs scores/tracks/night-drive.js
```

It copies the author from Walzer's notices and stops if they do not name one.

## Tests

```bash
npm test
```
