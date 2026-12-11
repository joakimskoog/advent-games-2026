# Day 11: Fir-get Me Not

**Genre:** cozy arcade memory (sequence recall, Simon-like) · **Art:** low-fidelity pixel art, every pixel painted by code, warm Christmas light · **Play time:** about a minute a run · **Platforms:** desktop and phone browsers, 60 fps

## Pitch
*Fir-get Me Not*: a fir tree and a forget-me-not, for a game about not forgetting. You are a little festive helper in a snowy village, lighting the big Christmas tree in the square. The tree's six big bulbs flash a sequence; you repeat it. Each round adds exactly one light, one mistake ends the run, and every new personal best feels like a small win.

## Feeling
Cozy, playful, gently competitive. A quiet snowy evening: dark cottages with a couple of warm windows, soft snow, a moon, the clink of glass bulbs and the hush before the lights come on.

## The payoff
Repeating 12 lights lights the whole tree. The six bulbs chase around in a quick fanfare, the square dims for a breath, then *O Tannenbaum* plays on a music box. The twelve light strands flare bottom to top over the eight syllables of "O Christmas tree, O Christmas tree". The village windows light house by house on "how lovely are your branches". The star bursts alight on the next downbeat, the lamps come on, warm light floods the snow, the ornaments sparkle and the helper dances. The results card slides in beside the lit tree.

## Goal and rules
- The tree plays a sequence on its six bulbs; you repeat it in the same order. A full repeat adds one more light to the end of the same sequence.
- One wrong bulb ends the run. Your score is the longest sequence you repeated; your best is kept in this browser.
- Every round you clear lights one more strand on the tree (12 strands). Clearing round 12 is the payoff.
- The playback gets a step quicker every 4 rounds (rounds 5, 9, 13, 17 and 21), from 0.44 s a light down to 0.22 s. Each step is announced: "Faster!" over the tree, in the status line and with a whoosh, and a short extra pause before the first light.
- After the payoff you can **keep going** on the same sequence. Every round past 12 hangs a golden ball on the tree (12 balls). Round 24, the advent number, is **a perfect tree**: every ball shines, the star bursts again and a card says so. Then you can keep going for a personal best.
- Difficulty (tuned after the first play-test, where 8 was too easy): a good memory (holds 9 lights) lights the tree in about a quarter of runs, so a few tries; a great one (11) in most runs. The perfect tree is for experts.
- No timer while it is your turn. Input is locked while the tree plays ("Watch"); presses then do nothing.
- The same bulb never shows three times in a row, and there is always a visible gap between flashes.

## Controls
| | Keyboard / mouse | Touch |
|---|---|---|
| Press a bulb | `1` to `6` (numbers shown under the bulbs), or click a bulb | tap a bulb (big targets, about 110 CSS px apart on a phone) |
| Start / try again | `Enter` or `Space`, or click the big button | tap the big button |
| Keep going (after the payoff) | `Enter` | tap Keep going |
| Start over | `R` | tap Start over |

Bulbs light on press and stay lit while held. No drags, no gestures. The start card is full screen with the title, goal and controls and a big "Tap to start" / "Click to start"; that tap also unlocks sound on iPhone.

## The bulbs (the "characters")
Bulbs are numbered top to bottom, then left to right, in a 1-2-3 triangle like the tree:

| # | Place | Colour | Note |
|---|---|---|---|
| 1 | top | gold | A5 |
| 2 | middle left | red | G5 |
| 3 | middle right | green | E5 |
| 4 | bottom left | blue | D5 |
| 5 | bottom middle | silver white | C5 |
| 6 | bottom right | pink | A4 |

Higher on the tree means a higher note. The notes form a pentatonic scale, so every sequence sounds like a tune.

## World
One village square at night. A big fir in the middle on a wooden planter, snow on its branch tips, baubles, twelve dark light strands and an empty star. Twelve places for golden balls wait among the branches. Snowy cottages behind it on both sides (plaster and timber, red boards, blue stone), chimneys puffing smoke, two iron lamp posts, hills and pines under a moon, snow falling.

**The helper:** a little helper in a red coat with a white trim, a striped scarf and a green bobble hat, standing by the tree. Idles with a breath and a blink, looks up at the tree while it plays, hops with arms up when a round is cleared, holds their cheeks on a mistake, and dances at the payoff. No enemies: the only opponent is your own memory.

## Cut list
Saves (except the one best score), menus, settings, mute button, gamepad, timers, difficulty choice (the speed-ups and the perfect tree are the difficulty curve), hints or replays of the sequence, extra modes, more areas (until this one is fun), leaderboards.

## Style
- Render at a low resolution (300x180 game pixels in landscape, 144x280 in portrait, extra screen shows more sky and snow) scaled by a whole number of device pixels, never smoothed.
- Every sprite has a 1 px ink outline (`#140c24`). Big bulbs are 18x26, the tree 150x186.
- **Palette:** ink `#140c24`; snow `#eef4ff`/`#c4d2ee`/`#8ea2cc`; pine `#3c8c56`/`#2a6e46`/`#1d5236`/`#123826`; wood `#8a5531`/`#5a3420`; warm window `#ffd47a`/`#fff0b8`; Christmas red `#d83a3a`, gold `#ffcc4d`. Bulbs: gold `#ffc83a`, red `#ff4a48`, green `#3ee06a`, blue `#3f8cff`, silver `#e8f4ff`, pink `#ff5ad2`.
- **Light:** the scene shader lights the snow with pools from each lit bulb (flattened for perspective), the tree, the star, lamps and windows. Sprites are dimmed by a cool night ambient and warmed in the payoff; light sources (bulbs, windows, star, lamps, sparkles) are self-lit and glow with banded additive halos.
- **Text:** HTML over the canvas in Trebuchet, big and warm (`#fff2d6` on deep navy panels, gold numbers). Pops over the scene use a 3x5 pixel font.

## Payoff shot (planned from day one)
Camera fixed. Round 12 cleared: the bulbs chase 1 to 6 twice with a rising run (0.9 s), the square dims (0.4 s). *O Tannenbaum* (traditional, public domain) in 3/4 at 112 bpm. The 12 strands flare over the 8 syllables of "O Christ-mas tree, O Christ-mas tree". The houses' windows light outward from the tree on "how love-ly are your branch-es". The star ignites with a white flash on the next downbeat; lamps on, warm ambient, snow thickens and glows, the helper dances on the beat. Second time through with bass, chords and sleigh bells. Results card at about 9 s.

## Locked references
References are code, not images: `npm run smoke` writes the key frames to `shots/` (start card, watch, your turn, a mistake, results at 1280x720, 390x844 and 844x390, the payoff at 1280x720 and 390x844, a golden ball, the perfect tree and its card at both phone sizes), and `dev.html?at=sheet` shows the whole scene lit with every bulb on and every golden ball hung (the locked art reference). Later art is checked against them.
