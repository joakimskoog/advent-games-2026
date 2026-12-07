// =====================================================================================
//  Actors: the corrupted toys (nutcracker soldiers, gingerbread runners, possessed snowmen,
//  flying ornaments), what they throw at you, the festive props you can shoot, pickups, debris
//  and particles. Every shootable thing carries hit spheres (some marked weak) rebuilt each frame.
//  Attacks are rationed by a threat budget so the screen never throws more than you can read.
// =====================================================================================
const FOES = {
  nut: { hp: 3, score: 150, weakX: 2, name: 'Nutcracker' },
  gin: { hp: 1, score: 100, weakX: 2, name: 'Gingerbread' },
  snow: { hp: 12, score: 400, weakX: 3, name: 'Snowman' },
  orn: { hp: 1, score: 120, weakX: 1, name: 'Ornament' },
};
const SHOTS = {
  cork: { dur: 1.45, hp: 1, arc: 1.2, r: 0.55, score: 50, mesh: () => M.cork },
  ball: { dur: 1.8, hp: 3, arc: 3.6, r: 0.85, score: 100, mesh: () => M.ball },
  coal: { dur: 1.6, hp: 1, arc: 3.0, r: 0.7, score: 60, mesh: () => M.coal },
};
const _r = M4.make(), _a = M4.make(), _b = M4.make(), _c = M4.make(), _d = M4.make(), _e = M4.make(), _f = M4.make();
function part(mesh, out, parent, x, y, z, ry = 0, rx = 0, rz = 0, s = 1, fl = 0, gl = 0) { M4child(out, parent, x, y, z, ry, rx, rz, s); if (mesh) putMesh(R.dyn, mesh, out, fl, gl); return out; }
const faceEye = p => Math.atan2(R.eye[0] - p[0], R.eye[2] - p[2]);
const inFront = (p, k = -4) => (p[0] - R.eye[0]) * R.fwd[0] + (p[1] - R.eye[1]) * R.fwd[1] + (p[2] - R.eye[2]) * R.fwd[2] > k;

// ---- threat budget: windups, leaps and projectiles in flight
function threatCap() { return G.boss ? 3 : G.sec <= 0 ? 2 : 3; }
// an attack only starts where you can see it: a toy off the edge of the screen (a narrow portrait
// phone sees less of the street) waits until the camera brings it in
function onScreen(p) { const q = project([p[0], p[1] + 1, p[2]]), ix = 24 + R.W * 0.04, iy = R.H * 0.1; return !!q && q[0] > ix && q[0] < R.W - ix && q[1] > iy && q[1] < R.H - iy; }
function takeTok(e) { if (e.tok) return true; if (G.threat >= threatCap() || (e.p && !onScreen(e.p))) return false; G.threat++; e.tok = true; return true; }
function dropTok(e) { if (e.tok) { e.tok = false; G.threat = Math.max(0, G.threat - 1); } }

// ---- particles
function puff(p, n, col, spd, size, life, opts = {}) {
  for (let i = 0; i < n; i++) {
    const v = V.norm([rr(-1, 1), rr(-1, 1) + (opts.up || 0), rr(-1, 1)]), s = spd * rr(0.4, 1);
    G.parts.push({ p: p.slice(), v: V.mul(v, s), life: life * rr(0.6, 1.1), max: 0, size: size * rr(0.6, 1.2), size1: opts.grow ?? 1.6, c: col, a: opts.a ?? 0, shape: opts.shape ?? 0, g: opts.g ?? 0, drag: opts.drag ?? 2.5, rot: rr(0, TAU), rv: rr(-4, 4) });
    G.parts[G.parts.length - 1].max = G.parts[G.parts.length - 1].life;
  }
}
const SPARK = [1, 0.85, 0.4], GOLD = [1, 0.78, 0.25], SNOWC = [0.92, 0.95, 1], BADC = [0.62, 0.2, 1], BADG = [0.45, 1, 0.25], RED = [1, 0.2, 0.25], WHITE = [1, 1, 1];
function sparks(p, n, col = SPARK, spd = 8) { puff(p, n, col, spd, 0.14, 0.45, { shape: 3, g: 9, drag: 1.5, grow: 0.3 }); }
function flare(p, size, col, life = 0.25) { G.parts.push({ p: p.slice(), v: [0, 0, 0], life, max: life, size, size1: 1.8, c: col, a: 0, shape: 0, g: 0, drag: 0, rot: 0, rv: 0 }); }
function ringFx(p, size, col, life = 0.35) { G.parts.push({ p: p.slice(), v: [0, 0, 0], life, max: life, size: size * 0.3, size1: 3.2, c: col, a: 0, shape: 2, g: 0, drag: 0, rot: 0, rv: 0 }); }
function debris(mesh, p, v, s = 1, life = 2.2) { G.debris.push({ m: mesh, p: p.slice(), v: v.slice(), r: [rr(0, TAU), rr(0, TAU), rr(0, TAU)], w: [rr(-9, 9), rr(-9, 9), rr(-9, 9)], life, s }); }
function burst(meshes, p, n, spd, up = 4) { for (let i = 0; i < n; i++) { const m = meshes[i % meshes.length]; debris(m, V.add(p, [rr(-0.3, 0.3), rr(-0.2, 0.4), rr(-0.3, 0.3)]), [rr(-spd, spd), rr(up * 0.5, up * 1.4), rr(-spd, spd)]); } }

// ---- enemies
function spawnFoe(type, p, o = {}) {
  const e = { type, p: p.slice(), dst: (o.dst || p).slice(), ry: faceEye(p), hp: FOES[type].hp, t: 0, st: 0, state: 'enter', flash: 0, alive: true, hits: [], o, walk: rr(0, 6), wait: o.wait ?? rr(0.3, 1.2), tok: false, aim: 0, dmgWind: 0, enc: o.enc || null, y0: p[1] };
  if (type === 'snow') { e.state = 'rise'; e.rise = 0; SFX.poof(); }
  if (type === 'orn') { e.state = 'hover'; e.anchor = p.slice(); e.ang = rr(0, TAU); e.rad = o.rad ?? rr(2, 4); e.wait = o.wait ?? rr(1.2, 3); }
  if (type === 'gin') { e.zig = rr(0, 6); }
  G.foes.push(e); return e;
}
function setState(e, s) { e.state = s; e.st = 0; }
function moveTo(e, speed, dt) {
  const d = V.sub(e.dst, e.p); d[1] = 0; const l = Math.hypot(d[0], d[2]);
  if (l < 0.15) return true;
  const k = Math.min(1, speed * dt / l); e.p[0] += d[0] * k; e.p[2] += d[2] * k;
  e.ry = damp(e.ry, Math.atan2(d[0], d[2]), 10, dt); return false;
}
function turnTo(e, a, k, dt) { let d = a - e.ry; while (d > PI) d -= TAU; while (d < -PI) d += TAU; e.ry += d * (1 - Math.exp(-k * dt)); }
function eyeTarget(ox = 0, oy = 0, f = 1.1) { return [R.eye[0] + R.fwd[0] * f + R.right[0] * ox + R.up[0] * oy, R.eye[1] + R.fwd[1] * f + R.right[1] * ox + R.up[1] * oy, R.eye[2] + R.fwd[2] * f + R.right[2] * ox + R.up[2] * oy]; }
function bez(a, c, b, u) { const k = 1 - u; return [k * k * a[0] + 2 * k * u * c[0] + u * u * b[0], k * k * a[1] + 2 * k * u * c[1] + u * u * b[1], k * k * a[2] + 2 * k * u * c[2] + u * u * b[2]]; }

const FOE_UPDATE = {
  nut(e, dt) {
    // toys hurry while they are still off screen, then come on at their own pace
    if (e.state === 'enter') { e.walk += dt * (e.offT > 0 ? 18 : 9); if (moveTo(e, e.offT > 0 ? 12 : 3.0, dt)) setState(e, 'idle'); return; }
    turnTo(e, faceEye(e.p), 6, dt);
    if (e.state === 'idle') { e.aim = damp(e.aim, 0, 6, dt); e.wait -= dt; if (e.wait <= 0 && inFront(e.p, 4) && takeTok(e)) { setState(e, 'aim'); SFX.warn(); } }
    else if (e.state === 'aim') { e.aim = damp(e.aim, 1, 9, dt); if (e.st > 0.9) { fireShot('cork', e.muzzle || V.add(e.p, [0, 1.7, 0]), e); setState(e, 'recover'); } }
    else if (e.state === 'recover') { e.aim = damp(e.aim, 0.4, 5, dt); if (e.st > 0.5) { e.wait = rr(1.1, 2.4); if (rnd() < 0.35 && !e.o.still) { const F = R.right; e.dst = V.add(e.p, V.mul([F[0], 0, F[2]], rr(-2.5, 2.5))); setState(e, 'enter'); } else setState(e, 'idle'); } }
    else if (e.state === 'stagger') { e.aim = damp(e.aim, 0, 8, dt); if (e.st > 0.5) { e.wait = rr(0.6, 1.4); setState(e, 'idle'); } }
  },
  gin(e, dt) {
    if (e.state === 'enter') {
      e.walk += dt * 16; e.zig += dt * 5;
      const d = V.sub(e.dst, e.p); d[1] = 0; const l = Math.hypot(d[0], d[2]);
      if (l < 0.3) { setState(e, 'ready'); return; }
      const side = [-d[2] / l, 0, d[0] / l], z = Math.sin(e.zig) * 0.8 * Math.min(1, l / 6), k = Math.min(1, (e.offT > 0 ? 20 : 7.5) * dt / l);
      e.p[0] += d[0] * k + side[0] * z * dt * 6; e.p[2] += d[2] * k + side[2] * z * dt * 6;
      e.ry = Math.atan2(d[0], d[2]); return;
    }
    if (e.state === 'ready') {
      turnTo(e, faceEye(e.p), 10, dt); e.walk += dt * 5;
      if (takeTok(e)) { setState(e, 'crouch'); SFX.warn(); }
      // waiting beside or behind the camera (the square turns it away from the road): run round into view
      else if (e.offT > 0.8) { e.p[1] = 0; e.dst = groundInView(rr(-0.5, 0.5), rr(0.66, 0.74), 16); setState(e, 'enter'); }
      else e.p[1] = Math.abs(Math.sin(e.t * 6)) * 0.3;
    }
    else if (e.state === 'crouch') { turnTo(e, faceEye(e.p), 10, dt); e.p[1] = 0; if (e.st > 0.6) { setState(e, 'leap'); e.from = e.p.slice(); SFX.throw(); } }
    else if (e.state === 'leap') {
      const u = Math.min(1, e.st / 0.8), T = eyeTarget(0, -0.25, 1.4), c = V.add(V.lerp(e.from, T, 0.5), [0, 3.2, 0]);
      e.p = bez(e.from, c, T, u); e.ry = faceEye(e.from);
      if (u >= 1) { e.alive = false; dropTok(e); hurtPlayer('gin'); burst([M.chip.cookie, M.chip.icing], V.add(R.eye, V.mul(R.fwd, 1.5)), 6, 3, 2); }
    }
  },
  snow(e, dt) {
    if (e.state === 'rise') { e.rise = Math.min(1, e.rise + dt / 1.2); e.p[1] = -3.4 * (1 - sstep(0, 1, e.rise)); if (e.t % 0.1 < dt) puff([e.p[0], 0.2, e.p[2]], 2, SNOWC, 3, 0.6, 0.7, { shape: 4, a: 0.9, up: 1.5, g: -1, grow: 2 });
      if (e.rise >= 1) { e.p[1] = 0; setState(e, 'idle'); } return; }
    turnTo(e, faceEye(e.p), 3, dt);
    if (e.state === 'idle') { e.wait -= dt; if (e.wait <= 0 && inFront(e.p, 4) && takeTok(e)) { setState(e, 'wind'); e.dmgWind = 0; SFX.warn(); } }
    else if (e.state === 'wind') { if (e.st > 1.35) { fireShot('ball', V.add(e.p, [0, 4.1, 0]), e); setState(e, 'recover'); SFX.throw(); } }
    else if (e.state === 'recover') { if (e.st > 0.8) { e.wait = rr(2.2, 3.6); setState(e, 'idle'); } }
    else if (e.state === 'stagger') { if (e.st > 0.9) { e.wait = rr(1, 2); setState(e, 'idle'); } }
  },
  orn(e, dt) {
    if (e.state === 'hover') {
      e.ang += dt * 1.6; e.p = V.add(e.anchor, [Math.cos(e.ang) * e.rad, Math.sin(e.ang * 1.7) * 0.8, Math.sin(e.ang) * e.rad]);
      e.wait -= dt; if (e.wait <= 0 && inFront(e.p, 4) && takeTok(e)) { setState(e, 'tele'); SFX.warn(); }
    } else if (e.state === 'tele') { e.p[1] += Math.sin(e.st * 40) * 0.01; if (e.st > 0.65) { setState(e, 'dive'); e.from = e.p.slice(); SFX.throw(); } }
    else if (e.state === 'dive') {
      const u = Math.min(1, e.st / 1.25), T = eyeTarget(0, 0, 1.3), c = V.add(V.lerp(e.from, T, 0.4), [0, 1.2, 0]);
      e.p = bez(e.from, c, T, u * u * (3 - 2 * u) * 0.3 + u * 0.7);
      if (u >= 1) { e.alive = false; dropTok(e); hurtPlayer('orn'); }
    }
  },
};
// a spot on the ground that is on screen whatever its shape: the ray through screen point (fx -1..1 across,
// fy 0..1 down) meets the ground; d caps how far (and stands in when the ray never comes down)
function groundInView(fx, fy, d) {
  const r = screenRay(R.W * (0.5 + fx * 0.5), R.H * fy);
  const t = r[1] < -0.02 ? Math.min(d, -R.eye[1] / r[1]) : d, p = V.mad(R.eye, r, t); p[1] = 0; return p;
}
function updateFoes(dt) {
  for (const e of G.foes) {
    if (!e.alive) continue;
    e.t += dt; e.st += dt; e.flash = Math.max(0, e.flash - dt * 7);
    e.offT = onScreen(e.p) ? 0 : (e.offT || 0) + dt;
    FOE_UPDATE[e.type](e, dt);
    // left behind the sleigh: gone
    if (e.alive && !G.boss && !inFront(e.p, -6) && e.t > 1) { e.alive = false; e.gone = true; dropTok(e); }
  }
  G.foes = G.foes.filter(e => e.alive);
}

// ---- drawing enemies, and their hit spheres
function drawFoe(e) {
  const fl = e.flash, h = e.hits; h.length = 0;
  if (e.type === 'nut') {
    const walking = e.state === 'enter', lg = walking ? Math.sin(e.walk) * 0.55 : 0, bob = walking ? Math.abs(Math.cos(e.walk)) * 0.06 : 0;
    const st = e.state === 'stagger' ? Math.sin(e.st * 30) * 0.2 * (1 - e.st * 2) : 0;
    M4.trs(_r, e.p[0], e.p[1] + 1.0 + bob, e.p[2], e.ry, st, 0, 1); putMesh(R.dyn, M.nut.body, _r, fl);
    part(M.nut.head, _a, _r, 0, 0.9, 0, 0, -e.aim * 0.15, Math.sin(e.t * 2 + e.walk) * 0.05, 1, fl);
    part(M.nut.leg, _b, _r, -0.17, 0, 0, 0, lg, 0, 1, fl); part(M.nut.leg, _b, _r, 0.17, 0, 0, 0, -lg, 0, 1, fl);
    part(M.nut.arm, _b, _r, -0.48, 0.78, 0, 0, -lg * 0.8 - e.aim * 0.9, -0.1, 1, fl);
    const pitch = Math.atan2(R.eye[1] - e.p[1] - 1.8, Math.hypot(R.eye[0] - e.p[0], R.eye[2] - e.p[2]));
    part(M.nut.arm, _c, _r, 0.48, 0.78, 0, 0, lerp(-0.55 + lg * 0.3, -PI / 2 - pitch, e.aim), 0.05, 1, fl);
    part(M.nut.rifle, _d, _c, 0, -0.62, 0.02, 0, PI / 2, 0, 1, fl);
    e.muzzle = M4.pt(_d, 0, 0.03, 0.9);
    if (e.state === 'aim') { const u = e.st / 0.9; spr(e.muzzle, 0.25 + u * 0.4, 1, 0.5 * (1 - u) + 0.15, 0.15, 0, 0); teleRing(e.muzzle, u, 1.4); }
    h.push({ c: M4.pt(_a, 0, 0.55, 0), r: 0.5, weak: true }, { c: M4.pt(_r, 0, 0.45, 0), r: 0.58 }, { c: M4.pt(_r, 0, -0.5, 0), r: 0.45 });
  } else if (e.type === 'gin') {
    const run = e.state === 'enter' || e.state === 'ready', lg = run ? Math.sin(e.walk) * 1.0 : 0;
    const crouch = e.state === 'crouch' ? sstep(0, 0.3, e.st) : 0, leap = e.state === 'leap';
    M4.trs(_r, e.p[0], e.p[1] + 0.62 - crouch * 0.22, e.p[2], e.ry, leap ? 0.5 : crouch * 0.35, run ? Math.sin(e.walk) * 0.12 : 0, 1); putMesh(R.dyn, M.gin.body, _r, fl);
    part(M.gin.head, _a, _r, 0, 0.62, 0, 0, 0, Math.sin(e.t * 9) * 0.12, 1, fl, e.state === 'crouch' ? 0.6 : 0);
    part(M.gin.leg, _b, _r, -0.14, 0.02, 0, 0, leap ? -0.8 : lg - crouch, 0, 1, fl); part(M.gin.leg, _b, _r, 0.14, 0.02, 0, 0, leap ? 0.4 : -lg - crouch, 0, 1, fl);
    const arm = leap ? 2.6 : run ? 0.9 + Math.sin(e.walk * 1.3) * 0.5 : 0.7 + crouch;
    part(M.gin.arm, _b, _r, -0.33, 0.55, 0, 0, run ? lg * 0.6 : 0, -arm, 1, fl); part(M.gin.arm, _b, _r, 0.33, 0.55, 0, 0, run ? -lg * 0.6 : 0, arm, 1, fl);
    const hc = M4.pt(_a, 0, 0.32, 0);
    if (e.state === 'crouch') teleRing(hc, e.st / 0.6, 1.3);
    h.push({ c: hc, r: 0.42, weak: true }, { c: M4.pt(_r, 0, 0.25, 0), r: 0.48 });
  } else if (e.type === 'snow') {
    const wind = e.state === 'wind' ? sstep(0, 0.5, e.st) : e.state === 'recover' ? 1 - sstep(0, 0.3, e.st) : 0;
    const sway = Math.sin(e.t * 1.6) * 0.06, stg = e.state === 'stagger' ? Math.sin(e.st * 24) * 0.25 * (1 - e.st) : 0;
    M4.trs(_r, e.p[0], e.p[1], e.p[2], e.ry, 0, sway * 0.5, 1); putMesh(R.dyn, M.snow.base, _r, fl);
    part(M.snow.mid, _a, _r, 0, 1.55, 0, 0, -wind * 0.15 + stg, sway, 1, fl);
    part(M.snow.head, _b, _a, 0, 0.85, 0, stg, -wind * 0.1, -sway, 1, fl, e.state === 'wind' ? 0.4 + 0.4 * Math.sin(e.st * 20) : 0);
    const a = 0.9 + wind * 1.75;
    part(M.snow.arm, _c, _a, -0.6, 0.38, 0, 0, -wind * 0.3, -a, 1, fl); part(M.snow.arm, _c, _a, 0.6, 0.38, 0, 0, -wind * 0.3, a, 1, fl);
    if (e.state === 'wind') { const u = e.st / 1.35, bp = V.add(e.p, [0, 4.1, 0]); M4.trs(_d, bp[0], bp[1], bp[2], e.t * 2, 0, 0, 0.3 + 0.7 * sstep(0, 0.6, u)); putMesh(R.dyn, M.ball, _d); teleRing(bp, u, 1.5); }
    h.push({ c: M4.pt(_b, 0, 0.42, 0.1), r: 0.58, weak: true }, { c: M4.pt(_a, 0, 0.25, 0), r: 0.72 }, { c: M4.pt(_r, 0, 0.82, 0), r: 0.98 });
  } else if (e.type === 'orn') {
    const tele = e.state === 'tele';
    M4.trs(_r, e.p[0], e.p[1], e.p[2], e.t * 2.5, Math.sin(e.t * 3) * 0.3, 0, 1); putMesh(R.dyn, M.orn, _r, fl, tele ? 0.8 * (0.5 + 0.5 * Math.sin(e.st * 30)) : 0.15 * Math.sin(e.t * 5));
    spr(e.p, 1.4, 0.55, 0.15, 0.9, 0, 0);
    if (tele) teleRing(e.p, e.st / 0.65, 1.5);
    h.push({ c: e.p.slice(), r: 0.75, weak: false });
  }
}
// the attack telegraph: a ring that closes in and goes from gold to red
function teleRing(p, u, size) { u = sat(u); const k = 1 - u; spr(p, size * (0.45 + k * 0.9), 0.9, 0.7 * k + 0.12, 0.15 * k + 0.08, 0, 2, 0); if (u > 0.6 && (G.t * 12 % 1) < 0.5) spr(p, size * 0.4, 1, 0.3, 0.2, 0, 3, 0.78); }

function hurtFoe(e, dmg, weak, dir, src) {
  const def = FOES[e.type];
  const d = dmg * (weak ? def.weakX : 1);
  e.hp -= d; e.flash = 1;
  if (e.type === 'nut' && e.state === 'aim') { dropTok(e); setState(e, 'stagger'); }
  if (e.type === 'snow' && e.state === 'wind') { e.dmgWind += d; if (e.dmgWind >= 5) { dropTok(e); setState(e, 'stagger'); callout('Interrupted!', 0.8); } }
  if (e.type === 'nut' || e.type === 'gin') { e.p[0] += dir[0] * 0.08; e.p[2] += dir[2] * 0.08; }
  if (e.hp <= 0) killFoe(e, weak, dir, src);
  return d;
}
function killFoe(e, weak, dir, src) {
  e.alive = false; dropTok(e);
  const def = FOES[e.type]; let pts = def.score;
  let tag = '';
  if (e.type === 'gin' && e.state === 'leap') { pts += 100; tag = 'MID-AIR!'; }
  if (weak) { pts += 50; }
  if (src === 'boom') { pts += 100; tag = 'BOOM!'; }
  G.kills++;
  addScore(pts, e.hits[0] ? e.hits[0].c : e.p, tag || (weak ? 'WEAK POINT!' : ''), weak ? 'w' : '');
  const c = e.hits[1] ? e.hits[1].c : e.p, push = V.mul(dir, 4);
  if (e.type === 'nut') {
    SFX.clack();
    debris(M.nut.head, e.hits[0] ? e.hits[0].c : c, V.add(push, [rr(-2, 2), 7, rr(-2, 2)]), 1, 2.6);
    debris(M.nut.body, c, V.add(push, [rr(-1, 1), 3, rr(-1, 1)]), 1, 2.4);
    for (let i = 0; i < 2; i++) debris(M.nut.leg, V.add(e.p, [0, 0.6, 0]), [rr(-3, 3), 4, rr(-3, 3)], 1, 2.2);
    debris(M.nut.arm, V.add(e.p, [0, 1.5, 0]), [rr(-3, 3), 5, rr(-3, 3)]); debris(M.nut.rifle, V.add(e.p, [0, 1.3, 0]), [rr(-3, 3), 5, rr(-3, 3)]);
    burst([M.chip.wood, M.chip.gold, M.chip.black], c, 8, 4, 5); sparks(c, 14, GOLD);
  } else if (e.type === 'gin') {
    SFX.crumble();
    debris(M.gin.head, c, V.add(push, [rr(-2, 2), 6, rr(-2, 2)])); burst([M.chip.cookie, M.chip.cookie, M.chip.icing], c, 12, 4, 5);
    puff(c, 10, [0.75, 0.45, 0.2], 3, 0.25, 0.6, { shape: 5, a: 1, g: 6, grow: 0.5 });
  } else if (e.type === 'snow') {
    SFX.poof();
    const top = e.hits[0] ? e.hits[0].c : c;
    debris(M.chip.hat, V.add(top, [0, 0.4, 0]), [rr(-2, 2), 9, rr(-2, 2)], 1, 3); debris(M.chip.carrot, top, [rr(-3, 3), 6, rr(-3, 3)], 1.4, 2.6);
    burst([M.chip.snow], V.add(e.p, [0, 1.5, 0]), 14, 5, 5); burst([M.chip.coal], top, 6, 4, 5);
    puff(V.add(e.p, [0, 1.6, 0]), 14, SNOWC, 6, 1.0, 0.9, { shape: 4, a: 0.9, grow: 2.2, drag: 3 });
    puff(top, 10, BADC, 4, 0.3, 0.6, { shape: 3, g: -2 });
  } else if (e.type === 'orn') {
    SFX.glass(); burst([M.chip.purple, M.chip.glass[4]], e.p, 10, 5, 3); sparks(e.p, 16, BADC, 9); flare(e.p, 2.5, BADC, 0.3);
  }
  ringFx(c, 1.2, weak ? GOLD : WHITE, 0.3);
}

// ---- enemy projectiles
function fireShot(kind, from, owner) {
  const S = SHOTS[kind], s = { kind, p: from.slice(), from: from.slice(), t: 0, dur: S.dur * (G.boss ? 1.05 : 1), hp: S.hp, alive: true, ox: rr(-0.3, 0.3), oy: rr(-0.25, 0.2), spin: rr(0, 6), hits: [], tok: false, flash: 0 };
  if (owner && owner.tok) { owner.tok = false; s.tok = true; } else { G.threat++; s.tok = true; }
  G.shots.push(s); return s;
}
function endShot(s) { s.alive = false; if (s.tok) { s.tok = false; G.threat = Math.max(0, G.threat - 1); } }
function updateShots(dt) {
  for (const s of G.shots) {
    if (!s.alive) continue;
    s.t += dt; s.flash = Math.max(0, s.flash - dt * 8);
    const S = SHOTS[s.kind], u = Math.min(1, s.t / s.dur), T = eyeTarget(s.ox, s.oy, 1.0), c = V.add(V.lerp(s.from, T, 0.5), [0, S.arc, 0]);
    s.p = bez(s.from, c, T, u); s.u = u;
    if (s.kind === 'coal' && s.t % 0.06 < dt) puff(s.p, 1, [1, 0.45, 0.1], 0.6, 0.35, 0.4, { shape: 0, g: -1 });
    if (s.kind === 'ball' && s.t % 0.08 < dt) puff(s.p, 1, SNOWC, 0.5, 0.35, 0.5, { shape: 4, a: 0.6, g: 1 });
    if (u >= 1) { endShot(s); hurtPlayer(s.kind); }
  }
  G.shots = G.shots.filter(s => s.alive);
}
function drawShot(s) {
  const S = SHOTS[s.kind];
  M4.trs(_r, s.p[0], s.p[1], s.p[2], s.spin + s.t * 7, s.t * 9, 0, 1); putMesh(R.dyn, S.mesh(), _r, s.flash, 0.2);
  const u = s.u || 0, k = 1 - u;
  spr(s.p, S.r * (1.25 + k * 1.6), 1, 0.25 + 0.6 * k, 0.15, 0, 2, 0);
  spr(s.p, S.r * 1.6, 1, 0.3, 0.2, 0, 0);
  s.hits.length = 0; s.hits.push({ c: s.p.slice(), r: S.r * 1.15, weak: false });
}
function hurtShot(s, dmg) {
  s.hp -= dmg; s.flash = 1;
  if (s.hp <= 0) {
    endShot(s); const S = SHOTS[s.kind]; addScore(S.score, s.p, 'SHOT DOWN', 'b');
    if (s.kind === 'ball') { SFX.poof(); puff(s.p, 10, SNOWC, 5, 0.7, 0.6, { shape: 4, a: 0.9, grow: 2 }); burst([M.chip.snow], s.p, 5, 4, 2); }
    else if (s.kind === 'coal') { SFX.pop(); sparks(s.p, 14, [1, 0.5, 0.1]); burst([M.chip.coal], s.p, 5, 4, 2); }
    else { SFX.pop(); sparks(s.p, 10, GOLD); }
    G.shotDown++;
  } else SFX.hit();
}

// ---- props
function spawnProps() {
  G.props = PROP_DEFS.map(d => ({ type: d.type, p: d.p.slice(), ry: d.ry, v: d.v, hp: d.type === 'crate' ? 2 : d.type === 'bell' ? 999 : 1, alive: true, broken: false, sw: 0, swv: 0, rings: 0, flash: 0, hits: [], t: rr(0, 6) }));
}
function updateProps(dt) {
  for (const o of G.props) {
    if (!o.alive) continue;
    o.flash = Math.max(0, o.flash - dt * 7); o.t += dt;
    if (o.type === 'orn' || o.type === 'bell') { o.swv += (-o.sw * 9 - o.swv * 1.2) * dt; o.sw += o.swv * dt; }
    if (o.air) { o.p[1] = o.y0 + Math.sin(o.t * 1.5) * 0.4; }
  }
}
function drawProp(o) {
  const h = o.hits; h.length = 0;
  if (o.type === 'orn') {
    M4.trs(_a, o.p[0], o.p[1] + 0.7, o.p[2], o.ry, 0, o.sw, 1); part(M.ornP[o.v % M.ornP.length], _b, _a, 0, -0.7, 0, o.t * 0.4, 0, 0, 1, o.flash);
    h.push({ c: M4.pt(_b, 0, 0, 0), r: 0.6 });
  } else if (o.type === 'bell') {
    M4.trs(_a, o.p[0], o.p[1] + 0.7, o.p[2], o.ry, o.sw * 0.4, o.sw, 1); part(M.bell, _b, _a, 0, -0.75, 0, 0, 0, 0, 1, o.flash);
    h.push({ c: M4.pt(_b, 0, -0.25, 0), r: 0.7 });
  } else if (o.type === 'gift') {
    M4.trs(_a, o.p[0], o.p[1], o.p[2], o.ry + (o.air ? o.t : 0), 0, 0, 1); putMesh(R.dyn, M.gift[o.v % M.gift.length], _a, o.flash);
    if (o.air) spr(V.add(o.p, [0, 0.45, 0]), 1.3, 1, 0.85, 0.4, 0, 0);
    h.push({ c: V.add(o.p, [0, 0.45, 0]), r: 0.8 });
  } else if (o.type === 'crate') {
    M4.trs(_a, o.p[0], o.p[1], o.p[2], o.ry, 0, 0, 1); putMesh(R.dyn, M.crate, _a, o.flash, 0.15 + 0.15 * Math.sin(o.t * 6));
    h.push({ c: V.add(o.p, [0, 0.6, 0]), r: 1.0 });
  } else if (o.type === 'swag') {
    M4.trs(_a, o.p[0], o.p[1], o.p[2], o.ry, 0, 0, 1); putMesh(R.dyn, M.swag, _a, o.flash);
    for (let i = 0; i < SWAG_BULBS.length; i++) {
      const q = M4.pt(_a, SWAG_BULBS[i][0], SWAG_BULBS[i][1], 0);
      if (o.broken) { spr(q, 0.12, 0.2, 0.2, 0.25, 1, 1); continue; }
      const on = Math.sin(o.t * (7 + i) + i * 3) > -0.4, c = (i % 3 === 0) ? BADG : BADC;
      spr(q, on ? 0.55 : 0.25, c[0], c[1], c[2], 0, 0); spr(q, 0.11, c[0] * 0.6 + 0.4, c[1] * 0.6 + 0.4, c[2] * 0.6 + 0.4, 1, 1);
    }
    if (!o.broken) h.push({ c: M4.pt(_a, -1.1, -0.35, 0), r: 1.1 }, { c: M4.pt(_a, 1.1, -0.35, 0), r: 1.1 }, { c: M4.pt(_a, 0, -0.5, 0), r: 0.9 });
  }
}
function hurtProp(o, dmg, dir, src) {
  o.flash = 1;
  if (o.type === 'bell') {
    o.swv += 5 * (rnd() < 0.5 ? 1 : -1); SFX.bell(); ringFx(o.hits[0] ? o.hits[0].c : o.p, 1.2, GOLD);
    if (o.rings < 4) { o.rings++; addScore(25, o.p, 'DING!', 'w'); G.props_hit++; }
    return;
  }
  o.hp -= dmg;
  if (o.hp > 0) { SFX.hit(); return; }
  const c = o.hits[0] ? o.hits[0].c : o.p;
  G.props_hit++;
  if (o.type === 'orn') { o.alive = false; SFX.glass(); burst([M.chip.glass[o.v % 6]], c, 12, 4, 3); sparks(c, 18, WHITE, 7); flare(c, 2, GOLD, 0.25); addScore(50, c, 'POP!', 'g'); }
  else if (o.type === 'gift') { o.alive = false; SFX.gift(); burst([M.chip.paper[o.v % 5]], c, 12, 4, 6); puff(c, 18, GOLD, 6, 0.12, 0.7, { shape: 3, g: 4 }); addScore(75, c, '', 'g'); spawnPickup(c); }
  else if (o.type === 'swag') { o.broken = true; SFX.spark(); for (let i = 0; i < 4; i++) sparks(M4.pt(M4.trs(_c, o.p[0], o.p[1], o.p[2], o.ry, 0, 0, 1), -1.6 + i * 1.07, -0.4, 0), 10, i % 2 ? BADC : SPARK, 6); addScore(60, c, 'ZAP!', 'g'); }
  else if (o.type === 'crate') { o.alive = false; explode(c); }
}
// fireworks crate: a blast that takes out toys and props nearby (and chains into other crates)
function explode(c) {
  SFX.boom(); G.shake = Math.max(G.shake, 0.6); G.booms++;
  flare(c, 9, [1, 0.7, 0.3], 0.45); ringFx(c, 5, GOLD, 0.5); pointLightFx(c, 22, [1, 0.6, 0.25], 0.6);
  const cols = [RED, GOLD, BADG, [0.3, 0.6, 1], [1, 0.5, 0.9]];
  for (let k = 0; k < 5; k++) puff(V.add(c, [0, 0.5, 0]), 14, cols[k], 12, 0.2, 0.9, { shape: 3, g: 5, up: 1.2, drag: 1.2 });
  puff(c, 12, [0.35, 0.3, 0.4], 4, 1.4, 1.2, { shape: 4, a: 0.7, up: 1, grow: 2.4, g: -1 });
  burst([M.chip.wood, M.chip.gold], c, 10, 6, 7);
  addScore(100, c, 'BOOM!', 'w');
  let n = 0;
  for (const e of G.foes) { if (!e.alive) continue; if (V.dist(e.p, c) < 8) { hurtFoe(e, 20, false, V.norm(V.sub(e.p, c)), 'boom'); n++; } }
  if (n >= 2) callout(`<b>${n}-toy blast!</b>`, 1.2);
  for (const o of G.props) if (o.alive && o.type !== 'bell' && V.dist(o.p, c) < 7 && !(o.type === 'swag' && o.broken)) setTimeout(() => { if (o.alive) hurtProp(o, 5, [0, 1, 0], 'boom'); }, 120);
}
function pointLightFx(p, r, col, life) { G.lights.push({ p: p.slice(), r, c: col, life, max: life }); }

// ---- pickups fly from a broken present into your hands: hot cocoa (a heart, only when you are hurt),
//      a candy cane (the shotgun for a few seconds) or a star (it bursts into a star blast when it arrives)
function pickupKind(k, hurt) { return hurt && k < 0.35 ? 'cocoa' : k < 0.72 ? 'cane' : 'star'; }
function spawnPickup(p) {
  const kind = pickupKind(rnd(), G.hearts < G.maxHearts);
  G.pickups.push({ kind, from: p.slice(), p: p.slice(), t: 0 });
}
function updatePickups(dt) {
  for (const k of G.pickups) {
    k.t += dt;
    if (k.t < 0.35) { k.p = V.add(k.from, [0, sstep(0, 0.35, k.t) * 1.4, 0]); continue; }
    const u = Math.min(1, (k.t - 0.35) / 0.8), a = V.add(k.from, [0, 1.4, 0]), T = eyeTarget(0.45, -0.3, 1.4), c = V.add(V.lerp(a, T, 0.5), [0, 3, 0]);
    k.p = bez(a, c, T, u * u);
    if (u >= 1) { k.done = true; collect(k.kind); }
  }
  G.pickups = G.pickups.filter(k => !k.done);
}
function drawPickup(k) {
  const m = k.kind === 'cocoa' ? M.cocoa : k.kind === 'star' ? M.starP : M.candy;
  M4.trs(_a, k.p[0], k.p[1], k.p[2], k.t * 5, 0, 0, 1.2); putMesh(R.dyn, m, _a, 0, 0.3);
  spr(k.p, 1.1, 1, 0.85, 0.4, 0, 0);
}

// ---- debris and particles
function updateDebris(dt) {
  for (const d of G.debris) {
    d.life -= dt; d.v[1] -= 16 * dt;
    d.p[0] += d.v[0] * dt; d.p[1] += d.v[1] * dt; d.p[2] += d.v[2] * dt;
    for (let i = 0; i < 3; i++) d.r[i] += d.w[i] * dt;
    const floor = G.boss ? BOSS.c[1] - 50 : 0.1;
    if (d.p[1] < floor && d.v[1] < 0) { d.p[1] = floor; d.v[1] *= -0.35; d.v[0] *= 0.6; d.v[2] *= 0.6; for (let i = 0; i < 3; i++) d.w[i] *= 0.5; }
  }
  G.debris = G.debris.filter(d => d.life > 0);
}
function drawDebris(d) { const s = d.s * Math.min(1, d.life * 3); M4.trs(_a, d.p[0], d.p[1], d.p[2], d.r[0], d.r[1], d.r[2], s); putMesh(R.dyn, d.m, _a); }
function updateParts(dt) {
  const P = G.parts;
  for (let i = P.length - 1; i >= 0; i--) {
    const q = P[i]; q.life -= dt;
    if (q.life <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; }
    const k = Math.exp(-q.drag * dt); q.v[0] *= k; q.v[1] = q.v[1] * k - q.g * dt; q.v[2] *= k;
    q.p[0] += q.v[0] * dt; q.p[1] += q.v[1] * dt; q.p[2] += q.v[2] * dt; q.rot += q.rv * dt;
  }
}
function drawParts() {
  for (const q of G.parts) {
    const u = 1 - q.life / q.max, s = q.size * lerp(1, q.size1, u), fade = q.a > 0 ? q.a * (1 - u * u) : 0, add = 1 - u;
    if (q.a > 0) spr(q.p, s, q.c[0], q.c[1], q.c[2], fade, q.shape, q.rot);
    else spr(q.p, s, q.c[0] * add, q.c[1] * add, q.c[2] * add, 0, q.shape, q.rot);
  }
}

// ---- your shots: a ray against every hit sphere; weak spheres win inside one target
function raySphere(o, d, c, r) {
  const ox = o[0] - c[0], oy = o[1] - c[1], oz = o[2] - c[2], b = ox * d[0] + oy * d[1] + oz * d[2], cc = ox * ox + oy * oy + oz * oz - r * r, h = b * b - cc;
  if (h < 0) return -1; const t = -b - Math.sqrt(h); return t > 0 ? t : (-b + Math.sqrt(h) > 0 ? 0.01 : -1);
}
function targets() {
  const L = [];
  for (const e of G.foes) if (e.alive) L.push(['foe', e]);
  for (const s of G.shots) if (s.alive) L.push(['shot', s]);
  for (const o of G.props) if (o.alive && !(o.type === 'swag' && o.broken) && o.hits.length) L.push(['prop', o]);
  if (G.boss && G.boss.alive) L.push(['boss', G.boss]);
  return L;
}
function raycast(o, d) {
  let best = null;
  for (const [kind, obj] of targets()) {
    let hit = null;
    for (const h of obj.hits) {
      if (h.off) continue;
      const t = raySphere(o, d, h.c, h.r); if (t < 0 || t > 260) continue;
      if (!hit || (h.weak && !hit.h.weak) || (h.weak === hit.h.weak && t < hit.t)) hit = { t, h };
    }
    if (hit && (!best || hit.t < best.t - (hit.h.weak ? 1.5 : 0))) best = { kind, obj, h: hit.h, t: hit.t };
  }
  return best;
}
// touch aim assist: the nearest hit sphere within a few pixels of the crosshair
function assist(sx, sy, px) {
  let best = null, bd = px;
  for (const [kind, obj] of targets()) for (const h of obj.hits) {
    if (h.off) continue;
    const q = project(h.c); if (!q) continue;
    const rp = h.r * R.H / (2 * Math.tan(R.fovY / 2) * q[2]), d = Math.hypot(q[0] - sx, q[1] - sy) - rp - (h.weak ? 6 : 0);
    if (d < bd) { bd = d; best = { kind, obj, h, t: V.dist(R.eye, h.c) }; }
  }
  return best;
}
