# Day 3: Hide and Sleigh

**Pitch.** Santa has slipped off into a huge, bustling winter picture on Christmas Eve, and the reindeer can't leave without him. There is no hero on screen: you are the reader. Pan and zoom across one living storybook landscape and tap to find Santa among red-capped tomtar and look-alikes, enjoying all the little stories you spot while looking.

**Feeling.** Cozy wonder: poring over a picture book under a blanket on Christmas Eve morning, pointing at the funny little details.

**Goal.** Find Santa once on each page of the storybook. There are five pages: the village, the frozen lake, the forest, the farm and the sledding hill. When you find him, the page turns and he is off to the next picture. A bell fills on the tracker for each page. Each page has about 7 hiding spots, but he always uses the same one, and there he stands in full view among look-alikes, so the reader has to check his four tells (white beard, red coat, round belly, sack): the village, in the market crowd; the lake, skating with the crowd; the forest, among the woodcutters; the farm, among the sheep; the sledding hill, cheering with the spectators. Readers who found him can help others. Every page puts him in a different situation, so no "he's always behind something" pattern gives him away. If a minute passes without a find, a robin flies to where he hides. The afternoon passes as you read: the sun sinks lower and warmer page by page, and the payoff brings Christmas Eve night. *(Changed after the toy, at Joakim's call: one find per page rather than five finds in one landscape.)*

**What makes him hard to find** *(after Joakim's "still too easy")*. As in any good hunt-the-hero book, his colours are everywhere: about one in five people wears a red coat, many have red caps with white trim, and old folk have white beards. Some people go about in Santa costumes, but each costume misses two of his four tells (beard, red coat with white trim, round belly, sack). A look-alike or a costume Santa stands close to every spot, and no empty patch marks where he is. He is no bigger than anyone else, and the hard spots can come up even on the first reading. To tell him apart, look for all four tells at once.

**Payoff.** The find on the last page (the sledding hill): Santa whistles, the sleigh lands and lifts off with him. The camera pulls back past the zoom limit until the whole page sits inside a decorated storybook border. Afternoon turns to Christmas Eve night, the moon rises, candles light in every window and lamp, and the villagers look up and wave as the sleigh crosses the moon. Then the end card and "Read again". Built from a global night tint in the shader with a `lit` flag for light that stays bright, page-specific night touches (`night` on a page), and a wave pose any figure can play.

**Controls.**
- Keyboard and mouse: drag or WASD / arrows to pan, wheel or Q / E to zoom, click to poke and find.
- Touch: one-finger drag pans and coasts on release, pinch zooms, tap pokes and finds, double-tap zooms in on a spot.

**Cut.** Saves, menus, settings, gamepad, timers, scores, fail states, a hero character, text-heavy clue lists.

## World
Five pages, each a full storybook picture of 1600 x 1000 units, about 6 phone screens wide at reading zoom:
1. **The village** with the Christmas market (built in the toy).
2. **The frozen lake**: skaters, ice fishing, a bandy game, the sauna and its ice hole, a bonfire on the shore.
3. **The forest**: tall spruces, tomte homes in the roots, woodcutters and animals.
4. **The farm**: the red barn, animals, the porridge for the barn tomte, haystacks.
5. **The sledding hill**: sleds, toboggans, a snow fort, skiers, and the payoff.

Between pages, a page turns and a short card says where Santa went.

## Characters
- **Santa**: big, round belly, red coat with white trim, white beard, black belt and boots, a brown sack. He is the only figure with all four tells.
- **Look-alikes** share one or two tells: tomtar (red cap and white beard, but small and grey), the baker (round belly, white beard, white apron), the lady in the red coat with white trim, the miller with a sack, the bearded old man in blue, the boy dressed as Santa (red suit, no beard). Poked, they shake their heads.
- **Folk**: round-faced villagers, children on kicksleds, carollers, a man carrying home a Christmas tree, a snowball fight, animals (dog, cat, goat, horse, robin, sparrows). Each has one tiny looping story.
- **No enemies.** The only obstacle is the crowd.

## Style
Code-drawn 2D storybook after Elsa Beskow (Olles skidfärd, Tomtebobarnen): flat watercolour washes with soft bleeding edges and darker rims, thin sepia ink outlines, paper grain, a muted winter palette.

| Role | Colour |
|---|---|
| Paper | `#f4eee0` |
| Snow / snow shadow | `#fbf8f0` / `#c6d0d6` |
| Birch grey / bark | `#a7a49b` / `#4a4038` |
| Spruce green / dark | `#4b6650` / `#33483b` |
| Faded red (falu, caps) | `#a8483a` / `#b8473b` |
| Ochre / straw | `#c99a4a` / `#d9b86a` |
| Sky (high / horizon) | `#cfd8d9` / `#f0d9bc` |
| Ink (sepia) | `#5a4535` |
| Skin / cheeks | `#f0d2b6` / `#e39a8c` |

**Shape rules**
- Everything is built from ellipses, rounded boxes, tapered capsules, rounded triangles, trapezoids, domes and rings.
- Faces are round, with dot eyes, rosy cheeks and a button nose. No necks. Coats are bells, mittens are circles, boots are ovals.
- Sepia ink about 0.45 world units, never under 0.7 screen px. Snow, sky and shadows have no ink.
- Heights: Santa 30, adults 27, children 19, tomtar 17 (cap included). One scale everywhere; depth is shown by drawing order (lower on the page = in front), as in a folk picture.
- Figures move in 2 or 3 pose loops at about 4 poses per second while sliding smoothly; animated figures "boil" (the ink wobble redraws 6 times a second). No walk cycles.
- Light: low afternoon sun from the left, soft blue-grey shadow washes to the right, warm ochre windows.

**Locked references.** Code-drawn sheets in `tech/reference/concepts/` (rendered by the game's own renderer at `dev.html?sheet=1`). Later work starts from them.
