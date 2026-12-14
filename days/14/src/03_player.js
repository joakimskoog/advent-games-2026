// =====================================================================================
//  The traveler: walking. Input is a screen-relative stick (sx right, sy up the screen, length
//  0..1). Snappy on snow (top speed in about 0.2 s, stops in about 0.15 s), a little slower in
//  deep snow, slippery on the pond (you keep sliding when you let go, arms out). Steps are
//  counted from the distance walked; each one is an event (a print, a crunch, maybe a puff).
//  DOM-free.
// =====================================================================================
const SCR_R = [SQ2, -SQ2], SCR_U = [-SQ2, -SQ2];   // screen right and up on the ground (x, z)
function stickToWorld(sx, sy) { return [sx * SCR_R[0] + sy * SCR_U[0], sx * SCR_R[1] + sy * SCR_U[1]]; }
function worldToStick(x, z) { return [x * SCR_R[0] + z * SCR_R[1], x * SCR_U[0] + z * SCR_U[1]]; }
function makePlayer(W, x, z, heading) {
  return { x, z, y: heightAt(W, x, z), vx: 0, vz: 0, heading, speed: 0, phase: 0, walk: 0, surface: surfaceAt(W, x, z), slide: 0, balance: 0, step: 0, events: [], odo: 0, bump: 0, lock: 0, inside: false };
}
function playerUpdate(p, W, inp, dt) {
  p.events.length = 0;
  let sx = inp.sx || 0, sy = inp.sy || 0, m = Math.hypot(sx, sy);
  if (p.lock > 0) { p.lock -= dt; sx = sy = m = 0; }      // a short pause while you interact
  if (m > 1) { sx /= m; sy /= m; m = 1; }
  const [dx, dz] = m > .001 ? stickToWorld(sx / m, sy / m) : [0, 0];
  const surf = p.surface, ice = surf === 'ice';
  const top = PL.speed * (surf === 'snow' ? PL.snowMul : 1) * (m < .15 ? 0 : sstep(.15, .85, m) * .65 + .35);
  const tx = dx * top, tz = dz * top;
  if (ice) {
    const k = m > .15 ? PL.iceAccel : 0;
    p.vx += (tx - p.vx) * (1 - Math.exp(-k * dt)); p.vz += (tz - p.vz) * (1 - Math.exp(-k * dt));
    const f = Math.exp(-PL.iceFric * dt); if (m <= .15) { p.vx *= f; p.vz *= f; }
    const s = Math.hypot(p.vx, p.vz); if (s > PL.iceMax) { p.vx *= PL.iceMax / s; p.vz *= PL.iceMax / s; }
  } else {
    const k = m > .15 ? PL.accel : PL.decel;
    p.vx += (tx - p.vx) * (1 - Math.exp(-k * dt)); p.vz += (tz - p.vz) * (1 - Math.exp(-k * dt));
    if (m <= .15 && Math.hypot(p.vx, p.vz) < .05) p.vx = p.vz = 0;
  }
  // move, then push out of things (and lose the speed into them)
  const ox = p.x, oz = p.z;
  const c = collide(W, p.x + p.vx * dt, p.z + p.vz * dt, PL.r);
  p.x = c.x; p.z = c.z;
  if (c.hit) { const vn = p.vx * c.nx + p.vz * c.nz; if (vn < 0) { p.vx -= vn * c.nx; p.vz -= vn * c.nz; if (vn < -2.2) p.bump = .25; } }
  const moved = Math.hypot(p.x - ox, p.z - oz);
  p.speed = moved / Math.max(dt, 1e-4); p.odo += moved;
  // face the stick (or, sliding with no input, keep facing where you were)
  if (m > .15) { const want = Math.atan2(dx, -dz); p.heading += clamp(angNorm(want - p.heading), -PL.turn * dt, PL.turn * dt) * Math.min(1, 1.0); }
  p.surface = surfaceAt(W, p.x, p.z);
  p.slide = p.surface === 'ice' && p.speed > .5 && m <= .15 ? 1 : damp(p.slide, 0, 8, dt);
  p.balance = damp(p.balance, p.surface === 'ice' && p.speed > .4 ? 1 : 0, 6, dt);
  const gy = heightAt(W, p.x, p.z); p.y = damp(p.y, gy, gy > p.y ? 22 : 14, dt);
  p.inside = inRoom(p.x, p.z, .1);
  // the walk cycle: driven by distance walked under your own steam (not by sliding)
  const walking = m > .15 ? Math.min(p.speed, top + .2) : (p.surface === 'ice' ? 0 : p.speed);
  p.walk = damp(p.walk, clamp(walking / PL.speed, 0, 1.2), 12, dt);
  const before = Math.floor(p.phase * 2);
  p.phase += walking * dt / (PL.stride * 2);
  if (Math.floor(p.phase * 2) !== before && walking > .3) {
    p.step++;
    const side = p.step & 1 ? 1 : -1, rx = Math.cos(p.heading), rz = Math.sin(p.heading);
    p.events.push({ type: 'step', side, x: p.x + rx * side * .12, z: p.z + rz * side * .12, heading: p.heading, surface: p.surface, speed: walking });
  }
  if (p.bump > 0) p.bump -= dt;
  return p;
}
