# Playbook

## Milestones (one PR each, in order; the next starts only after the previous is merged)
1. **M1 Toy** - board, all 11 tiles, exact 2048 rules, slide/pop/spawn animation, sparkles, ring flash, shake, score popups, bell/jingle/whoosh/thud sound, candles and snow, score/best, game-over card and restart, start card, keyboard + swipe. *Tune the feel with Joakim until it is fun.*
2. **M2 Tree and payoff** - the tree beside the board (layout for landscape and portrait), a new light/decoration per new highest tile, and the 2048 payoff: star flies to the tree top, lights come on strand by strand, heavy snow. Dev link `?at=near` to reach it quickly.
3. **M3 Polish** - string lights on the frame, first-time treasure introductions with pictures, game-over card wording, mute (M / speaker button), sound pauses when hidden, reduced motion. Tuning from Joakim's play session comes next. Trailer: `npm run trailer` (`src/07_trailer_dev.js`, `?trailer=1`).

## Build
```
npm install          # once: playwright-core for the browser tests
npm run build        # src/ -> index.html (release) + dev.html (dev links on)
```
`index.html` is the single self-contained game: double-click it. `dev.html` adds dev links:
`?skip=1` skip the card, `?side=land|port` force the layout, `?seed=N` fixed spawns, `?hud=1` perf overlay, and board presets:
`?at=tiles` every treasure (lit tree), `?at=tree` every treasure up to the Santa Hat (all decorations, lights off),
`?at=near` two Santa Hats side by side (press Left for the payoff), `?at=over` game over after one Left move. Release ignores all of them.
`node tools/assist-sim.mjs` compares fair and skewed spawns over bot games (rerun it when touching `Logic.spawn`).
`node tools/peek.mjs <outdir> name=<query>@<WxH>[:ms,...][!Key]` takes timed dev screenshots for checking art and animation.

## Verify (once per push)
```
npm test             # build (syntax check, no runtime URLs) + rules/data tests
npm run smoke        # Chrome: title, card, keys, swipe, card/HUD/board/tree fit at 1280x720, 390x844, 844x390,
                     # treasures reach the tree, the star payoff (desktop + portrait), mute, treasure toasts with pictures,
                     # game over card + restart, reduced motion (no shake),
                     # release ignores dev links, screenshots in shots/, stats().perf
```
Repeat a suite 5 times only when it is new or changed. If a suite fails, rerun once: a second failure is a bug, a pass is a flaky test to fix now.

## PR checklist
Milestone, what changed, test output summary, screenshots of the key moments, `stats().perf`. PRs open as drafts; Joakim merges. QA rules from the day prompt apply (`ready-for-qa` label, no pushes during QA).
