// Level generator: cuts a sack shape into random presents, then scores each cut and prints the best as maps.
//   node tools/gen.mjs <mask> <sizes> <stuffer> [--tries N] [--seed N] [--top N]
// mask: rows joined by '/', '#' a sack cell, 'k' the kitten, '.' outside. sizes: the presents' sizes, e.g. 4,4,3,5.
// stuffer: the stocking stuffer's size. The sizes and the stuffer must add up to the sack's free cells.
// A cut scores well when: there are few perfect packs (the stuffer is a real puzzle), the masher needs many moves to pack
// the sack and rarely ends with the stuffer in, the lazy packer fails, and the shapes are varied.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_logic.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { parseLevel, solveSack, mashSack, greedySack, mulberry32, stufferIdx, startRot };`, ctx);
const T = ctx.T;
export function score(rows, lvl = 3, runs = 40) {
  const L = T.parseLevel(rows), st = T.stufferIdx(L);
  const perfect = T.solveSack(L, { cap: 200 }).count;
  const reqUse = L.pieces.map(p => !p.stuffer);
  const packs = T.solveSack(L, { use: reqUse, holes: L.pieces[st].size, cap: 5000 }).count;
  const rnd = T.mulberry32(99); const acts = []; let stuffed = 0, gave = 0;
  for (let k = 0; k < runs; k++) { const m = T.mashSack(L, rnd, 3000, true); if (m.acts < 0) gave++; else { acts.push(m.acts); if (m.perfect) stuffed++; } }
  acts.sort((a, b) => a - b);
  const med = acts.length ? acts[acts.length >> 1] : 3000;
  const order = [...L.pieces.keys()], rots = L.pieces.map((p, j) => T.startRot(lvl, j));
  const greedy = T.greedySack(L, order, rots) || T.greedySack(L, order, rots, true);
  const shapes = new Set(L.pieces.map(p => p.shape)).size;
  return { perfect, packs, med, stuffed: stuffed / runs, gave, greedy, shapes, n: L.pieces.length };
}
function cut(mask, sizes, stuffer, rnd) {
  const h = mask.length, w = mask[0].length, cell = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) cell.push(mask[r][c] === '#' ? 0 : mask[r][c] === 'k' ? -2 : -1);
  const lab = cell.map(v => v === 0 ? null : v === -2 ? 'k' : '.');
  const want = sizes.slice(); want.push(-stuffer);   // negative = the stuffer
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; let li = 0;
  for (;;) {
    const t = lab.indexOf(null); if (t < 0) break;
    if (!want.length) return null;
    const pick = Math.floor(rnd() * want.length), sz = Math.abs(want[pick]), isSt = want[pick] < 0;
    const piece = [t], front = new Set();
    const addN = k => { const r = (k / w) | 0, c = k % w; for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const rr = r + dr, cc = c + dc; if (rr >= 0 && cc >= 0 && rr < h && cc < w) { const j = rr * w + cc; if (lab[j] === null && !piece.includes(j)) front.add(j); } } };
    addN(t);
    while (piece.length < sz && front.size) { const arr = [...front]; const j = arr[Math.floor(rnd() * arr.length)]; front.delete(j); piece.push(j); addN(j); }
    if (piece.length < sz) return null;
    const ch = isSt ? '*' : letters[li++];
    for (const j of piece) lab[j] = ch;
    want.splice(pick, 1);
  }
  if (want.length) return null;
  const rows = []; for (let r = 0; r < h; r++) rows.push(lab.slice(r * w, r * w + w).join(''));
  return rows;
}
if (process.argv[1] && process.argv[1].endsWith('gen.mjs')) {
  const a = process.argv.slice(2), opt = k => a.includes(k) ? +a[a.indexOf(k) + 1] : null;
  const mask = a[0].split('/'), sizes = a[1].split(',').map(Number), stuffer = +a[2];
  const target = opt('--target'), tries = opt('--tries') || 400, seed = opt('--seed') || 1, top = opt('--top') || 4, lvl = opt('--lvl') || 3;
  const free = mask.join('').split('').filter(c => c === '#').length, sum = sizes.reduce((x, y) => x + y, 0) + stuffer;
  if (free !== sum) { console.log(`sizes add up to ${sum}, the sack has ${free} free cells`); process.exit(1); }
  const rnd = T.mulberry32(seed), seen = new Set(), res = [];
  for (let k = 0; k < tries * 20 && res.length < tries; k++) {
    const rows = cut(mask, sizes, stuffer, rnd); if (!rows) continue;
    const key = rows.join('/'); if (seen.has(key)) continue; seen.add(key);
    const L = T.parseLevel(rows); if (L.pieces.some(p => p.size < 2)) continue;
    const s = score(rows, lvl, 24);
    if (s.perfect < 1) continue;
    const med = s.gave > 6 ? 3000 : s.med;
    const sq = T.parseLevel(rows).pieces.filter(p => p.shape === '0,0;0,1;1,0;1,1').length;
    s.val = (target ? -Math.abs(Math.log(med / target)) * 2 : Math.log(s.med + 1) * 2) - s.stuffed * 3 - (s.greedy ? 3 : 0) + s.shapes * 1.2 - Math.max(0, sq - 1) * 1.5 - (s.packs < 3 ? 2 : 0);
    res.push({ rows, s });
  }
  res.sort((p, q) => q.s.val - p.s.val);
  for (const r of res.slice(0, top)) console.log(JSON.stringify(r.rows), JSON.stringify(r.s));
}
