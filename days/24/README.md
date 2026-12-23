# Day 24: Merry Christmas

A calm flight over a painted winter night. It is Christmas Eve: fly Santa's sleigh over a fjord village, drop presents down
the chimneys and wake up all 14 houses, each with its own welcome. Presents never run out, there is no clock and no way to
lose. One self-contained HTML file, raw WebGL2, every picture and sound made in code.

- **Play:** `sh build.sh`, then open `index.html`.
- **Controls:** arrows/WASD and Space, or mouse and click. Phone: drag anywhere to steer, DROP (or a second finger) drops.
  `R` restarts, `M` mutes, `I` flips up and down.
- **The night** ends when every house is lit. The sky follows your deliveries: 4 houses bring the northern lights, 8 the storm,
  12 a clear night with rising lanterns. It never gets light. Stars come from the longest chain (`STAR2`, `STAR3`).
- **Tune:** every feel value is in `src/02_tune.js`. The 14 welcomes and the wonders (whale, the calm in the storm, lanterns)
  are in `src/11b_alive.js`; the palette (`LOOKS`, `STORM`) and `scene()` in `src/11_game.js`; the drawing in `src/05_gl.js`.
- **Checks:** `npm test` (rules, with test pilots), `npm run smoke` (real Chrome at three sizes), `node tools/perf.mjs`.
  `node tools/shots.mjs [near lit village aur whale storm eye lans end water low high start] [--phone]` takes pictures of
  fixed moments, `node tools/life.mjs` one sheet with all 14 welcomes.
- **Cover:** `npm run cover` draws `cover.webp` (the ending: Santa under the moon among the lanterns).
- **Trailer:** `npm run trailer` records a 10 s trailer in headless Chrome to `trailer/` (git-ignored): the game films itself
  with tab capture, its own sound and MediaRecorder; no ffmpeg. A present down a chimney, the whale under the northern lights,
  the snowstorm, then the lanterns with "Day 24 / Merry Christmas". 1920x1080, 1200x1200 and 1080x1920.
  `node tools/trailer.mjs --stills 1.2,4.4,8.0` previews frames; `node tools/trailer-check.mjs trailer/*.mp4` checks the files.
  Both are staged in `src/13_trailer_dev.js`, which is only in `dev.html`.
