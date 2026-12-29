# Compiling a score in isolation

A score is JavaScript. Walzer runs it to get the notes, so a score from somebody else could read files or call a server. Since 2026-12-29 every score compiles in a process of its own that can do almost nothing. Only the compilation runs the score: the render works on the notes that come out of it, so it stays as it was.

## The folders

| Folder | What it has | Which one |
| --- | --- | --- |
| Program | Engine, `library/`, templates, scripts, `assets.json` | Where sound-machine is |
| Work | `scores/`, `out/`, `.cache/` | `sm --work <folder>` or `SM_WORK`. The program's own if nobody says another |
| Cache | Downloaded recordings | `~/Library/Caches/sound-machine`, or `SM_CACHE` |

- Only scores of the work folder run, also through a link.
- With another work folder, its scores count as **code of others**.
- `sm library`, `sm like` and the scripts for remakes and for studies always use the program folder.

## What stops a score

| Layer | What it does |
| --- | --- |
| Permissions of Node | It reads Walzer and the file that compiles, and nothing else. No writing, no programs, no threads. Node 24 does not stop the network; from Node 25 on it does |
| `sandbox-exec` of macOS | Forbids everything that is not on a short list: files, programs, signals to other processes and the network |
| Empty environment | There are no variables to read, and trying is an error |
| Limits | 10 seconds (the time in which our program is too busy to read the answer does not count), 1 GB for JavaScript objects, 64 MB of answer |
| Checking the answer | The score can write anything in the answer, so the main process checks it as Walzer's own validator does. Addresses and licences are written again from the lists of Walzer and of `library/`. Nothing else is downloaded |

If `sandbox-exec` does not work, the scores of the program folder still compile, with a warning. Those of another work folder do not compile. It also fails inside another sandbox.

`SM_COMPILE_NODE` is the path of another Node, only to compile. The audio is still made by the Node that runs `sm`.

## What it does not cover

- **It is not a guarantee.** Node says that its permissions are not meant against code written to break them, and Apple marks `sandbox-exec` as deprecated. It is a good fence for a mistake or a simple trick, not for an expert with a fault of macOS or Node in hand.
- **Sound effects.** An effect (`@type sfx`) is plain code that also runs while it renders, without isolation. So only those of the program folder run, and never those of another work folder.
- **What is in the program folder.** `library/`, the scripts and the effects run with everything that you can do.
- **It can know if a file exists.** The sandbox lets it ask for the size and the date of a file, not for what is inside. The permissions of Node do stop that.
- **It can waste time and memory.** It has 10 seconds of one processor, and memory outside JavaScript objects has no limit. A valid score can also ask for a long render, up to 34 minutes of music.
- **What the notes say.** A title or the name of a track may be any text. The page shows it as text and does not run it.
- **Only macOS.** Tried with the Node of nodejs.org. One from Homebrew keeps its libraries in another place and may not start in the sandbox.

## Tests

`tests/isolation.test.mjs` runs the five bad scores of `tests/broken-isolation/` through `sm render`: one reads the personal folder, one uses the network, one starts a command, one reads the environment and one never ends. It also runs them with one layer and with none. With none they do what they want, which proves that the scores are bad and that the layers are what stops them.
