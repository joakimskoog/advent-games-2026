# Day 7: A Snowball's Chance

A Christmas on-rails arcade shooter: ride gunner on Santa's runaway sleigh, blast corrupted toys, possessed snowmen and Krampus, and light up the North Pole. One self-contained HTML file, raw WebGL, every mesh, light, particle and sound made in code.

- **Play:** open `index.html` (double-click works offline).
- **Build:** `npm install` once, then `npm run build`.
- **Test:** `npm test` (data and rules) and `npm run smoke` (browser, includes a bot that plays the whole route).
- **Balance:** `node tools/bot.mjs --runs 3 [--slow] [--phone]` plays full runs (with the mouse, or touch only on a phone) and prints score, accuracy, hits taken and rank.
- **Trailer:** `npm run trailer` records a 9.6 s trailer in headless Chrome (the game films itself: tab capture, its own sound, MediaRecorder; no ffmpeg) to `trailer/`: 16:9 1080p, square 1080 and vertical for stories. `node tools/trailer.mjs --stills 1,4,8` takes stills of the reel to `shots/trailer/`.
- **Cover:** `npm run cover` renders `cover.webp` (480x600), the advent calendar's door picture: Snowman Square mid-fight, no text, no payoff.
- Docs: [DESIGN.md](DESIGN.md), [tech/PLAYBOOK.md](tech/PLAYBOOK.md), [PROGRESS.md](PROGRESS.md).
