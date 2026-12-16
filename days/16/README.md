# Day 16: Jingle Beats

A cozy three-button Christmas rhythm game in code-drawn pixel art. Santa's reindeer warm up for take-off on the North Pole runway to *Jingle Bells*, and you play the tune: ring the red, blue and green bells as they slide down three snowy tracks.
- Ring in time and the team gets in step, the aurora brightens and the sleigh lifts off the snow.
- Keep it up to the last note and the team flies across the face of the moon.

It's one self-contained HTML file, written in raw WebGL with its own little engine (Day 11's, reused). Every pixel and sound is made in code, and it works offline.

**Controls:**
- On a phone, tap the left, middle or right third of the screen for a red, blue or green bell.
- On a keyboard, press `F`, `Space` and `J` (or `←` `↓` `→`).
- Two gold bells are a double: ring both at once.

- **Play:** open `index.html` (double-click works offline).
- **Build:** run `npm ci` once, then `npm run build`.
- **Test:** `npm test` runs these checks in Node:
  - the song and its chart: lanes, sections, doubles and echoes, spacing
  - judging: the Perfect and Good windows, stumbles, misses, the grace bars, failing
  - score, combo bonus and grade
  - 300 whole songs by each kind of player. Mashing, cycling the lanes, every button on every beat or eighth, the middle lane only, every button on every bell, and the right rhythm in random lanes never finish. A perfect player always gets three stars, ordinary timing finishes, shaky timing finishes about two runs in three, and sloppy timing needs practice.
- **Smoke:** `npm run smoke` runs these browser checks:
  - the release build ignores dev links
  - sound and the audio song clock
  - real keys and real taps (screen thirds) judged on time, held keys counted once, stumbles
  - mashing into the snowdrift, and Enter playing again
  - layout fit at 1280x720, 390x844 and 844x390
  - two whole songs played by real input events on the clock (keys on desktop, taps on a phone) to the take-off and three stars

  Key frames go in `shots/`. `--quick` skips the whole songs.
- **Cover:** `npm run cover` renders `cover.webp` (480x600) for the advent calendar door: a frame of play in the last chorus, with the team above three tracks of bells. `--burst` writes a contact sheet of candidate moments.
- **Dev:** `dev.html` takes these query parameters:
  - `?skip`
  - `?bot=1|ok|sloppy|masher`
  - `?at=verse|last|end|fail|results|sheet`
  - `?side=land|port`
  - `?offset=ms` (calibration)
  - `?hud`

  `node tools/peek.mjs` takes timed screenshots of any of them. The release build ignores them all.
- Docs: [DESIGN.md](DESIGN.md).
