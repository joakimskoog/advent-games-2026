// Data and rules tests (Node, no browser): the rail and the world around it, the level script,
// props, Krampus's hit points, scoring, the threat budget and the hit-sphere raycast.
// Loads every src/*.js except the boot file into one sandbox with tiny DOM stubs.
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../src/', import.meta.url);
const files = readdirSync(dir).filter(f => f.endsWith('.js') && !f.startsWith('20_')).sort();
const el = () => new Proxy({ style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, addEventListener() {} }, { get: (t, k) => k in t ? t[k] : '', set: (t, k, v) => { t[k] = v; return true; } });
const ctx = {
  window: { addEventListener() {}, innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 }, document: { getElementById: el, addEventListener() {}, body: el(), createElement: el, querySelector: () => null, hidden: false },
  location: { search: '' }, navigator: { userAgent: 'node', platform: 'node', maxTouchPoints: 0 }, matchMedia: () => ({ matches: false }), atob: s => Buffer.from(s, 'base64').toString('binary'), btoa: s => Buffer.from(s, 'binary').toString('base64'),
  setTimeout: () => 0, performance: { now: () => 0 }, Audio: class {}, console, URLSearchParams, Float32Array, Uint16Array, Math, JSON, Set, Number, Array, Object, Proxy, Buffer,
};
vm.createContext(ctx);
const src = 'const DEV = true;\n' + files.map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { RAIL, RAIL_PTS, railAt, railTan, railFrame, railPt, sAt, SECTIONS, ENCS, BOSS, SQUARE, WORKSHOP, buildWorld, addProps, PROP_DEFS, BULBS, HOUSES, TREES, CLOUDS, LOW_END,
  FOES, SHOTS, GUNS, BHP, BOSS_MAX, HORN_TIP, G, mult, rank, raycast, raySphere, takeTok, dropTok, threatCap, M, V, resetRun, registerHit, breakStreak, spawnProps,
  POWER_T, pickupKind, collect, gunUpdate, IN };`;
vm.runInContext(src, ctx);
const T = ctx.T;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };

// ---- the rail
const L = T.RAIL.len;
ok(L > 700 && L < 1400, `rail length ${L.toFixed(0)} m is a few minutes of flying`);
ok(T.RAIL.s.every((s, i) => i === 0 || s >= T.RAIL.s[i - 1]), 'rail arc length only grows');
let maxStep = 0, maxTurn = 0, minY = 1e9;
for (let s = 0; s < L - 2; s += 1) {
  const a = T.railAt(s), b = T.railAt(s + 1); maxStep = Math.max(maxStep, T.V.dist(a, b));
  const t0 = T.railTan(s), t1 = T.railTan(s + 1); maxTurn = Math.max(maxTurn, Math.acos(Math.min(1, T.V.dot(t0, t1))));
  if (s < T.sAt(T.LOW_END)) minY = Math.min(minY, a[1]);
}
ok(maxStep < 1.2, `rail samples are even (max step ${maxStep.toFixed(2)} m per metre)`);
ok(maxTurn < 0.06, `no kinks in the rail (max turn ${(maxTurn * 180 / Math.PI).toFixed(2)} deg per metre)`);
ok(minY >= 5.5, `the low rail stays above the toys (${minY.toFixed(1)} m)`);
{ const W = T.WORKSHOP; let at = null; for (let s = 0; s < 80; s += 0.2) { const p = T.railAt(s); if (p[2] >= W.z1 - 0.6 && !at) at = p; }
  ok(at && Math.abs(at[0]) < W.door / 2 - 2 && at[1] < W.doorH - 2, `the sleigh flies out through the workshop door (${at && at.map(v => v.toFixed(1))})`);
  ok(T.railAt(0)[2] > W.z0 + 4, 'the run starts inside the workshop'); }
{ const end = T.railAt(L), b = T.BOSS.c; ok(Math.abs(Math.hypot(end[0] - b[0], end[2] - b[2]) - T.BOSS.r) < 0.5 && Math.abs(end[1] - b[1] - T.BOSS.h) < 0.5, 'the rail ends on the boss orbit'); }

// ---- the world around the rail
const world = T.buildWorld(); T.addProps();
ok(world.length % 10 === 0 && world.length / 10 / 3 > 30000 && world.length / 10 / 3 < 200000, `static world ${Math.round(world.length / 30)} triangles`);
ok(world.every(Number.isFinite), 'static world has no NaN');
const lowS = T.sAt(T.LOW_END);
const clear = (x, z, r) => { let best = 1e9; for (let s = 0; s < lowS; s += 1) { const p = T.railAt(s); best = Math.min(best, Math.hypot(p[0] - x, p[2] - z) - r); } return best; };
const houseHit = T.HOUSES.filter(([x, z, r]) => clear(x, z, r) < 3);
ok(houseHit.length === 0, `no house stands in the sleigh's path (${houseHit.length} too close: ${JSON.stringify(houseHit.map(h => h.map(v => +v.toFixed(1))))})`);
const treeHit = T.TREES.filter(([x, z, r]) => clear(x, z, r) < 2.5);
ok(treeHit.length === 0, `no tree stands in the sleigh's path (${treeHit.length} too close)`);
ok(T.HOUSES.length >= 50, `a village of ${T.HOUSES.length} cottages`);
const nb = T.BULBS.length / 5; ok(nb > 2000 && nb < 12000, `${nb} Christmas bulbs for the payoff wave`);
ok(T.CLOUDS.every(c => Math.hypot(c[0] - T.BOSS.c[0], c[1] - T.BOSS.c[1], c[2] - T.BOSS.c[2]) > 50 || c[1] < 85), 'no storm cloud sits between the sleigh and Krampus');

// ---- props
const types = new Set(['orn', 'bell', 'gift', 'crate', 'swag']);
ok(T.PROP_DEFS.length > 40, `${T.PROP_DEFS.length} props along the route`);
ok(T.PROP_DEFS.every(p => types.has(p.type) && p.p.every(Number.isFinite)), 'every prop has a known type and a position');
for (const t of types) ok(T.PROP_DEFS.some(p => p.type === t), `there is at least one ${t}`);
ok(T.PROP_DEFS.filter(p => p.type === 'crate').length >= 6, 'fireworks crates sit near the fights');

// ---- the level script
ok(T.ENCS.every((e, i) => i === 0 || e.s >= T.ENCS[i - 1].s), 'encounters are in rail order');
ok(T.ENCS.every(e => e.s >= 0 && e.s < L), 'every encounter is on the rail');
ok(T.SECTIONS.every((s, i) => i === 0 || s.s > T.SECTIONS[i - 1].s), 'stages are in order');
const kinds = new Set(['nut', 'gin', 'snow', 'orn', 'giftAir']), seen = new Set();
for (const e of T.ENCS) for (const [t, k, o] of e.spawns || []) {
  seen.add(k); ok(kinds.has(k), `spawn type ${k}`);
  ok(t <= (e.max || 6) - 4, `spawn at ${t}s fits the encounter's ${e.max}s`);
  if (o.at) ok(Math.abs(o.at[1]) <= 6 && o.at[0] >= 10, `toys stand in view (at ${o.at})`);
}
for (const k of ['nut', 'gin', 'snow', 'orn']) ok(seen.has(k), `the level uses ${k}`);
const foeCount = T.ENCS.reduce((a, e) => a + (e.spawns || []).filter(s => s[1] !== 'giftAir').length, 0);
ok(foeCount >= 50 && foeCount <= 120, `${foeCount} toys in the run`);
ok(T.SECTIONS.map(s => s.id).join() === 'yard,woods,square,storm,boss', 'five stages from the yard to Krampus');

// ---- enemies, guns, the boss
ok(T.FOES.snow.hp > T.FOES.nut.hp && T.FOES.nut.hp > T.FOES.gin.hp, 'heavy snowmen, medium nutcrackers, fragile runners');
ok(Object.values(T.FOES).every(f => f.weakX >= 1 && f.score > 0), 'weak points never do less damage');
ok(T.GUNS[0].rate < T.GUNS[1].rate && T.GUNS[1].pellets > 1, 'rapid blaster, slow heavy shotgun');
ok(T.GUNS[1].mag === Infinity && T.POWER_T >= 6 && T.POWER_T <= 12, `the shotgun is a ${T.POWER_T} s power-up with unlimited shells`);
ok(T.BOSS_MAX === T.BHP.horn * 2 + T.BHP.lantern + T.BHP.heart && T.BOSS_MAX > 80, `Krampus has ${T.BOSS_MAX} weak-point HP over three phases`);
ok(T.HORN_TIP.every(p => p.every(Number.isFinite)) && T.HORN_TIP[0][0] < 0 && T.HORN_TIP[1][0] > 0, 'the horn tips curve outward on each side');
ok(Object.values(T.SHOTS).every(s => s.dur >= 1.4), 'every enemy shot gives at least 1.4 s to react');

// ---- scoring
T.G.streak = 0; ok(T.mult() === 1, 'x1 to start');
T.G.streak = 5; ok(T.mult() === 2, 'x2 after 5 hits'); T.G.streak = 19; ok(T.mult() === 4, 'x4 after 15 hits'); T.G.streak = 200; ok(T.mult() === 5, 'the multiplier caps at x5');
T.G.streak = 0;
Object.assign(T.G, { score: 160000, shots_hit: 50, shots_fired: 100, continues: 0 }); ok(/^S/.test(T.rank()), 'a big clean score ranks S');
Object.assign(T.G, { score: 160000, continues: 2 }); ok(/^B/.test(T.rank()), 'each continue drops a rank');
Object.assign(T.G, { score: 10000, continues: 0 }); ok(/^C/.test(T.rank()), 'a small score ranks C');

// ---- presents: what comes out, and what it does
const contents = hurt => { const c = { cocoa: 0, cane: 0, star: 0 }; for (let i = 0; i < 1000; i++) c[T.pickupKind((i + 0.5) / 1000, hurt)]++; return c; };
const kh = contents(false), kd = contents(true);
ok(kh.cocoa === 0, 'no hot cocoa while your hearts are full');
ok(kd.cocoa > 250 && kd.cocoa < 450, `hurt: about a third of presents are hot cocoa (${kd.cocoa / 10}%)`);
ok(kh.cane > kh.star && kh.star >= 200, `canes are common, star blasts rarer (${kh.cane / 10}% / ${kh.star / 10}%)`);
// guns: the cane gives the shotgun, it runs out back to a full blaster, and an empty blaster reloads itself
T.resetRun(); T.G.mode = 'play'; T.IN.fire = false;
T.collect('cane'); ok(T.G.gun === 1 && T.G.powerT === T.POWER_T, 'a candy cane hands you the shotgun');
T.G.powerT = 0.1; T.gunUpdate(0.2, { fireEdge: false, reload: false }); ok(T.G.gun === 0 && T.G.ammo === T.GUNS[0].mag, 'when the power-up runs out you are back on a full blaster');
T.G.swapT = 0; T.G.ammo = 0; T.G.empty = 0.15; T.gunUpdate(0.2, { fireEdge: false, reload: false }); ok(T.G.reloadT > 0, 'an empty blaster starts reloading by itself');
T.gunUpdate(T.GUNS[0].reload + 0.05, { fireEdge: false, reload: false }); ok(T.G.ammo === T.GUNS[0].mag && T.G.reloadT <= 0, 'the reload refills the blaster');
T.G.ammo = 5; T.gunUpdate(0.01, { fireEdge: false, reload: true }); ok(T.G.reloadT > 0, 'R still reloads early on desktop');

// ---- the threat budget
Object.assign(T.G, { threat: 0, sec: 2, boss: null });
const foes = [{}, {}, {}, {}].map(() => ({ tok: false }));
const got = foes.map(e => T.takeTok(e)).filter(Boolean).length;
ok(got === T.threatCap() && T.G.threat === T.threatCap(), `no more than ${T.threatCap()} attacks at once`);
T.dropTok(foes[0]); ok(T.G.threat === T.threatCap() - 1 && T.takeTok(foes[3]), 'a finished attack frees a slot');
ok(T.threatCap() === 3, 'three attacks at a time after the yard');
T.G.sec = 0; ok(T.threatCap() === 2, 'the yard is gentler: two at a time'); T.G.sec = 2;
T.G.boss = {}; ok(T.threatCap() === 3, 'Krampus may add a third'); T.G.boss = null;

// ---- raycast: nearest target wins, weak spheres win inside one target
Object.assign(T.G, { foes: [], shots: [], props: [], boss: null });
const foe = (z, weak) => ({ alive: true, hits: [{ c: [0, 1.5, z], r: 0.5, weak: true }, { c: [0, 1.0, z + 0.2], r: 0.9 }] });
T.G.foes = [foe(-20), foe(-10)];
let h = T.raycast([0, 1.5, 0], [0, 0, -1]); ok(h && h.obj === T.G.foes[1], 'the nearer toy takes the shot');
ok(h && h.h.weak, 'a shot through the head counts as a weak-point hit even behind the body sphere');
h = T.raycast([0, 0.6, 0], [0, 0, -1]); ok(h && !h.h.weak, 'a body shot is not a weak hit');
h = T.raycast([0, 1.5, 0], [0, 0, 1]); ok(h === null, 'shots behind you hit nothing');
ok(Math.abs(T.raySphere([0, 0, 0], [0, 0, -1], [0, 0, -10], 1) - 9) < 1e-9, 'ray-sphere distance');

console.log(fails ? `${fails} of ${n} tests FAILED` : `all ${n} tests passed`);
process.exit(fails ? 1 : 0);
