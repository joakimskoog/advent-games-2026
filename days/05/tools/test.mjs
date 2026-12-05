// Headless data tests: the map (road, pads, coverage, the Next wave corner, scenery), the layout on every
// screen shape (fit, tap spacing, transpose round trip), towers and the economy, the night (waves, the clock,
// stealing and saving presents, splitting, each tower's job, the bell on the beat, Next wave, balance bots), the drawing code (finite geometry, vertex budgets)
// and the music data. Runs the game's own source in node (no GL, no DOM, no audio).
import { loadGame, plans, playNight, firstTimers } from './sim.mjs';
const A = loadGame();
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const t0 = Date.now();

// ---- the map
const pts = A.PATH.pts, o = [0, 0, 0, 0];
ok(A.PATH.total > 2600 && A.PATH.total - A.PATH.edge > 2000, `the road is ${A.PATH.total.toFixed(0)} units, ${(A.PATH.total - A.PATH.edge).toFixed(0)} of them on screen`);
ok(pts[0][1] > A.MAP.H + 400, 'the parade starts well below the screen, so it walks on rather than popping in');
{ let inside = true; for (const p of pts) if (p[1] < A.MAP.H && (p[0] < 20 || p[0] > A.MAP.W - 20 || p[1] < 20)) inside = false; ok(inside, 'the visible road stays inside the map, at least 20 units from its edges'); }
{ let minSelf = 1e9; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (A.PATH.len[j] - A.PATH.len[i] > 250) minSelf = Math.min(minSelf, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]));
  ok(minSelf > A.MAP.ROAD + 100, `no two stretches of road come closer than ${minSelf.toFixed(0)} units (room for a pad between)`); }
ok(Math.hypot(pts[pts.length - 1][0] - A.MAP.tree[0], pts[pts.length - 1][1] - A.MAP.tree[1]) < A.MAP.plazaR, 'the road ends in the town square at the tree');
ok(A.MAP.pads.length === 8, '8 build pads');
for (const [i, p] of A.MAP.pads.entries()) {
  const d = A.roadDist(p[0], p[1]), cov = A.coverage(p[0], p[1], 135);
  ok(d >= A.MAP.ROAD / 2 + A.MAP.PAD_R + 8 && d <= 100 && cov >= 150, `pad ${i}: ${d.toFixed(0)} units from the road; even the bell (range 135) covers ${cov} units of it`);
}
{ let minPad = 1e9; for (const a of A.MAP.pads) for (const b of A.MAP.pads) if (a !== b) minPad = Math.min(minPad, Math.hypot(a[0] - b[0], a[1] - b[1])); ok(minPad >= 2 * A.MAP.PAD_R + 80, `pads are at least ${minPad.toFixed(0)} units apart (towers never overlap)`); }
{ const free = (u, v) => u > A.MAP.W - 240 && v > A.MAP.H - 150; ok(A.MAP.pads.every(p => !free(p[0], p[1])) && pts.every(p => !free(p[0], p[1])), 'the bottom-right corner (under Next wave) has no pad and no road'); }
{ const bad = A.PROPS.filter(p => A.roadDist(p.x, p.y) < A.MAP.ROAD / 2 + p.r || A.MAP.pads.some(q => Math.hypot(q[0] - p.x, q[1] - p.y) < A.MAP.PAD_R + p.r + 10));
  const kinds = A.PROPS.reduce((m, p) => (m[p.kind] = (m[p.kind] || 0) + 1, m), {});
  ok(bad.length === 0 && kinds.house >= 8 && kinds.pine >= 30 && kinds.lamp >= 4, `scenery stays off the road and the pads (${JSON.stringify(kinds)})`); }

// ---- layout on every screen shape
for (const [w, h] of [[1280, 720], [1920, 1080], [390, 844], [844, 390], [768, 1024], [1024, 768], [360, 640]]) {
  A.layout(w, h); const L = A.LAY; let inside = true, minGap = 1e9;
  const sp = A.MAP.pads.map(p => { A.toScr(p[0], p[1]); return [A.SX, A.SY]; });
  for (const [x, y] of sp) if (x < 30 || x > w - 30 || y < 40 || y > h - 20) inside = false;
  for (const a of sp) for (const b of sp) if (a !== b) minGap = Math.min(minGap, Math.hypot(a[0] - b[0], a[1] - b[1]));
  const rt = A.MAP.pads.every(p => { A.toScr(p[0], p[1]); const m = A.toMap(A.SX, A.SY); return Math.abs(m[0] - p[0]) < 1e-6 && Math.abs(m[1] - p[1]) < 1e-6; });
  ok(inside && minGap >= 60 && rt && L.portrait === h > w * 1.05, `${w}x${h}: ${L.portrait ? 'portrait (transposed)' : 'landscape'}, scale ${L.s.toFixed(2)}, every pad on screen, pads ${minGap.toFixed(0)} px apart, taps map back exactly`);
}

// ---- towers and the economy
for (const k of A.TKEYS) {
  const T = A.TOWERS[k], [a, b] = T.lv;
  ok(b.range > a.range && (b.dmg > a.dmg || b.rate < a.rate) && T.cost >= 50 && T.up > T.cost * .9, `${T.name}: costs ${T.cost}, upgrade ${T.up}: range ${a.range} -> ${b.range}, damage ${a.dmg} -> ${b.dmg}, every ${a.rate} -> ${b.rate} s`);
}
{
  const G = A.makeGame({ canes: 200, parade: false });
  ok(A.build(G, 0, 'nut') && G.canes === 130 && G.pads[0].tower.type === 'nut', 'building a Nutcracker costs 70');
  ok(!A.build(G, 0, 'gram'), 'a pad holds one tower');
  ok(A.build(G, 1, 'mint') && G.canes === 40 && !A.build(G, 2, 'bell'), 'you cannot build what you cannot afford');
  G.canes = 100; ok(A.upgrade(G, 0) && G.pads[0].tower.lv === 1 && G.canes === 10 && !A.upgrade(G, 0), 'one upgrade per tower (90 for the Nutcracker)');
  const v = A.sellValue(G.pads[0].tower); ok(v === Math.floor((70 + 90) * A.SELL_BACK) && A.sell(G, 0) && G.canes === 10 + v && !G.pads[0].tower, `selling gives back 70%: ${v} for 160 spent`);
}

// ---- the night
const run = (G, secs, dt = 1 / 60) => { for (let i = 0; i < secs / dt; i++) A.step(G, dt, i % 24 === 0); };
const W = A.WAVES;
ok(W.length === 10 && W.every(w => w.every(g => g[0] in A.ENEMY && g[1] > 0 && g[2] >= 0 && g[3] >= 0)), `ten waves, each made of known enemies (${W.map(w => w.reduce((n, g) => n + g[1], 0)).join(', ')})`);
ok(A.FIRST_SEEN.imp === 1 && A.FIRST_SEEN.brute === 3 && A.FIRST_SEEN.goblin === 4, 'imps from wave 1, snowman brutes from wave 3, goblins from wave 4');
ok(A.FIRST_SEEN.float === 10 && A.WAVES.flat().filter(g => g[0] === 'float').length === 1, 'the Krampus float comes once, in wave 10');
{
  const G = A.makeGame({ waves: false }); const f = A.spawnEnemy(G, 'float', A.ENEMY.float.hp, A.PATH.edge + 50); let boss = false;
  for (const v of G.ev) if (v.k === 'boss') boss = true; G.ev.length = 0;
  let spits = 0; for (let i = 0; i < 60 * 14; i++) { A.step(G, 1 / 60); for (const v of G.ev) if (v.k === 'spit') spits++; G.ev.length = 0; }
  ok(boss && A.bossOf(G) === f && spits === 2 && G.enemies.filter(e => e.kind === 'imp').length === 2, `the float announces itself and coughs out an imp every ${A.ENEMY.float.spit} s (${spits} in 14 s)`);
  f.s = A.PATH.total - .1; A.step(G, 1 / 60); ok(f.loot.length === 3, 'at the tree it grabs three presents');
  f.hp = 0; f.die = .001; let down = false; for (let i = 0; i < 30; i++) { A.step(G, 1 / 60); for (const v of G.ev) if (v.k === 'bossdown') down = true; G.ev.length = 0; }
  ok(down && !A.bossOf(G), 'popping it ends the boss (and drops the loot)');
}
{
  const G = A.makeGame({ waves: false, canes: 999 }); A.build(G, 3, 'nut'); const P3 = A.MAP.pads[3];
  let bs = 0, bd = 1e9; for (let k = A.PATH.edge; k < A.PATH.total; k += 2) { A.pathAt(k, o); const d = Math.hypot(o[0] - P3[0], o[1] - P3[1]); if (d < bd) { bd = d; bs = k; } }
  const imp = A.spawnEnemy(G, 'imp', 50, bs + 20, 0), brute = A.spawnEnemy(G, 'brute', 300, bs - 20, 0);
  ok(A.target(G, P3[0], P3[1], 185, true) === brute && A.target(G, P3[0], P3[1], 185) === imp, 'the Nutcracker saves its walnuts for the toughest enemy; the others take the one in front');
}
{
  const G = A.makeGame(); ok(G.canes === A.NIGHT.canes && A.presentsHome(G) === 8 && A.clockMinutes(G) === 0, `the night starts at 11:00 pm with 8 presents and ${G.canes} canes`);
  run(G, A.NIGHT.prep - 1); ok(G.wave === 0 && G.enemies.length === 0, `${A.NIGHT.prep} s to build before the first wave`);
  ok(A.canCallNext(G) && A.nextBonus(G) > 0, 'Next wave can start the night early, for a bonus');
  run(G, 2); ok(G.wave === 1 && G.enemies.length > 0, 'wave 1 sets off by itself');
  ok(!A.canCallNext(G) && A.callNext(G) === -1, 'Next wave waits while the wave is still setting off');
  let prev = -1, mono = true; for (let i = 0; i < 60 * 900 && G.wave < 10; i++) { A.step(G, 1 / 60, i % 24 === 0); const m = A.clockMinutes(G); if (m < prev - 1e-9) mono = false; prev = m; }
  ok(mono && G.wave === 10 && prev >= 53.9 && prev < 54.5, `the clock only goes forward, six minutes a wave (wave 10 at 11:${Math.floor(prev)})`);
  run(G, A.waveSpan(10) + 5); const m = A.clockMinutes(G); ok(!G.over ? m < 60 && m >= 58.9 : true, `the last wave holds the clock at 11:59 until the road is clear (${m.toFixed(1)})`);
  run(G, 300); ok(G.over && A.clockMinutes(G) === 60, 'midnight comes once the road is clear, whatever happened');
  ok(A.presentsHome(G) === 0 && G.lost === 8, 'with no towers the thieves get all 8 presents');
}
{
  const G = A.makeGame({ waves: false }); const e = A.spawnEnemy(G, 'imp', 9999, A.PATH.total - 1);
  A.step(G, 1 / 30); ok(e.dir === -1 && e.loot.length === 1 && G.presents.filter(p => p === 'carried').length === 1, 'an imp at the tree grabs one present and turns for home');
  const g = A.spawnEnemy(G, 'goblin', 9999, A.PATH.total - 1); A.step(G, 1 / 30);
  ok(g.loot.length === 2 && A.presentsInPile(G) === 5, 'a goblin grabs two');
  const s0 = g.s; for (let i = 0; i < 30; i++) A.step(G, 1 / 60); const back = (s0 - g.s) * 2;
  ok(back > A.ENEMY.goblin.spd * 1.3, `goblins sprint home with the loot (${back.toFixed(0)} units a second, ${A.ENEMY.goblin.spd} on the way in)`);
}
{
  const G = A.makeGame({ waves: false, canes: 999 }); const e = A.spawnEnemy(G, 'imp', 1, A.PATH.total - 2); A.step(G, 1 / 30);
  ok(e.loot.length === 1, 'a thief with a present...');
  // a tower right there pops it
  let best = 0, bd = 1e9; for (let i = 0; i < 8; i++) { const d = Math.hypot(A.MAP.pads[i][0] - e.x, A.MAP.pads[i][1] - e.y); if (d < bd) { bd = d; best = i; } }
  A.build(G, best, 'gram'); G.pads[best].tower.cd = 0;
  let dropped = false, home = false; for (let i = 0; i < 60 * 5; i++) { A.step(G, 1 / 60); for (const v of G.ev) { if (v.k === 'drop') dropped = true; if (v.k === 'home') home = true; } G.ev.length = 0; }
  ok(dropped && home && A.presentsInPile(G) === 8 && G.saves === 1, '...drops it when popped, and it flies back under the tree');
}
{
  const G = A.makeGame({ waves: false }); const e = A.spawnEnemy(G, 'imp', 9999, A.PATH.total - 2); A.step(G, 1 / 30);
  run(G, 60); ok(G.enemies.length === 0 && G.lost === 1 && A.presentsHome(G) === 7, 'a thief that gets off the road takes the present for good');
}
{
  const G = A.makeGame({ waves: false }); G.presents.fill('lost'); const e = A.spawnEnemy(G, 'goblin', 9999, A.PATH.total - 2); A.step(G, 1 / 30);
  ok(e.dir === -1 && e.loot.length === 0, 'with nothing left under the tree they turn back empty-handed');
}
{
  const G = A.makeGame({ waves: false, canes: 999 }); const b = A.spawnEnemy(G, 'brute', 1, A.PATH.edge + 900);
  // pop it and let the pop finish
  b.hp = 0; b.die = .001; for (let i = 0; i < 20; i++) A.step(G, 1 / 60);
  const balls = G.enemies.filter(e => e.kind === 'ball'); ok(balls.length === 3 && balls.every(x => Number.isFinite(x.x)), 'a snowman brute splits into three snowballs that roll on');
  const s0 = balls[0].s; run(G, .5); ok(balls[0].s - s0 > A.ENEMY.ball.spd * .4, 'the snowballs roll faster than the brute walked');
}
{
  const G = A.makeGame({ waves: false }); const fwd = A.spawnEnemy(G, 'imp', 999, A.PATH.edge + 1500), thief = A.spawnEnemy(G, 'imp', 999, A.PATH.edge + 1450); thief.dir = -1; thief.loot.push(0); G.presents[0] = 'carried';
  A.placeEnemy(thief); ok(A.target(G, (fwd.x + thief.x) / 2, (fwd.y + thief.y) / 2, 400) === thief, 'towers aim at a thief before anyone else');
}
{
  const G = A.makeGame({ prep: 0 }); run(G, 0.5); const times = [];
  for (let i = 0; i < 60 * 3; i++) { A.step(G, 1 / 60); if (G.enemies.length > 0) times.push(G.enemies[0].s); }
  const sp = (times[60] - times[0]); ok(sp > A.ENEMY.imp.spd * .9 && sp < A.ENEMY.imp.spd * 1.1, `a coal imp walks about ${sp.toFixed(0)} units a second (fast)`);
}
for (const k of A.TKEYS) {
  const G = A.makeGame({ prep: 0, canes: 999 }); A.build(G, 3, k); let hits = 0, slowed = 0;
  for (let i = 0; i < 40 * 60; i++) { A.step(G, 1 / 60, i % 24 === 0); for (const e of G.ev) if (e.k === 'hit') hits++; G.ev.length = 0; slowed = Math.max(slowed, G.enemies.filter(e => e.slow > 0).length); }
  if (k === 'bell') ok(hits > 10 && slowed >= 3 && G.kills === 0, `Jingle Bell alone is support: it rings ${hits} hits and slows up to ${slowed} imps at once, but kills none`);
  else ok(G.kills > 0, `${A.TOWERS[k].short} alone on pad 3 stops imps (${G.kills} kills in 40 s)`);
}
{
  const G = A.makeGame({ waves: false, canes: 999 }); A.build(G, 3, 'mint'); G.pads[3].tower.cd = 0;
  const s0 = A.PATH.edge + 1000; for (let i = 0; i < 5; i++) A.spawnImp(G, 500, s0 + i * 6);
  const hits = new Set(); for (let i = 0; i < 300 && hits.size === 0; i++) { A.step(G, 1 / 60); for (const e of G.ev) if (e.k === 'hit' && e.kind === 'mint') hits.add(e.id); }
  ok(hits.size >= 3, `one peppermint splashes ${hits.size} imps in a bunch`);
}
{
  const G = A.makeGame({ waves: false, canes: 999 }); A.build(G, 3, 'bell'); const e = A.spawnImp(G, 9999, 0);
  let best = 0, bd = 1e9; for (let k = A.PATH.edge; k < A.PATH.total; k += 2) { A.pathAt(k, o); const d = Math.hypot(o[0] - A.MAP.pads[3][0], o[1] - A.MAP.pads[3][1]); if (d < bd) { bd = d; best = k; } }
  e.s = best; e.off = 0; G.pads[3].tower.cd = 0;
  A.step(G, 1 / 60, false); ok(G.pads[3].tower.fire === 0, 'the bell waits for the beat');
  A.step(G, 1 / 60, true); ok(G.pads[3].tower.fire > 0 && e.slow > 0, 'it rings on the beat and slows the imp');
  const s1 = e.s; for (let i = 0; i < 30; i++) A.step(G, 1 / 60); const slowed = e.s - s1;
  ok(slowed < A.ENEMY.imp.spd * .5 * .62, `a slowed imp walks ${(slowed * 2).toFixed(0)} units a second instead of about ${A.ENEMY.imp.spd}`);
}
{
  const G = A.makeGame({ prep: 10 }); A.step(G, 1 / 60); const c0 = G.canes, bonus = A.callNext(G);
  ok(G.wave === 1 && bonus >= 10 && G.canes === c0 + bonus, `Next wave sends the first wave now, with ${bonus} canes for the time saved`);
}
// ---- balance: bots play the whole night
{
  const P = plans(A), res = {};
  for (const [n, eager] of [['sensible', false], ['expert', false], ['sensible', true], ['lazy', false], ['none', false]]) res[n + (eager ? '*' : '')] = playNight(A, P[n], { eager });
  const r = res;
  ok(r.sensible.over && r.sensible.saved >= 6, `a sensible player (a mix of towers, then upgrades) saves ${r.sensible.saved} of 8`);
  ok(r.expert.saved >= 6, `an expert build saves ${r.expert.saved} of 8`);
  ok(r['sensible*'].saved >= 3, `calling every wave early is riskier but playable: ${r['sensible*'].saved} of 8 in ${(r['sensible*'].t / 60).toFixed(1)} min`);
  ok(r.lazy.saved <= 2, `two towers all night are not enough: ${r.lazy.saved} of 8`);
  ok(r.none.saved === 0 && r.none.over, 'no towers: every present is stolen, and midnight still comes');
  const mins = r.sensible.t / 60; ok(mins >= 6.5 && mins <= 11, `the night lasts ${mins.toFixed(1)} minutes without calling waves early`);
  const ft = firstTimers(A, 12), mean = ft.reduce((a, b) => a + b, 0) / ft.length;
  ok(mean >= 6 && mean < 8 && ft[0] >= 3, `first-time players (random pads, looking every 6 s) save ${mean.toFixed(1)} on average, worst ${ft[0]}, best ${ft[ft.length - 1]}: a challenge, never a wipe-out`);
  const mid = r.sensible.perWave.find(w => w.wave === 5); ok(mid && r.sensible.built >= 8 && r.sensible.G.canes < 600, `money stays tight: ${r.sensible.G.canes} canes left at midnight`);
}

// ---- drawing: finite geometry and per-character budgets
{
  A.R.dpr = 2; A.layout(1280, 720); A.beatSet(1.3, .2, 3);
  const meas = (name, f, budget) => {
    const b = A.R.dyn; b.reset(); A.R.b = b; A.gident(); A.gscale(.95); f();
    let bad = 0; for (let i = 0; i < b.nv * 3; i++) if (i % 3 < 2 && !Number.isFinite(b.f32[i])) bad++;
    let idx = 0; for (let i = 0; i < b.ni; i++) if (b.ib[i] >= b.nv) idx++;
    ok(bad === 0 && idx === 0 && b.ni % 3 === 0 && b.nv <= budget, `${name}: ${b.nv} vertices, ${b.ni / 3} triangles (budget ${budget}), all finite`);
  };
  const en = o => Object.assign({ id: 3, run: 1.2, die: 0, hit: 0, hop: 0, hp: 40, max: 58, slow: 1, loot: [], turn: 0 }, o);
  meas('coal imp (hurt, slowed)', () => A.drawImp(en({})), 2600);
  meas('coal imp carrying a present', () => A.drawImp(en({ loot: [2] })), 2600);
  meas('snowman brute (hurt, slowed, carrying)', () => A.drawBrute(en({ loot: [1] })), 3600);
  meas('snowball', () => A.drawBall(en({ loot: [0] })), 1800);
  meas('gift-bag goblin with two presents', () => A.drawGoblin(en({ loot: [3, 4] })), 3200);
  meas('Krampus float with three presents', () => A.drawFloat(en({ loot: [0, 1, 2], mouth: .5 })), 6000);
  for (const k of A.TKEYS) for (const lv of [0, 1]) meas(`${A.TOWERS[k].short}${lv ? ' (upgraded)' : ''}`, () => A.DRAW_TOWER[k]({ type: k, lv, fire: .5, swing: .5, twin: 1, id: 1 }, -.3), 4200);
  meas('pad', () => A.drawPad(true, true, true), 900);
  meas('house', () => A.drawHouse({ seed: 3, k: 1 }), 2600);
  meas('pine', () => A.drawPine({ seed: 3, s: 1 }), 400);
  meas('town tree and presents', () => { A.drawTree(.5); A.drawPresents(Array(8).fill('pile')); }, 5000);
  meas('clock tower', () => A.drawClock(11, 20), 2000);
  for (const s of ['walnut', 'snow', 'mint']) meas(`${s} shot`, () => A.drawShot({ kind: s, rot: 1 }), 400);
}

// ---- the music
{
  let beats = 0; for (const [, d] of A.DECK) beats += d;
  ok(beats === 64 && A.BARS.length === 16 && A.BARS.every(b => b.length === 2 && b.every(c => Array.isArray(c))), `"Deck the Halls": 16 bars, 64 beats, two chords a bar`);
  { let bar = 0, ok2 = true; for (const m of A.MEL) { const end = m.b + m.d; if (Math.floor(m.b / 4) !== Math.floor((end - 1e-6) / 4)) ok2 = false; } ok(ok2, 'no note crosses a bar line'); }
  ok(Math.abs(A.swing(2.5) - (2 + 2 / 3)) < 1e-9 && A.swing(3) === 3 && A.swing(1.25) === 1.25, 'off-beat eighths swing to two thirds of the beat');
  ok(A.BPM === 150 && Math.abs(A.BEAT - .4) < 1e-9, 'the band plays at 150 bpm; everything bounces every 0.4 s');
}

console.log(`\n${fails ? fails + ' FAILED' : 'all passed'} (${Date.now() - t0} ms)`);
process.exit(fails ? 1 : 0);
