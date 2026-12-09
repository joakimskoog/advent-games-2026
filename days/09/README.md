# Day 9: Deck the Hills

A pocket-sized snowboarding game in code-drawn low-poly 3D: you're Santa taking the shortcut. Carve down one open mountain run, pop off kickers, chain spins and flips and stick the landing, then save your biggest trick for the Big One above the lodge. One self-contained HTML file, raw WebGL with its own little engine, every shape, light and sound made in code.

- **Play:** open `index.html` (double-click works offline).
- **Build:** `npm ci` once, then `npm run build`.
- **Test:** `npm test` (terrain, physics, scoring and bot balance runs in Node) and `npm run smoke` (browser checks at desktop, 390x844 and 844x390, whole runs, the payoff and stats().perf).
- **Cover:** `npm run cover` renders `cover.webp` (480x600) for the advent calendar door.
- **Trailer:** `npm run trailer` records a 9.8 s trailer in headless Chrome to `trailer/` (git-ignored): the game films itself with tab capture, its own sound and MediaRecorder, no ffmpeg. It makes 16:9 1080p, square 1080 and vertical for stories. `node tools/trailer-check.mjs trailer/*.mp4` plays them back and checks the frames and the sound.
- Docs: [DESIGN.md](DESIGN.md).
