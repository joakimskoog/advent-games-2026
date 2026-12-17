// Data and rules tests (Node, no browser): the levels (well formed, closed, each one's par is the solver's fewest moves,
// every snowman, snow patch and inner board in the later levels matters), the sliding and pushing rules case by case,
// moves, undo and restart, stars, hints, and players. The exploit players come first because they are what a lazy player
// tries: mashing random arrows, and mashing while checking with a hint and undoing out of every dead end. Neither may get past the
// first few levels quickly; hints can carry you, but slowly. Loads the DOM-free sources (core, logic) into one sandbox.
// Usage: node tools/test.mjs [--verbose]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const verbose = process.argv.includes('--verbose');
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_logic.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { S, LEVELS, PAL, ICE, WALL, SNOWMAN, SNOW, parseLevel, step, solve, reach, isWon, stateKey, starsFor, twoStarMoves, loadLevel, doMove, undo, restart, hint, mashLevel, HINT_COOLDOWN, mulberry32 };`, ctx);
const T = ctx.T, S = T.S;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };
const U = 0, Rt = 1, D = 2, Lf = 3;

// ---- data
ok(Object.keys(T.PAL).every(k => /^#[0-9a-f]{6}$/.test(T.PAL[k])), 'palette entries are #rrggbb');
ok(T.LEVELS.length === 12, `twelve levels (${T.LEVELS.length})`);
ok(new Set(T.LEVELS.map(l => l.name)).size === T.LEVELS.length, 'level names are all different');
for (const [i, lv] of T.LEVELS.entries()) {
  const L = T.parseLevel(lv.map), tag = `${i + 1} ${lv.name}`;
  const chars = lv.map.join('');
  ok(/^[# .S:*G$@+;]+$/.test(chars), `${tag}: only known map characters`);
  ok((chars.match(/[@+;]/g) || []).length === 1, `${tag}: exactly one elf`);
  ok(L.boxes.length >= 1 && L.boxes.length === L.stars.length, `${tag}: as many presents as stars (${L.boxes.length})`);
  ok(L.boxes.every(b => !L.star[b]), `${tag}: no present starts on its star`);
  ok(L.w <= 9 && L.h <= 9, `${tag}: fits the 9x9 rink area (${L.w}x${L.h})`);
  let closed = true; for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) if (L.cell[y * L.w + x] !== T.WALL && (x === 0 || y === 0 || x === L.w - 1 || y === L.h - 1)) closed = false;
  ok(closed, `${tag}: the rink is closed (no ice on the edge of the map)`);
  ok(L.stars.every(i => L.cell[i] === T.ICE), `${tag}: stars are on plain ice`);
  const s = T.solve(L);
  ok(s && s.len === lv.par, `${tag}: par ${lv.par} is the fewest moves (${s ? s.len : 'unsolvable'})`);
  if (i >= 4) {
    // every piece earns its place: turning any snowman, snow patch or inner board into ice changes the answer
    let idle = [];
    for (let y = 1; y < L.h - 1; y++) for (let x = 1; x < L.w - 1; x++) {
      if (!'#S:'.includes(lv.map[y][x])) continue;
      const m2 = lv.map.map((r, j) => j === y ? r.slice(0, x) + '.' + r.slice(x + 1) : r), s2 = T.solve(T.parseLevel(m2));
      if (s2 && s2.len === s.len) idle.push(`${lv.map[y][x]}@${x},${y}`);
    }
    ok(idle.length === 0, `${tag}: every snowman, snow patch and inner board matters${idle.length ? ' (idle: ' + idle.join(' ') + ')' : ''}`);
  }
}
const gifts = T.LEVELS.map(l => T.parseLevel(l.map).boxes.length);
ok(gifts.every((g, i) => i === 0 || g >= gifts[i - 1]), `presents per level never go down (${gifts.join(' ')})`);
const pars = T.LEVELS.map(l => l.par);
ok(pars[0] <= 5 && pars[pars.length - 1] >= 40 && pars.every((p, i) => i < 2 || p >= pars[i - 2]), `pars climb (${pars.join(' ')})`);
ok(T.LEVELS.slice(0, 3).every(l => l.tip), 'the first three levels each teach something (a tip)');
ok(T.parseLevel(T.LEVELS[1].map).cell.some(c => c === T.SNOW) && !T.parseLevel(T.LEVELS[0].map).cell.some(c => c === T.SNOW || c === T.SNOWMAN), 'level 1 is plain ice; level 2 brings the snow patch');
ok(T.parseLevel(T.LEVELS[2].map).cell.some(c => c === T.SNOWMAN) && !T.parseLevel(T.LEVELS[1].map).cell.some(c => c === T.SNOWMAN), 'level 3 brings the snowman');
const maxStates = Math.max(...T.LEVELS.map(l => T.reach(T.parseLevel(l.map)).count));
ok(maxStates < 2e4, `every level is small enough to solve instantly in the browser (most reachable positions ${maxStates})`);

// ---- the rules, case by case. Maps are small rinks; a helper runs one move from the map's start.
const one = (rows, d) => { const L = T.parseLevel(rows); return { L, r: T.step(L, { elf: L.elf, boxes: L.boxes.slice() }, d) }; };
const at = (L, i) => [i % L.w, (i / L.w) | 0].join(',');
{
  let { L, r } = one(['#######', '#@....#', '#######'], Rt);
  ok(at(L, r.elf) === '5,1' && r.stop === 'wall' && !r.pushed, 'the elf slides until the boards stop it');
  ({ L, r } = one(['#######', '#@..:.#', '#######'], Rt));
  ok(at(L, r.elf) === '4,1' && r.stop === 'snow', 'the elf stops ON a snow patch');
  ({ L, r } = one(['#######', '#@..S.#', '#######'], Rt));
  ok(at(L, r.elf) === '3,1' && r.stop === 'snowman', 'the elf stops in front of a snowman');
  ({ L, r } = one(['########', '#@.G...#', '########'], Rt));
  ok(at(L, r.elf) === '2,1' && r.pushed && at(L, r.pushed.to) === '6,1' && r.stop === 'gift', 'sliding into a present stops the elf in front of it and sends it on to the boards');
  ({ L, r } = one(['########', '#@G.:..#', '########'], Rt));
  ok(at(L, r.elf) === '1,1' && r.pushed && at(L, r.pushed.to) === '4,1', 'a present right beside the elf is pushed without the elf moving, and a snow patch catches it');
  ({ L, r } = one(['########', '#@.G.GS#', '########'], Rt));
  ok(r.pushed && at(L, r.pushed.to) === '4,1', 'a present stops against another present');
  ({ L, r } = one(['######', '#@.GS#', '######'], Rt));
  ok(at(L, r.elf) === '2,1' && !r.pushed && r.bumped === 0, 'a stuck present does not move; the elf just bumps it');
  ({ L, r } = one(['#####', '#@GS#', '#####'], Rt));
  ok(r === null, 'no move at all when nothing can move');
  ({ L, r } = one(['#######', '#.@*..#', '#######'], Rt));
  ok(at(L, r.elf) === '5,1', 'a star does not stop anything: the elf slides over it');
  ({ L, r } = one(['########', '#@G*...#', '########'], Rt));
  ok(at(L, r.pushed.to) === '6,1' && !T.isWon(L, [r.pushed.to]), 'a present slides over a star unless something stops it there');
  ({ L, r } = one(['######', '#@G*#', '######'], Rt));
  ok(at(L, r.pushed.to) === '3,1' && T.isWon(L, r.boxes), 'a present stopped on its star delivers it');
  ({ L, r } = one(['#####', '#;..#', '#####'], Rt));
  ok(at(L, r.elf) === '3,1', 'the elf can leave a snow patch it stands on');
  ({ L, r } = one(['#####', '#.@.#', '#...#', '#####'], U));
  ok(r === null, 'sliding into the boards right away is no move');
  // keys are order-free for presents
  ok(T.stateKey(5, [9, 3]) === T.stateKey(5, [3, 9]) && T.stateKey(5, [9, 3]) !== T.stateKey(6, [9, 3]), 'state keys ignore the presents\' order but not the elf');
}

// ---- a game in progress: moves, undo, restart, winning
T.loadLevel(0);
ok(S.moves === 0 && !S.won && S.hist.length === 0, 'a loaded level starts at 0 moves');
const sol0 = T.solve(S.L).path;
T.doMove(sol0[0]); T.doMove(sol0[1]);
ok(S.moves === 2, 'each move counts');
T.undo(); ok(S.moves === 1, 'undo takes a move back off the count');
T.doMove(Lf); T.doMove(Lf); const mv = S.moves; T.restart();
ok(S.moves === 0 && S.elf === S.L.elf && mv > 0, 'restart puts everything back');
T.S.ev.length = 0;
for (const d of sol0) T.doMove(d);
ok(S.won && S.ev.some(e => e.k === 'won') && S.moves === T.LEVELS[0].par, 'playing the answer delivers the level at par');
ok(T.doMove(sol0[0]) === null, 'no moves after the level is won');
T.undo(); ok(!S.won, 'undo after a win takes it back');

// ---- stars
ok(T.starsFor(10, 10, false) === 3 && T.starsFor(10, 9, false) === 3, 'three stars at (or under) par');
ok(T.starsFor(10, 13, false) === 2 && T.starsFor(10, T.twoStarMoves(10), false) === 2 && T.starsFor(10, T.twoStarMoves(10) + 1, false) === 1, `two stars up to ${T.twoStarMoves(10)} moves on par 10, then one`);
ok(T.starsFor(4, 6, false) === 2, 'two stars allow at least two extra moves on short levels');
ok(T.starsFor(10, 10, true) === 2, 'a hint caps a level at two stars');
ok(T.starsFor(10, null, false) === 0, 'no stars for a level not delivered');

// ---- hints: following them always delivers at par (and marks the level hinted); when stuck they say so
for (const [i, lv] of T.LEVELS.entries()) {
  T.loadLevel(i); let k = 0;
  while (!S.won && k++ < 200) { const d = T.hint(); if (d == null || d < 0) break; T.doMove(d); }
  ok(S.won && S.moves === lv.par && S.hinted, `${i + 1}: following hints delivers it in par (${S.moves}) and counts as hinted`);
}
{
  // a position that can't be won: the hint is -1 (undo)
  const L = T.parseLevel(['######', '#@..G#', '#...*#', '######']);
  ok(T.solve(L) === null, 'a present in a corner off its star cannot be delivered');
}

// ---- players. The masher presses random arrows (never undoes). It should solve the tutorial levels now and then, the rest
// almost never in a minute of mashing (300 presses).
const rnd = T.mulberry32(17);
const mashRate = (lv, presses, runs = 300) => { const L = T.parseLevel(lv.map); let k = 0; for (let i = 0; i < runs; i++) if (T.mashLevel(L, rnd, presses) > 0) k++; return k / runs; };
const rates = T.LEVELS.map(lv => mashRate(lv, 300));
console.log('Masher, 300 presses: ' + rates.map((r, i) => `${i + 1}:${(r * 100).toFixed(0)}%`).join(' '));
ok(rates.slice(4).every(r => r < 0.03), 'mashing for a minute almost never solves level 5 or later (under 3%)');
ok(rates.slice(1, 4).every(r => r < 0.15), 'mashing rarely solves levels 2 to 4 (under 15%)');
// a mashing session: 8 presses a second for a minute, level after level from the first
{
  let worst = 0;
  for (let run = 0; run < 100; run++) {
    let left = 480, lvl = 0;
    while (left > 0 && lvl < T.LEVELS.length) { const used = T.mashLevel(T.parseLevel(T.LEVELS[lvl].map), rnd, left); if (used < 0) break; left -= used; lvl++; }
    worst = Math.max(worst, lvl);
  }
  ok(worst <= 4, `a minute of mashing from the start never gets past level 4 (furthest: ${worst} levels in 100 tries)`);
}
// the mash-and-undo player: random arrows, undoing out of every position that can't be won (as if it asked for a hint after
// every move and never counted those presses). It always gets there eventually, but it takes hundreds of presses from level 5 on.
{
  const mashUndo = (L, rr, cap = 30000) => {
    const dead = new Map(); let s = { elf: L.elf, boxes: L.boxes.slice() }, presses = 0;
    while (presses < cap) {
      presses++; const x = T.step(L, s, Math.floor(rr() * 4)); if (!x) continue;
      const ns = { elf: x.elf, boxes: x.boxes }; if (T.isWon(L, ns.boxes)) return presses;
      const k = T.stateKey(ns.elf, ns.boxes); if (!dead.has(k)) dead.set(k, T.solve(L, ns) === null);
      if (dead.get(k)) presses++; else s = ns;
    }
    return cap;
  };
  const med = T.LEVELS.map(lv => { const L = T.parseLevel(lv.map), a = []; for (let i = 0; i < 41; i++) a.push(mashUndo(L, rnd)); a.sort((p, q) => p - q); return a[20]; });
  console.log('Mash and undo when stuck, median presses: ' + med.map((m, i) => `${i + 1}:${m}`).join(' '));
  ok(med.slice(4).every(m => m >= 150), 'mashing with undo needs 150+ presses (about a minute) for each level from 5 on');
  const total = med.reduce((a, b) => a + b, 0);
  ok(total >= 4000, `mashing with undo needs thousands of presses for the whole game (median total ${total}, about ${Math.round(total / 4 / 60)} minutes at 4 a second)`);
}
// hint spam: hints come every HINT_COOLDOWN seconds, so following them through every level takes a long time
{
  const minutes = T.LEVELS.reduce((a, lv) => a + (lv.par - 1) * T.HINT_COOLDOWN, 0) / 60;
  ok(minutes >= 30, `playing only by hints takes over half an hour (${minutes.toFixed(0)} minutes of cooldowns)`);
}

console.log(`${n - fails}/${n} checks passed`);
process.exit(fails ? 1 : 0);
