# Status

**Phase 1: the whole path.** Built (2026-12-27); waiting for the owner. Phase 2 has not started.

| Part | State |
| --- | --- |
| `sm new`, `sm render`, `sm check` | Work for `track` and `cue`. `bed` belongs to phase 2. |
| Finished folder | Complete from one command. See [output.md](output.md). |
| Engines | `code` (Walzer) and `import` work. `model` only says that it is not available. |
| Licences | 67 recordings registered with author and link. Every export goes through the gate. |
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
