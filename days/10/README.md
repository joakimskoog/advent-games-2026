# Day 10: Jingle Match

A cozy Christmas memory game in code-drawn pixel art. Flip two cards at a time and find the eight pairs; every pair you find hangs on the tree and plays the next line of Jingle Bells, and the last one switches the tree's lights on while snow drifts past the window. One self-contained HTML file, raw WebGL with its own little engine, every pixel and sound made in code. Plays with a mouse, the keyboard (arrow keys or WASD, Enter or Space, R) or taps on a phone.

- **Play:** open `index.html` (double-click works offline).
- **Build:** `npm ci` once, then `npm run build`.
- **Test:** `npm test` (deal, flip rules, mashing and bot balance runs in Node) and `npm run smoke` (browser checks at desktop, 390x844 and 844x390: clicks, keys, taps, whole rounds to the payoff and the results, layout fit and stats().perf; key frames in `shots/`).
- **Cover:** `npm run cover` renders `cover.webp` (480x600) for the advent calendar door.
- **Trailer:** `npm run trailer` records a 9 s trailer in headless Chrome to `trailer/` (git-ignored): the game films itself with tab capture, its own sound and MediaRecorder, no ffmpeg. Three quick pairs fly to the tree, the cleared board turns into the "Day 10 / Jingle Match" title while the tree lights up beside it, and the star bursts. It makes 16:9 1920x1080, square 1200x1200 and vertical 1080x1920 for stories. `node tools/trailer.mjs --stills 1,3,7.5` previews frames; `node tools/trailer-check.mjs trailer/*.mp4` plays the files back and checks the frames and the sound.
- **Dev:** `dev.html` takes `?at=last|win|results|sheet|miss`, `?skip`, `?bot`, `?fast=4`, `?seed=N`, `?side=land|port`, `?hud` and `?trailer=1`; `node tools/peek.mjs`, `tools/sheet.mjs` and `tools/sprites.mjs` take screenshots of the game and its art.
- Docs: [DESIGN.md](DESIGN.md), [PROGRESS.md](PROGRESS.md).
