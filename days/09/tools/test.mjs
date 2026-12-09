// Data, physics and balance tests (Node, no browser): the run's terrain and kickers, the landing judge,
// spins, scoring and the combo, and whole runs by bots of several skills (including exploit players).
// Loads every src/*.js except the boot file into one sandbox with tiny DOM stubs.
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../src/', import.meta.url);
const files = readdirSync(dir).filter(f => f.endsWith('.js') && !f.startsWith('20_') && !f.endsWith('_dev.js')).sort();
const el = () => new Proxy({ style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, addEventListener() {} }, { get: (t, k) => k in t ? t[k] : '', set: (t, k, v) => { t[k] = v; return true; } });
const ctx = {
  window: { addEventListener() {}, innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 }, document: { getElementById: el, addEventListener() {}, body: el(), createElement: el, querySelector: () => null, hidden: false },
  location: { search: '' }, navigator: { userAgent: 'node', platform: 'node', maxTouchPoints: 0 }, matchMedia: () => ({ matches: false }), atob: s => Buffer.from(s, 'base64').toString('binary'), btoa: s => Buffer.from(s, 'binary').toString('base64'),
  setTimeout: () => 0, performance: { now: () => 0 }, Audio: class {}, console, URLSearchParams, Float32Array, Uint16Array, Math, JSON, Set, Map, Number, Array, Object, Proxy, Buffer,
};
vm.createContext(ctx);
const src = 'const DEV = false;\n' + files.map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { RUN, KICKERS, BIG, ROLLERS, SECTIONS, TREES, ROCKS, CROWD, groundH, snowH, groundN, clX, halfW, profY, kickerH, kickerAt, placeThings, buildWorld, BULBS,
  PHYS, newRider, riderStep, speedOf, newScore, scoreLanding, scoreTick, scoreBail, judgeTrick, trickParts, bank, newBot, botThink, predictLanding, SKILLS, V, RANKS, rankOf, obstacleAt, M, buildModels, TAU };`;
vm.runInContext(src, ctx);
const T = ctx.T;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (process.argv.includes('-v')) console.log('ok   ' + m); };
const args = process.argv.slice(2);

if (args.includes('--trace')) {
  T.placeThings();
  const P = T.newRider(T.RUN.start, 0), b = T.newBot(args[args.indexOf('--trace') + 1] || 'good', 1), dt = T.PHYS.dt; let t = 0, lastZ = -1e9;
  while (t < 300 && !P.finished) { T.botThink(P, b, dt); b.was = b.jump; T.riderStep(P, { steer: b.steer, flip: b.flip, jump: b.jump }, dt); t += dt;
    for (const e of P.events) { if (e.type === 'takeoff') console.log('  takeoff z', P.p[2].toFixed(1), 'kick', e.kick ? e.kick.z : '-', 'v', T.speedOf(P).toFixed(1), 'vy', P.v[1].toFixed(1), 'plan', b.plan); if (e.type === 'land') console.log('  land z', P.p[2].toFixed(1), e.grade, 'air', e.air.t.toFixed(2), 'spin', (e.air.spin * 180 / Math.PI).toFixed(0), 'flip', (e.air.flip * 180 / Math.PI).toFixed(0), T.trickParts(e.air).name); if (e.type === 'bail') console.log('  bail', e.why); }
    const fz = args.includes('--fine') ? +args[args.indexOf('--fine') + 1] : -1, fw = args.includes('--w') ? +args[args.indexOf('--w') + 1] : 8, every = args.includes('--every') ? +args[args.indexOf('--every') + 1] : 6;
    if (P.p[2] > fz && P.p[2] < fz + fw && Math.round(t * 120) % every === 0) { const tr = Math.atan2(P.v[0], P.v[2]); console.log('   .', P.p[2].toFixed(2), 'u', (P.p[0] - T.clX(P.p[2])).toFixed(2), 'y-gnd', (P.p[1] - T.groundH(P.p[0], P.p[2])).toFixed(3), 'v', T.speedOf(P).toFixed(2), 'vy', P.v[1].toFixed(2), P.ground ? 'g' : 'air', 'kick', P.kick ? P.kick.z : '-', 'st', b.steer.toFixed(2), 'h-tr', ((P.h - tr) * 57.3).toFixed(1), 'jump', b.jump, P.charging, P.queued.toFixed(2), 'aim', b.uT, 'hd', (b.hd * 57.3).toFixed(1), 'h', (P.h * 57.3).toFixed(1), 'tr', (tr * 57.3).toFixed(1), 'cl', T.clX(P.p[2]).toFixed(1), 'hw', T.halfW(P.p[2]).toFixed(1)); }
    if (P.p[2] - lastZ > 40) { lastZ = P.p[2]; console.log('z', P.p[2].toFixed(0), 't', t.toFixed(1), 'v', T.speedOf(P).toFixed(1), P.ground ? 'g' : 'air', 'u', (P.p[0] - T.clX(P.p[2])).toFixed(1)); } }
  process.exit(0);
}
// ---- the terrain
T.placeThings();
let maxStep = 0, minG = 9, maxG = -9;
for (let z = 0; z < T.RUN.finish; z += 0.5) { const a = T.profY(z), b = T.profY(z + 0.5); maxStep = Math.max(maxStep, Math.abs(a - b)); const g = (a - b) / 0.5; minG = Math.min(minG, g); maxG = Math.max(maxG, g); }
ok(minG > 0, `the run always goes downhill (gradient ${minG.toFixed(3)}..${maxG.toFixed(3)})`);
const drop = T.profY(0) - T.profY(T.RUN.finish);
ok(drop > 250 && drop < 650, `the run drops ${drop.toFixed(0)} m over ${T.RUN.finish} m`);
let bad = 0; for (let z = 0; z < T.RUN.end; z += 1.7) for (let u = -60; u <= 60; u += 3.1) if (!Number.isFinite(T.groundH(T.clX(z) + u, z))) bad++;
ok(bad === 0, 'the height function is finite everywhere');
for (const k of T.KICKERS) {
  const x = T.clX(k.z) + k.u, top = T.groundH(x, k.z - 0.05) - T.snowH(x, k.z - 0.05);
  ok(Math.abs(top - k.H) < 0.05, `kicker at ${k.z}: lip ${top.toFixed(2)} m high (${k.H})`);
  ok(T.kickerAt(x, k.z - k.len / 2) === k, `kicker at ${k.z}: found on its ramp`);
}
const inRun = T.TREES.filter(t => !t.far && Math.abs(t.x - T.clX(t.z)) < T.halfW(t.z) - 1);
ok(inRun.length > 30 && inRun.every(t => t.z > 780 && t.z < 1160), `${inRun.length} trees stand in the run, all in the Pine Glade`);
ok(T.KICKERS.every(k => !T.TREES.some(t => !t.far && t.z > k.z0 - 30 && t.z < k.z + 22 && Math.abs(t.x - T.clX(t.z) - k.u) < k.w / 2 + 3)), 'no tree stands on a kicker\'s approach or landing');
const world = T.buildWorld();
const tris = (world.near.f32.length + world.far.f32.length) / 30;
ok(tris > 50000 && tris < 450000, `static world ${Math.round(tris / 1000)}k triangles (${world.near.chunks.length} + ${world.far.chunks.length} chunks)`);
ok(world.near.f32.every(Number.isFinite) && world.far.f32.every(Number.isFinite), 'the static world has no NaN');

// ---- the dynamic meshes drawn every frame: the rider and the crowd by the finish
T.buildModels();
const vc = a => a.length / 10, nearV = vc(T.M.fan.red) + 2 * vc(T.M.fanArm), farV = vc(T.M.fanFar.red) + 2 * vc(T.M.fanArmFar);
// worst case: every fan drawn, 20 of them (those in front of the camera within FAN_NEAR of it, at the narrowest point) up close
const worst = Math.min(20, T.CROWD.length) * nearV + Math.max(0, T.CROWD.length - 20) * farV;
console.log(`dynamic meshes: a near fan ${nearV} verts, a far fan ${farV}, ${T.CROWD.length} fans: worst frame ${worst} verts`);
ok(worst < 40000, `the whole crowd costs under 40k dynamic verts a frame (${worst})`);
// ---- physics: a rider left alone gets down the mountain
function run(skill, seed, opts = {}) {
  const P = T.newRider(opts.z ?? T.RUN.start, 0), S = T.newScore(), b = T.newBot(skill, seed), dt = T.PHYS.dt, log = [];
  if (opts.speed) P.v = [Math.sin(P.h) * opts.speed, 0, Math.cos(P.h) * opts.speed];
  let t = 0, vmax = 0, airs = 0, kickAirs = 0, firstWin = null;
  while (t < (opts.maxT || 400) && !P.finished) {
    T.botThink(P, b, dt); const inp = { steer: b.steer, flip: b.flip, jump: b.jump }; b.was = b.jump;
    T.riderStep(P, inp, dt); t += dt;
    for (const e of P.events) {
      if (e.type === 'takeoff') { airs++; if (e.kick) kickAirs++; }
      if (e.type === 'land') { const r = T.scoreLanding(S, e); log.push({ t: +t.toFixed(1), z: Math.round(P.p[2]), g: e.grade, air: +e.air.t.toFixed(2), h: Math.round(Math.abs(e.air.spin) / Math.PI), f: Math.round(Math.abs(e.air.flip) / T.TAU), trick: r.trick && r.trick.name, pts: r.trick && r.trick.pts, bank: r.banked }); }
      if (e.type === 'bail' && e.why !== 'land') { T.scoreBail(S); log.push({ t: +t.toFixed(1), z: Math.round(P.p[2]), g: 'bonk:' + e.why }); }
    }
    T.scoreTick(S, P, dt);
    vmax = Math.max(vmax, T.speedOf(P));
    if (firstWin === null && t > 60) firstWin = S.score;
  }
  if (S.pot > 0) T.bank(S, 1);
  return { t, P, S, log, vmax, airs, kickAirs, score: S.score, firstMin: firstWin };
}
const good = run('good', 1);
ok(good.P.finished, `the good bot reaches the finish (${good.t.toFixed(0)} s, z ${good.P.p[2].toFixed(0)})`);
ok(good.t > 90 && good.t < 200, `a run takes ${good.t.toFixed(0)} s`);
ok(good.vmax > 15 && good.vmax < 30, `top speed ${(good.vmax * 3.6).toFixed(0)} km/h`);
const lips = new Set(T.KICKERS.map(k => k.z)).size;
ok(good.kickAirs >= lips - 1, `the good bot flies off ${good.kickAirs} of ${lips} kicker lines`);
const flipsDone = good.log.filter(l => l.f > 0 && l.g !== 'bail');
ok(flipsDone.length >= 2, `the good bot lands flips (${flipsDone.map(l => l.trick).join(', ')})`);
const bigL = good.log.find(l => l.z > T.BIG.z + 10 && l.z < T.BIG.z + 120 && l.air > 2);
ok(bigL && bigL.air > 2.3 && bigL.air < 4.5, `the Big One gives ${bigL ? bigL.air : '-'} s of air`);
ok(bigL && (bigL.h >= 5 || bigL.f >= 2), `the good bot throws a big trick on the Big One (${bigL ? bigL.trick : '-'})`);
const kAirs = good.log.filter(l => l.air > 0.9).map(l => l.air);
ok(kAirs.length && Math.min(...kAirs) > 0.9, `kicker airs ${Math.min(...kAirs).toFixed(2)}..${Math.max(...kAirs).toFixed(2)} s`);
if (args.includes('--log')) console.log(JSON.stringify(good.log, null, 0));

// ---- flips by hand: hold up off a kicker, let go, and the rider finishes the turn and lands it; land mid-flip and it's a bail
function kickerAir(flipFor, opts = {}) {
  const P = T.newRider(262, 0), dt = T.PHYS.dt; P.v = [Math.sin(P.h) * 12, 0, Math.cos(P.h) * 12];
  let t = 0, land = null, held = 0, took = false;
  while (t < 20 && !land) {
    const air = !P.ground && P.state === 'ride'; if (air) { took = true; held += dt; }
    T.riderStep(P, { steer: 0, flip: air && held < flipFor ? (opts.dir || 1) : 0, jump: !took }, dt); t += dt;
    if (opts.force && P.air && P.air.t > 0.5) { P.air.flip = opts.force; P.air.fw = 0; P.air.ftarget = null; opts.force = 0; opts.hold = true; }
    if (opts.hold && P.air) P.air.ftarget = P.air.flip;
    for (const e of P.events) if (e.type === 'land') land = e;
  }
  return land;
}
{
  const l = kickerAir(0.35);
  ok(l && Math.round(Math.abs(l.air.flip) / T.TAU) === 1 && l.grade !== 'bail', `a short press of up off the kicker at 300 finishes a backflip and lands it (${l && T.trickParts(l.air).name}, ${l && l.grade}, ${l && l.air.t.toFixed(2)} s air)`);
  const f = kickerAir(0.35, { dir: -1 }); ok(f && T.trickParts(f.air).name === 'Frontflip' && f.grade !== 'bail', `down flips forwards (${f && T.trickParts(f.air).name}, ${f && f.grade})`);
  const b = kickerAir(0, { force: Math.PI }); ok(b && b.grade === 'bail', `landing upside down is a bail (${b && b.grade})`);
  const S = T.newScore(), A = { spin: Math.PI * 2, flip: T.TAU, sw0: false, t: 1.6, kick: T.KICKERS[3] };
  const tr = T.judgeTrick(A, 'clean', S.names), sp = T.judgeTrick({ ...A, flip: 0 }, 'clean', S.names), fl = T.judgeTrick({ ...A, spin: 0 }, 'clean', S.names);
  ok(tr.name === 'Frontside 360 Backflip' && tr.pts > sp.pts + fl.pts, `a spin and a flip in one air is a combo worth more than both (${tr.name} ${tr.pts} vs ${sp.pts} + ${fl.pts})`);
  ok(T.judgeTrick({ ...A, spin: 0, flip: -2 * T.TAU, sw0: true }, 'clean', S.names).name === 'Switch Double Frontflip', 'flips are named by count and direction');
}
// ---- balance: several players
const players = ['good', 'attract', 'cautious', 'greedy', 'chainer', 'flat', 'masher', 'idle'];
const res = {};
for (const p of players) {
  const rs = [1, 2, 3, 4, 5, 6].map(s => run(p, s, p === 'masher' ? { maxT: 150 } : {}));
  res[p] = { score: Math.round(rs.reduce((a, r) => a + r.score, 0) / rs.length), done: rs.filter(r => r.P.finished).length, bails: (rs.reduce((a, r) => a + r.S.bails, 0) / rs.length).toFixed(1), t: (rs.reduce((a, r) => a + r.t, 0) / rs.length).toFixed(0), first: Math.round(rs.reduce((a, r) => a + r.firstMin, 0) / rs.length), cleans: (rs.reduce((a, r) => a + r.S.cleans, 0) / rs.length).toFixed(1) };
}
console.log('player     score   done bails cleans time  1st-min');
for (const p of players) console.log(`${p.padEnd(9)} ${String(res[p].score).padStart(7)}  ${res[p].done}/6  ${res[p].bails.padStart(4)} ${res[p].cleans.padStart(5)} ${res[p].t.padStart(4)}s ${String(res[p].first).padStart(7)}`);
ok(res.good.done === 6 && res.idle.done === 6 && res.cautious.done === 6, 'every steady rider reaches the lodge');
ok(res.good.score > res.flat.score * 1.5, `kicker tricks beat flat-ground spin spam (${res.good.score} vs ${res.flat.score})`);
ok(res.good.score > res.masher.score * 3, `riding well beats 150 s of mashing (${res.good.score} vs ${res.masher.score})`);
ok(res.good.first > res.masher.first * 2, `no mash win in the first minute (${res.good.first} vs ${res.masher.first})`);
ok(res.chainer.score > res.good.score && res.chainer.score < res.good.score * 3, `ollies between kickers carry the chain, within reason (${res.chainer.score} vs ${res.good.score})`);
ok(res.cautious.score < res.good.score * 0.4, `spins are worth more than plain air (${res.cautious.score} vs ${res.good.score})`);
ok(res.good.score > res.greedy.score, `greed (spinning past the landing) loses to judgement (${res.good.score} vs ${res.greedy.score})`);
ok(+res.idle.bails <= 3, `a rider who never steers doesn't get stuck bailing on one tree (${res.idle.bails} bails)`);
ok(res.idle.score < res.good.score * 0.1, `riding without tricks scores little (${res.idle.score})`);
const rk = p => T.rankOf(res[p].score); console.log(`ranks: good ${rk('good')}, attract ${rk('attract')}, cautious ${rk('cautious')}`);
ok(T.rankOf(res.good.score).startsWith('A'), 'the good bot earns an A');
console.log(fails ? `${fails} of ${n} FAILED` : `all ${n} tests passed`);
process.exit(fails ? 1 : 0);
