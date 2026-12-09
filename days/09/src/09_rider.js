// =====================================================================================
//  The rider's physics and the trick score. DOM-free: tools/test.mjs runs it headless.
//  Ground: gravity along the snow, an edge that redirects speed toward the board's heading
//  (most of the sideways speed it takes away is handed forward), air drag and a little friction.
//  The board leaves the snow by itself where the slope falls away faster than gravity can pull
//  it down (kicker lips, roller crests); a pop adds height. Air: steer to spin at a steady rate,
//  let go and the rider finishes the half-turn and stops lined up; hold up or down to flip (backflip,
//  frontflip), let go and the rider finishes the whole turn (or rocks back if it has barely begun).
//  Landing is judged by the board against the direction of travel, either end forward, and by how
//  far the flip is from upright: a flip lands only on a whole turn.
// =====================================================================================
const PHYS = {
  g: 10.5, dt: 1 / 120, drag: 0.0075, fric: 0.35, grip: 7.5, redirect: 0.62, turnLo: 2.5, turnHi: 1.45, maxAng: 1.45, center: 0.4,
  popMin: 3.0, popMax: 5.2, kickPop: 2.6, chargeT: 0.5, spinMax: 9.4, spinAcc: 62, finishMin: 6.8, flipMax: 7.0, flipAcc: 50, flipFinish: 6.0,
  stomp: 7 * DEG, clean: 18 * DEG, sketchy: 48 * DEG, chain: 4.0, multMax: 10, flatK: 0.4,
};
function newRider(z = RUN.start, u = 0) {
  const x = clX(z) + u, h = Math.atan2(runDir(z)[0], runDir(z)[2]);
  return { p: [x, groundH(x, z), z], v: [Math.sin(h) * 3, 0, Math.cos(h) * 3], h, sw: false, ground: true, steer: 0, carve: 0, lean: 0,
    charge: 0, charging: false, queued: -1, kick: null, kickT: 0, air: null, state: 'ride', bailT: 0, tumble: 0, tumbleW: 0, wobble: 0, squash: 0,
    n: [0, 1, 0], yaw: h, lastLand: null, events: [], finished: false, t: 0, bonk: false, spinV: 0 };
}
const speedOf = P => V.len(P.v);
// fall line (horizontal unit) where the rider is: the snow's gradient, or the run's direction on flats
// the way down for steering: the run's direction, turning toward the snow's own fall line up on the banks
// (kickers and roller faces don't count: their slopes point back up the hill)
function fallLine(x, z) {
  const d = runDir(z), run = Math.atan2(d[0], d[2]), b = Math.abs(x - clX(z)) - halfW(z);
  if (b <= 0) return run;
  const e = 0.6, gx = snowH(x + e, z) - snowH(x - e, z), gz = snowH(x, z + e) - snowH(x, z - e);
  if (Math.hypot(gx, gz) < 0.04) return run;
  return run + wrapA(Math.atan2(-gx, -gz) - run) * sat(b / 6) * 0.7;
}
function riderStep(P, inp, dt) {
  P.t += dt; P.events.length = 0;
  P.squash = Math.max(0, P.squash - dt * 3); P.wobble = Math.max(0, P.wobble - dt);
  if (P.state === 'bail' || P.state === 'getup') { bailStep(P, dt); return; }
  // charge while the button is held (on the snow); a release pops now, or at the lip on a kicker ramp
  if (P.ground) {
    if (inp.jump) { P.charging = true; P.charge = Math.min(1, P.charge + dt / PHYS.chargeT); }
    else if (P.charging) {
      P.charging = false;
      if (P.kick && kickAlong(P) < P.kick.len - 0.15) P.queued = Math.max(P.charge, 0.35);
      else pop(P, P.charge, false);
      P.charge = 0;
    }
  }
  if (P.ground) groundStep(P, inp, dt); else airStep(P, inp, dt);
  collide(P);
  if (P.p[2] >= RUN.finish && !P.finished) { P.finished = true; P.events.push({ type: 'finish' }); }
}
function kickAlong(P) { return P.kick ? P.p[2] - P.kick.z0 : -1; }
function pop(P, k, atLip) {
  const n = groundN(P.p[0], P.p[2]), up = atLip ? V.norm(V.add(n, [0, 1.4, 0])) : [0, 1, 0];
  const s = atLip ? PHYS.kickPop * k : lerp(PHYS.popMin, PHYS.popMax, k);
  P.v = V.mad(P.v, up, s);
  P.p[1] += 0.02;
  takeoff(P, atLip ? P.kick : null, atLip && k >= 0.85, k);
  SFXcall('pop', k);
}
function takeoff(P, kick, perfect, k) {
  P.ground = false; P.charging = false; P.charge = 0; P.queued = -1;
  P.air = { t: 0, h0: P.h, sw0: P.sw, spin: 0, w: 0, target: null, flip: 0, fw: 0, ftarget: null, kick, perfect, y0: P.p[1], maxH: 0, halves: 0, popK: k };
  P.events.push({ type: 'takeoff', kick, perfect });
}
function groundStep(P, inp, dt) {
  const x = P.p[0], z = P.p[2], n = groundN(x, z);
  const sp0 = speedOf(P);
  // the board's carve: smoothed steering, slower while crouched for a pop or wobbling after a sketchy landing
  P.steer = damp(P.steer, inp.steer, 9, dt);
  const turn = P.steer * lerp(PHYS.turnLo, PHYS.turnHi, sat(sp0 / 20)) * (P.charging ? 0.65 : 1) * (P.wobble > 0 ? 0.55 : 1);
  P.h += -turn * dt;
  const fl = fallLine(x, z); let a = wrapA(P.h - fl);
  if (Math.abs(inp.steer) < 0.1) { const c = PHYS.center + 1.6 * (1 - sat(sp0 / 4)); P.h -= Math.sign(a) * Math.min(Math.abs(a), c * dt * sat(Math.abs(a) / 0.6)); a = wrapA(P.h - fl); }
  if (Math.abs(a) > PHYS.maxAng) P.h = fl + Math.sign(a) * PHYS.maxAng;
  // gravity along the snow
  const gn = -PHYS.g * n[1], gt = [-gn * n[0], -PHYS.g - gn * n[1], -gn * n[2]];
  let v = V.mad(P.v, gt, dt);
  // the edge: sideways speed bleeds away, most of it handed to the heading
  let f = [Math.sin(P.h), 0, Math.cos(P.h)]; f = V.norm(V.sub(f, V.mul(n, V.dot(f, n)))); const l = V.norm(V.cross(n, f));
  let vf = V.dot(v, f), vl = V.dot(v, l);
  const s0 = Math.hypot(vf, vl), keep = Math.exp(-PHYS.grip * dt), lost = Math.abs(vl) * (1 - keep);
  vl *= keep;
  // the edge turns the speed rather than adding to it: forward speed takes what the side lost, less the carve's bite
  if (vf > 0) vf = Math.sqrt(Math.max(vf * vf, s0 * s0 - vl * vl)); else vf = vf * Math.exp(-3 * dt) + lost * 0.3;
  v = V.add(V.mul(f, vf), V.mul(l, vl));
  const s1 = V.len(v), sT = Math.max(0, s0 - lost * (1 - PHYS.redirect)); if (s1 > sT && s1 > 0) v = V.mul(v, sT / s1);
  // drag, friction and the cost of a hard carve
  const sp = V.len(v), carve = Math.abs(P.steer) * sat(sp / 10);
  const dec = PHYS.drag * sp * sp + PHYS.fric + carve * sp * 0.05;
  if (sp > 0.01) v = V.mul(v, Math.max(0, sp - dec * dt) / sp);
  P.carve = damp(P.carve, carve, 8, dt);
  P.lean = damp(P.lean, P.steer * sat(sp / 12) * 0.5 * (P.sw ? -1 : 1), 8, dt);
  P.v = v;
  // move, then follow the snow or leave it
  const prevKick = P.kick;
  const nx = P.p[0] + v[0] * dt, ny = P.p[1] + v[1] * dt, nz = P.p[2] + v[2] * dt, yg = groundH(nx, nz);
  P.p = [nx, ny, nz];
  P.kick = kickerAt(nx, nz); if (P.kick) P.kickT = 0.3; else if ((P.kickT -= dt) <= 0) P.queued = -1;
  // just after a landing the board holds the snow over small crests (no hop-hop on a steepening landing)
  P.stick = Math.max(0, (P.stick || 0) - dt);
  if (ny - yg > 0.5 * PHYS.g * dt * dt * 1.15 + 0.002 + (P.stick > 0 && !prevKick ? 0.05 : 0)) {
    // the snow fell away: airborne. A pop held or queued fires now (at a kicker lip it's the kicker pop).
    const lip = prevKick && nz - prevKick.z0 > prevKick.len - 0.8;
    if (lip) P.kick = prevKick;
    const k = P.queued >= 0 ? P.queued : P.charging ? P.charge : -1;
    if (k >= 0) pop(P, k, !!lip);
    else takeoff(P, lip ? prevKick : null, false, 0);
    return;
  }
  P.p[1] = yg;
  const n2 = groundN(nx, nz), vn = V.dot(P.v, n2), s = V.len(P.v);
  if (s > 0.001) { let t = V.sub(P.v, V.mul(n2, vn)); const tl = V.len(t) || 1; const loss = vn < 0 ? 1 - 0.6 * Math.max(0, -vn / s - 0.06) : 1; P.v = V.mul(t, s * loss / tl); }
  P.n = V.norm(V.lerp(P.n, n2, 1 - Math.exp(-14 * dt)));
  P.yaw = P.h + (P.sw ? PI : 0);
}
function airStep(P, inp, dt) {
  const A = P.air; A.t += dt;
  P.v[1] -= PHYS.g * dt;
  const sp = speedOf(P); if (sp > 0.01) P.v = V.mul(P.v, 1 - 0.0022 * sp * dt);
  P.steer = damp(P.steer, inp.steer, 20, dt);
  // spin: steady rate while steering; let go and it finishes the half-turn it is in
  const s = inp.steer;
  // a touch that turned out to be a flip swipe: the spin it started goes back to where it was when it touched
  if (inp.undoSpin != null && Math.abs(s) <= 0.3 && A.w !== 0) A.target = Math.round(inp.undoSpin / PI) * PI;
  if (Math.abs(s) > 0.3) {
    const want = -Math.sign(s) * PHYS.spinMax;
    if (A.target !== null && Math.sign(want) !== Math.sign(A.w || want)) A.target = null;
    A.target = null; A.w = A.w + clamp(want - A.w, -PHYS.spinAcc * dt, PHYS.spinAcc * dt);
  } else if (A.w !== 0 || A.target !== null) {
    if (A.target === null) {
      const dir = Math.sign(A.w) || 1, q = A.spin / PI;
      A.target = (Math.abs(A.w) < 1.5 ? Math.round(q) : dir > 0 ? Math.ceil(q - 0.11) : Math.floor(q + 0.11)) * PI;
    }
    const d = A.target - A.spin, dir = Math.sign(d);
    if (Math.abs(d) < 1e-4) { A.spin = A.target; A.w = 0; A.target = null; }
    else { const w = dir * Math.max(PHYS.finishMin, Math.abs(A.w)); A.w = w; if (Math.abs(w * dt) >= Math.abs(d)) { A.spin = A.target; A.w = 0; A.target = null; } }
  }
  const prevHalves = Math.floor(Math.abs(A.spin) / PI + 0.5);
  A.spin += A.w * dt;
  const halves = Math.floor(Math.abs(A.spin) / PI + 0.5); if (halves > prevHalves) P.events.push({ type: 'half', n: halves });
  P.spinV = A.w;
  P.yaw = A.h0 + A.spin + (A.sw0 ? PI : 0);
  // flips: steady rate while up or down is held; let go and it finishes the turn it is in
  const f = inp.flip || 0;
  if (Math.abs(f) > 0.3) {
    const want = Math.sign(f) * PHYS.flipMax; A.ftarget = null;
    A.fw += clamp(want - A.fw, -PHYS.flipAcc * dt, PHYS.flipAcc * dt);
  } else if (A.fw !== 0 || A.ftarget !== null) {
    if (A.ftarget === null) {
      const q = A.flip / TAU, dir = Math.sign(A.fw) || Math.sign(A.flip) || 1, fr = q - Math.floor(q);
      A.ftarget = (dir > 0 ? (fr > 0.2 ? Math.ceil(q) : Math.floor(q)) : (fr < 0.8 ? Math.floor(q) : Math.ceil(q))) * TAU;
    }
    const d = A.ftarget - A.flip;
    if (Math.abs(d) < 1e-4) { A.flip = A.ftarget; A.fw = 0; A.ftarget = null; }
    else { const w = Math.sign(d) * Math.max(PHYS.flipFinish, Math.abs(A.fw)); A.fw = w; if (Math.abs(w * dt) >= Math.abs(d)) { A.flip = A.ftarget; A.fw = 0; A.ftarget = null; } }
  }
  const fh0 = Math.floor(Math.abs(A.flip) / PI + 0.5);
  A.flip += A.fw * dt;
  const fh1 = Math.floor(Math.abs(A.flip) / PI + 0.5); if (fh1 > fh0) P.events.push({ type: 'half', n: fh1, flip: true });
  P.lean = damp(P.lean, 0, 5, dt); P.carve = damp(P.carve, 0, 6, dt);
  P.n = V.norm(V.lerp(P.n, [0, 1, 0], 1 - Math.exp(-4 * dt)));
  P.p = V.mad(P.p, P.v, dt);
  const yg = groundH(P.p[0], P.p[2]);
  A.maxH = Math.max(A.maxH, P.p[1] - yg);
  if (P.p[1] <= yg) land(P, yg);
}
function land(P, yg) {
  const A = P.air, n = groundN(P.p[0], P.p[2]);
  P.p[1] = yg; P.ground = true;
  const vn = V.dot(P.v, n), travel = Math.atan2(P.v[0], P.v[2]);
  P.v = V.sub(P.v, V.mul(n, vn));
  let d = Math.abs(wrapA(P.yaw - travel)); const sw = d > PI / 2; d = Math.min(d, PI - d);
  d = Math.max(d, Math.abs(A.flip - Math.round(A.flip / TAU) * TAU));   // a flip short of upright counts too
  const grade = d <= PHYS.stomp ? 'stomp' : d <= PHYS.clean ? 'clean' : d <= PHYS.sketchy ? 'sketchy' : 'bail';
  P.h = travel; P.sw = sw; P.yaw = P.h + (sw ? PI : 0); P.n = n; P.steer = 0;
  P.squash = sat(-vn / 9) * 0.9 + 0.3; P.stick = 0.4;
  const ev = { type: 'land', grade, air: A, dev: d / DEG, impact: -vn };
  if (grade === 'stomp' && A.kick) P.v = V.mul(P.v, (speedOf(P) + 0.8) / Math.max(0.1, speedOf(P)));
  if (grade === 'sketchy') { P.v = V.mul(P.v, 0.8); P.wobble = 0.75; }
  P.air = null;
  if (grade === 'bail') startBail(P, 0.55);
  P.lastLand = ev; P.events.push(ev);
}
function startBail(P, keep, why) {
  P.state = 'bail'; P.bailT = 0; P.ground = true; P.air = null; P.charging = false; P.charge = 0; P.queued = -1;
  P.v = V.mul(P.v, keep); P.tumbleW = 7 + speedOf(P) * 0.5; P.tumble = 0;
  P.events.push({ type: 'bail', why: why || 'land' });
}
function bailStep(P, dt) {
  P.bailT += dt;
  const sp = speedOf(P), dec = 7 + sp * 0.1;
  if (sp > 0.01) P.v = V.mul(P.v, Math.max(0, sp - dec * dt) / sp);
  const n = groundN(P.p[0], P.p[2]);
  // still slide downhill a little
  P.v = V.add(P.v, V.mul([-n[0], 0, -n[2]], PHYS.g * 0.25 * dt));
  P.p = V.mad(P.p, P.v, dt); P.p[1] = groundH(P.p[0], P.p[2]);
  P.tumbleW = damp(P.tumbleW, 0, 2.2, dt); P.tumble += P.tumbleW * dt;
  P.n = V.norm(V.lerp(P.n, n, 1 - Math.exp(-8 * dt)));
  collide(P, true);
  if (P.state === 'bail' && P.bailT > 1.25 && speedOf(P) < 4.5) { P.state = 'getup'; P.bailT = 0; }
  else if (P.state === 'getup' && P.bailT > 0.45) {
    const h = fallLine(P.p[0], P.p[2]);
    clearAhead(P, h);
    P.state = 'ride'; P.h = h; P.sw = false; P.yaw = h; P.tumble = 0; P.tumbleW = 0;
    P.v = [Math.sin(h) * 3, 0, Math.cos(h) * 3]; P.events.push({ type: 'getup' });
  }
}
// getting up: step sideways out of the line of a tree or rock just ahead, so a rider never re-hits the same one
function clearAhead(P, h) {
  const f = [Math.sin(h), 0, Math.cos(h)], l = [f[2], 0, -f[0]];
  for (let n = 0; n < 4; n++) {
    let hit = null;
    for (let d = 0; d <= 6 && !hit; d += 0.5) hit = obstacleAt(P.p[0] + f[0] * d, P.p[2] + f[2] * d, 0.5);
    if (!hit) break;
    const lat = (P.p[0] - hit.t.x) * l[0] + (P.p[2] - hit.t.z) * l[2], s = lat >= 0 ? 1 : -1, want = s * (hit.r + 0.9);
    P.p[0] += l[0] * (want - lat); P.p[2] += l[2] * (want - lat);
  }
  P.p[1] = groundH(P.p[0], P.p[2]);
}
// trees and rocks (a bail), the fences by the finish (a nudge back), the far edges of the banks
function collide(P, soft) {
  const x = P.p[0], z = P.p[2], hy = P.p[1] - snowH(x, z);
  if (hy < 2.4) {
    const o = obstacleAt(x, z, 0.28);
    if (o) {
      const d = V.norm([x - o.t.x, 0, z - o.t.z]), r = o.r + 0.3;
      P.p[0] = o.t.x + d[0] * r; P.p[2] = o.t.z + d[2] * r; P.p[1] = Math.max(P.p[1], groundH(P.p[0], P.p[2]));
      if (!soft && P.state === 'ride') { const vn = V.dot(P.v, d); P.v = V.mul(V.sub(P.v, V.mul(d, vn * 1.3)), 0.35); P.bonk = true; startBail(P, 1, o.t.rock ? 'rock' : 'tree'); }
      else { const vn = V.dot(P.v, d); if (vn < 0) P.v = V.sub(P.v, V.mul(d, vn)); }
    }
  }
  if (z > FENCE_Z0 && z < FENCE_Z1) {
    const u = P.p[0] - clX(z), lim = FENCE_U - 0.45;
    if (Math.abs(u) > lim && Math.abs(u) < FENCE_U + 0.6) { const s = Math.sign(u); P.p[0] = clX(z) + s * lim; if (P.v[0] * s > 0) P.v[0] *= -0.3; }
  }
}
// sound hook, so the physics stays testable without audio
function SFXcall(name, a) { if (typeof SFX !== 'undefined' && SFX[name]) SFX[name](a); }

// ---- the score: tricks, the combo pot, the multiplier and the chain timer.
// Kicker airs raise the multiplier and refresh the chain; flat-ground tricks pay 40% into the pot
// (they start a combo, but don't keep one alive: only the next kicker does).
const SPIN_PTS = [0, 100, 250, 450, 750, 1150, 1650, 2300, 3100, 4000];
const FLIP_PTS = [0, 700, 1800, 3400, 5400], TIMES = ['', '', 'Double ', 'Triple ', 'Quad '];
// an air's trick name from its spin (in 180s) and its flips (whole turns): "Switch Backside 360 Double Backflip"
function trickParts(A) {
  const halves = Math.round(Math.abs(A.spin) / PI), flips = Math.round(Math.abs(A.flip || 0) / TAU), front = (A.spin > 0) !== A.sw0;
  const spin = halves ? (front ? 'Frontside ' : 'Backside ') + halves * 180 : '';
  const flip = flips ? TIMES[Math.min(flips, 4)] + (A.flip > 0 ? 'Backflip' : 'Frontflip') : '';
  return { halves, flips, name: (A.sw0 && (halves || flips) ? 'Switch ' : '') + [spin, flip].filter(Boolean).join(' ') };
}
function newScore() { return { score: 0, pot: 0, mult: 0, chainT: 0, names: new Map(), best: null, bigAir: 0, bestCombo: 0, cleans: 0, landings: 0, bails: 0, perfects: 0, tricks: 0, bigOne: null, maxMult: 0, banked: 0 }; }
// what an air was worth: name, points, halves
function judgeTrick(A, grade, names) {
  const P0 = trickParts(A), halves = P0.halves, flips = P0.flips, t = A.t;
  if (halves < 1 && flips < 1 && t < 1.3) return null;
  const name = P0.name || (t >= 2.2 ? 'Huge Air' : 'Big Air');
  let pts = (halves < SPIN_PTS.length ? SPIN_PTS[halves] : 4000 + (halves - 9) * 1000) + (flips < FLIP_PTS.length ? FLIP_PTS[flips] : 5400 + (flips - 4) * 2400);
  if (halves && flips) pts *= 1.3;   // a spin and a flip in one air
  pts += Math.round(Math.max(0, t - 0.7) * 150) + (A.perfect ? 150 : 0);
  if (A.sw0 && (halves || flips)) pts *= 1.25;
  if (grade === 'stomp') pts *= 1.2;
  const rep = names.get(name) || 0; pts *= Math.pow(0.5, rep);
  if (!A.kick) pts *= PHYS.flatK;
  if (A.kick && A.kick.big) pts *= 2;
  return { name, pts: Math.round(pts), halves, flips, t, rep, big: !!(A.kick && A.kick.big), perfect: A.perfect };
}
// apply a landing to the score; returns what happened for the HUD
function scoreLanding(S, ev) {
  const A = ev.air, g = ev.grade; S.landings++;
  const tr = judgeTrick(A, g, S.names);
  S.bigAir = Math.max(S.bigAir, A.t);
  if (A.perfect) S.perfects++;
  const out = { grade: g, trick: tr, banked: 0, lost: 0, mult: S.mult, pot: S.pot }, hadPot = S.pot > 0;
  if (g === 'bail') { S.bails++; out.lost = S.pot * Math.max(1, S.mult); S.pot = 0; S.mult = 0; S.chainT = 0; S.names.clear(); if (A.kick && A.kick.big) S.bigOne = { grade: g }; return out; }
  if (tr) {
    S.tricks++; S.pot += tr.pts; if (A.kick || S.mult === 0) S.mult = Math.min(PHYS.multMax, S.mult + 1); S.names.set(tr.name, (S.names.get(tr.name) || 0) + 1);
    if (!S.best || tr.pts > S.best.pts) S.best = { name: tr.name, pts: tr.pts };
  }
  S.maxMult = Math.max(S.maxMult, S.mult);
  if (g === 'sketchy') { out.banked = bank(S, 0.5); return out; }
  S.cleans++;
  if (A.kick && A.kick.big) { S.bigOne = { grade: g, trick: tr }; out.banked = bank(S, 1); out.big = true; return out; }
  if (S.pot > 0 && (A.kick || !hadPot)) S.chainT = PHYS.chain;
  out.mult = S.mult; out.pot = S.pot;
  return out;
}
function bank(S, k) {
  const v = Math.round(S.pot * Math.max(1, S.mult) * k);
  S.score += v; S.banked = v; if (v > S.bestCombo) S.bestCombo = v;
  S.pot = 0; S.mult = 0; S.chainT = 0; S.names.clear();
  return v;
}
// the chain timer runs down on the snow and in flat-ground hops (only a kicker's flight pauses it); at zero the combo banks
function scoreTick(S, P, dt) {
  if (S.pot > 0 && P.state === 'ride' && !(P.air && P.air.kick)) { S.chainT -= dt; if (S.chainT <= 0) return bank(S, 1); }
  return 0;
}
function scoreBail(S) { const lost = S.pot * Math.max(1, S.mult); S.pot = 0; S.mult = 0; S.chainT = 0; S.names.clear(); S.bails++; return lost; }
