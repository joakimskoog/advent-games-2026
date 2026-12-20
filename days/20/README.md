# Day 20: Fits Navidad

A cozy Christmas packing puzzle in code-drawn pixel art. It's Christmas Eve, and Santa's sacks are small. Drag the presents from the bench into each sack and turn them to fit, then tie it up.
- Six sacks, one street each, from 3 presents to 8: about five minutes in all.
- A golden stocking stuffer waits on every bench. It only fits a perfect pack, with not a cell to spare: one star for a packed sack, two for a perfect one.
- A kitten naps in two of the sacks; pack around it, and it hops out when the sack is tied.
- After the last sack, Santa's sleigh crosses the moon and picks up all six.

It's one self-contained HTML file in raw WebGL, on the Day 17 engine. Every pixel and sound is made in code, and it works offline. The music box plays *Good King Wenceslas*. It grew out of the `prototypes/12-packing` prototype (its sacks became the shape of this game; the levels are new).

**Controls:**
- Mouse: drag a present into the sack (or back out); click one to turn it. While dragging, `R`, `Space`, the wheel or a right-click turns it. `Enter` ties up a packed sack (and goes to the next one), `E` empties the sack, `L` the sacks, `M` music.
- Phone: drag with a finger (the present rides just above it); tap to turn, or tap with a second finger while dragging. The buttons below empty the sack and tie it up.

- **Play:** open `index.html` (double-click works offline).
- **Build:** run `npm ci` once, then `npm run build`.
- **Test:** `npm test` runs these checks in Node:
  - the sacks: well formed, every present one connected piece of 2 to 5 cells, one stuffer each, the kitten only in sacks 4 and 6, a perfect pack for each, and more ways to pack it than to pack it perfectly
  - sack 1 packs without turning; sacks 2 to 4 can't be packed without turning something
  - the rules case by case: fitting, the kitten, turning on the bench and in the sack, packed and perfect, emptying, stars, the deal
  - the solver: it finishes a pack around presents already in, and knows when there's none
  - the exploit players: the masher rarely packs a sack within a minute from sack 2 on, mashing through all six takes over half an hour, and first-fit packing gets stuck on sacks 2 to 6
- **Smoke:** `npm run smoke` runs the game in Chrome: the release build ignoring dev links, sound and music, real mouse drags (into the sack, outside it, onto another present), clicks and `R` turning, packed and tied up by `Enter`, `E`, the sacks sheet and the skip-one rule, progress across a reload, a perfect pack tying itself up, touch drags, taps and a second finger on phones in portrait, landscape and a small phone, layout fit at 1280x720, 390x844, 844x390 and 375x667, and the whole game by mouse to the finale. Screenshots go to `shots/`; `--quick` skips the whole game.
- **Cover:** `npm run cover` redraws `cover.webp` from the game.
- **Levels:** `node tools/gen.mjs <mask> <sizes> <stuffer> [--target N]` cuts a sack shape into random presents and prints the best cuts as maps.
- **Dev links** (`dev.html` only): `?skip`, `?level=N`, `?fresh`, `?bot=1|masher`, `?at=packed|done|fin|sheet`, `?side=land|port`, `?bare`, `?hud`. `node tools/peek.mjs` takes timed screenshots of any of them.
- Docs: [DESIGN.md](DESIGN.md).
