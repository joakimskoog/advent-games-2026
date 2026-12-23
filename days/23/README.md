# Day 23: Not a Creature Was Stirring

A first-person stealth game in a house made of felt. You're Santa: fill four stockings, leave the big present under the tree and get back up the chimney before the alarm at 06:00, without waking anyone. One house, about three minutes.

- **Noise.** The bar shows how far your noise carries. Each sleeper's face sits on it at the distance they hear from; reach the face and they start to wake. Walking carries about 4 m, tiptoeing about 1 m, and rugs halve both.
- **The house gives you away.** Pale, crooked boards with shiny nails creak, and yellow ducks squeak. Step round them.
- **The dog** sleeps lightly beside its sock. **Dad** snores, and a snore hides your noise from him. **Elsa** gets up with a torch and makes her rounds. She warns you for ten seconds: she tosses and turns, her lamp goes on (it lights the hall too), she says where she is off to ("thirsty" is the kitchen, "Santa" is the tree), her feet hit the floor, and then the torch. Lamp out means she is back in bed. If your noise half wakes her ("Huh?"), freeze and she settles. While she is up, stay out of her line of sight, or stand dead still by the tree and she takes you for a decoration. Loud noises bring her to see.
- Sounds are panned to where they are, and also drawn as words, so it plays muted.

**Controls.** W A S D and mouse, hold Shift to tiptoe (C switches it), hold E, Space or the mouse button to deliver, P or Esc pauses. Without a mouse: arrow keys walk and turn. Phone: left thumb walks, right thumb looks, Tiptoe and Hold buttons.

## Build and test

```sh
npm ci
sh build.sh      # writes index.html (and dev.html); open it with a double-click
npm test         # rules in node, and whole nights by test players
npm run smoke    # desktop, 390x844 and 844x390 in headless Chrome, screenshots in shots/
npm run cover    # redraws cover.webp from the game
```

`dev.html` takes `?skip=1&at=x,z,yaw,pitch&kid=x,z,yaw&done=all&win=1&seed=n`.

| File | What it is |
|---|---|
| `src/02_house.js` | The plan: walls, furniture, boards, ducks, delivery spots, path finding |
| `src/03_rules.js` | The game without drawing; all tuning is in `TUNE` |
| `src/04_gl.js` to `08_folk.js` | Renderer with three shadow maps, fabric textures, house, characters |
| `src/09_audio.js` to `12_main.js` | Sound, input, the noise bar, the frame loop and cards |
| `tools/pilot.mjs` | The test players, used by both the node tests and the smoke |

The goal is a steady 60 fps on phones and desktop: `node tools/perf.mjs` measures it (add `--throttle 4` for a slower CPU). `node tools/smoke.mjs desktop`, `phone` and `land` can run side by side. The cookies and milk are a bonus star and never needed for the ending.
