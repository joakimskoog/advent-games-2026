# Progress

## 2026-12-10 · Milestone 1: the whole toy, phone-ready

**Status:** playable start to finish on desktop and phone; waiting for a real-iPhone check.

**What's in:**
- Start card (full screen: Day 10, title, goal, controls for the device in hand, big "Tap to start" / "Click to start"; the tap unlocks iPhone sound).
- 4x4 board of 8 code-painted Christmas pairs with a lifted flip, gold rim on matches, a shake and a 0.9 s beat on a miss, a third tap that skips the beat, and a shake on cards that can't be flipped.
- Move counter, pairs counter and a restart button that gathers, riffles and re-deals; R does the same.
- Keyboard play: arrows / WASD move a gold frame, Enter / Space flip.
- Every pair flies its two ornaments to the tree (presents land under it, the stars become the topper), plays the next phrase of Jingle Bells, cheers the elf and pops the name and the streak.
- The payoff: the room dims, Jingle Bells at 172 bpm, the four strands switch on bottom-up on the beat, sparkles spiral up, the star ignites on "way", the room warms, snow thickens, the elf dances; the results card (stars, moves, time, best streak, Play again) slides over the board with the lit tree still in view.
- Layouts: landscape (room left, board right, HUD in the margin) and portrait (HUD row, room on top, board below), whichever gives bigger whole-number pixels, inside the safe area.

**Balance** (`npm test`, 500 rounds each; 3 stars at 16 moves or fewer, 2 at 24):

| Player | Moves avg / median / range | 3★ | 2★ | 1★ |
|---|---|---|---|---|
| perfect memory | 12.4 / 12 / 10-14 | 100% | 0% | 0% |
| remembers 6 cards | 15.4 / 15 / 11-24 | 76% | 24% | 0% |
| remembers 4 cards | 18.3 / 18 / 11-29 | 33% | 64% | 3% |
| remembers 2 cards | 35.5 / 34 / 13-90 | 1% | 15% | 83% |
| blind tapping | 64.4 / 61 / 18-160 | 0% | 2% | 98% |
| mashing | 64.1 / 60 / 12-169 | 0% | 2% | 98% |

Chill: nobody can lose and every round ends in the lit tree; stars reward memory, and mashing or tapping blind earns one star almost every time.

**Tests:** 35 Node tests pass; `npm run smoke` passes at 1280x720, 390x844 and 844x390 (clicks, keys, taps, 120 mashed clicks, whole rounds to the results, release ignoring dev links).

**stats().perf** (headless Chrome, d3d11; the phone row is phone emulation on a laptop GPU, not a real iPhone):

| | fps | frame ms | worst ms | cpu ms | draw calls | quads | particles | res | dps | dpr |
|---|---|---|---|---|---|---|---|---|---|---|
| desktop 1280x720, payoff | 120 | 8.3 | 8.8 | 0.2 | 3 | 217 | 10 | 320x180 | 4 | 1 |
| phone 390x844, payoff | 120 | 8.3 | 8.5 | 0.3 | 3 | 227 | 12 | 147x317 | 8 | 3 |

**Fixed along the way:** a payoff loop that skipped a strand; a match glow that flashed while the card was still turning; the flip and turn-back sounds sharing one sound slot; the mitten reading as a Santa hat (now a thumb with a clear notch and a ribbed cuff); a key press in the same frame as a miss's turn-back being swallowed.

**Trailer:** `npm run trailer`, 8.9 s, filmed by the game in headless Chrome (tab capture plus its own audio graph, MediaRecorder, no ffmpeg): 16:9 1920x1080, square 1200x1200, vertical 1080x1920. Three quick pairs (gingerbread, stocking, present) fly to the tree with their lines of Jingle Bells; the last one starts the real payoff, the cleared board becomes the "Day 10 / Jingle Match" title card while the strands switch on beside it, the star bursts at 7.4 s, then a fade to black. `trailer-check`: about 30 fps, no frame held over 100 ms, sound peak 0.75-0.78.

**Fixed while filming it:** two quick matches stacked their wide name pops on top of each other; a new match now fades the last one's words out first.

**Next:** play it on a real iPhone (sound after the tap, 60 fps, thumb reach in portrait); listen to the pair phrases and the payoff at real speed with sound on.
