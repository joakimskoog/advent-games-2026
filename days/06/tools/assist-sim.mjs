// Measures the spawn skew: plays thousands of games with simple bots, fair spawns vs the skewed ones, same seeds.
// Usage: node tools/assist-sim.mjs [games=3000]      SKEW='{"match":1}' tries other settings
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = { module: { exports: {} } }; vm.runInNewContext(readFileSync(new URL('../src/02_logic.js', import.meta.url), 'utf8'), ctx);
const L = ctx.module.exports, games = +(process.argv[2] || 3000);
const rngOf = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// casual: prefers down/left (the classic corner habit), otherwise any move. greedy: one-ply lookahead on empties,
// merges and keeping the biggest tile in the bottom-left corner: a decent, not expert, player.
const bots = {
  casual: (g, r) => { const pref = r() < .8 ? ['down', 'left', 'right', 'up'] : ['left', 'down', 'up', 'right']; return pref.find(d => L.move(g, d).changed); },
  greedy: g => {
    let best = null, bs = -1e9;
    for (const d of ['down', 'left', 'right', 'up']) {
      const m = L.move(g, d); if (!m.changed) continue;
      const mx = Math.max(...m.grid), sc = L.empties(m.grid).length * 10 + m.gained / 4 + (m.grid[12] === mx ? 40 : 0) - (d === 'up' ? 25 : 0);
      if (sc > bs) { bs = sc; best = d; }
    }
    return best;
  },
};
function play(bot, a, seed) {
  const r = rngOf(seed), br = rngOf(seed * 7 + 1), g = new Array(16).fill(0); L.spawn(g, r, a); L.spawn(g, r, a);
  let moves = 0;
  for (;;) { const d = bot(g, br); if (!d) break; const m = L.move(g, d); g.splice(0, 16, ...m.grid); L.spawn(g, r, a); moves++; if (!L.canMove(g)) break; }
  return { max: Math.max(...g), moves };
}
const pct = (xs, f) => (100 * xs.filter(f).length / xs.length).toFixed(1).padStart(5) + '%';
for (const [bn, bot] of Object.entries(bots)) for (const [an, a] of [['fair', L.FAIR], ['skew', process.env.SKEW ? { ...L.ASSIST, ...JSON.parse(process.env.SKEW) } : L.ASSIST]]) {
  const res = Array.from({ length: games }, (_, i) => play(bot, a, i + 1)), mv = res.map(x => x.moves).sort((x, y) => x - y);
  console.log(`${bn.padEnd(6)} ${an}: median ${String(mv[mv.length >> 1]).padStart(4)} moves | reach 128 ${pct(res, x => x.max >= 7)} 256 ${pct(res, x => x.max >= 8)} 512 ${pct(res, x => x.max >= 9)} 1024 ${pct(res, x => x.max >= 10)} 2048 ${pct(res, x => x.max >= 11)}`);
}
