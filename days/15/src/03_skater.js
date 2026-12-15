// =====================================================================================
//  The skater. Input is a screen-relative stick (sx right, sy up the screen, length 0..1) and
//  one button, held or not.
//  On the ice the blades grip: you face where the stick points (slower to turn the faster you
//  go) and your momentum follows the blades round, so turning carves an arc instead of
//  sliding. While the stick points roughly where you face you push off, left, right, left, in
//  strokes that get longer as you speed up. Let go and you glide a long way. Pull the stick
//  hard back against your motion at speed and you hockey-stop: you turn side-on and skid to a
//  halt in a spray (skating backwards, point the way you face and you plough to a stop). Hold the button to crouch, let go to jump; the longer the crouch, the more
//  you spin in the air (a half turn, a single, an axel, a double). Half turns land you skating
//  backwards; point the stick the way you're going and you step round to face it.
//  Off the ice (the banks, the island) the blades sink: you waddle and stop fast.
//  Each frame also works out where the two blades are and whether they touch the ice, for the
//  marks, and puts what happened (strokes, stops, jumps, landings, steps) in p.events.
//  DOM-free.
// =====================================================================================
const SCR_R = [SQ2, -SQ2], SCR_U = [-SQ2, -SQ2];   // screen right and up on the ground (x, z)
function stickToWorld(sx, sy) { return [sx * SCR_R[0] + sy * SCR_U[0], sx * SCR_R[1] + sy * SCR_U[1]]; }
function worldToStick(x, z) { return [x * SCR_R[0] + z * SCR_R[1], x * SCR_U[0] + z * SCR_U[1]]; }
const SK = {
  max: 6.6, push: 7.2, half: [.36, .74],         // top speed (m/s), push strength, one stroke's length (slow .. fast)
  turnLo: 6.5, turnHi: 2.4, grip: 9, carveLoss: .16, // turn rate (slow .. fast, rad/s), how fast momentum follows the blades, what carving costs
  glide: .14, drag: .006,                           // friction: constant, and with speed squared
  stopAng: 2.05, stopMin: 1.9, stopDec: 9.5, stopTurn: 14,
  g: 16, jumpV: [2.2, 5.6], charge: .62, crouchMin: .1,
  snowMax: 1.5, snowK: 6, snowStop: 9, r: .3, bounce: .4, stride: .5,
};
const SPINS = [[.24, 0], [.46, .5], [.68, 1], [.9, 1.5], [9, 2]];   // crouch -> turns in the air
const TRICK = { 0: 'Hop', .5: 'Half turn', 1: 'Single', 1.5: 'Axel', 2: 'Double' };
function makeSkater(W, x, z, heading) {
  return { x, z, y: heightAt(W, x, z), vx: 0, vz: 0, heading, speed: 0, surface: surfaceAt(W, x, z),
    air: false, h: 0, vy: 0, spinRate: 0, spinTo: 0, spins: 0, airT: 0, charge: 0, stop: false, stopSide: 1, back: false,
    stroke: 0, pushing: 0, stepT: 0, lean: 0, turnSign: 1, vang: 0, carve: 0, legs: [{ x: -.1, z: 0, y: 0, yaw: 0, on: true }, { x: .1, z: 0, y: 0, yaw: 0, on: true }],
    events: [], odo: 0, phase: 0, step: 0, crouch: 0, land: 0, bump: 0 };
}
function spinsFor(c) { for (const [lim, n] of SPINS) if (c < lim) return n; return 2; }
function skaterUpdate(p, W, inp, dt) {
  p.events.length = 0;
  let sx = inp.sx || 0, sy = inp.sy || 0, m = Math.hypot(sx, sy);
  if (m > 1) { sx /= m; sy /= m; m = 1; }
  const [dx, dz] = m > .001 ? stickToWorld(sx / m, sy / m) : [0, 0];
  const steer = m > .15, want = steer ? Math.atan2(dx, -dz) : p.heading, h0 = p.heading;
  let s = Math.hypot(p.vx, p.vz), va = s > 1e-4 ? Math.atan2(p.vx, -p.vz) : p.heading;
  const va0 = va;
  if (p.air) {
    // in the air: keep the momentum, spin, come down
    p.airT += dt; p.vy -= SK.g * dt; p.h += p.vy * dt; p.heading += p.spinRate * dt;
    if (p.h <= 0) {
      p.h = 0; p.air = false; p.heading = p.spinTo; p.land = 1;
      const surf = surfaceAt(W, p.x, p.z);
      if (surf !== 'ice') { s *= .3; p.events.push({ type: 'flump', x: p.x, z: p.z }); }
      p.events.push({ type: 'land', spins: p.spins, power: -p.vy, x: p.x, z: p.z, surface: surf, clean: surf === 'ice' });
      p.vy = 0;
    }
  } else if (p.surface === 'ice') {
    // the button: crouch while held, spring when let go
    if (inp.jump && !p.stop) p.charge = Math.min(1, p.charge + dt / SK.charge);
    else if (p.charge > 0 && !inp.jump) {
      const c = p.charge; p.charge = 0;
      if (c >= SK.crouchMin * .5) {
        p.air = true; p.vy = lerp(SK.jumpV[0], SK.jumpV[1], c); p.h = .001; p.airT = 0;
        p.spins = spinsFor(c); const T = 2 * p.vy / SK.g, dir = p.turnSign || 1;
        p.spinRate = p.spins * TAU / T * dir; p.spinTo = p.heading + p.spins * TAU * dir;
        p.events.push({ type: 'jump', spins: p.spins, charge: c, x: p.x, z: p.z });
      }
    } else if (p.stop) p.charge = 0;
    const turnMax = lerp(SK.turnLo, SK.turnHi, sat(s / SK.max)) * (p.charge > 0 ? .7 : 1);
    // a hockey stop: the stick hard back against your motion, at speed
    if (steer && !p.stop && !p.air && s > SK.stopMin && Math.abs(angNorm(want - va)) > SK.stopAng && !p.back) {
      p.stop = true; p.stopSide = angNorm(p.heading - va) >= 0 ? 1 : -1; p.events.push({ type: 'stopStart', speed: s });
    }
    if (p.stop) {
      if (!steer || s < .35 || Math.abs(angNorm(want - va)) < 1.4) { p.stop = false; p.events.push({ type: 'stopEnd', speed: s }); }
      else {
        const tgt = va + p.stopSide * PI / 2;
        p.heading += clamp(angNorm(tgt - p.heading), -SK.stopTurn * dt, SK.stopTurn * dt);
        s = Math.max(0, s - SK.stopDec * dt * (.55 + .45 * sat(s / 3)));
      }
    } else if (steer) {
      // skating backwards and the stick points the way you're going: step round to face it (blades off the ice a moment)
      if (p.back && Math.abs(angNorm(want - va)) < 1.3) p.stepT = .3;
      const quick = p.stepT > 0;
      p.heading += clamp(angNorm(want - p.heading), -(quick ? 11 : turnMax) * dt, (quick ? 11 : turnMax) * dt);
    }
    if (p.stepT > 0) { p.stepT -= dt; if (Math.abs(angNorm(want - p.heading)) < .15 || !steer) p.stepT = 0; }
    // the blades: momentum follows them round (forwards or backwards along the blade)
    if (p.stepT > 0) p.back = false;
    else if (!p.stop && s > .02) {
      const back = Math.cos(angNorm(p.heading - va)) < 0, fwd = back ? p.heading + PI : p.heading;
      const turn = angNorm(fwd - va) * (1 - Math.exp(-SK.grip * dt));
      va += turn; s *= 1 - Math.min(.5, Math.abs(turn) * SK.carveLoss);
      p.back = back;
    } else if (s <= .02) p.back = false;
    // skating backwards and the stick points the way you face (against your motion): snowplough to a stop
    p.brake = p.back && steer && p.stepT <= 0 && Math.abs(angNorm(want - va)) > 2.2;
    if (p.brake) s = Math.max(0, s - 4.5 * dt);
    // pushing off: strokes, left then right
    const aligned = steer && !inp.coast && !p.stop && p.charge === 0 && Math.abs(angNorm(want - p.heading)) < 1.15 && !p.back;
    const half = lerp(SK.half[0], SK.half[1], sat(s / SK.max));
    if (aligned || p.stroke % 1 > 0) {
      const before = p.stroke; p.stroke += dt / half;
      let crossed = Math.floor(p.stroke) !== Math.floor(before);
      if (p.stroke >= 2) p.stroke -= 2;
      if (crossed && !aligned) p.stroke = Math.floor(p.stroke);   // let go: finish this stroke, then glide
      if (aligned && (crossed || before % 1 === 0)) p.events.push({ type: 'stroke', side: Math.floor(p.stroke) ? 1 : -1, speed: s });
      const u = p.stroke % 1;
      if (aligned && u < .7) {
        const a = Math.sin(u / .7 * PI) * SK.push * m * (1 - Math.pow(sat(s / SK.max), 2));
        let vx = Math.sin(va) * s + Math.sin(p.heading) * a * dt, vz = -Math.cos(va) * s - Math.cos(p.heading) * a * dt;
        s = Math.hypot(vx, vz); if (s > 1e-4) va = Math.atan2(vx, -vz);
      }
    }
    p.pushing = damp(p.pushing, aligned ? 1 : 0, aligned ? 10 : 4, dt);
    // the ice: hardly any friction
    s = Math.max(0, s - (SK.glide + SK.drag * s * s) * dt);
  } else {
    // in the snow: waddle on the blades, and a fast skater ploughs to a stop
    p.charge = 0; p.stop = false; p.back = false;
    const top = steer ? SK.snowMax * (sstep(.15, .85, m) * .65 + .35) : 0;
    let vx = Math.sin(va) * s, vz = -Math.cos(va) * s; const tx = dx * top, tz = dz * top;
    const k = 1 - Math.exp(-(steer && s < SK.snowMax + .2 ? SK.snowK : SK.snowStop) * dt);
    if (s > 1.8) p.events.push({ type: 'plough', speed: s });
    vx += (tx - vx) * k; vz += (tz - vz) * k; s = Math.hypot(vx, vz); if (s > 1e-4) va = Math.atan2(vx, -vz);
    if (steer) p.heading += clamp(angNorm(want - p.heading), -10 * dt, 10 * dt);
    if (!steer && s < .05) s = 0;
    p.pushing = damp(p.pushing, 0, 6, dt);
  }
  // move, then push out of things (and bounce a little off them)
  p.vx = Math.sin(va) * s; p.vz = -Math.cos(va) * s;
  const ox = p.x, oz = p.z, c = collide(W, p.x + p.vx * dt, p.z + p.vz * dt, SK.r);
  p.x = c.x; p.z = c.z;
  if (c.hit) { const vn = p.vx * c.nx + p.vz * c.nz; if (vn < 0) { p.vx -= (1 + SK.bounce) * vn * c.nx; p.vz -= (1 + SK.bounce) * vn * c.nz; if (vn < -1.2) { p.bump = .3; p.events.push({ type: 'bump', speed: -vn }); } } }
  p.speed = Math.hypot(p.vx, p.vz); p.odo += Math.hypot(p.x - ox, p.z - oz);
  p.surface = surfaceAt(W, p.x, p.z);
  // how hard you're turning: for the lean, the carve sound and which way you spin
  const vang = dt > 0 ? angNorm((p.speed > .05 ? Math.atan2(p.vx, -p.vz) : va) - va0) / dt : 0;
  p.vang = damp(p.vang, p.speed > .3 ? vang : 0, 10, dt);
  const turnNow = dt > 0 ? angNorm(p.heading - h0) / dt : 0;
  if (!p.air && Math.abs(turnNow) > .6) p.turnSign = Math.sign(turnNow); else if (steer && !p.air && Math.abs(angNorm(want - p.heading)) > .3) p.turnSign = Math.sign(angNorm(want - p.heading));
  p.carve = p.surface === 'ice' && !p.air ? sat(Math.abs(p.vang) * p.speed / 14) : 0;
  const leanT = p.air ? 0 : p.stop ? -p.stopSide * .38 * sat(p.speed / 3) : clamp(-p.vang * p.speed / 9.81, -.5, .5) * (p.back ? -1 : 1);
  p.lean = damp(p.lean, leanT, 9, dt);
  p.crouch = damp(p.crouch, p.air ? .15 : p.charge > 0 ? .3 + .7 * p.charge : 0, p.charge > 0 ? 12 : 8, dt);
  p.land = Math.max(0, p.land - dt * 3.5); if (p.bump > 0) p.bump -= dt;
  const gy = heightAt(W, p.x, p.z); p.y = damp(p.y, gy, gy > p.y ? 25 : 18, dt);   // feet; the jump's height is p.h on top
  // walking steps in the snow
  if (p.surface !== 'ice' && !p.air) {
    const before = Math.floor(p.phase * 2); p.phase += p.speed * dt / (SK.stride * 2);
    if (Math.floor(p.phase * 2) !== before && p.speed > .25) { p.step++; const side = p.step & 1 ? 1 : -1; p.events.push({ type: 'step', side, x: p.x + Math.cos(p.heading) * side * .12, z: p.z + Math.sin(p.heading) * side * .12, heading: p.heading }); }
  }
  skaterLegs(p);
  return p;
}
// where the blades are, in the skater's own frame (x right, z back, y up), and whether they touch the ice
function skaterLegs(p) {
  const L = p.legs, push = p.pushing, u = p.stroke % 1, pushSide = Math.floor(p.stroke) ? 1 : -1;
  for (const [i, side] of [[0, -1], [1, 1]]) {
    const g = L[i]; let x = side * .1, z = 0, y = 0, yaw = 0;
    if (p.surface !== 'ice' && !p.air) { const ph = p.phase * TAU + (side > 0 ? PI : 0), w = sat(p.speed / SK.snowMax); z = -Math.sin(ph) * .16 * w; y = Math.max(0, Math.cos(ph)) * .08 * w; }
    else if (p.air) { x = side * .05; y = .1; z = side * .04; }
    else if (p.stop) { x = side * .17; z = side * p.stopSide * -.06; }
    else {
      if (side === pushSide && push > .02) {
        const e = sstep(0, .62, u) * (1 - sstep(.72, 1, u)) * push;
        x = side * (.1 + .26 * e); z = .17 * e; yaw = -side * .55 * e; y = u > .72 ? Math.sin((u - .72) / .28 * PI) * .1 * push : 0;
      }
      x += side * p.crouch * .05;
      if (Math.abs(p.vang) > .4) z += (Math.sign(p.vang) === side ? -.08 : .04) * sat(Math.abs(p.vang) - .4);   // the inside blade leads in a turn
    }
    g.x = x; g.z = z; g.y = y; g.yaw = yaw; g.on = !p.air && y < .015 && p.surface === 'ice';
  }
}
