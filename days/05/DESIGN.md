# Day 5: Yule Shall Not Pass

**Genre:** tower defense · **Art:** code-drawn 1930s rubber-hose cartoon · **Play time:** 8 to 12 minutes · **Platforms:** desktop and phone browsers, 60 fps

## Pitch
You are the toy workshop's night watch on Christmas Eve. Place wind-up toy towers along the snowy road and stop a swinging parade of coal imps and grumpy snowmen from stealing the presents under the town tree before midnight. Every tower and enemy is a cheeky cartoon character that reacts, squashes and bounces, so each hit feels like a gag in an old cartoon short.

## Feeling
A jaunty, slightly chaotic 1930s Christmas cartoon short: big-band swing, scratchy film, everything bobbing to the music, mischievous but warm.

## The payoff
The clock tower strikes midnight. The last enemy pops in a burst of stars, the band swells, the town tree lights up from bottom to top, Santa's sleigh swoops across the moon in silhouette, and an iris-out closes on a "The End" title card.

**The payoff shot** (`tech/reference/concepts/payoff-shot.jpg`): the camera leaves the board and frames the tree from the square, the sky filling the top half; the moon upper right with the sleigh crossing it; the iris closes on the tree's star. On portrait phones the moon is already above the board, so the shot only has to tilt up.

## The night (numbers)
25 s to build, then ten waves. A wave comes by itself 20 s after the last enemy of the one before has set off; Next wave sends it as soon as the current wave has set off, for 1.2 canes a second saved. 220 canes to start; enemy health grows 60% a wave (not the boss). The clock shows 11:00 pm plus six minutes a wave and holds at 11:59 in wave 10 until the road is clear. About 8 to 9 minutes without calling waves early.

## The ending as built
The last pop bursts into stars; the band stops; the clock strikes twelve, one strike every half second, the camera leaning toward the tree while it lights from the bottom up a twelfth at a time. On the twelfth the star flares (a white flash) and we cut to the tree in the square under the night sky; the band plays the last "fa la la" in full with a cymbal swell into a held chord. The shot pulls back from the star to the whole sky; Santa's sleigh and three reindeer cross the moon in silhouette with a sparkle trail; the iris closes on the tree and "The End" comes up; then a small card: "Merry Christmas! You saved 7 of 8 presents" with the eight boxes and Play again (beside the iris on landscape screens, under it on portrait). A tap, click or key skips straight to the card.

## Goal
Keep the presents under the tree until midnight. Ten waves on a clock that ticks from 11 pm to midnight. Imps that reach the tree grab a present and run back; catch them on the way out and the present drops and goes back. You lose presents, not lives; the night ends at midnight whatever happens, and the ending says how many presents you saved. 

## Controls
- **Mouse:** click a pad to open the build ring, click a tower to build it; click a built tower to upgrade or sell. **1 to 4** pick a tower on the selected pad, **Space** calls the next wave early, **Esc** closes the ring. Key numbers show on the ring on desktop.
- **Touch:** tap a pad to open the big ring, tap a tower to build; tap a built tower to upgrade or sell; a big **Next wave** button in the bottom-right corner. No drag, no pinch.
- **Phones:** portrait and landscape both work. The map is transposed on portrait screens (the road comes in from the right instead of from below) so it fills the screen; every character stays upright.
- **Sound on phones** starts from the start tap (the same rules as days 1 to 4).

## Cut
No saves, menus, settings or gamepad. No hero unit, no spells, no tower targeting modes, one upgrade per tower, one map, one currency, no lives. No text in the world (signs are pictures).

## World
Toy town on Christmas Eve: a snowy road winds in from the hills, through houses and pines and lamp posts, in two switchbacks, to the town square where the big tree stands with the presents under it and the clock tower beside it. Night sky with a big moon over the far rooftops. Eight build pads: round wooden toy-drum tops with a gold rim.

## Towers (wind-up toys; each has a turning key or crank)
- **Nutcracker Cannon** (70, upgrade 90): a nutcracker soldier who snaps his jaw and fires a walnut; single target, big hits, saved for the toughest enemy in range (thieves first). Upgrade: gold epaulettes, a white plume, harder and faster.
- **Snowball Gramophone** (60, upgrade 80): a gramophone with a face on its horn, spitting snowballs fast while its record spins. Upgrade: a second, smaller horn; the two take turns.
- **Peppermint Mortar** (90, upgrade 110): a peppermint candy with a face, holding a mortar tube that lobs a peppermint; splash. Upgrade: a gold tube, a gold rim, a bigger splash.
- **Jingle Bell Tower** (80, upgrade 90): a little belfry with a bell that has a face; rings on the beat, slowing everything nearby and chipping it. Support, never a killer. Upgrade: two small bells join, holly on the roof.

## Enemies
Every enemy that reaches the tree grabs a present, jumps round and runs back down the road holding it overhead; towers aim at thieves first. Pop a thief and the present flies home; let it off the road and the present is gone.
- **Coal imps** (fast, 4 canes): lumps of coal on noodle legs with little horns, a wide grin, white gloves and red shoes.
- **Snowman brutes** (tough, slow, 15 canes): a three-ball snowman with stick arms and a top hat; when popped he splits into three snowballs that roll on, faster (1 cane each). From wave 3.
- **Gift-bag goblins** (7 canes): small green goblins with a sack; they grab two presents and sprint home 1.55x faster. From wave 4.
- **Boss: the Krampus parade float** in wave 10: a giant grinning coal head with horns on a wheeled float with bunting; slow, 2,400 health, coughs out a coal imp every 6.5 s, grabs three presents. Its own health bar; the band goes minor and the muted trumpet takes the lead while it rolls. 150 canes.

## Style
- **Ink:** `#1c130d`, about 2.2 units thick at map scale, outlines boil 12 times a second (weight only). Every shape has an ink outline except glows, shadows, smoke and snow.
- **Paper and snow:** paper `#efe0bf`, snow `#f4ead3`, snow shade `#dccaa6`, packed road `#bfa27c` with edge `#9a7c58`.
- **Night:** sky `#2a1f27` to `#5a4446`, moon `#f6e8c2`, far hills `#3b2d2f`.
- **Accents:** holiday red `#c43a2c`, green `#2f7448`, gold `#e2a82f` (light `#f6d27a`), cream `#fbf2de`, brass `#d9a13a`, coal `#2a2321`.
- **Shapes:** round and bouncy; no straight-edged characters except the nutcracker's hat and the bell tower's posts. Eyes are white ovals with black pill pupils and a pie cut, top right. Limbs are noodles (cubic curves, round ends, no joints). Gloves are white with one ink line. Shoes are big ovals with a highlight.
- **Motion:** everything bounces on the beat (150 bpm): characters hop and land on the beat with a squash; houses, trees, the tree and the clock squash a little. Towers stretch, then squash when they fire. Hit = flash white, flinch, hop. Pop = inflate for 0.2 s, then stars, puffs and an ink splat.
- **Film:** sepia grade at about one third (the accents stay), grain every frame, 24 fps flicker and weave, scratches on some frames, dust, a heavy oval vignette, the iris for the ending.
- **Text:** the UI is 1930s title-card style: cream panels with thick ink borders and hard ink shadows, a heavy serif for numbers and titles. Never smaller than 13 px; tips and toasts 15 px and up on phones.

### Locked references
Drawn by the game's own renderer (no image-model output), in `tech/reference/concepts/`. Later references and every critic review start from these.
- `cast.jpg`: the four towers, base and upgraded; the coal imp walking, hit, slowed and popping; the snowman brute, the gift-bag goblin and the Krampus float as they will look.
- `map-landscape.jpg`, `map-portrait.jpg`: the one map on a laptop and on a phone held upright.
- `payoff-shot.jpg`: the lit tree, the sleigh across the moon, the iris closing on "The End".

## Music
"Deck the Halls" (traditional, public domain) as a swing tune at 150 bpm in F: walking bass, ride and brushes, piano comping on the Charleston rhythm, the lead switching between clarinet and muted trumpet each chorus. Through an old-record filter with crackle. Effects are tuned to the band's current chord; the bell rings in key, on the beat.
