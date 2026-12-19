// Loads the DOM-free sources (core, world) into one sandbox for the tests, and the bot players:
//   masher  drops every present the moment it reaches the hook (the spam player)
//   center  drops whenever the hook passes over the middle of the sleigh (the obvious "instant" trick)
//   player  aims: picks a spot on the pile, predicts where a drop would land (the swing it keeps, the fall,
//           the wind the sock shows) and lets go when that matches, with an aim error of sigma metres.
//           patient: waits for the pile to settle before the next drop.
// Usage: node tools/sim.mjs [--seeds N] [--level i]   prints win rates per sleigh for each bot
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_world.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { LEVELS, SHAPES, TUNE, DT, M, GROUND_Y, DECK_TOP, SLEIGH_X, HOOK_Y, ROPE, makeWorld, stepWorld, starsFor, onBoard, presents, canDrop, extent, mulberry32 };`, ctx);
export const T = ctx.T;

// the top of the pile (or the deck, or the ground) under [x - hw, x + hw]: the y a present of half-width hw would come to rest on
export function surfaceUnder(W, x, hw) {
  const deckTop = T.DECK_TOP + W.offY;
  let y = Math.abs(x - T.SLEIGH_X) < W.deckHW + hw * 0.6 ? deckTop : T.GROUND_Y;
  for (const b of T.onBoard(W)) {
    if (!b.touch && !b.asleep) continue;
    const ex = b.hw * Math.abs(Math.cos(b.a)) + b.hh * Math.abs(Math.sin(b.a));
    if (b.x + ex < x - hw || b.x - ex > x + hw) continue;
    y = Math.min(y, b.y - T.extent(b));
  }
  return y;
}
// where a present dropped right now would land
export function predictLand(W, x0 = W.hookX, vx = W.hookVx) {
  const h = W.held, y0 = T.HOOK_Y + T.ROPE + 2 * h.hh;
  const wind = W.L.wind ? (W.wph === 'calm' ? W.wind * 0.5 : W.windTo) : 0;
  let x = x0;
  for (let k = 0; k < 3; k++) {
    const d = Math.max(0.1, surfaceUnder(W, x, h.hw) - y0), t = Math.sqrt(2 * d / T.TUNE.gravity);
    x = x0 + vx * T.TUNE.inherit * t + 0.5 * wind * t * t;
  }
  return x;
}
// the player's pick for a present: the flattest, lowest well-supported spot on the deck, near the middle
export function pickSpot(W) {
  const h = W.held, lim = Math.max(0, W.deckHW - h.hw * 0.7);
  let best = T.SLEIGH_X, bs = 1e9;
  for (let x = T.SLEIGH_X - lim; x <= T.SLEIGH_X + lim + 1e-6; x += 0.1) {
    const n = 7, ys = [];
    for (let k = 0; k < n; k++) ys.push(surfaceUnder(W, x - h.hw + (k + 0.5) * 2 * h.hw / n, 0.01));
    const rest = Math.min(...ys), gap = ys.reduce((a, y) => a + (y - rest), 0) / n;
    const s = gap * 3 + (12.2 - rest) * 0.6 + Math.abs(x - T.SLEIGH_X) * 0.5 + Math.max(0, Math.abs(x - T.SLEIGH_X) + h.hw - W.deckHW + 0.3) * 4;
    if (s < bs) { bs = s; best = x; }
  }
  return best;
}
// a bot: returns (W) => drop this step?
export function makeBot(kind, seed = 1, o = {}) {
  const rnd = T.mulberry32(seed * 31 + 7);
  const gauss = () => { let u = 0; for (let k = 0; k < 6; k++) u += rnd(); return (u - 3) / Math.sqrt(0.5); };
  if (kind === 'masher') return W => T.canDrop(W);
  if (kind === 'center') return W => T.canDrop(W) && Math.abs(W.hookX - T.SLEIGH_X) < 0.25;
  if (kind === 'random') { let wait = 0; return W => { if (!T.canDrop(W)) { wait = rnd() * W.L.period; return false; } return (wait -= T.DT) <= 0; }; }
  const sigma = o.sigma ?? 0.15, patient = o.patient ?? true;
  let cur = null, target = 0, waited = 0;
  return W => {
    if (!T.canDrop(W)) { cur = null; return false; }
    if (cur !== W.held) { cur = W.held; waited = 0; target = null; }
    waited += T.DT;
    if (patient && !W.still && waited < 4) return false;
    if (target == null) target = pickSpot(W) + gauss() * sigma;   // picked once the pile has settled
    return Math.abs(predictLand(W) - target) < 0.08;
  };
}
// play one sleigh: { won, lost, dropped, time, stars }
export function play(i, seed, bot, maxT = 150) {
  const W = T.makeWorld(i, seed);
  for (let f = 0; f < maxT / T.DT; f++) {
    T.stepWorld(W, bot(W)); W.ev.length = 0;
    if (W.won || W.state === 'fail') break;
  }
  return { won: W.won, lost: W.lost, dropped: W.dropped, time: +W.t.toFixed(1), stars: W.won ? T.starsFor(W.lost) : 0, loaded: W.loaded || 0 };
}
export const BOTS = {
  masher: s => makeBot('masher', s), center: s => makeBot('center', s), random: s => makeBot('random', s),
  casual: s => makeBot('player', s, { sigma: 0.45, patient: false }), good: s => makeBot('player', s, { sigma: 0.25 }), pro: s => makeBot('player', s, { sigma: 0.1 }),
};
export function rate(i, name, seeds, maxT) {
  let won = 0, stars = 0, time = 0, lost = 0;
  for (let s = 1; s <= seeds; s++) { const r = play(i, s, BOTS[name](s), maxT); if (r.won) { won++; stars += r.stars; time += r.time; } lost += r.lost; }
  return { win: won / seeds, stars: won ? stars / won : 0, time: won ? time / won : 0, lost: lost / seeds };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('sim.mjs')) {
  const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
  const seeds = +(arg('--seeds') || 20), only = arg('--level'), bots = (arg('--bots') || 'masher,center,random,casual,good,pro').split(',');
  console.log('sleigh'.padEnd(22) + bots.map(b => b.padStart(16)).join(''));
  for (let i = 0; i < T.LEVELS.length; i++) {
    if (only != null && +only !== i + 1) continue;
    const row = bots.map(b => { const r = rate(i, b, seeds); return `${Math.round(r.win * 100)}% ${r.win ? r.stars.toFixed(1) + '★ ' + Math.round(r.time) + 's' : ''}`.padStart(16); });
    console.log(`${i + 1} ${T.LEVELS[i].name}`.padEnd(22) + row.join(''));
  }
}
