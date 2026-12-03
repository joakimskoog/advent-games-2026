# Progress

## 2026-12-03 · Phases 1 and 2: research and design (Claude)
- Research notes in `tech/reference/`: what makes Hidden Folks, Hidden Through Time, TOEM and Where's Wally? work, and the WebGL techniques this game needs.
- `DESIGN.md`: pitch, feeling, goal, the planned payoff, controls, cut list, world, characters, style (palette and shape rules).
- `tech/PLAYBOOK.md`: five milestones, build and verify steps, dev links.
- Locked references: code-drawn sheets in `tech/reference/concepts/` (the character lineup and palette, and the village at reading zoom). There are no image-model references; the game's own renderer drew them.

## 2026-12-03 · Milestone 1: the toy (Claude)
What you do: drag, coast, pinch and wheel around one living storybook page (the village and Christmas market), poke anything, and find Santa.
- **Renderer**: WebGL2, one instanced draw call for the page and one for the snowfall. Shapes are signed distance fields painted as watercolour: wobbly edges, darker rims, wash blooms, soft bleeding, sepia ink (never under 0.7 px), paper grain. Animated figures "boil" six times a second.
- **The page**: 1600 x 1000 units (about 6 phone screens wide at reading zoom). Sky, two ranges of hills with a far forest and a white church, six cottages and a shop, a Christmas market with six stalls, a dressed tree, the straw Yule goat, a well, a tree lot, Santa's sleigh with two reindeer, the edge of the forest on the left and the fields on the right.
- **About 75 figures with little stories**: a ring dance round the tree, carollers and a fiddler, a tomte stuck in a chimney, a woman shaking a rug from a window, a horse sleigh and kicksled kids on the lane, a man carrying home his tree, a dog chasing a cat round the well, a pig on the run with the farmer behind it, a snowball fight, Olle wobbling on skis, a hare on skis, a moose peeking out of the forest, and more.
- **Look-alikes** (each shares one or two of Santa's tells): baker, lady in the red coat, miller, old man in blue, the boy dressed as Santa, the postman, the old man feeding the birds, the old man with a potato sack, and seven tomtar. Poked, they shake their heads and say why they are not Santa.
- **Everything answers a tap**: roofs shed their snow, doors open, faces appear at windows, trees and bushes shake off snow, the goat rocks, the bucket drops, animals and people answer. Wrong taps never cost anything; bare snow crunches.
- **Santa** hides at one of 7 spots: in the market crowd, behind the Yule goat, in a cottage doorway, behind a chimney, under a stall (boots only), behind the woodpile (cap only), behind the snowman. Found, he hops out, says "Ho ho ho! You found me!", vanishes in a puff of snow, and hides again elsewhere.
- **Controls**: drag (coasts on release), pinch, wheel, double-tap to zoom in, WASD / arrows, Q / E. Soft edges at the page border and the zoom limits.
- **Sound**, all synthesised: wind, a music box waltz now and then, mouth-made pokes (hums, giggles, barks, a moose), and Santa's ho-ho-ho with sleigh bells. iPhone unlock on the start tap.
- **Tests**: `npm test` (data: layout, pokes, look-alike tells, hiding spots, camera limits) and `npm run smoke` (controls on desktop and touch, pokes, finding Santa, Santa visible at all 7 spots by pixel check, card fit at 390x844 and 844x390).
- **Perf** (laptop, Intel Arc, headless Chrome on the GPU): 60 fps at every zoom up to 1920x1080 at 2x; under 2.2 ms of CPU a frame; 1,400 to 5,000 instances.

**Next**: Joakim plays the toy on his iPhone and we tune the feel (pan weight, zoom range, density, how hard the spots are). Then milestone 2, the whole landscape.

**Feedback (Joakim, 2026-12-03)**: "This is really fun." The goal changes: find Santa once per level, then move on to the next level. So the book has pages, not one landscape (DESIGN.md updated).

## 2026-12-03 · Milestone 2: pages (Claude, critic subagent)
What you do now: find Santa once on a page, and the page turns to the next picture.
- **The page loop**: when you find him, a bell fills on the tracker, he waves and puffs away, and a storybook leaf swings over the screen. The card says where he went ("Page 2 of 2 · The Frozen Lake") and has a "Read on" button. After the last page a "To be continued" card offers "Read again".
- **Per-page hiding spots**: each page has 7 hiding spots, and he picks one at random. On the first reading, page 1 keeps to the gentler spots; a second reading uses them all. A spot can now move with the crowd: on the lake he can be skating round with the skaters. Every doorway he might use is ajar from the start, so an open door gives nothing away (this was a tell in the toy).
- **The robin hint**: after 45 s on a page without a find, a robin flies in from the top of the view and perches right beside him, chirping. When it is off screen, a robin marker at the screen edge points to it, clear of the notch and the HUD.
- **Page 2, the frozen lake**: about 60 figures. The sun is lower and warmer than on page 1, and it will keep sinking page by page toward the night payoff. On the page:
  - an ice-skating loop with 11 skaters, a spinning skater and a chain of children
  - a bandy game with a dog chasing the ball, and fans on the bank
  - the ice-fishing camp, with a tent, crows round the bucket and a cat stealing a fish
  - the sauna, with its ice hole and a bather in it, plus his wife holding a warm towel
  - a speed skater, an ice yacht, a child learning with a kitchen chair, grandpa's kicksled
  - the boathouse and its jetty, a bonfire with glögg and sausages, snow lanterns
  - look-alikes: the bather, the fishing boss, the lady with a sack of skates, the ice-measuring man, and five tomtar
  - Santa's spots: skating with the crowd, at the bonfire, behind the fishing tent, round the boathouse, in the sauna doorway, his cap in the reeds, his boots under the old rowboat
- **Engine**:
  - Glows are now a warm wash by day (they rendered as grey discs before).
  - A shared sky painter lets each page set its own sun.
  - `sceneReset` and `rebake` were added.
  - The time step is clamped at 0 (the first frame could step backwards).
- **Critic review**, all fixed:
  - an early "Read on" swapped the page mid-play
  - a finger still down could tap the old page during the turn
  - the robin marker sat under the notch
  - the robin's perch flipped as Santa skated past the middle
  - the doorway could be baked with Santa in it on a dev jump
  - small per-frame allocations

  One finding was left on purpose: Santa's boots draw in front of the rowboat, because they stick out from under it.
- **Tests**:
  - `npm test`: 134 data checks on every page, covering spots, robin perches, skaters staying on the ice, and Santa skating and still findable.
  - `npm run smoke`: the full page flow (find, turn, read on, last page, read again), an early "Read on", the robin and its marker, all 14 spots visible by pixel check, and the turn card on phones.
  - Both ran 5 out of 5 green.
- **Perf** (Intel Arc, headless Chrome): 60 fps on both pages at every zoom and size. CPU is 0.3 to 1.7 ms a frame (p50) and 1,100 to 5,100 instances. On the lake at 1920x1080 at 2x, fully zoomed in, the slowest 5% of frames took up to 33 ms.

**Next**: Joakim reads the two pages on his iPhone. Then milestone 3: the forest, the farm and the sledding hill.

## Milestone 2b: busier pages

**Feedback** (Joakim, 2026-12-03): "it feels fun but we need to make each page/level more busy. these books usually have lots more characters and things going on to make it harder"

- **New crowd system** (`src/07c_crowd.js`): each page lists zones, rects to keep clear, and how many of each group to scatter. The system:
  - places groups away from buildings, paths and props, and leaves a clear margin round every Santa spot, so he is never buried and no spot gives itself away
  - on land: chatting groups, walkers carrying things (parcels, baskets, lanterns, firewood, wreaths, buns, a star), dog walkers, children at play, snowball fights, carol singers, queues, sled pullers, wavers, shovellers, children building snowmen, tomtar, birds and cats
  - on the ice: skating pairs, chatting skaters, gliders, ice fishers and red-coat look-alikes
  - also scatters trees, bushes, barrels, lanterns, birches, snow lanterns and sleds
  - is seeded, so a page looks the same each time it is read
- **Look-alikes**: each crowd look-alike has exactly one red "tell" (cap, coat, beard or sack), so it catches the eye. Ordinary folk have none.
- **Counts**:

  | Page | Figures | Look-alikes and tomtar |
  |---|---|---|
  | Village | 73 → 206 | 15 → 30 |
  | Lake | 64 → 164 | 9 → 20 |

- **Tests**:
  - `npm test` now also checks:
    - each page has at least 150 figures and at least 20 look-alikes and tomtar
    - every figure stays within its tell limit
    - at least 60 skaters stay on the ice
  - Both suites ran 5 out of 5 green.
- **Perf** (Intel Arc, headless Chrome): 60 fps on both pages at every zoom and size. CPU is 0.3 to 1.4 ms a frame (p50) and 1,300 to 7,700 instances. On the lake at 1920x1080 at 2x, fully zoomed in, the slowest 5% of frames still took up to 33 ms, as before. Phone smoke: 59.9 fps with CPU p50 0.6 ms.

## Milestone 2c: harder to find

**Feedback** (Joakim, 2026-12-03): "still too easy"

**Why he was easy to spot**:
- He was the only red-and-white figure on the page.
- He was drawn 10% bigger than everyone else.
- The crowd left an empty ring round his spot.
- Page 1 kept to the easy spots on the first reading.

**What changed**:
- **His colours are everywhere.**
  - About one in five people wears a red coat, often with white trim. Red stocking caps with white trim are common.
  - Old folk often have white beards, but never together with a red coat and white trim, so ordinary folk still share at most one tell.
- **Look-alikes now share two of his tells.** 70% of crowd look-alikes share two of his four tells, up from one, and half of them wear a red cap. Each one answers with a line that says what gives them away.
- **Santas in costume**: 6 on the village and 9 on the lake.
  - Each wears the Santa hat, the coat and the boots, but is missing two of his four tells:
    - Uncle Bengt has the beard but no belly and no sack.
    - A young man has the sack but no beard.
    - One has a belly but a cream beard.
  - At a glance they are Santa. Up close, the sack and the round belly are what to look for.
- **Red herrings at every spot.** Two look-alikes, one often a costume Santa, are placed close to each still spot. The clear margin round a spot shrank from 14 to 3 units, and folk may stand in front of him up to his shoulders.
- **Santa is the normal size** (scale 1.1 → 1).
- **Every spot is possible from the first reading**, including on page 1.
- **The robin comes after 60 s** instead of 45 s.
- **More people**: village 206 → 248 figures, lake 164 → 201. Look-alikes, costume Santas and tomtar: village 30 → 52, lake 20 → 41.

**Tests**:
- `npm test` adds these checks on every page:
  - at least 4 costume Santas, each missing two tells
  - at least 15% of people in red coats
  - a look-alike within 140 units of every open spot
  - at least 35 look-alikes and tomtar
  - the first reading can reach the hardest spots
- Both suites ran 5 out of 5 green. The smoke pixel check still sees every spot.

**Perf** (Intel Arc, headless Chrome): 60 fps on both pages at every zoom and size. CPU is 0.4 to 1.6 ms a frame (p50) and 1,500 to 8,500 instances. Phone smoke: 59.9 fps with CPU p50 0.7 ms. On the lake at 1920x1080 at 2x, fully zoomed in, the slowest 5% of frames take up to 33 ms, as before.

## Fix: folk beside roofs, and Santa's spot is fixed

- **Folk beside a roof can be poked.** Cottages, the sauna and the boathouse were hit by their rectangular drawn bounds, so a tap on a costume Santa standing just behind a house, beside its sloped snowy roof, went to the roof instead. Houses now have a `shape` outline (walls plus a roof that narrows to the ridge) that `pickObj` checks, and ties in depth go to the object drawn on top.
- `npm test` adds: every house is hit on its roof but not in the air beside it, and a figure just behind a house, beside its roof, can be poked.
- **Santa hides in the same spot for everyone**: behind the snowman in the village and behind the fishing tent on the lake (`santa` in `LEVELS`), so players who found him can help others. `?spot=` still overrides it in `dev.html`. `npm test` checks that every load picks the page's spot.

## 2026-12-04 · Milestone 3: the rest of the book (Claude, builder subagents)
- **The Cheat button is gone.** Santa hides in the same spot on every page for every reader, so players help each other by word of mouth. The robin still comes after a minute.
- **Page 3, the forest** (`src/07d_forest.js`): 169 figures. Woodcutters with a two-man saw, a charcoal burner's croft and kiln, a horse pulling a log sledge, a family chopping their tree, a tomte door in an old spruce's roots, moose, deer, a lost reindeer, and a fox chasing a hare. Spots: behind the great pine (his spot), the tomte door, cap over the timber stack, boots under the fallen spruce, among the woodcutters, round the croft, over the moose.
- **Page 4, the farm** (`src/07e_farm.js`): 216 figures. The red barn with a hayloft and a cow at its doors, the farmhouse, stable, hen house, sty and woodshed. Also the barn tomte's porridge and the cat after it, a farmer chasing a goose round the julkärve, frozen laundry, milking, and sheep at the gate. New animals (cow, sheep, goat, hen, goose) and new sounds (moo, baa, cluck). Spots: behind a haystack (his spot), the barn doorway, cap in the hayloft, boots behind the hay sledge, among the sheep, behind the grain sacks, in the woodshed.
- **Page 5, the sledding hill** (`src/07f_hill.js`): 203 figures under the lowest, warmest sun. Sled runs that loop forever, a family toboggan, a ski jump with a jumper, a slalom, snow forts in battle, the warming hut and cocoa stand, and a kid upside-down in a drift. Open sky is kept for the payoff. Spots: behind the judges' booth (his spot), sledding with the crowd, among the spectators, cap over the snow fort, behind the snowman, the hut doorway, boots under the upturned toboggan.
- **The end card**: after the last page, "God Jul!".
- **Tests**: `npm test` runs every per-page check on all five pages, plus the forest's log horse and the hill's sledders. `npm run smoke` checks all 35 spots by pixel and runs the end card. Smoke perf is 60 fps on desktop and phone.

**Next**: milestone 4, the payoff on the sledding hill.

## 2026-12-05 · Milestone 4: the payoff (Claude)
- **Finding Santa on the sledding hill ends the book with a scene** (`src/08c_payoff.js`), about 15 s, and the reader just watches. He stays and whistles. Night falls: a lit sky, twinkling stars and a rising moon, while the sun sets behind the ridge. Lights come on in the cottage windows, lamps, lanterns, the bonfire and the far village. The camera pulls back to the whole page inside a storybook frame of ribbon, gold stars, holly and a bow. The sleigh flies in with two reindeer and lands beside him. He hops in with a "Ho ho ho!" and they lift off across the moon in a trail of sparkles while everyone waves and calls out. Then comes the end card ("Santa is on his way with the presents, all thanks to you!", time and pokes) and "Read again", which goes back to the village in daylight.
- **Engine**: a `lit` brush flag that the night tint skips, so lights stay bright; plain glows such as the sun fade at night. Pages may add a `night` hook and a `moon` position. Santa has a `stay` state. Figures wave when `Payoff.wave` is on. There are new sounds: a whistle and sleigh bells.
- **Tests**: `npm test` checks the stay cue, the sleigh's path (from off the page, a landing beside him, no jumps, across the moon, gone before the card), the night lights and the wave. `npm run smoke` plays the ending, screenshots three moments, and checks the end card and that "Read again" brings back the daylight. Perf is 60 fps at 1080p with the whole page in view.

**Next**: milestone 5, polish, the cover image, and moving the game into `advent-games-2026/days/03`.

## 2026-12-05 · Santa in plain sight (Claude)
- **His page spot now shows all of him.** Peeking from behind a snowman, a tent, a pine, a haystack or a booth showed only his face, so the look-alikes' tells ("No sack, no tummy!") did not help, and readers would learn to check behind things. Now he stands in full view in a different situation on every page: the village, in the market crowd; the lake, skating with the crowd; the forest, among the woodcutters; the farm, among the sheep; the sledding hill, cheering with the spectators. The peeking spots stay in the spot lists for `?spot=`.
- **More red herrings round him**: the crowd puts three extra look-alikes or costume Santas by his page spot. On the farm, a shepherd and his wife stand in the sheep pen.
- **Tests**: `npm test` checks that each page's spot is a full-view spot with at least 4 look-alikes round him.
