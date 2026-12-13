// =====================================================================================
//  The run: eight wish lists in order, then Santa. You collect by stopping (or nearly) in the
//  ring by the house and pressing Collect; you deliver the same way in the workshop yard.
//  A clock runs from the first press of the pedal; stars reward a quick run. Pure logic.
// =====================================================================================
const RUN = { slow: 7, stars: [165, 230] };      // m/s you must be under to collect; 3 stars under 2:45, 2 under 3:50
function makeRun() { return { next: 0, got: 0, t: 0, started: false, delivered: false, finalT: 0, splits: [], fly: [] }; }
// where the current objective is
function runGoal(run, W) {
  if (run.delivered) return null;
  if (run.next < W.pickups.length) { const p = W.pickups[run.next]; return { kind: 'pickup', x: p.zone.x, z: p.zone.z, r: p.zone.r, p, name: `${p.kid}'s house` }; }
  const z = W.workshop.zone; return { kind: 'deliver', x: z[0], z: z[1], r: z[2], name: "Santa's workshop" };
}
// is the van in the ring, and slow enough to use it?
function runZone(run, W, van) {
  const g = runGoal(run, W); if (!g) return null;
  const d = Math.hypot(van.x - g.x, van.z - g.z), inside = d < g.r;
  return { goal: g, d, inside, slow: van.speed < RUN.slow && !van.air, can: inside && van.speed < RUN.slow && !van.air };
}
function runTick(run, dt, moving) { if (!run.started && moving) run.started = true; if (run.started && !run.delivered) run.t += dt; }
// the Collect / Deliver press: returns what happened
function runAct(run, W, van) {
  const z = runZone(run, W, van); if (!z || !z.can) return z && z.inside && !z.slow ? { type: 'tooFast' } : null;
  if (z.goal.kind === 'pickup') {
    const p = z.goal.p; run.got++; run.next++; run.splits.push(+run.t.toFixed(2));
    return { type: 'collect', p, n: run.got, last: run.next >= W.pickups.length };
  }
  run.delivered = true; run.finalT = run.t; run.splits.push(+run.t.toFixed(2));
  return { type: 'deliver', t: run.t, stars: runStars(run.t) };
}
function runStars(t) { return t < RUN.stars[0] ? 3 : t < RUN.stars[1] ? 2 : 1; }
