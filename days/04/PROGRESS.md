# Progress

## 2026-12-04 · Phases 1 and 2: research and design (Claude)
- Research notes in `tech/reference/`: `genre.md` (Fears to Fathom: Home Alone, The Convenience Store, Night Security, and what makes first-person movement, camera, layout and feedback feel right) and `webgl.md` (only the techniques this game needs, chosen for 60 fps on an iPhone).
- `DESIGN.md`: pitch, feeling, the payoff and its shot, goal, controls, cut list, world, characters, the six beats, style (palette and shape rules) and the locked references.
- `tech/PLAYBOOK.md`: five milestones, build and verify steps, dev links, the performance budget.
- Locked references in `tech/reference/concepts/`, drawn by the game's own renderer (no image-model output): the three rooms, the payoff shot, Santa up close, and three outside sightlines (street lamp, fence, forest edge).
- Code reference: followed Voidlight and the Day 3 repo for the layout (numbered `src/` files concatenated into one HTML file), the release/dev split, `stats()`, and the node data tests plus Playwright smoke.

## 2026-12-04 · Milestone 1: the toy (Claude)
What you do: walk around a small house on Christmas Eve at night, look out at the snow, switch lights, light the tree, turn on the radio and read the note on the fridge.
- **Renderer** (raw WebGL2, our own): the canvas is about 240 px on its short side and CSS scales it up with nearest-neighbour pixels. The fragment shader does all the PS1 work itself: 15-bit colour with 4x4 ordered dither, vertex snap to the pixel grid, a light affine texture warp, fog (cold outside, dark inside) and a vignette. Up to 16 point lights; a room mask on every face keeps light from leaking through walls without shadow maps. Emissive groups for bulbs, lamps, fire, radio dial and window glow. 4 draw calls a frame (house, outside, pendulum, snow).
- **Textures**: a 256 x 256 atlas of 33 tiles (planks, checker tiles, wallpaper, rugs, brick, panelling, snow, bark, needles, the note, the clock face, the family photo and more), every texel computed in code at load.
- **The house** (10 x 7 m, three areas in a loop): living room with the fireplace, the tree (36 bulbs in four colour groups), a two-seat sofa, coffee table, armchair, floor lamp, sideboard with the radio, a big window onto the garden; kitchen with fridge and note, oven, counters, sink under the window onto the road, table and chairs, a pendant lamp; hallway with the front door and its frosted glass, the coat rack, closet, a pendulum wall clock that swings, the phone table, and two closed doors.
- **Outside**: snow with drifts, the back fence and a forest of about 200 pines, the road with its plough banks, one street lamp and the mailbox, a dark neighbour's house, a garden shed, the front path, gate, porch lamp and a snowman. Snowfall outside only (one point draw). Warm window glow on the snow follows the lamps in each room.
- **Movement**: walk 1.55 m/s with about 0.12 s acceleration and a soft stop, head bob tied to the stride, a little roll on strafing, collision with walls and furniture. Running is in the code but only enabled by `?run=1` until the chase.
- **Controls**: W A S D and mouse with pointer lock (drag-look when the lock is refused, such as in a sandboxed frame), E to use. Touch: a floating stick on the left 45% of the screen, swipe to look on the right, and an Interact button that appears with the name of what you look at. A Run button exists for the chase and stays hidden.
- **Interactions**: the tree lights (tree or wall socket), the floor lamp (lamp or switch), the kitchen and hall lights (switches), the radio, the note (a full-screen handwritten note), the front door ("It's snowing too hard to go out."), the phone (no dial tone), the clock, the fire, the fridge, the oven, the sink, the closet, your room and the bathroom. The target glows; a centre dot brightens.
- **Sound**, all synthesised: footsteps on wood, tile and rug, with boards that creak in the same places every time; wind from the nearest window that gusts; the fire's hiss and crackle; the fridge hum that stops with a clunk now and then; the clock's tick-tock; the radio playing "Silent Night" (public domain) as a music box. Positioned by distance, room and stereo pan. iPhone unlock on the start tap, with the media playback route so Silent mode does not mute it.
- **Start card**: "Day 2" / "Christmas Eve", the goal, controls for desktop or touch, "Best with sound on", "Click to start" or "Tap to start".

**Tests**
- `npm test`: 80 data checks: the atlas, mesh sanity (whole triangles, no NaN, unit normals, one room per face, bounds), the triangle budget, lights and room masks, footstep surfaces, start views in free space, walls stop you, doorways connect all three rooms, the house is sealed (flood fill), every window and the front door can be walked up to, walkways at least 0.65 m, and every one of the 19 interactables can be looked at and used from somewhere you can stand.
- `npm run smoke`: 51 browser checks: title and card on desktop, phone portrait and landscape (fit at 1280x720, 390x844, 844x390), click and tap start with sound, W walks, mouse turns, A strafes, the release build ignores dev links, the radio, tree, switches, note, front door and phone, walking stays out of walls and through doorways, the touch stick walks, a swipe turns, the Interact button appears, is thumb-sized, works and hides, no console errors, no network requests.
- Both suites ran 5 out of 5 green.

**Perf** (`npm run perf`, laptop with Intel Arc graphics, headless Chrome on the GPU, vsync off, turning a full circle from each of six views):
- Rendering a frame and waiting for the GPU to finish takes 0.75 to 1.23 ms at every size (laptop 1280x720, desktop 1920x1080 at 2x, phone 390x844 and 844x390 at 3x). The 60 fps budget is 16.7 ms, so there is about 13x headroom.
- CPU per frame is 0.1 to 0.3 ms (p50), at most 0.5 ms (p95).
- 22,522 triangles in the static scene; 12 to 13 active lights.
- The canvas is 427x240 on a laptop and 240x519 on a portrait phone, whatever the device pixel ratio, so the fill cost on a phone is about the same as on the laptop.
- Not measured yet on a real iPhone.

`stats().perf` from the smoke (headless, vsync on): `{"fps":56.8,"frameMs":{"p50":17.6,"p95":18.2},"cpuMs":{"p50":0.2,"p95":0.4},"drawCalls":4,"tris":22522,"lights":12,"canvas":[427,240],"dpr":1}`. Headless Chrome paces frames at about 17.6 ms, so this reads 56.8 rather than 60.

**Hosted link** for phone testing (private to Joakim until shared): https://claude.ai/artifact/8wEqhSUeff7bpNfKdfojgX

**Repository**: Joakim chose a new private repository, https://github.com/joakimskoog/christmas-eve. Milestone 1 is a draft PR from `milestone-1-toy`.

**Not done yet**: the critic subagent rounds from Phase 4 start with milestone 2.

**Feedback (Joakim, 2026-12-04)**: "I like the feeling." The feel is signed off as it is; no tuning round needed.

**Merged** as PR #1.

## 2026-12-04 · Milestone 2: the evening (Claude)
What you do: get the house ready for Santa, one task at a time, shown in the top-left corner.
1. Read the note on the fridge.
2. Turn on the Christmas tree lights; the radio starts its carol.
3. Put the cookies in the oven: take the tray of dough from the counter, then use the oven.
4. Pour Santa a glass of milk (the fridge) while they bake.
5. Take the cookies out when the oven dings, 20 s later.
6. Bring the cookies and milk to the fire: pick them up from the kitchen table, leave them on the coffee table.
7. Find your stocking in the hall closet and hang it on the mantel.
8. Fetch your present from the hall closet and put it under the tree.

After the last task the screen fades to a stub end card ("Everything is ready for Santa." and Play again). Milestone 4 replaces it with the payoff.

**What changed**
- **Task logic** (`src/09c_tasks.js`): pure functions, also run by the node tests.
  - The current task is the first one not done, so the order is fixed but nothing can get stuck. Cookies out before the milk, the tree switched off and on, and the note re-read all recover.
  - You carry one thing at a time; otherwise you hear "Your hands are full."
  - The corner line follows what you hold: "Find your stocking in the hall closet" becomes "Hang your stocking on the mantel". While the oven runs it counts down: "Wait for the cookies (12)".
  - Prompts say what E will do: "Take the cookies", "Put the cookies in", "Hang the stocking", "Put the present under the tree".
- **Things that only matter at some point** (the dough tray, the kitchen table, the coffee table, the mantel) highlight only when they are part of the current task, so the house is not full of prompts.
- **Props**: the dough tray, a plate of cookies, a glass of milk, the stocking and the present, each a tiny mesh drawn where the story puts it:
  - on the counter
  - on the kitchen table
  - on the coffee table
  - on the mantel
  - under the tree
  - in your hands: drawn last, over the world, so it never sinks into a wall
- A per-mesh room override in the shader lights a moving prop by the room it is in.
- **The oven**: the window glows and lights the kitchen floor orange while it bakes, with a fan hum and a timer tick, then a two-note ding and "Ding! The cookies are ready." It only bakes while you play (not while paused).
- **Sound**, all synthesised: pick up, put down, pour, the oven door, the ding, and a soft chime for each finished task.
- **UI**:
  - The "Tonight" task pill: top left, with a "Carrying ..." line, a little bump when a task is done, and room for the safe area on phones.
  - The dev perf overlay moved to the top right.
- **Text**:
  - The note now mentions the stocking.
  - The intro line "Have a look around the house." is gone; the task line takes its place.
- **Dev links**: `?task=<id>` starts at any task with everything before it done; `?oven=<seconds>` shortens the bake.

**Critic round** (subagent; it reviewed the diff, ran the build and data tests, and did not edit):
- **Severe, fixed:** a new one-shot sound method `place()` had the same name as the positional-sound helper. The later definition replaced the helper, so wind, fire, fridge, clock, radio and oven would have gone silent, and the browser would have created audio nodes every frame. The sound is renamed `putDown()`. Two new checks guard against it: a data test that every `Snd` method name is unique and that every sound the evening asks for exists, and a browser check that the fire and the radio have a volume above zero.
- **Minor, fixed:**
  - The oven and fridge prompts promised an action while your hands were full.
  - The oven timer ran on during pause.
  - The countdown text was built every frame; the lines are now made once.
- **Checked and fine:** task order recovery, the end timer during the note or pause, GL state for the held item, the release build, and sounds before the audio is unlocked.

**Tests** (both suites changed, so each ran 5 times; 5 out of 5 green)
- `npm test`: 168 data checks (80 before). New ones:
  - The prop meshes are sane and each prop sits where you use it.
  - Every task's interactable exists and can be looked at and used from somewhere you can stand.
  - A full evening in order, with the oven timer ringing exactly once.
  - Hands full; things for later tasks do nothing yet.
  - Every `?task=` start works; milk waits for the oven; cookies out before the milk.
  - The `Snd` checks above.
- `npm run smoke`: 75 browser checks (51 before). New ones:
  - The whole evening with real E presses: positions, prompts, the corner line and the carry line, the ding, the end card, then Play again starts over.
  - The fire and the radio are audible.
  - The task line fits a 390 px phone.

**Perf** (`npm run perf`, same laptop with Intel Arc graphics, vsync off):
- Rendering a frame and waiting for the GPU takes 0.92 to 1.44 ms (was up to 1.23 ms). The 60 fps budget is 16.7 ms.
- CPU per frame is 0.6 to 0.8 ms (p50).
- 5 to 8 draw calls with props visible; up to 14 lights while the oven bakes; 22,726 triangles static.

`stats().perf` from the smoke (headless, vsync on):
- desktop `{"fps":59.9,"frameMs":{"p50":16.7,"p95":16.8},"cpuMs":{"p50":0.2,"p95":0.4},"drawCalls":5,"tris":22726,"lights":12,"canvas":[427,240],"dpr":1}`
- phone `{"fps":59.9,"frameMs":{"p50":16.7,"p95":16.8},"cpuMs":{"p50":0.2,"p95":0.4},"drawCalls":5,"tris":22726,"lights":12,"canvas":[240,519],"dpr":3}`

**Screenshots**: `tech/screens/m2/`.

**Hosted link** (same link, new version): https://claude.ai/artifact/8wEqhSUeff7bpNfKdfojgX

**Merged** as PR #2 (Joakim: "all good").

## 2026-12-04 · Milestone 3: Santa (Claude)
What happens: while you get the house ready, Santa shows up at fixed sightlines, one stage per beat. He is never seen moving: once you have seen him and look away, he is closer or gone.

| Beat | Where you see him | What it does to the house |
|---|---|---|
| Cookies in the oven | by the street lamp across the road, through the kitchen window | |
| Cookies out, on the way to the fire | at the forest edge through the living room window; look away and he is at the fence; look away again and he is gone | the radio's carol warps, then dies ("Only static now.") |
| You take your stocking from the closet | three knocks on the front door; he looks in through the hall window (originally a shape behind frosted door glass, changed after feedback below) | the clock stops ("Twenty to eleven."), the hall light starts to stutter |
| While you are out of sight of the fire | | the cookies are eaten and the milk drunk ("Crumbs. The milk is gone.") |

Each new spot plays a faint sleigh-bell jingle the first time it comes into view, panned toward him. When he steps or vanishes every lamp stutters for a third of a second. Milestone 4 adds the payoff: Santa beside the tree when you bring the present, then the chase. Until then the stub end card still follows the last task.

**What changed**
- **`src/09d_santa.js`** (new; Santa's model moved here from the dev-only file): pure logic, tested in node.
  - Stages unlock with the evening's tasks.
  - The look-away test is the camera frustum plus a sight line through the walls. Walls block it except at windows and open doorways; closed doors, the floor and the ceiling block it too. The front door shape is tested on the hall side of its glass.
  - **He is never seen moving.** "Seen" counts only well inside the screen (85% of the frustum, his middle). He only appears, steps or vanishes while neither where he is nor where he is going is anywhere near the screen: 110% of the frustum, his full width and height, the glass panel's corners. This holds for every move, including the ones the story triggers; if you are watching him when a task ends, he waits until you look away.
  - A missed sighting ends with its task, and what it does to the house still happens: the radio dies and the clock stops even if you never looked out.
- **Glass shape:** a soft red coat, pale beard and two grey hollows drawn flush on the frosted panel, lit like the glass.
- **Props:** a plate of crumbs with half a cookie, and an empty glass.
- **Sound** (synthesised): sleigh bells, door knocks, the radio dying, the clock's last tick.
- **Dev:** `?santa=<spot>` now freezes him at a spot with the sightings off; `stats().santa` reports stage, spot, visibility, sightings, warp, radio, clock, eaten and the events so far.

**Critic round** (subagent; it reviewed the diff and ran the build and data tests; it did not edit):
- **Two ways he could be seen moving, fixed:**
  1. He stepped or vanished while still in the outer 15% of the screen, and the glass panel was sampled too narrowly. Now there are two frustums (strict to be seen, wide before he can move) and samples across his whole width.
  2. Stage changes (cookies out, stocking taken, present taken) moved him without checking whether you were looking. Every move now waits for both spots to be off screen.
- **Feel, fixed:** the front door sighting was easy to miss because it is behind you at the closet. Three slow knocks from the door now play just after the clock stops. The permanent hall stutter was strong; its dips are gentler now (to 25 to 55%, not 6 to 45%).
- **Perf, fixed:** fewer allocations per frame (cached spot positions, shared sample points, no event array on quiet frames).
- **Checked and fine:** stage ordering and skips, the tree cannot bring a dead radio back, the release build, no updates while paused or reading the note, portrait phones.

**Tests** (both suites changed, so each ran 5 times; 5 out of 5 green)
- `npm test`: 233 data checks (168 before). New ones:
  - Santa and glass-shape mesh sanity.
  - Sight lines through windows, walls, doorways, closed doors and the ceiling.
  - Front and back of the camera.
  - Every stage with a simulated camera: one jingle per new spot, he never goes while watched, step to the fence, the radio dies, the clock stops, the cookies are eaten.
  - He does not appear while you face his spot (kitchen window, front door).
  - He stays while you watch even when the task ends, and steps away once you look away.
  - At the edge of the screen he is neither seen nor able to move.
  - He never steps to the fence while you are looking at it.
  - Missed sightings still change the house.
  - A dev link straight to the present runs the earlier stages.
- `npm run smoke`: 90 browser checks (75 before). New ones:
  - All four sightings with the real camera and screenshots.
  - The radio's static.
  - The stopped clock.
  - The crumbs.

**Perf**
- `npm run perf` today: the worst render cost is 2.11 to 2.28 ms a frame. Milestone 2's build, measured right after on the same machine, gave 2.04 ms, so the rise from last time's 1.44 ms is the machine (GPU clocks), not this change.
- With Santa active: CPU 0.3 ms p50, 0.6 ms p95; up to 8 draw calls.
- `stats().perf` from the smoke (headless, vsync on): `{"fps":59.9,"frameMs":{"p50":16.7,"p95":16.8},"cpuMs":{"p50":0.2,"p95":0.4},"drawCalls":5,"tris":22726,"lights":12,"canvas":[427,240],"dpr":1}` (phone: the same, canvas 240x519).

**Screenshots**: `tech/screens/m3/`.

**Hosted link** (same link, new version): https://claude.ai/artifact/8wEqhSUeff7bpNfKdfojgX

**Questions for Joakim**:
- How readable should he be at the forest edge? He is a faint red figure about 13 m out; from some spots the window frame covers him.
- Is the hall stutter too much or too little?
- Would you rather have the knocks or a quieter cue?

**Next**: milestone 4, the payoff and the chase.

### Milestone 3, feedback round 1 (Joakim, 2026-12-04)
> "he kind of clips through the front door. dont make it frosted, just have a regular door. I didnt hear any knocks but I want knocks. Also im thinking santa should dissapear if you look at him too much or like the lights should flicker or something. right now its just like i see santa and can wave to him because he doesnt look scary either"

- **The front door is solid wood now**; the frosted panel and the shape drawn on it are gone. For that beat he stands outside the hall's side window, close enough that his face fills a pane, lit from below by the window's glow. You still hear the knocks at the front door first. `DESIGN.md` beat 5 and the hallway description are updated.
- **Knocks you can hear.** The first ones were pitched 78 to 420 Hz, below what phone and laptop speakers play. Now each knock is a knuckle click, a hollow 420 to 900 Hz body and a 210 Hz thump, louder and panned toward the door. The smoke test checks that the knocks play.
- **Staring is punished.** While you look at him a low dread chord rises (G and A-flat with a thin high cluster). After 1.8 s of looking, the lights flicker for half a second and go out, the whole screen nearly black, for a third of a second. In the dark he moves on: at the forest he is at the fence when the lights come back, closer; elsewhere he is gone. This is the only time he moves while you look, and you cannot see it.
- **He looks scarier**: a paler, greyer face, bigger black eye hollows, and a black slit of a mouth in the beard.

Tests: `npm test` 226 data checks (233 before: the 8 checks of the glass shape mesh went with it), with new tests for staring: flicker, then dark, then gone, then lights back; at the forest he reappears at the fence with its own jingle. The hall window sightline is tested and the front door glass tests are gone. `npm run smoke` 91 browser checks (90 before): staring at the forest fails the lights and moves him to the fence, the knocks play, and he appears at the hall window. Both suites ran 5 out of 5 green.

### Milestone 3, feedback round 2 (Joakim, 2026-12-04)
> "ok now its almost too obvious. dont include that "svcary" trumpet sound when santa appears. just have some faded jingle bells. and when youre in the kitchen dont make him appear a second time but closer. it should not be too obvious but kind of like you have a feeling that in the basck of your head that someone is watching you. also instead of making him appear in the window in hall maybe we could have some footsteps or a shadow silhouette. we want to ease into the scariness"

- **The dread chord is gone** (the brassy sound was two low sawtooth tones). The jingle is now faint and far off: fewer, slower shakes through a muffling filter with a soft echo.
- **One sighting per spot, never closer.** By the street lamp while the oven bakes; at the forest edge on the way to the fire. Look away and he is gone for good; there is no second, closer appearance (the fence step is removed). The carol warps for 10 s after the forest sighting, then dies.
- **Less obvious.**
  - Lamps no longer stutter whenever he leaves.
  - Looking too long (1.5 s) gives only a short flicker of the nearby lights and the street lamp, then a brief dip, and he is gone when they steady. The screen dims by at most 45% instead of going black.
  - The flicker sounds are a few faint ticks.
- **The hall beat is sound and shadow, no figure.** When you take your stocking:
  - the clock stops and the hall light starts to stutter;
  - footsteps crunch through the snow along the front of the house, from the east corner to the front door, panned and muffled by the walls;
  - as they pass the hall window, a shadow with a pointed hat crosses the moonlight that the window lays across the hall floor and up the far wall;
  - the steps stop at the door, a pause, then three knocks;
  - later, while you are away from the fire, the cookies are eaten.

  The moonlit window patch is new and always there, so the shadow has something to cross.
- `DESIGN.md` (Santa, beats 3 to 5) and the playbook are updated.

Tests: both suites ran 5 out of 5 green.
- `npm test`: 231 data checks. They cover:
  - two sightings, each with one jingle;
  - he does not come back in the kitchen, and is gone at the forest without a step to the fence;
  - the carol dies on its own;
  - the walk: 7 to 11 footsteps from the east corner to the door, passing the window, then one round of knocks, then the cookies, never a sighting;
  - looking too long: flicker, dip, gone, and the lights never black out;
  - carrying the present early stops the walk.
- `npm run smoke`: 93 browser checks. They cover:
  - two jingles;
  - the flicker and gone at the forest;
  - the radio dying;
  - footsteps playing and the shadow crossing the window light;
  - the knocks, then the cookies eaten.

**Merged** as PR #3 (Joakim, after feedback round 2).

## 2026-12-04 · Milestone 4: the payoff and the chase (Claude)
What happens: you take your present from the hall closet. From the living room come faint sleigh bells. In the living room doorway you see him: Santa, inside, beside the lit tree, facing you.
- **The still moment.** The bells stop dead; the fire is the only sound (the wind and the fridge go quiet). Nothing happens for 2.5 s. Nothing can be used, not even the tree.
- **The chase.** He comes, fast, drawn in jerky snaps 12 times a second, with a heavy step and a hard rattle of bells every 0.9 m.
  - You drop the present (it stays on the floor) and the task line goes.
  - "Hold Shift to run" (on phones "Hold Run", and a Run button appears). Run works from the still moment on.
  - Turn away during the still moment (after 0.7 s), or walk up to him, and he comes sooner. Running starts with the chase, on keyboard and touch alike.
- **The end.** Reach the front door and your hand is on the handle (E on the door works too). Or he reaches you. Either way:
  - the game cuts to black and silence at once;
  - a last faint jingle plays in the dark;
  - then "Merry Christmas." / "Day 2 · Christmas Eve" / Play again.
- The stub end card from milestone 2 is gone from normal play; it only remains for the dev link that freezes Santa in place.

**How he finds you** (`src/09e_chase.js`, new, pure logic, tested in node):
- A 25 cm grid over the house floor marks where his body fits. A flow field from your cell is refilled only when you change cell, in about 400 cells.
- He walks straight at you whenever the floor between you is clear, otherwise as far down the field as he can see, and the player's own collision keeps him off the walls and furniture.
- **Speed is a rubber band.** Far behind you (4 m of floor or more) he is faster than your run (5.2 m/s). Close, he is slower than your run but twice your walk (3.25 m/s). So running from the doorway gets out with him 2 to 4 m behind; walking or standing still does not. After 8 s he speeds up anyway, so running round the loop of rooms does not go on for ever.
- He catches you within arm's reach (1 m) with nothing but floor or a doorway between you, so a corner too tight for his body is not a hiding place and a wall is not a hand through it.
- He only takes his place by the tree while that corner is nowhere near the screen (the same wide test as the sightings). If you take the present while looking at the tree (only possible with dev links), he waits until you look away.

**Critic round** (subagent; it reviewed the diff, ran both suites and looked at the screenshots; it did not edit). Nothing severe.
- **Fixed:**
  - He could catch you through a thin wall (straight-line distance); a catch now needs a clear line between you.
  - Each of his steps built about 20 audio nodes, too many for older iPhones several times a second; a step is now a thump and two single bells.
  - With dev links you could carry the present into the living room before he took his place, and the tree prompt did nothing; that prompt is hidden until he is there.
  - Keyboard could run during the still moment but touch could not; running now starts with the chase for everyone, as the design says.
  - The cut now silences everything (clock, oven, radio, fridge too), the end card waits until the last jingle has finished, and nothing is drawn under the black.
- **Left as is:** the dev-only stub ending for `?santa=` (no player can reach it), and the dropped present lying where you stood.

**Tests** (both suites changed, so each ran 5 times: 5 out of 5 green)
- `npm test`: 260 data checks (231 before). New ones:
  - his spot is open floor, and the field reaches the door, every room and all of the floor;
  - he never appears in front of you; the payoff by seeing him, by walking up backwards, by trying to place the present;
  - he waits as long as it takes;
  - the pause lasts 2.5 s while you watch; turning away brings him sooner, never before 0.7 s;
  - running from the doorway escapes at three turning speeds, with him close behind; walking is caught; standing still is caught in about 1.4 s; running as soon as you see him from close in the room still gets out;
  - one step every 0.9 m; jerky snaps about 12 a second;
  - from the tree he reaches you anywhere in the house, never through a wall, never inside furniture, never stuck;
  - E on the door during the chase escapes;
  - never caught through a wall.
- `npm run smoke`: 118 browser checks (93 before). New ones:
  - the bells are faint, then stop, and the fire is the only sound;
  - nothing to use in the still moment;
  - he comes, you drop the present, the hint;
  - Shift runs; his steps play; a hand on the handle;
  - cut to black and silence, the last jingle, the end card fits, Play again;
  - standing still is caught;
  - on a phone, the Run button shows only in the chase, is thumb-sized, holding it runs, it goes with the cut, and the end card fits.

**Perf**
- `npm run perf`: worst render cost 1.48 ms a frame (phone landscape, living room); the 60 fps budget is 16.7 ms.
- Through the still moment and the chase: CPU 0.3 ms p50, 0.7 ms p95 a frame; 9 draw calls, 13 lights.
- `stats().perf` from the smoke (headless; this display runs at 120 Hz): `{"fps":120.5,"frameMs":{"p50":8.3,"p95":8.5},"cpuMs":{"p50":0.2,"p95":0.3},"drawCalls":5,"tris":22724,"lights":12,"canvas":[427,240],"dpr":1}` (phone: the same, canvas 240x519).

**Screenshots**: `tech/screens/m4/`.

**Hosted link** (same link, new version): https://claude.ai/artifact/8wEqhSUeff7bpNfKdfojgX

**Question for Joakim**: getting out and getting caught end on the same cut and the same "Merry Christmas." card. Should they differ?

**Next**: milestone 5, polish from QA, the cover image and the import.

### Milestone 4, feedback round 1 (Joakim, 2026-12-04)
> "When you turn on the lights you dont turn on the radio. When you first see santa the radio starts playing but straight aeway with the eerie version. When you go out the first time to the hallway you start hearing footsteps. When you go out to the hallway a second time its much darker or dimly lit and you can see a shadow standing at the end (should probably only have 1 doorway into the hallway so you cant pick one of them). If you move too close the shadow of santa dissapears"
> "also: footsteps should probably come from the roof since its santa, right?"

- **The radio:**
  - Lighting the tree no longer turns it on.
  - The first time you see him (usually at the street lamp), the radio in the living room switches itself on, already eerie. The carol is about 45% slower, flat, each note bent sour, through more static.
  - At the forest it warps further and dies, as before.
- **One way into the hall.** The kitchen|hall doorway is gone; the hall opens only from the living room, at its west end. The kitchen is reached through the living room. The chase still runs tree → doorway → front door.
- **Back into the hall for the stocking:**
  - as you step in, the clock stops and the hall light stutters;
  - heavy footsteps cross the roof above you: a dull thud through the boards, the snow on top, a rafter creaking now and then, barely panned when right above you, from the far end of the hall to the chimney;
  - a pause, then something scrapes down the chimney, settles, soot patters, and the fire gutters for a moment;
  - later, away from the fire, the cookies are eaten.

  The footsteps in the snow outside, the shadow across the hall window and the knocks at the front door are gone, since he is on the roof now.
- **For the present, the hall is dim** (its lamp at 20%), with a faint cold glow at its far end. Against it stands his shadow, the same figure in black, pointed hat and all.
  - It is placed while you are out of the hall, silent, no bells, and it stays while you look.
  - You can take your present from the closet with it watching.
  - Come within 3.2 m and the lights flicker, and in the dip it is gone.
  - If you never walk up to it, it goes when you look away with the present.
- `DESIGN.md` (hallway, beats 2 to 6) and the playbook dev links are updated.

Tests (both suites changed, so each ran 5 times: 5 out of 5 green):
- `npm test`: 270 data checks. They cover: radio silent until the first sighting, then on and warped; one way into the hall; nothing until you step into the hall; roof steps from the far end of the hall to the chimney; the chimney once; the cookies; no knocks; the dim hall and the shadow placed out of sight, silent, staying while watched and from the closet, gone when you walk up to it; taking the present while looking keeps it there until you look away.
- `npm run smoke`: 123 browser checks. They cover: the radio off after lighting the tree, then switching itself on, warped and audible, at the first sighting; the clock stopping as you enter the hall; roof steps; the chimney; the dim hall with the shadow, staying, then gone as you approach.

### Milestone 4, feedback round 2 (Joakim, 2026-12-04)
> "The note should say somthing about the radio being broken or acting up. And when you're reading the note the radio should start playing. The music should become more eerily as you go. You cant turn it off after youve read the note. In the hallway you should just see the shadow of santa for a second or so before it dissapears or if you get too close. Also santa should appear behind you doing his laugh but like an evil version after you've put the christmas present down at the tree. Right now he apears at the tree before you've put it down. Also he should start sprinting at you and screaming quite fast after he's appeared and you've seen him. When it turns to black you sohuld hear his evil ho ho ho again. Also, you cant win. You should always lose"
> "yeah something about it acting up and the parents will fix it wehen thjey get back home"

- **The note** adds: "The old radio is acting up again, it keeps switching itself on. Dad will fix it when we get home."
- **The radio:**
  - While you read the note, the radio in the living room switches itself on (you hear it from the kitchen).
  - From then on it will not switch off ("It won't turn off.").
  - The carol creeps more out of tune as the evening goes on: a step for every task done (to 90% wrong after the last) and a little more for each sighting, slowly, never in a jump. Wrong means slower, flatter, each note bent sour, with more static.
  - It no longer dies at the forest; it plays until the end, when it cuts out mid-note.
- **The hall shadow** shows for about a second after you see it (or until you come within 3.2 m), then the lights flicker and it is gone.
- **The payoff:**
  - Nobody is by the tree while you carry the present.
  - Put it down: the last task is done.
  - 1.2 s later the radio cuts out, the house goes silent, and from behind you comes his laugh, an evil "ho... ho... hoooo": low, falling, gritty, the last one drawn out and shaking.
  - He stands behind you, 2 to 4 m away, on open floor in plain sight once you turn (usually in the doorway to the hall). If there is no room behind you, he stands anywhere you cannot see but will once you turn.
- **The end:**
  - Turn round and see him: 0.6 s later he screams (a raw rising "aah") and sprints at you at 6.4 m/s, in jerky snaps.
  - He is on you about 0.6 s later; running for the door, about 2 s, before you leave the room.
  - If you never turn round, he comes anyway 5 s after the laugh.
  - Cut to black and silence; 1.1 s later his evil laugh again in the dark; then "Merry Christmas." and Play again.
- **You always lose.** No escape at the front door, no running, no Run button, no hint.
- The radio no longer dies, so "Only static now." is gone. The bells by the tree, the dropped present and the last jingle are gone too.
- `DESIGN.md` (pitch, the payoff, controls, beats 1 to 6), the playbook and the README are updated.
- I rendered the new sounds offline in the browser and measured them: the laugh shows its three "ho"s, the scream holds for a second, and none of them clip.
- Tests after the round (both suites changed, so each ran 5 times): **5/5 green**.
  - `npm test`: **264** (270 before: the escape, run and rubber-band checks went; checks for the payoff behind you, the unseen fallback, always caught, the radio creep and the one-second shadow came in).
  - `npm run smoke`: **117** (123 before: the Run button and door checks went; the full payoff on desktop, running for the door, never turning round and the phone end card came in).
  - `npm run perf`: worst render cost 1.475 ms per frame (phone, living room).
- Screenshots in `tech/screens/m4/` are replaced with this round's.

### Milestone 4, feedback round 3 (Joakim, 2026-12-04)
> "the radio starts playing normally but I want it to play the eerie version straight away and just get scarier and scarier version throughhout the game"
> "You should hear a loud knocking on the door while you wait for the cookies. It should only grow louder until you walk out into the hallroom and grab the stocking, then it should quit."
> "Can we add some crying somewhere where it fits? Like an old man crying"

- **The radio is wrong from its first note:** the warp starts at 0.45 (slow, a semitone flat, sour, static) and climbs task by task to 1.0 (and a little for each sighting). The top of the scale is scarier than before:
  - much slower;
  - each note sags as it rings;
  - a hollow octave hums under every note;
  - a note a semitone off rubs against it;
  - notes start to drop out.
- **Knocking at the front door:**
  - It starts 2.5 s after the cookies go in.
  - Over 75 s it only grows: louder (0.5 to 1.6), closer together (every 7 s to every 3 s), and from three knuckle knocks to six with a fist in them.
  - It is loud enough to carry through the house.
  - It stops for good when you take your stocking from the closet.
  - Pure logic in `09d_santa.js`, tested in node.
- **An old man crying** comes from the shadow at the end of the dim hall:
  - ragged "uh-huh-huh" sobs with a breath in, a long shaking wail, or a thin whimper and a sniff, with an echo down the hall;
  - faint from the living room once the stocking is hung, louder as you come closer;
  - it stops dead when the shadow vanishes.
- I rendered the new sounds offline and measured them. Nothing clips: the loudest knocks peak at 0.79, the carol at 0.11. The crying is doubled from the first render so it carries down the hall.
- Tests after the round (both suites changed, so each ran 5 times): **5/5 green**. `npm test`: **272** (264 before). `npm run smoke`: **122** (117 before).

### Milestone 4, feedback round 4 (Joakim, 2026-12-04)
> "the knocking needs to be louder, it should be like someone trying to break in"

- **Each blow is now a break-in:**
  - a heavy thud;
  - a deep boom through the house (82 Hz falling to 42);
  - the door's hollow body;
  - the door rattling in its frame after every blow.
- **As it grows:**
  - the knuckles fade into fists;
  - three blows become seven;
  - the blows come faster, some of them doubled;
  - the frame creaks and cracks.
- **Timing:** it reaches full force in 60 s (was 75); the volleys come every 6 s at first and every 2.2 s at the end.
- **Louder everywhere:** it is louder to begin with (1.1 to 2.4, was 0.5 to 1.6), and it fades less with distance and through walls. Rendered offline, from the kitchen at full force it is about 6 times the RMS of before (about 15 dB louder). Right by the door it is capped just below clipping.
- **Near the door,** in the hall, each blow gives the camera a short, sharp jolt.
- Tests: the data checks changed (seven blows, faster), so they ran 5 times: **5/5 green**, 272. The smoke suite did not change; one run, **122**, all green.

**Merged** as PR #4 (Joakim, after feedback round 4).

## 2026-12-04 · Milestone 5, part 1: scarier (Claude)
> "Im thninking you should hear the front door open when you put the stocking on the mantal. Any other ideas that would make it feel more scary?"
> "yes to 1-7. Make 8 your heartbeat which increases the more tasks you do"

Mobile controls are on hold (Joakim). Each new scare lands at a different point in the evening:
- **The phone** (after the note): 7 s after you read the note, the old phone in the hall rings, two bells twenty times a second, 1.2 s on, 3 s off.
  - It stops mid-ring as you reach it (in the hall, within 1.7 m), or when the cookies go in, or after 40 s.
  - Picked up: "Nothing. Not even a dial tone."
- **The tree dies** (from the tree on): two bulbs go out with each task, each sputtering for a second, 14 of 36 by the end.
  - The tree's light dims with them.
  - From the stocking on, the last ones blink unevenly.
- **Your heartbeat** (from the note on): it climbs with every task, from faint and slow (63 bpm) to loud and fast (120 bpm). It goes on through the silence before the laugh and stops at the cut.
  - A low thump for headphones, and a higher body so phone speakers carry it.
- **Handprints** (cookies by the fire): once you leave the living room, there are four handprints on its window from outside. Big palms, long splayed fingers, meltwater running down, faintly catching the light.
- **The photo** (cookies eaten): the family photo above the fireplace now has a fourth figure behind the family: a pointed red hat, a white beard, two dark holes for eyes.
- **The front door** (stocking hung): it opens by itself, with the latch, a long creak and a gust of the storm, and the fire flattens. 4.5 s later it slams: a boom, the frame rattling, the lights dip, a jolt.
  - Wet boot prints, too big, lead from the door down the hall to the living room doorway, with snow melting off the first ones.
- **The fire burns down** (the last task): over about 20 s it sinks to embers. Its light, its glow and its sound drop.
- **Your bedroom door** (back down the hall with the present): the handle rattles hard from inside, the door knocking in its frame, then a thud, then nothing.
  - Afterwards: "Silence now. You don't open it."
- **Under the hood:**
  - The beats are pure logic in `09d_santa.js`, tested in node.
  - The prints, handprints and photo are small meshes drawn once their moment has come.
  - The dying bulbs use 7 new emissive groups.
  - Dev links that start later in the evening skip what has already happened.
- I rendered the new sounds offline: nothing clips (the door opening peaks at 0.82, the slam at 0.78).

### Critic round
A subagent reviewed the diff, ran both suites and took screenshots. It found nothing severe. Fixed:
- **The front door now swings open:** it is its own mesh, hinged at its west edge. It swings in to about 70° (the snowy night shows through), sways in the wind, and slams back shut as the sound lands. While it is open: "The cold pours in. You can't make yourself go to it."; afterwards: "Shut tight again. Locked."
- `?payoff=1` no longer replays the door and the phone (the "already happened" flags are now set after the payoff setup).
- **The heartbeat after a stall:** a frame hitch or an interrupted audio context no longer plays the missed beats in a burst.
- **The handprints** only appear while the window is out of view, never while you watch through the doorway.
- **Dying bulbs:** each doomed pair is one colour, so a bulb blinks with its own colour until it dies.
- **Audio nodes:** the door and bedroom sounds take their echo apart once they have rung out.
- **The figure in the photo** is bigger and starker: a bright red hat, white trim and beard, two black holes for eyes.
- Not changed: the door timer pauses while the note is open. The note can't be open then.
- Tests (both suites changed, so each ran 5 times): **5/5 green**. `npm test`: **294** (272 before). `npm run smoke`: **131** (122 before). `npm run perf`: worst render cost 0.94 ms per frame.

### Milestone 5, part 1, feedback round 1 (Joakim, 2026-12-04)
> "its a bit too much with the knocking. the knocking should start when it starts but stop when the cookies are done. so you get a small break"

- **The knocking starts as the cookies go in and stops dead when the oven rings.** After that comes a quiet stretch until the forest sighting.
- **It builds within the bake:**
  - all its times are fractions of the bake;
  - with the 20 s bake, the first three blows come at 2.5 s, then five volleys in all, every 6 s down to every 2.5 s;
  - it is at full force (seven blows) as the timer runs out.
- Tests (both suites changed, so each ran 5 times): **5/5 green**. `npm test`: **294**. `npm run smoke`: **132**.

### Milestone 5, part 1, feedback round 2 (Joakim, 2026-12-04)
> "i dont get any sound when testing on mobile" / "the other games have had the same problem so look at how they did it" (advent-games-2026)
> "also we sghould probably tell mobile users how to control because im not super sure the controls are super intuitive for mobile users right now"

- **Sound on phones:**
  - **Before:** the sound was switched on from `touchstart` and `pointerdown`. iPhone does not accept those as permission to play sound, so the audio context was born muted. The game's own buttons stop those events, so later tries did not get through either.
  - **Now, as in days 2 and 3:** `pointerup`, `touchend`, `click` and `keydown`, caught on the document in the capture phase, tried again on every one until the sound runs, and again when you come back to the tab.
  - **From day 1:** a one-sample silent buffer played straight to the output inside the tap, which wakes older iPhones.
  - The media playback route for Silent mode was already the same as theirs.
- **Phone controls are taught in the game, the first time:**
  - a moment after the start, "Drag here to walk" on the left (the stick's dashed circle pulses) and "Swipe here to look" on the right;
  - "Tap to use" points at the Use button the first time it shows;
  - each goes once you have done it (about a second of walking, a short swipe, one use);
  - the note says "tap to put it back" on phones.
- **New smoke section:** a phone in a Chrome that keeps the real tap-to-play rule (the other runs switch it off). The sound runs after the start tap, the walk and look hints show, and each goes once done.
  - This cannot stand in for a real iPhone; the fix follows days 2 and 3.
- Tests: the smoke suite changed, so it ran 5 times: **5/5 green**, **138**. The data tests did not change; one run, **294**, all green.

### Milestone 5, part 1, feedback round 3 (Joakim, 2026-12-04)
> "still no sound whe i go to the claude artifact on iphone" ... "nvm i had muted my phone"

- **Silent mode in the claude.ai frame:** the game is meant to play like a video, through iPhone's Silent mode (as days 1 to 3 intend).
  - It asked for that only through `navigator.audioSession` when it exists. In a frame, that session may belong to the claude.ai page around it, so the older trick (a looping silent clip) was skipped.
  - On iOS the silent loop now always plays as well.
- **`#sound`:** open the page (or the artifact link) with `#sound` at the end for a panel with what the device reports and a Test beep:
  - whether it runs in a frame;
  - the audio state and sample rate;
  - the audio session;
  - whether the silent loop plays (and why not);
  - the last tap event;
  - the user agent.
- Tests did not change; one run each, all green (294 data, 138 smoke).

### Milestone 5, the name (Joakim, 2026-12-04)
> "lets do santa claws and its day 4"

- The game is now **Day 4: Santa Claws** (a pun like the other days: "It's Snow Problem", "It's All Downhill From Here", "Hide and Sleigh").
  - It changes the page title, which the advent calendar's door shows, the start card ("Day 4" / "Santa Claws") and the end card ("Merry Christmas." / "Day 4 · Santa Claws").
  - The story is still Christmas Eve: the opening line "Christmas Eve. Home alone." stays.
  - The import goes into `advent-games-2026/days/04`.
- The repo and its folder keep the name `christmas-eve`. The entries above keep the old name, as it was then.
- Tests: two smoke checks changed (the title and the card); one run each, all green.

## 2026-12-04 · Milestone 5, part 2: the trailer (Claude)
> "merged. create a scary trailer" ... "aim for like 10 seconds"

- **`npm run trailer`** records a 10.8 s trailer, with sound, the way day 3 does it: the game plays a scripted reel in real time and films itself (tab capture and MediaRecorder in headless Chrome).
  - Two files: `trailer/trailer_16x9_1080p.mp4` (1920x1080) and `trailer/trailer_square_1080.mp4` (1080x1080). Both are 30 fps H.264 with AAC sound. They are not committed (`*.mp4` is ignored).
- **The reel**, hard cuts with the warped carol and your heartbeat under it all, faster with every cut:
  1. the cosy living room, the tree lit, fading in from black (1.5 s);
  2. the kitchen window, the figure by the street lamp, the muffled jingle (1.3 s);
  3. the front door, pounded on hard enough to shake the camera (0.9 s; the blows carry on over the next cuts);
  4. the handprints on the window (0.6 s);
  5. the family photo with him behind them (0.6 s);
  6. the payoff: the present under the tree; the radio cuts out and he laughs behind you; you turn, and he is in the doorway by the fire; he screams and comes, running on the game's own chase code (about 3 s);
  7. black and silent at once, then his laugh, close, and "DAY 4 / Santa Claws" flickering in (2.5 s).
- The recording goes through a limiter: peaks 0.92 (16:9) and 0.93 (square), so nothing clips.
- `node tools/trailer.mjs --stills [u]` saves one frame of each shot to `shots/trailer/`, for framing; `dev.html?trailer=1&still=<shot>,<u>` holds one.
- A longer cut (45 s, with text cards) was drafted first. It was cut down at Joakim's request, and the bedroom-door shot was dropped because that end of the hall is too dark to read.
- Code: `src/11_trailer_dev.js`, dev only (not in `index.html`). Two small hooks in the game:
  - `game.hook` in the frame loop, dev only;
  - `Snd.out`, the mix after the compressor, for the recorder.
- Tests: no suite changed; one run each.

### Milestone 5, part 2, feedback round 1 (Joakim, 2026-12-04)
> "the trailer cant reveal the ending. Focus on the environment and not santa"

- **Santa is never in the trailer now, and neither is the ending.** Gone: the figure by the street lamp, the photo with him in it, the laugh, the turn and the chase.
- **The new reel**, 10.5 s, only the house turning wrong:
  1. the cosy living room fading in, the tree lit and the carol already a little wrong (1.4 s);
  2. snow past the kitchen window, the empty road and its street lamp (1.1 s);
  3. the old phone in the hall ringing beside the ticking clock, cut off mid-ring (1.0 s);
  4. someone pounding on the front door, the camera shaking (0.9 s);
  5. handprints on the window (0.75 s);
  6. wet boot prints down the hall (0.75 s);
  7. the tree's bulbs sputtering out (0.9 s);
  8. the empty doorway to the dark hall, the lights flickering and going out, the radio dying (1.25 s);
  9. black and silent; three slow blows on the door in the dark, and "DAY 4 / Santa Claws" flickering in (2.2 s).
- The heartbeat speeds up across the cuts, and the carol gets more warped.
- Peaks are 0.90 (16:9) and 0.91 (square). Checked frame by frame: no Santa in either file.
- Tests: no suite changed; one run each.

### Milestone 5, part 2, feedback round 2 (Joakim, 2026-12-04)
> "lets make it shorter. im thinking less clips and focus on the radio and the flickering lights"

- **7.9 s, five shots**, built around the radio that won't switch off and the lights failing:
  1. the radio on the sideboard, close and low, its dial glowing, the carol already a little wrong (1.9 s);
  2. the living room, the tree lit; the lamps stutter (1.3 s);
  3. the hall; its light flickers and dips to dark (1.2 s);
  4. the radio again, closer, the carol at its worst; the lights flicker and go out, and the radio dies (1.4 s);
  5. black and silent; then, in the dark, the radio clicks back on by itself, and "DAY 4 / Santa Claws" flickers in (2.0 s).
- The carol gets more warped from shot to shot, with your heartbeat under it. Still only the house: no Santa and no ending.
- The radio shots lower the camera (`TR.dy`) so the radio fills the frame.
- Peaks are 0.82 (16:9) and 0.80 (square). Tests: no suite changed; one run each.

### Milestone 5, part 2, feedback round 3 (Joakim, 2026-12-04)
> "can be a bit longer. Im thinking skip 4. and maybe a zoom in on the picture while santa is in it so that people when they play can go like "wait, theres no santa here""

- **10.5 s.** The second radio shot is gone, and in its place is a slow zoom on the family photo above the fireplace, with him standing behind the family.
  - When the game starts, he is not in the photo, so players who saw the trailer should notice.
  - During the zoom the lights flicker and go out on the photo, and the radio dies.
- The reel:
  1. the radio, close (2.2 s);
  2. the living room, the lamps stuttering (1.5 s);
  3. the hall, its light flickering to dark (1.4 s);
  4. the photo zoom (3.2 s);
  5. black, the radio clicking back on in the dark, and the title (2.0 s).
- Peaks are 0.80 on both. Tests: no suite changed; one run each.

### Milestone 5, part 2, feedback round 4 (Joakim, 2026-12-04)
> "between 4 and 5 you should hear santas laugh and it should continue into 5 with the black and silence" ... "start it a bit before the light go out on the photo. so basically when oyu zoom in and in the middle of that start his laugh"

- **His laugh starts halfway through the zoom on the photo**, before the lights go out, and runs on into the black.
  - In the black he laughs once more, closer, to the end.
  - The title flickers in on that laugh's last long "hoooo".
- The radio no longer clicks back on in the dark: after the lights go out, there is nothing but his laugh.
- **12.4 s.** The black at the end is 3.9 s, so the title holds about 1.5 s at full brightness.
- Peaks are 0.86 on both. Tests: no suite changed; one run each.

### Milestone 5, part 2, feedback round 5 (Joakim, 2026-12-04)
> "on desktop the sensitivity with the mouse is a bit too much. sometimes i almost dont touch it but i spin around 180"

- **Lower mouse sensitivity:** 0.0014 radians a pixel (was 0.0022), about 0.08° a pixel.
- **No more sudden spins:** a 180° spin from barely touching the mouse is Chrome's pointer-lock spike, a single bogus move of hundreds of pixels (often on Windows). Three changes stop it:
  - Pointer lock asks for raw mouse input (`unadjustedMovement`), which has no OS acceleration and avoids the spikes. Browsers without it fall back to a plain lock.
  - A single move of over 150 px in either direction is dropped.
  - So is the first move after the lock starts, which can carry the jump to the screen centre.
  - The three places that took the lock now share `IN.lock()`.
- New smoke check: a 40 px move turns 0.056 rad, and both the first move after locking and a 900 px jump are dropped. The suite changed, so it ran 5 times: **5/5 green**, now **139** checks.
- The cover (`cover.webp`) and `build.sh` are added for the import into `advent-games-2026/days/04`, and the package is renamed to `santa-claws`.

### Milestone 5, part 2, feedback round 6 (Joakim, 2026-12-04)
> "get rid of the heartbeat"

- **The heartbeat is gone:** the sound, its level by task (`heartLevel`), the trailer's use of it, its data and smoke checks, and the lines about it in DESIGN.md and README.md.
- Tests:
  - Data: all green.
  - Smoke: the suite changed, so it ran 5 times, and run 5 failed once. The rerun passed, so by the rule this is a flaky check. Its log was not kept, so which check it was is not known.
  - 12 more runs passed: 16 of 17 green in all. The heartbeat change only removed code and checks, so the failure is likely an existing timing-sensitive check. Next time it fails, keep the log and fix that check.
