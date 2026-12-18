// A street as a side-view text map, for designing: one character per 6x6 game px. # roof/house, / \ slopes (~ icy),
// = awning, - cornice, _ stone ledge, C chimney (P with a present), S smoke, ' icicle, : garland, L lantern, * goal.
// Usage: node tools/map.mjs [street 1-6 ...] [--route] (--route overlays the stored route's path as dots)
import { readFileSync } from 'node:fs';
import { T, replay } from './sim.mjs';
const args = process.argv.slice(2), withRoute = args.includes('--route');
const pick = args.filter(a => /^\d+$/.test(a)).map(a => +a - 1);
const S = 6, routes = JSON.parse(readFileSync(new URL('../src/09b_routes_dev.js', import.meta.url), 'utf8').match(/ROUTES = (\[.*\]);/s)[1]);
for (let i = 0; i < T.STREETS.length; i++) {
  if (pick.length && !pick.includes(i)) continue;
  const W = T.makeWorld(i), cols = Math.ceil(W.width / S), y0 = 20, rows = Math.ceil((T.Y_STREET - y0) / S);
  const g = Array.from({ length: rows }, () => Array(cols).fill(' '));
  const put = (x, y, c) => { const cx = Math.floor(x / S), cy = Math.floor((y - y0) / S); if (cy >= 0 && cy < rows && cx >= 0 && cx < cols) g[cy][cx] = c; };
  for (const s of W.smoke) for (let y = s.y; y < s.y + s.h; y += S) for (let x = s.x + 12; x < s.x + s.w - 12; x += S) put(x, y, 'S');
  for (const h of W.houses) for (let x = h.x; x < h.x + h.w; x += S) { if (!h.gable) put(x, h.y, h.ice ? "~" : "#"); for (let y = h.y + S; y < h.y + 3 * S; y += S) put(x, y, "|"); }
  for (const s of W.slo) for (let x = s.x0; x < s.x1; x += S / 2) put(x, T.slopeY(s, x), s.type === 'ice' ? '~' : (s.y1 < s.y0 ? '/' : '\\'));
  if (W.church) for (let y = W.church.top; y < T.Y_STREET; y += S) for (let x = W.church.tx; x < W.church.tx + W.church.tw; x += S) put(x, y, y === W.church.top ? '#' : '|');
  for (const l of W.led) for (let x = l.x; x < l.x + l.w; x += S) put(x, l.y, l.kind === 'awning' ? '=' : l.kind === 'cornice' ? '-' : '_');
  for (const a of W.gar) for (let x = a.x0; x < a.x1; x += S) put(x, a.y, ':');
  for (const c of W.ici) put(c.x, c.y0 + 6, "'");
  for (const c of W.chim) { put(c.x + 3, c.y, c.gift ? 'P' : 'C'); put(c.x + 10, c.y, c.gift ? 'P' : 'C'); }
  for (const c of W.cps) put(c.x, c.y - 6, 'L');
  if (W.goal) put(W.goal.x + W.goal.w / 2, W.goal.y - 6, '*');
  if (withRoute && routes[i]) {
    const R = T.makeWorld(i), r = [...routes[i]].map(Number);
    for (const a of r) for (let f = 0; f < 6; f++) { T.stepWorld(R, T.ACT[a]); R.ev.length = 0; if (f % 3 === 0) { const cx = Math.floor((R.p.x + 4) / S), cy = Math.floor((R.p.y + 7 - y0) / S); if (g[cy] && g[cy][cx] === ' ') g[cy][cx] = '.'; } }
  }
  for (const c of W.ici) void c;
  console.log(`\n${i + 1} ${T.STREETS[i].name}: ${W.width} px, ${W.gifts} presents, gold ${T.STREETS[i].gold} s`);
  // print in bands of 160 columns so it fits a terminal
  for (let b = 0; b < cols; b += 160) {
    const axis = Array.from({ length: Math.min(160, cols - b) }, (_, k) => ((b + k) * S) % 120 === 0 ? '+' : ' ').join('');
    console.log(`x ${b * S}`); for (const row of g) { const line = row.slice(b, b + 160).join(''); if (line.trim()) console.log(line); } console.log(axis);
  }
}
