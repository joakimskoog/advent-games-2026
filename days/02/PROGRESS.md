# Progress

## Phase 3: sled toy (one slope)
- One hand-shaped slope from the summit to a flat village square, about 1.7 km, in 9 named sections (`src/03_world.js`).
- One button: Space or a tap anywhere jumps. Coyote time and a short input buffer; no double jump.
- Landing judged by the angle between the sled's path and the snow: perfect / smooth / ok / rough / crash. Rough loses 1 present, a crash 2 or 3; lost presents tumble and stay in the snow.
- Perfect landings (smooth after a long jump) give a small speed boost, so good jumps get you down faster.
- Code-drawn Alto-style scene: sky gradient, moon, stars, northern lights, four parallax silhouette layers, pines, snowfall, snow spray.
- Synthesised sound: runner hiss, wind, jump, landing thump, bell chimes, present loss. Unlocked on the start tap.
- Placeholder finish: the village tree and houses, a results card and "Ride again". The celebration payoff comes later.

## Tuning knobs
`TUNE` in `src/04_sim.js`.

## Dev links
- `?bot=1`: autopilot that only jumps when it predicts a clean landing.
- `?ff=4`: run the simulation 4x faster.
- `?x=900`: start 900 m down the slope.

## Milestone: make jumping matter

- Seven frozen creeks cut the slope (205–1430 m). Each has a red marker pole, a straight run-up and a landing hill. Ride in without jumping and you drop in and lose 2 presents; you climb out on the far bank and keep going.
- 14 presents hang in the air under balloons, on the arcs of good jumps (over every creek and over a few crests). Catching one adds a present, up to 12 on the sled.
- Idle riding now delivers nothing (7 falls); the autopilot clears every creek and arrives with a full sled.
- Results card shows presents delivered, presents caught and creek falls.
- Slower ride after Joakim's feedback ("a bit too fast, hard to react"): top speed 34 → 25 m/s, more drag, and the camera looks further ahead.
- Dangerous final stretch after Joakim's feedback ("the last part to the village is just plain ground"): the village approach is now a steep final plunge (up to ~30°) into the widest creek of the run (13 m, 1586 m), with a present above it and a landing ramp that drops you straight into the square. The square itself is unchanged.

## Milestone: village arrival celebration (Devin)

- Townsfolk cheer as the sled slides into the square, then the Christmas tree lights up and fireworks go off.
- Each present still on the sled goes to a different villager with its own cheer. The delivery count updates before the final fireworks and results; even an empty sled gets a welcome.
- Next: Game Tester QA and a real iPhone Safari playthrough for sound and performance. Use `?x=1630` to start near the village.
- Game Tester follow-up: village messages and the delivery counter now have a dark backing, and the welcome text stays opaque throughout its entrance.
