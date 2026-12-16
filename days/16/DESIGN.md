# Day 16: Tap Dancer

**Genre:** cozy three-button rhythm game · **Art:** low-fidelity pixel art, every pixel painted by code, North Pole night · **Play time:** about a minute and a half a song · **Platforms:** desktop and phone browsers, 60 fps

## Pitch
*Tap Dancer*: Dancer is one of Santa's reindeer, and you tap to the beat. It's Christmas Eve on the North Pole runway, and Santa's reindeer warm up for take-off by stomping in time to the band. You play the tune: bells slide down three snowy tracks, and you ring each one as it reaches its ring. Ring in time and the team falls into step, and the sleigh slowly lifts off the snow. Keep it up to the last note and they fly off across the moon.

## Feeling
Bouncy, warm and a little silly. A brass-and-bells Christmas band, hooves thumping on the beat, the aurora brightening as the team gets in step. Never harsh: a stray press is a small stumble and a snort, not a buzzer.

## Controls (simple enough for one thumb each side)
| | Keyboard | Touch |
|---|---|---|
| Ring the left (red) bell | `F`, `←`, `D` or `S` | tap anywhere in the left third of the screen |
| Ring the middle (blue) bell | `Space`, `↓`, `↑`, `G` or `H` | tap anywhere in the middle third |
| Ring the right (green) bell | `J`, `→`, `K` or `L` | tap anywhere in the right third |
| A double (two gold bells) | both at once | both thumbs |
| Start / play again | `Enter` (or `Space` on the start card: in a song it is the middle bell) | tap the big button |

Three lanes, taps only. No holds, swipes or slides. On a phone each third of the screen is a button (about 130 px wide on a small phone), so you barely aim. The middle lane is the skill: you choose which thumb plays it. Two lanes was tried first and was too easy: the up/down lane rule could be played by ear. The start tap also unlocks sound on iPhone.

## Goal and rules
- The song is *Jingle Bells* (James Lord Pierpont, 1857, public domain) at 128 bpm: one bar of sleigh bells, a count-in, then **chorus, verse, chorus**, about 95 seconds.
- **You play the melody.** Every bell is a note of the tune. Ring it and you hear it; miss it and that note is missing from the song. The band (bass, chords, sleigh bells, hoof stomps) always plays.
- Bells follow pitch like a piano: each section splits its notes into low (left), middle and high (right). In the choruses the bands are up to D, E, and above; in the verse up to B, up to E, and above. The same note is always in the same lane within a section.
- A double is two lanes at once, never three (two thumbs): the note's lane plus the middle, or the two outer lanes when the note is in the middle.
- **Timing:** within 60 ms of the note is *Perfect*, within 130 ms is *Good*, and anything later is a *Miss*.
- **A press with no bell near it is a stumble** ("oops"). It breaks your combo and costs harmony, so mashing loses quickly.
- **Harmony** (the meter at the top) starts half full. Hits fill it, and misses and stumbles drain it. If it runs out, the team trips into a snowdrift and the song stops. The first two bars after the count-in are forgiving, because the meter can't drop below a fifth there.
- **The difficulty grows through the song.**
  1. Chorus 1 is gentle: only the main notes, never two in a beat.
  2. The verse has every note, including the quick pairs ("in a", "mak-ing").
  3. The last chorus has every note plus doubles on the long notes and echo bells in the gaps.
- **The end:** reach the last note with any harmony left and the sleigh takes off. How high the team flies during the song shows how well you're playing.
- **Score:** Perfect is 100, Good 50, Miss 0, and a stumble costs 20. A combo bonus adds +5% for every 10 notes in a row, up to +50%. The grade is your score against a perfect run's:
  - ★ for finishing
  - ★★ at 70%
  - ★★★ at 90%
  - *Full combo* when you miss nothing and never stumble

  Your best score is kept in this browser.

## The payoff
On the last chord, the team gallops up off the runway and the aurora flares. The sleigh crosses the face of the moon in silhouette, and a shower of sparkles trails behind it. The workshop windows flash warm. The results card slides in with your stars.

## World
One scene: the North Pole runway at night. There's a deep navy sky with an aurora that brightens with harmony, a big moon, far ridges with pines, Santa's workshop (red boards, warm windows, a candy-cane pole) and two cottages. A row of runway lanterns lines the snow.

**The team:** Santa in his red sleigh with the sack of presents, and three pairs of reindeer in harness. Each pair is drawn as one reindeer with its partner a shade darker just behind. The front pair is led by the red-nosed one. Each lane belongs to a pair: a hit makes that pair stomp.
- Left bells belong to the rear pair, and right bells to the front pair.
- A hit makes that pair stomp and its harness bell jingle. A Perfect also gives a sparkle.
- A miss or a stumble makes the pair trip and snort.
- Santa bobs on the beat and waves at a combo of 20 (and every 25 after).
- When harmony is high, the whole team lifts off the snow, and their legs gallop in the air.

## Cut list
Holds and slides, more songs, difficulty choice (the song gets harder as it goes), a calibration screen (the audio clock is read from the output timestamp; a `TUNE.offset` knob is in the code), menus, settings, mute button, gamepad, leaderboards, a trailer (until play-testing says the core is right).

## Style
- Render at a low resolution scaled by a whole number of device pixels, never smoothed. That's 300x180 game pixels in landscape and 144x280 in portrait. Any extra screen shows more sky and snow.
- **Landscape:** the team and the workshop fill the left 60%, and the three bell tracks run down the right.
- **Portrait:** the team crosses the sky and runway at the top, and the tracks fill the bottom half with big rings near the bottom edge.
- Every sprite has a 1 px ink outline (`#140c24`).
- **Palette:** ink `#140c24`, snow `#eef4ff`/`#c4d2ee`/`#8ea2cc`, sleigh red `#d83a3a`, gold `#ffcc4d`, reindeer brown `#9a6438`/`#6e4428`/`#d8b48a`, warm windows `#ffd47a`.
- **Bells:** the left bell is red `#ff5a50`, the middle one ice blue `#5ab4ff`, the right one green `#4ee07a`. A double is gold.
- **Light:** the snow is lit by pools from the lanterns, the workshop windows and the rings when you hit. The aurora is drawn in the sky shader, and its strength follows harmony.
- **Text:** HTML over the canvas in Trebuchet, big and warm (`#fff2d6` on deep navy panels). Pops over the scene ("PERFECT", "GOOD", "MISS", "OOPS", combo counts) use the 3x5 pixel font.

## Locked references
`npm run smoke` writes the key frames to `shots/` at 1280x720, 390x844 and 844x390: the start card, chorus 1, the verse, the last chorus, a stumble, a fail, the take-off and the results. `dev.html?at=sheet` shows the whole scene with every effect on.
