# Day 10: Jingle Match

**Genre:** cozy Christmas memory matching (Concentration) · **Art:** low-fidelity pixel art, every pixel painted by code · **Play time:** about a minute a round · **Platforms:** desktop and phone browsers, 60 fps

## Pitch
You are a little holiday helper flipping festive cards to find matching pairs before the board is cleared. Quick rounds, satisfying flips and cheerful reactions make a tiny, replayable Christmas toy.

## Feeling
Warm, cozy and quietly magical, like decorating a tree beside a glowing fireplace. A living room at night: firelight on striped wallpaper, snow drifting past the window, a bare tree waiting in the corner.

## The payoff
Finding the final pair makes the whole Christmas tree sparkle. The last ornaments fly to the tree, the room dims for a breath, then Jingle Bells starts and the light strands switch on one by one on the beat, a spiral of sparkles climbs the tree and the star bursts alight on "jingle all the *way*". The room glows warm, snow thickens past the window and the elf dances. The results card slides in over the board while the song plays out, leaving the lit tree in view.

## Goal
Find all 8 pairs. There is no clock and no way to lose; fewer moves earn more stars (3 stars at 16 moves or fewer, 2 at 24 or fewer).

## Rules
- 16 cards face down in a 4x4 grid: two each of 8 Christmas icons. A fresh shuffle every round.
- Flip one card, then a second. A pair stays face up (rimmed in gold); a miss shows both for about 0.9 s and turns them back. A third tap during that beat turns the miss back at once and flips the new card.
- One move = two cards turned. Matched cards and the open card can't be flipped again.
- **Every pair found** sends its two ornaments flying to the tree (presents land under it, the stars become the topper) and plays the next phrase of the Jingle Bells chorus, so the song builds as the tree fills; the 8th phrase resolves home.
- Pairs in a row show "2 IN A ROW!" and up.

## Controls
| | Keyboard / mouse | Touch |
|---|---|---|
| Choose a card | arrow keys or `W` `A` `S` `D` (a gold frame shows the choice), or point with the mouse | |
| Flip | `Enter` or `Space`, or click | tap a card |
| Reshuffle | `R`, or the restart button | tap the restart button |
| Start / play again | `Enter`, `Space` or click | tap the big button |

Cards react on pointer-down (no click delay on phones). No drags or swipes anywhere. The start card is full screen with the title, goal and controls and a big "Tap to start" / "Click to start"; that tap also unlocks sound on iPhone.

## The cards (the "characters")
| Icon | Panel | Read |
|---|---|---|
| Bell | forest green | gold bell, red bow |
| Star | midnight navy | yellow five-point star |
| Mitten | sky blue | red mitten, white cuff |
| Candy cane | teal | red and white striped hook |
| Bauble | pink | blue ball, gold cap and band |
| Present | coral | green box, gold ribbon and bow |
| Gingerbread | lavender | brown man, white icing |
| Stocking | butter yellow | red stocking, white cuff, green toe |

Card back: Christmas red with a diamond lattice, a cream border and a gold snowflake.

## World
One room, one board. A living room at night: striped wallpaper over a wood wainscot, plank floor, a brick fireplace with a crackling fire on the left, a frosted window with a night sky, a moon and falling snow, and a bare Christmas tree in front of it with dark light strands and an empty star mount. The board is a wooden tray of green felt on the right (landscape) or below the room (portrait).

**The helper:** a little elf in a green tunic, red scarf, striped stockings and a pointy hat with a jingle bell, standing by the tree. Idles with a breath and a blink; hops with arms up on a pair (higher on a streak); scratches his chin under a little "?" on a miss; dances at the payoff. No enemies: the only opponent is your own memory.

## Cut list
Saves, menus, settings, mute button, gamepad, timers, difficulty or board-size choice, more rooms (until this one is fun), hints or peeks, power-ups, leaderboards.

## Style
- Render at a low resolution (the scene is 300x180 game pixels in landscape, 144x316 in portrait) scaled by a whole number of device pixels, never smoothed. Whichever layout gives bigger pixels wins.
- Cards are 28x36 game pixels with a 1 px ink outline (`#1a1030`), icons about 18x18. Every sprite has the ink outline so it reads on felt and wallpaper.
- **Palette:** ink `#1a1030`; card cream `#fff4dc`/`#e8d2a8`; Christmas red `#d8323c`/`#8e1c2b`; gold `#ffcc4d`/`#c78a1e`; pine `#2f7a4a`/`#1f5a3a`/`#143a2a`; felt `#1e5a44`; wood `#8a5531`/`#5a3420`; wallpaper `#45201f`/`#4f2522`; panels green `#3a9a5a`, navy `#2a3368`, sky `#79b4ee`, teal `#4fbfb0`, pink `#f39ab8`, coral `#e8644e`, lavender `#a58be0`, butter `#ffd86a`.
- **Light:** the room shader lights the walls and floor with a flickering fire falloff and (once lit) the tree's warm glow; sprites stay crisp. Only light sources glow, as banded additive sprites: fire, bulbs, star, sparkles.
- **Text:** HTML over the canvas in Trebuchet, big and warm (`#fff4dc` on deep plum panels, gold numbers). Pops over the board use a 3x5 pixel font at 2x.

## Payoff shot (planned from day one)
Camera fixed (the whole room is always in view). Final pair: its ornaments fly to the tree (0.8 s), the cards ripple, the room dims (0.5 s). Jingle Bells at 172 bpm: strands 1 to 4 switch on, bulb by bulb, on the beats of "Jin-gle bells, jin-gle bells"; sparkles spiral up the tree through "jin-gle all the"; the star ignites with a white flash on "way"; the room warms, the tree glows, snow thickens past the window, the elf dances. Results card at about 7 s over the board; the song plays out to "one horse open sleigh".

## Locked references
References are code, not images: `npm run smoke` writes the locked key frames to `shots/` (the start card, play and results at 1280x720, 390x844 and 844x390, a miss at 1280x720, the payoff at 1280x720 and 390x844), and `dev.html?at=sheet` lays every card face and the fully decorated, lit tree out at once. Later art is checked against them.
