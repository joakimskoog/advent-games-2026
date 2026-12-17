// =====================================================================================
//  The rules, DOM-free (tests and the level generator load this file in Node): the rink, sliding,
//  pushing, winning, the solver (breadth-first, so its answer is the fewest moves), the levels with
//  their par, stars, and the players that keep the puzzles honest (a masher, a hint follower).
//
//  On ice everything slides until it hits something. The elf slides in a straight line until the
//  next cell is a rink board, a snowman or a present; it stops ON a snow patch. Sliding into a
//  present stops the elf in front of it and sends the present on in the same direction, by the same
//  rule (boards, snowmen, presents and the elf stop it; a snow patch catches it). A present that is
//  stuck doesn't move. A level is done when every gold star has a present on it.
// =====================================================================================
// cells: 0 ice, 1 board (wall) or outside, 2 snowman, 3 snow patch
const ICE = 0, WALL = 1, SNOWMAN = 2, SNOW = 3;
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // up, right, down, left
const DIR_NAME = ['up', 'right', 'down', 'left'];

// map characters: # board, space outside, . ice, S snowman, : snow patch, * gold star, G present,
// $ present on a star, @ elf, + elf on a star, ; elf on snow
function parseLevel(rows) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const L = { w, h, cell: new Uint8Array(w * h).fill(WALL), star: new Uint8Array(w * h), boxes: [], elf: -1, stars: [] };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = rows[y][x] || ' ', i = y * w + x;
    L.cell[i] = ch === ' ' || ch === '#' ? WALL : ch === 'S' ? SNOWMAN : ch === ':' || ch === ';' ? SNOW : ICE;
    if (ch === '*' || ch === '$' || ch === '+') { L.star[i] = 1; L.stars.push(i); }
    if (ch === 'G' || ch === '$') L.boxes.push(i);
    if (ch === '@' || ch === '+' || ch === ';') L.elf = i;
  }
  return L;
}
const solid = c => c === WALL || c === SNOWMAN;
// slide something from cell i in direction d; `busy(n)` says whether cell n is taken (a present or the elf).
// Returns the cell it stops on (i itself if it can't move).
function slideFrom(L, i, d, busy) {
  const dx = DIRS[d][0], dy = DIRS[d][1];
  let x = i % L.w, y = (i / L.w) | 0;
  for (;;) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= L.w || ny >= L.h) break;
    const n = ny * L.w + nx;
    if (solid(L.cell[n]) || busy(n)) break;
    x = nx; y = ny;
    if (L.cell[n] === SNOW) break;
  }
  return y * L.w + x;
}
// One move. s = { elf, boxes } (boxes in any order: the index of each present is kept, for animation).
// Returns null if nothing moves, else { elf, boxes, from, pushed: { idx, from, to } | null, bumped: idx | null,
// stop: what stopped the elf ('wall' | 'snowman' | 'snow' | 'gift') }.
function step(L, s, d) {
  const boxes = s.boxes, has = n => boxes.indexOf(n) >= 0;
  const elf = slideFrom(L, s.elf, d, has);
  const nx = elf % L.w + DIRS[d][0], ny = ((elf / L.w) | 0) + DIRS[d][1];
  const next = nx >= 0 && ny >= 0 && nx < L.w && ny < L.h ? ny * L.w + nx : -1;
  let pushed = null, bumped = null, stop = 'wall';
  if (L.cell[elf] === SNOW && elf !== s.elf) stop = 'snow';
  else if (next >= 0 && L.cell[next] === SNOWMAN) stop = 'snowman';
  else if (next >= 0 && has(next)) {
    stop = 'gift';
    const bi = boxes.indexOf(next), to = slideFrom(L, next, d, n => n === elf || has(n));
    if (to !== next) pushed = { idx: bi, from: next, to }; else bumped = bi;
  }
  if (elf === s.elf && !pushed) return null;
  let nb = boxes;
  if (pushed) { nb = boxes.slice(); nb[pushed.idx] = pushed.to; }
  return { elf, boxes: nb, from: s.elf, pushed, bumped, stop, d };
}
const isWon = (L, boxes) => boxes.every(b => L.star[b]);
// a numeric state key: the elf and the presents in order (cells < 128, up to 6 presents stay exact in a double)
function stateKey(elf, boxes) {
  const b = boxes.length > 1 ? boxes.slice().sort((p, q) => p - q) : boxes;
  let k = elf; for (const v of b) k = k * 128 + v; return k;
}
// Breadth-first search from state s: { len, path: [dirs] } for the fewest moves to a win, or null if there is no win.
// cap: give up (returns { len: -1 }) after this many states. Also reports how many states it saw.
function solve(L, s, cap = 3e6) {
  s = s || { elf: L.elf, boxes: L.boxes.slice() };
  if (isWon(L, s.boxes)) return { len: 0, path: [], states: 1 };
  const k0 = stateKey(s.elf, s.boxes), prev = new Map([[k0, null]]);
  let q = [s];
  while (q.length) {
    const nq = [];
    for (const st of q) {
      const pk = stateKey(st.elf, st.boxes);
      for (let d = 0; d < 4; d++) {
        const r = step(L, st, d); if (!r) continue;
        const k = stateKey(r.elf, r.boxes);
        if (prev.has(k)) continue;
        prev.set(k, [pk, d]);
        if (isWon(L, r.boxes)) {
          const path = []; let c = k;
          while (prev.get(c)) { const [p, dd] = prev.get(c); path.push(dd); c = p; }
          return { len: path.length, path: path.reverse(), states: prev.size };
        }
        nq.push({ elf: r.elf, boxes: r.boxes });
      }
    }
    if (prev.size > cap) return { len: -1, path: null, states: prev.size };
    q = nq;
  }
  return null;
}
// every state reachable from the start (for tests and the generator): { count, wins }
function reach(L, cap = 3e6) {
  const s0 = { elf: L.elf, boxes: L.boxes.slice() }, seen = new Set([stateKey(s0.elf, s0.boxes)]);
  let q = [s0], wins = 0;
  while (q.length && seen.size < cap) {
    const nq = [];
    for (const st of q) for (let d = 0; d < 4; d++) {
      const r = step(L, st, d); if (!r) continue;
      const k = stateKey(r.elf, r.boxes); if (seen.has(k)) continue;
      seen.add(k); if (isWon(L, r.boxes)) wins++; else nq.push({ elf: r.elf, boxes: r.boxes });
    }
    q = nq;
  }
  return { count: seen.size, wins };
}

// ---- the levels: a gentle start that teaches one thing at a time, then two presents, then three.
// par is the fewest moves (the tests check it against the solver). tip: a line for the first time you play it.
const LEVELS = [
//LEVELS-START
  { name: "First Delivery", par: 4, tip: "Everything slides until it hits something. Push the present onto the star.", map: ["#######", "#.....#", "#@.G..#", "#.....#", "#....*#", "#######"] },
  { name: "Snow Day", par: 7, tip: "Snow patches stop anything that slides onto them.", map: ["#######", "#....*#", "#.:.G.#", "#@.#..#", "#.....#", "#######"] },
  { name: "Hello, Snowman", par: 9, tip: "Snowmen don't budge, so they make good stoppers.", map: ["######", "#...##", "#S...#", "#..G.#", "#@..*#", "######"] },
  { name: "Cocoa Break", par: 11, tip: "Stuck? Undo is free: Z, or the undo button.", map: ["#######", "#S...*#", "#S#...#", "##.@..#", "#.G..S#", "#....##", "#######"] },
  { name: "Tag Team", par: 17, tip: "Any present fits any star.", map: ["#######", "#*...##", "#...:.#", "#@.G.G#", "#.....#", "#....*#", "#######"] },
  { name: "Two Stockings", par: 21, map: ["#######", "#.@*#.#", "#..G..#", "##.:..#", "#S..G.#", "##...*#", "#######"] },
  { name: "Side by Side", par: 26, map: ["########", "#*...:.#", "#*.#...#", "#......#", "#..GSG.#", "#...#@.#", "########"] },
  { name: "Snow Drifts", par: 27, map: ["########", "#*.@.:*#", "#......#", "#..G..:#", "#....#.#", "#.#.G..#", "#.:.#..#", "########"] },
  { name: "Round the Snowmen", par: 34, map: ["########", "#*..S..#", "#.S.G..#", "#:.:..##", "#......#", "#..G..@#", "##*....#", "########"] },
  { name: "Three Wise Gifts", par: 33, map: ["#######", "#.#*.##", "#:G:G*#", "#.....#", "##:G.:#", "##..@*#", "#######"] },
  { name: "Paper Chase", par: 40, map: ["########", "#@.S..##", "#.:..G.#", "#......#", "#......#", "#..G...#", "##**G:*#", "########"] },
  { name: "Christmas Eve", par: 51, map: ["#########", "#@:....*#", "#...#...#", "#..GS.G.#", "##.....##", "#..S....#", "#.G:....#", "#*.....*#", "#########"] },
//LEVELS-END
];

// a hint shows one move; after one, the next is ready this many seconds later (so hints help, but can't play the game for you)
const HINT_COOLDOWN = 8;
// ---- stars for a delivered level: three at par, two within a few moves of it, one for delivering it.
// Using a hint caps it at two.
const twoStarMoves = par => par + Math.max(2, Math.ceil(par * 0.3));
function starsFor(par, moves, hinted) {
  if (moves == null) return 0;
  if (moves <= par && !hinted) return 3;
  return moves <= twoStarMoves(par) ? 2 : 1;
}

// ---- a game in progress: S holds the level, the current state and the move history (undo restores it,
// so moves count only the moves in the current path). Events go to S.ev for the game to animate.
const S = { lvl: 0, L: null, elf: 0, boxes: [], hist: [], moves: 0, won: false, hinted: false, ev: [] };
function loadLevel(i) {
  S.lvl = i; S.L = parseLevel(LEVELS[i].map);
  S.elf = S.L.elf; S.boxes = S.L.boxes.slice(); S.hist = []; S.moves = 0; S.won = false; S.hinted = false; S.ev.length = 0;
}
function doMove(d) {
  if (S.won) return null;
  const r = step(S.L, { elf: S.elf, boxes: S.boxes }, d);
  if (!r) { S.ev.push({ k: 'blocked', d }); return null; }
  S.hist.push({ elf: S.elf, boxes: S.boxes.slice() });
  S.elf = r.elf; S.boxes = r.boxes.slice(); S.moves++;
  S.ev.push(Object.assign({ k: 'move' }, r));
  if (isWon(S.L, S.boxes)) { S.won = true; S.ev.push({ k: 'won', moves: S.moves }); }
  return r;
}
function undo() {
  if (!S.hist.length) return false;
  const h = S.hist.pop(); S.elf = h.elf; S.boxes = h.boxes; S.moves--; S.won = false;
  S.ev.push({ k: 'undo' }); return true;
}
function restart() { const h = S.hinted; loadLevel(S.lvl); S.hinted = h; S.ev.push({ k: 'restart' }); }
// the next move toward the fewest-moves win from here, or -1 when this position can't be won (undo!)
function hint(cap) {
  const r = solve(S.L, { elf: S.elf, boxes: S.boxes }, cap);
  if (!r) return -1; if (r.len < 0) return null; S.hinted = true; return r.path[0];
}

// ---- players, for the balance tests and the dev demo. A masher presses random arrows (never undo);
// `rnd` is a seeded random.
function mashLevel(L, rnd, maxMoves) {
  let s = { elf: L.elf, boxes: L.boxes.slice() };
  for (let n = 1; n <= maxMoves; n++) {
    const r = step(L, s, Math.floor(rnd() * 4)); if (!r) continue;
    s = { elf: r.elf, boxes: r.boxes };
    if (isWon(L, s.boxes)) return n;
  }
  return -1;
}
