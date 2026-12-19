# Day 19: Stack the Halls

A cozy Christmas present-stacking game in code-drawn pixel art. It's Christmas Eve at the North Pole loading yard. An elf swings presents over the waiting sleighs on a candy-striped crane. Drop them, stack them above the gold line and hold the pile steady for three seconds, and the reindeer take off with the load.
- Eight sleighs, each with one new thing: odd sizes, stamping reindeer that bob the sleigh, gusts of wind (the windsock turns first), slippery foil presents, a little sled under a quicker crane, and springy jack-in-the-boxes. Last comes Santa's own sleigh with all of them at once and the highest line.
- A present keeps the crane's swing, so you let go early. On the first sleigh, a dotted guide shows where the first three would land.
- Lose three presents in the snow and the sleigh starts over. Stars: three for a sleigh loaded without losing one, two for one lost, one for two.
- After the last sleigh, Santa flies across the moon and the aurora blazes.

It's one self-contained HTML file in raw WebGL, on the Day 18 engine. Every pixel and sound is made in code, and it works offline. The music box plays *Deck the Halls*. It grew out of the `prototypes/3-stacking` prototype.

**Controls:** one button. `Space`, `↓`, `S`, `Enter` or a click drops the present; on a phone, tap anywhere. `R` restarts, `L` opens the sleighs, `M` toggles music, `Enter` goes to the next sleigh.

- **Play:** open `index.html` (double-click works offline).
- **Build:** run `npm ci` once, then `npm run build`.
- **Test:** `npm test` runs these checks in Node, on the same fixed-step physics the game runs:
  - the sleighs are well formed, and each brings one new thing
  - the physics, case by case: a present aimed at the middle comes to rest there, a drop keeps the swing, presents are lost in the snow, three lost fail the sleigh, the line, the hold and the drop lock above it, wind on falling presents only, foil slides, jacks bounce, the bobbing sleigh keeps its load, and the take-off carries the load
  - the dealer (shapes from the sleigh's bag, never the same twice in a row) and determinism
  - the exploit players: dropping every present at once never loads a sleigh, and dropping whenever the hook is over the middle loads one at most one try in ten. A casual aimer loads the first sleigh most tries, and a good aimer loads every sleigh. `node tools/sim.mjs` prints the whole table.
- **Smoke:** `npm run smoke` runs the game in Chrome: real keys, clicks and taps, results, the sleighs sheet, saved progress, phone layouts and the finale. Screenshots go to `shots/`.
- **Cover:** `npm run cover` redraws `cover.webp` from the game.
- **Dev links** (`dev.html` only): `?skip=1`, `?level=N`, `?seed=N`, `?fresh=1`, `?bot=player|masher|center`, `?at=done|fin|sheet`, `?side=land|port`, `?hud=1`.
