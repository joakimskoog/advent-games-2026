// =====================================================================================
//  The autopilot: rides behind the start card, and plays in the tests at several skills.
//  It lines up with the next kicker, holds the pop through the lip, predicts its landing and
//  spins (or flips, or both) only as many turns as it can finish before the snow comes up. It steers around
//  the glade's trees. DOM-free.
// =====================================================================================
const SKILLS = {
  // max: half-turns of spin it aims for; fmax: whole flips; flipP / bothP: how often an air is a flip, or a spin and a flip
  good: { max: 7, safety: 0.1, kick: true, fmax: 3, flipP: 0.3, bothP: 0.2 },
  attract: { max: 4, safety: 0.22, kick: true, fmax: 2, flipP: 0.35, bothP: 0.1 },
  cautious: { max: 0, safety: 0.3, kick: true, fmax: 0 },
  greedy: { max: 9, safety: -0.12, kick: true, fmax: 4, flipP: 0.3, bothP: 0.25 },
  flat: { max: 2, safety: 0.05, kick: false, ollie: true, fmax: 1, flipP: 0.5 },
  chainer: { max: 7, safety: 0.1, kick: true, ollie: true, fmax: 3, flipP: 0.3, bothP: 0.2 },
  idle: { max: 0, safety: 0, kick: false, idle: true },
  masher: { masher: true },
};
function newBot(skill = 'good', seed = 1) { return { skill: SKILLS[skill], name: skill, steer: 0, flip: 0, jump: false, was: false, lane: 0, dir: 1, plan: 0, r: mulberry32(seed), t: 0, mt: 0, hold: 0 }; }
// time until the board meets the snow if it flies on from here
function predictLanding(P) {
  let x = P.p[0], y = P.p[1], z = P.p[2], vx = P.v[0], vy = P.v[1], vz = P.v[2];
  const dt = 1 / 60;
  for (let t = dt; t < 7; t += dt) { vy -= PHYS.g * dt; x += vx * dt; y += vy * dt; z += vz * dt; if (y <= groundH(x, z)) return t; }
  return 7;
}
function nextKicker(P) {
  const z = P.p[2], u = P.p[0] - clX(z); let best = null;
  for (const k of KICKERS) { if (k.z < z + 1 || k.z - z > 120) continue; if (best && k.z > best.z + 1) break; if (!best || Math.abs(k.u - u) < Math.abs(best.u - u)) best = k; }
  return best;
}
function laneClear(z, u) { for (let d = 5; d <= 34; d += 4.5) { const zz = z + d; if (obstacleAt(clX(zz) + u, zz, 1.7)) return false; } return true; }
function botThink(P, b, dt) {
  const S = b.skill; b.t += dt;
  if (S.masher) {
    b.mt -= dt; if (b.mt <= 0) { b.mt = 0.15 + b.r() * 0.4; b.steer = [-1, 0, 1][Math.floor(b.r() * 3)]; b.flip = [-1, 0, 0, 1][Math.floor(b.r() * 4)]; b.jump = b.r() < 0.5; }
    return;
  }
  if (S.idle) { b.steer = 0; b.flip = 0; b.jump = false; return; }
  const z = P.p[2], x = P.p[0], sp = speedOf(P);
  if (P.state !== 'ride') { b.steer = 0; b.flip = 0; b.jump = false; return; }
  if (!P.ground) { b.jump = false; airThink(P, b); return; }
  b.plan = -1; b.flip = 0;
  // where to go: the next kicker's centre, else a lane clear of trees near the middle
  const k = S.kick ? nextKicker(P) : null;
  let uT = k && k.z - z < 100 ? k.u : 0;
  if (!(k && k.z - z < 45)) {
    if (!laneClear(z, b.lane) || Math.abs(b.lane - uT) > 0.5 && laneClear(z, uT)) {
      const W = halfW(z) - 3; let best = null;
      search: for (let i = 0; i <= 12; i++) for (const s of [1, -1]) { const u = clamp(uT + s * i * 2.5, -W, W); if (laneClear(z, u)) { best = u; break search; } }
      b.lane = best === null ? 0 : best;
    }
    uT = b.lane;
  } else b.lane = uT;
  if (z > FENCE_Z0 - 40) uT = clamp(uT, -FENCE_U + 3, FENCE_U - 3);
  const L = clamp(sp * 1.0, 8, 22), tx = clX(z + L) + uT, hd = Math.atan2(tx - x, L);
  b.uT = uT; b.hd = hd; const trav = Math.atan2(P.v[0], P.v[2]); b.steer = clamp(-wrapA(hd - (0.5 * P.h + 0.5 * trav)) * 3.4, -1, 1);
  // pop: hold through the kicker's lip; the flat-ground spinner ollies on its own rhythm
  if (k && S.kick && k.z0 - z < sp * 1.6) { const dz = k.z0 - z; b.jump = dz < sp * 0.55 && z < k.z + 1; }
  else if (S.ollie) { b.hold += dt; b.jump = b.hold < 0.48; if (b.hold > 0.5) b.hold = 0; }
  else b.jump = false;
}
function airThink(P, b) {
  const S = b.skill, A = P.air;
  if (b.plan < 0) {
    const r = b.r(), kind = r < (S.flipP || 0) ? 'flip' : r < (S.flipP || 0) + (S.bothP || 0) ? 'both' : 'spin';
    b.plan = kind === 'flip' ? 0 : S.max; b.fplan = kind === 'spin' ? 0 : S.fmax || 0;
    b.dir = S.dir || (b.r() < 0.5 ? -1 : 1); b.fdir = S.fdir || (b.r() < 0.6 ? 1 : -1); b.steer = 0; b.flip = 0;   // (dir, fdir: the trailer picks them)
  }
  const R0 = predictLanding(P);
  // spin: start early if a half-turn fits; stop when one more would not finish before the snow
  if (b.plan > 0) {
    const w = Math.max(Math.abs(A.w), 0.1), q = Math.abs(A.spin) / PI, m = Math.ceil(q - 0.11);
    const t2 = (m * PI - Math.abs(A.spin) + PI) / PHYS.spinMax + (w < 4 ? 0.12 : 0);
    if (Math.abs(b.steer) > 0.5) { if (t2 + S.safety > R0 || m >= b.plan) b.steer = 0; }
    else if (A.spin === 0 && A.t < 0.3 && t2 + S.safety < R0) b.steer = b.dir;
  } else b.steer = 0;
  // flip: the same, by whole turns (a released flip finishes forward once past a fifth of the turn)
  if (b.fplan > 0) {
    const w = Math.max(Math.abs(A.fw), 0.1), q = Math.abs(A.flip) / TAU, m = Math.ceil(q - 0.21);
    const t2 = (m * TAU - Math.abs(A.flip) + TAU) / PHYS.flipMax + (w < 3 ? 0.14 : 0);
    if (b.flip !== 0) { if (t2 + S.safety > R0 || m >= b.fplan) b.flip = 0; }
    else if (A.flip === 0 && A.t < 0.3 && t2 + S.safety < R0) b.flip = b.fdir;
  } else b.flip = 0;
}
