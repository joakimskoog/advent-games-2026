// =====================================================================================
//  The payoff and the chase. You put the present under the tree: the last task, everything
//  ready. A moment later an evil laugh comes from behind you, and he is standing there, inside
//  the house. Once you have turned and seen him there is a heartbeat of nothing; then he
//  screams and sprints at you, in jerky snaps, far faster than you can move. There is no way
//  out: his hands are on you and the game cuts to black. If you never turn round, he comes
//  anyway. Pure logic (no DOM, GL or sound): runs in node for the data tests. He finds his way
//  with a flow field over the house floor (a 25 cm grid, refilled when you change cell) and
//  runs straight at you whenever the floor between you is clear.
// =====================================================================================
// delay: from the present under the tree to the laugh; behind/spread: where he can stand, metres
// behind you and turned off straight behind (radians); unseen: he comes anyway after this long;
// pause: the heartbeat after you see him; close: walk into him and he goes at once
const PAYOFF = { delay: 1.2, behind: [3.2, 2.8, 3.6, 2.4, 4.0, 2.0], spread: [0, .35, -.35, .7, -.7, 1.0, -1.0, 1.3, -1.3], unseen: 5, pause: .6, close: 1.4 };
// a sprint, far over your run (3.6 m/s). snap: how often his drawn position catches up (12 a second, like stop motion)
const CHASE = { top: 6.4, accel: 16, catchD: 1.0, stride: 1.1, snap: 1 / 12, cell: .25, nx: 40, nz: 28, margin: .04 };
const CHASE_LIVE = { wait: 1, pause: 1, chase: 1, caught: 1 };

function makeChase() {
  return { phase: 'off', t: 0, x: 0, z: 0, dx: 0, dz: 0, v: 0, dist: 0, steps: 0, snapT: 0, d: 99, nav: null, outcome: null };
}
// the floor he can stand on: cells whose centre is at least his radius (plus a margin) from anything that blocks the body
function navBuild(colliders) {
  const { nx, nz, cell, margin } = CHASE, free = new Uint8Array(nx * nz), r = RADIUS + margin;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const cx = (i + .5) * cell, cz = (j + .5) * cell; let ok = 1;
    for (const c of colliders) {
      if (c.kind === 'lintel' || c.y1 < .25 || c.y0 > 1.7) continue;
      const dx = cx - clamp(cx, c.x0, c.x1), dz = cz - clamp(cz, c.z0, c.z1);
      if (dx * dx + dz * dz < r * r) { ok = 0; break; }
    }
    free[j * nx + i] = ok;
  }
  return { free, dist: new Int16Array(nx * nz), queue: new Int32Array(nx * nz), seed: -1 };
}
const navCell = (x, z) => { const i = Math.floor(x / CHASE.cell), j = Math.floor(z / CHASE.cell); return i < 0 || j < 0 || i >= CHASE.nx || j >= CHASE.nz ? -1 : j * CHASE.nx + i; };
const navFree = (N, x, z) => { const c = navCell(x, z); return c >= 0 && N.free[c] === 1; };
// steps from every free cell to the cell at (x, z) (4-connected); refilled only when that cell changes
function navField(N, x, z) {
  const seed = navCell(x, z); if (seed === N.seed) return; N.seed = seed;
  const { nx, nz } = CHASE, D = N.dist, Q = N.queue; D.fill(-1); let h = 0, t = 0;
  const add = (c, d) => { if (c >= 0 && N.free[c] && D[c] < 0) { D[c] = d; Q[t++] = c; } };
  if (seed >= 0 && N.free[seed]) add(seed, 0);
  else if (seed >= 0) { const si = seed % nx, sj = (seed - si) / nx; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const i = si + di, j = sj + dj; if (i >= 0 && j >= 0 && i < nx && j < nz) add(j * nx + i, 0); } }
  while (h < t) {
    const c = Q[h++], i = c % nx, j = (c - i) / nx, d = D[c] + 1;
    if (i > 0) add(c - 1, d); if (i < nx - 1) add(c + 1, d); if (j > 0) add(c - nx, d); if (j < nz - 1) add(c + nx, d);
  }
}
// is the floor clear along a straight line (the last stretch near the target may hug a wall)
function navClear(N, x0, z0, x1, z1, skipEnd = 0) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / .1);
  for (let k = 1; k <= n; k++) { const f = k / n; if (len * (1 - f) < skipEnd) break; if (!navFree(N, x0 + (x1 - x0) * f, z0 + (z1 - z0) * f)) return false; }
  return true;
}
// where to head for now: straight at you when the floor between is clear, else as far down the field as he can see
const _tg = [0, 0];
function navTarget(N, x, z, px, pz) {
  if (navClear(N, x, z, px, pz, .4)) { _tg[0] = px; _tg[1] = pz; return _tg; }
  const { nx, cell } = CHASE, D = N.dist; let c = navCell(x, z);
  if (c < 0 || D[c] < 0) {   // off the field (pressed into a corner): the nearest cell on it
    let best = -1, bd = 1e9; for (let k = 0; k < D.length; k++) if (D[k] >= 0) { const i = k % nx, j = (k - i) / nx, d = Math.hypot((i + .5) * cell - x, (j + .5) * cell - z); if (d < bd) { bd = d; best = k; } }
    if (best < 0) { _tg[0] = px; _tg[1] = pz; return _tg; }
    const i = best % nx; _tg[0] = (i + .5) * cell; _tg[1] = ((best - i) / nx + .5) * cell; return _tg;
  }
  let tx = x, tz = z;
  for (let s = 0; s < 16 && D[c] > 0; s++) {
    const i = c % nx; let next = -1;
    if (i > 0 && D[c - 1] >= 0) next = c - 1;
    if (i < nx - 1 && D[c + 1] >= 0 && (next < 0 || D[c + 1] < D[next])) next = c + 1;
    if (c - nx >= 0 && D[c - nx] >= 0 && (next < 0 || D[c - nx] < D[next])) next = c - nx;
    if (c + nx < D.length && D[c + nx] >= 0 && (next < 0 || D[c + nx] < D[next])) next = c + nx;
    if (next < 0) break; c = next;
    const ci = c % nx, cx = (ci + .5) * cell, cz = ((c - ci) / nx + .5) * cell;
    if (s > 0 && !navClear(N, x, z, cx, cz)) break;
    tx = cx; tz = cz;
  }
  _tg[0] = tx; _tg[1] = tz; return _tg;
}

const _body = { x: 0, z: 0 }, _e1 = [0, 1, 0], _e2 = [0, 1, 0], _f = [0, 0, 0];
// somewhere behind you to stand: open floor in your room, in plain sight once you turn, nowhere near the screen
function behindSpot(C, N, eye, yaw, pitch, view, px, pz) {
  const room = roomAt(px, pz);
  for (const d of PAYOFF.behind) for (const a of PAYOFF.spread) {
    const ang = yaw + PI + a, x = px + Math.sin(ang) * d, z = pz - Math.cos(ang) * d;
    _e1[0] = x; _e1[2] = z; _e2[0] = px; _e2[2] = pz; _e1[1] = _e2[1] = 1.5;
    if (!navFree(N, x, z) || roomAt(x, z) !== room || !sightClear(_e1, _e2)) continue;   // furniture between you is fine: he stands behind the sofa
    _f[0] = x; _f[1] = 0; _f[2] = z; if (seesFeet(_f, eye, yaw, pitch, view, true)) continue;
    C.x = C.dx = x; C.z = C.dz = z; return true;
  }
  return false;
}
// no room behind you (your back to a wall): anywhere you cannot see now, in plain sight once you turn, nearest 3 m away
function anySpot(C, N, eye, yaw, pitch, view, px, pz) {
  const { nx, cell } = CHASE; let best = -1, bd = 1e9;
  for (let k = 0; k < N.free.length; k++) {
    if (!N.free[k]) continue; const i = k % nx, x = (i + .5) * cell, z = ((k - i) / nx + .5) * cell, d = Math.hypot(x - px, z - pz);
    if (d < 1.6 || Math.abs(d - 3) >= bd) continue;   // any room, as long as you will see him (through a doorway is fine)
    _e1[0] = x; _e1[2] = z; _e2[0] = px; _e2[2] = pz; _e1[1] = _e2[1] = 1.5; if (!sightClear(_e1, _e2)) continue;
    _f[0] = x; _f[1] = 0; _f[2] = z; if (seesFeet(_f, eye, yaw, pitch, view, true)) continue;
    best = k; bd = Math.abs(d - 3);
  }
  if (best < 0) return false;
  const i = best % nx; C.x = C.dx = (i + .5) * cell; C.z = C.dz = ((best - i) / nx + .5) * cell; return true;
}
// one frame: E is the evening, the camera is eye/yaw/pitch with view = { tanV, aspect }, px/pz where you stand.
// Returns this frame's events: appear (behind you, laughing), payoff (you have seen him), chase (he screams and comes),
// thud (one of his steps), caught.
function chaseUpdate(C, E, eye, yaw, pitch, view, px, pz, dt, colliders) {
  let ev = NO_EVENTS; const push = e => { if (ev === NO_EVENTS) ev = []; ev.push(e); };
  const N = C.phase === 'off' ? null : C.nav || (C.nav = navBuild(colliders));
  const near = () => Math.hypot(px - C.x, pz - C.z) < PAYOFF.close;
  switch (C.phase) {
    case 'off':
      if (!E.present) break;
      C.phase = 'set'; C.t = 0; return ev;
    case 'set':
      C.t += dt;
      if (C.t >= PAYOFF.delay && (behindSpot(C, N, eye, yaw, pitch, view, px, pz) || (C.t >= PAYOFF.delay + .5 && anySpot(C, N, eye, yaw, pitch, view, px, pz)))) { C.phase = 'wait'; C.t = 0; push('appear'); }
      break;
    case 'wait':
      C.t += dt; _f[0] = C.x; _f[1] = 0; _f[2] = C.z;
      if (seesFeet(_f, eye, yaw, pitch, view)) { C.phase = 'pause'; C.t = 0; push('payoff'); }
      else if (C.t >= PAYOFF.unseen || near()) { C.phase = 'chase'; C.t = 0; C.v = 0; push('chase'); }   // you never turned round: he comes anyway
      break;
    case 'pause':
      C.t += dt;
      if (C.t >= PAYOFF.pause || near()) { C.phase = 'chase'; C.t = 0; C.v = 0; push('chase'); }
      break;
    case 'chase': {
      C.t += dt;
      navField(N, px, pz);
      C.v = Math.min(CHASE.top, C.v + CHASE.accel * dt);
      const tg = navTarget(N, C.x, C.z, px, pz), mx = tg[0] - C.x, mz = tg[1] - C.z, m = Math.hypot(mx, mz), step = Math.min(m, C.v * dt);
      const ox = C.x, oz = C.z;
      if (m > 1e-4) { C.x += mx / m * step; C.z += mz / m * step; }
      _body.x = C.x; _body.z = C.z; collide(_body, colliders); C.x = _body.x; C.z = _body.z;
      C.dist += Math.hypot(C.x - ox, C.z - oz);
      const n = Math.floor(C.dist / CHASE.stride); if (n >= C.steps) { C.steps = n + 1; push('thud'); }
      if ((C.snapT += dt) >= CHASE.snap) { C.snapT %= CHASE.snap; C.dx = C.x; C.dz = C.z; }
      // within arm's reach, and nothing but open floor or a doorway between you (never through a wall)
      _e1[0] = C.x; _e1[2] = C.z; _e2[0] = px; _e2[2] = pz; _e1[1] = _e2[1] = 1;
      if (Math.hypot(px - C.x, pz - C.z) < CHASE.catchD && sightClear(_e1, _e2)) { C.phase = 'caught'; C.outcome = 'caught'; C.dx = C.x; C.dz = C.z; push('caught'); }
      break;
    }
  }
  C.d = CHASE_LIVE[C.phase] ? Math.hypot(px - C.x, pz - C.z) : 99;
  return ev;
}
