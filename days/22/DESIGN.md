# Day 22: Jingle Bell Wrap

**Genre:** cozy time management · **Art:** low-fidelity pixel art, every pixel painted by code, a wooden market stall at dusk lit by its lamps, the Christmas tree and the old town's windows · **Play time:** four hours of 70 to 90 s (310 s in all), about 5½ minutes with the cards; a replayed hour adds a minute or so · **Platforms:** phone and desktop browsers, 60 fps

## Pitch
*Jingle Bell Wrap*: December 22, two days to Christmas Eve, and the market on the old town square is full. You're the elf at the gift-wrapping stall. Read each customer's order, fetch the toy, wrap it in the right paper with three neat folds, tie the right ribbon and hand it over before they lose patience. Plan ahead and the elf never stands still. Fumble, and the line backs up.

## Feeling
Busy, warm and readable. The game is about thinking ahead, not speed: the elf walks at its own pace, so the skill is choosing what to do next (who's most impatient, which order is quickest) and queuing it so the elf is never idle. Then a short moment of rhythm on each gift: three taps in time. It should feel like a calm rush, chill but never trivial. Mashing gets you crumpled paper, and you can't play it while doing the dishes.

## Rules
- **The hour:** each hour has a clock (70 to 80 s for 60 minutes) and a goal in coins. Reach the goal by the end and you pass (one star); the two higher thresholds give two and three stars. No new customers come in the last 9 seconds (last call). A failed hour is replayed with new customers; progress (best stars per hour, the furthest hour, evenings finished) and the music setting are kept in this browser.
- **Customers** arrive every few seconds (the hour's gap) and wait in a line of up to 3 behind the stall; more walk on by. When one of the three places at the counter is free, the next in line steps up. Each has an order of 1 to 3 gifts, a line each: a toy, a paper and a ribbon, drawn from what's on the racks that hour.
- **Patience:** each customer has a patience in seconds (36 to 42 for one gift, 15 to 16 more for each extra one; children 65% of that, Santa 70 s). It drains while they're at the counter, shown as three hearts. At zero they walk off ("HMPF!"). Each right gift gives back 20% of it; a wrong one costs 25%.
- **The elf's list:** every tap (a toy, a paper, a ribbon, a customer, the bin) is an action for the elf. It does one at a time and remembers 3 more, shown as numbered badges on their targets. ↶ (or Backspace, or a right-click) takes back the last one. An action that makes no sense when it comes up (a paper with no toy on the table, a new toy on a busy table) is refused with a "NO" and a tip, and the elf goes on to the next.
- **Help for reading:** while a finished gift is on the table or on its way, the bubble of each customer it's for glows gold and the line it matches lights up. The very first gift (until 16:00 has been passed once) is guided: a bouncing arrow and a pulsing frame on what to tap next.
- **Generous taps:** the racks' tap zones are bigger than they look. The top row reaches up into the floor, the bottom row down past the stall, and empty (locked) rows count as the last stocked one.
- **Making a gift:** the elf walks to each station (76 px/s) and works a moment there.
  - **Toy:** from the shelf to the table.
  - **Paper:** onto the toy. Then the fold begins.
  - **Ribbon:** tied on the wrapped box.
  - **Customer:** lift the gift and hand it over the counter. If it doesn't match a line of their order, they refuse it, lose patience, and the elf puts it back on the table.
- **The fold:** a white marker sweeps across a bar and back (1.3 s per round trip). Tap while it's in the green (30% of the bar, so 0.2 s a pass): three hits and the gift is wrapped. The green moves after each hit. A tap outside the green is a miss, and so is a tap less than 0.18 s after the last (mashing). So is a whole round trip twice over with no tap at all (dawdling). Three misses and the paper crumples. No misses at all: a neat fold (+1 coin). Nothing new can be asked for while folding; any tap anywhere is a fold tap. A tap also counts if the marker was in the green when the finger landed (the event's timestamp, up to 0.1 s before the game got it), so a phone's touch lag never costs a fold; this only ever helps. On Android phones a short buzz marks each hit, a double buzz a miss and a long one a crumple.
- **Lumpy gifts:** a crumpled fold, paper on a gift that already has paper, or a ribbon on an unwrapped toy all make a lumpy gift. It can only go in the bin, which clears the table.
- **Pay:** a gift earns 5 coins, plus a coin for each heart the customer has left (children tip double), plus 1 for a neat fold. Finishing a whole order adds 2 for each extra gift in it, and Santa adds 10.
- **The hours:**

| Hour | Racks (toys, papers, ribbons) | Customers | Goal (★ ★★ ★★★) |
|---|---|---|---|
| 16:00 Opening time (70 s) | teddy, train · stripes, dots · gold | one gift each, every 11 to 14 s, patient (42 s) | 28 · 40 · 46 |
| 17:00 After work (75 s) | + Dala horse · + stars · + silver | a third want two gifts, every 9.5 to 12.5 s | 40 · 54 · 68 |
| 18:00 Little ones (75 s) | + plum | 40% children: less patient, tip double, two gifts at most | 46 · 62 · 76 |
| 19:00 The last rush (90 s) | all | 15% want three gifts; a rush from 14 to 34 s (someone every 5.5 to 7 s); then Santa (below) | 60 · 75 · 90 |

- **Santa, the evening's boss:** the 19:00 time bar shows a little red marker for when he lands. At 19:27 (40.5 s) the square goes quiet: nobody new comes, sleigh bells ring, his sleigh flies in over the roofs, and the toast says "Santa lands at 19:35. Finish your orders!" At 19:35 (52.5 s), with a "HO HO HO!", everyone still at the counter makes way (no penalty, they just leave) and Santa steps up to the middle place, alone. He wants three gifts; his bubble has a gold frame and a +10 coin beside it; his hearts count down to 20:00, when he leaves. Served in full, he pays the three gifts (5 + hearts + neat each), 4 for the order and his 10-coin tip, about 40 coins: most players need him to reach the goal. Then at closing his sleigh takes off across the sky before the hour's card, and the evening's card says he flew off happy. If he didn't get all three, the evening's card says so and offers to play 19:00 again.

## Balance
Players from `src/02_logic.js` play whole evenings in the tests (`npm test`) over 24 seeds, up to 3 tries an hour. Each sees only what a player sees, at its own pace:

| Player | What it does | Result |
|---|---|---|
| think | serves the most urgent customer it can still serve in time (Santa first), plans three actions ahead, sharp folds, starts no gift it can't finish before Santa lands | 24/24 evenings, every hour first try, 10.5 of 12 stars, Santa served every time |
| human | one of the two most urgent (Santa first), plans two ahead, half a second or so between taps, a fold off now and then, a misread in 25 | 24/24, 0.2 retries an evening, 7.2 stars, Santa served in about 4 evenings in 5 |
| sloppy | leftmost first, slow, guesses more folds, a misread in 16 | 16/24 (up to 3 tries an hour), 4.5 stars, Santa served about 1 in 3 |
| glance | plays well, but only looks for a second every 5 to 7 s (doing the dishes): the elf waits, folds dawdle and crumple | 0/24, no hour passed |
| lazy | never reads the orders: the first toy, paper and ribbon to whoever | 0/24, no hour passed |
| masher | taps everything as fast as it can | 0/24, 0 coins |
| idle | does nothing | 0/24 |

Thinking ahead is the game. The thinking bot makes a gift in about 8 s and keeps everyone happy. Serving the wrong customer first, or leaving the elf idle, makes people walk off.

## Cut list
The prototype's gift-tag station (one tap fewer per gift on a phone). Also: upgrades between hours, more than one elf, scissors and tape as their own steps, a money tin to empty, gift decorations, customer moods beyond patience, an endless mode.

## Style
- **The view:** fixed, the stall seen from the elf's side. The core (180x184 game px: the counter, the floor and the four stations) is placed at the biggest whole number of device pixels per game pixel that fits. On a wide screen the HUD sits in the stall's plank walls beside it. On a tall one the stall sits low for thumbs with the buttons below it, and the HUD comes down out of the sky to sit just above it (the tip line above the HUD, toasts at the top); on a short one the HUD stays at the top. The market fills whatever else is on screen.
- **Lighting:** the scene and the sprites are lit per pixel by up to 12 point lights: the lamp over the table, two lamps at the counter, the market huts, the string lights, and flashes when a gift is paid for. The ambient falls from a last blue dusk at 16:00 to deep night by 20:00. Posterized with a Bayer dither.
- **The square:** a row of stepped-gable old-town houses with lit windows, a tall Christmas tree with twinkling lights and a star, string lights across the square, red market huts with lit counters, the moon, people strolling by, and snow falling outside the stall.
- **The stall:** a red-and-white valance with coloured bulbs, wooden posts, a counter with a garland, a tip tin and a shop bell (it rings when someone steps up). Below it, from left to right: a toy shelf (teddy bear, wooden train, Dala horse), a stand of paper rolls (candy stripes, green dots, blue stars), the work table with tape and scissors, a board of ribbon spools (gold, silver, plum) and a wicker bin. Locked rows are empty.
- **Customers:** 28 adults and 10 children drawn from skin tones, coats, hats, hair and scarves, plus Santa. They show their faces (calm, happy, worried, cross, joyful, blinking) over the counter and slide in and out. The line waits small in the background.
- **The elf:** a 17x23 figure in a floppy red hat with a white bobble, pointy ears, a green tunic and a belt, in three directions, walking or working with its arms up. It carries what it's fetching, and the gift over its head to the counter.
- **The gift on the table** goes through its stages: the toy; the sheet under it; one flap, two flaps; the wrapped box; the bow. A lumpy gift is a crumpled ball.
- **Text:** HTML over the canvas in Trebuchet (`#fff2d6` on deep navy panels): the clock, the hour's name and its time bar; the coins with the goal and star marks on a bar; tips and toasts. Pops over the scene ("+9", "NEAT!", "TOO FAST", "HMPF!") use the 3x5 pixel font.

## Sound
Web Audio only:
- a market bed: a murmuring crowd that swells as the counter fills, and a sleigh's bells passing now and then
- the shop bell as someone steps up, a soft voice for a new order
- a wooden clack for a toy, a paper rustle, a ribbon zip; a thump as things land on the table
- the fold: a rising pluck for each hit, a dull buzz for a miss, a crisp crease when it's wrapped (a sparkle for neat), a crumple for lumpy
- coins (more for more hearts), a happy "thanks", a "hmph" for a wrong gift, a grumble for someone walking off, the bin's thud
- the hour: a clock striking the hour at the start, ticks in the last ten seconds, a win or lose chord; the rush; Santa's "ho ho ho" and sleigh bells
- the music box plays *Joy to the World* (Isaac Watts and Lowell Mason; public domain) with rests between plays. `M` turns it off.

## Locked references
`npm run smoke` writes the key frames to `shots/`. `dev.html?at=cover` is the art reference and the cover (the last rush: Santa and two customers at the counter, the elf with a plum ribbon for a starry gift). `?at=fold`, `?at=botch`, `?at=quiet` (the sleigh flying in), `?at=santa` (Santa alone at the counter), `?at=result`, `?at=won` and `?at=wonsad` show the other key moments.
