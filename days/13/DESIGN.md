# Day 13: Highway to Elf

**Genre:** arcade driving / Christmas delivery · **Art:** code-drawn low-poly PS1-style 3D, third-person chase camera · **Play time:** 2 to 5 minutes · **Platforms:** desktop and phone browsers, 60 fps

## Pitch
You drive a little red Christmas delivery van through a compact, snow-covered village, pulling up at homes to collect children's wish lists and racing them up the mountain to Santa's workshop. The fun is the driving: weighty acceleration, drifts you can steer, ramps and humps on every leg that give you a hop of air, a Christmas-punk soundtrack, each pickup feeding straight into the next dash.

## Feeling
Playful, brisk and festive: a crisp winter-night joyride, warm glowing windows against blue snow, bells and cheerful urgency. Cozy at the edges, lively behind the wheel.

## The payoff
With all eight lists in the roof rack, the last drive climbs the switchbacks to Santa's workshop. Slide to a stop in the ring and press Deliver: the bundle arcs off the roof into Santa's arms, he lifts it high, the workshop windows blaze warm one after another, the giant tree lights up from the bottom to the star, the aurora wakes and the sleigh bells ring into Jingle Bells while the camera cranes up over the whole lit village below. Then the end card: your time and stars, *Drive again* or *Keep driving*.

## Goal
Collect the eight wish lists in order (four houses in the village, then four cabins on the climb: Ida, Felix, Saga and Hugo) (the next house has a light beacon and a ring on the road; the HUD arrow points to it), then deliver them to Santa. A clock runs; stars at the end reward a clean run: three under 2:45, two under 3:50 (a tidy bot does about 1:57; a careful one about 2:18). No fail state, no penalty.

## Controls
- **Keyboard:** W / Up accelerate · S / Down brake, then reverse · A D / Left Right steer · Space: hold and steer to drift (steer into the turn to tighten, away to widen) · E collect / deliver when slow in the ring · R reset onto the nearest road.
- **Touch:** big Left and Right steering buttons bottom-left; big Gas and a separate Brake bottom-right with Drift beside them; a Collect / Deliver button pops up in the middle when you are in a ring; a small reset button top-right. Screen-relative steering, so it never depends on which way the van faces. A quick tap on the start card starts sound on iPhone.

## Drift and air
- **Drift:** hold the button and steer, and the van eases into a grip-assisted slide over about a fifth of a second: the tyres still hold, just less, and the nose hangs 13–30° into the corner, throwing warm sparks off the outside wheel. Steer into the turn to tighten it (about 85°/s at 60 km/h, against about 63°/s for plain steering) or away to widen it (about 30°/s); the speed the slide loses sideways is handed back forward, so a drift keeps its pace. Let go and grip comes back over 0.4 s and the van straightens itself. Braking or a crash ends it. No hop, no snap, no boost: the reward is carrying your speed through the corner.
- **Air:** the ramps give a hop, not a flight: about 0.65 s and a 1.2 m peak at 65 km/h, under 2 m and 0.9 s flat out. Gravity pulls a little harder in the air (1.3x) so jumps are snappy, and every ramp lands on a long eased slope.

## Sound
- **Music:** Christmas punk, in the spirit of a loud arcade driving game: fast (176 bpm) original arrangements of two public-domain carols, *Jingle Bells* (verse and chorus) and *Deck the Halls*. Verses on a rock beat with palm-muted guitar, choruses on the skate beat with open power chords; a lead line with a glockenspiel an octave up, sleigh bells, and a two-bar riff with a fill and a gang "Hey!" between songs. The second pass goes up a tone. The payoff drops straight into the chorus.
- **Stabs:** a power-chord "ta-daa" with a crash on every pickup, and a big ringing chord when you deliver.

## World
One compact valley, every road connected: the **main loop** round the village; **High Street** and **Mill Lane** crossing at the **roundabout** (a decorated tree on a snowy island); the **frozen pond** you can cut across (ice: long slides); the **East Hill loop** with a table jump and whoops; planked **ramps** with glowing candy-cane posts on Mill Lane, the south loop, the mountain road and one last launch into Santa's yard; rolling whoops on the west loop; the narrow **forest trail** with a gully jump, a shortcut up to the mountain; and the **mountain road**: about 1 km climbing 56 m to the workshop plateau, through four hairpins with S-bends between them and a chicane in the middle, two ramps, a pair of humps, and a last ramp that launches you into Santa's yard. The workshop is visible from the start, high to the north.

## Characters
- **The van:** chunky red van, cream roof, roof rack that fills with ribboned letter bundles, headlights that light the snow, jingle bells on the mirror.
- **Children:** small figures at each pickup house who step out and wave when you collect.
- **Santa:** waits at the workshop door; receives the bundle with both arms.
- No enemies. Hazards are houses, ice and your own speed. Snowmen burst when hit; trees and lamp posts snap and go over when you hit them faster than about 14 km/h. A tree costs you 20–30% of your speed (more for a big one), a lamp 10%; a lamp shatters in sparks and goes dark. A slow bump still stops you. Everything stands back up on a new game.

## Cut
Saves, menus, settings, gamepad, traffic, damage, fuel, upgrades, multiple levels, a minimap.

## Style
- **Palette:** night blue snow (#a9b8dd lit, #3a4a78 shadow), sky #0b1230 to #24356b at the horizon, warm window amber #ffc26a, lamp sodium #ffb45a, van red #c8262b with cream #f2e6c8, pine green #1f4a3a, wood reds/ochres/blues for houses, tree lights in red, gold, green and blue.
- **Shapes:** chunky boxes, 6-sided cones and cylinders, no curves finer than a hexagon; every snowy surface gets a thick white cap; windows are flat emissive panes with dark muntins.
- **Texture:** 32 px a metre, nearest filtering, value-noise snow, wood planks, shingles, bark; dithered to 15-bit colour; vertex wobble from snapping to a ~270 px grid; fog fades to night blue.
- **Light:** blue moon + ambient, warm point lights at lamps and porches, the van's headlight cone; glows are additive billboards.
- **Locked reference:** the code-drawn reference sheet (`dev.html?at=sheet`): the van, a house, the workshop, the tree, Santa and a child, side by side under the game's own lighting. No painted or generated art anywhere.
