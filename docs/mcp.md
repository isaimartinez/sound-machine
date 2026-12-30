# sound-machine from any session of Claude

`sm mcp` gives eight tools to Claude Code or to the Claude app, over stdin and stdout. It is another door to the same engine: local, without accounts, keys or a model of its own. The session that uses it writes the song.

## Install it

Needs macOS, [Node 26](https://nodejs.org) and ffmpeg (`brew install ffmpeg`). In a copy of this repo: `npm ci --ignore-scripts`.

Use full paths, because an app does not know the `PATH` of a terminal. For every project of Claude Code:

```bash
claude mcp add --scope user sound-machine -- /full/path/of/node /full/path/of/sound-machine/bin/sm.mjs mcp
```

For the Claude app: Settings, Developer, Edit Config. Add this inside `mcpServers`, and open the app again:

```json
"sound-machine": { "command": "/full/path/of/node", "args": ["/full/path/of/sound-machine/bin/sm.mjs", "mcp"] }
```

The songs go to `~/Music/sound-machine`. For another folder, add `--work` and its path at the end. The first songs download the recordings that they need.

**A score is code.** Each one compiles in a process without files, network or programs, and if that isolation does not work, it does not compile. See [isolation.md](isolation.md), also for what it does not cover.

## The tools

| Tool | What it does | What it answers |
| --- | --- | --- |
| `guide` | How a score is written, the traps, the way of working and an example. From [src/mcp-guide.md](../src/mcp-guide.md) | A short text |
| `sounds` | Finds sounds by role or by words. Only registered ones, without the vowels and the effects | 20 at most, with their measures |
| `save_score` | Compiles, checks the licences and saves a new version | Its number, or the error with its line |
| `open_score` | Reads a version, or lists them with what the user said | The score or the list |
| `render` | Makes the finished folder of a version, once | Paths, length, loudness and peak |
| `check` | The checks of `sm check`, and the level of each part in each section | What fails, and if something covers the melody |
| `view` | The page of `sm view`, with one or several versions | Its path, and an address on this computer if it is over 20 MB |
| `verdict` | Keeps what the user said, in their words | What was kept |

No answer holds audio or a page. A tool that fails answers why, so that the session can correct it.

## Where things are

```
scores/<song>/v1.js, v2.js …      the versions; none is written over
scores/<song>/verdicts.jsonl      what the user said of each one
out/<song>/v1/                    the finished folder: see output.md
out/view/<song>/v1-v2.html        the pages
```

- A name is lowercase words with hyphens, and nothing is written outside the work folder, not even through a link.
- A page over 20 MB does not open in the Claude app as a file. For those, `view` starts a small server inside `sm mcp`: only on 127.0.0.1, only for those pages, each one behind a random name, and it ends with the session. For a smaller page nothing is started.
- `render`, `check` and `view` run in a process of their own, one at a time. When a call is cancelled, or the session ends, the process is killed with what it had started, and its files go.
- Measured on one Mac with a song of 2:49 and 19 parts: `render` 27 s, `check` 45 s, `view` 34 s. A sign of life goes out every 5 seconds, for clients that stop waiting.

## If a drop grows

`check` gives the loudness of each section of the finished audio. It warns when a drop is less than 1.5 dB over the section before it, or under -14 LUFS. In three approved songs, nine drops grow from 1.8 to 5.4 dB and are from -13.2 to -11.8 LUFS. A calm or a steady piece can go without it, and the warning says so: it is not a fault.

## If something covers the melody

`check` splits the sound of each part in 24 bands, every 0.1 s, and looks at the band where the melody stands out most over all the rest. The number of a section is the middle of its moments.

| Over the rest | It says |
| --- | --- |
| 0 dB or more | Nothing covers it |
| From -6 to 0 | In doubt |
| Under -6 | Covered |

The limits come from a few scores whose verdict is known: the hum of an approved song is from 5 to 12 dB in front, a harp that the owner thought was missing is at -15, and a bowed tune that needed help, from -6 to -13. The plain level does not work: a melody that is heard can be 8 dB under a wall of chords, because the body of the chords is lower.

A part that is short and falls at the end of its section is measured too.

It is few scores and one listener. The melody is known by the name of its track (lead, melody, hook, hum, voice), or because the session says it.
