# Day 9: Deck the Hills

**Genre:** arcade snowboarding, downhill trick scoring · **Art:** code-drawn low-poly 3D · **Play time:** 2 to 3 minutes a run · **Platforms:** desktop and phone browsers, 60 fps

## Pitch
You play Santa on a snowboard, taking the shortcut down one open mountain run: carving, hitting kickers and chaining spins and flips before sticking the landing. The fun comes from responsive carving, readable airtime and the risk/reward of committing to one more rotation.

## Feeling
Playful, breezy and satisfying: a bright pocket-sized snow day with a little arcade swagger. Blue sky, sparkling snow, a little Santa in his red suit, a sunny tune with sleigh bells.

## The payoff
The Big One, the last kicker of the run, right above the lodge and the crowd. A drum roll builds on the approach and rolls on through the air while time slows and you spin over the crowd in golden-hour light. Land a clean multi-rotation trick and the score bursts: the combo counts up into the total, confetti cannons fire from the finish arch, fireworks pop over the lodge, the Christmas tree's lights twinkle and the crowd goes wild. Then the results card.

## Goal
Get down the mountain with the best score you can. Points come from tricks; a combo keeps growing while you keep landing clean, and you only keep it once you ride a clean landing out. Save your biggest trick for the Big One at the bottom.

## Controls
| | Keyboard | Touch |
|---|---|---|
| Carve | `A`/`D` or `←`/`→` | hold the left or right half of the screen |
| Pop / charge | `Space` (tap to hop, hold to charge, let go to pop; on a kicker the pop fires at the lip) | the big **JUMP** button, bottom right |
| Spin | steer left or right in the air | hold left or right in the air |
| Flip | hold `W`/`↑` (backflip) or `S`/`↓` (frontflip) in the air | swipe up (backflip) or down (frontflip) in the air and hold |
| Land straight | let go: the rider finishes the half-turn (spin) or the whole turn (flip) and lines up | lift your finger |
| Restart | `R` | Ride again on the results card |

Input is smoothed into a carve value, with a small dead zone in the middle of the screen. Nothing needs two fingers at once (both work; a spin and a flip together take two on a phone). A finger that swipes into a flip stops steering until it lifts or the rider lands, and if it touched down in that air only moments before, the bit of spin it started before the swipe was recognised settles back, so a flip never adds a spin by accident. The start card is full screen with the title, goal and controls and a big "Tap to start" / "Press Space to start"; the start tap also unlocks sound on iPhone.

## Rules
- **Carving** turns the board; the edge redirects your speed instead of braking it. Harder carves spray snow and bleed a little speed. Gravity on the slope is your engine; air drag holds you near 60 to 70 km/h on the open slope (faster coming off the Big One's landing).
- **Air:** the board leaves the snow on its own where the slope falls away (kickers, roller crests). Pop adds height: a tap hops, a held charge pops higher. Charge on a kicker's ramp and the pop fires at the lip; a pop timed at the lip is a **Perfect Pop**.
- **Spins:** steer in the air to spin at a steady rate; let go and the rider finishes the half-turn and stops lined up. Counted in 180s: 180, 360, 540, 720 and up, named frontside/backside, and "switch" when you take off riding backwards.
- **Flips:** hold up or down in the air to flip about the axis across your travel: up is a backflip (nose up), down a frontflip. Let go and the rider finishes the turn (or rocks back upright if it has barely begun). A flip lands only on a whole turn, so a flip is a bigger commitment than a spin: Backflip 700, Double 1800, Triple 3400, Quad 5400. Spin and flip in the same air ("Frontside 360 Backflip") and the trick pays ×1.3 on top.
- **Landing:** judged by the board against your direction of travel (either end forward) and by how far a flip is from upright, whichever is worse. Within 18° is **Clean** (within 7° **Stomped**, with a small speed boost off a kicker); within 48° is **Sketchy** (speed loss, the combo ends with half its points); beyond that you **bail**: you tumble, lose the combo pot, get up and carry on. Trees and rocks are bails too.
- **Combo:** every trick (a spin of 180 or more, a flip, or big air) adds its points to the pot. A trick off a kicker also adds +1 to the multiplier (up to ×10) and restarts the chain timer (4 s): hit the next kicker before it runs out and the combo grows, otherwise it banks: pot × multiplier goes into your score. The timer pauses only in a kicker's flight.
- **Flat-ground tricks** (ollie spins and flips between kickers) pay 40% into the pot and start a combo when none is running, but don't keep one alive: only the next kicker does. So the kickers are where the score is, and ollie spins are a small bonus, not a way round them (the balance tests check exactly that).
- **The Big One** doubles the trick you land on it. Its combo banks the moment you land clean.
- **Results:** score, rank, best trick, biggest air, best combo, clean landings, bails, time. "Ride again".

## The run (one area)
Start gate → **Warm-Up Ridge** (short and wide: a small kicker to learn on, a left/right pair to choose from, then one a bit bigger, about 200 m) → **Kicker Garden** (lines of kickers close enough to chain) → **Pine Glade** (narrower, trees and rocks in the run, a line of four kickers about 95 m apart through clearings, alternating sides, with a lane clear of trees from each landing to the next ramp) → **The Chute** (steep, banked walls, two step-down kickers, speed builds) → **Lodge Run** (flags, crowd, the Big One, finish arch, the lodge and its Christmas tree). About 1.7 km from the gate (the snow above it is scenery). The sun sinks as you go down: bright midday at the top, golden hour at the lodge.

## Characters
- **Santa, the rider:** red suit with white fur trim, a round tummy with a black belt and gold buckle, a white beard and moustache, a rosy nose, goggles, white gloves, black boots, and a red Santa hat flopping back to a white pom-pom, on a green board with gold stripes. Chunky toy proportions (big head, short legs) so the poses read small. Animation is procedural poses, not walk cycles: crouch, edge lean, counter-twist, arms out to spin, tuck in the air (a tight tuck in a flip), landing squash, sketchy arm-wheel and a tumble.
- **The crowd:** Santa's elves by the finish, in coloured coats and tall pointy hats (green, or red on the green-coated ones) with pointy ears, who wave, jump and cheer.
- **No enemies.** The mountain is the opponent: trees, rocks and your own greed.

## Cut list
Saves, menus, settings, gamepad, more runs or areas (until this one is fun), grabs, rails and boxes, collectibles, timers and racing opponents, character choice, upgrades, leaderboards, a mute button, a separate tutorial (call-outs teach on the first kicker and first landing).

## Style
- **Code-drawn low-poly 3D.** Every shape is a box, tapered box, cylinder or cone, low-poly sphere or prism, flat shaded. The rider, board and spectators carry a thin inverted-hull ink outline so the tiny rider reads against white snow; the world has none.
- **Light:** a warm sun with real shadows (blue-tinted, the colour of snow shade), a sky-blue ambient from above and a bright bounce from the snow, haze toward the horizon. The sun sinks along the run: elevation about 50° at the summit to about 12° at the lodge, shifting from white-gold to orange.
- **Palette:** sky `#3d8ee8` to horizon `#cfe8ff` (golden hour `#ffb27a` / `#ffd9a8`); snow `#f6f9ff`, snow shade `#9bb6e6`; pine `#2c7a5a` / `#1d5842`; rock `#6b7894`; Santa's suit `#e0262f` / `#a8141f`, fur and beard white `#ffffff`, belt ink with a gold `#ffd23d` buckle, nose `#ff8a80`, boots `#1f1b2a`, goggles `#202a44` with lens `#5ee0ff`, board `#1fa35a` with `#ffd23d` stripes; kicker posts red `#e5283c` and white, lip line `#2f7cf0`; marker poles `#ff8a1f`; lodge wood `#9a5a32`, warm windows `#ffcf6a`; ink `#1a1430`.
- **Shapes:** chunky and slightly cartoon: pines are three stacked snowy cones, rocks are lumpy low-poly spheres with snow caps, the lodge is a big-roofed A-frame. Distant peaks are big faceted cones with snow caps.
- **Text:** HTML over the canvas in Trebuchet, big and bold: trick names centre-high in white with a dark shadow, points in gold `#ffd23d`, landing grades coloured (Stomped gold, Clean mint `#7dffb0`, Sketchy orange `#ffae4a`, Bail red `#ff5a6a`).

## Payoff shot (planned from day one)
Camera: on take-off from the Big One it swings from behind to a low three-quarter side view, so the rider spins against the golden-hour sky with the crowd and lodge below; time runs at about half speed in the air. On a clean landing: freeze-frame beat (0.15 s), white flash, the trick name and "×2 BIG ONE", the combo counter rolling into the score, confetti from both arch posts, fireworks over the lodge, the crowd jumping. The camera settles behind the rider as they slide through the finish arch and stop by the tree.

## Locked references
References are code, not images (no image or video model output anywhere). `npm run smoke` writes the locked key frames to `shots/`: the start card and riding at 1280x720, 390x844 and 844x390; an air in the Pine Glade, the Big One in slow motion, the payoff burst and the results card at 1280x720; the air, payoff and results in 390x844 portrait. `npm run cover` renders the calendar door picture (`cover.webp`), and `npm run trailer` records the trailer (three shots of real riding and the title, never the payoff). Later art is checked against them.
