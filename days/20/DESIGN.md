# Day 20: Fits Navidad

**Genre:** cozy polyomino packing puzzle · **Art:** low-fidelity pixel art, every pixel painted by code, a snowy yard on Christmas Eve · **Play time:** about 3 to 5 minutes for all six sacks; longer for every perfect pack · **Platforms:** desktop and phone browsers, 60 fps

## Pitch
*Fits Navidad*: it's Christmas Eve, and Santa's sacks are small. Six streets, six sacks, and a bench full of oddly shaped presents for each one. Drag them in, turn them to fit, and tie the sack up. A golden stocking stuffer waits on the bench too, but it only fits if you pack perfectly.

## Feeling
Calm and tidy, the pleasure of things clicking into place. Presents thump softly into the burlap, paper rustles as you pick one up, and the sack hops when it's tied. There's no timer and nothing to lose: a wrong drop slides back to the bench.

## Rules
- **The sack** is a grid of cells (up to 7x6). Every present is a polyomino of 2 to 5 cells. A present goes in where all its cells are free sack cells.
- **Turning:** a tap or click on a present turns it a quarter turn clockwise (never flipped). On the bench it always turns. In the sack it turns about its middle and stays in where it still fits (or one cell over); else it shakes "no room". While dragging, `R`, `Space`, the mouse wheel, a right-click or a second finger turn it, keeping the spot you hold it by under the pointer.
- **Dragging:** a press that moves more than a few pixels picks the present up at full size. It lands on the nearest spot (within most of a cell) where it fits; a white ghost shows where, a red one shows it doesn't fit. Dropped where it doesn't fit, it goes back where it came from (the bench, or its old spot in the sack). On a phone the present rides 30 px above your finger so you can see it.
- **Packed:** every present in but the stuffer. The tie-up button appears (`Enter`), and the tip says the stuffer would fit with a tighter pack. You can keep rearranging.
- **Perfect:** every present in, the stuffer too (not a cell to spare). The sack ties itself up.
- **Stars:** one for a packed sack, two for a perfect one.
- **The napping kitten** in sacks 4 and 6 takes two cells. It hops out onto the snow when the sack is tied.
- **Empty** (`E`) takes every present back out.
- **Unlocking:** sacks 1 and 2 are open; a sack opens when either of the two before it is packed, so you can skip one but not two in a row.
- **The payoff:** each tied sack: the kitten hops out, the burlap flaps close over the presents, the drawstring pulls tight with a zip, and the sack hops twice ("PACKED!" or "PERFECT!"). After the last sack, the six tied sacks drop onto the snow and Santa's sleigh crosses the moon, whisking each one up as it passes; then the aurora blazes, "MERRY CHRISTMAS!", and your stars out of 12.
- Progress (stars per sack, the finale seen, the last sack) and the music setting are kept in this browser.

## Sacks
Each sack has one more present than the last: 33 to pack in all. Every map is a perfect pack (`src/02_logic.js`); the presents' order on the bench and how each starts turned come from the sack number and a seed (`spin`), chosen so that sacks 2 to 4 can't be packed without turning something and packing each present into the first spot it fits gets stuck.

| # | Name | Presents | Stuffer | New |
|---|---|---|---|---|
| 1 | Elm Street | 3 | 2 cells | dragging (packs without turning) |
| 2 | Candy Lane | 4 | 2 cells | turning |
| 3 | Holly Row | 5 | 3 cells | taking a present back out |
| 4 | Mistletoe Mews | 6 | 2 cells | the napping kitten |
| 5 | Frosty Crescent | 7 | 3 cells | |
| 6 | Starlight Square | 8 | 3 cells | the kitten again, the last sack |

The maps came from `tools/gen.mjs`, which cuts a sack shape into random presents and scores each cut: varied shapes (few squares), how long the masher takes, whether first-fit packing fails, and how rarely the masher ends with the stuffer in.

## Balance
Lazy players are tested along with the rules (`npm test`):
- **The masher** drags a random present (tapping it a few times first) to a random spot where it fits; when it fits nowhere turned that way, half the time it pulls a random present back out. Even sack 1 takes it a median of over 80 drags and taps (about two minutes of play). From sack 2 on it packs a sack within a minute (40 actions) at most one try in ten, and its median is hundreds of actions. Mashing through all six takes well over half an hour.
- **First-fit** (each present in bench order, or biggest first, into the first spot top to bottom, left to right, turning only when it doesn't fit) gets stuck on sacks 2 to 6.
- A thinking player packs a sack in 15 to 60 seconds: the stuffer's cells are slack, so a packed sack has many answers. A perfect pack is a real puzzle (an exact cover), the optional second goal.

## Cut list
Flipping presents, presents with rules (fragile, must touch), a timer, hints, more sacks.

## Style
- **The sack and the bench are the picture.** Each sack renders at the biggest whole number of device pixels per game pixel that fits the sack and the bench in the space the HTML leaves, never smoothed. The bench's width is chosen with it: the biggest pixels first, then the most compact bench that doesn't stick out past the sack.
- **Landscape:** the HUD and the tip at the top left, the sack and the bench side by side, the buttons in a column on the right. **Portrait:** the HUD on top, the sack, the bench under it, the tip, and the buttons along the bottom.
- **The sack** is seen from above: a rounded bag of light burlap with folds, the opening a rolled lip round the dark burlap inside (16 px cells with faint seams), a red drawstring bow and a blank tag on its top edge.
- **Presents** are drawn a cell at a time from tiles for each of the 16 ways a cell's neighbours can be the same present, so the outline, highlight and shadow follow the shape: 16 px cells in the sack, 10 px on the bench. Eight papers (red sheen, green dots, blue snowflakes, violet stars, orange stripes, teal checks, pink pinstripes, cream candy stripes), each with its ribbon colour, the ribbon running through the row and column of a bow on the middle cell. The stocking stuffer is gold foil with a red ribbon, and glows and twinkles on the bench.
- **The bench** is wooden planks with snow along its back edge. **The kitten** is a grey tabby, curled asleep across two cells (breathing, the odd Z), sitting and blinking once it hops out.
- **Around the sack:** the night sky, moon, pine hills and aurora from the Day 17 engine (the aurora brightens with every sack packed and blazes in the finale), falling snow and lanterns. Santa's sleigh in the finale is a silhouette of four reindeer and the sleigh.
- Every sprite has a 1 px ink outline (`#140c24`).
- **Text:** HTML over the canvas in Trebuchet (`#fff2d6` on deep navy panels). Pops over the scene ("PACKED!", "PERFECT!", "NO ROOM", "MERRY CHRISTMAS!") use the 3x5 pixel font.

## Sound
Web Audio only:
- a paper rustle as you pick a present up, a flick as it turns, a soft swish back to the bench
- a cardboard thump as one lands in the sack, deeper for bigger presents; sleigh bells and a rising run for the stuffer
- a "nuh-uh" for no room, a tumble for emptying the sack
- a rising chime when everything but the stuffer is in
- tying up: burlap rustling, a zip and a pop for the drawstring, two heavy thumps with a jingle, bells and a music-box flourish (a longer one for a perfect pack); the kitten's mew
- the finale: sleigh bells all the way across the moon, a whoosh for each sack, a big chord and cascading bells
- the music box plays *Good King Wenceslas* (the tune from *Piae Cantiones*, 1582; public domain) with 12 s rests between plays. `M` turns it off.

## Locked references
`npm run smoke` writes the key frames to `shots/`. `dev.html?at=sheet&level=4` shows sack 4 part packed with a present held over it (the art reference and the cover).
