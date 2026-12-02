# Day 2: It's All Downhill From Here

A one-button downhill sled game that runs in the browser as one self-contained HTML file.

## Build and test
- `npm install` once (installs `playwright-core` for the browser smoke).
- `npm test`: builds `index.html` from `src/` and runs the physics rules tests.
- `PW_EXE=/path/to/chrome node tools/smoke.mjs`: desktop and phone smoke with screenshots in `shots/` and `stats().perf`.

`index.html` is the whole game: open it with a double-click, it works offline.
