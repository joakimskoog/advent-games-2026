# Day 21: Shiver Bells

**Genre:** cozy-tense survival (top-down) · **Art:** low-fidelity pixel art, every pixel painted by code, a snowy forest at night lit by a lantern, a stove and the cabin windows · **Play time:** one night of 6 minutes (360 s), about 6½ with the start and the dawn; a retried watch adds a minute or two · **Platforms:** desktop and phone browsers, 60 fps

## Pitch
*Shiver Bells*: December 21, the longest night of the year, and you're alone in a log cabin in a Swedish forest. The stove is your life. Go out into the dark with a lantern and a sled for branches and dead trees, get back before the cold takes you, and keep the fire burning until the sun returns. Every log is a choice: burn it now, or build with it (a steel axe, a tiled stove, winter clothes) so the rest of the night goes better. And all night the great storm before dawn is coming.

## Feeling
Cozy inside, tense outside. The cabin is warm wood, a sleeping cat, Advent candles and the fire's crackle. Outside is blue snow, wind and a small circle of lantern light that shrinks in a storm. Every trip is a small bet: the big trees are deep in the forest where the snow is deep and the cold bites hardest. One more tree on the sled, or home now? You start out weak and end strong enough for the great storm. The night has its moments (an owl, wolves at midnight, the northern lights, church bells at dawn), and the end is a reward: the sky goes gold, bullfinches land in the yard, and "THE SUN RETURNS".

## Rules
- **The clock:** the night runs from 15:00 to 08:30 in 360 seconds; the start card says so, and the HUD counts down to sunrise. The temperature falls from −9° to −23° at 05:00, then eases to −17°. The colder it is, the faster the stove burns (1.35 to 1.9 fuel a second, a quarter less with the tiled stove) and the faster you cool outside.
- **The stove** starts at 70 of 100 fuel. When it reaches 0, the night is lost. A branch is worth 5 fuel and a log 20.
- **The sled:** you pull a sled that holds 8 units: a branch weighs 1 and a log 2. Each unit slows you a little on a trail (3%) and much more in deep snow (6.5%). Walk over a branch or a log and it goes on the sled. When it's full you're told so.
- **Trees by distance:** the dead trees near home are small snags (1 log, 1.8 s to chop), farther out stand trees of 2 logs (3.2 s), and deep in the forest the old giants (3 logs, 4.6 s). Hold the action within reach to chop; let go and the progress decays slowly. A felled tree's logs go on the sled; what doesn't fit is left in the snow by the stump.
- **Deep snow and trails:** the yard and the path are trodden; from about 60 px out the snow gets deep (fully by 150 px), and fresh deep snow slows you by up to 40%. Your steps pack it into a trail (one pass about halves it, two flatten it), so the way home along your own trail is quicker. It keeps snowing: trails fill back in over a minute or two, and a storm buries them in seconds. Tap-to-walk prefers trails.
- **The stove and the wood box:** standing by the stove, the wood goes in by itself a piece at a time (logs first) while there's room. What doesn't fit is stacked in the wood box (8 units). The box feeds the stove by itself (branches first, then logs) whenever there's room. The box is your stockpile: the reserve for the storms, and what you build with.
- **The workbench:** anywhere in the cabin you can build three things, once each, for 3 logs apiece (from the box first, then the sled): **a steel axe** (chop 40% faster), **a tiled stove** (it burns 25% slower) and **winter clothes** (the cold bites 35% less). 9 logs for all three, wood that doesn't burn, so the question is what to fix first and when you can spare it. Each shows: the iron stove becomes a white tiled stove with blue flowers and a brass door; you get white mittens, a patterned sweater and a fur hat.
- **Fire pits:** out in the forest (at least 60 px from home, one per spot) you can light a fire from a log on the sled. By it (26 px) you warm up instead of cooling; it burns 70 s; a storm puts it out. It lets you reach the old giants in the coldest hours.
- **Warmth:** 100 when you start. Inside the cabin it climbs back (slowly if the fire is low). Outside it falls: faster the farther from home (much faster than near it: one honest trip to the giants uses most of it), the colder the hour, in a gust (×1.7) and much faster in a storm (×5). Below 30 you're told to get back.
- **Falling in the snow:** at warmth 0 you collapse. You lose a chance and 12 fuel while you're out; the sled's load is left in the snow where you fell, and you wake 3 seconds later by the stove at warmth 50. With no chances left, the night is lost.
- **Gusts** come every 13 to 24 seconds from about 17:00 and last 4.5 s (never just before a storm).
- **Storms:** two snowstorms, at about 19:35 and 23:50 (16 and 18 s), then the great storm at about 05:20, 40 s long, through which the stove burns 20% hungrier. At 03:00 you're told it's coming. Each is warned of 9 seconds ahead, and the time to the next one always shows under the clock ("A snowstorm is coming. Get inside!"). In a storm the snow whitens, the lantern's light shrinks, outside the cold is brutal, and when it passes it has buried your trails and any logs left lying out.
- **Watches:** dusk (15:00), evening (19:00), midnight (23:00) and the small hours (03:00). Each is a checkpoint: a lost night offers "Try again from 19:00" (or whichever watch you were in), or the whole night over.
- **Stars:** at dawn, one per chance kept (1 to 3).
- **Branches** respawn now and then (every 6 s, up to 42) deep in the forest (150 px and more); the dead trees don't. The near snags go first, so later trips go deeper and colder.
- Progress (best stars, nights survived) and the music setting are kept in this browser.

## The forest
720x720 px, the cabin in the middle (104x74, door south). The dead trees grow in three loose rings: 6 snags (1 log) at 98 to 128 px, 8 trees (2 logs) at 165 to 215 and 13 giants (3 logs) at 240 to 305. 430 living pines fill the rest, thicker toward the edge, with a clear yard round the cabin and a path south from the door. 26 branches lie about to begin with. The forest is grown from a seed (21 for the real game; the tests use 24).

## Balance
Players from `src/02_world.js` play whole nights in the tests (`npm test`) over 24 forests:

| Player | What it does | Result |
|---|---|---|
| think | weighs every tree and loose log by the time it costs per log (the walk through the snow, the chop, the way home), takes only a trip it has the warmth for plus a margin, stocks the box, times trips to beat storms; builds the axe, the clothes, then the stove when it has the logs, no storm is near and a reserve is left | 24/24, all 3 stars, all three built in most nights |
| human | the planner with slower reactions, lingering by the fire, one of its three best targets, a smaller margin, home as soon as a storm is announced; clothes, then the stove | 22/24, losses in the great storm |
| sloppy | goes for the best target without checking it has the warmth, a careless margin, slow reactions, storms only noticed when they hit | 24/24, a star lost now and then |
| reckless | goes for the nearest tree and loads the sled full; ignores the cold and storms; never builds | 1/24, about 3 falls a night |
| branches | only picks up branches near the cabin, never chops | 0/24, out of wood around 19:00 |
| idle | never leaves the stove | 0/24, out of wood at 17:30 |
| masher | runs in random directions with the action held down | 0/24, out of wood at 17:30 |

Watching the warmth bar is the game: a player who ignores it falls in the snow and loses the night. The burn rate leaves the planner some slack: it still mostly wins at 1.2× the burn and loses by 1.4× (`tools/sweep.mjs`). A retried watch with careful play usually saves a reckless night.

## Cut list
Several nights or days, hunger, people to keep warm, laws, morale, automated gathering, a research tree, stoking the stove past full, a map, animals to meet, more than one stove, saving the forest's state between visits.

## Style
- **The camera** follows you, top-down, at the biggest whole number of device pixels per game pixel that keeps at least 200 game px on screen's short side. No smoothing.
- **Lighting:** the scene and the sprites are lit per pixel by up to 12 point lights: your lantern (warm, 58 px, smaller in a storm), the stove and the candles inside, the cabin windows, the door lamp and the doorway, against a moonlit blue ambient that drifts with the hour (dusk lilac, deep night navy, the aurora's green and violet ripple from about 03:35 until the great storm, gold at dawn). Posterized to 24 levels with a Bayer dither.
- **The cabin:** from outside, a snowy roof (shaded north slope, ridge, drifts) over a log front with two lit windows, a door, a wreath and a lamp. Walk in and the roof fades away to show the floor: planks, the iron stove with its fire window, the wood box (logs end-on, sticks), the quilted bed, a rug, a table with four Advent candles and a straw goat, a workbench with a saw and a hammer (the stove turns into a tiled one when you build it), and a ginger cat asleep (sitting up and meowing when the fire is low).
- **The forest:** deep snow that's brighter and drifted, trodden trails greyer and flatter with a lip of pushed-up snow (from a depth texture), snow-dusted pines in three shapes, grey dead trees in three sizes and three shapes (they glint when you're near, and tip over in four frames when felled), stumps, branches, logs left lying, rocks, fire pits (a ring of stones, crossed logs, flickering flames that light the snow, sparks and smoke), footprints that fade, and falling snow (streaks in the wind). The chimney smoke thins as the fire burns low.
- **You:** a 13x18 figure in a blue bobble hat, red coat and scarf, in three directions, with a lantern; an axe swing; you sink to your shins in deep snow, kicking up puffs. A wooden sled trails behind on its rope (16 directions) with the logs and branches stacked on it; it waits by the door while you're inside.
- **The edge of the cold:** frost creeps in from the screen's edge as your warmth falls, and the screen fades to black when you collapse.
- **Text:** HTML over the canvas in Trebuchet (`#fff2d6` on deep navy panels): the warmth and stove bars, your arms, the clock, the watch, the temperature and your chances. The workbench sits along the bottom while you're in the cabin (three cards along the bottom, each with a pixel picture, what it does and its price, or Built; keys 1 to 3, or tap); a fire button shows outside when you have a log. Pops over the scene ("+LOG", "MEW", "THE SUN RETURNS") use the 3x5 pixel font.

## Sound
Web Audio only:
- steps that crunch in snow and knock on the cabin floor; a twig snap as you pick up a branch
- axe chops, a creak and a crash as a tree falls
- the fire: a roar that grows with the fuel, crackles, a whoomph when wood goes in; a knock as wood is stacked in the box
- the wind: a constant band that rises in gusts and howls in storms, muffled indoors; a warning bell before each storm
- a heartbeat as the cold gets to you, a thud when you collapse, a soft chord when you wake
- the cat's meow when the fire is low; an owl at 17:30, wolves at midnight, church bells at 08:00, a chime on the hour and two bells at each watch
- dawn: bullfinch chirps and a rising chord; a falling one for a lost night
- the music box plays *The First Noel* (traditional English carol; public domain) with rests between plays, ducked during storms. `M` turns it off.

## Locked references
`npm run smoke` writes the key frames to `shots/`. `dev.html?at=cover` is the art reference and the cover (the small hours under the northern lights, walking home with wood); `?at=chop`, `?at=inside`, `?at=storm`, `?at=cold` and `?at=dawn` show the other key moments.
