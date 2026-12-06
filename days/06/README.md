# Day 6: Mergy Christmas

A cozy Christmas 2048: slide festive tiles on a frosty 4x4 board and merge a snowflake all the way up to the Christmas Star. One self-contained HTML file, raw WebGL, every graphic and sound made in code.

- **Play:** open `index.html` (double-click works offline).
- **Build:** `npm install` once, then `npm run build`.
- **Test:** `npm test` (rules) and `npm run smoke` (browser).
- **Trailer:** `npm run trailer` records a 9.5 s trailer with sound (the game films itself in headless Chrome: tab capture and MediaRecorder, no ffmpeg) to `trailer/trailer_16x9_1080p.mp4` and `trailer/trailer_square_1080.mp4` (not committed). `node tools/trailer.mjs --stills 1,5,8` screenshots the reel at those seconds to `shots/trailer/`. It never shows the payoff.
- **Cover:** `npm run cover` renders `cover.webp` (480x600), the advent calendar's door picture: a late-game merge with a light flying to the tree, no text, no payoff.
- Docs: [DESIGN.md](DESIGN.md), [tech/PLAYBOOK.md](tech/PLAYBOOK.md), [PROGRESS.md](PROGRESS.md).
