// Rules and balance tests in node: the layout, dropping, chains, bumps, the edges, the acts, the northern lights, the tricks,
// and whole nights by several kinds of player, including ones that should never win. -v lists every check.
// --seeds 150 plays more nights per player (60 by default; the numbers in the README come from 200).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../src/', import.meta.url), files = ['01_core.js', '02_tune.js', '03_sim.js', '04_bot.js'];
const ctx = { document: { getElementById: () => null }, location: { search: '' }, URLSearchParams, console, Math }; vm.createContext(ctx);
vm.runInContext(files.map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + '\n;globalThis.T={TUNE,HOUSES,ISLES,groundH,surfaceAt,newNight,simStep,catchNow,fallTo,dropNow,botNight,starsOf,wrapA,newBot,botThink,actOf,auroraAt,stormAt,gustAt,BRIDGES,GATES,BEAM,LIGHTHOUSE,bridgeAt,bridgeUnder,inBeam,trick,deliver,PERFECT};', ctx);
const T = ctx.T, U = T.TUNE, dt = 1 / 60; let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (process.argv.includes('-v')) console.log('ok   ' + m); };
const none = { x: 0, y: 0, drop: false }, PI = Math.PI;
for (const H of T.HOUSES) { ok(H.base > 1, `house ${H.i} stands on land (${H.base.toFixed(1)})`); ok(H.my - T.surfaceAt(H.mx, H.mz) > .8, `house ${H.i}: the chimney sticks out of the roof`);
  for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const x = H.x + a * H.w / 2 * H.c + b * H.d / 2 * H.s, z = H.z - a * H.w / 2 * H.s + b * H.d / 2 * H.c; ok(Math.abs(T.groundH(x, z) - H.base) < 3, `house ${H.i}: corner near its base (${(T.groundH(x, z) - H.base).toFixed(1)})`); } }
// line up over a house: the drop goes in; the same drop released right above it misses
const over = (H, back, up) => { const N = T.newNight(); N.h = 0; N.pitch = 0; N.p = [H.mx, H.my + up, H.mz - back]; return N; };
{ const H = T.HOUSES[0], N = over(H, 0, 8), lead = T.fallTo(N, H.my)[1]; ok(lead > 8, `presents carry the sleigh's speed: release ${lead.toFixed(0)} m early`);
  const A = over(H, lead, 8); T.simStep(A, { x: 0, y: 0, drop: true }, dt); for (let i = 0; i < 90; i++) T.simStep(A, none, dt); ok(A.done[0] && A.chain === 1 && A.low === 1, 'an early release goes down the chimney, as a low pass');
  const B = over(H, 0, 25); ok(T.catchNow(B) !== 0, 'releasing right above the chimney is too late');
  const D = over(H, 200, 20); D.chain = 3; T.dropNow(D); ok(D.thrown === 1 && D.drops.length === 1, 'a drop is on its way'); D.p[1] = 60; const E9 = over(H, 200, 60); let th = 0; for (let i = 0; i < 40; i++) { E9.gap = 0; T.dropNow(E9); th = E9.thrown; } ok(th === 40, 'presents never run out'); for (let i = 0; i < 200; i++) T.simStep(D, none, dt); ok(D.miss === 1 && D.chain === 0, 'a miss breaks the chain'); }
{ const H = T.HOUSES[2], N = over(H, 14, -2); N.p[0] = H.x; for (let i = 0; i < 60; i++) T.simStep(N, none, dt); ok(N.bumps === 1 && !N.over && N.p[1] > H.base + 5, 'clipping a roof bounces and costs, but the night goes on'); }
{ const N = T.newNight(); let far = 0; for (let i = 0; i < 100 / dt && !N.over; i++) { T.simStep(N, none, dt); far = Math.max(far, Math.hypot(N.p[0], N.p[2])); } ok(far < 330, `letting go never leaves the village (${far.toFixed(0)} m)`); }
{ const N = T.newNight(); let hi = 0, lo = 99; for (let i = 0; i < 20 / dt; i++) { T.simStep(N, { x: .3, y: i < 600 ? 1 : -1, drop: false }, dt); hi = Math.max(hi, N.p[1]); lo = Math.min(lo, N.p[1]); } ok(hi < U.CEIL + 3 && lo > 1.5, `the ceiling and the floor hold (${lo.toFixed(1)}..${hi.toFixed(1)} m)`); }
{ const a = T.newNight(), b = T.newNight(); for (let i = 0; i < 90; i++) { T.simStep(a, { x: 0, y: -1 }, dt); T.simStep(b, { x: 0, y: 1 }, dt); } ok(a.v > U.CRUISE + 4 && b.v < U.CRUISE - 3, `diving gains speed, climbing costs it (${a.v.toFixed(0)} / ${b.v.toFixed(0)})`); }
// ---- the layout of the new things: bridges between islands, garlanded trees
for (const B of T.BRIDGES) { const mid = [B.m[0], B.m[1]]; ok(T.groundH(B.a[0], B.a[1]) > 0 && T.groundH(B.b[0], B.b[1]) > 0 && T.groundH(...mid) === 0 && B.L > 25 && B.L < 70, `a bridge stands on land at both ends and crosses open sea (${B.L.toFixed(0)} m)`); }
for (const G of T.GATES) { const t = U.GATE_GAP / 2, a = [[0, 0], [t, 0], [-t, 0]].map(([k]) => T.groundH(G.x + G.ux * k, G.z + G.uz * k)); ok(a.every(h => h === G.g && h > 1) && T.HOUSES.every(H => Math.hypot(H.x - G.x, H.z - G.z) > 18), 'a pair of garlanded trees stands on flat land, clear of the houses'); }
// ---- the three acts
{ const A = T.auroraAt, S = T.stormAt, a = U.ACT; ok(T.actOf(1) === 0 && T.actOf(a[1] + 1) === 1 && T.actOf(a[2] + 1) === 2 && T.actOf(a[3] + 1) === 3 && T.actOf(U.DAWN - 1) === 3, 'four acts follow each other: calm, lights, storm, clear night');
  ok(A(5) === 0 && A(a[1] + 3) > .99 && A(a[2] + 3) === 0 && S(a[1] + 3) === 0 && S(a[2] + 8) > .99 && S(a[3] + 4) === 0 && S(U.DAWN) === 0, 'the lights live in the second act, the storm in the third, and the sky is clear for the lanterns');
  let m = 0; for (let t = 0; t < U.DAWN; t += .5) m = Math.max(m, Math.min(A(t), S(t))); ok(m < .5, `the lights and the storm never overlap (${m.toFixed(2)})`); }
// ---- there is no clock: the sky waits for the pilot
{ const N = T.newNight(); for (let i = 0; i < 400 / dt; i++) { T.simStep(N, { x: .4, y: 0, drop: false }, dt); } ok(!N.over && N.act === 0 && T.auroraAt(N.sky) === 0, `a night never ends by itself (${N.t.toFixed(0)} s, act ${N.act})`);
  for (const [n, a] of [[4, 1], [8, 2], [12, 3]]) { N.count = n; for (let i = 0; i < 120 / dt; i++) { T.simStep(N, { x: .4, y: 0, drop: false }, dt); } ok(N.act === a && (a !== 1 || T.auroraAt(N.sky) > .99) && (a !== 2 || T.stormAt(N.sky) > .99) && N.sky < U.DAWN, `${n} houses bring act ${a}, and it stays until you deliver on`); } }
// ---- a quick pilot sees every act
{ let all = true, storm = 9, dawn = 9, ahead = 0, back = 0; for (let s = 1; s <= 12; s++) { const N = T.newNight(), b = T.newBot('good', s); let last = 0, st = 0, dn = 0; const seen = new Set(); while (!N.over) { const o = T.botThink(N, b, 1 / 60); T.simStep(N, o, 1 / 60); N.ev.length = 0; seen.add(N.act); if (T.stormAt(N.sky) > .9) st += 1 / 60; if (N.act === 3) dn += 1 / 60; if (N.sky < last - 1e-9) back++; last = N.sky; if (N.sky > U.DAWN * .95) ahead++; } all = all && seen.size === 4; storm = Math.min(storm, st); dawn = Math.min(dawn, dn); }
  ok(all && storm > 5 && dawn > 3, `quick pilots fly through all four acts (at least ${storm.toFixed(1)} s of full storm, ${dawn.toFixed(1)} s of clear night)`); ok(!back && !ahead, 'the sky never runs backwards, and it never runs past its end'); }
// ---- the gusts: a real push, only in the storm, with a warning before each
{ const fly = t => { const N = T.newNight(); N.t = N.sky = t; N.p = [0, 45, 0]; let m = 0, bolt = -1, push = -1, clock = 0; for (let i = 0; i < 700; i++) { const p = N.p.slice(); T.simStep(N, { x: 0, y: 0, drop: false }, 1 / 60); clock += 1 / 60; if (bolt < 0 && N.ev.some(e => e.k === 'bolt')) bolt = clock; if (bolt >= 0 && push < 0 && N.gust > .3) push = clock; N.ev.length = 0; m = Math.max(m, N.gust); } return { m, bolt, push }; };
  const a = fly(8), b = fly(85); ok(a.m === 0 && a.bolt < 0, 'no gusts outside the storm'); ok(b.m > .9 && b.bolt >= 0, 'the storm pushes the sleigh');
  let calm = true; for (let k = 0; k < 20; k++) calm = calm && T.gustAt(k * U.GUST_EVERY + .55).g === 0; ok(calm, 'each gust comes at least half a second after its lightning'); ok(U.GUST < U.CRUISE * .5, 'a gust never beats the reindeer'); }
const run = (N, secs, c = none) => { for (let i = 0; i < secs / dt && !N.over; i++) { T.simStep(N, c, dt); } return N; };
// ---- tricks
const place = (x, y, z, h) => { const N = T.newNight(); N.p = [x, y, z]; N.h = h; N.pitch = 0; N.t = 5; return N; };
const got = (N, secs, c = none) => { const o = []; for (let i = 0; i < secs / dt && !N.over; i++) { T.simStep(N, c, dt); for (const e of N.ev) if (e.k === 'trick') o.push(e); N.ev.length = 0; } return o; };
{ const B = T.BRIDGES[1], n = Math.atan2(B.nx, B.nz), p0 = [B.m[0] - B.nx * 24, 7, B.m[1] - B.nz * 24];
  const N = place(...p0, n); const ev = got(N, 2); ok(ev.length === 1 && ev[0].kind === 'bridge' && ev[0].pts === U.TRICK_PTS, 'flying low under a bridge is a trick');
  const O = place(p0[0], 28, p0[2], n); O.pitch = 0; const e2 = got(O, 2); ok(e2.length === 0 && O.bumps === 0, 'flying over a bridge is not'); 
  const H = place(B.m[0] - B.nx * 20, T.bridgeUnder(.5) + 1.5, B.m[1] - B.nz * 20, n); got(H, 2); ok(H.bumps === 1, 'the deck of a bridge is solid, like a roof');
  const E = T.bridgeUnder(.5); ok(E > 15 && T.bridgeAt(B.m[0], B.m[1])[0] === E && T.bridgeAt(B.m[0] + B.nx * 20, B.m[1] + B.nz * 20) === null, 'the arch stands clear of the sea, and is only a few metres wide'); }
{ const G = T.GATES[0], n = Math.atan2(G.nx, G.nz), ev = got(place(G.x - G.nx * 24, G.g + 6, G.z - G.nz * 24, n), 2.5); ok(ev.length === 1 && ev[0].kind === 'gate', 'flying between two trees, lower than the garland, is a trick');
  ok(got(place(G.x - G.nx * 24, G.g + 24, G.z - G.nz * 24, n), 2.5).length === 0, 'over the top of them is not');
  ok(got(place(G.x - G.nx * 24 + G.ux * 9, G.g + 6, G.z - G.nz * 24 + G.uz * 9, n), 2.5).length === 0, 'nor is passing beside them'); }
{ const L = T.LIGHTHOUSE, y = T.BEAM.y, t = 3, a = t * U.BEAM_W, on = [L.x + Math.cos(a) * 30, y, L.z - Math.sin(a) * 30], off = [L.x + Math.cos(a + .6) * 30, y, L.z - Math.sin(a + .6) * 30];
  ok(T.inBeam(on, t) && !T.inBeam(off, t) && !T.inBeam([on[0], y + 12, on[2]], t) && !T.inBeam([L.x + Math.cos(a), y, L.z - Math.sin(a)], t), 'the beam is a sheet from the lamp: inside it, not beside, above or in the lantern');
  const N = place(L.x + 34, y, L.z - 6, PI); let ev = []; for (let i = 0; i < 12 / dt && !ev.length; i++) { N.p[1] = y; N.p[2] = L.z - 6; T.simStep(N, none, dt); N.p[0] += 0; for (const e of N.ev) if (e.k === 'trick') ev.push(e); N.ev.length = 0; N.h = PI; N.p[0] = Math.max(N.p[0], L.x + 12); } ok(ev.length && ev[0].kind === 'beam', 'the sweeping beam catches a sleigh flying through its path'); }
{ const N = place(-100, 4.8, -200, PI / 2); const ev = got(N, 2.4); ok(ev.length === 1 && ev[0].kind === 'spray', 'skimming the sea for a moment sprays the waves'); const M = place(-100, 12, -200, PI / 2); ok(got(M, 3).length === 0, 'flying a bit higher does not'); }
{ const N = T.newNight(); N.p = [0, 70, -200]; const g = []; for (let i = 0; i < 5; i++) { N.tcd.bridge = 0; const s0 = N.score; T.trick(N, 'bridge', N.p); g.push(N.score - s0); }
  ok(g[0] === U.TRICK_PTS && g[1] < g[0] && g[1] > 0 && g[2] === 0 && g[4] === 0, `repeating a trick soon pays less, then nothing (${g.join(', ')})`);
  const q0 = N.score; N.tw.bridge = 0; T.trick(N, 'bridge', N.p); ok(N.score === q0, 'and a trick has a cooldown');
  N.tw.bridge = 2; run(N, U.TRICK_HEAL * 2); ok(N.tw.bridge === 0, 'but it heals if you do something else'); const a = N.score; T.trick(N, 'beam', N.p); ok(N.score - a === U.TRICK_PTS, 'a different kind of trick pays in full'); }
// ---- the chain now runs out, and tricks keep it going
{ const mk = () => { const N = T.newNight(); N.p = [0, 70, -200]; N.t = 5; N.chain = 1; N.chainT = U.CHAIN_TIME; return N; }, circ = { x: .3, y: 0, drop: false }, steps = (N, s) => { for (let i = 0; i < s / dt; i++) { T.simStep(N, circ, dt); } };
  const A = mk(); steps(A, U.CHAIN_TIME + 1); ok(A.chain === 0, `a chain ends if no house follows in ${U.CHAIN_TIME} s`);
  const B = mk(); steps(B, U.CHAIN_TIME - 4); T.trick(B, 'gate', B.p); steps(B, 8); ok(B.chain === 1, 'a trick keeps it alive');
  const C = mk(); steps(C, U.CHAIN_TIME - 4); T.trick(C, 'gate', C.p); C.tw.gate = 3; C.tcd.gate = 0; steps(C, 1); const t0 = C.chainT; T.trick(C, 'gate', C.p); ok(C.chainT <= t0, 'a worn-out trick does not'); }
// whole nights, up to ten minutes. Nobody can lose; flying well shows in the chain, the stars, the score and the time
const SEEDS = +(process.argv.includes('--seeds') ? process.argv[process.argv.indexOf('--seeds') + 1] : 60), rows = {}; let ends = new Set();
for (const k of ['idle', 'spam', 'circle', 'mash', 'spray', 'clumsy', 'average', 'good']) {
  const real = ['clumsy', 'average', 'good'].includes(k), n = real ? SEEDS : 10; let done = 0, c = 0, t = 0, st = 0, s3 = 0, ms = 0, sc = 0, bc = 0; for (let s = 0; s < n; s++) { const N = T.botNight(k, s, real ? 600 : 240); ends.add(N.over); if (N.over === 'win') { done++; const q = T.starsOf(N); st += q; s3 += q === 3; } c += N.count; t += N.t; ms += N.miss; sc += N.score; bc += N.best; }
  rows[k] = { finished: done / n, houses: +(c / n).toFixed(1), time: +(t / n).toFixed(0), stars: done ? +(st / done).toFixed(2) : 0, three: +(s3 / n).toFixed(2), chain: +(bc / n).toFixed(1), misses: +(ms / n).toFixed(1), score: Math.round(sc / n) };
}
const ex = {}; for (const k of T.PERFECT) { const N = T.newNight(), b = T.newBot(k, 1); while (!N.over && N.t < 126) { T.simStep(N, T.botThink(N, b, dt), dt); N.ev.length = 0; } ex[k] = { over: N.over, houses: N.count, score: N.score, tricks: N.nt, ...N.tricks }; }
console.table(rows); console.table(ex);
ok([...ends].every(e => e === null || e === 'win'), 'a night only ever ends with every house lit');
ok(rows.idle.houses === 0 && rows.idle.finished === 0, 'doing nothing lights nothing, and costs nothing');
ok(rows.good.finished === 1 && rows.good.three > .8, `a good pilot lights them all, with three stars (${rows.good.three})`);
ok(rows.average.finished > .97, `an average pilot always gets there (${rows.average.finished})`); ok(rows.clumsy.finished > .9, `and so does a clumsy one, in ${rows.clumsy.time} s (${rows.clumsy.finished})`);
ok(rows.good.stars > rows.average.stars && rows.average.stars > rows.clumsy.stars, 'better flying gives more stars');
for (const k of ['spam', 'circle', 'mash', 'spray']) ok(rows[k].three === 0 && rows[k].score < rows.average.score / 2, `${k}: no three stars and far fewer points than an average pilot (${rows[k].score} against ${rows.average.score})`);
for (const k of T.PERFECT) ok(ex[k].houses === 0 && ex[k].score < rows.average.score / 4, `${k}: tricks alone score little (${ex[k].score})`);
ok(ex.tricks.beam > 0 && ex.tricks.bridge > 0 && ex.tricks.gate > 0 && ex.tricks.spray > 0, 'a pilot going round the tricks finds all four'); ok(ex.farm.bridge >= 5 && ex.farm.score < 250, `repeating one trick pays less and less (${ex.farm.bridge} passes, ${ex.farm.score} points)`);
console.log(fails ? `${fails} of ${n} checks FAILED` : `all ${n} checks passed`); process.exit(fails ? 1 : 0);
