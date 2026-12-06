# Day 6: Mergy Christmas

**Pitch.** You are Santa's workshop elf sliding festive tiles on a frosty 4x4 board: matching ornaments merge into bigger Christmas treasures, from a snowflake (2) all the way to the Christmas Star (2048). The classic one-more-try 2048 loop, where every merge pops, jingles and sparkles.

**Feeling.** Cozy and satisfying, like unwrapping presents by the fireplace on Christmas Eve. Warm candlelight, soft snow, nothing harsh.

**Payoff.** Merging two Santa Hats (1024) into the Christmas Star (2048): the star lifts off the board, flies to the tree beside it and crowns it; the tree lights up strand by strand and snow falls over the whole scene.

**Goal.** Make the Christmas Star. You can keep playing after it for a higher score.

## Controls
- Keyboard: Arrow keys or W A S D slide all tiles; R restarts; M turns sound off and on.
- Touch: swipe anywhere on the screen (direction comes from the swipe, not the board); tap the restart button; the speaker button in the top-right corner mutes (this session only, like the best score).
- Start card: full screen, title, goal and controls; "Click to start" / "Tap to start" (the tap also unlocks sound on iPhone).

## Rules
Classic 2048 on a 4x4 board. A move slides every tile as far as it goes; two equal tiles merge into the next step, each tile merges at most once per move. After every move that changes the board a new tile appears in an empty cell: a Snowflake about 90% of the time, a Candy Cane about 10%.

**A small skew toward the player** (invisible; so a decent player feels skilful, without making it a baby game): an empty cell next to a tile like the new one is picked 1.8x as often; when the new tile fills the board, 60% of the time it becomes the kind that keeps a move open, if one does; with 3 or fewer empty cells, 4s drop to 5%. Measured with `node tools/assist-sim.mjs` over 3000 bot games: a casual bot's median game 198 -> 236 moves and 512 reached 5% -> 11%; a decent bot 278 -> 302 moves, 512 19% -> 29%, 1024 0.1% -> 0.8%; neither reaches 2048 either way. `Logic.FAIR` switches it off. Game over when the board is full and no neighbours match.

## The ladder (the "characters")
| # | Value | Treasure | Tile colour | Read |
|---|---|---|---|---|
| 1 | 2 | Snowflake | pale ice | white 8-arm flake |
| 2 | 4 | Candy Cane | cream | red/white striped hook |
| 3 | 8 | Mitten | sage green | red mitten, white cuff |
| 4 | 16 | Bell | pine green | gold bell, red bow |
| 5 | 32 | Gingerbread Man | biscuit | brown man, white icing |
| 6 | 64 | Ornament | navy | red bauble, gold band |
| 7 | 128 | Stocking | plum | red stocking, green stripes |
| 8 | 256 | Present | gold | green box, red ribbon |
| 9 | 512 | Reindeer | sky blue | brown face, red nose |
| 10 | 1024 | Santa Hat | snow white | red hat, white pom-pom |
| 11 | 2048 | Christmas Star | midnight | glowing gold star |

## World
One scene: a wooden workshop wall at night lit by two candles. The board is a wooden frame with snow on top and a sprig of holly, standing on a mantel ledge. Snow drifts past all the time. No enemies: the only opponent is the board filling up.

**The tree.** A Christmas tree in a red bucket stands beside the board: on the mantel to the left in landscape, on its own shelf above the board in portrait (whichever layout gives the bigger pixel scale). It starts dressed only in snow, with dark unlit light strands and a faint star outline on top. Every new highest treasure sends a light mote from the merged tile to the tree, where miniatures of that treasure pop in: candy canes (4), mittens (8), bells (16), gingerbread men (32), baubles in five colours (64), stockings (128), presents under the tree (256), reindeer with glowing noses (512) and a Santa hat on the top (1024). A restart clears the tree.

**The payoff, in order (about 4 s; moves wait, restart still works).** The star lifts off its tile, flies on an arc to the tree with a sparkle trail and a rising shimmer, knocks the Santa hat off the top and lands with a chord, a flash and a burst. Then the four strands light from the top down, bulb by bulb, each to a rising run of bell notes, the wall glows in the tree's light, and heavy snow falls in front of the whole scene for about nine seconds (lighter snow stays). "The tree is lit. Merry Christmas!" and play continues for a higher score.

## Polish (Milestone 3)
- **String lights on the frame:** about 50 small bulbs around the wooden frame twinkle softly, flare on merges of 16 and up, and chase round the frame once the tree is lit.
- **Treasure introductions:** the first time a treasure appears (from the Mitten up) a toast shows its tile picture and name while its miniature flies to the tree.
- **Game-over card:** "The workshop is full" / "No more moves", the score (marked "best today" when it is), and the best treasure with its picture. After the star: "Merry Christmas!" / "You lit the tree."
- **Sound on phones:** starts from a released tap or a key, caught on the document and retried on every tap until it runs; plays through iPhone's Silent mode like a video (media playback route via `navigator.audioSession`, plus a looping silent clip on iOS for older versions and the claude.ai frame), the same rule as days 1 to 5.
- **Comfort:** sound pauses while the tab is hidden; with the system's reduced-motion setting there is no screen shake and only a soft flash.

## Cut list
Saves (the best score lasts only for the session, by choice), menus, settings beyond mute, gamepad, undo, leaderboards, board sizes other than 4x4, timers, power-ups, "next tile" preview, multiple scenes.

## Style
- **Code-drawn chunky pixel art.** The scene renders at a low "art" resolution and is scaled up by a whole number so every art pixel is a crisp square. Tiles are 30x30 art pixels, icons 20x20, numbers in a 3x5 pixel font.
- **Shapes:** rounded tiles with a 2 px darker bottom bevel and a 1 px highlight on top; icons are built from discs, ellipses, polygons and thick lines with a 1 px dark outline in a darker shade of the tile colour. No anti-aliasing inside sprites.
- **Light:** warm candlelight. Only light sources glow (flames, sparkles, the star, the reindeer nose, later the tree lights) via a soft bloom; everything else stays crisp.
- **Palette:** wall wood `#331a0f`-`#45241a`, frame `#6b3a22`/`#8a5030`, board field `#24344f`, slots `#1b2840`, snow `#f4f8fb`/`#cfdce8`, candle `#f3e6c8`, flame `#fff3a0`/`#ffb340`, gold `#f2c340`, Christmas red `#c8323a`, pine `#2f8a4a`; tile colours as in the ladder table.
- **Text:** HTML over the canvas in Trebuchet/Georgia, big and warm (`#fff4e0` on dark), never small grey instructions.

## Locked references
The references are code, not images: `dev.html?at=tiles` renders every tile of the ladder on the board, and `shots/desktop-tiles.png` from `npm run smoke` is the locked tile sheet. Later art is checked against it.
