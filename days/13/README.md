# Day 13: Highway to Elf

An arcade Christmas delivery drive in code-drawn, low-poly PS1-style 3D. You drive a little red van through a snowy night village, stop at eight houses to collect the children's wish lists (four in the village, four in cabins up the mountain), and race them up the winding switchbacks to Santa's workshop. The fun is the driving. Hold Drift and steer to ease into a grip-assisted power slide you trim with the stick. Planked ramps on every leg of the route, rolling whoops and a frozen creek give you a hop of air, and the last ramp launches you into Santa's yard. The soundtrack is Christmas punk: fast, loud arrangements of *Jingle Bells* and *Deck the Halls* on drums, bass and distorted guitar, with sleigh bells and a glockenspiel on top. Deliver, and the workshop windows blaze, the giant tree lights band by band up to the star, the aurora wakes and the band kicks into the *Jingle Bells* chorus.

It is one self-contained HTML file, written in raw WebGL2 with its own little engine. Every texel, mesh and sound is made in code, and it works offline. You can play with the keyboard or with big thumb buttons on a phone.

- **Play:** open `index.html` (double-clicking it works offline).
- **Build:** `npm ci` once, then `npm run build`.
- **Trailer:** `npm run trailer` records a 9.6 s trailer in headless Chrome to `trailer/` (git-ignored). The game films itself with tab capture, its own sound and MediaRecorder; no ffmpeg. Under the punk *Jingle Bells* chorus: the van ploughs through a snowman on a village street, drifts the first mountain hairpin, smashes a lamp post and runs on into the pines, then flies the last ramp into Santa's yard as the "Day 13 / Highway to Elf" title rises. It makes 16:9 1920x1080, square 1200x1200 and vertical 1080x1920. `node tools/trailer.mjs --stills 0.8,3,5.2,8.4` previews frames; `node tools/trailer-check.mjs trailer/*.mp4` plays the files back and checks the frames and the sound.
- **Test:**
  - `npm test` runs 56 data checks:
    - **World:** every pickup is reachable by road; nothing solid stands on a road; no cliffs outside the creek.
    - **Van:** acceleration, brakes, reverse, the top-speed cap; snow bogs you down; ice slides; the drift (eases in and out with no snap, tighter than steering when steered into, wider when steered away, keeps its pace, straightens itself when you let go, braking ends it); every ramp flies, but none wildly, even flat out; houses stop you; snowmen burst; trees and lamps snap at speed (a slow nudge just stops you) and stand back up on a new game; R finds a road; a minute of random input never breaks the van.
    - **Run:** you must stop to collect; lists go in order; the clock waits for your first press; star thresholds.
    - **Whole games:** the masher and the never-brakes driver can't earn two stars; a tidy driver earns three, but it takes about 2 minutes.
  - `npm run smoke` runs browser checks at 1280x720, 390x844 and 844x390:
    - the card and start, with audio unlocking on the first click or tap;
    - keyboard driving, a drift and letting go of it, brake, reverse and reset; a ramp's air;
    - "slow down" when you collect too fast; collecting the list; the creek jump;
    - the whole payoff, the end card, Keep driving and Drive again;
    - held touch fingers (sliding a thumb from Left to Right, Gas, Brake, Drift + Right, and lifting off Drift) and the Collect button;
    - layout fit with no overlapping buttons, no console errors, and `stats().perf`.
    - Key frames are saved to `shots/`.
- **Perf:** `npm run perf` makes the bot drive the whole route and payoff at phone landscape size (`-- --throttle 4` for a slow CPU).
- **Music:** `node tools/music.mjs [secs] [from] [bpm]` renders the game's music through its own audio graph to `shots/music.wav` and prints its levels (`from`: `chorus0`, `deck2`, …).
- **Cover:** `npm run cover` renders `cover.webp` (480x600) for the advent calendar door: the van flying off the last ramp, frozen mid-air and framed low from the side, in the upper right where the open door and its label leave it visible. `--shot`, `--t` and `--rig` pick another moment and angle.
- **Map:** `npm run map` draws `shots/map.png`; `-- --path` prints the road route's leg lengths.
- **Dev:**
  - `dev.html` takes:
    - `?skip=1`;
    - `?at=pick:N` (1–8)`|creek|ramp:N|yard|payoff|end|sheet` (add `&lit=1` to `sheet`);
    - `?bot=road|smart|mash`, `?fast=N`, `?fog=k`, `?hud=1` and `?cam=x,y,z,tx,ty,tz`.
  - `node tools/peek.mjs "<query>" w h "KeyW:2000|shot:a|…"` drives with scripted keys and takes screenshots.
  - The release build ignores all of these.
- Docs: [DESIGN.md](DESIGN.md), [PROGRESS.md](PROGRESS.md), [tech/PLAYBOOK.md](tech/PLAYBOOK.md), [tech/reference/research.md](tech/reference/research.md).
