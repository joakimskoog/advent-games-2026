// Balance table: plays the whole night with each bot and prints presents saved, length and canes per wave.
// Usage: node tools/balance.mjs [plan ...]
import { loadGame, plans, playNight } from './sim.mjs';
const A = loadGame(), P = plans(A), want = process.argv.slice(2);
for (const [name, plan] of Object.entries(P)) {
  if (want.length && !want.includes(name)) continue;
  for (const eager of [false, true]) {
    if (eager && (name === 'none' || name === 'bells')) continue;
    const r = playNight(A, plan, { eager });
    console.log(`${(name + (eager ? ' (calls early)' : '')).padEnd(24)} saved ${r.saved}/8  ${(r.t / 60).toFixed(1)} min  kills ${r.kills}  built ${r.built}/${plan.length}  ` +
      r.perWave.map(w => `w${w.wave}:${w.home}/${w.canes}`).join(' '));
  }
}
