// Data and rules tests (Node, no browser): the deck, flip rules, misses and the third-tap skip, moves, the win,
// mashing that can't break the board, and whole rounds played by bots to keep the star thresholds honest:
// a player who remembers every card gets 3 stars nearly always, one with a short memory mostly 2, and blind tapping
// or mashing almost never more than 1 (the lazy players are the ones the user tries first).
// Loads the DOM-free sources (core, logic) into one sandbox.   Usage: node tools/test.mjs [--verbose]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const verbose = process.argv.includes('--verbose');
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_logic.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { B, ICONS, NAMES, COLS, ROWS, NPAIRS, STARS, deal, flip, hideOpen, starsFor, makeBot, botStep, botGame, PAL, C };`, ctx);
const T = ctx.T, B = T.B;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };

// ---- data
ok(T.ICONS.length === 8 && T.COLS * T.ROWS === T.ICONS.length * 2, '8 icons fill a 4x4 board in pairs');
ok(T.ICONS.every(k => T.NAMES[k]), 'every icon has a name');
ok(Object.keys(T.PAL).every(k => /^#[0-9a-f]{6}$/.test(T.PAL[k])), 'palette entries are #rrggbb');
const panels = ['pGreen', 'pNavy', 'pSky', 'pTeal', 'pPink', 'pCoral', 'pLav', 'pButter'].map(k => T.PAL[k]);
ok(new Set(panels).size === 8, 'eight distinct card panel colours');
ok(T.STARS.three < T.STARS.two, 'star thresholds are ordered');

// ---- the deal
T.deal(1);
const counts = {}; for (const c of B.cards) counts[c.icon] = (counts[c.icon] || 0) + 1;
ok(B.cards.length === 16 && T.ICONS.every(k => counts[k] === 2), 'a deal has every icon exactly twice');
ok(B.cards.every(c => !c.up && !c.matched) && B.moves === 0 && B.pairs === 0, 'a deal starts face down with no moves');
const lay1 = B.cards.map(c => c.icon).join(); T.deal(1); ok(B.cards.map(c => c.icon).join() === lay1, 'the same seed deals the same board');
const lays = new Set(); for (let s = 1; s <= 50; s++) { T.deal(s); lays.add(B.cards.map(c => c.icon).join()); }
ok(lays.size === 50, 'fifty seeds deal fifty different boards');
// no icon sits in the same cell too often across seeds (a fair shuffle)
const cellHits = {}; for (let s = 1; s <= 4000; s++) { T.deal(s); const c = B.cards[0].icon; cellHits[c] = (cellHits[c] || 0) + 1; }
ok(Object.values(cellHits).every(v => v > 4000 / 8 * 0.8 && v < 4000 / 8 * 1.2), 'the first cell gets every icon about equally often ' + JSON.stringify(cellHits));

// ---- flip rules
T.deal(3);
const find = (icon, not = -1) => B.cards.find(c => c.icon === icon && c.i !== not).i;
const a = find('bell'), a2 = find('bell', a), b = find('star');
ok(T.flip(a) === null && B.cards[a].up && B.open.length === 1, 'the first flip turns a card up');
ok(T.flip(a) === 'up' && B.moves === 0, 'tapping the open card again does nothing');
ok(T.flip(b) === null && B.moves === 1 && B.open.length === 2 && B.misses === 1 && B.streak === 0, 'a second, different card is a miss and a move');
ok(B.ev.some(e => e.k === 'miss'), 'a miss is an event');
ok(T.hideOpen() && !B.cards[a].up && !B.cards[b].up && B.open.length === 0, 'the miss turns back');
ok(T.flip(a) === null && T.flip(a2) === null && B.cards[a].matched && B.cards[a2].matched && B.pairs === 1 && B.moves === 2, 'two bells match');
ok(B.open.length === 0 && B.streak === 1, 'a match closes the turn and starts a streak');
ok(T.flip(a) === 'matched' && B.moves === 2, 'matched cards cannot be flipped');
// the third tap during a miss's beat turns it back and flips the new card
const s1 = find('star'), m1 = find('mitten'), c1 = find('cane');
T.flip(s1); T.flip(m1); ok(B.open.length === 2, 'a second miss is showing');
ok(T.flip(c1) === null && !B.cards[s1].up && !B.cards[m1].up && B.cards[c1].up && B.open.length === 1 && B.open[0] === c1, 'a third tap turns the miss back at once and flips the new card');
ok(B.moves === 3, 'the third tap starts a new move, it does not count one');
// tapping one of the shown miss cards during the beat re-opens just that card
T.flip(m1); ok(B.open.length === 2, 'miss showing');
ok(T.flip(m1) === null && B.open.length === 1 && B.open[0] === m1 && B.cards[m1].up, 'tapping a shown miss card turns the pair back and opens that card alone');
// finishing the board
T.deal(4);
for (const k of T.ICONS) { const x = find(k), y = find(k, x); T.flip(x); T.flip(y); }
ok(B.done && B.pairs === 8 && B.moves === 8 && B.ev.some(e => e.k === 'win'), 'eight matches win in eight moves');
ok(B.bestStreak === 8 && T.starsFor(B.moves) === 3, 'a perfect round is an 8 streak and 3 stars');
ok(T.flip(0) === 'done', 'nothing flips after the win');
ok(B.order.length === 8 && new Set(B.order).size === 8, 'the match order lists every icon once');

// ---- mashing can't break the board
let broken = 0;
for (let s = 1; s <= 300; s++) {
  T.deal(s); const r = T.makeBot('masher', s);
  let moves = 0, last = 0;
  for (let t = 0; t < 4000 && !B.done; t++) {
    T.botStep(r); if (Math.random() < 0.3) T.hideOpen();
    const up = B.cards.filter(c => c.up && !c.matched).length, mt = B.cards.filter(c => c.matched).length;
    if (B.open.length > 2 || up !== B.open.length || mt !== B.pairs * 2 || B.moves < last || B.moves > last + 1) broken++;
    last = B.moves; moves = B.moves;
  }
  if (!B.done) broken++;
}
ok(broken === 0, `300 mashed rounds keep the board consistent and all finish (${broken} broken)`);

// ---- the star thresholds against players (500 seeds each)
const N = 500, runs = {};
for (const [name, kind, mem] of [['perfect memory', 'perfect'], ['remembers 6', 'goldfish', 6], ['remembers 4', 'goldfish', 4], ['remembers 2', 'goldfish', 2], ['blind tapping', 'random'], ['mashing', 'masher']]) {
  const res = []; for (let s = 1; s <= N; s++) res.push(T.botGame(kind, s, mem));
  const mv = res.map(r => r.moves).sort((x, y) => x - y), st = [0, 0, 0, 0]; for (const r of res) st[r.stars]++;
  runs[name] = { avg: mv.reduce((x, y) => x + y, 0) / N, med: mv[N >> 1], min: mv[0], max: mv[N - 1], s3: st[3] / N, s2: st[2] / N, s1: st[1] / N };
}
console.log('Players over ' + N + ' rounds (moves avg / median / min-max; share of 3, 2, 1 stars):');
for (const [k, r] of Object.entries(runs)) console.log(`  ${k.padEnd(15)} ${r.avg.toFixed(1).padStart(5)} / ${String(r.med).padStart(3)} / ${r.min}-${r.max}   3★ ${(r.s3 * 100).toFixed(0).padStart(3)}%  2★ ${(r.s2 * 100).toFixed(0).padStart(3)}%  1★ ${(r.s1 * 100).toFixed(0).padStart(3)}%`);
const P = runs['perfect memory'], G6 = runs['remembers 6'], G4 = runs['remembers 4'], R = runs['blind tapping'], M = runs['mashing'];
ok(P.s3 >= 0.9, `perfect memory gets 3 stars at least 90% of the time (${(P.s3 * 100).toFixed(0)}%)`);
ok(P.avg < 15, `perfect memory averages under 15 moves (${P.avg.toFixed(1)})`);
ok(G6.s3 + G6.s2 >= 0.75 && G6.s3 < P.s3, `a good memory (last 6 cards) gets 2+ stars most rounds, 3 less often than perfect (${((G6.s3 + G6.s2) * 100).toFixed(0)}%, 3★ ${(G6.s3 * 100).toFixed(0)}%)`);
ok(G4.s3 < 0.4 && G4.s2 + G4.s3 > 0.25, `a short memory (last 4 cards) mostly earns 1-2 stars (3★ ${(G4.s3 * 100).toFixed(0)}%)`);
ok(R.s3 < 0.01 && R.s2 < 0.03, `blind tapping (no memory) almost never earns 2 or 3 stars (${(R.s3 * 100).toFixed(1)}% / ${(R.s2 * 100).toFixed(1)}%)`);
ok(M.s3 < 0.01 && M.s2 < 0.03, `mashing almost never earns 2 or 3 stars (${(M.s3 * 100).toFixed(1)}% / ${(M.s2 * 100).toFixed(1)}%)`);
ok(P.avg < G6.avg && G6.avg < G4.avg && G4.avg < R.avg, 'more memory always means fewer moves');

console.log(fails ? `${fails}/${n} FAILED` : `all ${n} tests passed`);
process.exit(fails ? 1 : 0);
