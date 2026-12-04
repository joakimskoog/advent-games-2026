# Day 4: Santa Claws

A first-person micro-horror in a code-drawn, PS1-style house. You spend Christmas Eve alone, getting the house ready for Santa, while Santa silently appears in the distance and gets closer each time you look away.

One self-contained HTML file: no libraries, no downloads at runtime, every graphic drawn by code on our own small WebGL2 renderer (low resolution, 15-bit dithered colour, vertex snap, fog, point lights with room masks). Open `index.html` with a double-click; it works offline. Target: 60 fps on an iPhone in Safari and on a laptop.

## Build and test
- `npm install` once (installs `playwright-core` for the browser checks).
- `npm test`: builds `index.html` and `dev.html` from `src/` and runs the data tests in node.
- `npm run smoke`: desktop and phone smoke with screenshots in `shots/` and `stats().perf`. Uses Chrome at its usual path; set `PW_EXE` for another browser.
- `npm run perf`: frame rate and render cost on this machine's GPU from every room, at laptop, desktop and phone sizes.
- `npm run trailer`: the game records its own 12 s trailer (never the ending) with sound (tab capture and MediaRecorder in headless Chrome) to `trailer/trailer_16x9_1080p.mp4` and `trailer/trailer_square_1080.mp4`. `node tools/trailer.mjs --stills` saves one frame of every shot to `shots/trailer/` for framing.
- `node tools/shot.mjs "<query>" [w h] [name]`: one screenshot of `dev.html` (for example `"?skip=1&room=tree&lights=on"`).

## Files
| Path | What it is |
|---|---|
| `src/00_head.html` | Page shell: start card, touch controls, prompt, the note, styles |
| `src/01_core.js` | Maths helpers, noise, matrices |
| `src/02_gl.js` | The renderer: shaders (PS1 look, lights, fog, dither), meshes, snow, canvas sizing |
| `src/03_tex.js` | The texture atlas, every texel computed in code |
| `src/04_mesh.js` | Mesh builder: boxes, cylinders, cones, world UVs, baked corner darkening, room per face |
| `src/05_house.js` | The house: rooms, walls and openings, furniture, lights, interactables, colliders |
| `src/06_outside.js` | The garden, forest, road and street lamp, the clock's pendulum |
| `src/07_player.js` | Walking, collision, head bob, footsteps, picking what you look at |
| `src/08_audio.js` | All sound, synthesised; iPhone unlock on tap |
| `src/09_input.js` | Keys, mouse and pointer lock, touch stick, swipe look, Interact and Run buttons |
| `src/09d_santa.js` | Santa: the model, his sightlines by stage, the look-away test (frustum plus sight lines through the walls), looking too long, the walk on the roof, the knocking, the phone, the front door, the bedroom door, the carol going wrong (pure logic, tested in node) |
| `src/09c_tasks.js` | The evening: the task list, carrying one thing, the oven timer (pure logic, tested in node) |
| `src/09e_chase.js` | The payoff: behind you after the present is under the tree, the pause, the sprint, his way through the house (a flow field over the floor), always caught (pure logic, tested in node) |
| `src/10_main.js` | Start card, frame loop, light switching and flicker, interactions, the task line, props, the payoff's sounds, the cut to black and the end card, `stats()`, dev links |
| `src/11_trailer_dev.js` | Dev only: the trailer reel and its recorder (`dev.html?trailer=1`) |

Design: `DESIGN.md`. Plan and checks: `tech/PLAYBOOK.md`. Status: `PROGRESS.md`. Research: `tech/reference/`.
