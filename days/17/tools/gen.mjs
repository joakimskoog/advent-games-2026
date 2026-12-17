// Level generator (a design aid, not part of the game): random rinks, solved breadth-first, scored for how interesting
// they are, the best printed as maps to paste into LEVELS. A level scores well when its fewest-moves answer is long for its
// size, every snowman, snow patch and inner board matters (removing it changes the answer), random mashing rarely
// solves it, and its presents get pushed more than once.
// Usage: node tools/gen.mjs w h gifts walls snowmen snow [minLen maxLen] [--n tries] [--top k] [--seed s]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = { Math, console }; vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('../src/02_logic.js', import.meta.url), 'utf8') + ';globalThis.T = { parseLevel, solve, step, reach, mashLevel, isWon };', ctx);
const T = ctx.T;
const a = process.argv.slice(2), flag = (k, d) => a.includes(k) ? +a[a.indexOf(k) + 1] : d;
const pos = a.filter((v, i) => !v.startsWith('--') && !(i > 0 && a[i - 1].startsWith('--'))).map(Number);
const [W, H, NG, NW, NS, NP, minL = 8, maxL = 60] = pos;
const tries = flag('--n', 20000), top = flag('--top', 6);
let seed = flag('--seed', Date.now() % 1e9);
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = arr => arr.splice(Math.floor(rnd() * arr.length), 1)[0];

function make() {
  const w = W + 2, h = H + 2, g = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => x === 0 || y === 0 || x === w - 1 || y === h - 1 ? '#' : '.'));
  const free = []; for (let y = 1; y <= H; y++) for (let x = 1; x <= W; x++) free.push([x, y]);
  const put = (n, ch) => { for (let i = 0; i < n; i++) { const [x, y] = pick(free); g[y][x] = ch; } };
  put(NW, '#'); put(NS, 'S'); put(NP, ':'); put(NG, '*'); put(NG, 'G'); put(1, '@');
  return g.map(r => r.join(''));
}
const mrnd = (() => { let s = 99; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
function mashRate(L, n = 150, moves = 300) { let k = 0; for (let i = 0; i < n; i++) if (T.mashLevel(L, mrnd, moves) > 0) k++; return k / n; }
function pushes(L, path) {
  let s = { elf: L.elf, boxes: L.boxes.slice() }, p = 0, moved = new Set();
  for (const d of path) { const r = T.step(L, s, d); if (r.pushed) { p++; moved.add(r.pushed.idx); } s = { elf: r.elf, boxes: r.boxes }; }
  return { p, all: moved.size === L.boxes.length };
}
// how many pieces don't matter: removing a snowman, snow patch or inner board (turning it to ice) leaves the answer as long
function useless(rows, len) {
  let n = 0;
  for (let y = 1; y < rows.length - 1; y++) for (let x = 1; x < rows[0].length - 1; x++) {
    if (!'#S:'.includes(rows[y][x])) continue;
    const r2 = rows.map((r, j) => j === y ? r.slice(0, x) + '.' + r.slice(x + 1) : r), s = T.solve(T.parseLevel(r2), null, 4e5);
    if (s && s.len === len) n++;
  }
  return n;
}
function evaluate(rows) {
  const L = T.parseLevel(rows); if (L.elf < 0 || L.boxes.length !== NG || L.stars.length !== NG) return null;
  const s = T.solve(L, null, 6e5);
  if (!s || s.len < 1 || s.len > maxL) return null;
  const pu = pushes(L, s.path); if (!pu.all) return null;
  const u = useless(rows, s.len), m = mashRate(L);
  const pieces = rows.join('').split('').filter((c, i) => '#S:'.includes(c)).length;
  const score = s.len * 1.0 - u * 3 - m * 30 + pu.p * 0.5 - (NW + NS + NP) * 0.3;
  return { rows, len: s.len, path: s.path, push: pu.p, u, m, score, ok: s.len >= minL && pu.p >= NG + 1 };
}
// one random change: swap two inner cells (moves a piece), keeping the counts of everything
function mutate(rows) {
  const g = rows.map(r => r.split('')), cells = [];
  for (let y = 1; y < g.length - 1; y++) for (let x = 1; x < g[0].length - 1; x++) cells.push([x, y]);
  for (let k = 0; k < 20; k++) {
    const [ax, ay] = cells[Math.floor(rnd() * cells.length)], [bx, by] = cells[Math.floor(rnd() * cells.length)];
    if (g[ay][ax] === g[by][bx]) continue;
    [g[ay][ax], g[by][bx]] = [g[by][bx], g[ay][ax]]; break;
  }
  return g.map(r => r.join(''));
}
const found = [], seenMaps = new Set(), climb = flag('--climb', 0), climbing = climb > 0;
const t0 = Date.now();
for (let i = 0; i < tries; i++) {
  const rows = make(), key = rows.join('/'); if (seenMaps.has(key)) continue; seenMaps.add(key);
  const L = T.parseLevel(rows), s = T.solve(L, null, 6e5);
  if (climbing) { if (s && s.len <= maxL) found.push({ rows, len: s.len, score: s.len }); continue; }   // seeds for the climb: longest first
  if (!s || s.len < minL || s.len > maxL) continue;
  const pu = pushes(L, s.path); if (!pu.all || pu.p < NG + 1) continue;
  const u = useless(rows, s.len);
  const m = mashRate(L);
  const score = s.len * 1.0 - u * 3 - m * 30 + pu.p * 0.5 - (NW + NS + NP) * 0.3;
  found.push({ rows, len: s.len, path: s.path, push: pu.p, u, m, score });
}
found.sort((p, q) => q.score - p.score);
if (climbing) {
  // hill-climb from the best few: accept a change that scores at least as well
  const seeds = found.slice(0, 8), out = [];
  for (const f0 of seeds) {
    let cur = evaluate(f0.rows) || { score: -1e9, rows: f0.rows };
    for (let i = 0; i < climb; i++) { const e = evaluate(mutate(cur.rows)); if (e && e.score >= cur.score) cur = e; }
    if (cur.ok) out.push(cur);
  }
  found.length = 0; found.push(...out); found.sort((p, q) => q.score - p.score);
}
console.log(`${W}x${H} gifts ${NG} walls ${NW} snowmen ${NS} snow ${NP}: ${found.length} kept of ${tries} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
for (const f of found.slice(0, top)) {
  const R = T.reach(T.parseLevel(f.rows));
  console.log(`\nlen ${f.len}  pushes ${f.push}  useless ${f.u}  mash ${(f.m * 100).toFixed(0)}%  states ${R.count}  score ${f.score.toFixed(1)}  path ${f.path.map(d => 'URDL'[d]).join('')}`);
  console.log(f.rows.map(r => '  ' + r).join('\n'));
  console.log('  ' + JSON.stringify(f.rows));
}
