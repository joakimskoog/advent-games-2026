// =====================================================================================
//  Autopilot: drives the run like a player would, for the tests (completion, pace, star
//  times) and the dev link ?bot=1. It follows the road graph (or cuts straight across when
//  the way is clear and much shorter), plans speed from the bends ahead, stops in each ring
//  and presses Collect. 'mash' drives like a button masher: pedal down, wheel at the goal.
// =====================================================================================
function makeBot(kind = 'road', opts = {}) { return Object.assign({ kind, goalKey: '', path: null, prof: null, i: 0, aLat: 10.5, brakeA: 9.5, vtop: 24, resets: 0, t: 0, actT: 0 }, opts); }
function lineClear(W, ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2), near = [];
  for (let k = 1; k < n; k++) {
    const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n);
    if (boundsOut(x, z) > -4) return false;
    collidersNear(W, x, z, near);
    for (const c of near) {
      if (c.r !== undefined) { if (Math.hypot(x - c.x, z - c.z) < c.r + 2.4) return false; }
      else { const dx = x - c.x, dz = z - c.z, lx = dx * c.c + dz * c.s, lz = -dx * c.s + dz * c.c; if (Math.abs(lx) < c.hx + 2.4 && Math.abs(lz) < c.hz + 2.4) return false; }
    }
    const [gx, gz] = slopeAt(W, x, z); if (Math.hypot(gx, gz) > .35) return false;
  }
  return true;
}
function botPlan(bot, W, van, goal) {
  const r = roadPath(W.graph, van.x, van.z, goal.x, goal.z);
  let path = [[van.x, van.z], ...r.path];
  const direct = Math.hypot(goal.x - van.x, goal.z - van.z);
  if (bot.kind === 'smart' && direct < r.len * .75 && lineClear(W, van.x, van.z, goal.x, goal.z)) path = [[van.x, van.z], [goal.x, goal.z]];
  // densify to 2 m so the speed plan and the pursuit are smooth
  const P = [path[0]];
  for (let i = 1; i < path.length; i++) { const a = P[P.length - 1], b = path[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / 2)); for (let k = 1; k <= n; k++) P.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); }
  const n = P.length, v = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 4)], b = P[i], c = P[Math.min(n - 1, i + 4)];
    const a1 = Math.atan2(b[0] - a[0], b[1] - a[1]), a2 = Math.atan2(c[0] - b[0], c[1] - b[1]), th = Math.abs(angNorm(a2 - a1)) + 1e-3;
    const d = (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2;
    v[i] = Math.min(bot.vtop, Math.sqrt(bot.aLat * Math.max(d / th, 1)));
  }
  v[n - 1] = 2.5;
  for (let i = n - 2; i >= 0; i--) { const d = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * bot.brakeA * d)); }
  bot.path = P; bot.prof = v; bot.i = 0;
}
function botInput(bot, W, van, run, dt) {
  bot.t += dt;
  const goal = runGoal(run, W); if (!goal) return { throttle: 0, brake: 1, steer: 0, hb: false, act: false };
  const key = goal.kind + run.next;
  if (bot.kind === 'mash') {
    const ang = angNorm(Math.atan2(goal.x - van.x, -(goal.z - van.z)) - van.heading);
    if (van.stuck > 2.5) { bot.resets++; return { reset: true, throttle: 1, brake: 0, steer: 0, hb: false, act: true }; }
    bot.cool = van.driftT > 1.5 ? 1 : Math.max(0, (bot.cool || 0) - dt);     // a masher lets go of a drift that isn't working, for a moment
    return { throttle: 1, brake: 0, steer: clamp(ang * 3, -1, 1), hb: Math.abs(ang) > 1.2 && !bot.cool, act: true };
  }
  if (key !== bot.goalKey || !bot.path) { bot.goalKey = key; botPlan(bot, W, van, goal); }
  const P = bot.path, n = P.length;
  // progress: nearest point a little ahead of the last one
  let bi = bot.i, bd = 1e9;
  for (let i = bot.i; i < Math.min(n, bot.i + 40); i++) { const d = (P[i][0] - van.x) ** 2 + (P[i][1] - van.z) ** 2; if (d < bd) { bd = d; bi = i; } }
  bot.i = bi;
  if (Math.sqrt(bd) > 14) { botPlan(bot, W, van, goal); return { throttle: 0, brake: 0, steer: 0, hb: false, act: false }; }   // knocked off the line: plan again
  const look = 4 + van.speed * .45;
  let j = bi, acc = 0; while (j < n - 1 && acc < look) { acc += Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]); j++; }
  const tx = P[j][0], tz = P[j][1], ang = angNorm(Math.atan2(tx - van.x, -(tz - van.z)) - van.heading);
  const dGoal = Math.hypot(goal.x - van.x, goal.z - van.z), zone = runZone(run, W, van);
  let vt = bot.prof[Math.min(n - 1, bi + 2)];
  if (dGoal < goal.r * .8) vt = 0;
  const reverse = Math.abs(ang) > 2.2 && van.speed < 3;
  const steer = clamp(ang * 2.4 - van.slip * .6, -1, 1) * (reverse ? -1 : 1);
  let throttle = 0, brake = 0;
  if (reverse) brake = 1;
  else if (van.speed < vt - .5) throttle = 1; else if (van.speed > vt + 1) brake = clamp((van.speed - vt) / 4, .25, 1); else throttle = .4;
  if (van.stuck > 2.5) { bot.resets++; bot.path = null; return { reset: true, throttle: 0, brake: 0, steer: 0, hb: false, act: false }; }
  const act = !!(zone && zone.can);
  return { throttle, brake, steer, hb: false, act };
}
// run a whole game in fixed steps (node tests): returns the time, or null if it never finished
function simulateRun(W, bot, limit = 600, dt = 1 / 60) {
  for (const m of W.snowmen) m.hit = false;
  const van = makeVan(W, W.start.x, W.start.z, W.start.heading), run = makeRun(); let t = 0, maxAir = 0;
  while (t < limit && !run.delivered) {
    const inp = botInput(bot, W, van, run, dt);
    if (inp.reset) vanReset(van, W);
    vanUpdate(van, W, inp, dt); van.events.length = 0; maxAir = Math.max(maxAir, van.airT * (van.air ? 1 : 0), van.airMax);
    runTick(run, dt, inp.throttle > 0 || van.speed > .5);
    if (inp.act) runAct(run, W, van);
    t += dt;
  }
  return { t: run.delivered ? run.finalT : null, got: run.got, splits: run.splits, resets: bot.resets, maxAir, odo: van.odo };
}
