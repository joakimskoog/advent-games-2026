// =====================================================================================
//  Dev only (dev.html): jump links and tools. The release build leaves this file out.
//  ?skip=1  start at once            ?at=pick:N  pickup N next (1-8), the ones before it collected, 45 m before its ring
//  ?at=yard on the last climb with every list   ?at=payoff  deliver at once   ?at=end  the end card
//  ?at=creek  20 m before the creek jump, 54 km/h   ?at=ramp:N  32 m before ramp N (1-5), 61 km/h
//  ?at=sheet  the reference line-up in the yard (&lit=1 after the payoff)
//  ?bot=road|smart  the autopilot drives   ?fast=N  time scale   ?fog=k  fog density   ?hud=1  perf overlay
//  ?cam=x,y,z,tx,ty,tz  a fixed camera   ?trailer=1  the trailer (src/15_trailer_dev.js, tools/trailer.mjs)
// =====================================================================================
function devPlace(x, z, heading, speed = 0) {
  Object.assign(van, makeVan(W, x, z, heading)); van.vx = Math.sin(heading) * speed; van.vz = -Math.cos(heading) * speed;
  cam.yaw = heading; placeCamera(1, true);
}
function devAlong(road, s, toward, back) {   // a point `back` metres before arc length s, facing toward s
  const r = W.roads[road], n = r.samples.length;
  let i = Math.round((s - back) / ROAD_STEP); if (r.closed) i = ((i % n) + n) % n; else i = clamp(i, 0, n - 1);
  const q = r.samples[i], h = Math.atan2(q.tx, -q.tz), to = Math.atan2(toward[0] - q.x, -(toward[1] - q.z));
  return [q.x, q.z, Math.abs(angNorm(h - to)) < PI / 2 ? h : angNorm(h + PI)];
}
function devGot(n) { run.next = run.got = n; game.bundles = n; for (let k = 0; k < n; k++) { game.kids[k].done = true; run.splits.push(0); } refreshHud(); }
function devSetup() {
  if (params.get('trailer') === '1') return setupTrailer();
  const at = params.get('at') || '';
  if (params.get('fast')) game.scale = +params.get('fast');
  if (params.get('bot')) bot = makeBot(params.get('bot'));
  if (params.get('fog')) scene.fogD = +params.get('fog');
  if (params.get('hud') === '1') $('devhud').classList.add('on');
  if (params.get('cam')) { const c = params.get('cam').split(',').map(Number); cam.fixed = { x: c[0], y: c[1], z: c[2], tx: c[3], ty: c[4], tz: c[5] }; }
  const m = /^pick:(\d)$/.exec(at);
  if (m) { const n = clamp(+m[1], 1, W.pickups.length), p = W.pickups[n - 1]; devGot(n - 1); devPlace(...devAlong(p.road, p.s, [p.zone.x, p.zone.z], 45)); }
  if (at === 'creek') { devGot(4); const G = GULLY, h = Math.atan2(G.t[0], -G.t[1]); devPlace(G.c[0] - G.t[0] * 22, G.c[1] - G.t[1] * 22, h, 15); }
  { const k = /^ramp:(\d)$/.exec(at); if (k) { const R = W.ramps[clamp(+k[1], 1, W.ramps.length) - 1], h = Math.atan2(R.tx, -R.tz); devGot(0); devPlace(R.x - R.tx * 32, R.z - R.tz * 32, h, 17); } }
  if (at === 'yard' || at === 'payoff' || at === 'end' || at === 'sheet') {
    devGot(W.pickups.length);
    if (at === 'yard') devPlace(...devAlong('mount', W.roads.mount.len, [W.workshop.x, W.workshop.z], 60));
    else { const [zx, zz] = W.workshop.zone; devPlace(zx + 2.5, zz + 2, 0); }
  }
  if (at === 'sheet') {
    const [zx, zz] = W.workshop.zone; devPlace(zx + 6, zz + 3, -.5);
    const k = game.kids[0]; k.p = Object.assign({}, k.p, { kidAt: { x: zx + 2, z: zz + 6, face: PI } }); k.y = heightAt(W, zx + 2, zz + 6); k.wave = 1e9;
    W.snowmen.push({ x: zx - 3, z: zz + 5, y: heightAt(W, zx - 3, zz + 5), face: PI + .4, hit: false });
    cam.fixed = { x: zx + 9, y: W.workshop.y + 4.2, z: zz + 17, tx: zx - 3, ty: W.workshop.y + 3.4, tz: zz - 4 };
    if (params.get('lit') === '1') { run.delivered = true; run.finalT = 100; game.mode = 'free'; }
  }
  if (params.get('skip') === '1' || at) start();
  if (at === 'sheet' && params.get('lit') === '1') { game.mode = 'free'; scene.aurora = 1; }
  if (at === 'payoff' || at === 'end') { run.t = 120; run.started = true; doAct(); if (at === 'end') { game.pay.t = PAY.end - .05; game.pay.bandsLit = BANDS; game.pay.starred = true; game.pay.caught = true; game.flights.length = 0; } }
}
let devT = 0;
function devFrame(dt) {
  devT -= dt; if (devT > 0 || !$('devhud').classList.contains('on')) return; devT = .5;
  const s = stats(), p = s.perf;
  $('devhud').textContent = `${p.fps} fps  p95 ${p.frameMs.p95} ms  cpu ${p.cpuMs.p50}/${p.cpuMs.p95} ms\n${p.drawCalls} draws  ${p.tris} tris  ${p.lights} lights  ${p.canvas.join('x')}\n${s.van.x},${s.van.z} ${s.van.surface} ${s.van.kmh} km/h slip ${s.van.slip} ${s.van.air ? 'AIR' : ''}`;
}
// render cost of one frame, waited for on the GPU (n frames, mean ms)
function bench(n = 60) {
  const gl = G.gl, px = new Uint8Array(4), lv = payLevels();
  render(lv); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const t0 = performance.now(); for (let i = 0; i < n; i++) { render(lv); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  return +((performance.now() - t0) / n).toFixed(3);
}
window.dev = {
  get W() { return W; }, get van() { return van; }, get run() { return run; }, game, cam, scene, SC, G, IN, Snd, B, M,
  devPlace, devAlong, devGot, doAct, newGame, start, bench, vanReset, makeBot, setBot: b => { bot = b; }, PAY, payLevels,
};
