// =====================================================================================
//  The rules, DOM-free (the tests and the level generator load this file in Node): sacks, presents,
//  turning and placing them, the solver, the levels, stars, and the players that keep the puzzles honest.
//
//  A sack is a grid of cells. Every present is a polyomino (2 to 5 cells) that can be turned a quarter
//  turn at a time (never flipped). A present goes in where all its cells are on free sack cells. A sack
//  is packed when every present is in, except the stocking stuffer: it is a bonus, and it only fits when
//  the rest are packed tight, so the holes they leave make exactly its shape. A napping kitten in the
//  later sacks takes up cells of its own.
// =====================================================================================
const OUT = -1, KITTY = -2;                        // L.cell: OUT outside the sack, KITTY the kitten, 0 a free sack cell

// cells are [row, col]; normalised: shifted to the top-left and sorted (top to bottom, then left to right)
function normCells(cells) {
  let mr = 1e9, mc = 1e9; for (const [r, c] of cells) { if (r < mr) mr = r; if (c < mc) mc = c; }
  return cells.map(([r, c]) => [r - mr, c - mc]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
// a quarter turn clockwise
const turnCells = cells => normCells(cells.map(([r, c]) => [c, -r]));
const cellsKey = cells => cells.map(q => q.join(',')).join(';');
const bboxOf = cells => { let h = 0, w = 0; for (const [r, c] of cells) { if (r + 1 > h) h = r + 1; if (c + 1 > w) w = c + 1; } return [h, w]; };

// Map characters: '.' outside the sack, a letter a present (the map is the answer: where each one goes), '*' the stocking
// stuffer, 'k' the napping kitten. Each present's rotation 0 is the way it sits in the answer.
function parseLevel(rows) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const L = { w, h, cell: new Int8Array(w * h).fill(OUT), pieces: [], free: 0, kitty: [] };
  const byCh = new Map();
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const ch = rows[r][c] || '.', i = r * w + c;
    if (ch === '.') continue;
    if (ch === 'k') { L.cell[i] = KITTY; L.kitty.push(i); continue; }
    L.cell[i] = 0; L.free++;
    if (!byCh.has(ch)) byCh.set(ch, []);
    byCh.get(ch).push([r, c]);
  }
  // presents in letter order, the stuffer last
  const chars = [...byCh.keys()].sort((a, b) => (a === '*') - (b === '*') || (a < b ? -1 : 1));
  for (const ch of chars) {
    const solved = byCh.get(ch), base = normCells(solved), rots = [base];
    for (let k = 1; k < 4; k++) rots.push(turnCells(rots[k - 1]));
    const keys = rots.map(cellsKey), uniq = [...new Set(keys)].length;
    let mr = 1e9, mc = 1e9; for (const [r, c] of solved) { mr = Math.min(mr, r); mc = Math.min(mc, c); }
    // a shape key the same for every turn of it, so identical presents can be told apart from different ones
    const shape = keys.slice().sort()[0];
    L.pieces.push({ ch, size: solved.length, stuffer: ch === '*', rots, uniq, shape, ans: { rot: 0, r: mr, c: mc } });
  }
  return L;
}
const required = L => L.pieces.filter(p => !p.stuffer);
const stufferIdx = L => L.pieces.findIndex(p => p.stuffer);

// does present i, turned rot, fit with its top-left at (r, c)? occ: the sack's cells, -1 empty or the present in it
function fits(L, occ, i, rot, r, c) {
  for (const [dr, dc] of L.pieces[i].rots[rot]) {
    const rr = r + dr, cc = c + dc;
    if (rr < 0 || cc < 0 || rr >= L.h || cc >= L.w) return false;
    const k = rr * L.w + cc;
    if (L.cell[k] !== 0) return false;
    if (occ[k] !== -1 && occ[k] !== i) return false;
  }
  return true;
}
// every spot present i fits in, turned rot: [[r, c], ...]
function spots(L, occ, i, rot) {
  const out = [], [bh, bw] = bboxOf(L.pieces[i].rots[rot]);
  for (let r = 0; r + bh <= L.h; r++) for (let c = 0; c + bw <= L.w; c++) if (fits(L, occ, i, rot, r, c)) out.push([r, c]);
  return out;
}

// ---- the solver: an exact cover by "the first empty cell" (top to bottom, left to right). Identical presents are tried
// in index order only, so swapping two of them doesn't count as another answer.
// holes: how many cells may stay empty (0 = a perfect pack with every present; the stuffer's size = everything but it)
// use: which presents to pack. occ0: presents already in (kept). cap: stop counting there.
// Returns { count, first } where first is the first answer found: [{ i, rot, r, c }].
function solveSack(L, { use = null, holes = 0, occ0 = null, cap = 1, budget = 2e6 } = {}) {
  const n = L.pieces.length, W = L.w, N = L.w * L.h;
  const occ = occ0 ? Int8Array.from(occ0) : new Int8Array(N).fill(-1);
  const want = use ? use.slice() : L.pieces.map(() => true);
  const used = L.pieces.map((p, i) => !want[i] || (occ0 && occ0.includes(i)));
  // presents already in count as used; their cells are taken
  const same = L.pieces.map((p, i) => L.pieces.findIndex((q, j) => j < i && q.shape === p.shape));
  const placed = []; let count = 0, first = null, steps = 0, holesLeft = holes;
  // the rotations worth trying (a square needs one, a bar two)
  const turns = L.pieces.map(p => { const seen = new Set(), out = []; p.rots.forEach((cs, k) => { const key = cellsKey(cs); if (!seen.has(key)) { seen.add(key); out.push(k); } }); return out; });
  function firstEmpty(from) { for (let k = from; k < N; k++) if (L.cell[k] === 0 && occ[k] === -1) return k; return -1; }
  function rec(from) {
    if (count >= cap || steps > budget) return;
    steps++;
    if (used.every(Boolean)) {
      // everything wanted is in: the rest of the free cells are holes
      let empty = holes - holesLeft; for (let k = 0; k < N; k++) if (L.cell[k] === 0 && occ[k] === -1) empty++;
      if (empty <= holes) { count++; if (!first) first = placed.slice(); }
      return;
    }
    const t = firstEmpty(from); if (t < 0) return;
    const tr = (t / W) | 0, tc = t % W;
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      if (same[i] >= 0 && !used[same[i]] && want[same[i]]) continue;  // identical present with a lower index goes first
      const p = L.pieces[i];
      for (const k of turns[i]) {
        const cs = p.rots[k], r = tr - cs[0][0], c = tc - cs[0][1];
        if (!fits(L, occ, i, k, r, c)) continue;
        for (const [dr, dc] of cs) occ[(r + dr) * W + c + dc] = i;
        used[i] = true; placed.push({ i, rot: k, r, c });
        rec(t + 1);
        placed.pop(); used[i] = false;
        for (const [dr, dc] of cs) occ[(r + dr) * W + c + dc] = -1;
        if (count >= cap) return;
      }
    }
    // or leave this cell empty
    if (holesLeft > 0) { holesLeft--; occ[t] = -3; rec(t + 1); occ[t] = -1; holesLeft++; }
  }
  // cells marked -3 are holes: treat them as taken while searching, empty again after
  rec(0);
  return { count, first, steps, capped: steps > budget };
}

// ---- the levels. Each map is the answer with every present in, the stuffer too. tip: a line for the first time you
// play the sack. The order the presents wait in, and the way each one is turned there, come from the level number
// (and spin: a seed picked so that sacks 2 to 4 can't be packed without turning something, and first-fit packing fails).
const LEVELS = [
//LEVELS-START
  { name: 'Elm Street', tip: 'Drag every present into the sack.', map: ['.AA.', 'BBA*', 'BCA*', '.CC.'] },
  { name: 'Candy Lane', tip: 'TURN', spin: 1, map: ['.AAB.', 'CAABB', 'CCCDD', '.**D.'] },
  { name: 'Holly Row', spin: 3, tip: 'Out of room? Drag a present back out of the sack.', map: ['.AAB.', 'AABB*', 'CCDD*', 'CDDE*', '.EEE.'] },
  { name: 'Mistletoe Mews', spin: 3, tip: 'Shh! A kitten is napping in this one. Pack around it.', map: ['.AA*B.', 'CCA*BB', 'CCADDB', 'EEEDkk', '.FFFF.'] },
  { name: 'Frosty Crescent', map: ['..AA..', '.BACC.', 'DBAC**', 'DBEE*F', 'DBEEFF', '.GGGF.'] },
  { name: 'Starlight Square', tip: 'The last sack: Santa is waiting!', map: ['..AAB..', '.CAABB.', 'DCEFFBG', 'DCEEFFG', 'D***HGG', '.kkHHH.'] },
//LEVELS-END
];

// ---- stars: one for a packed sack, one more for the stocking stuffer (a perfect pack, not a cell to spare)
const starsFor = (packed, perfect) => packed ? (perfect ? 2 : 1) : 0;

// ---- a sack in progress. at[i]: null (waiting beside the sack) or [r, c]; rot[i]: how it's turned. Events go to S.ev.
const S = { lvl: 0, L: null, at: [], rot: [], occ: null, order: [], ev: [] };
function startRot(lvl, i) { return Math.floor(mulberry32(lvl * 977 + i * 131 + 7 + (LEVELS[lvl].spin | 0) * 7919)() * 4); }
function loadLevel(i) {
  S.lvl = i; S.L = parseLevel(LEVELS[i].map);
  const n = S.L.pieces.length;
  S.at = S.L.pieces.map(() => null);
  S.rot = S.L.pieces.map((p, j) => startRot(i, j));
  S.occ = new Int8Array(S.L.w * S.L.h).fill(-1);
  // the order they wait in: shuffled, the stuffer last
  const rnd = mulberry32(i * 7919 + 3), ord = [...Array(n).keys()].filter(j => !S.L.pieces[j].stuffer);
  for (let k = ord.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [ord[k], ord[j]] = [ord[j], ord[k]]; }
  const st = stufferIdx(S.L); if (st >= 0) ord.push(st);
  S.order = ord; S.ev.length = 0;
}
function putIn(i, r, c, rot = S.rot[i]) {
  if (!fits(S.L, S.occ, i, rot, r, c)) return false;
  takeOut(i, true);
  S.rot[i] = rot; S.at[i] = [r, c];
  for (const [dr, dc] of S.L.pieces[i].rots[rot]) S.occ[(r + dr) * S.L.w + c + dc] = i;
  S.ev.push({ k: 'in', i });
  return true;
}
function takeOut(i, quiet = false) {
  if (!S.at[i]) return false;
  for (let k = 0; k < S.occ.length; k++) if (S.occ[k] === i) S.occ[k] = -1;
  S.at[i] = null; if (!quiet) S.ev.push({ k: 'out', i });
  return true;
}
// turn present i a quarter turn clockwise. In the sack it turns about its middle and stays in if it still fits there
// (or one cell over); else it can't turn. Beside the sack it always turns. Returns true if it turned.
function turnPiece(i) {
  const p = S.L.pieces[i], nr = (S.rot[i] + 1) % 4;
  if (!S.at[i]) { S.rot[i] = nr; S.ev.push({ k: 'turn', i }); return true; }
  const [r, c] = S.at[i], [h0, w0] = bboxOf(p.rots[S.rot[i]]), [h1, w1] = bboxOf(p.rots[nr]);
  const cr = r + (h0 - h1) / 2, cc = c + (w0 - w1) / 2;
  const cands = [];
  for (const rr of [Math.floor(cr), Math.ceil(cr)]) for (const c2 of [Math.floor(cc), Math.ceil(cc)]) cands.push([rr, c2]);
  for (const [dr, dc] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]) cands.push([Math.round(cr) + dr, Math.round(cc) + dc]);
  for (const [rr, c2] of cands) if (fits(S.L, S.occ, i, nr, rr, c2)) { putIn(i, rr, c2, nr); S.ev.pop(); S.ev.push({ k: 'turn', i }); return true; }
  S.ev.push({ k: 'noturn', i });
  return false;
}
const isPacked = () => S.L.pieces.every((p, i) => p.stuffer || S.at[i]);
const isPerfect = () => S.L.pieces.every((p, i) => S.at[i]);
const leftToPack = () => S.L.pieces.filter((p, i) => !p.stuffer && !S.at[i]).length;
function emptySack() { let any = false; S.L.pieces.forEach((p, i) => { if (S.at[i]) { takeOut(i, true); any = true; } }); S.ev.push({ k: 'empty' }); return any; }

// ---- players, for the balance tests and the dev demo. `rnd` is a seeded random.
// The masher: grabs a random present, maybe taps it a few times, and drops it on a random spot where it fits. When it
// doesn't fit anywhere turned that way, the drop fails, and half the time the masher pulls a random present back out.
// Returns how many drags and taps it took to pack the sack (every present but the stuffer), and whether the stuffer was
// in too; -1 if it gave up after `max`.
function mashSack(L, rnd, max = 3000, withStuffer = true) {
  const n = L.pieces.length, occ = new Int8Array(L.w * L.h).fill(-1), at = L.pieces.map(() => null), rot = L.pieces.map(() => Math.floor(rnd() * 4));
  const put = (i, r, c) => { at[i] = [r, c]; for (const [dr, dc] of L.pieces[i].rots[rot[i]]) occ[(r + dr) * L.w + c + dc] = i; };
  const out = i => { for (let k = 0; k < occ.length; k++) if (occ[k] === i) occ[k] = -1; at[i] = null; };
  let acts = 0;
  while (acts < max) {
    if (L.pieces.every((p, i) => p.stuffer || at[i])) return { acts, perfect: L.pieces.every((p, i) => at[i]) };
    const wait = [...Array(n).keys()].filter(i => !at[i] && (withStuffer || !L.pieces[i].stuffer));
    const i = wait[Math.floor(rnd() * wait.length)];
    const taps = Math.floor(rnd() * 4); rot[i] = (rot[i] + taps) % 4; acts += taps;
    acts++;
    const sp = spots(L, occ, i, rot[i]);
    if (sp.length) { const [r, c] = sp[Math.floor(rnd() * sp.length)]; put(i, r, c); continue; }
    if (rnd() < 0.5) { const inn = [...Array(n).keys()].filter(j => at[j]); if (inn.length) { out(inn[Math.floor(rnd() * inn.length)]); acts++; } }
  }
  return { acts: -1, perfect: false };
}
// The lazy packer: takes the presents in the order they wait, and puts each in the first spot it fits (top to bottom,
// left to right), turning it only when it doesn't fit as it is. Returns true if that packs the sack.
function greedySack(L, order, rots, bySize = false) {
  const occ = new Int8Array(L.w * L.h).fill(-1);
  let ord = order.filter(i => !L.pieces[i].stuffer);
  if (bySize) ord = ord.slice().sort((a, b) => L.pieces[b].size - L.pieces[a].size);
  for (const i of ord) {
    let done = false;
    for (let t = 0; t < 4 && !done; t++) {
      const k = (rots[i] + t) % 4, sp = spots(L, occ, i, k);
      if (sp.length) { const [r, c] = sp[0]; for (const [dr, dc] of L.pieces[i].rots[k]) occ[(r + dr) * L.w + c + dc] = i; done = true; }
    }
    if (!done) return false;
  }
  return true;
}
