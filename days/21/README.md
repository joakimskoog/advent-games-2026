# Day 21: Shiver Bells

A cozy-tense survival night in code-drawn pixel art. It's December 21, the winter solstice, and you're alone in a log cabin deep in a snowy forest. Keep the stove burning from 15:00 until the sun comes back at 08:30, about six minutes.
- Pick up fallen branches and chop the grey dead trees by lantern light, and load them on your sled (four logs, or eight branches). The snags near home give one log; the old giants deep in the forest give three.
- Out there the snow is deep and slow, slower with a loaded sled; your own trail is quicker on the way back, until it snows full. You get colder, faster the farther you go. Turn back in time, or you fall in the snow, leave your load lying there and wake by the stove with a chance gone.
- Every log is a choice: burn it, or build with it at the workbench: a steel axe, a tiled stove that burns slower, winter clothes. Out in the cold you can light a fire from a log and warm up by it.
- Two snowstorms come in the night, and before dawn the great storm, long and hungry. Be by the fire when they hit, with wood in the box.
- The night is four watches (dusk, evening, midnight, the small hours), and each is a checkpoint. Stars are the chances you kept.

It's one self-contained HTML file in raw WebGL, on the Day 20 engine turned top-down with per-pixel lantern, stove and window light. Every pixel and sound is made in code, and it works offline. The music box plays *The First Noel*. It grew out of the `prototypes/22-survival` prototype (its loop of fire, cold and wood became this game).

**Controls:**
- Keyboard: `WASD` or the arrows walk, hold `E` (or `Space`) by a dead tree to chop it, `F` lights a fire from a log, `1` to `3` build at the workbench (in the cabin). Branches are picked up when you walk over them. By the stove, wood goes in by itself. `M` music, `Esc`/`P` pause, `R` start over (from pause or a lost card), `Enter` retry the watch.
- Mouse: click where to go, click a dead tree to walk there and chop it, click the cabin to go home to the stove.
- Phone: drag anywhere to walk (like a stick), tap where to go, tap a dead tree to chop it, tap the cabin to go home; tap a workbench card to build and the fire button to light a fire.

- **Play:** open `index.html` (double-click works offline).
- **Build:** run `npm ci` once, then `npm run build`.
- **Test:** `npm test` runs these checks in Node:
  - the forest, over 24 seeds: 18 to 22 dead trees, a clear yard, every dead tree and the stove reachable, branches lying free, the same forest from the same seed
  - the clock: four watches, three storms warned of and never crossing a checkpoint, under five minutes in all
  - the rules case by case: branches, the sled's limit, chopping trees of each size (and losing progress when you stop), logs left in the snow, deep snow and packed trails (and snow and storms filling them), the workbench and what each upgrade does, fire pits, the great storm, the stove and the wood box, warmth inside and out, storms, falling in the snow, three falls, the fire going out, dawn and stars, the night's moments in order
  - checkpoints: a restored watch plays out exactly the same
  - the players over 24 forests: the planner always wins with three stars, a person-like player nearly always, a sloppy one usually; ignoring the cold and the storms loses most nights; the planner goes deep for the big trees; never leaving the stove, mashing and branches-only all lose; retrying a reckless player's lost watch with care usually saves the night
- **Smoke:** `npm run smoke` runs the game in Chrome:
  - the release build ignoring dev links, sound and music
  - real keys walking out of the door, a click chopping a dead tree, a click home feeding the stove
  - pause, resume and restart; a lost night and its retry from 19:00; falling in the snow and waking by the stove; a storm
  - touch on phones in portrait, landscape and a small phone (tap to start, drag to walk, tap the stove, the pause button)
  - layout fit at 1280x720, 390x844, 844x390 and 375x667
  - a whole night played by the person-like bot at 12x to the morning card, and progress across a reload

  Screenshots go to `shots/`; `--quick` skips the whole night.
- **Cover:** `npm run cover` redraws `cover.webp` from the game.
- **Balance:** `node tools/sim.mjs [bots] [seeds]` plays whole nights with each bot and prints the outcomes. `node tools/sweep.mjs` scales the burn rate to find where each bot starts losing.
- **Dev links** (`dev.html` only): `?skip`, `?fresh`, `?seed=N`, `?bot=think|human|sloppy|reckless|branches|idle|masher`, `?fast=N`, `?t=S`, `?at=outside|chop|storm|great|aurora|low|cold|inside|built|fire|lost|dawn|cover`, `?hud`. `node tools/peek.mjs` takes timed screenshots of any of them.
- Docs: [DESIGN.md](DESIGN.md).
