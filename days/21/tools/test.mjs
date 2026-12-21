// Rules tests (Node, no browser): the forest (well formed, trees bigger the deeper in, every dead tree and the stove
// reachable, the same forest from the same seed), the night's clock (four watches, three storms with warnings, under
// five minutes), the rules case by case (branches, chopping, the sled's limit, logs left in the snow, deep snow and
// trails, the stove and the wood box, warmth, storms, falling in the snow, the fire going out, dawn), checkpoints (a
// restored watch plays out exactly as before), and the players over 24 forests. The
// exploit players matter most: an idle player who never leaves the stove, a masher who runs about with the action held
// down, and a lazy one who only picks up branches near the cabin must all lose. A careful player should keep all three
// chances, a person-like one should nearly always see dawn, and a reckless one should get there with fewer stars.
// Loads the DOM-free sources (core, world) into one sandbox.
// Usage: node tools/test.mjs [--verbose] [--quick]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const verbose = process.argv.includes('--verbose'), quick = process.argv.includes('--quick');
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console, JSON };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_world.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { S, W, TUNE, PAL, WATCHES, CAB, STOVE, WOODBOX, DOOR, WAKE, CX, CY, WORLD, NAV, tOfH, clockH, watchOf, tempAt, genWorld, newNight, step,
  setGoal, navPath, navBuild, inside, atStove, blockedAt, weight, boxUnits, chillRate, burnRate, collapse, snapshot, restore, starsFor, makeBot, playNight, distHome,
  speedAt, depthAt, snowI, SN, SNN, UPG, UPG_MAX, buy, lightFire, chopOf, upLv, nextUp, burnRate, BENCH };`, ctx);
const T = ctx.T, S = T.S, TU = T.TUNE, dt = 1 / 60;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };
const run = (sec, inp = {}) => { const evs = []; for (let i = 0; i < Math.round(sec * 60) && !S.dead && !S.won; i++) { T.step(S, dt, typeof inp === 'function' ? inp() : inp); evs.push(...S.ev); S.ev.length = 0; } return evs; };
const has = (evs, k) => evs.some(e => e.k === k);
const put = (x, y) => { S.p.x = x; S.p.y = y; S.goal = null; };
const seeds = Array.from({ length: 24 }, (_, i) => i === 0 ? 21 : 100 + i + 1);

// ---- data and the clock
ok(Object.keys(T.PAL).every(k => /^#[0-9a-f]{6}$/.test(T.PAL[k])), 'palette entries are #rrggbb');
ok(TU.night + 12 <= 420, `under seven minutes: a ${TU.night} s night, plus the start and the dawn`);
ok(T.WATCHES.length === 4 && T.WATCHES.every((w, i) => i === 0 || w.h > T.WATCHES[i - 1].h), 'four watches in order');
ok(T.WATCHES[0].h === TU.h0 && T.tOfH(T.WATCHES[3].h) < TU.night - 30, 'the first watch starts the night, the last starts well before dawn');
ok(Math.abs(T.clockH(0) - 15) < 1e-9 && Math.abs(T.clockH(TU.night) - 32.5) < 1e-9, 'the night runs from 15:00 to 08:30');
ok(T.tempAt(29) < T.tempAt(20) && T.tempAt(32.5) > T.tempAt(29), 'coldest in the small hours, a little milder at dawn');
ok(TU.storms.length === 3 && TU.storms.every((s, i) => i === 0 || s[0] > TU.storms[i - 1][0] + TU.storms[i - 1][1] + 20), 'three storms, well apart');
ok(TU.storms[2][1] >= 2 * Math.max(TU.storms[0][1], TU.storms[1][1]) && T.watchOf(TU.storms[2][0]) === 3, 'the last is the great storm: twice as long, in the small hours');
ok(TU.storms.every(s => s[0] - TU.stormWarn > 30 && s[0] + s[1] < TU.night - 10), 'every storm is warned of and over before dawn');
ok(TU.storms.every(s => T.watchOf(s[0]) === T.watchOf(s[0] + s[1])), 'no storm crosses a checkpoint (a retried watch never starts in one)');

// ---- the forest
for (const sd of seeds.slice(0, quick ? 4 : 24)) {
  T.genWorld(sd); T.newNight(sd);
  const tag = `forest ${sd}`, W = T.W;
  const nT = TU.rings[0] + TU.rings[1] + TU.rings[2];
  ok(W.trees0.length >= nT - 2 && W.trees0.length <= nT, `${tag}: ${nT - 2} to ${nT} dead trees (${W.trees0.length})`);
  const bySize = z => W.trees0.filter(t => t.size === z);
  ok(bySize(1).every(t => T.distHome(t.x, t.y) < 140) && bySize(3).every(t => T.distHome(t.x, t.y) > 220), `${tag}: small snags near home, the old giants deep in the forest`);
  ok(bySize(3).length >= TU.rings[2] - 1, `${tag}: old giants to go for (${bySize(3).length})`);
  ok(T.depthAt(S, T.DOOR.x, T.DOOR.y + 20) < 0.1 && T.depthAt(S, T.CX + 250, T.CY) > 0.8, `${tag}: a trodden yard and path, deep snow out in the forest`);
  ok(W.pines.length > 250, `${tag}: a forest of pines (${W.pines.length})`);
  ok(W.branches0.length >= 20, `${tag}: branches to start with (${W.branches0.length})`);
  ok(!W.pines.some(p => p.x > T.CAB.x0 - 30 && p.x < T.CAB.x1 + 30 && p.y > T.CAB.y0 - 30 && p.y < T.CAB.y1 + 30), `${tag}: a clear yard round the cabin`);
  const near = W.trees0.filter(t => T.distHome(t.x, t.y) < 140).length;
  ok(near >= 3, `${tag}: a few dead trees close to home (${near})`);
  ok(T.inside(S.p.x, S.p.y) && !T.blockedAt(S, S.p.x, S.p.y, 4), `${tag}: you start inside, standing free`);
  ok(!!T.navPath(S, S.p.x, S.p.y, T.STOVE.fx, T.STOVE.fy + 2), `${tag}: the stove can be walked to`);
  const unreach = W.trees0.filter(t => !T.navPath(S, T.DOOR.x, T.DOOR.y, t.x + 8, t.y + 3) && !T.navPath(S, T.DOOR.x, T.DOOR.y, t.x - 8, t.y + 3)).length;
  ok(unreach === 0, `${tag}: every dead tree can be walked to (${unreach} can't)`);
  ok(W.branches0.every(b => !T.blockedAt(S, b.x, b.y, 4) && !T.inside(b.x, b.y)), `${tag}: every branch lies free, out in the forest`);
}
{
  T.genWorld(5); const a = JSON.stringify([T.W.trees0, T.W.pines.slice(0, 40), T.W.branches0]);
  T.genWorld(21); T.genWorld(5); ok(JSON.stringify([T.W.trees0, T.W.pines.slice(0, 40), T.W.branches0]) === a, 'the same seed grows the same forest');
}

// ---- the rules, case by case
T.newNight(21);
{
  ok(S.fuel === TU.fuel0 && S.warmth === 100 && S.chances === 3, 'the night starts with the fire lit, warm, three chances');
  const f0 = S.fuel; run(10); ok(Math.abs(f0 - S.fuel - 10 * T.burnRate(S)) < 0.6, 'the stove burns down at its rate');
  ok(S.warmth === 100, 'inside, by the fire, you stay warm');
  // branches: walking over one picks it up
  const b = S.branches[0]; put(b.x, b.y); const w0 = T.weight(S); const ev = run(0.1);
  ok(has(ev, 'pick') && T.weight(S) === w0 + 1, 'walking over a branch picks it up');
  // the carry limit
  S.carry = { b: TU.cap, l: 0 }; const b2 = S.branches[0]; put(b2.x, b2.y); const ev2 = run(0.1);
  ok(!has(ev2, 'pick') && has(ev2, 'full') && T.weight(S) === TU.cap, 'a full sled: no more branches, and you are told');
  // warmth outside
  S.carry = { b: 0, l: 0 }; put(T.CX, T.CAB.y1 + 40); S.warmth = 80; S.gust = 0; run(2);
  ok(S.warmth < 80 && S.warmth > 70, `outside you cool (${(80 - S.warmth).toFixed(1)} in 2 s near home)`);
  ok(T.chillRate(S, T.CX + 250, T.CY) > T.chillRate(S, T.CX, T.CAB.y1 + 30) * 1.8, 'deep in the forest you cool much faster than in the yard');
}
{
  // chopping: hold the action by a dead tree for TUNE.chop seconds -> a log; letting go loses progress slowly
  T.newNight(21); const i = S.trees.findIndex(t => !t.s), t = S.trees[i];
  put(t.x - 9, t.y + 3); S.warmth = 100;
  let ev = run(1, { act: true }); ok(has(ev, 'chopStart') && has(ev, 'chop') && t.chop > 0.9, 'holding the action by a dead tree chops it');
  run(0.5); ok(t.chop < 1 && t.chop > 0.5, 'letting go loses a little progress');
  ev = run(TU.chopT[t.size], { act: true }); ok(has(ev, 'fell') && t.s === 1 && S.carry.l === t.size, `keep at it and it falls: its ${t.size} log${t.size > 1 ? 's' : ''} on the sled`);
  ok(T.blockedAt(S, t.x, t.y, 4) === false, 'a felled tree no longer blocks the way');
  ok(TU.chopT[1] < TU.chopT[2] && TU.chopT[2] < TU.chopT[3], 'bigger trees take longer to chop');
  // a big tree with a nearly full sled: what doesn't fit is left in the snow, and can be picked up later
  const j = S.trees.findIndex(q => !q.s && q.size === 3), q = S.trees[j]; S.carry = { b: 0, l: TU.cap / 2 - 1 }; put(q.x - 10, q.y + 3);
  ev = run(TU.chopT[3] + 0.2, { act: true }); const fe = ev.find(e => e.k === 'fell');
  ok(fe && fe.got === 1 && fe.left === 2 && S.logs.length === 2 && T.weight(S) === TU.cap, 'a full sled: the logs that don\'t fit are left lying in the snow');
  S.carry = { b: 0, l: 0 }; const lg = S.logs[0]; put(lg.x, lg.y); ev = run(0.1);
  ok(has(ev, 'pickLog') && S.carry.l >= 1 && S.logs.length < 2, 'walking over a log left in the snow loads it');
  put(T.CX, 360); S.carry = { b: 0, l: 0 }; ev = run(0.5, { act: true }); ok(!has(ev, 'chopStart'), 'nothing to chop indoors');
}
{
  // deep snow: slow, slower with a load; your steps pack a trail; it snows full again, slowly, and fast in a storm
  T.newNight(21); const x0 = T.CX + 200, y0 = T.CY - 60;
  ok(T.speedAt(S, x0, y0, 0) < T.speedAt(S, T.DOOR.x, T.DOOR.y + 10, 0) * 0.7, 'deep snow is slow going');
  ok(T.speedAt(S, x0, y0, TU.cap) < T.speedAt(S, x0, y0, 0) * 0.6 && T.speedAt(S, T.DOOR.x, T.DOOR.y + 10, TU.cap) > T.speedAt(S, T.DOOR.x, T.DOOR.y + 10, 0) * 0.7, 'a loaded sled drags in deep snow, much less on a trail');
  const d0 = T.depthAt(S, x0 + 30, y0); put(x0, y0); run(1, { dx: 1, dy: 0 });
  const d1 = T.depthAt(S, x0 + 20, y0);
  ok(d1 < d0 - 0.3, `walking packs a trail (${d0.toFixed(2)} to ${d1.toFixed(2)})`);
  put(x0 + 40, y0); run(1, { dx: -1, dy: 0 }); const d2 = T.depthAt(S, x0 + 20, y0);
  ok(d2 < d1 && T.speedAt(S, x0 + 20, y0, 4) > T.speedAt(S, x0 + 20, y0 + 40, 4) * 1.3, 'walked twice, the trail is quicker than fresh snow beside it');
  const pth = (() => { S.trees.forEach(t => t.s = 1); T.NAV.dirty = true; const a = T.CX + 160, b = T.CY - 120; for (let x = a; x <= a + 80; x += 2) { S.snow[T.snowI(x, b)] = 0; S.snow[T.snowI(a, b + (x - a))] = 0; S.snow[T.snowI(a + 80, b + (x - a))] = 0; } return T.navPath(S, a, b + 80, a + 80, b + 80); })();
  ok(pth && pth.length >= 2, 'a tap across deep snow takes the trail round instead (an L of trodden snow)');
  T.newNight(21); put(x0, y0); run(1, { dx: 1, dy: 0 }); put(T.CX, 360); const d3 = T.depthAt(S, x0 + 20, y0); run(10);
  ok(T.depthAt(S, x0 + 20, y0) > d3 && T.depthAt(S, x0 + 20, y0) < T.W.snow0[T.snowI(x0 + 20, y0)] - 0.1, 'it snows: a trail fills in slowly');
  S.storm = 1; run(12, () => { S.fuel = 100; return {}; }); ok(T.depthAt(S, x0 + 20, y0) > T.W.snow0[T.snowI(x0 + 20, y0)] - 0.05, 'a storm buries the trails');
}
{
  // the stove: by it, carried wood goes in; what doesn't fit goes in the box; the box feeds it later
  T.newNight(21); put(T.STOVE.fx, T.STOVE.fy); ok(T.atStove(S.p.x, S.p.y), 'the spot in front of the stove counts as by it');
  S.fuel = 30; S.carry = { b: 1, l: 1 }; let ev = run(1);
  ok(S.carry.l === 0 && S.carry.b === 0 && S.fuel > 30 + TU.logFuel + TU.branchFuel - 2, 'by the stove, a log and a branch go in by themselves');
  ok(ev.filter(e => e.k === 'feed').length === 2, 'each piece is a feed');
  S.fuel = TU.fuelMax - 2; S.carry = { b: 2, l: 1 }; ev = run(1);
  ok(S.box.l === 1 && S.box.b === 2 && has(ev, 'stack'), 'a full stove: the wood is stacked in the box');
  S.box = { l: 3, b: 2 }; S.carry = { b: 1, l: 0 }; S.fuel = TU.fuelMax - 1; ev = run(0.6);
  ok(S.carry.b === 1 && has(ev, 'boxFull'), 'a full box: you keep the wood, and you are told');
  S.carry = { b: 0, l: 0 }; S.box = { l: 1, b: 0 }; S.fuel = 40; ev = run(0.5);
  ok(S.box.l === 0 && S.fuel > 40 + TU.logFuel - 2, 'the box feeds the stove while you stand by it');
  S.box = { l: 1, b: 0 }; S.fuel = 40; put(T.CX + 200, T.CY); run(1);
  ok(S.box.l === 0 && S.fuel > 50, 'the box feeds the stove by itself, even while you are out');
  ok(TU.box === 8 && TU.logFuel === 2 * TU.branchFuel * 2, 'the box holds 8 units; a log is worth four branches (and weighs two)');
}
{
  // the workbench: three upgrades, once each; logs from the box, then the sled; only in the cabin
  T.newNight(21); put(T.CX, 360); S.fuel = 100;
  ok(T.UPG.map(u => u.id).join() === 'axe,stove,warm' && T.UPG_MAX === 1, 'three things to build: a steel axe, a tiled stove, winter clothes');
  const c0 = T.nextUp(S, 'axe').cost; S.box = { l: c0 - 1, b: 0 }; S.carry = { b: 0, l: 0 }; let ev = run(0.1, { buy: 'axe' });
  ok(has(ev, 'poor') && T.upLv(S, 'axe') === 0 && S.box.l === c0 - 1, 'not enough logs: nothing is built, and you are told');
  S.carry = { b: 0, l: 2 }; S.fuel = 100; ev = run(0.02, { buy: 'axe' });
  ok(has(ev, 'buy') && T.upLv(S, 'axe') === 1 && S.box.l === 0 && S.carry.l === 1, 'built: paid from the wood box first, then the sled');
  S.carry = { b: 0, l: 9 }; S.fuel = 100; ev = run(0.02, { buy: 'axe' }); ok(!has(ev, 'buy') && T.nextUp(S, 'axe') === null && S.carry.l === 9, 'each is built once');
  put(T.CX, T.CAB.y1 + 40); run(0.02, { buy: 'warm' }); ok(T.upLv(S, 'warm') === 0 && S.carry.l === 9, 'only in the cabin');
  T.newNight(21); const tr = S.trees.find(t => t.size === 3), x0 = T.CX + 220, y0 = T.CY; S.fuel = 100;
  const before = { chop: T.chopOf(S, tr), chill: T.chillRate(S, x0, y0), burn: T.burnRate(S) };
  S.up = { axe: 1, stove: 1, warm: 1 };
  ok(T.chopOf(S, tr) < before.chop * 0.7, 'the steel axe chops much faster');
  ok(T.burnRate(S) < before.burn * 0.8, 'the tiled stove burns slower');
  ok(T.chillRate(S, x0, y0) < before.chill * 0.7, 'in winter clothes the cold bites far less');
}
{
  // a fire pit: a log off the sled, out in the forest; warms you up by it; burns down; a storm puts it out
  T.newNight(21); S.fuel = 100; put(T.CX, T.CAB.y1 + 14); S.carry = { b: 0, l: 2 };
  let ev = run(0.02, { fire: true }); ok(has(ev, 'noFire') && !S.fires.length, 'no fire right by the cabin');
  put(T.CX + 200, T.CY); S.carry = { b: 0, l: 0 }; ev = run(0.02, { fire: true }); ok(has(ev, 'noFire') && !S.fires.length, 'no log, no fire');
  S.carry = { b: 0, l: 2 }; ev = run(0.02, { fire: true }); ok(has(ev, 'fire') && S.fires.length === 1 && S.carry.l === 1, 'a fire costs a log');
  ev = run(0.02, { fire: true }); ok(S.fires.length === 1 && S.carry.l === 1, 'one fire at a spot');
  const f = S.fires[0]; put(f.x + 6, f.y); S.warmth = 40; S.gust = 0; run(2, () => { S.fuel = 100; return {}; });
  ok(S.warmth > 50, `by a fire you warm up, even far out (${S.warmth.toFixed(0)})`);
  put(f.x + 60, f.y); S.warmth = 60; run(1, () => { S.fuel = 100; return {}; }); ok(S.warmth < 60, 'step away and the cold is back');
  run(TU.fire.life, () => { S.fuel = 100; S.warmth = 100; return {}; }); ok(S.fires.length === 0, 'a fire burns down after a while');
  T.newNight(21); put(T.CX + 200, T.CY); S.carry = { b: 0, l: 1 }; run(0.02, { fire: true }); S.t = TU.storms[0][0] - 0.01; S.warned = 0;
  ev = run(0.1, () => { S.fuel = 100; S.warmth = 100; return {}; }); ok(S.storm && S.fires.length === 0 && ev.some(e => e.k === 'storm' && e.out === 1), 'a storm puts the fires out');
}
{
  // the great storm: the stove burns hungrier through it
  T.newNight(21); S.t = TU.storms[2][0] - 1; S.stormIdx = 2; S.warned = 2; S.fuel = 100; const r0 = T.burnRate(S); run(1.5, () => { S.warmth = 100; return {}; });
  ok(S.storm && T.burnRate(S) > r0 * 1.1, 'the great storm: the stove burns hungrier');
}
{
  // storms: warned, then on, then off, at the set times; much colder out in one
  T.newNight(21); const [s0, len] = TU.storms[0]; S.fuel = 100;
  let ev = run(s0 - TU.stormWarn - 0.5, () => { S.fuel = 100; return {}; }); ok(!has(ev, 'warn'), 'no warning too early');
  ev = run(1, () => { S.fuel = 100; return {}; }); ok(has(ev, 'warn'), `the first storm is warned of ${TU.stormWarn} s ahead`);
  ev = run(TU.stormWarn, () => { S.fuel = 100; return {}; }); ok(ev.some(e => e.k === 'storm' && e.on) && S.storm > 0, 'then it hits');
  put(T.CX, T.CAB.y1 + 40); const calm = (() => { const k = S.storm; S.storm = 0; const r = T.chillRate(S, S.p.x, S.p.y); S.storm = k; return r; })();
  ok(T.chillRate(S, S.p.x, S.p.y) > calm * 3, 'out in a storm the cold bites several times harder');
  S.logs.push({ x: T.CX + 200, y: T.CY, a: 0 });
  put(T.CX, 360); ev = run(len + 0.5, () => { S.fuel = 100; return {}; }); ok(ev.some(e => e.k === 'storm' && !e.on) && !S.storm, 'and it passes');
  ok(S.logs.length === 0 && ev.some(e => e.k === 'storm' && !e.on && e.buried === 1), 'a storm buries the logs left lying out');
  ok(S.warmth === 100, 'by the fire a storm does you no harm');
}
{
  // falling in the snow: a chance lost, the wood dropped, you wake by the stove; three falls and the night is lost
  T.newNight(21); S.carry = { b: 1, l: 1 }; put(T.CX + 200, T.CY); S.warmth = 0.3; const f0 = S.fuel;
  let ev = run(0.2); ok(has(ev, 'collapse') && S.chances === 2 && T.weight(S) === 0, 'freeze and you fall: a chance gone, and the wood you carried');
  ok(S.logs.length === 1 && S.branches.some(b => Math.hypot(b.x - T.CX - 200, b.y - T.CY) < 20), 'the load is left in the snow where you fell');
  ok(S.fuel < f0 - TU.collapseFuel + 1, 'and the fire burns low while you are gone');
  ev = run(TU.blackout + 0.2); ok(has(ev, 'wake') && T.inside(S.p.x, S.p.y) && S.warmth >= 50, 'you wake up inside, by the fire');
  for (let k = 0; k < 2; k++) { put(T.CX + 200, T.CY); S.warmth = 0.3; S.fuel = 100; run(TU.blackout + 0.4); }
  ok(S.dead === 'cold' && S.chances === 0, 'the third fall loses the night');
  T.newNight(21); S.fuel = 0.4; ev = run(1); ok(S.dead === 'fire' && ev.some(e => e.k === 'lose' && e.why === 'fire'), 'the fire going out loses the night');
  T.newNight(21); S.chances = 2; S.t = TU.night - 0.5; S.fuel = 50; ev = run(1); ok(S.won && has(ev, 'won') && T.starsFor(S) === 2, 'see dawn and win, a star per chance kept');
  T.newNight(21); ok(T.starsFor(S) === 0, 'no stars before dawn');
}
{
  // the night's moments, in order
  T.newNight(21); const ev = run(TU.night + 1, () => { S.fuel = 100; return {}; });
  const at = k => ev.findIndex(e => e.k === k);
  ok(S.won, 'a night by a fire that never dies is won');
  ok(['owl', 'wolves', 'aurora', 'bells', 'won'].every((k, i, a) => at(k) >= 0 && (i === 0 || at(k) > at(a[i - 1]))), 'owl, wolves, northern lights, church bells, dawn: in that order');
  ok(ev.filter(e => e.k === 'watch').map(e => e.i).join() === '1,2,3', 'three watch changes (checkpoints)');
  ok(ev.filter(e => e.k === 'storm' && e.on).length === 3, 'three storms');
  ok(ev.filter(e => e.k === 'gust').length >= 4, `gusts between them (${ev.filter(e => e.k === 'gust').length})`);
}

// ---- checkpoints: a snapshot restored plays out exactly as before (the bots too)
{
  T.newNight(108); const bot = T.makeBot('human', 3); for (let i = 0; i < 60 * 70; i++) { T.step(S, dt, bot(S)); S.ev.length = 0; }
  const snap = T.snapshot(S), a = T.playNight('human', 108, 7, snap), b = T.playNight('human', 108, 7, snap);
  ok(a.t === b.t && a.won === b.won && a.fuel === b.fuel && JSON.stringify(a.stats) === JSON.stringify(b.stats), 'a restored checkpoint plays out the same way twice');
  T.restore(snap); ok(S.t === snap.t && S.fuel === snap.fuel && S.trees.filter(t => t.s).length === snap.trees.filter(t => t.s).length, 'restore brings back the felled trees, the clock and the fire');
  ok(S.snow.constructor.name === 'Float32Array' && S.snow.every((v, i) => v === snap.snow[i]), 'and the trails in the snow');
}

// ---- the players, over 24 forests
{
  const N = quick ? 8 : 24, sd = seeds.slice(0, N);
  const play = k => sd.map((s, i) => T.playNight(k, s, i + 1));
  const sum = (r, f) => r.reduce((a, x) => a + f(x), 0);
  const res = {};
  for (const k of ['think', 'human', 'sloppy', 'reckless', 'branches', 'idle', 'masher']) {
    const r = play(k); res[k] = r;
    const won = sum(r, x => +x.won), st = [0, 0, 0, 0]; r.forEach(x => st[x.stars]++);
    console.log(`  ${k.padEnd(9)} won ${String(won).padStart(2)}/${N}  stars[0..3] ${st.join(' ')}  lost at ${r.filter(x => !x.won).map(x => x.h.toFixed(1) + x.dead[0]).join(' ') || '-'}`);
  }
  const won = k => sum(res[k], x => +x.won), stars = k => sum(res[k], x => x.stars) / N;
  ok(won('think') === N && res.think.every(x => x.stars === 3), 'the careful planner sees every dawn and keeps every chance');
  ok(res.think.filter(x => x.stats.far > 10).length >= N * 0.8, `the planner goes deep into the forest for the big trees (${res.think.filter(x => x.stats.far > 10).length}/${N} nights)`);
  ok(won('human') >= N - Math.ceil(N / 8), `a person-like player nearly always sees dawn (${won('human')}/${N})`);
  ok(won('sloppy') >= N * 0.7, `a sloppy player usually gets there (${won('sloppy')}/${N})`);
  ok(stars('reckless') < stars('human') - 1.5, `reckless play costs stars (${stars('reckless').toFixed(2)} vs ${stars('human').toFixed(2)})`);
  ok(won('reckless') <= N / 4, `ignoring the cold and the storms loses most nights (${won('reckless')}/${N})`);
  ok(stars('sloppy') <= stars('think') && won('human') < N + 1, 'careless play is no better than careful play');
  ok(res.think.every(x => x.stats.built >= 2), `the planner builds at the workbench every night (${Math.min(...res.think.map(x => x.stats.built))} or more)`);
  ok(won('idle') === 0, 'never leaving the stove loses: the fire needs wood');
  ok(won('masher') === 0, 'running about mashing the action loses');
  ok(won('branches') === 0, 'branches alone, near home, are not enough: you have to chop');
  ok(res.idle.every(x => x.h < 23), `the idle player is out of wood before midnight (by ${Math.max(...res.idle.map(x => x.h)).toFixed(1)})`);
  // the night is chill but not trivial: the planner has slack, but not a lot
  ok(sum(res.think, x => x.fuel) / N < 95, 'the planner does not end the night with a stove full to the brim every time');
  // a retried watch: from where the sloppy player stood at each checkpoint, careful play usually saves the night
  let saved = 0, tries = 0;
  for (const [i, s] of sd.slice(0, quick ? 4 : 12).entries()) {
    // play reckless, keeping the checkpoint at the start of each watch; if it dies, retry its last watch carefully
    T.newNight(s); const b2 = T.makeBot('reckless', i + 1); let snap = T.snapshot(S);
    while (!S.dead && !S.won) { T.step(S, dt, b2(S)); if (S.ev.some(e => e.k === 'watch')) snap = T.snapshot(S); S.ev.length = 0; }
    if (!S.dead) continue;
    tries++; if (T.playNight('think', s, 1, snap).won) saved++;
  }
  ok(tries === 0 || saved >= tries * 0.6, `retrying the watch with care usually saves a reckless night (${saved}/${tries})`);
}
console.log(`${n - fails}/${n} passed${fails ? `, ${fails} FAILED` : ''}`);
process.exit(fails ? 1 : 0);
