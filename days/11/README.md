# Day 11: Light the Christmas Tree

A cozy Christmas memory game in code-drawn pixel art, in the spirit of Simon. The six big bulbs on the village tree flash a sequence; repeat it. Each round adds one light, every 4 rounds it plays faster, and one mistake ends the run. Repeat twelve and the whole tree lights up: the strands flare, the cottage windows glow house by house and the star bursts while *O Tannenbaum* plays. Then keep going: every round hangs a golden ball, and 24 makes a perfect tree. One self-contained HTML file, raw WebGL with its own little engine, every pixel and sound made in code. Plays with a mouse, the keyboard (1 to 6, Enter, R) or taps on a phone.

- **Play:** open `index.html` (double-click works offline).
- **Build:** `npm ci` once, then `npm run build`.
- **Test:** `npm test` (sequence, press rules, the goal and the perfect tree, best, the speed-ups, and 20,000-run player checks in Node: mashing, one-bulb spam and early presses never light the tree; memory spans 6 to 12 show the difficulty) and `npm run smoke` (browser checks at desktop, 390x844 and 844x390: clicks, keys, taps, playback lock, held keys, a wrong bulb, mashing, whole runs to the payoff and the results, "Faster!", Keep going and a golden ball, the perfect tree card, Start over, layout fit and stats().perf; key frames in `shots/`).
- **Cover:** `npm run cover` renders `cover.webp` (480x600) for the advent calendar door.
- **Dev:** `dev.html` takes `?at=round5|round20|last|win|results|keep|perfect|over|sheet`, `?skip`, `?bot=1|sloppy`, `?fast=4`, `?seed=N`, `?side=land|port` and `?hud`; `node tools/peek.mjs` takes timed screenshots of any of them. The release build ignores them all.
- Docs: [DESIGN.md](DESIGN.md).
