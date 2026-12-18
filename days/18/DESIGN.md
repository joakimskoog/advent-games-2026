# Day 18: Hop on the Housetop

**Genre:** cozy precision-lite platformer · **Art:** low-fidelity pixel art, every pixel painted by code, a sleeping town on Christmas Eve · **Play time:** 10 to 20 minutes for all six streets; longer for three stars on each · **Platforms:** desktop and phone browsers, 60 fps

## Pitch
*Hop on the Housetop*: the 1864 carol *Up on the Housetop*, played. It's Christmas Eve and the whole town is asleep. Santa has one sack and a lot of roofs. Land on every glowing chimney to drop its present down, then make it to the church bell by midnight.

## Feeling
Brisk, bouncy and forgiving. The music box plays the carol, boots crunch on snow and click on slate, and every delivery lights up the house below. You never lose: a fall puts Santa back on the last chimney he delivered to, a second later. The challenge is in going fast, not in surviving.

## Rules
- **Running and jumping:** Santa speeds up quickly and stops quickly on snow. Holding jump (Space, up, `W`, `Z`, `X` or `K`) jumps higher (about 33 px) and letting go early cuts it short. One press is one jump. There's a little grace after running off an edge (coyote time, 0.09 s), and a press just before landing counts on landing (0.11 s buffer). Gravity is lighter at the top of a jump and heavier on the way down.
- **Presents:** a chimney with a present floating over it glows. Landing on it delivers the present (the present hops from the sack into the chimney and the house's windows light up), and the chimney becomes your checkpoint. Plain chimneys are just in the way.
- **Falls:** dropping into the street or being hit by an icicle sends Santa back to the last checkpoint after 0.75 s. Presents you delivered stay delivered, and the clock keeps running.
- **The goal:** each street ends at a gold star on its last house (the bell on the last street). Reaching it with presents still waiting says how many are left, and arrows at the screen edge point back to them.
- **Ice:** icy roofs keep you sliding after you let go, and turning is slow. An icy slope slides you down it; snow doesn't.
- **Smoke:** hold jump in chimney smoke and it lifts you up, to a height limit; let go and you drift down slowly.
- **Awnings:** market stall awnings bounce you up, and holding jump as you land bounces you much higher.
- **Cornices and ledges:** snow cornices shake for 0.7 s once you stand on them (enough to run across the widest), then fall away, and come back 3.5 s later.
- **Icicles** hang from garlands across the gaps. When Santa runs under one it shakes for half a second, then falls.
- **Lanterns** are extra checkpoints on the longer streets; they light as you pass.
- **Stars:** ★★★ at or under the street's gold time, ★★ within 1.5x gold (silver), ★ for finishing. The clock starts with your first move.
- **Unlocking:** streets 1 and 2 are open; a street opens when either of the two before it is finished, so you can skip one but not two in a row.
- **The payoff:** each street ends with "HO HO HO!", sparkles over the star and the results. On the last street, Santa rings the bell and it strikes twelve. With each strike more of the town's windows light up, while the camera lifts toward the aurora. Then "Merry Christmas!" and your stars out of 18.
- Progress (best time and stars per street, the finale seen, the last street) and the music setting are kept in this browser.

## Streets
Six streets, 1,300 to 1,600 px long, each with a tip on arrival. Hints appear just before Santa reaches each new thing: the first present chimney, the first icy slope, the first smoke, the awning that needs a big bounce, the first snow ledge. Later streets bring back the smoke and awning hints. They show on every visit, once each, and wait until the last message has been up for 2.5 s. `{jump}` and `{run}` in the text become Space and the arrows on a keyboard, or the pads on a phone. The gold times are about 1.3 to 1.5 times the route finder's frame-perfect run. A good player gets gold in a few tries; a first run usually lands silver.

| # | Name | Presents | New | Gold | Route |
|---|---|---|---|---|---|
| 1 | Click, Click, Click | 3 | running, jumping, chimneys | 0:19 | 13.5 s |
| 2 | Slippery Slates | 4 | icy roofs and slopes | 0:19 | 14.9 s |
| 3 | Smoke Signals | 4 | riding chimney smoke | 0:18 | 12.6 s |
| 4 | Market Square | 4 | bouncing on awnings | 0:19 | 13.4 s |
| 5 | Icicle Row | 4 | icicles, crumbling snow ledges | 0:19 | 14.3 s |
| 6 | Midnight Bell | 5 | all of it, then the church tower | 0:23 | 15.8 s |

## Level design
Every street teaches its new thing in four beats, with a lantern (checkpoint) between them:
1. **Meet it safely.** The first time, a mistake costs nothing: you land back where you were or bounce again.
2. **It matters.** The same thing, now over a gap.
3. **A twist** on it.
4. **Mix it** with what came before.

Across the game, the later streets mix in everything earlier, and the last street is the exam.

| # | 1. Meet it safely | 2. It matters | 3. A twist | 4. Mixed with earlier |
|---|---|---|---|---|
| 1 | a plain chimney to hop on the start roof, then a glowing one | gaps a little wider each time, a step up | a snowy gable with a present on its far slope, down and up again | narrow houses, the last present on one's chimney |
| 2 | a long icy roof that ends at a wall: slide, bump, hop up | an icy roof with a present on it that ends at a gap | an icy gable between two snowy roofs: stand on it and it slides you off onto snow; run at it to get over | an icy gable across a gap (keep running or it slides you back into the gap), down onto ice, and off its end onto a narrow house's chimney |
| 3 | smoke beside a tall wall: let go anywhere and you land back on the same roof | smoke rising out of a gap, from a low house that catches you if you miss | two columns in a row, the second from a narrow house far below | onto ice that slides you to a smoking chimney, up onto an icy roof |
| 4 | a gap too wide to jump with an awning in it: drop on, bounce over (if you don't steer, it just keeps bouncing you) | a tall house only the big bounce reaches (a small one bounces you again) | the market: awning to awning, no roof between | a big bounce onto ice, sliding to a smoking chimney under a tall wall |
| 5 | icicles over a roof: stop when one shakes and it falls in front of you; run and it falls behind | icicles over the gaps, right where you land | a snow ledge over a low roof (fall through and climb back), then one over a gap | ice under icicles with a present on it, a ledge off the end of the ice, then an icicle over a smoking chimney: ride straight up and it falls on you, so let it fall first |
| 6 | ice and chimneys | an awning's big bounce up to smoke, smoke up a tall house | icicles, a snow ledge, ice | an icy gable, an awning, then the church: up its roof and the stone ledges up the tower to the bell |

The tests check the first beats (`npm test`):
- the first obstacle is a plain chimney on the start roof
- the first icy roof ends at a wall
- standing anywhere on the first icy slope slides you onto snow
- letting go of the first two smoke columns at any height lands you on a roof
- the first awnings bounce you safely forever if you don't steer; the first needs only a small bounce, the second the big one
- running under the first icicles is safe, and so is stopping when one shakes
- the first snow ledge drops you onto a low roof you can climb back from

The streets are built from a small vocabulary (house, gable, awning, cornice, ledge, garland with icicles, lantern, tree, church), and each house's art is painted into the sprite atlas when the street loads. `node tools/map.mjs 3 --route` prints a street as a side-view text map with the stored route drawn on it.

`tools/route.mjs` proves every street can be finished: it searches 0.1 s moves (left, right or none, with jump held or not) layer by layer in time, keeping the 6,000 most advanced states. `npm run fair` runs it again with a weakened Santa (8% slower, jumps 5% weaker, so about 10% lower and shorter, and cornices giving way 15% sooner). Every street must still be finishable, so no jump needs pixel-perfect play. As a rule of thumb, a jump up onto a roof climbs at most 20 px of Santa's 33.

## Balance
Lazy players are tested along with good ones (`npm test`, 100 tries per street, 90 s each):
- **Mashing** random runs and jumps never finishes any street, and rarely delivers more than one present.
- **Holding right and mashing jump** finishes street 1 about one try in a hundred and street 2 a few times in a hundred, always slower than silver. From street 3 on it never finishes. Each later street has a smoking chimney beside a tall wall that only riding the smoke gets up. Holding right pushes Santa against the wall and out of the smoke, so you have to stand still in it.
- **A good player** finishes everything in 10 to 20 minutes. Gold on all six is the hard second goal.

## Physics
A fixed 1/60 s step in plain JavaScript with no DOM (`src/02_world.js`), shared by the game, the Node tests and the route finder, so a stored route plays back exactly. Santa is an 8x14 box. Collisions run X first (with a 7 px step up onto low edges), then Y. Slopes and ledges are one-way platforms you land on from above.

## Cut list
Moving hazards (cats, snowballs), collectibles beyond the presents, a sleigh, a level editor, a ghost of your best run, a trailer.

## Style
- **A side view at night.** The game renders at the biggest whole number of device pixels per game pixel that fits about 280x180 game px (landscape) or 224x200 (portrait), never smoothed. Portrait shows more sky above the roofs and keeps the roofs above the touch pads.
- **The backdrop** is one shader with parallax: the sky, stars, the moon and the aurora, a far ridge of pines, a far town of lit gables, a nearer town of tall houses, and the snowy street with lamp-light pools.
- **The houses** are Scandinavian town houses in red, ochre, cream, blue and green. They have board, plaster or stone walls, flat or gabled roofs under snow (or blue ice), icicle drips, trim, two rows of windows and a round attic window. A window glows warm when its house has its present; the others show a candle.
- **The street furniture:** brick chimneys with snow caps, market stalls with striped awnings, a Christmas tree with lights and a star, street lamps, garlands of lights with posts at each end, lanterns, and a stone church with a clock tower, its belfry bell swinging.
- **Santa** is 18x22 px with a red suit, white fur, a black belt and boots, and a brown sack. His poses are stand, blink, breathe, run (four frames), jump, fall, float, skid, squash on landing, cheer, dizzy and ring.
- Every sprite has a 1 px ink outline.
- **Text:** the HUD, tips and cards are HTML over the canvas in Trebuchet. Pops over the scene ("2/4", "HO HO HO!", "MERRY CHRISTMAS!") use the 3x5 pixel font.

## Sound
Web Audio only:
- boots crunch with every step, a skid hisses when you turn hard, landings thump harder from higher
- a soft whoosh into smoke, a springy boing on awnings (bigger for the big bounce)
- cornices rumble then whump; icicles tinkle as they shake, whistle as they fall and shatter
- a rising arpeggio as each present goes down the chimney, a fanfare for the last one, a chime for lanterns
- a fall is a falling whistle and a soft thud in the snow; the respawn is three little tine notes
- the church bell is an inharmonic struck-bell tone: twelve strikes in the finale, then a chord
- a quiet winter wind underneath; the music box plays *Up on the Housetop* (Benjamin Hanby, 1864, public domain) with 14 s rests between plays. `M` turns it off.

## Locked references
`npm run smoke` writes the key frames to `shots/`. `dev.html?at=sheet` shows a street mid-run with two presents delivered; `dev.html?at=fin` plays the last street to the bell finale.
