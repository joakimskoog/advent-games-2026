# Day 18: Hop on the Housetop

A cozy Christmas rooftop platformer in code-drawn pixel art. It's Christmas Eve and the town is asleep. Santa runs and jumps across the roofs, landing on every glowing chimney to drop a present down it, all the way to the church bell at midnight.
- Six streets, 24 presents. Each street brings one new thing: icy roofs and slopes, chimney smoke to float up on, market awnings to bounce on, icicles and crumbling snow ledges, then the church tower. Each one is met first where a mistake costs nothing, then it matters, then a twist, then mixed with what came before.
- A fall only sends you back to the last present (or lantern), so you never lose. Each street has a gold time to beat for three stars.
- Ring the bell on the last street and it strikes twelve while the town lights up.

It's one self-contained HTML file in raw WebGL, on the Day 17 engine. Every pixel and sound is made in code, and it works offline. It grew out of the `prototypes/5-platformer` prototype.

**Controls:**
- Keyboard: arrows or `A`/`D` run; `Space`, `W` or up jump (hold for higher); `R` restart, `L` streets, `M` music, `Enter` next.
- Phone: left and right pads at the bottom left, jump at the bottom right.

- **Play:** open `index.html` (double-click works offline).
- **Build:** run `npm ci` once, then `npm run build`.
- **Test:** `npm test` runs these checks in Node, on the same fixed-step physics the game runs:
  - the streets: well formed, 24 presents, every street finished by its stored route with no falls, and gold times that are reachable but not lax next to the route
  - the physics case by case: run speed and stopping, jump height, short hops, one jump per press, a running jump's reach, coyote time, jump buffering, sliding on ice, slopes on snow and ice, floating in smoke, awning bounces (small and big), cornices that crumble and come back, icicles that shake, fall and hit
  - teaching: each street meets its new thing first where a mistake costs nothing (the first icy roof ends at a wall, letting go of the first smoke lands you on a roof, the first awnings bounce you forever if you don't steer, stopping when the first icicle shakes is safe, the first snow ledge has a roof under it)
  - hints: every street's hints point at something on that street, and the text uses only `{jump}` and `{run}`; in the browser, street 3's smoke hint appears near the smoke and phones name the pads
  - presents and checkpoints: a glowing chimney delivers and becomes the checkpoint, a plain one doesn't, a fall puts you back there with your presents kept; the goal says so when presents are missing and wins when none are
  - determinism: the same inputs give the same run
  - the exploit players: random mashing, and holding right while mashing jump, over 100 seeds and 90 s per street (`--seeds N` for more). They never beat a silver time, finish streets 1 and 2 in under one try in ten, and never finish streets 3 to 6.
- **Smoke:** `npm run smoke` runs these browser checks:
  - the title; the release build ignores dev links; sound and music start with the start button
  - real keys: running, jumping and landing, the clock starting with the first key, R to restart
  - a street played to its results by its route, three stars under gold, Enter to the next street, the streets sheet and the skip-one rule, a fall back to the start, progress kept across a reload
  - the touch pads on a phone in portrait, landscape and a small phone
  - layout fit at 1280x720, 390x844, 844x390 and 375x667: the HUD, buttons, tip and pads stay inside and don't overlap, and Santa stands above the pads
  - the whole game by its routes, to the bell finale and its card

  Key frames go in `shots/`. `--quick` skips the whole game.
- **Cover:** `npm run cover` renders `cover.webp` (480x600) for the advent calendar door.
- **Routes:** `npm run routes` (or `node tools/route.mjs 3 5` for some streets) finds a fast route through each street and stores it in `src/09b_routes_dev.js` for the tests and the route bot. It's a time-layered beam search (6,000 states) over 0.1 s moves.
- **Map:** `node tools/map.mjs [streets] [--route]` prints a street as a side-view text map, with the stored route drawn on it if you like.
- **Fair:** `npm run fair` runs the route finder with a weakened Santa (slower, lower jumps, ledges collapsing sooner). Every street must still be finishable, so no jump needs pixel-perfect play. Run it after changing a street.
- **Dev:** `dev.html` takes these query parameters:
  - `?skip`, `?street=N`, `?fresh` (forget saved progress)
  - `?bot=route|masher|right`
  - `?at=done|fin|sheet`
  - `?side=land|port`, `?hud`

  `node tools/peek.mjs` takes timed screenshots of any of them. The release build ignores them all.
- Docs: [DESIGN.md](DESIGN.md).
