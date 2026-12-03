# Day 3: Hide and Sleigh

A seek-and-find game in a code-drawn winter storybook, after Elsa Beskow. Santa has slipped off into the book: on each page, pan and zoom around the picture and tap to find him among tomtar and look-alikes, and the page turns. Everything you tap answers.

One self-contained HTML file: no libraries, no downloads at runtime, every graphic drawn by code on a small WebGL2 renderer (signed-distance shapes painted as watercolour with sepia ink and paper grain). Open `index.html` with a double-click; it works offline.

## Build and test
- `npm install` once (installs `playwright-core` for the browser checks).
- `npm test`: builds `index.html` and `dev.html` from `src/` and runs the data tests in node.
- `npm run smoke`: desktop and phone smoke with screenshots in `shots/` and `stats().perf`. Uses Chrome at its usual path; set `PW_EXE` for another browser.
- `node tools/perf.mjs`: frame time on this machine's GPU, panning across each page at three zooms and three screen sizes.
- `node tools/shot.mjs "<query>" [w h] [name]`: one screenshot of `dev.html` (for example `"?skip=1&level=1&spot=boat&x=1170&y=900&z=3"`; `?hint=1` brings the robin after 3 s).
- `npm run trailer`: the game records its own ~10 s trailer with sound (tab capture and MediaRecorder in headless Chrome) to `trailer_16x9_1080p.mp4` and `trailer_square_1080.mp4`. It fails if Santa comes into frame on a page.

## Files
| Path | What it is |
|---|---|
| `src/02_gl.js` | The renderer: instanced SDF shapes, watercolour shading, ink, paper grain |
| `src/03_brush.js` | Shape builder with a local frame (place, scale, mirror) |
| `src/04_scene.js` | Painter's order by base y, baked still objects, pokes, particles, speech bubbles |
| `src/05_kit.js` | Cottages, trees, stalls, the Christmas tree, the Yule goat and other props |
| `src/06_folk.js` | Villagers, tomtar, children, animals; Santa's and the look-alikes' specs |
| `src/07_village.js` | Page 1, the village: backdrop (and the shared sky painter), layout, every figure's little story |
| `src/07b_lake.js` | Page 2, the frozen lake: ice, skaters, bandy, ice fishing, sauna, bonfire, and its hiding spots |
| `src/07d_forest.js` | Page 3, the forest: spruces, woodcutters, the charcoal croft, a tomte door in the roots, moose and deer, and its hiding spots |
| `src/07e_farm.js` | Page 4, the farm: the red barn, farmhouse, stable, farm animals (cows, sheep, goats, hens, geese), the barn tomte's porridge, and its hiding spots |
| `src/07f_hill.js` | Page 5, the sledding hill: sled runs, toboggans, a ski jump, slalom, snow forts, the warming hut, and its hiding spots |
| `src/07c_crowd.js` | Crowds: fills each page with busy groups (chatting, queueing, snowball fights, carol singers, skaters…) and look-alikes, away from buildings, paths and Santa's spots |
| `src/08_santa.js` | Santa: hiding (still or moving with the crowd), finding him, the reveal and puff |
| `src/08b_levels.js` | The book's pages, loading a page, the robin hint |
| `src/08c_payoff.js` | The ending on the last page: Santa's whistle, nightfall, the moon and stars, window and lamp lights, the sleigh landing and flying over the moon, the storybook frame |
| `src/09_audio.js` | All sound, synthesised (iPhone unlock on tap) |
| `src/10_input.js` | Camera: drag and coast, pinch, wheel, double-tap, keys |
| `src/11_main.js` | Start card, page turns, frame loop, taps, bell tracker, robin marker, snowfall, `stats()` |
| `src/12_sheet_dev.js` | Dev only: the reference sheet |
| `src/13_trailer_dev.js` | Dev only: the trailer reel and its recorder (`dev.html?trailer=1`) |

Design: `DESIGN.md`. Plan and checks: `tech/PLAYBOOK.md`. Status: `PROGRESS.md`.
