// Top-down map of the world data (no GL): heights, road edges, ice, houses, lamps, trees, pickups, the start, the
// workshop and the road graph path of the whole route. Writes shots/map.png. Usage: node tools/map.mjs [--path]
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { chromium } from 'playwright-core';
const files = ['01_core', '02_world'];
const ctx = { console }; vm.createContext(ctx);
vm.runInContext(files.map(f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n') + `
  this.api = { buildWorld, heightAt, surfaceAt, roadPath, GRID, WORKSHOP, POND };`, ctx);
const A = ctx.api, t0 = Date.now(), W = A.buildWorld(); console.log(`world built in ${Date.now() - t0} ms: ${W.houses.length} houses, ${W.trees.length} trees, ${W.lamps.length} lamps, ${W.snowmen.length} snowmen, ${W.graph.nodes.length} graph nodes`);
const g = A.GRID, S = 2, w = g.nx * g.cell * S, h = g.nz * g.cell * S, X = x => (x - g.x0) * S, Z = z => (z - g.z0) * S;
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="background:#000">`;
for (let z = g.z0; z < g.z0 + g.nz * g.cell; z += 4) for (let x = g.x0; x < g.x0 + g.nx * g.cell; x += 4) {
  const y = A.heightAt(W, x + 2, z + 2), s = A.surfaceAt(W, x + 2, z + 2), k = Math.max(0, Math.min(1, (y + 4) / 60));
  const c = s === 'ice' ? '#7fd0ff' : s === 'road' ? '#8a7a6a' : s === 'trail' ? '#6a5a40' : `rgb(${40 + k * 180 | 0},${60 + k * 170 | 0},${90 + k * 150 | 0})`;
  svg += `<rect x="${X(x)}" y="${Z(z)}" width="${4 * S}" height="${4 * S}" fill="${c}"/>`;
}
for (const t of W.trees) svg += `<circle cx="${X(t.x)}" cy="${Z(t.z)}" r="${1.6 * S * t.s}" fill="${t.lights ? '#d4a020' : '#1f4a3a'}"/>`;
for (const H of W.houses) {
  const c = Math.cos(H.ang), s = Math.sin(H.ang), p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => `${X(H.x + a * H.w / 2 * c - b * H.d / 2 * s)},${Z(H.z + a * H.w / 2 * s + b * H.d / 2 * c)}`).join(' ');
  const fx = H.x + s * -H.d / 2 * -1, fz = H.z - c * H.d / 2;   // front (local -z)
  svg += `<polygon points="${p}" fill="${H.col}" stroke="${H.pickup ? '#fff' : '#000'}" stroke-width="${H.pickup ? 3 : 1}"/><circle cx="${X(fx)}" cy="${Z(fz)}" r="3" fill="#ff0"/>`;
}
for (const l of W.lamps) svg += `<circle cx="${X(l.x)}" cy="${Z(l.z)}" r="3" fill="#ffb45a"/>`;
for (const m of W.snowmen) svg += `<circle cx="${X(m.x)}" cy="${Z(m.z)}" r="3" fill="#fff"/>`;
W.pickups.forEach((p, i) => { svg += `<circle cx="${X(p.zone.x)}" cy="${Z(p.zone.z)}" r="${p.zone.r * S}" fill="none" stroke="#ffd27a" stroke-width="2"/><text x="${X(p.zone.x) + 14}" y="${Z(p.zone.z) + 5}" fill="#fff" font-size="20" font-family="sans-serif">${i + 1} ${p.kid}</text>`; });
const ws = W.workshop; svg += `<circle cx="${X(ws.zone[0])}" cy="${Z(ws.zone[1])}" r="${ws.zone[2] * S}" fill="none" stroke="#f44" stroke-width="3"/><text x="${X(ws.zone[0]) + 20}" y="${Z(ws.zone[1])}" fill="#fff" font-size="20">Santa</text>`;
svg += `<circle cx="${X(W.start.x)}" cy="${Z(W.start.z)}" r="6" fill="#f0f"/><line x1="${X(W.start.x)}" y1="${Z(W.start.z)}" x2="${X(W.start.x + Math.sin(W.start.heading) * 12)}" y2="${Z(W.start.z - Math.cos(W.start.heading) * 12)}" stroke="#f0f" stroke-width="3"/>`;
if (process.argv.includes('--path')) {
  const stops = [[W.start.x, W.start.z], ...W.pickups.map(p => [p.zone.x, p.zone.z]), [ws.zone[0], ws.zone[1]]]; let total = 0;
  for (let i = 0; i + 1 < stops.length; i++) { const r = A.roadPath(W.graph, ...stops[i], ...stops[i + 1]); total += r.len; svg += `<polyline points="${r.path.map(([x, z]) => `${X(x)},${Z(z)}`).join(' ')}" fill="none" stroke="#f0f" stroke-width="2" opacity=".8"/>`; console.log(`leg ${i + 1}: ${r.len.toFixed(0)} m`); }
  console.log(`route by road: ${total.toFixed(0)} m`);
}
for (let i = 0; i < W.graph.nodes.length; i++) for (const [j] of W.graph.adj[i]) if (j > i && W.graph.nodes[i].road !== W.graph.nodes[j].road) svg += `<line x1="${X(W.graph.nodes[i].x)}" y1="${Z(W.graph.nodes[i].z)}" x2="${X(W.graph.nodes[j].x)}" y2="${Z(W.graph.nodes[j].z)}" stroke="#0f0" stroke-width="3"/>`;
svg += '</svg>';
mkdirSync('shots', { recursive: true });
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
await page.setContent(`<body style="margin:0">${svg}</body>`); await page.screenshot({ path: 'shots/map.png' }); await browser.close();
console.log('shots/map.png');
