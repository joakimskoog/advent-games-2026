// Data, physics and rules tests (Node, no browser). The world (every house and pickup reachable, nothing solid on a road,
// no cliffs in the tarmac, surfaces), the van (pulls away, brakes, top speed, snow is slow, ice slides, the drift (eases in
// and out with no snap, a grip-assisted slide you trim tighter or wider, keeps its pace, braking ends it), ramps that
// fly but not wildly, walls stop you, the jump flies, reset finds a road, a minute of random thumbs never breaks it), the run
// (you must stop to collect, order, the clock, stars) and whole games by players. The exploit players come first because
// they are what a lazy player tries: mash gas and Collect while aiming at the beacon; follow the road but never brake.
// Neither may beat two stars; a tidy driver can earn three, and nobody finishes in under a minute.
// Loads the DOM-free sources (core, world, van, route, bot) into one sandbox.   Usage: node tools/test.mjs [--verbose]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const verbose = process.argv.includes('--verbose');
const dir = new URL('../src/', import.meta.url);
const ctx = { Math, console, Map, Float32Array, Float64Array, Int16Array, Int32Array, Uint8Array, Uint16Array, Uint32Array, Array, Object, Number, Infinity, NaN, JSON };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_world.js', '03_van.js', '04_route.js', '05_bot.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { VAN, SURF, RUN, GULLY, ROADS, PICKUPS, WORKSHOP, POND, BOUNDS, buildWorld, heightAt, edgeAt, surfaceAt, boundsOut, roadPath, graphNearest,
  makeVan, vanUpdate, vanReset, unbreakAll, makeRun, runGoal, runZone, runTick, runAct, runStars, makeBot, botInput, simulateRun, angNorm, RNG };`, ctx);
const T = ctx.T;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };
const t0 = performance.now();
const W = T.buildWorld();
const tBuild = performance.now() - t0;

// ---- the world
ok(tBuild < 1500, `the world builds quickly (${tBuild.toFixed(0)} ms)`);
{ const W2 = T.buildWorld(); ok(W2.trees.length === W.trees.length && W2.trees.every((t, i) => t.x === W.trees[i].x && t.z === W.trees[i].z) && W2.houses.length === W.houses.length, 'the village is the same every time (seeded)'); }
ok(W.pickups.length === 8 && W.pickups.map(p => p.kid).join() === 'Elsa,Noah,Maja,Oscar,Ida,Felix,Saga,Hugo', 'eight wish lists: Elsa, Noah, Maja, Oscar in the village; Ida, Felix, Saga, Hugo up the mountain');
ok(W.houses.length >= 24, `a village of houses (${W.houses.length})`);
ok(W.pickups.every(p => T.edgeAt(W, p.zone.x, p.zone.z) < 0), 'every pickup ring is on a road');
{ const z = W.workshop.zone; ok(T.edgeAt(W, z[0], z[1]) < 0 && T.surfaceAt(W, z[0], z[1]) === 'road', "Santa's ring is on the packed yard"); }
{ let all = true; const pts = [[W.start.x, W.start.z], ...W.pickups.map(p => [p.zone.x, p.zone.z]), [W.workshop.zone[0], W.workshop.zone[1]]];
  let len = 0; for (let i = 0; i + 1 < pts.length; i++) { const R = T.roadPath(W.graph, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]); if (!R || !Number.isFinite(R.len) || R.path.length < 2) all = false; else len += R.len; }
  ok(all, 'by road, every pickup and then Santa can be reached from the start');
  ok(len > 1500 && len < 2100, `the route is a proper drive (${len.toFixed(0)} m by road)`); }
{ let bad = 0; for (const c of W.circles) if (T.edgeAt(W, c.x, c.z) < c.r * .5 && c.kind !== 'island' && Math.hypot(c.x - T.WORKSHOP.x, c.z - T.WORKSHOP.z) > T.WORKSHOP.pad) { bad++; if (verbose) console.log('  on a road:', c.kind, c.x.toFixed(1), c.z.toFixed(1), T.edgeAt(W, c.x, c.z).toFixed(2)); }
  for (const b of W.boxes) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const lx = sx * b.hx * .9, lz = sz * b.hz * .9, x = b.x + lx * b.c - lz * b.s, z = b.z + lx * b.s + lz * b.c; if (T.edgeAt(W, x, z) < -.5 && b.kind !== 'workshop') bad++; }
  ok(bad === 0, `no tree, snowman, lamp or house stands on a road (${bad} do)`); }
{ let worst = 0, where = ''; for (const r of W.list) for (let k = 1; k < r.samples.length; k++) { const a = r.samples[k - 1], b = r.samples[k]; if (a.cut || b.cut) continue;
    for (let s = 0; s < 4; s++) { const x0 = a.x + (b.x - a.x) * s / 4, z0 = a.z + (b.z - a.z) * s / 4, x1 = a.x + (b.x - a.x) * (s + 1) / 4, z1 = a.z + (b.z - a.z) * (s + 1) / 4;
      if (Math.hypot(x0 - T.GULLY.at[0], z0 - T.GULLY.at[1]) < 14) continue;   // the creek on the trail is meant to be jumped
      if (W.ramps.some(R => Math.hypot(x0 - R.x, z0 - R.z) < 7)) continue;         // so are the ramps' lips
      const g = Math.abs(T.heightAt(W, x1, z1) - T.heightAt(W, x0, z0)) / (Math.hypot(x1 - x0, z1 - z0) || 1); if (g > worst) { worst = g; where = `${r.name} ${x0.toFixed(0)},${z0.toFixed(0)}`; } } }
  ok(worst < .62, `away from the creek and the ramp lips, no road is steeper than a kicker (worst grade ${(worst * 100).toFixed(0)}% at ${where})`); }
ok(T.surfaceAt(W, W.start.x, W.start.z) === 'road' && T.surfaceAt(W, T.POND.x, T.POND.z) === 'ice', 'the start is road; the pond is ice');
ok(T.surfaceAt(W, T.BOUNDS.x0 + 6, T.BOUNDS.z1 - 6) === 'snow', 'off the roads is deep snow');
ok(Math.cos(W.start.heading) > .9, 'the van starts facing north, up High Street');

// ---- the van
const drive = (v, inp, secs) => { for (let t = 0; t < secs; t += 1 / 60) T.vanUpdate(v, W, inp, 1 / 60); return v; };
const fresh = () => T.makeVan(W, W.start.x, W.start.z, W.start.heading);
{ const v = fresh(); let t10 = 0; for (let t = 0; t < 4; t += 1 / 60) { T.vanUpdate(v, W, { throttle: 1 }, 1 / 60); if (!t10 && v.speed >= 10) t10 = t; }
  ok(t10 > 1.2 && t10 < 2.4, `it pulls away with weight: 0 to 36 km/h in ${t10.toFixed(2)} s`); }
{ const v = fresh(); drive(v, { throttle: 1 }, 2.2); const v0 = v.speed, x0 = v.x, z0 = v.z; let t = 0; while (v.speed > .3 && t < 5) { T.vanUpdate(v, W, { brake: 1 }, 1 / 60); t += 1 / 60; }
  const d = Math.hypot(v.x - x0, v.z - z0); ok(d < v0 * v0 / 20 + 4 && t < 2.2, `brakes bite: ${(v0 * 3.6).toFixed(0)} km/h to a stop in ${d.toFixed(1)} m`);
  drive(v, { brake: 1 }, 1.5); ok(v.reversing && v.vf < -1, 'holding brake once stopped reverses'); }
{ // top speed: hold the gas up High Street
  const v = fresh(); let vmax = 0; for (let t = 0; t < 30; t += 1 / 60) { T.vanUpdate(v, W, { throttle: 1, steer: v.x > 4 ? -.15 : v.x < 1 ? .15 : 0 }, 1 / 60); vmax = Math.max(vmax, v.speed); }
  ok(vmax <= T.VAN.maxV + .5, `top speed is capped (${(vmax * 3.6).toFixed(0)} km/h)`); }
{ // snow vs road: the same throttle from rest for 3 s
  const vs = [W.start.x - 30, W.start.z]; const s = T.makeVan(W, vs[0], vs[1], W.start.heading); const r = fresh();
  const surfOK = T.surfaceAt(W, vs[0], vs[1]) === 'snow'; drive(s, { throttle: 1 }, 3); drive(r, { throttle: 1 }, 3);
  ok(surfOK && s.speed < r.speed * .9, `deep snow bogs you down (${(s.speed * 3.6).toFixed(0)} vs ${(r.speed * 3.6).toFixed(0)} km/h on the road)`); }
{ // ice slides: the same turn at speed on ice and on the road
  const turn = (x, z, h) => { const v = T.makeVan(W, x, z, h); v.vx = Math.sin(h) * 12; v.vz = -Math.cos(h) * 12; let slip = 0; for (let t = 0; t < .8; t += 1 / 60) { T.vanUpdate(v, W, { throttle: .5, steer: 1 }, 1 / 60); slip = Math.max(slip, Math.abs(v.slip)); } return slip; };
  const ice = turn(T.POND.x - 12, T.POND.z, Math.PI / 2), road = turn(W.start.x, W.start.z, W.start.heading);
  ok(ice > road * 2 && ice > .25, `on the ice the van slides (slip ${ice.toFixed(2)} vs ${road.toFixed(2)} rad on the road)`); }
{ // drifting: hold the button and steer, and the van eases into a grip-assisted slide that keeps its speed and lets you trim the line
  const yard = (h0, v0) => { const v = T.makeVan(W, W.workshop.x - 10, W.workshop.z + 10, h0); v.vx = Math.sin(h0) * v0; v.vz = -Math.cos(h0) * v0; return v; };
  const velYaw = v => Math.atan2(v.vx, -v.vz);
  const go = (v, secs, inp, ev) => { for (let t = 0; t < secs; t += 1 / 60) { T.vanUpdate(v, W, inp, 1 / 60); for (const e of v.events) ev && ev.push(e); v.events.length = 0; } return v; };
  { const v = yard(0, 15), ev = []; let air = false; for (let t = 0; t < 1; t += 1 / 60) { T.vanUpdate(v, W, { throttle: 1, hb: true }, 1 / 60); air = air || v.air; ev.push(...v.events); v.events.length = 0; }
    ok(!air && !v.drift && Math.abs(v.slip) < .05, 'Drift with no direction held does nothing: no hop, no slide'); }
  const arc = (into, hb) => { const v = yard(0, 16); go(v, .55, { throttle: 1, hb, steer: 1 }); const sp0 = v.speed, y0 = velYaw(v); go(v, .5, { throttle: 1, hb, steer: hb ? into : 1 }); return { rate: T.angNorm(velYaw(v) - y0) / .5, nose: Math.abs(T.angNorm(v.heading - velYaw(v))), keep: v.speed / sp0, v }; };
  const plain = arc(1, false), tight = arc(1, true), mid = arc(0, true), wide = arc(-1, true);
  ok(tight.v.drift === 1 && tight.rate > plain.rate * 1.15, `a drift, steered into, turns tighter than plain steering (${(tight.rate * 57.3).toFixed(0)}°/s vs ${(plain.rate * 57.3).toFixed(0)}°/s)`);
  ok(tight.rate > wide.rate * 2 && mid.rate > wide.rate && mid.rate < tight.rate, `steer into the turn to tighten it, away to widen it (${(wide.rate * 57.3).toFixed(0)}°/s … ${(mid.rate * 57.3).toFixed(0)}°/s … ${(tight.rate * 57.3).toFixed(0)}°/s)`);
  ok(mid.nose > .25 && mid.nose < .7 && wide.nose < mid.nose && tight.nose > mid.nose * .95, `the nose hangs into the corner, more when you steer in (${(wide.nose * 57.3).toFixed(0)}° … ${(tight.nose * 57.3).toFixed(0)}°)`);
  ok(mid.keep > .97 && mid.keep < 1.12, `a drift keeps its pace without running away (${(mid.keep * 100).toFixed(0)}% after 0.5 s with gas)`);
  { // smooth in and out: no frame jumps the turn rate or swings the travel line (the old snap was 5 rad/s and 21° in a frame)
    const v = yard(0, 15); let pyr = v.yawRate, pv = velYaw(v), jerk = 0, swing = 0, hit = false;
    for (const [secs, inp] of [[1.2, { throttle: 1, hb: true, steer: 1 }], [.4, { throttle: 1, hb: true, steer: -1 }], [1, { throttle: 1 }]]) for (let t = 0; t < secs; t += 1 / 60) {
      T.vanUpdate(v, W, inp, 1 / 60); hit = hit || v.events.some(e => e.type === 'hit'); v.events.length = 0; if (hit) continue;
      jerk = Math.max(jerk, Math.abs(v.yawRate - pyr)); swing = Math.max(swing, Math.abs(T.angNorm(velYaw(v) - pv))); pyr = v.yawRate; pv = velYaw(v); }
    ok(!hit && jerk < .8 && swing < .045, `a drift eases in, trims and lets go without a snap (most in a frame: ${jerk.toFixed(2)} rad/s turn rate, ${(swing * 57.3).toFixed(1)}° of travel)`); }
  { const v = yard(0, 16); go(v, 1.45, { throttle: 1, hb: true, steer: 1 }); const sp = v.speed; go(v, .6, { throttle: 1 });
    ok(!v.drift && Math.abs(T.angNorm(v.heading - velYaw(v))) < .1 && v.speed < sp * 1.1, `let go and the van straightens out by itself, no speed-up (${(sp * 3.6).toFixed(0)} → ${(v.speed * 3.6).toFixed(0)} km/h)`); }
  { const v = yard(0, 16), ev = []; go(v, .8, { throttle: 1, hb: true, steer: 1 }, ev); go(v, .6, { throttle: 0, brake: 1, hb: true, steer: 1 }, ev);
    ok(!v.drift, 'braking ends a drift'); }
}
{ // a plain turn holds its line
  const v = fresh(); v.vx = Math.sin(v.heading) * 15; v.vz = -Math.cos(v.heading) * 15; let slip = 0; for (let t = 0; t < .9; t += 1 / 60) { T.vanUpdate(v, W, { throttle: .6, steer: 1 }, 1 / 60); slip = Math.max(slip, Math.abs(v.slip)); }
  ok(slip < .3, `a plain turn at 54 km/h on the road holds its line (slip ${slip.toFixed(2)})`); }
{ // every ramp flies at a fair speed, but not wildly even flat out
  const fly = (R, kmh) => { const h = Math.atan2(R.tx, -R.tz), v = T.makeVan(W, R.x - R.tx * 30, R.z - R.tz * 30, h), sp = kmh / 3.6; v.vx = Math.sin(h) * sp; v.vz = -Math.cos(h) * sp; let air = 0, peak = 0;
    for (let t = 0; t < 3.5; t += 1 / 60) { T.vanUpdate(v, W, { throttle: 1 }, 1 / 60); if (v.air) { air = Math.max(air, v.airT); peak = Math.max(peak, v.y - T.heightAt(W, v.x, v.z)); } v.events.length = 0; }
    return { air, peak, at: `${R.road.name} ${R.x.toFixed(0)},${R.z.toFixed(0)}` }; };
  const slow = W.ramps.map(R => fly(R, 65)), fast = W.ramps.map(R => fly(R, 100));
  const least = slow.reduce((a, b) => b.air < a.air ? b : a), most = fast.reduce((a, b) => b.peak > a.peak ? b : a), longest = Math.max(...fast.map(f => f.air));
  ok(W.ramps.length >= 5 && least.air > .52, `${W.ramps.length} ramps, each flies at 65 km/h (least air ${least.air.toFixed(2)} s, ${least.at})`);
  ok(most.peak < 2.2 && longest < 1, `and none is wild, even at 100 km/h (highest ${most.peak.toFixed(1)} m at ${most.at}, longest ${longest.toFixed(2)} s)`);
}
{ // walls: drive into a house at full speed, never through it
  const b = W.boxes.find(b => b.kind === 'house'); const fx = -b.s, fz = b.c;     // the house's local +z, out the front
  const sx = b.x + fx * (b.hz + 14), sz = b.z + fz * (b.hz + 14), h = Math.atan2(-fx, fz);
  const v = T.makeVan(W, sx, sz, h); v.vx = Math.sin(h) * 20; v.vz = -Math.cos(h) * 20; let inside = false, hit = null;
  for (let t = 0; t < 2.5; t += 1 / 60) { T.vanUpdate(v, W, { throttle: 1 }, 1 / 60); const dx = v.x - b.x, dz = v.z - b.z, lx = dx * b.c + dz * b.s, lz = -dx * b.s + dz * b.c; if (Math.abs(lx) < b.hx && Math.abs(lz) < b.hz) inside = true; for (const e of v.events) if (e.type === 'hit') hit = hit || e; v.events.length = 0; }
  ok(!inside && hit && hit.s > 10, `a house stops a 72 km/h van dead, with a thud (impact ${hit ? hit.s.toFixed(1) : 'none'} m/s)`); }
{ // the snowmen burst instead of stopping you
  const m = W.snowmen[0]; const v = T.makeVan(W, m.x, m.z + 12, 0); v.vx = 0; v.vz = -15; m.hit = false; let burst = false;
  for (let t = 0; t < 1.5; t += 1 / 60) { T.vanUpdate(v, W, { throttle: 1 }, 1 / 60); if (v.events.some(e => e.type === 'burst')) burst = true; v.events.length = 0; }
  ok(burst && m.hit && v.speed > 8, `a snowman goes poof and you barely slow (${(v.speed * 3.6).toFixed(0)} km/h after)`); m.hit = false; }
{ // trees and lamps snap when you hit them at speed (a big tree costs more speed); a slow bump still stops you
  const into = (c, kmh, thr = 1) => { const d = 9, h = 0, v = T.makeVan(W, c.x, c.z + d, h); v.vx = 0; v.vz = -kmh / 3.6; const ev = [];
    for (let t = 0; t < 1.2; t += 1 / 60) { T.vanUpdate(v, W, { throttle: thr }, 1 / 60); ev.push(...v.events); v.events.length = 0; } return { v, br: ev.find(e => e.type === 'break') }; };
  const open = c => T.edgeAt(W, c.x, c.z + 9) < -1 && W.circles.every(o => o === c || Math.hypot(o.x - c.x, o.z - c.z) > 4);
  const tree = W.circles.find(c => c.kind === 'tree' && open(c)), lamp = W.circles.find(c => c.kind === 'lamp' && !c.lamp.yard && open(c));
  const a = into(tree, 60), sa = a.v.speed * 3.6;
  ok(a.br && a.br.kind === 'tree' && tree.broken && sa > 25 && sa < 60, `a tree snaps at 60 km/h and goes over; you plough on at ${sa.toFixed(0)} km/h`);
  const b = into(lamp, 60), sb = b.v.speed * 3.6;
  ok(b.br && b.br.kind === 'lamp' && lamp.broken && sb > 35, `a lamp snaps too (${sb.toFixed(0)} km/h after)`);
  const back = T.unbreakAll(W); ok(back.length >= 2 && back.includes(tree) && back.includes(lamp) && W.circles.every(c => !c.broken), `a new game stands them back up (${back.length})`);
  const c = into(tree, 10, 0); ok(!c.br && !tree.broken, 'nudging a tree at walking pace just stops you'); T.unbreakAll(W); }
{ // reset: from deep in the trees back to a road, stopped
  const v = T.makeVan(W, T.BOUNDS.x0 + 8, T.BOUNDS.z1 - 8, 1); v.vx = 5; T.vanReset(v, W);
  ok(T.edgeAt(W, v.x, v.z) < 0 && v.speed === 0 && v.vx === 0 && !v.air, 'R puts you back on the nearest road, stopped'); }
{ // a minute of random thumbs, several seeds: never NaN, never out of the world, never under the ground
  let bad = ''; for (let seed = 1; seed <= 8 && !bad; seed++) { const rng = new T.RNG(seed * 977), v = fresh(); let inp = {};
    for (let t = 0; t < 60; t += 1 / 60) { if (rng.next() < .03) inp = { throttle: rng.next() < .7 ? 1 : 0, brake: rng.next() < .2 ? 1 : 0, steer: rng.range(-1, 1), hb: rng.next() < .2 }; T.vanUpdate(v, W, inp, 1 / 60); v.events.length = 0; if (v.stuck > 3) T.vanReset(v, W);
      if (![v.x, v.y, v.z, v.vx, v.vz, v.vy, v.heading].every(Number.isFinite)) { bad = `NaN (seed ${seed})`; break; }
      if (T.boundsOut(v.x, v.z) > 11) { bad = `left the world at ${v.x.toFixed(0)},${v.z.toFixed(0)} (seed ${seed})`; break; }
      if (v.y < T.heightAt(W, v.x, v.z) - .3) { bad = `sank under the ground (seed ${seed})`; break; } } }
  ok(!bad, `a minute of random driving never breaks the van ${bad}`); }

// ---- the run
{ const run = T.makeRun(), v = fresh();
  T.runTick(run, 1, false); ok(!run.started && run.t === 0, 'the clock waits for your first press');
  T.runTick(run, .5, true); ok(run.started && run.t === .5, 'then it runs');
  ok(T.runAct(run, W, v) === null, 'Collect far from the house does nothing');
  const p = W.pickups[0]; Object.assign(v, { x: p.zone.x, z: p.zone.z, speed: 12 });
  ok(T.runAct(run, W, v)?.type === 'tooFast' && run.got === 0, 'flying through the ring at 43 km/h: "slow down", nothing collected');
  v.speed = 4; const r = T.runAct(run, W, v); ok(r?.type === 'collect' && r.p.kid === 'Elsa' && run.got === 1 && run.next === 1, 'stopped (or nearly) in the ring: Elsa\'s list is in the van');
  ok(T.runAct(run, W, v) === null && run.got === 1, 'it only counts once');
  const p3 = W.pickups[3]; Object.assign(v, { x: p3.zone.x, z: p3.zone.z, speed: 0 }); ok(T.runAct(run, W, v) === null, 'the lists go in order: Oscar waits his turn');
  const z = W.workshop.zone; Object.assign(v, { x: z[0], z: z[1], speed: 0 }); ok(T.runAct(run, W, v) === null && !run.delivered, 'Santa wants every list before you deliver');
  for (let i = 1; i < W.pickups.length; i++) { const q = W.pickups[i]; Object.assign(v, { x: q.zone.x, z: q.zone.z }); T.runAct(run, W, v); }
  ok(run.got === 8 && T.runGoal(run, W).kind === 'deliver', 'all eight collected: the goal is Santa');
  Object.assign(v, { x: z[0], z: z[1], speed: 2, air: false }); run.t = 100; const d = T.runAct(run, W, v);
  ok(d?.type === 'deliver' && run.delivered && run.finalT === 100 && d.stars === 3, 'delivered at 1:40: three stars');
  ok(T.runGoal(run, W) === null, 'and the run is done'); }
ok(T.runStars(T.RUN.stars[0] - .1) === 3 && T.runStars(T.RUN.stars[0] + .1) === 2 && T.runStars(T.RUN.stars[1] + .1) === 1, 'stars: three under 2:45, two under 3:50, one for finishing');

// ---- whole games by players (the exploit players first)
const fmt = r => r.t ? `${r.t.toFixed(1)} s` : `never (${r.got}/8 in 7 min)`;
{ const r = T.simulateRun(W, T.makeBot('mash'), 420);
  ok(!r.t || r.t > T.RUN.stars[1], `the masher (full gas, Collect held, aiming at the beacon) can't earn two stars: ${fmt(r)}, ${r.resets} resets`); }
{ // the road follower who never lifts: same line as the tidy driver, but full gas and Collect always
  const bot = T.makeBot('road'); const van = T.makeVan(W, W.start.x, W.start.z, W.start.heading), run = T.makeRun(); let t = 0;
  for (const m of W.snowmen) m.hit = false;
  while (t < 420 && !run.delivered) { const inp = T.botInput(bot, W, van, run, 1 / 60); if (inp.reset) T.vanReset(van, W); inp.throttle = 1; inp.brake = 0; T.vanUpdate(van, W, inp, 1 / 60); van.events.length = 0; T.runTick(run, 1 / 60, true); T.runAct(run, W, van); t += 1 / 60; }
  ok(!run.delivered || run.finalT > T.RUN.stars[1], `the driver who never brakes can't collect on the fly: ${run.delivered ? run.finalT.toFixed(1) + ' s' : `${run.got}/8 in 7 min`}`); }
const tidy = T.simulateRun(W, T.makeBot('road'), 420);
ok(tidy.t && tidy.t < T.RUN.stars[0] && tidy.t > 90, `a tidy driver on the roads earns three stars, but it takes real driving: ${fmt(tidy)}`);
ok(tidy.maxAir > .6, `the route has air in it: the kicker gives ${tidy.maxAir.toFixed(2)} s`);
const careful = T.simulateRun(W, T.makeBot('road', { aLat: 5, brakeA: 5, vtop: 16 }), 420);
ok(careful.t && careful.t < T.RUN.stars[1], `a careful driver (gentle corners, 58 km/h tops) still gets two stars or better: ${fmt(careful)}`);
const smart = T.simulateRun(W, T.makeBot('smart'), 420);
ok(smart.t && smart.got === 8, `cutting across the snow and the ice also finishes: ${fmt(smart)}`);
if (verbose) console.log({ tidy, careful, smart });

console.log(`${n - fails}/${n} passed${fails ? `, ${fails} FAILED` : ''} (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(fails ? 1 : 0);
