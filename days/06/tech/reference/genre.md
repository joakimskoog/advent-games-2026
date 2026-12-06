# Genre research: sliding-tile merge puzzles

Short notes that feed the toy. What makes each reference feel good, and what we take.

## 2048 (Gabriele Cirulli, 2014)
- Input is instant: every key or swipe moves the whole board at once. Slides take about 100 ms; a new tile appears only after the slide ends, so you can read cause and effect.
- A tile merges at most once per move (`2 2 2 2` -> `4 4`, never `8`). Players rely on this; it must be exact.
- A merged tile "pops" (scales up and back, about 150-200 ms). The spawn tile grows in from nothing. Both are tiny but they carry the whole feel.
- A "+N" score popup floats out of the score box. Score and best sit above the board.
- A new spawn is a 2 (90%) or 4 (10%). Game over when no empty cell and no equal neighbours.
- Colour ramps warmer as tiles grow, so you read the board by colour first, number second.

**Take:** exact rules, 100 ms slide, pop and spawn grow, score popups, colour-first reading. Never block input: a new move fast-forwards the previous animation.

## Threes! (Sirvo, 2014)
- Every tile has a face and a voice; reaching a new tile for the first time is a little event with its name.
- Sound is musical: each tier sings a little higher.
- Slower and more deliberate; the board nudges/peeks when a move is not possible.

**Take:** named tiles with a first-time introduction ("New treasure: Bell!"), rising pitch per tier, a small nudge + soft thud when a move does nothing.

## Triple Town (Spry Fox)
- A themed merge ladder (grass -> bush -> tree -> house -> castle) is instantly understandable without numbers because every step is a recognisable, bigger thing.

**Take:** an 11-step Christmas ladder where each step is clearly "more Christmas" than the last, with the number kept small as a secondary cue.

## Suika Game (Aladdin X)
- Big merges are celebrated with scale, particles and a satisfying pop; the bigger the merge, the bigger the celebration.

**Take:** feedback scales with tier: more sparkles, brighter ring, a deeper bell, and light screen shake from 128 up.

## Alto's Odyssey (Snowman) - mood only
- Soft gradients, slow drifting particles, calm ambient sound; the world breathes while you think.

**Take:** gentle snowfall and candle flicker that never stop, warm light pooled behind the board, no harsh UI.

## Feel checklist for the toy
1. Input latency: zero; queue nothing, fast-forward instead.
2. Slide 100 ms ease-out, merge pop 160 ms, spawn grow 140 ms after the slide.
3. One sound per move: whoosh on slide, bell on merge pitched by the highest new tier, thud on a dead move.
4. Particles and shake scale with tier.
5. Readability at 390x844: tile at least 55 CSS px.
