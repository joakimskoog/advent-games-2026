# Day 14: Silent Light

A cozy 3D walking game inside a snow globe, drawn in code as an isometric miniature with flat colours and bold dark outlines. It opens on the whole snow globe, and the camera slowly sinks through the glass to you. You are a little traveler arriving at a secluded cabin on Christmas Eve. Light the five lanterns on your way up the winding path and find the cabin cold and dark. Fetch firewood from the woodpile by the frozen pond and the box of decorations from the old sled under the big pine. Light the fire and decorate the tree. Find the three hand-made ornaments hidden around the clearing (a candy cane in the snow by the fence, a red bow near the sled and a glass bauble out on the frozen pond) and hang them on the tree. Make hot cocoa: fill the kettle with snow from the drift by the porch, hang it over the fire, wait for the whistle, pour a mug and drink it in the armchair. Then switch on the lights. On the way there are eight little moments to find, all optional: ring the bell, say hello to the robin, build a snowman, leave a carrot for the rabbit, scatter seed for the birds (the tin is on the crate by the shed), make a snow angel, skate on the pond and sit on the bench to watch a shooting star. Snow crunches, the pond is slippery, skates leave marks and your footprints stay in the snow. Outside you hear the wind, an owl, snow sliding off the branches and a wind chime, over a slow, airy ambient piece; step into the cabin and a music box plays *Silent Night* by the crackling fire. When the lights go on, the tree lights up band by band to its star. The traveler steps out onto the porch, where the friends you made come to watch: the robin on the porch post, the birds on the step, the rabbit by the door. The eaves light up bulb by bulb, the windows glow amber, and the camera rises out to the whole snow globe while a music box plays *Silent Night*. It takes about 6 to 10 minutes. There is no timer and no way to fail.

It is one self-contained HTML file, written in raw WebGL2 with its own little engine. Every mesh, light and sound is made in code, and it works offline. You can play with the keyboard, or on a phone with one thumb stick and one big action button.

- **Play:** open `index.html` (double-clicking it works offline).
- **Controls:** WASD or the arrows walk (screen-relative), E or Space interacts, Esc closes a caption or pauses. On touch, put your thumb down anywhere on the left and drag; the round button on the right shows what you can do and appears only when there is something to do.
- **Build:** `npm ci` once, then `npm run build` (writes `index.html` and `dev.html`).
- **Test:**
  - `npm test` runs 102 data checks in Node:
    - **World:** it builds in about 50 ms and the same every time; the whole path is walkable with nothing solid on it; every interactable can be reached on foot from the start (the fire and the tree through the door); the pond is ice.
    - **Walking:** top speed in under 0.3 s and a stop in under 0.3 s; the stick is screen-relative; deep snow is a little slower than the path; ice keeps you sliding when you let go; walls hold; the door lets you in; the edge holds; three minutes of random thumbs never break it.
    - **Story:** the fire needs firewood and the tree needs the decorations (and they say where to find them); the lights need the fire, the tree, all three ornaments hung, the cocoa and all five lanterns, and the tree says what is still to do; looking at things rests a moment so mashing doesn't spam captions; the kettle goes take, fill, hang, whistle, pour, sit; the eight moments each count once (the snowman takes three presses, the rabbit and the birds take their time, the skating takes a little gliding); every interaction can be walked to.
    - **Whole games by bots:** one does everything (about 136 s and all eight moments); a speedrunner (81 s on foot); and a masher that walks straight at each goal holding the button (118 s; it can't skip a step).
  - `npm run smoke` runs 79 browser checks at 1280x720, 390x844 and 844x390:
    - the title and card, Click or Tap to start, and sound unlocking on that first press;
    - the release build ignoring dev links;
    - screen-relative keyboard walking with steps and footprints;
    - the bell (prompt, caption, toast), Esc closing the caption, then pausing and resuming;
    - the snowman, walking in through the door and opening the cutaway;
    - firewood and the box on the pack, the fire, the tree saying what is left;
    - a lantern lighting (and adding a light), an ornament on the HUD, the kettle from hearth to whistle to mug, sitting in the armchair until the cocoa is drunk;
    - hanging the ornaments, then the whole payoff to the end card;
    - Keep wandering and Start again;
    - the touch stick (walks up the screen, stops on lift), the action button, the pause button;
    - the HUD and cards fitting with no overlaps, no console errors, and `stats().perf`.
    - Key frames are saved to `shots/`.
- **Perf:** `npm run perf` makes the bot play the whole evening and payoff at 1x speed on a phone-sized DPR 3 viewport. Use `-- --portrait` for 390x844 and `-- --throttle 6` for a slow CPU.
- **Trailer:** `npm run trailer` records a 9.6 s trailer in headless Chrome to `trailer/` (git-ignored). The game films itself with tab capture, its own sound and MediaRecorder; no ffmpeg. To the *Silent Night* music box: the whole snow globe turning, the camera sinking through the glass to the traveler lighting a lantern, a glide across the frozen pond, cocoa in the armchair by the fire, then the lights coming on at the cabin with the friends at the porch as the "Day 14 / Silent Light" title rises. It makes 16:9 1920x1080, square 1200x1200 and vertical 1080x1920. `node tools/trailer.mjs --stills 0.5,2.8,4.2,5.8,8.6` previews frames; `node tools/trailer-check.mjs trailer/*.mp4` plays the files back and checks the frames and the sound.
- **Cover:** `npm run cover` renders `cover.webp` (480x600) for the advent calendar door: the whole snow globe at the end of the evening, the cabin lit inside the glass and the stars behind, in the middle of the picture. `--globe x,y,halfH` moves it (its centre as fractions of the picture, and the view's half height in metres); `--frame dx,dy,halfH` gives the old close-up of the cabin instead.
- **Dev:**
  - `dev.html` takes:
    - `?skip=1` to start at once;
    - `?at=cabin|pond|inside|ready|lights|payoff|end|friends|bench|angel|chair|sheet` (`friends` is the payoff with the robin, rabbit and birds; `bench`, `angel` and `chair` start that pose) ;
    - `?trailer=1` the trailer (add `&dry=1` to play it without recording);
    - `?done=1` to have every task but the lights done (`sheet` is the locked style reference: the traveler, the robin, the rabbit, the snowman, a pine and the cabin in the game's own light);
    - `?moments=N`, `?bot=full|speed|masher`, `?fast=N` and `?hud=1` (perf overlay).
  - `node tools/shot.mjs "<query>" w h name waitMs` takes a screenshot to `shots/` and prints `stats().perf`.
  - The release build ignores all of these.
- **Docs:** [DESIGN.md](DESIGN.md), [PROGRESS.md](PROGRESS.md), [tech/PLAYBOOK.md](tech/PLAYBOOK.md), [tech/reference/research.md](tech/reference/research.md).
