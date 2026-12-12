# Day 12: Let It Dough

**Genre:** cozy idle clicker · **Art:** low-fidelity pixel art, every pixel painted by code, warm Christmas light · **Play time:** about 4 to 8 minutes to the delivery, then as long as you like · **Platforms:** desktop and phone browsers, 60 fps

## Pitch
*Let It Dough*: "Let It Snow" with cookie dough, for a snowed-in North Pole bakery. Santa needs a million cookies by Christmas Eve. You start with a giant gingerbread cookie and a tiny snowed-in kitchen at the North Pole. Click the cookie to bake, spend cookies on upgrades, and watch the little kitchen grow into a busy, glowing cookie factory full of elves, until Santa's sleigh comes down to collect the delivery.

## Feeling
Cozy, satisfying, a little silly. The crunch and bounce of every click, numbers that roll up, a bakery that gets visibly busier: smoke from more chimneys, cookies flying up, elves carrying trays, mountains of cookies. Never stressful: no timer, no way to lose.

## Goal and rules
- Clicking the cookie (or Space) bakes cookies: one a click, doubled by every candy cane.
- **Candy Cane Clicker** (key 1): clicks bake twice as many. Starts at 15, then 6 times the price each.
- **Gingerbread Oven** (key 2): bakes 1.5 cookies a second on its own. Starts at 15, each one 15% more.
- **Elf Helpers** (key 3): every oven bakes 30% faster (it compounds). Starts at 120, each one 50% more.
- **Snowman Bakers** (key 4): bake 10 cookies a second each, out in the snow. Starts at 150, each one 16% more.
- **Reindeer Express** (key 5): 120 cookies a second each, flown in by sleigh. Starts at 2,000, each one 16% more.
- Snowmen and reindeer start as a dark **???** card and are discovered once you have baked their price: a chime, a "NEW" pop over the bakery and a NEW badge until the first is bought. So something new turns up at about 40 s and again at about 2 minutes.
- **Golden Christmas Cookie:** floats in now and then (first after 25-40 s, then every 40-75 s) and stays 10 s. Catch it: 60% of the time a **frenzy** (everything bakes x5 for 12 s), otherwise a lucky batch (a minute of baking).
- The goal is a million cookies **baked** (spending never loses progress). The bar under the counter shows it.
- Clicks count at most 20 a second (with a short burst), so an autoclicker or a mash gets nothing a fast finger doesn't.
- After the delivery you can **keep baking** with the bakery as it is, or **bake again** from a tiny kitchen to beat your best time (kept in this browser).
- Balance (24-seed bot players in `npm test`): a thinking player delivers in about 2.7 minutes, buying whatever lights up in about 4.6 to 5, an idle one (1 click a second) in about 6.5. A lazy player never waits more than about 6 s for something to buy. Mashing without buying never delivers; ovens alone never do; candy canes alone take half an hour. (Play-test 1, with three upgrades, "feels a bit slow after a while": the two new bakers fixed it.)

## The bakery grows (visible progress)
| Ovens | What appears |
|---|---|
| 0 | a tiny gingerbread hut with one lit window |
| 3 | a brick oven annex with a roaring fire |
| 10 | the COOKIES shop with an awning and a display window |
| 25 | a second floor on the hut, with a BAKE sign |
| 45 | the cookie factory behind it, three candy-striped stacks |

Each elf you hire walks out of the door (up to 10 on screen) and carries trays to the cookie pile, which grows on a log scale with cookies baked. Each snowman baker pops up out of the snow (up to 6: in front of the shop, or beside the cookie on a phone) with a tray, and they toss fresh cookies onto the pile. Reindeer leap off the roof with a sack of cookies and fly off over the hills, red noses aglow, more often the more you have. At 10%, 25%, 50% and 75% of the goal one more string of Christmas lights comes on.

## The payoff
At a million cookies: a flash, the aurora fills the sky, every window and string lights, more elves pour out and cheer, two more cookie mountains rise, and *Jingle Bells* plays. Santa's sleigh and four reindeer swoop down over the bakery, cookies stream up from the mountains into the sack, "HO HO HO!", and the sleigh flies off over the hills. The results card ("Christmas is saved!", your time, your best, clicks, ovens, elves, golden cookies) slides in beside the lit bakery at about 10.6 s.

## Controls
| | Keyboard / mouse | Touch |
|---|---|---|
| Bake | click the cookie, or `Space` (held counts once) | tap the cookie (220 CSS px wide on a phone) |
| Buy | click a card, or `1` to `5` | tap a big card (at least 115x103 CSS px: 3 + 2 under the scene, or two columns beside it held sideways) |
| Golden cookie | click it | tap it (80 CSS px target) |
| Start / keep baking | `Enter` or click | tap the big button |
| Bake again | `R` | tap Bake again |

No joystick, no drags, no gestures. A card you can't afford shakes and says no. The start card is full screen with the title, goal and controls and a big "Tap to start" / "Click to start"; that tap also unlocks sound on iPhone.

## Cut list
Saves of a game in progress (only the best time is kept), more than five upgrades, achievements, prestige, offline progress, settings, mute button, gamepad, leaderboards, a second area.

## Style
- Render at a low resolution (250x170 game pixels in landscape, 150x240 in portrait; extra screen shows more sky and snow) scaled by a whole number of device pixels, never smoothed.
- Every sprite has a 1 px ink outline (`#1c0f1a`). The big cookie is 92 px across, the golden one 28, buildings 50 to 130 px wide, elves 15x25, snowmen 21x30, reindeer 24x19.
- **Palette:** ink `#1c0f1a`; snow `#eef4ff`/`#c4d2ee`/`#8ea2cc`; gingerbread `#f4c784`/`#e3a35c`/`#c98245`/`#a3602e`/`#7a421f`; icing `#fff8ec`; Christmas red `#e2384a`, green `#3cb85a`, gold `#ffcc4d`; brick `#a8483c`; wood `#8a5531`; cream `#fff2d6`.
- **Light:** the scene shader lights the snow with pools from windows, oven fires, lamps, the light strings and the golden cookie. Sprites are dimmed by a cool night ambient; windows, fires and bulbs are self-lit with banded additive halos. A frenzy washes the sky gold; the payoff turns on the aurora.
- **Text:** HTML over the canvas in Trebuchet, big and warm (`#fff2d6` on deep plum panels, gold numbers). Pops over the scene use a 3x5 pixel font.

## Locked references
References are code, not images: `npm run smoke` writes the key frames to `shots/` (start card, clicks, the new cards discovered, a snowman, a golden cookie, a frenzy, stages 2 and 4, the payoff and results at 1280x720, 390x844 and 844x390), and `dev.html?at=sheet` shows everything built and lit, every elf and Santa hovering (the locked art reference). Later art is checked against them.
