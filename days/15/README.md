# Day 15: O Holy Ice

A little ice-skating game on a big frozen pond by a fishing village at night, in a ring of mountains by the sea, built on the Day 14 engine (same look: flat colours, bold outlines, lanterns, moon shadows). Tonight the village lights the Christmas tree on the island, five minutes from now, and six people could use a hand first. Every favour you do lights one more band of the tree's lights.

## The evening (`src/13c_evening.js`)

A gold **!** hangs over whoever needs a hand; skate up to them and press **E** (or tap **Help!** on touch) to hear what, so you never take one on by brushing past. While you're on a favour, a ★ shows where to go, and the panel top left says what to do.

| Who | Favour | What it asks of you |
|---|---|---|
| Grandma at the picnic | Take cocoa out to the old men fishing | Smooth skating: hard pushes, stops, sharp turns and jumps slop it over (the cup on the HUD empties); spill it all and she pours another |
| The red hockey team | They're one short: score a goal | Skate onto the puck to carry it on your skates, Space to shoot (a shot roughly at a net goes for the side the goalie isn't on); they pass to you too |
| The lady skating laps | Draw a figure eight | Skate round both rings of lights on the ice (16 of 18 in each lit at once); once it's drawn they blink and go out |
| The two kids | Show them a spin | Land a jump with a spin near them, then a bigger one (Axel or Double); then one of them has a go |
| The little one, lost and crying | Take her back to her papa | Come close *slowly* to help her up; she holds your hand, so skate gently or she lets go and sits down |
| The man at the first table | Light the snow lantern | Circle it three times, close (a tight carve) |

When the time's up, or once all six are done, everyone gathers round the island, counts down, and the star is lit. The ice sings, and with every light on there are fireworks. Then a card shows how the evening went, with **Another evening** (straight back on the ice) or **Keep skating** (free skating under the lit tree; favours you missed can still be done).

The night slowly deepens over the five minutes, and the lanterns count for more.

A balance note: the skater who mashes everything at full speed spills the cocoa within about 10 seconds and makes the little one cry ("Too fast!"). Gentle skating gets the cocoa there about 60% full. The lantern and the figure eight need tight steering, not slowness, and hockey suits the fast skater.

## The pond

- **Skating:** the blades grip, so turning carves an arc and keeps your speed instead of sliding. Holding the stick the way you face pushes off in alternating strokes. Let go and you glide a long way.
- **Hockey stop:** at speed, pull the stick hard back against your motion. Skating backwards, point the way you face and you plough to a stop.
- **Jumps:** hold Space (or the big button), then let go. The longer the crouch, the more you spin: hop, half turn, single, axel, double.
- **The ice remembers:** every blade line (yours and everyone else's), stop smear and landing is drawn into a 2048² texture over the pond and fades over 2 to 3 minutes. A big axel or double cracks the ice and it sings. **R** wipes the marks.
- **Thin ice:** a dark, clear patch by the old fishing holes. Go over it fast and it groans and cracks under you (and the fishermen shout).
- **Around it:** mountains on three sides, the woods running up their lower slopes and the far ranges fading into the night. Toward the camera a channel runs out of the pond (you can skate down it) to a bay of half-frozen sea: the channel's ice ends in a broken edge, then floes packed close at the mouth and thinning out to open water, with the moon glinting on it. The land in front of the pond stays low so it never hides the ice.
- **Down the channel:** you skate under a little arched footbridge, past an old fishing boat frozen into the ice, to a pressure ridge where the ice has heaped up in slabs against the sea; that's where you stop. A lighthouse on the headland turns two beams slowly over the bay, and pools of its light sweep across the floes, the ridge and the channel.
- **The village:** the island with the big Christmas tree (its lights in six bands, one per favour, dark until you earn them; a star), red cottages up the far bank, rowboats, a woodpile, a snow lantern on the ice by the picnic, a sledding hill on the left bank.
- **The folk** (`src/13_folk.js`): a couple skating laps, a papa searching for his little one, two kids playing tag, four teenagers playing 2-on-2 pond hockey, families eating round a fire (with murmuring chatter and laughter as you pass), a kid at a snowman, two old men ice fishing. Bump into people and they wobble, tell you off or sit down hard. Land a jump nearby and they clap.
- **Pepper the dog and the sledders** (`src/13b_village.js`): Pepper lies by her kennel and now and then bolts out after the puck or after you. On the ice she can't grip, so she slides wide, scrabbles and spins out (the teenagers yell when she noses their puck). Two kids take turns sledding down the hill and far out onto the ice, then walk back up pulling their sleds; stand in their way and they shout.
- **Birds:** bullfinches, sparrows, tits and crows scatter when you (or Pepper) come at them. Three bullfinches are lost out on the ice: not a favour, but come at them gently and they hop away ahead of you, so you can walk them home to the tree (rush them and they fly off somewhere else).
- **Sound:** blades, pucks, clapping, wingbeats, a church bell, chimes as the tree's lights come on, barking, ice groaning, crying, sleds ("Wheee!"), fireworks, the ice's long falling "pew", and Day 14's ambient night piece.

Everyone else is drawn in one batch: their parts' vertices are moved on the CPU into one dynamic buffer each frame (only what's near the view). That's 25 people, a dog and 22 birds in three draw calls.

Controls: WASD/arrows skate (screen-relative) · hold Space, let go to jump (shoot, with the puck) · E help whoever's asking · R fresh ice · Esc pause. Touch: thumb stick on the left, hold-to-jump button on the right, and a Help! button above it when someone near you is asking.

- **Build:** `npm ci` once, then `npm run build` (writes `index.html` and `dev.html`).
- **Test:** `npm test`: 49 checks in Node: pushing, gliding, carving keeps speed, the blades grip, the hockey stop, the backwards plough, every jump spins the right amount and lands the right way round, snow slows you, and three minutes of random thumbs and a button masher.
- **Look:** `node tools/play.mjs` plays a scripted run and screenshots it to `shots/`; `node tools/shot.mjs "<query>" w h name` takes one shot; `node tools/probe.mjs "<query>" secs "<js>"` runs some JS and prints `stats()` (or `window.__log`).
- **Cover:** `npm run cover` renders `cover.webp` (480x600) for the advent calendar door: the tree lighting, the village gathered round the island, the star and the lights on, fireworks over the pond and you gliding past in front, with the tree right of the middle (the open door covers the left). `--tree x,y,halfH` moves it (the tree's middle as fractions of the picture, and the view's half height in metres); `--wait ms` sets how far the fireworks have got.
- **Trailer:** `npm run trailer` records a 9.6 s trailer in headless Chrome to `trailer/` (git-ignored). The game films itself with tab capture, its own sound and MediaRecorder; no ffmpeg. Over the evening's music: the whole valley with the lighthouse's beams turning, a race across the pond past the tree with a double that cracks the ice, a run down the channel under the footbridge to a hockey stop at the pressure ridge, then the tree lighting with fireworks as the "Day 15 / O Holy Ice" title rises. It makes 16:9 1920x1080, square 1200x1200 and vertical 1080x1920. `node tools/trailer.mjs --stills 0.5,3.2,5.0,8.3` previews frames; `node tools/trailer-check.mjs trailer/*.mp4` plays the files back and checks the frames and the sound.
- **Dev (`dev.html`):**
  - `?skip=1` start at once · `?demo=1` autopilot · `?fast=N` run the clock N times faster
  - `?at=mx,my` start at a map point · `?over=1` the whole pond from above · `?hud=1` perf · `?marks=1` a skated-in pond
  - `?trailer=1` the trailer (add `&dry=1` to play it without recording)
  - `?ev=T` start the evening T seconds in · `?done=N` the first N favours already done (or ids, e.g. `cocoa,eight`)
  - In the console: `dev.route([[x, z], ...], want, mash)` and `dev.circle(x, z, r, want)` drive the skater, and `dev.help()` presses E, for testing favours.
