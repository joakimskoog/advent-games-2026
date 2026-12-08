# Day 8: Ho Ho Hold the Line

**Genre:** 2D lane strategy / real-time base defence, side view. **Art:** low-fidelity pixel art, every pixel painted by code.

**Pitch:** You are Santa's commander, and when the fight turns, you call in Santa himself. Send elves, snowmen and reindeer down one snowy lane to knock down Jack Frost's ice workshop before his frost army freezes yours. A quick 2–3 minute battle where *when* you send a unit matters more than upgrades.

**Feeling:** playful, hectic and cozy: a snowball fight that escalates into a miniature Christmas war.

**Payoff:** the Frost Workshop cracks, shakes and collapses in a fountain of presents, string lights and fireworks while your little army jumps and cheers under the Northern Lights.

## Goal and rules

- Destroy the Frost Workshop (right) before Jack Frost destroys Santa's Workshop (left).
- Units march on their own and fight whatever is in front of them. You only choose **what** and **when**.
- **Candy canes** pay for units and cannons. A slow trickle (3/s) plus a bounty for every frost unit your army defeats.
- Each unit type has a short deploy cooldown and a cost. Max 16 of your units on the field.
- Rock–paper–scissors, shown on the start card and as **SUPER!** pops: **Elves chop Snowmen · Snowmen pelt Reindeer · Reindeer trample Elves** (×2 damage).
- **Reindeer charge:** the first hit after a run does ×2.5 damage and knocks the target back.
- **Call Santa** (the special power): a meter that starts half full and fills from the damage and defeats your army deals. When it is full, one press brings Santa's sleigh over the lane. Santa jumps out and lands just in front of the nearest frost troop or ahead of your front unit (never more than about halfway up the lane, so he can't be dropped on Jack's door), stomping and knocking back everything around him with a **HO HO HO!** He is big and tough (300 hp), swings a sack that hits every frost troop in reach, and hits workshops as hard as anyone. After 20 s his sleigh takes him home, unless Jack's troops wear him out first. Only one Santa at a time, the meter doesn't fill while he's out, his own kills pay no candy, and each call makes the next one slower to charge.
- **Workshop cannons** (Age of War style): each workshop starts with one cannon and can mount two more (70 then 110 candy). Every cannon fires on its own at enemies near the door. Santa's sit on the eave, a wall shelf and the roof; Jack's on his tower, wall and gable. Jack builds his at about 1 and 2 minutes, or sooner when his workshop gets hurt.
- **Jack Frost plays like a second player**, not in scripted waves. He has the same troops, prices, cooldowns and unit cap as you, the same 3 candy a second, and a bit over half your candy for each troop he beats. He looks at the lane about once a second (a player's reaction time, not a machine's) and:
  - **Builds** a cannon at about 1 and 2 minutes (the second one sooner once his workshop is hurt). Once he's halfway to one, he holds his candy back for it unless your troops are close to his door.
  - **Defends** as soon as your troops cross the middle of the lane and his army out there can't hold them. He drops any planned push and sends the troop that beats what's coming hardest the moment he can pay for it, or the counter to the next threat while that one is cooling down. At his door he sends whatever is ready. He misreads your army about a third of the time. Troops he sends to defend are worth half the usual candy, so pinning your army at his door and feeding it doesn't pay.
  - **Attacks** when he is holding the lane and has saved enough: a push of troops that walks out as the cooldowns allow, bigger as the battle goes on, leaning on the counter to what you have been sending. When a push leans on one type, the banner names it and what beats it ("Jack Frost attacks: Frost Elk! Send Snowmen").
- **Patience:** his troops get a little tougher every minute. After 3 minutes he loses his patience: they toughen faster and his income grows, so a stalemate ends.
- It's a chill game: a careful player wins most battles. Mashing every button loses most of the time, and no mashing, spamming or rushing wins in the first minute.

## Controls

| | Keyboard / mouse | Touch |
|---|---|---|
| Elf / Snowman / Reindeer | `1` / `2` / `3`, or click the buttons | big buttons along the bottom |
| Cannon | `4`, or click the Cannon button | Cannon button by the candy counter |
| Call Santa | `Space` when the meter is full | the Santa button lights up red and gold when he is ready |
| Look around | arrow keys or `A`/`D`, drag the field, scroll the wheel, or click the minimap. The camera only moves when you move it. | drag or flick the field, tap the minimap |

## World, characters, enemies

- **The lane:** one snowy field between two workshops under a starry sky with a faint aurora; mountains and pine forest in parallax, lamp posts along the lane.
- **Santa's Workshop (left):** red barn-style workshop, heavy snow roof, chimney smoke, warm windows, wreath, string lights, gold star.
- **Frost Workshop (right):** ice-block fortress with two spires, icicles, purple-glowing windows and a snowflake crest.
- **Your army (warm reds, greens, gold):** Elf (candy-cane sword, cheap melee), Snowman (top hat, red scarf, lobs snowballs), Reindeer (red nose, bell harness, fast charge).
- **Frost army (icy cyan, navy, purple):** Frost Imp (icicle dagger), Ice Snowman (icicle crown, throws ice shards), Frost Elk (crystal antlers). Same roles as yours so every matchup reads instantly.

## Cut list

Unit upgrades, ages/eras, unit levels, multiple lanes, saves, menus, settings, gamepad, difficulty select, multiple levels (until the battle is fun).

## Style

- Render at a low virtual resolution (about 180 px tall in landscape, 234 px wide in portrait) and scale up by a whole number of device pixels. No smoothing anywhere.
- Every sprite gets a 1 px dark outline (`#1a1030`) so units read against snow and sky.
- **Warm team:** red `#d8323c`/`#8e1c2b`, green `#2e9e4f`/`#1b6236`, gold `#ffcc4d`, skin `#ffcfa3`, wood `#8a5531`.
- **Frost team:** ice `#bdf0ff`/`#79c8f0`/`#3f7fd0`, navy `#273a7a`, purple `#7a3cc8`/`#b07cff`, glow cyan `#7ff6ff`.
- **World:** snow `#f4f8ff`/`#c6d4f0`/`#8fa3d6`, night sky `#0b1030` to `#2a2f6b`. Light comes from additive banded glows (windows, lamps, bulbs, fireworks).
- Shapes are chunky and round; characters about 18–22 px tall; walk cycles 4 frames, attacks 3 frames, plus code-driven bob, squash and hit flash.

## Payoff shot

Camera slides to the Frost Workshop. Slow motion beat, white flash, the frost army shatters, the fortress shakes, cracks and drops in chunks while presents fountain out and bounce in the snow; fireworks burst over the ruins as the aurora fills the sky; your elves, snowmen and reindeer hop and cheer. The results card fades in over the celebration.
