# Progress

## 2026-12-08 · Milestone 1: battle toy + full loop (Claude Code, one session)

**Done**
- Research notes (`tech/reference/research.md`), `DESIGN.md`, `tech/PLAYBOOK.md`.
- Engine: raw WebGL (WebGL2 or 1), low-res framebuffer with whole-pixel upscale, one atlas sprite batch, dithered sky and aurora shader, blit with vignette and flash. 3 draw calls a frame.
- Art painted in code at boot: elves, frost imps, snowmen, ice snowmen, reindeer, frost elk (walk 4 frames, attack 3), both workshops with crack states, props, presents, pixel font, mountains and forest.
- Battle sim (DOM-free, tested in Node): marching, ally queueing, melee wind-ups, lobbed shots, counters (×2), reindeer charge, snowball knockback, turrets, calling Santa, Jack Frost's waves, counters and fury wave.
- Game: start card with a live bot battle behind it, HUD (base bars, candy, buttons with cooldown fill, Santa meter/button), hints for each new frost unit, banners, manual camera and minimap, payoff (collapse, presents, fireworks, aurora, cheering), defeat, results card with stars.
- Sound: synth SFX and an original chiptune march; iPhone unlock and silent-switch route.
- Tools: build, data and balance tests, smoke, peek, sheet, cover.

**Feedback round 1 (same PR):** "balance too easy", "I want to control the camera myself", "add cannons to the workshops like Age of War".
- Camera is fully manual in battle (arrows/A-D, drag with flick glide, wheel, minimap tap or scrub). It only moves by itself behind the start card and in the payoff. A blinking HELP arrow shows when your workshop is hit off-screen.
- Workshop cannons: one each to start, up to three (70 and 110 candy), key `4` or the Cannon button. Jack builds them too. Wall cannons stand on small shelves.
- Harder Jack: he banks candy and sends whole waves, his troops get 4% tougher per wave, he counter-picks one-sided armies harder, and fury triggers at a third of his health or after 3 minutes, with troops getting 15% tougher per fury wave.

**Feedback round 2 (same PR):** "where's the Santa unit?" / "let the storm instead be a powerful Santa unit that you call".
- The Snowstorm is gone. Its meter now calls Santa: his sleigh flies over, he drops in with a stomp, fights with a sack that hits every foe in reach, and flies home after 14 s.
- New art: Santa (walk 4, sack swing 3) and a flying sleigh with two reindeer. New sounds: sleigh bells, landing thump and "ho ho ho", sack thwack.
- Tuning so he feels big without deciding the battle on his own: the meter starts at 50%, his kills pay no candy, and each call charges slower than the last. That last one ended the stalemates where Santa kept holding the door forever.

**Feedback round 3 (same PR):** "I won easily by just spamming troops and then calling in Santa."
- Reproduced in the tests with new players that mash every button, with and without calling Santa the moment he is ready: mash + Santa won 12/12 in about a minute, and plain mashing already beat the cautious bot. The cause was Jack's starved early game: he had about 1.4 candy/s against your 3, saved everything for waves, and nothing defended his door between waves.
- Jack now has guards: a separate purse (0.6/s) that sends a defender out of his door every 2.5 s while your troops are past the middle, always the counter to your most common troop there, worth half candy.
- Waves are themed (80% one type), and the banner names the theme and its counter, so reading the wave beats a blind mix.
- Santa can't land past 55% of the lane, so he can't be dropped straight onto Jack's door.

**Balance (24 seeds each, `npm test`):**

| Player | Wins | Notes |
|---|---|---|
| Counters each wave, calls Santa at a crowd or a deep push | 23/24 | about 1¾ min a win |
| Cautious bot that saves up for groups | 11/24 | |
| Mashes every button + Santa when ready | 8/24 | |
| Mashes every button | 2/24 | |
| Spams one unit type (with or without Santa) | 0/24 | |
| Does nothing | 0/24 | loses in under a minute |

**Next**
- Play on a real iPhone via the hosted link (after merge) and tune feel together.
- Watch walk cycles at real speed on a phone; check text fit on the smallest phones.
