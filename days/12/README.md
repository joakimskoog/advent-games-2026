# Day 12: Christmas Cookie Clicker

A cozy idle clicker in code-drawn pixel art. Click a giant gingerbread cookie to bake, buy candy canes (stronger clicks), gingerbread ovens (cookies on their own) and elf helpers (faster ovens), and catch the golden Christmas cookie for a frenzy. The tiny kitchen grows into a glowing North Pole cookie factory full of elves; at a million cookies the aurora lights up, *Jingle Bells* plays and Santa's sleigh swoops down to collect the delivery. One self-contained HTML file, raw WebGL with its own little engine, every pixel and sound made in code. Plays with a mouse, the keyboard (Space, 1 2 3, Enter, R) or taps on a phone.

- **Play:** open `index.html` (double-click works offline).
- **Build:** `npm ci` once, then `npm run build`.
- **Test:** `npm test` (prices, the click cap, ovens and elves, purchases, stages, lights, the goal, golden cookies, number formats, and whole games by 8 kinds of bot player over 24 seeds each: mashing without buying and ovens alone never deliver, a thinking player takes about 4 minutes) and `npm run smoke` (browser checks at desktop, 390x844 and 844x390: clicks, Space, held keys, keys 1 2 3, taps, a card you can't afford, 400 mashed clicks, a golden cookie, a frenzy, a whole bot game through every stage to the payoff and the results, Keep baking and Bake again, layout fit, the release build ignoring dev links and stats().perf; key frames in `shots/`).
- **Cover:** `npm run cover` renders `cover.webp` (480x600) for the advent calendar door.
- **Dev:** `dev.html` takes `?at=cookies:N|stage:N|gold|frenzy|late|goal|results|keep|sheet`, `?skip`, `?bot=smart|cheap`, `?fast=N`, `?seed=N`, `?side=land|port` and `?hud`; `node tools/peek.mjs` takes timed screenshots of any of them. The release build ignores them all.
- Docs: [DESIGN.md](DESIGN.md).
