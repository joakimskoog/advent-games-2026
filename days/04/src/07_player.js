// =====================================================================================
//  The player: a circle that walks between boxes. Short acceleration and a soft stop,
//  head bob tied to the stride (a footstep at each low point), a little roll on strafing.
//  Interaction: a ray from the eye against interactable boxes, with a forgiving cone.
// =====================================================================================
const WALK = 1.55, RUN = 3.6, EYE = 1.6, RADIUS = .26, REACH = 2.0;
function makePlayer(x, z, yaw, pitch = 0) {
  return { x, z, yaw, pitch, vx: 0, vz: 0, dist: 0, step: 0, bobY: 0, bobX: 0, roll: 0, run: false, speed: 0 };
}
// push a circle out of every box that blocks the body (boxes reaching from knee to head height)
function collide(P, colliders) {
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i]; if (c.kind === 'lintel' || c.y1 < .25 || c.y0 > 1.7) continue;
      const nx = clamp(P.x, c.x0, c.x1), nz = clamp(P.z, c.z0, c.z1), dx = P.x - nx, dz = P.z - nz, d2 = dx * dx + dz * dz;
      if (d2 >= RADIUS * RADIUS) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (RADIUS - d) / d; P.x += dx * k; P.z += dz * k; }
      else {   // centre inside the box: leave by the nearest side
        const l = P.x - c.x0, r = c.x1 - P.x, t = P.z - c.z0, b = c.z1 - P.z, m = Math.min(l, r, t, b);
        if (m === l) P.x = c.x0 - RADIUS; else if (m === r) P.x = c.x1 + RADIUS; else if (m === t) P.z = c.z0 - RADIUS; else P.z = c.z1 + RADIUS;
      }
    }
  }
}
// mx strafe (-1..1, right positive), my forward (-1..1); calls onStep(surface, strength) at each footfall
function playerStep(P, mx, my, run, dt, colliders, onStep) {
  const len = Math.hypot(mx, my); if (len > 1) { mx /= len; my /= len; }
  const top = run ? RUN : WALK, fx = Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = Math.sin(P.yaw);
  const tx = (fx * my + rx * mx) * top, tz = (fz * my + rz * mx) * top;
  const k = len > .05 ? 9 : 11;                                   // about 0.12 s to speed, a soft stop
  P.vx = damp(P.vx, tx, k, dt); P.vz = damp(P.vz, tz, k, dt);
  const ox = P.x, oz = P.z, n = Math.max(1, Math.ceil(Math.hypot(P.vx, P.vz) * dt / .1));
  for (let i = 0; i < n; i++) { P.x += P.vx * dt / n; P.z += P.vz * dt / n; collide(P, colliders); }
  const moved = Math.hypot(P.x - ox, P.z - oz); P.speed = dt > 0 ? moved / dt : 0;
  const stride = run ? .95 : .72; P.dist += moved;
  const steps = Math.floor(P.dist / stride);
  if (steps !== P.step) { P.step = steps; if (onStep) onStep(surfaceAt(P.x, P.z), sat(P.speed / WALK)); }
  const ph = P.dist / stride * PI, amp = (run ? .045 : .026) * sat(P.speed / WALK);
  P.bobY = damp(P.bobY, -Math.abs(Math.sin(ph)) * amp + amp * .5, 18, dt);
  P.bobX = damp(P.bobX, Math.cos(ph) * amp * .45, 18, dt);
  const strafe = P.vx * rx + P.vz * rz; P.roll = damp(P.roll, -strafe * .012, 6, dt);
}
function eyeOf(P) { const rx = Math.cos(P.yaw), rz = Math.sin(P.yaw); return [P.x + rx * P.bobX, EYE + P.bobY, P.z + rz * P.bobX]; }
function viewDir(P) { const cp = Math.cos(P.pitch); return [Math.sin(P.yaw) * cp, Math.sin(P.pitch), -Math.cos(P.yaw) * cp]; }
// ray against an axis-aligned box [x0,y0,z0,x1,y1,z1]; returns entry distance or Infinity
function rayBox(o, d, b) {
  let t0 = 0, t1 = Infinity;
  for (let a = 0; a < 3; a++) {
    const inv = 1 / (d[a] || 1e-9); let tn = (b[a] - o[a]) * inv, tf = (b[a + 3] - o[a]) * inv;
    if (tn > tf) { const s = tn; tn = tf; tf = s; }
    t0 = Math.max(t0, tn); t1 = Math.min(t1, tf); if (t0 > t1) return Infinity;
  }
  return t0;
}
const _cb = [0, 0, 0, 0, 0, 0];
function wallHit(o, d, colliders, maxT) {
  let best = maxT;
  for (const c of colliders) {
    if (c.kind !== 'wall' && c.kind !== 'lintel') continue;
    _cb[0] = c.x0; _cb[1] = c.y0; _cb[2] = c.z0; _cb[3] = c.x1; _cb[4] = c.y1; _cb[5] = c.z1;
    const t = rayBox(o, d, _cb); if (t < best) best = t;
  }
  return best;
}
// what the player is looking at: a direct hit within reach, else the nearest thing inside a small cone
function pickThing(P, things, colliders) {
  const o = eyeOf(P), d = viewDir(P); let best = null, bt = Infinity;
  for (const th of things) {
    if (th.off) continue;
    const t = rayBox(o, d, th.box); if (t < bt && t < (th.far ? 3.4 : REACH)) { bt = t; best = th; }
  }
  if (best && bt <= wallHit(o, d, colliders, bt + .03) + .02) return best;
  let ba = Infinity; best = null;
  for (const th of things) {
    if (th.off) continue;
    const b = th.box, c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], v = [c[0] - o[0], c[1] - o[1], c[2] - o[2]], dist = Math.hypot(v[0], v[1], v[2]);
    if (dist > (th.far ? 3.4 : REACH) + .2 || dist < .05) continue;
    const half = Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) * .5, cos = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / dist;
    const ang = Math.acos(clamp(cos, -1, 1)), lim = Math.atan(half / dist) + .14;
    if (ang < lim && ang < ba) { const vn = [v[0] / dist, v[1] / dist, v[2] / dist]; if (wallHit(o, vn, colliders, dist) >= dist - .12) { ba = ang; best = th; } }
  }
  return best;
}
