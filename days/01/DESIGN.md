# It's Snow Problem — Game Design

## Game at a glance

Plow a Swedish archipelago village on a winter night. Uncover paths, follow glints
and collect 24 Christmas baubles. Return all 24 to the tree in the square to
start the town's Christmas festival. There is no timer or penalty for exploring.

## Setting and characters

The island is surrounded by dark sea, not mountains or an inland stream. Falu
red houses have crisp white corner boards, frames and gable trim; ochre, blue,
sage and white houses break up the red. Warm Advent windows, boathouses,
jetties, snowy skerries and pines make the shoreline recognisable. Away from
the houses, boats make slow trips, gulls glide and dive, seals rest on floes,
buoys blink, fish ripple the surface, and a lighthouse sweeps the water.

The truck is a small, weighty snowplow with its blade always down and light
tailpipe puffs. The townspeople come out for the festival. The tall Christmas
tree is the centrepiece: it stands in an open cobbled square, with low
furniture and buildings set back so it remains visible from the driving view.

## Look and sound

- The fixed diagonal orthographic camera follows the plow without rotating,
  including on phones. Low-poly geometry, terrain patterns, sea swell and
  aurora reflections are drawn in code. There are no downloaded art assets.
- Plowing reveals cobblestones, gravel paths, jetty planks, frosted grass,
  moss and granite.
- Use painted wood, frosted glass, cream trim and drawn icons for UI. The
  opening card shows the title, goal and controls; it fades as driving starts.
  The current song title sits at top right while music is playing.
  A compact collection of 24 bauble slots stays
  visible at bottom left, above the driving stick on touch screens.
- Generate sound locally: truck, snow, quiet gulls and bauble reveal and
  delivery chimes. After the first interaction, Silent Night (soft piano),
  Jingle Bells (music box) and Deck the Halls (quiet jazz) play in a loop.

## Core rules

| Action | Keyboard | Touch |
|---|---|---|
| Accelerate / reverse | W / S or ↑ / ↓ | Push farther to drive faster; no reverse |
| Steer | A / D or ← / → | Push the stick in the screen direction you want to go |

Acceleration, steering and stopping carry momentum; deep snow slows the
plow. Release the throttle or stick to coast to a stop, or use keyboard
reverse to slow sooner. With the stick, the truck slows into sharp turns and
turns around to drive forward when you point it behind the truck.
All collidable pines, fences, lamps, benches and utility poles break on
impact. Houses and the Christmas tree stay solid, and ramps stay intact.
Plowable snow is cleared in one pass; displaced spray and decorative edges
never refill or obstruct that lane. The shoreline nudges the truck along the
edge instead of letting it enter the water.

Four ramps have visible raised decks, red-and-white paint and a lit post on
both sides. The first is near the start; the others are west, northeast and
southwest. They are taller than the original sandbox ramps without widening.
Land safely and keep driving.

## Collection and progression

The start card and browser title both say **Day 1: It's Snow Problem**.
The card's goal reads “Find all 24 Christmas baubles, then bring them to the
Christmas tree.” It fades as the truck starts moving.

All 24 baubles can be reached with the stock plow. Follow glints and plow to
uncover buried baubles, or follow a glowing arc and jump hint from the ramp
lip to the airborne bauble on each ramp. Each found bauble spins briefly
above the pickup, then arcs into its own gray slot and fills it with color.
The reveal takes about 860 ms without pausing driving. The tree remains
bare until all 24 are delivered.

After 45 seconds of play with one bauble left, a softly pulsing
bauble compass points toward it. It clears on pickup and stays out of the
way when the revealed bauble is already on screen.

When all slots are filled, a hint names the Christmas tree. On arrival,
the baubles pop out one by one, arc to their branches and land with chimes.
Only after the last bauble is hung do townspeople and lanterns come out, the
tree lights up, the music swells, and **God Jul!** appears. The
player can keep driving afterward.

## Reload

There are no saves or persistent preferences: reloading starts a new run
with untouched snow and waits for a gesture to start audio.
The game remains playable without a network.

## Decisions

- Carry the accepted sandbox into production as It's Snow Problem. No additional
  island, story campaign or new progression rules in the port.
- Confirm expected time from a new run to the festival with Joakim.
- Confirm minimum phone/laptop targets and any release date before setting
  performance and delivery budgets.
