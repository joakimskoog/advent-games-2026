// Data and rules tests (Node, no browser): the sacks (well formed, each with a perfect pack and a stocking stuffer that
// needs it), the rules case by case (fitting, the kitten, turning on the bench and in the sack, packed and perfect,
// emptying), the solver, and the players. The exploit players come first in spirit: a lazy player mashes, dragging
// presents to random spots where they fit and pulling one out when stuck, or packs each present into the first spot it
// fits. Neither may pack the later sacks quickly. Loads the DOM-free sources (core, logic) into one sandbox.
// Usage: node tools/test.mjs [--verbose]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const verbose = process.argv.includes('--verbose');
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_logic.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { S, LEVELS, PAL, OUT, KITTY, parseLevel, fits, spots, solveSack, starsFor, loadLevel, putIn, takeOut, turnPiece, isPacked, isPerfect, leftToPack, emptySack,
  mashSack, greedySack, mulberry32, stufferIdx, bboxOf, turnCells, normCells, cellsKey, startRot };`, ctx);
const T = ctx.T, S = T.S;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };

// ---- data
ok(Object.keys(T.PAL).every(k => /^#[0-9a-f]{6}$/.test(T.PAL[k])), 'palette entries are #rrggbb');
ok(T.LEVELS.length === 6, `six sacks (${T.LEVELS.length})`);
ok(new Set(T.LEVELS.map(l => l.name)).size === T.LEVELS.length, 'sack names are all different');
const conn = cells => { const set = new Set(cells.map(q => q.join())), seen = new Set([cells[0].join()]), st = [cells[0]]; while (st.length) { const [r, c] = st.pop(); for (const [a, b] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) { const k = a + ',' + b; if (set.has(k) && !seen.has(k)) { seen.add(k); st.push([a, b]); } } } return seen.size === cells.length; };
const counts = [];
for (const [i, lv] of T.LEVELS.entries()) {
  const L = T.parseLevel(lv.map), tag = `${i + 1} ${lv.name}`, chars = lv.map.join('');
  ok(/^[.A-Z*k]+$/.test(chars), `${tag}: only known map characters`);
  ok(lv.map.every(r => r.length === lv.map[0].length), `${tag}: rows are all as long`);
  ok(L.w <= 8 && L.h <= 7, `${tag}: fits in 8x7 cells (${L.w}x${L.h})`);
  const st = L.pieces.filter(p => p.stuffer);
  ok(st.length === 1 && T.stufferIdx(L) === L.pieces.length - 1, `${tag}: exactly one stocking stuffer, listed last`);
  ok(st[0].size >= 2 && st[0].size <= 3, `${tag}: the stuffer is 2 or 3 cells (${st[0].size})`);
  ok(L.pieces.every(p => p.size >= 2 && p.size <= 5), `${tag}: every present is 2 to 5 cells`);
  ok(L.pieces.every(p => conn(p.rots[0])), `${tag}: every present is one piece (connected)`);
  const k = L.kitty.length;
  ok(k === 0 || (k === 2 && L.kitty[1] === L.kitty[0] + 1 && L.kitty[0] % L.w < L.w - 1), `${tag}: the kitten, if any, takes two cells side by side`);
  ok((k > 0) === (i === 3 || i === 5), `${tag}: the kitten naps in sacks 4 and 6 only`);
  // the map is a perfect pack; the solver agrees, and finds the rest
  const sol = T.solveSack(L, { cap: 5000 });
  ok(sol.count >= 1, `${tag}: has a perfect pack (${sol.count >= 5000 ? '5000+' : sol.count} of them)`);
  const req = L.pieces.map(p => !p.stuffer), packs = T.solveSack(L, { use: req, holes: st[0].size, cap: 2e5 }).count;
  ok(packs > sol.count, `${tag}: there are more ways to pack it (${packs}) than to pack it perfectly, so the stuffer is a real bonus`);
  counts.push(L.pieces.length - 1);
  // presents start turned by the level number; level 2 on, at least one has to be turned
  T.loadLevel(i);
  {
    const L2 = T.parseLevel(lv.map); L2.pieces.forEach((p, j) => { p.rots = [p.rots[T.S.rot[j]]]; });
    const unturned = T.solveSack(L2, { use: req, holes: st[0].size, cap: 1 }).count > 0;
    if (i === 0) ok(unturned, `${tag}: packs without turning anything (turning comes in sack 2)`);
    else if (i <= 3) ok(!unturned, `${tag}: can't be packed without turning a present`);
  }
}
ok(counts.every((c, i) => i === 0 || c > counts[i - 1]), `each sack has more presents than the last (${counts.join(' ')})`);
ok(counts.reduce((a, b) => a + b, 0) <= 36, `about five minutes: ${counts.reduce((a, b) => a + b, 0)} presents to pack in all`);
ok(T.LEVELS.slice(0, 2).every(l => l.tip), 'the first two sacks each teach something (a tip)');
ok(T.LEVELS[1].tip === 'TURN', 'sack 2 teaches turning');

// ---- the rules, case by case
{
  T.LEVELS.push({ name: 'Rules', map: ['AAB.', 'A*Bk', '..Bk'] });
  const li = T.LEVELS.length - 1; T.loadLevel(li); const L = S.L;
  const A = 0, B = 1, ST = 2;
  ok(L.pieces.length === 3 && L.pieces[A].size === 3 && L.pieces[B].size === 3 && L.pieces[ST].stuffer, 'rules sack parses: an L, a bar, the stuffer');
  ok(L.cell[1 * L.w + 3] === T.KITTY && L.cell[3] === T.OUT, 'the kitten cells and the outside are not free');
  S.rot[B] = 0;
  ok(!T.putIn(B, 0, 3), 'a present does not go where the kitten naps');
  ok(!T.putIn(B, 1, 2), 'a present does not hang out of the sack');
  ok(T.putIn(B, 0, 2), 'a present goes where all its cells are free sack cells');
  S.rot[A] = 0;
  ok(!T.putIn(A, 0, 1), 'a present does not go on top of another');
  ok(T.putIn(A, 0, 0) && T.isPacked() && !T.isPerfect() && T.leftToPack() === 0, 'every present but the stuffer in: packed, not perfect');
  ok(T.putIn(ST, 1, 1) && T.isPerfect(), 'the stuffer in too: perfect');
  ok(T.takeOut(A) && !T.isPacked() && S.occ.filter(v => v === A).length === 0, 'taking a present out frees its cells');
  // turning on the bench always works; in the sack only where it still fits
  const r0 = S.rot[A]; ok(T.turnPiece(A) && S.rot[A] === (r0 + 1) % 4, 'a present on the bench turns a quarter turn');
  T.emptySack(); S.rot[A] = 0; S.rot[B] = 0; T.putIn(A, 0, 0); T.putIn(ST, 1, 1); T.putIn(B, 0, 2);
  ok(!T.turnPiece(B) && S.rot[B] === 0 && S.at[B][1] === 2, 'a bar in a one-cell-wide gap cannot turn, and stays put');
  T.emptySack(); S.rot[A] = 0; T.putIn(A, 0, 0); const before = S.at[A].slice();
  ok(T.turnPiece(A) && S.at[A] && S.rot[A] === 1, `an L in the sack turns about its middle where it fits (${before} -> ${S.at[A]})`);
  ok(T.emptySack() && S.at.every(a => !a) && S.occ.every(v => v === -1), 'emptying the sack takes everything out');
  // the turn function itself: four quarter turns come back round
  const shape = L.pieces[A].rots[0]; let t = shape; for (let k = 0; k < 4; k++) t = T.turnCells(t);
  ok(T.cellsKey(t) === T.cellsKey(shape), 'four quarter turns are a full turn');
  T.LEVELS.pop();
}
ok(T.starsFor(false, false) === 0 && T.starsFor(true, false) === 1 && T.starsFor(true, true) === 2, 'stars: one for packed, two for perfect');
{
  T.loadLevel(3); const a = JSON.stringify([S.order, S.rot]); T.loadLevel(0); T.loadLevel(3);
  ok(JSON.stringify([S.order, S.rot]) === a, 'a sack always deals its presents in the same order and turns');
  ok(S.order[S.order.length - 1] === T.stufferIdx(S.L), 'the stuffer waits last on the bench');
}

// ---- the solver keeps presents already in (the dev bot's hint)
{
  T.loadLevel(4); const L = S.L, ans = T.solveSack(L).first;
  for (const a of ans.slice(0, 3)) { S.rot[a.i] = a.rot; T.putIn(a.i, a.r, a.c, a.rot); }
  const more = T.solveSack(L, { occ0: S.occ, cap: 1 });
  ok(more.count === 1 && more.first.every(a => !S.at[a.i]), 'the solver finishes a pack around the presents already in');
  T.emptySack(); const a0 = ans[0]; S.rot[a0.i] = (a0.rot + 1) % 4;
  // a present wedged in a corner that no pack uses: no perfect pack from there
  let found = false;
  for (let i = 0; i < L.pieces.length && !found; i++) for (let k = 0; k < 4 && !found; k++) for (const [r, c] of T.spots(L, S.occ, i, k)) {
    S.rot[i] = k; T.putIn(i, r, c, k);
    if (T.solveSack(L, { occ0: S.occ, cap: 1 }).count === 0) { found = true; break; }
    T.takeOut(i, true);
  }
  ok(found, 'some spots leave no perfect pack (the solver says so)');
  T.emptySack();
}

// ---- the players. A minute of play is about 40 drags and taps (a drag takes a second or two).
const MINUTE = 40;
for (const [i, lv] of T.LEVELS.entries()) {
  const L = T.parseLevel(lv.map), rnd = T.mulberry32(1234 + i), acts = [];
  for (let k = 0; k < 40; k++) { const m = T.mashSack(L, rnd, 6000); acts.push(m.acts < 0 ? 6000 : m.acts); }
  acts.sort((a, b) => a - b);
  const quick = acts.filter(a => a <= MINUTE).length / acts.length, med = acts[acts.length >> 1];
  if (verbose) console.log(`     masher ${i + 1}: median ${med}, within a minute ${Math.round(quick * 100)}%`);
  if (i === 0) ok(med >= 2 * MINUTE, `${i + 1} ${lv.name}: the masher needs a couple of minutes on the first sack (median ${med} drags)`);
  else ok(med >= 5 * MINUTE && quick <= 0.1, `${i + 1} ${lv.name}: the masher rarely packs it within a minute (${Math.round(quick * 100)}%, median ${med} drags)`);
  T.loadLevel(i);
  const g1 = T.greedySack(L, S.order, S.rot), g2 = T.greedySack(L, S.order, S.rot, true);
  if (i >= 1) ok(!g1 && !g2, `${i + 1} ${lv.name}: first-fit packing (in bench order, or biggest first) gets stuck`);
}
{
  // a whole game of mashing: sack after sack, at most a minute each... it must not get through
  let total = 0; const rnd = T.mulberry32(77);
  for (const lv of T.LEVELS) { const m = T.mashSack(T.parseLevel(lv.map), rnd, 20000); total += m.acts < 0 ? 20000 : m.acts; }
  ok(total > 30 * MINUTE, `mashing through all six sacks takes over half an hour (${Math.round(total / MINUTE)} min)`);
}

console.log(`${n - fails}/${n} passed${fails ? `, ${fails} FAILED` : ''}`);
process.exit(fails ? 1 : 0);
