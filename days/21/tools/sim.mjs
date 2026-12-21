// Balance probe: plays whole nights with each bot over many seeds and prints the outcomes.
// Usage: node tools/sim.mjs [bot,bot,...] [seeds]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console, JSON };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_world.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + ';globalThis.T = { playNight, TUNE, W, genWorld, S };', ctx);
const T = ctx.T;
const bots = (process.argv[2] || 'think,human,sloppy,reckless,branches,idle,masher').split(','), seeds = +(process.argv[3] || 12);
for (const b of bots) {
  const res = [];
  const t0 = Date.now();
  for (let s = 1; s <= seeds; s++) res.push(T.playNight(b, s === 1 ? 21 : 100 + s, s));
  const won = res.filter(r => r.won), st = [0, 0, 0, 0]; res.forEach(r => st[r.stars]++);
  const avg = k => (res.reduce((a, r) => a + r.stats[k], 0) / res.length).toFixed(1);
  console.log(`${b.padEnd(9)} won ${won.length}/${seeds}  stars[0..3] ${st.join(' ')}  lost at h ${res.filter(r => !r.won).map(r => r.h.toFixed(1) + r.dead[0]).join(' ')}  logs ${avg('logs')} br ${avg('branches')} coll ${avg('collapses')} far ${avg('far')}s  minFuel? end ${(res.reduce((a, r) => a + r.fuel, 0) / res.length).toFixed(0)}  ${Date.now() - t0}ms`);
}
