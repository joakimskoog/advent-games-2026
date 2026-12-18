// Rules and balance tests (Node, no browser). The streets (well formed, 24 presents, each street finished by its stored route
// with the gold time in reach), the physics case by case (running, jumping, coyote time and buffering, ice, slopes, smoke,
// awnings, cornices, icicles, presents and checkpoints, falls, the goal), determinism, and the exploit players: mashing random
// runs and jumps, and holding right while mashing jump. Neither may ever beat a silver time, finish streets 1 and 2 in more
// than one try in ten, or finish streets 3 to 6 at all.
// Usage: node tools/test.mjs [--verbose] [--seeds N]
import { readFileSync } from 'node:fs';
import { T, replay } from './sim.mjs';
const args = process.argv.slice(2), verbose = args.includes('--verbose'), SEEDS = args.includes('--seeds') ? +args[args.indexOf('--seeds') + 1] : 100;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };
const { TUNE, DT, PH, PW, Y_STREET } = T;
const routes = JSON.parse(readFileSync(new URL('../src/09b_routes_dev.js', import.meta.url), 'utf8').match(/ROUTES = (\[.*\]);/s)[1]);

// ---- a tiny test world: flat roofs and whatever else a case needs, built with the same vocabulary as the streets
function world(build) {
  T.STREETS.push({ name: 'test', gold: 99, build }); const W = T.makeWorld(T.STREETS.length - 1); T.STREETS.pop(); return W;
}
const run = (W, frames, inp = {}) => { for (let f = 0; f < frames; f++) T.stepWorld(W, { dir: inp.dir || 0, jump: !!inp.jump }); W.ev.length = 0; return W; };
const evs = (W, frames, inp) => { const all = []; for (let f = 0; f < frames; f++) { T.stepWorld(W, { dir: inp.dir || 0, jump: !!inp.jump }); all.push(...W.ev); W.ev.length = 0; } return all; };
const feet = W => W.p.y + PH;

// ---- the streets
ok(T.STREETS.length === 6, `six streets (${T.STREETS.length})`);
ok(new Set(T.STREETS.map(s => s.name)).size === 6, 'street names are all different');
let gifts = 0;
for (const [i, s] of T.STREETS.entries()) {
  const W = T.makeWorld(i), tag = `${i + 1} ${s.name}`;
  gifts += W.gifts;
  ok(W.gifts >= 3 && W.goal, `${tag}: has presents (${W.gifts}) and a goal`);
  ok(s.gold > 0 && s.tip, `${tag}: has a gold time and a tip`);
  ok(T.surfaceAt(W, W.startX + 4, -999) != null, `${tag}: Santa starts on a roof`);
  const texts = [s.tip, ...(s.hints || []).map(h => h.text)];
  ok((s.hints || []).every(h => T.hintSpot(W, h.near, h.n) != null), `${tag}: every hint points at something on the street`);
  ok(texts.every(t => !/\{(?!jump\}|run\})/.test(t)), `${tag}: tips use only {jump} and {run}`);
  ok(W.chim.every(c => c.y > 20 && c.y < Y_STREET - 40), `${tag}: chimneys sit on the roofs`);
  ok(W.houses.every((h, k) => W.houses.every((o, j) => j <= k || h.x + h.w <= o.x || o.x + o.w <= h.x)), `${tag}: houses don't overlap`);
  const r = routes[i];
  ok(typeof r === 'string' && r.length > 0, `${tag}: has a stored route`);
  if (r) {
    const R = replay(i, [...r].map(Number));
    ok(R.won && R.delivered === R.gifts, `${tag}: its route delivers every present and reaches the goal (${R.time.toFixed(1)} s)`);
    ok(R.time <= s.gold * 0.82, `${tag}: the route (${R.time.toFixed(1)} s) beats gold (${s.gold} s) with room to spare`);
    ok(R.time >= s.gold * 0.55, `${tag}: gold (${s.gold} s) is not lax next to the route (${R.time.toFixed(1)} s)`);
    ok(R.falls === 0, `${tag}: the route never falls`);
  }
}
ok(gifts === 24, `24 presents in all (${gifts})`);
ok(T.starsFor(10, 12) === 3 && T.starsFor(17, 12) === 2 && T.starsFor(19, 12) === 1 && T.silverOf(12) === 18, 'stars: gold, silver (1.5x gold), finish');

// ---- running and jumping
{
  const W = world(B => { B.start(40); B.house(0, 600, 160); });
  run(W, 30); ok(W.p.grounded && Math.abs(W.p.vx) < 1e-9 && feet(W) === 160, 'standing still on snow, Santa stays put on the roof');
  run(W, 30, { dir: 1 }); ok(Math.abs(W.p.vx - TUNE.runSpeed) < 1e-6, `running reaches full speed in half a second (${W.p.vx.toFixed(1)})`);
  run(W, 20); ok(W.p.vx === 0, 'letting go on snow stops him within a third of a second');
  let top = 999; T.stepWorld(W, { dir: 0, jump: true }); for (let f = 0; f < 60; f++) { T.stepWorld(W, { dir: 0, jump: true }); top = Math.min(top, feet(W)); }
  ok(160 - top > 30 && 160 - top < 38, `a held jump rises about 33 px (${(160 - top).toFixed(1)})`);
  run(W, 30);
  let top2 = 999; T.stepWorld(W, { dir: 0, jump: true }); for (let f = 0; f < 60; f++) { T.stepWorld(W, { dir: 0, jump: f < 2 }); top2 = Math.min(top2, feet(W)); }
  ok(160 - top2 < (160 - top) * 0.5, `a tapped jump is a short hop (${(160 - top2).toFixed(1)} px)`);
  run(W, 30);
  // holding jump doesn't bunny-hop: one press, one jump
  const e = evs(W, 120, { jump: true }); ok(e.filter(x => x.k === 'jump').length === 1, 'holding jump jumps once');
}
{
  // the longest gap: running off one roof and jumping, how far he gets at the same height
  const W = world(B => { B.start(20); B.house(0, 200, 160); });
  while (W.p.x < 180) T.stepWorld(W, { dir: 1 });
  const x0 = W.p.x; T.stepWorld(W, { dir: 1, jump: true }); while (!W.p.grounded && feet(W) <= 160 + 0.01 || W.p.vy < 0) T.stepWorld(W, { dir: 1, jump: true });
  ok(W.p.x - x0 > 50 && W.p.x - x0 < 70, `a running jump carries about 55-60 px (${(W.p.x - x0).toFixed(0)})`);
}
{
  // coyote time: jump a few frames after running off the edge; buffering: press just before landing
  const W = world(B => { B.start(20); B.house(0, 100, 160); });
  while (W.p.grounded) T.stepWorld(W, { dir: 1 });
  run(W, 3, { dir: 1 }); const e = evs(W, 1, { dir: 1, jump: true }); ok(e.some(x => x.k === 'jump'), 'a jump 3 frames after leaving the edge still works (coyote time)');
  const W2 = world(B => { B.start(20); B.house(0, 100, 160); });
  while (W2.p.grounded) T.stepWorld(W2, { dir: 1 }); run(W2, 9, { dir: 1 });
  const e2 = evs(W2, 1, { dir: 1, jump: true }); ok(!e2.some(x => x.k === 'jump'), 'but not 10 frames after');
  const W3 = world(B => { B.start(40); B.house(0, 300, 160); });
  W3.p.y = 90 - PH; W3.p.grounded = false;
  let pressedAt = -1, jumped = false;
  for (let f = 0; f < 120 && !jumped; f++) {
    const near = !W3.p.grounded && W3.p.vy > 0 && feet(W3) > 150;
    if (near && pressedAt < 0) pressedAt = f;
    T.stepWorld(W3, { jump: pressedAt >= 0 }); jumped = W3.ev.some(x => x.k === 'jump'); W3.ev.length = 0;
  }
  jumped = jumped && pressedAt >= 0;
  ok(jumped, 'a jump pressed just before landing happens on landing (buffered)');
}
// ---- ice and slopes
{
  const stopDist = type => { const W = world(B => { B.start(20); B.house(0, 900, 160, { ice: type === 'ice' }); }); run(W, 60, { dir: 1 }); const x = W.p.x; run(W, 240); return W.p.x - x; };
  const s = stopDist('snow'), i = stopDist('ice');
  ok(i > s * 5 && i > 60, `on ice he slides on after letting go (${i.toFixed(0)} px vs ${s.toFixed(0)} on snow)`);
  const W = world(B => { B.start(30); B.house(0, 200, 180, { gable: true, rise: 40 }); });
  run(W, 60); const x = W.p.x; run(W, 120); ok(W.p.grounded && Math.abs(W.p.x - x) < 0.5, 'standing on a snowy slope, he stays');
  run(W, 90, { dir: 1 }); ok(W.p.grounded && W.p.x > 100, `he can walk up and over the ridge (x ${W.p.x.toFixed(0)})`);
  const Wi = world(B => { B.start(60); B.house(0, 200, 180, { gable: true, rise: 40, ice: true }); });
  const xi = Wi.p.x; run(Wi, 60); ok(Wi.p.x < xi - 10, `on an icy slope he slides down (${(Wi.p.x - xi).toFixed(0)} px in a second)`);
}
// ---- smoke, awnings, cornices
{
  const W = world(B => { B.start(10); B.house(0, 80, 200, { chim: [{ dx: 40, gift: false, smoke: 120 }] }); });
  W.p.x = 41; W.p.y = 188 - PH; W.p.grounded = true;
  run(W, 60, { jump: true }); const y1 = feet(W); ok(y1 < 120, `holding jump in smoke floats him up (feet at ${y1.toFixed(0)} after a second)`);
  let vmax = 0; for (let f = 0; f < 30; f++) { T.stepWorld(W, {}); if (W.p.smoke) vmax = Math.max(vmax, W.p.vy); }
  ok(vmax > 0 && vmax < 90, `letting go in smoke, he drifts down slowly (${vmax.toFixed(0)} px/s)`);
}
{
  const bounceTop = held => { const W = world(B => { B.start(10); B.house(0, 40, 170); B.awning(60, 50, 226); }); W.p.x = 80; W.p.y = 200; W.p.grounded = false; let top = 999, b = null; for (let f = 0; f < 120; f++) { T.stepWorld(W, { jump: held }); const e = W.ev.find(x => x.k === 'bounce'); if (e) b = e; W.ev.length = 0; if (b) top = Math.min(top, feet(W)); } return [226 - top, b]; };
  const [lo, b1] = bounceTop(false), [hi, b2] = bounceTop(true);
  ok(b1 && !b1.big && lo > 55 && lo < 75, `an awning bounces him up about 64 px (${lo.toFixed(0)})`);
  ok(b2 && b2.big && hi > 105 && hi < 125, `holding jump on landing bounces about 115 px (${hi.toFixed(0)})`);
}
{
  const W = world(B => { B.start(10); B.house(0, 40, 160); B.cornice(40, 30, 160); });
  W.p.x = 50; run(W, 1); ok(W.p.grounded && W.p.gk.kind === 'cornice', 'he can stand on a snow cornice');
  const e = evs(W, Math.round(TUNE.crumble / DT) + 2, {}); ok(e.some(x => x.k === 'crumble') && !W.p.gk, `it gives way after ${TUNE.crumble} s`);
  const W2 = world(B => { B.start(10); B.house(0, 40, 160); B.cornice(40, 30, 160); });
  W2.p.x = 50; run(W2, 1); run(W2, Math.round(TUNE.crumble / DT) + 2); const st = W2.led[0].st; run(W2, Math.round(TUNE.crumbleBack / DT) + 5); ok(st === 2 && W2.led[0].st === 0, 'and is back a while later');
}
// ---- icicles, falls, presents, checkpoints, the goal
{
  const W = world(B => { B.start(10); B.house(0, 300, 160, { chim: [60] }); B.garland(100, 200, 110, [150]); });
  run(W, 60, { dir: 1 }); run(W, 2);   // onto the chimney? (it's in the way: jump onto it)
  const W2 = world(B => { B.start(52); B.house(0, 300, 160, { chim: [60] }); });
  T.stepWorld(W2, { jump: true }); let got = null; for (let f = 0; f < 60 && !got; f++) { T.stepWorld(W2, { dir: 1, jump: true }); got = W2.ev.find(x => x.k === 'deliver'); W2.ev.length = 0; if (W2.p.x > 64) break; }
  // land on the chimney precisely: put him above it and let him drop
  const W3 = world(B => { B.start(20); B.house(0, 300, 160, { chim: [60, { dx: 120, gift: false }] }); });
  W3.p.x = 63; W3.p.y = 120; W3.p.grounded = false;
  let d = null; for (let f = 0; f < 60; f++) { T.stepWorld(W3, {}); d = d || W3.ev.find(x => x.k === 'deliver'); W3.ev.length = 0; }
  ok(d && W3.delivered === 1 && W3.chim[0].done, 'landing on a glowing chimney delivers its present');
  ok(Math.abs(W3.cpAt.x - (W3.chim[0].x + 3)) < 1 && W3.cpAt.y === W3.chim[0].y, 'and makes it the checkpoint');
  W3.p.x = 183; W3.p.y = 120; W3.p.grounded = false; let d2 = null; for (let f = 0; f < 60; f++) { T.stepWorld(W3, {}); d2 = d2 || W3.ev.find(x => x.k === 'deliver'); W3.ev.length = 0; }
  ok(!d2 && W3.delivered === 1, 'a plain chimney (no present) delivers nothing');
  // a fall into the street: back at the last present, presents kept
  W3.p.x = 320; W3.p.grounded = false; W3.p.y = 200; let died = false; for (let f = 0; f < 120; f++) { T.stepWorld(W3, {}); if (W3.ev.some(x => x.k === 'die')) died = true; W3.ev.length = 0; }
  ok(died && W3.falls === 1, 'falling into the street is a fall');
  ok(!W3.p.dead && Math.abs(W3.p.x - W3.cpAt.x) < 1 && W3.delivered === 1, 'he is back on the last delivered chimney, the present still delivered');
  // an icicle: shakes when he runs under, falls, and a hit sends him back
  const Wi = world(B => { B.start(20); B.house(0, 300, 160); B.garland(60, 200, 110, [120]); });
  const ei = evs(Wi, 150, { dir: 1 }).map(x => x.k);
  ok(ei.includes('iceshake') && ei.includes('icefall'), 'an icicle shakes when he passes under, then falls');
  const Wh = world(B => { B.start(20); B.house(0, 300, 160); B.garland(60, 200, 110, [120]); });
  Wh.p.x = 116; const eh = evs(Wh, 90, {}).map(x => x.k);
  ok(eh.includes('die') || eh.includes('respawn'), 'standing under it, it hits him');
  // the goal: with presents waiting it says so; with all delivered the street is won
  const Wg = world(B => { B.start(70); B.house(0, 160, 160, { chim: [20] }); B.house(160, 100, 160, { goal: true }); });
  const eg = evs(Wg, 200, { dir: 1 }).map(x => x.k);
  ok(eg.includes('missed') && !Wg.won, 'reaching the goal with a present waiting says so, and is no win');
  const Wg2 = world(B => { B.start(70); B.house(0, 160, 160, { chim: [20] }); B.house(160, 100, 160, { goal: true }); });
  Wg2.chim[0].done = true; Wg2.delivered = 1; run(Wg2, 200, { dir: 1 });
  ok(Wg2.won, 'with every present delivered, the goal wins the street');
  void W; void got;
}
// ---- teaching: each street meets its new thing first where a mistake costs nothing
{
  const alive = (W, frames, inp) => { for (let f = 0; f < frames; f++) { T.stepWorld(W, typeof inp === 'function' ? inp(f, W) : inp); W.ev.length = 0; if (W.p.dead > 0 || W.falls) return false; } return true; };
  const at = (W, x, y) => { Object.assign(W.p, { x, y: y - PH, vx: 0, vy: 0, grounded: false }); W.ev.length = 0; };
  // street 1: a plain chimney on the start roof before any gap; holding right just runs into it
  { const W = T.makeWorld(0); ok(!W.chim[0].gift && W.chim[0].house === W.houses[0] && alive(W, 180, { dir: 1, jump: false }), 'street 1: the first obstacle is a plain chimney on the start roof (holding right is safe)'); }
  // street 2: the first icy roof ends at a wall, and the first icy slope drops you onto snow either way
  { const W = T.makeWorld(1); const ok1 = alive(W, 360, { dir: 1, jump: false }); ok(ok1 && W.p.x > W.houses[2].x - PW - 1, 'street 2: holding right slides you along the first icy roof into a wall, not off an edge'); }
  { const W0 = T.makeWorld(1), g = W0.houses.find(h => h.gable && h.ice);
    let safe = true;
    for (const dx of [6, 30, g.w - 30, g.w - 6]) { const W = T.makeWorld(1); at(W, g.x + dx - PW / 2, T.roofY(g, g.x + dx) - 1); safe = safe && alive(W, 180, { dir: 0, jump: false }) && W.p.grounded && W.p.gk.type === 'snow'; }
    ok(safe, 'street 2: standing anywhere on the first icy slope slides you down onto a snowy roof'); }
  // street 3: let go of the first smoke anywhere and you land back on a roof; the second has a roof under it
  for (const k of [0, 1]) {
    let safe = true;
    for (let hold = 0; hold <= 120 && safe; hold += 6) for (const dir of k === 0 ? [0, 1, -1] : [0, 1]) {
      const W = T.makeWorld(2), c = W.smoke[k].c; at(W, c.x + 3, c.y);
      if (k === 1) { W.p.y = c.y - 60 - PH; }
      safe = safe && alive(W, 300, f => ({ dir: f < hold ? 0 : dir, jump: f < hold }));
    }
    ok(safe, `street 3: letting go of smoke column ${k + 1} at any height, ${k === 0 ? 'steering any way' : 'drifting or steering on'}, you land on a roof`);
  }
  // street 4: the first awnings keep bouncing you safely if you do nothing (or hold jump)
  for (const k of [0, 1]) {
    const aw = T.makeWorld(3).led.filter(l => l.kind === 'awning')[k];
    let safe = true;
    for (const jump of [false, true]) { const W = T.makeWorld(3); at(W, aw.x + aw.w / 2 - PW / 2, aw.y - 30); safe = safe && alive(W, 480, { dir: 0, jump }); }
    ok(safe, `street 4: awning ${k + 1} bounces you safely forever if you don't steer`);
  }
  { // and the first one reaches the roof beyond with a small bounce, the second only with a big one
    const reach = (k, jump) => { const W = T.makeWorld(3), aw = W.led.filter(l => l.kind === 'awning')[k]; at(W, aw.x + aw.w / 2 - PW / 2, aw.y - 30);
      for (let f = 0; f < 300; f++) { T.stepWorld(W, { dir: f > 4 ? 1 : 0, jump }); W.ev.length = 0; if (W.p.dead > 0 || W.falls) return false; if (W.p.grounded && W.p.gk && W.p.gk.house) return W.p.gk.house.x > aw.x; } return false; };
    ok(reach(0, false), 'street 4: a small bounce from the first awning reaches the next roof');
    ok(!reach(1, false) && reach(1, true), 'street 4: the second awning needs the big bounce');
  }
  // street 5: run and the first icicles miss you; stop the moment one shakes and it misses you too
  { const W = T.makeWorld(4); ok(alive(W, 240, { dir: 1, jump: false }), 'street 5: running under the first icicles, they fall behind you'); }
  { const W = T.makeWorld(4); let shook = false;
    const safe = alive(W, 300, (f, w) => { if (!shook && w.ici[0].st > 0) shook = true; return { dir: shook ? 0 : 1, jump: false }; });
    ok(shook && safe, 'street 5: stopping when the first icicle shakes, it falls in front of you'); }
  // street 5: the first snow ledge has a roof under it, and you can climb back from there
  { const W = T.makeWorld(4), l = W.led.find(l => l.kind === 'cornice'); at(W, l.x + l.w / 2 - PW / 2, l.y - 1);
    const safe = alive(W, 120, { dir: 0, jump: false }), net = W.p.grounded && W.p.gk.house && W.p.y + PH > l.y;
    let back = false; for (let f = 0; f < 120 && !back; f++) { T.stepWorld(W, { dir: 1, jump: f < 30 }); W.ev.length = 0; back = W.p.grounded && W.p.y + PH <= l.y + 0.01 && W.p.x > l.x; }
    ok(safe && net && back, 'street 5: the first snow ledge drops you onto a low roof, and a jump gets you back up'); }
}

// ---- determinism: the same inputs give the same run
{
  const r = [...routes[3]].map(Number), a = replay(3, r), b = replay(3, r);
  ok(a.time === b.time && a.p.x === b.p.x && a.won === b.won, 'replaying a route twice gives the same run');
}

// ---- the exploit players: random runs and jumps, and holding right while mashing jump (100 seeds, 90 s a street)
for (const pol of ['masher', 'right']) {
  const fastest = [], rate = [];
  for (let i = 0; i < 6; i++) {
    let best = Infinity, deliveredMax = 0, wins = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const W = T.makeWorld(i), rnd = T.mulberry32(seed * 101 + i);
      let a = 0, left = 0;
      for (let f = 0; f < 90 * 60 && !W.won; f++) {
        if (--left <= 0) { left = 6 + Math.floor(rnd() * 18); a = pol === 'right' ? (rnd() < 0.5 ? 5 : 2) : Math.floor(rnd() * 6); }
        T.stepWorld(W, T.ACT[a]); W.ev.length = 0;
      }
      if (W.won) { wins++; best = Math.min(best, W.time); }
      deliveredMax = Math.max(deliveredMax, W.delivered);
    }
    fastest.push(best); rate.push(wins / SEEDS);
    if (verbose) console.log(`     ${pol} street ${i + 1}: ${wins}/${SEEDS} finish, fastest ${best === Infinity ? 'never' : best.toFixed(1) + ' s'}, most presents ${deliveredMax}`);
  }
  const tag = fastest.map(t => t === Infinity ? '-' : t.toFixed(0)).join(', ');
  ok(fastest.every((t, i) => t > T.silverOf(T.STREETS[i].gold)), `${pol}: never beats the silver time on any street (fastest: ${tag})`);
  ok(rate.slice(0, 2).every(r => r < 0.1), `${pol}: finishes streets 1 and 2 in under 10% of tries (${rate.slice(0, 2).map(r => Math.round(r * 100) + '%').join(', ')})`);
  ok(fastest.slice(2).every(t => t === Infinity), `${pol}: never finishes streets 3 to 6 at all in 90 s (fastest: ${tag})`);
}

console.log(fails ? `${fails} of ${n} FAILED` : `all ${n} tests passed`);
process.exit(fails ? 1 : 0);
