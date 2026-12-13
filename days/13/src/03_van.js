// =====================================================================================
//  The van: arcade handling, stepped at a fixed 120 Hz. Steering asks for a turn rate; the
//  tyres have a sideways grip budget, so asking for more makes the van slide rather than spin.
//  Drift (hold Space / the Drift button and steer) eases the van into a grip-assisted slide: the
//  nose hangs into the corner, steer into the turn to tighten it, away to widen it, speed kept.
//  Surfaces change grip, drag and top speed. Terrain-following with suspension stick, ballistic airtime off
//  crests and kickers, slope gravity, bouncy collisions. Pure logic (tested in node).
// =====================================================================================
const VAN = {
  L: 3.0, maxV: 27, maxRev: 8.5, accel: 10, brake: 17, reverse: 7, roll: .35, air: .0024,
  steerLo: .62, steerHi: .16, steerRate: 5.5, lat: 20, yawGrip: 24, align: 1.3, powerSlide: .35, scrub: .32,
  // drift: a grip-assisted slide that eases in (driftIn s) and out (driftOut s). Steering away -> into the turn sets
  // the nose's angle to the travel line (driftSlip, rad) and how hard the tyres bend the line (driftLat, m/s²);
  // driftKeep of the speed the sideways slide loses is handed back forward, so a drift keeps its pace.
  // Then the least speed to start
  driftIn: .22, driftOut: .4, driftSlip: [.24, .52], driftLat: [9, 23], driftYaw: 5, driftKeep: .85, driftDrag: .6, driftMin: 7,
  stick: .1, g: 9.8, gAir: 1.3, breakV: 4, circles: [1.45, 0, -1.45], R: 1.05, restitution: .22, DT: 1 / 120,
};
const SURF = {
  road: { grip: 1, yaw: 1, drag: 0, vmax: 1, accel: 1, spray: .15 },
  trail: { grip: .88, yaw: .9, drag: .5, vmax: .92, accel: .95, spray: .5 },
  snow: { grip: .72, yaw: .8, drag: 2.4, vmax: .72, accel: .82, spray: 1 },
  ice: { grip: .2, yaw: .6, drag: 0, vmax: 1, accel: .38, spray: .2 },     // the nose still turns, the tyres barely hold: you slide
};
const GEARS = [0, 6.5, 12, 17.5, 22];
function makeVan(W, x, z, heading) {
  return {
    x, z, y: heightAt(W, x, z), heading, vx: 0, vz: 0, vy: 0, yawRate: 0, steer: 0, air: false, airT: 0, airMax: 0,
    pitch: 0, roll: 0, pitchV: 0, rollV: 0, bob: 0, bobV: 0, surface: 'road', slip: 0, vf: 0, vs: 0, speed: 0, rpm: 0, gear: 1,
    wheel: 0, hb: false, hbPrev: false, drift: 0, dk: 0, dd: 0, driftT: 0, throttle: 0, brake: 0, braking: false, reversing: false, stuck: 0, odo: 0, events: [], acc: 0, near: [], px: x, pz: z,
  };
}
function vanForward(v) { return [Math.sin(v.heading), -Math.cos(v.heading)]; }
// one frame: inputs { throttle 0..1, brake 0..1, steer -1..1 (right +), hb bool }
function vanUpdate(v, W, inp, dt) {
  v.acc += Math.min(dt, .1);
  while (v.acc >= VAN.DT) { vanStep(v, W, inp, VAN.DT); v.acc -= VAN.DT; }
}
function vanStep(v, W, inp, dt) {
  const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), rx = -fz, rz = fx;
  const S = SURF[v.surface = surfaceAt(W, v.x, v.z)];
  let vf = v.vx * fx + v.vz * fz, vs = v.vx * rx + v.vz * rz;
  const thr = inp.throttle || 0, brk = inp.brake || 0, hbNow = !!inp.hb;
  v.hb = hbNow; v.hbPrev = hbNow;
  v.throttle = thr; v.braking = false; v.reversing = false;
  // steering: the wheel turns at a limited rate, and less far at speed
  const spd = Math.hypot(vf, vs), steerMax = lerp(VAN.steerLo, VAN.steerHi, Math.pow(sat(Math.abs(vf) / VAN.maxV), .8));
  const want = clamp(inp.steer || 0, -1, 1) * steerMax, ds = want - v.steer, rate = VAN.steerRate * (Math.abs(want) < Math.abs(v.steer) ? 1.6 : 1) * dt;
  v.steer += clamp(ds, -rate, rate);
  if (!v.air) {
    // drive and brake
    const vmax = VAN.maxV * S.vmax;
    if (thr > 0) {
      if (vf < -.5) { vf += Math.min(-vf, VAN.brake * S.accel * thr * dt); v.braking = true; }
      else vf += VAN.accel * S.accel * thr * (.78 + .22 * sat(vf / 5)) * Math.max(0, 1 - (Math.max(vf, 0) / vmax) ** 2) * dt;   // a heavy van: soft off the line
    }
    if (brk > 0) {
      if (vf > .5) { vf -= Math.min(vf, VAN.brake * (.35 + .65 * S.grip) * brk * dt); v.braking = true; }
      else if (thr <= 0) { if (vf > -VAN.maxRev) vf -= VAN.reverse * S.accel * brk * dt * (1 - Math.max(0, -vf) / VAN.maxRev); v.reversing = true; }
    }
    // rolling, snow and air drag; above top speed (downhill, off snow onto road) it eases back down
    let drag = VAN.roll + S.drag * Math.min(1, Math.abs(vf) / 3) + VAN.air * vf * vf;
    if (vf > vmax) drag += (vf - vmax) * (v.surface === 'snow' ? 1.5 : .7);
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), drag * dt);
    // slopes pull you down
    const [gx, gz] = slopeAt(W, v.x, v.z), down = .92 * VAN.g;
    vf -= down * (gx * fx + gz * fz) * dt; vs -= down * (gx * rx + gz * rz) * dt * .6;
    // the drift: hold the button and steer to start it; let go, brake, crash or slow down and it ends
    if (v.drift && (!hbNow || brk > .5 || vf < VAN.driftMin * .6)) endDrift(v);
    else if (!v.drift && hbNow && brk <= .5 && vf > VAN.driftMin && Math.abs(inp.steer || 0) > .25) { v.drift = v.dd = Math.sign(inp.steer); v.driftT = 0; v.events.push({ type: 'drift' }); }
    // it blends in and out: dk 0 is normal driving, 1 a full slide
    v.dk = v.drift ? Math.min(1, v.dk + dt / VAN.driftIn) : Math.max(0, v.dk - dt / VAN.driftOut);
    const dk = v.dk * v.dk * (3 - 2 * v.dk), d = v.dd, into = clamp((inp.steer || 0) * d, -1, 1), k = (into + 1) / 2;
    // turning: the wheels ask for a turn rate, the grip budget caps it, and a slide pulls the nose back in line
    const slipAng = Math.atan2(vs, Math.abs(vf) + 1.5), gripK = S.grip;
    const kin = vf * Math.tan(v.steer) / VAN.L;
    const cap = VAN.yawGrip * S.yaw / Math.max(spd, 3.5);
    const align = VAN.align * (vf >= 0 ? 1 : -1);
    let target = clamp(kin, -cap, cap) + align * slipAng * sat(spd / 4);
    // sideways grip: less in a power slide
    const slide = sat((Math.abs(slipAng) - .12) / .3);
    let lat = VAN.lat * gripK * (1 - VAN.powerSlide * slide * thr);
    if (dk > 0) {
      // in a drift the tyres still hold, just less: they bend the travel line at driftLat while the nose is held at an
      // angle inside it (steer into the turn for more angle and a tighter line, away for less). Letting go, the angle
      // target falls to zero and full grip comes back over driftOut, so the van straightens instead of snapping.
      const surf = Math.sqrt(gripK), dLat = lerp(VAN.driftLat[0], VAN.driftLat[1], k) * surf;
      const slipT = v.drift ? d * lerp(VAN.driftSlip[0], VAN.driftSlip[1], k) : 0;
      const th = Math.atan2(fx * vf + rx * vs, -(fz * vf + rz * vs));
      const lineRate = d * dLat / Math.max(spd, 4) * (v.drift ? 1 : 0);
      target = lerp(target, lineRate + angNorm(th + slipT - v.heading) * VAN.driftYaw, dk);
      lat = lerp(lat, dLat, dk);
    }
    v.yawRate = damp(v.yawRate, target, 7 * S.yaw + 3, dt);
    if (spd < 2) lat += 30;                                   // parked tyres do not creep sideways
    const sp0 = Math.hypot(vf, vs), dvs = Math.sign(vs) * Math.min(Math.abs(vs), lat * dt);
    vs -= dvs;
    if (dk > 0 && vf > 0) vf = lerp(vf, Math.sqrt(Math.max(0, sp0 * sp0 - vs * vs)), dk * VAN.driftKeep);   // a drift bends its pace, it doesn't bleed it
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), (Math.abs(vs) * VAN.scrub * (1 - .85 * dk) + VAN.driftDrag * dk) * dt);   // sliding scrubs speed
    if (Math.abs(vf) < .05 && thr <= 0 && brk <= 0) vf = 0;
    v.slip = slipAng;
    if (v.drift) {
      v.driftT += dt;
    }
  } else {
    // in the air: steer to line up the landing
    v.yawRate = damp(v.yawRate, (inp.steer || 0) * 1.1, 2.5, dt);
    v.slip = 0;
  }
  v.vx = fx * vf + rx * vs; v.vz = fz * vf + rz * vs;
  v.heading = angNorm(v.heading + v.yawRate * dt);
  v.px = v.x; v.pz = v.z;
  v.x += v.vx * dt; v.z += v.vz * dt;
  v.vf = vf; v.vs = vs; v.speed = Math.hypot(v.vx, v.vz); v.odo += v.speed * dt;
  // ground and air
  // the ground only pushes up: the body flies on its own, and a gap wider than the suspension's travel is air;
  // in the air gravity pulls a little harder (gAir), so jumps are snappy rather than floaty
  const hG = heightAt(W, v.x, v.z), vyB = v.vy - VAN.g * (v.air ? VAN.gAir : 1) * dt, yB = v.y + vyB * dt;
  if (yB <= hG) {
    const vyG = clamp((hG - v.y) / dt, -14, 14);
    if (v.air) {
      const hit = Math.max(0, vyG - vyB); v.airMax = Math.max(v.airMax, v.airT);
      v.bobV -= Math.min(hit, 12) * .5; if (v.airT > .12 || hit > 3) v.events.push({ type: 'land', s: hit, air: v.airT });
    }
    v.y = hG; v.vy = Math.max(vyB, vyG); v.air = false; v.airT = 0;
  } else {
    v.y = yB; v.vy = vyB;
    if (yB - hG > VAN.stick) { if (!v.air) v.airT = 0; v.air = true; v.airT += dt; }
  }
  collideVan(v, W);
  // the edge of the valley: you cannot leave it
  const o = boundsOut(v.x, v.z);
  if (o > 10) { v.x = v.px; v.z = v.pz; v.vx *= -.3; v.vz *= -.3; }
  // snowmen burst
  for (const m of W.snowmen) if (!m.hit && Math.abs(m.x - v.x) < 3 && Math.abs(m.z - v.z) < 3 && Math.hypot(m.x - v.x, m.z - v.z) < 2.1) {
    m.hit = true; v.vx *= .93; v.vz *= .93; v.events.push({ type: 'burst', m, s: v.speed });
  }
  // body: pitch and roll follow the ground (wheel heights), plus weight transfer, on springs
  const fwdV = vf, latA = v.yawRate * fwdV;
  let tp, tr;
  if (!v.air) {
    const hF = heightAt(W, v.x + fx * 1.5, v.z + fz * 1.5), hB = heightAt(W, v.x - fx * 1.5, v.z - fz * 1.5);
    const hR = heightAt(W, v.x + rx * .95, v.z + rz * .95), hL = heightAt(W, v.x - rx * .95, v.z - rz * .95);
    tp = Math.atan2(hF - hB, 3) + clamp((v.braking && fwdV > 1 ? -.04 : 0) + thr * .025 * sat(1 - fwdV / 15), -.06, .06);
    tr = Math.atan2(hR - hL, 1.9) + clamp(latA * .006, -.07, .07);
  } else { tp = clamp(Math.atan2(v.vy, Math.max(v.speed, 1)) * .55, -.5, .4); tr = v.roll * .98; }
  v.pitchV += ((tp - v.pitch) * 90 - v.pitchV * 12) * dt; v.pitch += v.pitchV * dt;
  v.rollV += ((tr - v.roll) * 110 - v.rollV * 13) * dt; v.roll += v.rollV * dt;
  v.bobV += (-v.bob * 160 - v.bobV * 14) * dt; v.bob += v.bobV * dt;
  // wheels and engine
  v.wheel += vf / .38 * dt;
  let g = 1; while (g < GEARS.length - 1 && Math.abs(vf) > GEARS[g]) g++;
  v.gear = g;
  const lo = GEARS[g - 1], hi = GEARS[g] || VAN.maxV, wheelspin = (v.surface === 'snow' || v.surface === 'ice') && thr > 0 && Math.abs(vf) < 6 ? .35 : 0;
  const rpmT = v.air ? .4 + .6 * thr : clamp(.18 + .82 * (Math.abs(vf) - lo) / (hi - lo) * (g === 1 ? 1 : .85) + (g > 1 ? .15 : 0), .15, 1) + wheelspin + (thr > 0 ? .06 : 0);
  v.rpm = damp(v.rpm, Math.min(1.15, rpmT), 10, dt);
  // stuck: pressing on but going nowhere
  if ((thr > 0 || brk > 0) && v.speed < 1) v.stuck += dt; else v.stuck = Math.max(0, v.stuck - dt * 2);
}
const _near = [];
function collideVan(v, W) {
  const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), rx = -fz, rz = fx;
  collidersNear(W, v.x, v.z, _near);
  let worst = 0, worstKind = '', wx = 0, wz = 0;
  for (const off of VAN.circles) {
    for (const c of _near) {
      if (c.broken) continue;
      const cx = v.x + fx * off, cz = v.z + fz * off;
      let nx, nz, depth;
      if (c.r !== undefined) {
        const dx = cx - c.x, dz = cz - c.z, d = Math.hypot(dx, dz), m = VAN.R + c.r;
        if (d >= m) continue; depth = m - d; nx = d > 1e-4 ? dx / d : 1; nz = d > 1e-4 ? dz / d : 0;
        // trees and lamps snap at speed: you plough on, slower (a big tree costs more), and it goes over
        if ((c.kind === 'tree' || c.kind === 'lamp') && v.speed > VAN.breakV) {
          const loss = c.kind === 'tree' ? .1 + .14 * c.tree.s : .1, s = v.speed;
          c.broken = true; v.vx *= 1 - loss; v.vz *= 1 - loss; v.yawRate += off * (nx * rx + nz * rz) * s * .02;
          v.events.push({ type: 'break', kind: c.kind, c, s, dx: v.vx / (v.speed || 1), dz: v.vz / (v.speed || 1) });
          continue;
        }
      } else {
        // box: circle centre in box space
        const dx = cx - c.x, dz = cz - c.z, lx = dx * c.c + dz * c.s, lz = -dx * c.s + dz * c.c;
        const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
        let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
        if (d > 1e-4) { if (d >= VAN.R) continue; depth = VAN.R - d; ex /= d; ez /= d; }
        else { // centre inside: out along the shallowest side
          const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
          if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; depth = px + VAN.R; } else { ex = 0; ez = Math.sign(lz) || 1; depth = pz + VAN.R; }
        }
        nx = ex * c.c - ez * c.s; nz = ex * c.s + ez * c.c;
      }
      v.x += nx * depth; v.z += nz * depth;
      const vn = v.vx * nx + v.vz * nz;
      if (vn < 0) {
        const J = -vn * (1 + VAN.restitution);
        v.vx += nx * J; v.vz += nz * J;
        const tx = -nz, tz = nx, vt = v.vx * tx + v.vz * tz;              // scrape along it
        v.vx -= tx * vt * .12; v.vz -= tz * vt * .12;
        v.yawRate += off * (nx * rx + nz * rz) * J * .11;                   // a knock at the nose or tail turns you
        if (-vn > worst) { worst = -vn; worstKind = c.kind; wx = v.x - nx * VAN.R; wz = v.z - nz * VAN.R; }
      }
    }
  }
  if (worst > 1.5) v.events.push({ type: 'hit', s: worst, kind: worstKind, x: wx, z: wz });
  if (worst > 4 && v.drift) { endDrift(v); v.dk *= .5; }
}
// let go of a drift: dk eases back to 0, so grip returns and the nose comes round over driftOut
function endDrift(v) { v.drift = 0; v.driftT = 0; }
// R: back on the nearest road, facing the way you were going (as near as the road allows)
function vanReset(v, W) {
  let best = null, bd = 1e18;
  for (const r of W.list) for (const p of r.samples) { if (p.cut) continue; const d = (p.x - v.x) ** 2 + (p.z - v.z) ** 2; if (d < bd) { bd = d; best = p; } }
  let h = Math.atan2(best.tx, -best.tz); if (Math.cos(angNorm(h - v.heading)) < 0) h = angNorm(h + PI);
  Object.assign(v, { x: best.x, z: best.z, y: heightAt(W, best.x, best.z), heading: h, vx: 0, vz: 0, vy: 0, yawRate: 0, steer: 0, air: false, drift: 0, dk: 0, dd: 0, driftT: 0, pitch: 0, roll: 0, pitchV: 0, rollV: 0, stuck: 0 });
  // nudge off anything solid
  for (let k = 0; k < 4; k++) collideVan(v, W);
  v.events.length = 0;
}
