// Loads the rules (no drawing, no sound) and plays nights with test players.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { makePilot } from './pilot.mjs';
const src = ['01_core.js', '02_house.js', '03_rules.js'].map(f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')).join('\n');
export const R = vm.runInThisContext(`(() => { ${src}
  return { PI, RNG, TUNE, SPOTS, HOME, SNACK, MILK, BOARDS, TOYS, COLL, KID_ROUTES, KID_OUT, KID_BED, TREE_AT, DOG_AT, DAD_AT, ROOMS, FURN, inRect, onRug, clearLine, navPath, newNight, step, hearDist, kidSees, spotHere, disguised, angNorm, clamp, roomAt, stars, nightClock }; })()`);
const pilot = makePilot(R);
export function play(kind, seed) { const S = R.newNight(seed), p = pilot(kind, seed); while (!S.out) R.step(S, p(S), 1 / 60); return S; }
export function many(kind, n = 40) {
  const r = { kind, n, wins: 0, times: [], who: {} };
  for (let i = 1; i <= n; i++) { const S = play(kind, i); if (S.out.win) { r.wins++; r.times.push(S.t); } else { const k = S.out.who + ':' + (S.out.why || ''); r.who[k] = (r.who[k] || 0) + 1; } }
  r.mean = r.times.length ? r.times.reduce((a, b) => a + b) / r.times.length : 0; return r;
}
if (process.argv[1] && process.argv[1].endsWith('bots.mjs')) for (const k of ['rusher', 'tiptoe', 'casual', 'attentive']) { const r = many(k); console.log(k, `${r.wins}/${r.n}`, 'mean win', r.mean.toFixed(0) + ' s', JSON.stringify(r.who)); }
