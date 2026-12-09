// =====================================================================================
//  Effects: snow spray off the board's edge, landing and bail puffs, sparkle glints on the snow,
//  confetti and fireworks for the payoff, and the carve tracks (a ribbon on the snow behind the
//  board that fades out with distance).
// =====================================================================================
const FX = { parts: [], trail: [], glints: [] };
const SNOWC = [0.96, 0.98, 1.0], GOLD = hexc('#ffd23d'), WHITE = [1, 1, 1];
const FESTIVE = [hexc('#ff3d8b'), hexc('#ffd23d'), hexc('#2f7cf0'), hexc('#25a25a'), hexc('#ff7a2a'), hexc('#8a4ad8'), [1, 1, 1], hexc('#5ee0ff')];
function part(p, v, life, size, col, a, shape, o = {}) {
  if (FX.parts.length > 1600) FX.parts.shift();
  FX.parts.push({ p: p.slice(), v: v.slice(), life, max: life, size, col, a, shape, g: o.g ?? 6, drag: o.drag ?? 1.5, grow: o.grow ?? 1, rot: o.rot ?? rr(0, TAU), rw: o.rw ?? 0, flut: o.flut || 0, ph: rr(0, TAU) });
}
function puff(p, n, col, spd, size, life, o = {}) {
  for (let i = 0; i < n; i++) { const d = V.norm([rr(-1, 1), rr(-0.2, 1), rr(-1, 1)]); part(V.add(p, V.mul(d, size * 0.3)), V.add(V.mul(d, spd * rr(0.4, 1)), o.vel || [0, 0, 0]), life * rr(0.7, 1.2), size * rr(0.6, 1.2), col, o.a ?? 0.9, o.shape ?? 4, o); }
}
function confetti(p, n, dir, spd) {
  for (let i = 0; i < n; i++) {
    const d = V.norm(V.add(dir, [rr(-0.45, 0.45), rr(-0.2, 0.45), rr(-0.45, 0.45)]));
    part(p, V.mul(d, spd * rr(0.6, 1.15)), rr(3, 5.5), rr(0.07, 0.13), FESTIVE[Math.floor(rr(0, FESTIVE.length))], 1, 5, { g: 2.2, drag: 1.6, rw: rr(-14, 14), flut: rr(0.8, 2.2) });
  }
}
function firework(p) {
  const c = FESTIVE[Math.floor(rr(0, FESTIVE.length))], c2 = V.lerp(c, [1, 1, 1], 0.55), n = 90;
  for (let i = 0; i < n; i++) { const d = V.norm([rr(-1, 1), rr(-1, 1), rr(-1, 1)]); part(p, V.mul(d, rr(13, 17)), rr(1.3, 2.0), rr(1.0, 1.5), V.mul(i % 3 ? c : c2, 1.6), 0, 3, { g: 3.5, drag: 1.7, grow: 0.45 }); }
  part(p, [0, 0, 0], 0.4, 14, [1, 0.95, 0.8], 0, 0, { g: 0, drag: 0, grow: 1.6 });
  SFX.firework();
}
function updateParts(dt) {
  const P = FX.parts;
  for (const q of P) {
    q.life -= dt; q.v[1] -= q.g * dt; const k = Math.exp(-q.drag * dt); q.v[0] *= k; q.v[1] *= k; q.v[2] *= k;
    if (q.flut) q.v[0] += Math.sin(q.ph + q.life * 5) * q.flut * dt;
    q.p[0] += q.v[0] * dt; q.p[1] += q.v[1] * dt; q.p[2] += q.v[2] * dt; q.rot += q.rw * dt;
    if (q.shape === 5 && q.p[1] < snowH(q.p[0], q.p[2]) + 0.02) { q.p[1] = snowH(q.p[0], q.p[2]) + 0.02; q.v = [0, 0, 0]; q.rw = 0; q.g = 0; }
  }
  FX.parts = P.filter(q => q.life > 0);
}
function drawParts() {
  for (const q of FX.parts) {
    const u = 1 - q.life / q.max, s = q.size * (1 + (q.grow - 1) * u), fade = q.shape === 5 ? sat(q.life / 0.8) : 1 - u * u;
    if (q.a > 0) spr(q.p, s, q.col[0], q.col[1], q.col[2], q.a * fade, q.shape, q.rot, q.shape === 5 ? 1.6 : 1);
    else spr(q.p, s, q.col[0] * fade, q.col[1] * fade, q.col[2] * fade, 0, q.shape, q.rot);
  }
}
// snow off the board's downhill edge while carving, and a fan of it on landings
function sprayFx(P, dt) {
  if (!P.ground || P.state !== 'ride') return;
  const sp = speedOf(P), k = P.carve * sat((sp - 4) / 10);
  P.sprayAcc = (P.sprayAcc || 0) + dt * (k * 70 + (sp > 6 ? 4 : 0));
  const f = [Math.sin(P.h), 0, Math.cos(P.h)], side = [f[2], 0, -f[0]], s = Math.sign(P.steer || 0.01);
  while (P.sprayAcc > 1) {
    P.sprayAcc -= 1;
    const o = V.add(V.add(P.p, V.mul(f, rr(-0.5, 0.2))), V.mul(side, s * 0.22));
    const v = V.add(V.add(V.mul(f, sp * 0.35), V.mul(side, s * (2 + k * 5) * rr(0.5, 1.2))), [0, rr(1.5, 3.5) * (0.4 + k), 0]);
    part(V.add(o, [0, 0.08, 0]), v, rr(0.35, 0.7), rr(0.12, 0.28) * (0.6 + k), SNOWC, 0.85, 4, { g: 7, drag: 2.4, grow: 2.2 });
    if (rnd() < 0.25) part(V.add(o, [0, 0.15, 0]), V.mul(v, 0.8), rr(0.3, 0.5), rr(0.05, 0.09), [1, 1, 1], 0, 3, { g: 6, drag: 2 });
  }
}
function landFx(P, grade, impact) {
  const n = grade === 'bail' ? 30 : 10 + Math.min(18, impact * 2);
  puff(V.add(P.p, [0, 0.1, 0]), n, SNOWC, 3 + impact * 0.3, 0.3, 0.8, { g: 4, drag: 2.2, grow: 2.4, a: 0.85, vel: V.mul(P.v, 0.4) });
  if (grade === 'stomp') for (let i = 0; i < 14; i++) part(V.add(P.p, [rr(-0.4, 0.4), rr(0.2, 0.9), rr(-0.4, 0.4)]), [rr(-3, 3), rr(1, 4), rr(-3, 3)], rr(0.4, 0.7), rr(0.08, 0.14), GOLD, 0, 3, { g: 3, drag: 2 });
}
// ---- carve tracks: a strip of points on the snow, broken where the board leaves it
const TRAIL_MAX = 700;
function trailUpdate(P) {
  const T = FX.trail, last = T[T.length - 1];
  if (!P.ground || P.state !== 'ride') { if (last) T.push(null); return; }
  if (last && Math.hypot(last.x - P.p[0], last.z - P.p[2]) < 0.35) return;
  const f = [Math.sin(P.yaw), 0, Math.cos(P.yaw)];
  T.push({ x: P.p[0], y: P.p[1] + 0.025, z: P.p[2], rx: f[2], rz: -f[0], w: 0.09 + P.carve * 0.03, a: 0.22 + P.carve * 0.3 });
  while (T.length > TRAIL_MAX) T.shift();
}
function drawTrail() {
  const T = FX.trail;
  for (let i = 1; i < T.length; i++) {
    const a = T[i - 1], b = T[i]; if (!a || !b) continue;
    const fa = sat(i / 40);
    const a0x = a.x - a.rx * a.w, a0z = a.z - a.rz * a.w, a1x = a.x + a.rx * a.w, a1z = a.z + a.rz * a.w;
    const b0x = b.x - b.rx * b.w, b0z = b.z - b.rz * b.w, b1x = b.x + b.rx * b.w, b1z = b.z + b.rz * b.w;
    trailVert(a0x, a.y, a0z, a.a * fa); trailVert(b0x, b.y, b0z, b.a * fa); trailVert(b1x, b.y, b1z, b.a * fa);
    trailVert(a0x, a.y, a0z, a.a * fa); trailVert(b1x, b.y, b1z, b.a * fa); trailVert(a1x, a.y, a1z, a.a * fa);
  }
}
// sparkle glints in the snow around the camera (sunlight catching ice crystals)
function glintsDraw(t, env) {
  const G0 = FX.glints, eye = R.eye;
  if (!G0.length) for (let i = 0; i < 70; i++) G0.push({ x: 0, z: -1e9, ph: rr(0, TAU), f: rr(2, 5) });
  for (const g of G0) {
    const dx = g.x - eye[0], dz = g.z - eye[2];
    if (dx * dx + dz * dz > 34 * 34 || dx * R.fwd[0] + dz * R.fwd[2] < 0) { const a = rr(-1, 1) * 0.9, d = rr(3, 32); g.x = eye[0] + (R.fwd[0] * Math.cos(a) - R.fwd[2] * Math.sin(a)) * d; g.z = eye[2] + (R.fwd[2] * Math.cos(a) + R.fwd[0] * Math.sin(a)) * d; g.y = snowH(g.x, g.z) + 0.04; }
    const k = Math.pow(Math.max(0, Math.sin(t * g.f + g.ph)), 12) * env.glint;
    if (k > 0.02) spr([g.x, g.y, g.z], 0.06 + k * 0.08, k, k, k * 0.95, 0, 3, 0.3);
  }
}
