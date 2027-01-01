# A video of the viewer, with its sound

How the two videos of a song page were made on 2026-12-29: the remake of `ref-7` (3:29) and remix 1 (3:13). Of the first one the owner said "este video está cabron", and they published the second.
There is no command for it. The scripts were written for one page each, and the last one is in the private repository `0xisai`, with that song.

## What the owner liked

- **The switches moving with the song playing:** "parte del demo es este testeo inicial que haces a mano donde activas desactiva todo. se ve cabron".
- **Short, and then the song:** "hazlo rapido con la pista sonando, no mas de 3 secundos. y despues pon la cancion bien". Three longer openings were planned before that: rows that come in one by one, 25 seconds of switches in both versions, and jumps through the song.
- In the second video the switches are inside the song, in its calm parts, and nothing is touched in the part that they love.

## How

The screen is not recorded. A browser without a window draws a **copy** of the page, one picture for each frame, and the sound is made apart with the code of the page.

1. **Copy the page first.** It changed twice while a video was being made.
2. **Picture:** put a clock of ours in place of the one of the audio, move it 1/60 s, let the page draw, take the picture, and send it to ffmpeg. No frame is lost, however slow the Mac is.
3. **Sound:** the same page builds its sound in an `OfflineAudioContext`, stopped at the moment of each click to do the real click there. So what is heard is what the page plays.
4. **The same list of clicks** goes to both, on the beat. The pointer and the ring exist only in the recording.
5. Join them, and lower everything the same if a peak goes over 0 dB: 1.5 and 2 dB here.

A song of 3 and a half minutes takes 13 to 15 minutes at 1920 x 1080 and 60 frames, under the lock of the heavy commands. Try 18 seconds first.

## What to know

- **With a row off, the page plays its parts, in mono, and not the finished mix.** With all on, the approved WAV can take the place of the lighter copy that the page carries.
- Choose bars where every row has something to play alone. A kick that is solo in a bar without kick looks broken.
- The page has a short fade before each start: begin 10 ms after zero, or the sound fails.
- `ffmpeg -ac 1` changes the level of a file with two channels when you compare. Take one channel.
- Nothing private in the picture: paths, tabs, comments, notes for the chat. Put the right title.
- A video over 30 MB does not reach the phone: send a light copy too.

## Check before showing it

- The place of the playhead in the picture against the sound, all along: the worst was 15 ms in the first and 5 ms in the second.
- The sound against the mix, in windows: no shift.
- The clicks are the same in picture and sound; the switches change in the picture when they change in the sound.
- No frame is missing, repeated or still. No clipping. Look at frames of the start, the middle, the end and each join.

If the song has the voice of somebody else, say it to the owner, with the risk of a claim, before they publish. They decide and they publish.
