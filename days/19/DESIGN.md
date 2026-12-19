# Day 19: Stack the Halls

**Genre:** cozy physics stacking, one button · **Art:** low-fidelity pixel art, every pixel painted by code, the North Pole loading yard on Christmas Eve · **Play time:** 10 to 20 minutes for all eight sleighs; longer for three stars on each · **Platforms:** desktop and phone browsers, 60 fps

## Pitch
*Stack the Halls*: *Deck the Halls* with presents. The sleighs are lined up at the workshop, and an elf swings the presents over them on a crane. Drop each one at the right moment, pile them above the gold line and keep the pile still, and the reindeer leap into the sky with the load.

## Feeling
Calm, tactile and a little bit tense. Each present thumps into place, deeper for a big box, and the elves at the workshop door clutch their hats at every tumble and cheer every take-off. Nothing hurries you. The tension is the three-second hold, while the pile creaks and settles.

## Rules
- **The crane** swings the hook from one side of the sleigh to the other (4.6 m either side of the middle; one swing takes 4.5 to 5.6 s, depending on the sleigh). One button drops the present. A press up to 0.08 s early still counts.
- **The swing carries on:** a dropped present keeps 45% of the hook's speed. Over the middle of the swing that's about 2 m of drift by the time it lands, so you let go early. On the first sleigh, a dotted arc shows where each of the first three presents would land.
- **The next present** waits on the workshop's sill, then flies out to the hook 0.9 s after each drop.
- **The line:** when the top of the settled pile is above the gold line, a bar fills over it. If the pile stays still (nothing moving faster than 0.12 m/s relative to the sleigh) for 3 s, the sleigh is loaded. Any wobble starts the count over. While the pile is above the line the hook holds on to its present, so you can't spoil your own hold. If the pile wobbles above the line for more than 5 s, dropping unlocks so you can never get stuck.
- **Lost presents:** a present that falls below the deck is lost in the snow. Three lost and the sleigh starts over, with a fresh order of presents.
- **Stars:** three for no presents lost, two for one, one for two.
- **Unlocking:** sleighs 1 and 2 are open; a sleigh opens when either of the two before it is loaded, so you can skip one but not two in a row.
- **The payoff:** each loaded sleigh crouches, then leaps up and away to the right with its pile riding along, while the elves cheer. After the last sleigh, Santa's sleigh crosses the moon as a silhouette, the aurora blazes, "MERRY CHRISTMAS!" and your stars out of 24.
- Progress (stars per sleigh, the finale seen, the last sleigh) and the music setting are kept in this browser.

## The presents
Ten shapes, from a 1.0 m cube to a 2.4 m plank. Each sleigh deals its own bag of shapes, shuffled, then shuffled again when it runs out, and never the same shape twice in a row. The first present is always plain paper. On the sleighs that bring a new kind, the second present is that kind.
- **Paper** (6 papers, 4 patterns): friction 0.6, no bounce.
- **Foil** (silver or gold, twinkling): friction 0.05, so it slides off anything that isn't flat.
- **Jack-in-the-box** (violet with gold stars): springy (restitution 0.28). Anything that lands on it bounces too, and the jack pops out of the lid.

## Sleighs
| # | Name | New | Line (deck at 12.2) | Swing |
|---|---|---|---|---|
| 1 | First Load | dropping, the swing, the hold (big friendly boxes) | 9.5 | 5.6 s |
| 2 | Odd Sizes | planks, tall boxes, flats; the next present matters | 9.1 | 5.2 s |
| 3 | Restless Reindeer | the sleigh bobs 0.28 m as the reindeer stamp | 9.1 | 5.2 s |
| 4 | Gusty Night | gusts up to 1.8 m/s² push falling presents; the windsock turns 1.5 s before | 9.1 | 5.2 s |
| 5 | Tinsel and Foil | 30% slippery foil | 9.2 | 5.2 s |
| 6 | The Little Sled | a 4 m deck instead of 6, and a quicker crane | 9.5 | 4.5 s |
| 7 | Jack-in-the-Box | 25% springy jacks | 9.4 | 5.2 s |
| 8 | Christmas Eve | Santa's 6.8 m sleigh: bob, wind, foil and jacks, the highest line | 8.6 | 4.8 s |

## Balance
Bots play every sleigh in Node (`npm test`, 20 tries each; `node tools/sim.mjs` prints the table):
- **The masher** drops every present the moment it reaches the hook. It never loads any sleigh.
- **The middle-dropper** lets go whenever the hook is over the middle of the sleigh, the obvious trick. With 45% carry, those presents land near the deck's edges and fall off. It loads at most one try in ten (1 in 20 on sleighs 2 and 5, never on the rest). Random timing never loads a sleigh.
- **A casual aimer** (aims at a sensible spot with 0.45 m of error, doesn't wait for the pile to settle) loads sleigh 1 about 9 tries in 10, then 50 to 80% on sleighs 2 to 6, and 20 to 35% on the last two.
- **A good aimer** (0.25 m of error, waits for the pile to settle) loads sleighs 1 to 4 most tries (75 to 95%), and the rest about half the time or more. Jack-in-the-Box and Christmas Eve are the hard ones.

## Physics
A Box2D-lite rigid-box engine in plain JavaScript with no DOM (`src/02_world.js`), shared by the game and the Node tests: oriented boxes, two clipped contact points per pair, warm-started sequential impulses (14 iterations) with friction, and sleeping. It runs a fixed 1/120 s step in metres, and the game draws 14 px per metre. Everything random comes from the world's seeded generator, so a seed and a list of drop times always play out the same. The sleigh is kinematic. A loaded pile is frozen onto the sleigh for the take-off.

## Cut list
A swinging rope (pendulum) on the hook, presents of other shapes (round baubles), a score for packing, a trailer.

## Style
- **A side view at night.** The game renders at the biggest whole number of device pixels per game pixel that fits about 250x215 game px (landscape; wide windows see more of the yard) or, in portrait, exactly 240 game px across (a fractional pixel, so the sill, the whole crane and Santa's reindeer fill the phone edge to edge, with sky above). The camera doesn't move.
- **The backdrop** is one shader: the sky, stars, the moon and the aurora (brighter with every sleigh loaded), a far ridge of pines, the far North Pole village with its windows, and the snowy yard lit by lantern pools.
- **The yard:** a falu-red workshop with a snowy gable, lit windows, open doors on a warm hall and a "TOYS" sign. Its tall loading tower has a sill where the next present waits. There's a candy-striped crane beam on wooden lattice posts with a garland of lights, the elf's red cab and hook, a windsock, the North Pole itself, a signpost, pines, lanterns and a little decorated tree.
- **The sleighs** are red with gold scrolls and curled runners, in two layers so the presents sit inside them: standard, a little sled, and Santa's own (Santa rides at the front and waves).
- **Reindeer** have antlers, a white tail, a red harness and a gold bell. Their poses are stand, stamp, trot (two frames), leap and fly (two frames). Elves wear a floppy red hat and pointed ears; their poses are stand, blink, cheer, worry and wave.
- Every sprite has a 1 px ink outline; presents turn freely as they tumble, pixel by pixel.
- **Text:** the HUD, tips and cards are HTML over the canvas in Trebuchet. Pops over the scene ("LOADED!", "2 LEFT", the hold count, "MERRY CHRISTMAS!") use the 3x5 pixel font.

## Sound
Web Audio only:
- the hook's clack as a present lets go, and a clink as the next one reaches it
- cardboard thumps (deeper for bigger presents, a wooden knock on the deck), a crinkle for foil, a boing for jacks
- a whistle and a plop in the snow for a lost present, and two sad notes
- a chime over the line, a bell for each second of the hold, a low note when the pile wobbles
- hooves and sleigh bells as a sleigh trots in, stamps when it bobs, a whoosh as the windsock turns, and the wind swelling with each gust
- sleigh bells and a music-box flourish for a loaded sleigh, a shimmer for the take-off, a big chord and cascading bells for the finale
- the music box plays *Deck the Halls* (Welsh, traditional, public domain) with 12 s rests between plays. `M` turns it off.

## Locked references
`npm run smoke` writes the key frames to `shots/`. `dev.html?at=sheet` shows a sleigh part loaded (the art reference); `dev.html?at=fin` plays the last sleigh to the finale.
