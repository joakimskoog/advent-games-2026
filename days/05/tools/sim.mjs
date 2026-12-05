// Loads the game's simulation source into node (no GL, no DOM, no audio) and offers bot players
// for balance checks. Used by tools/test.mjs and tools/balance.mjs.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
export function loadGame() {
  const files = ['01_core', '02_gl', '03_map', '04_game', '05_art', '06_scene', '07_audio'];
  const src = files.map(f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n');
  const ctx = { console, performance: { now: () => 0 }, navigator: { userAgent: 'node' }, document: {} };
  vm.createContext(ctx);
  vm.runInContext(src + `
  this.api = { MAP, PATH, PROPS, pathAt, roadDist, coverage, LAY, layout, toScr, toMap, get SX() { return SX; }, get SY() { return SY; },
    TOWERS, TKEYS, ENEMY, NIGHT, WAVES, PRESENTS, FIRST_SEEN, waveSpan, SELL_BACK, makeGame, build, upgrade, sell, sellValue, upgradeCost, callNext, canCallNext, nextBonus, clockMinutes,
    startWave, step, placeEnemy, spawnEnemy, spawnImp, presentsHome, presentsInPile, target, bossOf,
    R, Batch, gident, gscale, drawImp, drawBrute, drawBall, drawGoblin, drawFloat, DRAW_ENEMY, DRAW_TOWER, drawPad, drawHouse, drawPine, drawLamp, drawTree, drawClock, drawPresents, presentBox, drawShot, candyCane, beatSet,
    DECK, BARS, MEL, swing, BEAT, BPM };`, ctx);
  return ctx.api;
}
// pads ranked by how much road they cover (a sensible player builds on the best ones first)
export function padRank(A) { return A.MAP.pads.map((p, i) => [i, A.coverage(p[0], p[1], 190)]).sort((a, b) => b[1] - a[1]).map(x => x[0]); }
// play a whole night: plan is a list of ['build', pad, type] / ['up', pad]; the bot does the next step whenever it can
// afford it. eager: call each wave as soon as it is allowed. Returns the result and a log per wave.
// react: the bot only looks every so many seconds, like a person glancing at the board between other things
export function playNight(A, plan, { eager = false, dt = 1 / 30, maxT = 1500, react = 0 } = {}) {
  const G = A.makeGame(); let i = 0, beat = 0, nextLook = react; const perWave = [];
  let lastWave = 0, homeAt = A.PRESENTS;
  while (!G.over && G.t < maxT) {
    const look = !react || G.t >= nextLook; if (look && react) nextLook = G.t + react;
    while (look && i < plan.length) {
      const [k, pad, type] = plan[i];
      if (k === 'build' && A.build(G, pad, type)) i++;
      else if (k === 'up' && A.upgrade(G, pad)) i++;
      else if (k === 'sell' && A.sell(G, pad)) i++;
      else break;
    }
    if (look && eager && A.canCallNext(G) && G.wave > 0) A.callNext(G);
    beat += dt; const b = beat >= A.BEAT; if (b) beat -= A.BEAT;
    A.step(G, dt, b); G.ev.length = 0;
    if (G.wave !== lastWave) { perWave.push({ wave: lastWave, home: A.presentsHome(G), canes: G.canes, t: +G.t.toFixed(0) }); lastWave = G.wave; }
  }
  perWave.push({ wave: lastWave, home: A.presentsHome(G), canes: G.canes, t: +G.t.toFixed(0) });
  return { G, saved: A.presentsHome(G), t: G.t, over: G.over, kills: G.kills, built: i, perWave };
}
export function plans(A) {
  const r = padRank(A);
  return {
    // a sensible player: a mix of towers on the best pads, then upgrades
    sensible: [['build', r[0], 'nut'], ['build', r[1], 'gram'], ['build', r[2], 'mint'], ['build', r[3], 'bell'], ['up', r[0]], ['build', r[4], 'nut'], ['up', r[2]], ['build', r[5], 'gram'],
      ['up', r[1]], ['build', r[6], 'mint'], ['up', r[3]], ['build', r[7], 'nut'], ['up', r[4]], ['up', r[5]], ['up', r[6]], ['up', r[7]]],
    // an expert: damage first, everything built and upgraded as soon as possible
    expert: [['build', r[0], 'gram'], ['build', r[1], 'nut'], ['build', r[2], 'mint'], ['up', r[0]], ['build', r[3], 'gram'], ['up', r[2]], ['build', r[4], 'bell'], ['up', r[1]],
      ['build', r[5], 'mint'], ['up', r[3]], ['build', r[6], 'nut'], ['up', r[5]], ['up', r[4]], ['build', r[7], 'gram'], ['up', r[6]], ['up', r[7]]],
    // someone who builds two towers and stops
    lazy: [['build', r[0], 'nut'], ['build', r[1], 'gram']],
    // only bells: slows everything, kills almost nothing
    bells: r.map(p => ['build', p, 'bell']),
    none: [],
  };
}
// first-time players: a sensible order of towers, but on pads picked at random, and only looking every 6 s
export function firstTimers(A, n = 16) {
  const types = ['nut', 'gram', 'mint', 'bell', 'nut', 'gram', 'mint', 'nut'], res = [];
  for (let seed = 1; seed <= n; seed++) {
    let h = seed * 9973; const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647;
    const pads = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => rnd() - .5), plan = [];
    pads.forEach((p, i) => { plan.push(['build', p, types[i]]); if (i >= 3) plan.push(['up', pads[i - 3]]); }); for (let i = 5; i < 8; i++) plan.push(['up', pads[i]]);
    res.push(playNight(A, plan, { react: 6 }).saved);
  }
  return res.sort((a, b) => a - b);
}
