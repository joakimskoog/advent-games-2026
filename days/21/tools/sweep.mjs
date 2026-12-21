// Burn-rate sweep: scales TUNE.burn by 1x to 1.8x and plays 8 forests with the planner and the sloppy player at each,
// to see how much slack the night leaves.
// Usage: node tools/sweep.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console, JSON };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_world.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + ';globalThis.T = { playNight, TUNE, W, genWorld, S };', ctx);
const T = ctx.T, b0 = T.TUNE.burn.slice();
const bots = (process.argv[2] || 'think,sloppy').split(','), seeds = +(process.argv[3] || 8);
for (const m of [1, 1.2, 1.4, 1.6, 1.8]) {
  T.TUNE.burn[0] = b0[0] * m; T.TUNE.burn[1] = b0[1] * m;
  const line = bots.map(b => { let w = 0, st = 0; for (let s = 1; s <= seeds; s++) { const r = T.playNight(b, s === 1 ? 21 : 100 + s, s); w += r.won; st += r.stars; } return `${b} ${w}/${seeds} (${(st / seeds).toFixed(1)}★)`; }).join('  ');
  console.log(`burn x${m}: ${line}`);
}
