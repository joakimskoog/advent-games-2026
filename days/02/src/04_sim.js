// =====================================================================================
//  Sled simulation: fixed 120 Hz step, deterministic, no DOM (unit-tested in node)
// =====================================================================================
const TUNE = {
  g: 22, jump: 10.5, coyote: .11, buffer: .14, friction: .012, drag: .003, minSpeed: 8, push: 6, maxSpeed: 25,
  airTilt: 3.2, launch: 3, smoothDeg: 14, okDeg: 24, roughDeg: 36, roughVn: 7, crashVn: 12, perfectAir: .9, boost: 2.5, presents: 8, capacity: 12, fallLose: 2, fallTime: .55, climbTime: .8, catchR: 1.5,
};
const DT = 1 / 120;
function newSim(startX = 0) {
  const x = Math.max(2, startX), a = Math.atan(groundSlope(x));
  return {
    t: 0, x, y: groundY(x), vx: 11 * Math.cos(a), vy: 11 * Math.sin(a), ang: a, grounded: true, canJump: true, sinceGround: 0, gk: Math.tan(a), climb: null, air: 0, buf: 0,
    presents: TUNE.presents, lost: [], events: [], jumps: 0, landings: { hop: 0, perfect: 0, smooth: 0, ok: 0, rough: 0, crash: 0 },
    maxAir: 0, falls: 0, caught: 0, got: PICKUPS.map(() => false), falling: 0, fallGap: null, finished: false, finishT: 0, stopped: false, rng: new RNG(77), wob: 0, wobV: 0, squash: 0,
  };
}
function simJump(s) { s.buf = TUNE.buffer; }
function simStep(s) {
  const T = TUNE, dt = DT; s.t += dt; s.buf = Math.max(0, s.buf - dt);
  if (s.falling > 0) { stepFall(s, dt); return; }
  if (s.grounded) {
    const k = groundSlope(s.x), l = Math.hypot(1, k), tx = 1 / l, ty = k / l;
    let sp = s.vx * tx + s.vy * ty;
    sp += -T.g * ty * dt; // gravity along the tangent
    sp -= (T.friction * T.g * tx + T.drag * sp * sp) * dt;
    if (s.finished) sp -= sp * sp / (2 * Math.max(.6, SLOPE.finish + 26 - s.x)) * dt + .3 * dt; // ease to a stop beside the tree
    if (!s.finished && sp < T.minSpeed) sp += T.push * dt;
    if (s.finished && sp < .4) { sp = 0; s.stopped = true; }
    sp = clamp(sp, 0, T.maxSpeed);
    s.vx = sp * tx; s.vy = sp * ty;
    s.sinceGround = 0; s.canJump = true; s.gk = k;
  } else s.sinceGround += dt;
  if (s.buf > 0 && !s.finished && s.canJump && (s.grounded || s.sinceGround < T.coyote)) {
    // a coyote jump pushes off the snow you just left, not the creek wall under you
    const k = s.grounded ? groundSlope(s.x) : s.gk, l = Math.hypot(1, k), nx = -k / l, ny = 1 / l;
    s.vx += nx * T.jump * .35; s.vy += ny * T.jump + Math.max(0, -s.vy) * .15;
    s.grounded = false; s.canJump = false; s.buf = 0; s.air = 0; s.jumps++; s.squash = -1; s.events.push({ k: 'jump', t: s.t });
  }
  if (!s.grounded) {
    s.vy -= T.g * dt; s.air += dt;
    s.vx -= T.drag * s.vx * Math.abs(s.vx) * dt * .5;
  }
  s.x += s.vx * dt; s.y += s.vy * dt;
  const gy = groundY(s.x);
  if (s.grounded) {
    // stay glued unless the hill falls away faster than we do: then we fly off the crest
    const curv = (groundY(s.x + 1.5) - 2 * gy + groundY(s.x - 1.5)) / 2.25;
    const shaped = SLOPE.gaps.some(g => s.x > g.x0 - 34 && s.x < g.x1 + 90); // run-ups and landing hills never throw you
    if (((curv * s.vx * s.vx < -T.g * T.launch && !shaped) || gapAt(s.x)) && !s.finished) { s.y = Math.max(gy, s.y) + .01; s.grounded = false; s.air = 0; s.events.push({ k: 'launch', t: s.t }); }
    else s.y = gy;
  } else {
    const g = gapAt(s.x, .4);
    if (g && s.y < g.far - .4 && s.x > g.x0 - .2) fall(s, g);
    else if (s.y <= gy) land(s, gy);
  }
  catchPresents(s);
  const ta = s.grounded ? Math.atan(groundSlope(s.x)) : Math.atan2(s.vy, Math.max(4, s.vx)) * .85;
  s.ang = damp(s.ang, ta, s.grounded ? 18 : T.airTilt, dt);
  s.wobV += (-120 * s.wob - 9 * s.wobV) * dt; s.wob += s.wobV * dt; s.squash = damp(s.squash, 0, 7, dt);
  if (!s.finished && s.x >= SLOPE.finish) { s.finished = true; s.finishT = s.t; s.events.push({ k: 'finish', t: s.t, presents: s.presents }); }
  for (const p of s.lost) stepPresent(p, dt);
}
function land(s, gy) {
  const T = TUNE, k = groundSlope(s.x), l = Math.hypot(1, k), tx = 1 / l, ty = k / l, nx = -k / l, ny = 1 / l;
  const vn = -(s.vx * nx + s.vy * ny), vt = s.vx * tx + s.vy * ty, air = s.air, deg = Math.atan2(Math.max(0, vn), Math.max(.1, vt)) * 180 / PI;
  let q, lose = 0, keep;
  if (air < .12) { q = 'hop'; keep = 1; }
  else if (deg < T.smoothDeg) { q = air >= T.perfectAir ? 'perfect' : 'smooth'; keep = 1; }
  else if (deg < T.okDeg || vn < T.roughVn) { q = 'ok'; keep = .92; }
  else if (deg < T.roughDeg || vn < T.crashVn) { q = 'rough'; keep = .8; lose = 1; }
  else { q = 'crash'; keep = .62; lose = deg > T.roughDeg + 14 ? 3 : 2; }
  let sp = Math.max(T.minSpeed * .8, vt * keep) + (q === 'perfect' ? T.boost : 0);
  s.vx = sp * tx; s.vy = sp * ty; s.y = gy; s.grounded = true; s.maxAir = Math.max(s.maxAir, air);
  s.landings[q]++; s.wobV -= Math.min(vn, 22) * .9; s.squash = Math.min(1, vn / 14);
  lose = Math.min(lose, s.presents);
  for (let i = 0; i < lose; i++) {
    s.presents--; const r = s.rng;
    s.lost.push({ slot: s.presents, x: s.x - .2, y: s.y + 1.1 + i * .5, vx: s.vx * r.range(.25, .6), vy: r.range(5, 10), a: 0, va: r.range(-9, 9), rest: false });
  }
  s.events.push({ k: 'land', q, vn, deg, air, lost: lose, t: s.t });
  s.air = 0;
}
// a frozen creek: the sled drops in, loses presents, and is helped out on the far bank
function fall(s, g) {
  const lose = Math.min(TUNE.fallLose, s.presents);
  for (let i = 0; i < lose; i++) { s.presents--; const r = s.rng; s.lost.push({ slot: s.presents, x: s.x, y: s.y + 1 + i * .5, vx: s.vx * r.range(.1, .4), vy: r.range(2, 5), a: 0, va: r.range(-9, 9), rest: false }); }
  s.falling = TUNE.fallTime + TUNE.climbTime; s.climb = null; s.fallGap = g; s.falls++; s.buf = 0; s.events.push({ k: 'fall', lost: lose, t: s.t });
}
function stepFall(s, dt) {
  const g = s.fallGap, T = TUNE, x2 = g.x1 + 2.5, y2 = groundY(x2); s.falling -= dt;
  if (s.falling > T.climbTime) { // drop to the ice
    s.vx *= Math.exp(-3 * dt); s.vy -= T.g * dt; s.x = Math.min(s.x + s.vx * dt, g.x1 - 1.3); s.y = Math.max(s.y + s.vy * dt, g.bottom + .2);
    s.ang = damp(s.ang, -.6, 5, dt);
  } else { // scramble up the far wall, staying in front of it until the runners clear the top, then over the edge
    if (!s.climb) s.climb = { x: s.x, y: s.y };
    const u = clamp(1 - s.falling / T.climbTime, 0, 1), px = s.x, py = s.y, top = g.far + .15, wx = Math.min(s.climb.x, g.x1 - 1.3);
    if (u < .6) { s.x = lerp(s.climb.x, wx, sstep(0, .3, u)); s.y = lerp(s.climb.y, top, sstep(0, .6, u)); }
    else { s.x = lerp(wx, x2, sstep(.6, 1, u)); s.y = Math.max(top, groundY(s.x)) + (s.x > g.x1 ? 0 : .15) * (1 - sstep(.6, 1, u)); if (s.x > g.x1) s.y = lerp(s.y, groundY(s.x), sstep(.6, 1, u)); }
    s.vx = (s.x - px) / dt; s.vy = (s.y - py) / dt;
    s.ang = damp(s.ang, u < .6 ? 1.1 : Math.atan(groundSlope(x2)), u < .6 ? 8 : 12, dt);
  }
  for (const p of s.lost) stepPresent(p, dt);
  if (s.falling <= 0) {
    const a = Math.atan(groundSlope(x2)), sp = T.minSpeed + 2;
    Object.assign(s, { x: x2, y: y2, vx: sp * Math.cos(a), vy: sp * Math.sin(a), ang: a, gk: Math.tan(a), grounded: true, air: 0, falling: 0, fallGap: null, climb: null, squash: .6 });
    s.events.push({ k: 'out', t: s.t });
  }
}
function catchPresents(s) {
  const cx = s.x + .1, cy = s.y + .9;
  for (let i = 0; i < PICKUPS.length; i++) {
    const p = PICKUPS[i]; if (s.got[i] || Math.abs(p.x - cx) > 3) continue;
    if (Math.hypot(p.x - cx, p.y - cy) < TUNE.catchR) {
      s.got[i] = true; const full = s.presents >= TUNE.capacity; if (!full) { s.presents++; s.caught++; }
      s.events.push({ k: 'catch', i, full, t: s.t });
    }
  }
}
function stepPresent(p, dt) {
  if (p.rest) return;
  p.vy -= TUNE.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
  const g = gapAt(p.x), gy = (g ? g.bottom : groundY(p.x)) + .3;
  if (p.y < gy) {
    p.y = gy; const k = groundSlope(p.x), l = Math.hypot(1, k), nx = -k / l, ny = 1 / l, vn = p.vx * nx + p.vy * ny;
    if (vn < 0) { p.vx -= 1.4 * vn * nx; p.vy -= 1.4 * vn * ny; }
    p.vx *= .82; p.va *= .6;
    if (Math.hypot(p.vx, p.vy) < 1.2) { p.rest = true; p.a = Math.atan(k) + Math.round((p.a - Math.atan(k)) / (PI / 2)) * PI / 2; }
  }
}
// autopilot used by the tests and ?bot=1: looks ahead and jumps when the jump would land cleanly
function cloneSim(s) { const c = Object.assign({}, s); c.lost = []; c.events = []; c.landings = Object.assign({}, s.landings); c.got = s.got.slice(); c.rng = new RNG(1); return c; }
function predictJump(s) {
  const c = cloneSim(s); simJump(c); let caught = 0;
  for (let i = 0; i < 600; i++) {
    simStep(c);
    for (const e of c.events) { if (e.k === 'catch') caught++; if (e.k === 'fall') return { k: 'fall', caught }; if (e.k === 'land') return Object.assign({ caught }, e); }
    c.events.length = 0; if (c.finished) return null;
  }
  return null;
}
function botWants(s) {
  if (!(s.grounded || s.sinceGround < TUNE.coyote) || !s.canJump || s.finished || s.falling || Math.round(s.t * 120) % 3) return false;
  const e = predictJump(s); if (!e || e.k === 'fall') return false;
  const g = SLOPE.gaps.find(g => g.x0 > s.x - 1), toGap = g ? g.x0 - s.x : 1e9;
  const sp = Math.hypot(s.vx, s.vy);
  if (toGap < 1) return e.q !== 'crash';                                      // last moment before the creek
  if (!s.grounded) return false;
  if (toGap < sp * .5) return e.q === 'perfect' || e.q === 'smooth' || e.q === 'ok';         // a clean gap jump from the run-up
  if (toGap < sp * 1.4) return false;                                        // keep the run-up for the gap jump
  if (e.caught && e.q !== 'crash' && e.q !== 'rough') return true;
  return (e.q === 'perfect' || e.q === 'smooth') && e.air > .7;
}
