# Day 17: Good Slidings

A cozy Christmas ice-sliding puzzle in code-drawn pixel art. The yard behind Santa's workshop has frozen into one big rink, and an elf has to slide every present onto a gold star, which sends it up into the night sky.
- On ice everything slides until it hits something: rink boards and snowmen stop you, snow patches catch you. Presents slide the same way when you bump them.
- Twelve rinks, from one present to three, each with a par (the fewest moves). Undo is free, and a hint shows the next move.
- Deliver every rink and the stars gather into a Christmas tree in the sky.

It's one self-contained HTML file in raw WebGL, on the Day 16 engine (itself Day 11's). Every pixel and sound is made in code, and it works offline. It grew out of the `prototypes/4-slide-puzzle` prototype: same rules, four of its six levels.

**Controls:**
- Keyboard: arrows or `WASD` slide the elf; `Z` undo, `R` restart, `H` hint, `L` levels, `M` music, `Enter` next.
- Phone: swipe anywhere, or tap beside the elf; the buttons below the rink undo, restart and hint.

- **Play:** open `index.html` (double-click works offline).
- **Build:** run `npm ci` once, then `npm run build`.
- **Test:** `npm test` runs these checks in Node:
  - the levels: well formed and closed, par is the solver's fewest moves, every snowman, snow patch and inner board from level 5 on matters, presents per level never go down
  - the rules case by case: stopping at boards, on snow and before snowmen; pushing, chains, stuck presents, stars that don't stop anything
  - moves, undo, restart, stars, and hints (following them always delivers at par and caps the level at two stars)
  - the exploit players: a minute of mashing never gets past level 4, mashing while undoing out of every dead end (even for free) needs about a minute a level from level 5 on, and playing only by hints takes over half an hour (hints have an 8 s cooldown)
- **Smoke:** `npm run smoke` runs these browser checks:
  - the release build ignores dev links; sound and music start with the start button
  - level 1 by real arrow keys, undo and restart by key, Enter to level 2, the levels sheet and the skip-one rule, hints and their cooldown, progress kept across a reload
  - dead ends are never announced on their own; a hint asked for there says so and the undo button glows
  - swipes, taps and buttons on a phone in portrait, landscape and a small phone
  - layout fit at 1280x720, 390x844, 844x390 and 375x667: the rink fills at least 70% of the width (portrait) or height (landscape) and is clear of the HUD, buttons and tip; the buttons stay in one row or column
  - the whole game by real key presses, to the star-tree finale and its card

  Key frames go in `shots/`. `--quick` skips the whole game.
- **Cover:** `npm run cover` renders `cover.webp` (480x600) for the advent calendar door.
- **Trailer:** `npm run trailer` records a 9.8 s trailer in headless Chrome to `trailer/` (git-ignored). The game films itself with tab capture, its own sound and MediaRecorder; no ffmpeg. Over *We Wish You a Merry Christmas* on the music box: the last moves of Three Wise Gifts (three pushes, three presents onto three stars, "DELIVERED!"), then the last slides of Christmas Eve with the presents lifting off into the sky, then the star-tree finale as the "Day 17 / Good Slidings" title rises. It makes 16:9 1920x1080, square 1200x1200 and vertical 1080x1920. `node tools/trailer.mjs --stills 1.2,4.4,8.0` previews frames; `node tools/trailer-check.mjs trailer/*.mp4` plays the files back and checks the frames and the sound.
- **Levels:** `node tools/gen.mjs w h gifts boards snowmen snow [minLen maxLen] --climb 700` generates candidate rinks (random, then hill-climbed), scores them and prints the best as maps.
- **Dev:** `dev.html` takes these query parameters:
  - `?skip`, `?level=N`, `?fresh` (forget saved progress)
  - `?bot=1|masher`
  - `?at=done|stuck|fin|sheet`
  - `?side=land|port`, `?hud`
  - `?trailer=1` the trailer (add `&dry=1` to play it without recording)

  `node tools/peek.mjs` takes timed screenshots of any of them. The release build ignores them all.
- Docs: [DESIGN.md](DESIGN.md).
