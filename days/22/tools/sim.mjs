// Balance probe: each player plays every hour over many evenings (different customers) and prints the outcomes.
// Usage: node tools/sim.mjs [bot,bot,...] [seeds]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console, JSON };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_logic.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + ';globalThis.T = { playHour, playEvening, HOURS, TUNE, S };', ctx);
const T = ctx.T;
const bots = (process.argv[2] || 'think,human,sloppy,glance,lazy,masher,idle').split(','), seeds = +(process.argv[3] || 24);
const seedOf = s => s === 0 ? 22 : 200 + s;
for (const b of bots) {
  const t0 = Date.now(), rows = [];
  for (let h = 0; h < T.HOURS.length; h++) {
    const res = []; for (let s = 0; s < seeds; s++) res.push(T.playHour(b, h, seedOf(s), s + 1));
    const coins = res.map(r => r.coins).sort((a, b) => a - b), st = [0, 0, 0, 0]; res.forEach(r => st[r.stars]++);
    const avg = k => (res.reduce((a, r) => a + r.stats[k], 0) / res.length).toFixed(1);
    rows.push(`  ${T.HOURS[h].h}:00 pass ${String(res.filter(r => r.passed).length).padStart(2)}/${seeds} stars ${st.join(' ')}  coins ${coins[0]}..${coins[coins.length >> 1]}..${coins[coins.length - 1]} (goal ${T.HOURS[h].stars.join('/')})  served ${avg('served')} gifts ${avg('gifts')} out ${avg('walkouts')} rej ${avg('rejects')} botch ${avg('botched')} neat ${avg('neat')} turned ${avg('turned')}`);
  }
  const ev = []; for (let s = 0; s < seeds; s++) ev.push(T.playEvening(b, seedOf(s), s + 1, 3));
  console.log(`${b}: evenings won ${ev.filter(e => e.won).length}/${seeds} (3 tries an hour), retries avg ${(ev.reduce((a, e) => a + e.retries, 0) / seeds).toFixed(1)}, stars avg ${(ev.reduce((a, e) => a + e.stars, 0) / seeds).toFixed(1)}/12  ${Date.now() - t0}ms`);
  console.log(rows.join('\n'));
}
