// =====================================================================================
//  Dev links (dev.html only; the release build drops this file and ignores the query).
//  ?skip=1     start at once, no card          ?demo=1   the autopilot skates for you
//  ?at=mx,my   start at that map point          ?hud=1    a perf overlay
//  ?fast=N     run the clock N times faster      ?marks=1  a skated-in pond (for looking at the ice)
//  ?over=1     the whole pond from above, in play
//  ?ev=T       start the evening T seconds in      ?done=N   the first N favours already done (or ids: cocoa,eight)
//  ?trailer=1  the trailer (src/15_trailer_dev.js, tools/trailer.mjs; add &dry=1 to play it without recording)
//  window.dev  { W, pl, game, place(x, z, h), push(sx, sy, s) } for the browser tests
// =====================================================================================
function devSetup() {
  if (params.get('trailer') === '1') return setupTrailer();
  if (params.get('fast')) game.scale = +params.get('fast') || 1;
  if (params.get('skip')) start();
  if (params.get('at')) { const [mx, my] = params.get('at').split(',').map(Number), p = toW(mx, my); devPlace(p.x, p.z, pl.heading); }
  if (params.get('marks')) devMarks();
  if (params.get('hud')) $('devhud').classList.add('on');
  if (params.get('over')) game.over = true;
  if (params.get('ev')) EV.t = +params.get('ev');
  if (params.get('done')) { const d = params.get('done'), ids = /^\d+$/.test(d) ? EV.favs.slice(0, +d).map(f => f.id) : d.split(','); for (const f of EV.favs) if (ids.includes(f.id)) favDone(f); }
  window.dev = { W, get pl() { return pl; }, game, place: devPlace, marks: devMarks, fresh: freshIce,
    // give the skater a shove: speed s along stick direction (sx, sy)
    // skate a route of world points [[x, z], ...]: gently (push up to `want`, then glide and steer) or mashing the stick
    route(pts, want = 3, mash = false) { let i = 0; game.drive = () => { const q = pts[i]; if (!q) return { sx: 0, sy: 0 }; const dx = q[0] - pl.x, dz = q[1] - pl.z, d = Math.hypot(dx, dz);
      if (d < (i < pts.length - 1 ? 1.4 : .6)) { i++; return { sx: 0, sy: 0 }; } const [sx, sy] = worldToStick(dx / d, dz / d); return { sx, sy, coast: !mash && pl.speed > want }; }; },
    // skate round and round (cx, cz) at radius r, `dir` 1 anticlockwise on screen
    circle(cx, cz, r, want = 3, dir = 1) { game.drive = () => { const a = Math.atan2(pl.z - cz, pl.x - cz * 0 - cx) - dir * .5, tx = cx + Math.cos(a) * r, tz = cz + Math.sin(a) * r, dx = tx - pl.x, dz = tz - pl.z, d = Math.hypot(dx, dz) || 1;
      const [sx, sy] = worldToStick(dx / d, dz / d); return { sx, sy, coast: pl.speed > want }; }; },
    help() { IN.talk = true; },   // press E
    push(sx, sy, s) { const [dx, dz] = stickToWorld(sx, sy), l = Math.hypot(dx, dz) || 1; pl.vx = dx / l * s; pl.vz = dz / l * s; pl.heading = Math.atan2(dx, -dz); } };
}
function devPlace(x, z, h) { pl.x = x; pl.z = z; pl.heading = h; pl.vx = pl.vz = 0; pl.surface = surfaceAt(W, x, z); pl.y = heightAt(W, x, z); game.blades = [null, null]; placeCamera(1, true); }
// draw a few figure eights, a stop and a landing into the ice, as if someone had been out on it
function devMarks() {
  for (let k = 0; k < 2; k++) for (let i = 0; i < 260; i++) {
    const t = i / 260 * TAU, x = Math.sin(t) * 5, z = Math.sin(t) * Math.cos(t) * 3.2 + k * .25, t2 = (i + 1) / 260 * TAU, x2 = Math.sin(t2) * 5, z2 = Math.sin(t2) * Math.cos(t2) * 3.2 + k * .25;
    for (const o of [-.1, .1]) markSeg(x + o, z, x2 + o, z2, .014, [.4, .05, 0]);
  }
  markSeg(-2, 4, -.5, 4.3, .1, [.4, .5, 0]); crackStar(2.5, -4, 1); flushMarks();
}
function devFrame() {
  if (!params.get('hud')) return;
  const s = window.stats();
  $('devhud').textContent = `fps ${s.perf.fps}  cpu ${s.perf.cpuMs.p50}ms  calls ${s.perf.drawCalls}  tris ${s.perf.tris}\n${s.skater.surface} ${s.skater.speed} m/s  air ${s.skater.air}  stop ${s.skater.stop}  back ${s.skater.back}  charge ${s.skater.charge}`;
}

