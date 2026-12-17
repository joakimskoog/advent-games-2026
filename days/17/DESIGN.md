# Day 17: Good Slidings

**Genre:** cozy ice-sliding push puzzle · **Art:** low-fidelity pixel art, every pixel painted by code, North Pole night · **Play time:** 20 to 40 minutes for all twelve rinks; longer for three stars on each · **Platforms:** desktop and phone browsers, 60 fps

## Pitch
*Good Slidings*: good tidings, delivered on ice. It's Christmas Eve, and the yard behind Santa's workshop has frozen over. One elf has to slide every present onto a gold star, and each star sends its present up into the night sky. But on ice nothing stops where you want it to.

## Feeling
Calm, clever and a bit slapstick. A music box plays carols in the distance, skates hiss, and the elf thumps into the boards and squashes. You never lose: a bad slide is one undo away. The game doesn't nag: if you ask for a hint where the position can't be won any more, the elf scratches its head and says so.

## Rules
- **The elf slides** in a straight line until the next cell is a rink board, a snowman or a present. It stops *on* a snow patch.
- **Sliding into a present** stops the elf in front of it and sends the present on in the same direction, by the same rule. Boards, snowmen, presents and the elf stop it, and a snow patch catches it. A present that can't move doesn't. A present right beside the elf is pushed without the elf moving.
- **Stars don't stop anything.** A present has to come to rest on a star. A level is delivered when every star has a present (any present fits any star).
- **Moves** count the moves in your current path, so undo takes one back. **Par** is the fewest moves (breadth-first solver).
- **Stars:** ★★★ at par, ★★ within par + max(2, 30%), ★ for delivering it. Using a hint caps the level at ★★.
- **Undo** is free and unlimited, and so is **restart**.
- **Hint** shows the next move toward a par solution (an arrow by the elf). After a hint, the next one is ready 8 seconds later, with the button counting down.
- **Stuck:** the game never says so on its own. Asking for a hint in a position that can't be won says so instead (for free: no cooldown, no star cap), and the undo button glows until the next move.
- **Unlocking:** level 1 and 2 are open; a level opens when either of the two before it is delivered, so you can skip one rink but not two in a row.
- **The payoff:** each delivery sends the presents hopping on their stars, then lifting off one by one, shrinking as they rise, until each bursts into a star that shoots up into the sky. The first time all twelve are delivered, the rink fades away and the view tilts up to the sky. The 23 presents come back as 23 stars, falling one by one into a constellation of a Christmas tree: the outline draws itself in, baubles in the present colours twinkle, and a 24th star lights up on top. Then "Merry Christmas!" and your stars out of 36. (Day 16 already had Santa's sleigh and reindeer, so this day keeps them out.)
- Progress (best moves and stars per level, the finale seen, the last level) and the music setting are kept in this browser.

## Levels
Twelve rinks of at most 9x9 cells (7x7 inside the boards). The first three each teach one thing with a tip: plain ice and pushing, the snow patch, the snowman. Level 4's tip is about undo, level 5 brings two presents, level 10 brings three.

| # | Name | Presents | Par |
|---|---|---|---|
| 1 | First Delivery | 1 | 4 |
| 2 | Snow Day | 1 | 7 |
| 3 | Hello, Snowman | 1 | 9 |
| 4 | Cocoa Break | 1 | 11 |
| 5 | Tag Team | 2 | 17 |
| 6 | Two Stockings | 2 | 21 |
| 7 | Side by Side | 2 | 26 |
| 8 | Snow Drifts | 2 | 27 |
| 9 | Round the Snowmen | 2 | 34 |
| 10 | Three Wise Gifts | 3 | 33 |
| 11 | Paper Chase | 3 | 40 |
| 12 | Christmas Eve | 3 | 51 |

Levels 1, 3, 4, 6, 8 and 10 come from the prototype. The rest came from `tools/gen.mjs`: random rinks, hill-climbed, then scored. A rink scores higher when its answer is long, when every piece matters (removing any snowman, snow patch or inner board changes the answer), when random mashing rarely solves it, and when its presents are pushed more than once. Every level has under 7,000 reachable positions, so the hint and stuck checks are instant.

## Balance
Lazy players are tested along with good ones (`npm test`):
- **Mashing** random arrows solves level 1 about one time in six within a minute. From level 5 on it almost never does, and a minute of mashing from the start never gets past level 4.
- **Mashing with undo**, backing out of every dead end (as if checking with a hint after every move, for free), always gets there eventually. That's a random walk over positions that can still be won, and from level 5 on it takes hundreds of presses (a minute or more) per level, about 40 minutes for the game.
- **Following hints** alone is possible but slow: the cooldown adds up to over half an hour.
- A thinking player finishes in 20 to 40 minutes. Par on every rink is the hard second goal.

## Cut list
More mechanics (holes a present plugs, one-way ice, several elves), a level editor, a move-by-move replay, a timer, leaderboards, a trailer.

## Style
- **The rink is the picture.** Each level renders at the biggest whole number of device pixels per game pixel that fits its rink in the space the HTML leaves, never smoothed, so small early rinks get the biggest pixels. The sky, far hills and snow fill the rest of the screen.
- **Landscape:** the HUD and the tip at the top left, the rink in the middle, the buttons in a column on the right within thumb reach.
- **Portrait:** the HUD at the top, then a band of sky with the moon, the rink, the tip, and the buttons along the bottom within thumb reach.
- **The rink** is seen from above and a little in front, 16 px a cell. The ice is pale blue with faint grid lines, glints and old skate scratches. The boards are wood planks under a dusting of snow, with a front face where the cell below is open; there are 16 variants, one per neighbour mask. Snow patches are soft white drifts edged in blue. Stars are gold, emissive and pulsing.
- **Presents** come in red, green, blue and violet, each with its own ribbon and a bow. A delivered present glows warm.
- **The elf** has a green tunic, a red hat with a white pompom, pointy ears and striped stockings. It comes in three facings, and its poses are stand, blink, slide (arms out), push, think (stuck), cheer and a squash for bumps.
- **Around the rink:** the night sky, moon and pine hills from Day 16's engine, falling snow, lanterns beside the rink where there's room, and the aurora, which brightens with every level delivered and blazes in the finale.
- Every sprite has a 1 px ink outline (`#140c24`).
- **Palette:** ink `#140c24`, ice `#b4def4`/`#dcf2ff`/`#6e9ecc`, boards `#9a5a34`/`#6a3a22`, snow `#eef4ff`/`#c4d2ee`, star gold `#ffd23a`, tunic `#3aa858`, hat `#e0403c`.
- **Text:** HTML over the canvas in Trebuchet (`#fff2d6` on deep navy panels). Pops over the scene ("DELIVERED!", "?") use the 3x5 pixel font.

## Sound
Web Audio only:
- skates hiss as the elf slides, and presents scrape
- the boards knock, a snowman thumps softly, snow crunches
- a bell rings when a present lands on a star, one step higher up a G major arpeggio for each star filled
- a quick rising swish for undo, a little "nuh-uh" for a slide that goes nowhere, two soft notes when a hint finds no way on
- a rising whistle and a high bell as each delivered present lifts off; in the finale a chime for every star that lands, then a big chord and a gliss of bells for the star on top
- the music box plays *We Wish You a Merry Christmas* and *Deck the Halls* (traditional, public domain) with 16 s rests between them; `M` turns it off

## Locked references
`npm run smoke` writes the key frames to `shots/`. `dev.html?at=sheet` shows a rink mid-solve with skate marks, a delivered present and the hint arrow.
