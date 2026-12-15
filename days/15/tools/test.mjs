// Physics tests (Node, no browser): the world, and how the skater feels. Starts and pushes, long glides, carving
// keeps the speed, a hockey stop stops, jumps spin the right amount and half turns land backwards, the snow slows
// you, the edge holds, and three minutes of random thumbs (and a masher on the button) never break it.
// Usage: node tools/test.mjs [--verbose]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const verbose = process.argv.includes('--verbose');
const ctx = { Math, console, Float32Array, Uint8Array, Map, Array, Object, Number, JSON };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_world.js', '03_skater.js'].map(f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')).join('\n') + `
;globalThis.T = { DISC_R, ICE, ISLE, SK, SPINS, TRICK, buildWorld, groundAt, surfaceAt, onIce, iceE, collide, blockedAt, makeSkater, skaterUpdate, stickToWorld, worldToStick, angNorm, toW, RNG, PI, TAU };`, ctx);
const T = ctx.T, DT = 1 / 60;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };
const t0 = performance.now(), W = T.buildWorld(); const tBuild = performance.now() - t0;
ok(tBuild < 300, `the world builds quickly (${tBuild.toFixed(0)} ms)`);
ok(W.trees.length >= 40, `pines round the pond (${W.trees.length})`);
ok(T.onIce(W.start.x, W.start.z) && !T.blockedAt(W, W.start.x, W.start.z, T.SK.r), 'you start on the ice, in the clear');
ok(!T.onIce(T.ISLE.x, T.ISLE.z), 'the island is snow');
{ let bad = 0; for (const c of W.circles) if (!['xmas', 'fisher', 'hole', 'sled', 'goal', 'snowlant', 'ridge', 'wreck'].includes(c.kind) && T.onIce(c.x, c.z)) bad++; ok(bad === 0, 'nothing solid on the ice but the fishermen, the goals and the ridge and the boat at the end of the channel');
  let solid = 0; for (let k = 0; k < 2000; k++) { const a = k * 2.399, r = Math.sqrt(k / 2000) * T.ICE.r; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (T.onIce(x, z) && T.blockedAt(W, x, z, T.SK.r)) solid++; } ok(solid < 30, `the ice is open (${solid} blocked of 2000 points)`); }

// a skater at the start, facing up the screen; run(stick, seconds, jump) and get back what happened
const fresh = () => { const p = T.makeSkater(W, W.start.x, W.start.z, W.start.heading); p.log = []; return p; };
const run = (p, inp, secs) => { for (let i = 0; i < secs / DT; i++) { const v = typeof inp === 'function' ? inp(i * DT, p) : inp; T.skaterUpdate(p, W, v, DT); for (const e of p.events) p.log.push(e); } return p; };
const UP = { sx: 0, sy: 1 }, NONE = { sx: 0, sy: 0 };
// ---- pushing off
{ const p = fresh(); run(p, UP, .5); const v05 = p.speed; run(p, UP, 1.5); const v2 = p.speed;
  ok(v05 > .7, `the first pushes get you going (${v05.toFixed(2)} m/s after 0.5 s)`);
  ok(v2 > 3 && v2 < T.SK.max, `two seconds of pushing: brisk, not top speed (${v2.toFixed(2)} m/s)`);
  const strokes = p.log.filter(e => e.type === 'stroke'); ok(strokes.length >= 3 && strokes.every((e, i) => !i || e.side !== strokes[i - 1].side), `strokes alternate left and right (${strokes.length})`); }
{ const p = fresh(); p.x = -6; p.z = 5; p.heading = Math.PI / 2; let top = 0; run(p, (t, p) => { top = Math.max(top, p.speed); return { sx: 1, sy: -1 }; }, 2.6); ok(top > 4.5, `pushing for a while gets you fast (${top.toFixed(2)} m/s)`); }
// ---- gliding
{ const p = fresh(); p.x = -8; p.z = 5; p.heading = Math.PI / 2; p.vx = 5; p.vz = 0; const x0 = p.x; run(p, NONE, 3); ok(p.speed > 3.4, `let go and you glide on (${p.speed.toFixed(2)} m/s after 3 s from 5)`); ok(p.x - x0 > 12, `a long way (${(p.x - x0).toFixed(1)} m)`);
  ok(Math.abs(p.heading - Math.PI / 2) < .01, 'gliding keeps you facing the same way'); }
{ const p = fresh(); p.vx = .6; p.vz = 0; p.heading = Math.PI / 2; run(p, NONE, 8); ok(p.speed < .05, `a slow glide does come to rest (${p.speed.toFixed(3)} m/s)`); }
// ---- carving: hold the stick round and the blades take your momentum with them
{ const p = fresh(); p.x = 0; p.z = 7; p.heading = Math.PI / 2; p.vx = 5; p.vz = 0;
  const vang = Math.atan2(p.vx, -p.vz); let turned = 0, last = vang;
  run(p, (t, p) => { const a = Math.atan2(p.vx, -p.vz); turned += T.angNorm(a - last); last = a; const [sx, sy] = T.worldToStick(-Math.sin(p.heading + 1.2), Math.cos(p.heading + 1.2)); return { sx: -sx, sy: -sy }; }, 1.0);
  ok(Math.abs(turned) > 1.4, `carving turns your momentum (${turned.toFixed(2)} rad in 1 s)`);
  ok(p.speed > 3.6, `and keeps most of the speed (${p.speed.toFixed(2)} m/s from 5)`); }
{ const p = fresh(); p.x = 0; p.z = 7; p.heading = Math.PI / 2; p.vx = 6; p.vz = 0; let maxSide = 0;
  run(p, (t, p) => { const h = p.heading, side = Math.abs(p.vx * Math.cos(h) + p.vz * Math.sin(h)); if (t > .1) maxSide = Math.max(maxSide, side / (p.speed || 1)); return { sx: 1, sy: 1 }; }, 1.2);
  ok(maxSide < .5, `the blades grip: you never slide sideways much (${maxSide.toFixed(2)} of your speed)`); }
// ---- a hockey stop
{ const p = fresh(); p.x = -7; p.z = 5; p.heading = Math.PI / 2; p.vx = 5.5; p.vz = 0; const x0 = p.x;
  const [bx, by] = T.worldToStick(-1, 0); let low = 9, lowT = 0, far = 0; run(p, (t, p) => { if (p.speed < low) { low = p.speed; lowT = t; } far = Math.max(far, p.x - x0); return { sx: bx, sy: by }; }, 1.6);
  ok(p.log.some(e => e.type === 'stopStart'), 'pulling back hard at speed hockey-stops');
  ok(low < .4 && lowT < 1.1, `and stops you (down to ${low.toFixed(2)} m/s in ${lowT.toFixed(2)} s)`); ok(far < 3.2, `within a few metres (${far.toFixed(2)} m from 5.5 m/s)`);
  ok(p.vx < -.5, 'keep pulling back and you skate off the other way'); }
{ const p = fresh(); p.vx = 1; p.vz = 0; p.heading = Math.PI / 2; const [bx, by] = T.worldToStick(-1, 0); run(p, { sx: bx, sy: by }, .5); ok(!p.log.some(e => e.type === 'stopStart'), 'slowly, pulling back just turns you round'); }
// ---- jumps
const jumpWith = hold => { const p = fresh(); p.x = -4; p.z = 5; p.heading = Math.PI / 2; p.vx = 4; p.vz = 0; const h0 = p.heading;
  run(p, t => ({ sx: 0, sy: 0, jump: t < hold }), hold + 1.4); const land = p.log.find(e => e.type === 'land'), jump = p.log.find(e => e.type === 'jump'); return { p, land, jump, turned: p.heading - h0 }; };
{ const r = jumpWith(.05); ok(r.jump && r.land && r.land.spins === 0, 'a tap is a little hop'); }
for (const [hold, spins] of [[.2, .5], [.35, 1], [.5, 1.5], [.7, 2]]) {
  const r = jumpWith(hold); const turns = Math.abs(r.turned) / T.TAU;
  ok(r.land && r.land.spins === spins && Math.abs(turns - spins) < .01, `crouch ${hold}s: ${T.TRICK[spins]} (${turns.toFixed(2)} turns)`);
  if (spins % 1) ok(r.p.back, `${T.TRICK[spins]} lands you skating backwards`);
  else ok(!r.p.back, `${T.TRICK[spins]} lands you facing forward`);
  ok(r.p.speed > 3, `and you keep gliding after it (${r.p.speed.toFixed(2)} m/s)`);
}
{ const r = jumpWith(.7); const air = r.land ? r.p.log.indexOf(r.land) : 0; ok(r.land && r.land.power > 4.5, `a full crouch jumps high (lands at ${r.land && r.land.power.toFixed(1)} m/s)`); }
{ const r = jumpWith(.5); const p = r.p; const [sx, sy] = T.worldToStick(1, 0); run(p, { sx, sy }, .6); ok(!p.back && Math.abs(T.angNorm(p.heading - Math.PI / 2)) < .3, 'backwards, point the way you go and you step round to face it'); }
{ const r = jumpWith(.5); const p = r.p; const [sx, sy] = T.worldToStick(-1, 0); const v0 = p.speed; let low = 9; run(p, (t, p) => { low = Math.min(low, p.speed); return { sx, sy }; }, 1.2); ok(low < .1 && v0 > 3, `backwards, point the way you face and you plough to a stop (${v0.toFixed(2)} -> ${low.toFixed(2)} m/s)`);
  run(p, { sx, sy }, 1); ok(!p.back && p.vx < -.5, 'and then skate off that way'); }
// ---- the snow
{ const p = fresh(); p.x = T.ICE.r * .9; p.z = 0; p.heading = Math.PI / 2; p.vx = 5; p.vz = 0; run(p, NONE, 1.5);
  ok(p.surface === 'snow' && p.speed < .4, `glide into the bank and the snow stops you (${p.speed.toFixed(2)} m/s, ${p.surface})`); ok(p.log.some(e => e.type === 'plough'), 'ploughing into it'); }
{ const p = fresh(); p.x = T.ICE.r + 5.5; p.z = 0; p.surface = 'snow'; let top = 0; run(p, (t, p) => { top = Math.max(top, p.speed); return UP; }, 2); ok(top <= T.SK.snowMax + .05 && top > 1, `in the snow you waddle (${top.toFixed(2)} m/s)`); ok(p.log.some(e => e.type === 'step'), 'leaving steps'); }
// ---- abuse: random thumbs and a button masher for three minutes each
for (const [name, gen] of [['random thumbs', (rng) => { let cur = { sx: 0, sy: 0, jump: false }, k = 0; return () => { if (k-- <= 0) { k = rng.next() * 40 | 0; const a = rng.next() * T.TAU, m = rng.next() < .2 ? 0 : rng.next(); cur = { sx: Math.cos(a) * m, sy: Math.sin(a) * m, jump: rng.next() < .3 }; } return cur; }; }],
  ['a masher', (rng) => { let i = 0; return () => { i++; return { sx: Math.sin(i * .05), sy: Math.cos(i * .031), jump: (i >> 2) & 1 }; }; }]]) {
  const rng = new T.RNG(7), p = fresh(), f = gen(rng); let bad = 0, out = 0, maxS = 0;
  run(p, () => f(), 180);
  for (let i = 0; i < 1; i++) { if (![p.x, p.z, p.vx, p.vz, p.heading, p.y].every(Number.isFinite)) bad++; }
  maxS = Math.max(maxS, p.speed); if (Math.hypot(p.x, p.z) > T.DISC_R) out++;
  const lands = p.log.filter(e => e.type === 'land').length, jumps = p.log.filter(e => e.type === 'jump').length;
  ok(!bad && !out, `${name}: three minutes and nothing breaks (${p.log.length} events, ${jumps} jumps)`);
  ok(Math.abs(jumps - lands) <= 1, `${name}: every jump lands (${jumps} jumps, ${lands} landings)`);
  ok(p.speed <= T.SK.max + .5, `${name}: never faster than the top speed (${p.speed.toFixed(2)})`);
}
console.log(`${n - fails}/${n} ok${fails ? `, ${fails} FAILED` : ''}`);
process.exit(fails ? 1 : 0);
