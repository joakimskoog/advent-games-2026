// Rules and data tests (Node, no browser): the 2048 rules, spawning, game over, the ladder, and the release build.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const load = (file, extra = {}) => { const ctx = { module: { exports: {} }, ...extra }; vm.runInNewContext(readFileSync(new URL(file, import.meta.url), 'utf8'), ctx); return ctx; };
const Logic = load('../src/02_logic.js').module.exports;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const row = (r, rest = 0) => [...r, ...new Array(12).fill(rest)];

// sliding and merging in each direction
eq(Logic.move(row([0, 0, 0, 1]), 'left').grid.slice(0, 4), [1, 0, 0, 0], 'slide left');
eq(Logic.move(row([1, 0, 0, 0]), 'right').grid.slice(0, 4), [0, 0, 0, 1], 'slide right');
eq(Logic.move(row([1, 1, 0, 0]), 'left').grid.slice(0, 4), [2, 0, 0, 0], 'pair merges');
eq(Logic.move(row([1, 1, 1, 1]), 'left').grid.slice(0, 4), [2, 2, 0, 0], 'four equal -> two merges, never a chain');
eq(Logic.move(row([1, 1, 2, 0]), 'left').grid.slice(0, 4), [2, 2, 0, 0], 'a merged tile does not merge again in the same move');
eq(Logic.move(row([2, 1, 1, 0]), 'left').grid.slice(0, 4), [2, 2, 0, 0], 'merge after a blocker');
eq(Logic.move(row([1, 1, 1, 0]), 'right').grid.slice(0, 4), [0, 0, 1, 2], 'right merges from the right edge first');
eq(Logic.move(row([1, 1, 1, 0]), 'left').grid.slice(0, 4), [2, 1, 0, 0], 'left merges from the left edge first');
eq(Logic.move(row([1, 0, 1, 2]), 'left').grid.slice(0, 4), [2, 2, 0, 0], 'gaps close before merging');
{
  const g = new Array(16).fill(0); g[0] = 3; g[4] = 3; g[12] = 1;
  const up = Logic.move(g, 'up').grid; eq([up[0], up[4], up[8], up[12]], [4, 1, 0, 0], 'up merges in a column');
  const dn = Logic.move(g, 'down').grid; eq([dn[0], dn[4], dn[8], dn[12]], [0, 0, 4, 1], 'down merges toward the bottom');
}
// score, changed flag, move records
{
  const r = Logic.move(row([1, 1, 2, 2]), 'left');
  eq(r.gained, 4 + 8, 'score adds the value of each new tile');
  eq(r.merges, [{ at: 0, tier: 2 }, { at: 1, tier: 3 }], 'merge records');
  ok(r.moves.length === 4 && r.moves.filter(m => m.merge).length === 2, 'every tile has a move record');
  ok(Logic.move(row([1, 2, 3, 4]), 'left').changed === false, 'a move that changes nothing is not a move');
  ok(Logic.move(row([1, 2, 3, 4]), 'right').changed === false, 'a full row of distinct tiles cannot move right');
  ok(Logic.move(row([0, 2, 3, 4]), 'left').changed === true, 'sliding without merging is a move');
  const s = Logic.move([10, 10, ...new Array(14).fill(0)], 'left'); eq([s.grid[0], s.gained], [11, 2048], 'two Santa Hats make the Christmas Star (2048)');
}
// spawning
{
  let r = 1; const rng = () => (r = (r * 16807) % 2147483647) / 2147483647;
  let twos = 0, fours = 0, bad = 0;
  for (let i = 0; i < 4000; i++) {
    const g = row([1, 2, 3, 4], 0); const s = Logic.spawn(g, rng);
    if (!s || s.idx < 4 || g[s.idx] !== s.tier) bad++;
    if (s.tier === 1) twos++; else if (s.tier === 2) fours++; else bad++;
  }
  ok(bad === 0, 'every spawn is a 2 or a 4 in an empty cell');
  ok(fours / 4000 > .07 && fours / 4000 < .13, `about 10% of spawns are 4s (${(fours / 40).toFixed(1)}%)`);
  const full = Array.from({ length: 16 }, (_, i) => (i % 2) + 1); ok(Logic.spawn(full, rng) === null, 'no spawn on a full board');
}
// the skew toward the player: noticeable, but you can still lose
{
  let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647, runs = 6000;
  const share = (board, a, f) => { let n = 0; for (let i = 0; i < runs; i++) { const g = board.slice(); if (f(Logic.spawn(g, rng, a), g)) n++; } return n / runs; };
  // one empty cell (15) whose neighbours are a 4 and an 8: a 2 there ends the game, a 4 keeps it going
  const last = [1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2, 2, 1, 3, 0]; last[11] = 2; last[14] = 3;
  const fairFour = share(last, Logic.FAIR, s => s.tier === 2), skewFour = share(last, Logic.ASSIST, s => s.tier === 2);
  ok(fairFour > .07 && fairFour < .13, `fair: the last cell gets a 4 about 10% of the time (${(fairFour * 100).toFixed(1)}%)`);
  ok(skewFour > .5 && skewFour < .75, `skewed: the last cell usually gets the tile that keeps a move open (${(skewFour * 100).toFixed(1)}%)`);
  ok(1 - skewFour > .25, `skewed: the last cell can still end the game (${((1 - skewFour) * 100).toFixed(1)}%)`);
  // two empty cells, one beside a 2: a new 2 lands beside its match a bit more often than half the time
  const pair = [3, 4, 3, 4, 4, 3, 4, 3, 3, 4, 3, 4, 1, 0, 4, 0];
  const beside = share(pair, Logic.ASSIST, s => s.tier === 1 && s.idx === 13) / share(pair, Logic.ASSIST, s => s.tier === 1);
  ok(beside > .56 && beside < .72, `skewed: a new 2 lands beside a 2 more often, not always (${(beside * 100).toFixed(1)}% vs 50% fair)`);
  // a crowded board (3 empty cells) gets fewer 4s
  const crowded = [1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2, 2, 0, 0, 0], cf = share(crowded, Logic.ASSIST, s => s.tier === 2);
  ok(cf > .025 && cf < .085, `skewed: a crowded board gets about 5% 4s (${(cf * 100).toFixed(1)}%)`);
  ok(share(new Array(16).fill(0), Logic.ASSIST, (s, g) => g.filter(Boolean).length === 1 && g[s.idx] === s.tier) === 1, 'a spawn always fills exactly one empty cell');
}
// game over
{
  const stuck = [1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2, 2, 1, 2, 1];
  ok(!Logic.canMove(stuck), 'checkerboard is game over');
  const h = stuck.slice(); h[15] = 2; ok(Logic.canMove(h), 'a horizontal pair keeps the game going');
  const v = stuck.slice(); v[0] = 2; ok(Logic.canMove(v), 'a vertical pair keeps the game going');
  const e = stuck.slice(); e[7] = 0; ok(Logic.canMove(e), 'an empty cell keeps the game going');
  for (const d of Logic.DIRS) ok(!Logic.move(stuck, d).changed, `game over board cannot move ${d}`);
}
// the ladder and the builds
{
  const src = readFileSync(new URL('../src/04_art.js', import.meta.url), 'utf8');
  const names = [...src.matchAll(/name: '([^']+)'/g)].map(m => m[1]);
  eq(names, ['Snowflake', 'Candy Cane', 'Mitten', 'Bell', 'Gingerbread Man', 'Ornament', 'Stocking', 'Present', 'Reindeer', 'Santa Hat', 'Christmas Star'], 'the 11-step Christmas ladder');
  const bgs = [...src.matchAll(/bg: '(#[0-9a-f]{6})'/g)].map(m => m[1]); ok(new Set(bgs).size === 11, 'every treasure has its own tile colour');
  const rel = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), dev = readFileSync(new URL('../dev.html', import.meta.url), 'utf8');
  ok(rel.includes('<title>Day 6: Mergy Christmas</title>'), 'page title');
  ok(rel.includes('const DEV = false;') && !rel.includes('devHook = ') && dev.includes('devHook = '), 'release has no dev links, dev.html has them');
  const markup = rel.replace(/<script>[\s\S]*<\/script>/, '');
  ok(!/<(script|link|img)[^>]+(src|href)=["'](?!data:)/i.test(markup), 'no external scripts, styles or images');
}
console.log(`${n - fails}/${n} checks passed`);
if (fails) process.exit(1);
