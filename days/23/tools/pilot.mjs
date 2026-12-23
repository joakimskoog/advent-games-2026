// Test players, shared by the node tests and the browser smoke. makePilot(rules)(kind, seed) gives a function: night -> input.
export function makePilot(R) {
const { angNorm, clamp } = R, DT = 1 / 60;
const face = (S, x, z) => { S.P.yaw += clamp(angNorm(Math.atan2(x - S.P.x, -(z - S.P.z)) - S.P.yaw), -4 * DT, 4 * DT); };
// a walker: follows a path to a point; returns the input for this tick, or null on arrival
function walker(S, st, x, z, cost, near = .3) {
  if (Math.hypot(x - S.P.x, z - S.P.z) < near) { st.path = null; return null; }
  if (!st.path || st.gx !== x || st.gz !== z) { st.path = R.navPath(S.P.x, S.P.z, x, z, cost); st.i = 0; st.gx = x; st.gz = z; }
  while (st.i < st.path.length - 1 && Math.hypot(st.path[st.i][0] - S.P.x, st.path[st.i][1] - S.P.z) < .2) st.i++;
  const p = st.path[st.i], dx = p[0] - S.P.x, dz = p[1] - S.P.z, d = Math.hypot(dx, dz) || 1, y = S.P.yaw; face(S, p[0], p[1]);
  const ux = dx / d, uz = dz / d; return { my: Math.sin(y) * ux - Math.cos(y) * uz, mx: Math.cos(y) * ux + Math.sin(y) * uz };
}
const avoid = (x, z) => { for (const b of R.BOARDS) if (x > b.x0 - .08 && x < b.x1 + .08 && z > b.z0 - .08 && z < b.z1 + .08) return 12; for (const t of R.TOYS) if (Math.hypot(x - t.x, z - t.z) < .38) return 20; return 0; };
const ORDER = ['tree', 'dog', 'mum', 'kid', 'dad'];
  return function pilot(kind, seed) {
  const st = {}, rng = new R.RNG(seed * 77 + 5), careful = kind === 'attentive' || kind === 'casual'; let order = ORDER.slice(), wait = 0, mode = null, react = 0, idle = 0;
  if (!careful) for (let i = 4; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const seenAt = kind === 'casual' ? .8 : .3;
  return S => {
    let I = { mx: 0, my: 0, tip: kind !== 'rusher', act: false };
    const K = S.kid; let left = order.filter(id => !S.done[id]);
    let goal = left.length ? R.SPOTS.find(s => s.id === left[0]) : R.HOME;
    if (careful) {
      // someone is up: hide while they are close or on their way; the bed is empty meanwhile
      const up = K.torch || K.st === 'rise', d = Math.hypot(K.x - S.P.x, K.z - S.P.z), risky = up && (d < (kind === 'casual' ? 3 : 4.2) || R.clearLine(K.x, K.z, S.P.x, S.P.z) && d < 7);
      if (risky) react += DT; else react = 0;
      if (react > seenAt && !mode) {
        // the best nearby place out of sight, that is not past the child
        let best = null, bs = 1e9;
        const pathLen = (x, z) => { const p = R.navPath(S.P.x, S.P.z, x, z); let L = 0, close = 9; for (let i = 1; i < p.length; i++) { L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); for (let q = 0; q <= 1; q += .25) close = Math.min(close, Math.hypot(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * q - K.x, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * q - K.z)); } return L + (close < 2.5 ? 8 : 0); };
        // the tree (freeze: a decoration), dad's room (the child never goes in), or a corner behind a wall
        for (const [x, z, tree] of [[3.7, 7.25, 1], [8.4, 6.0], [8.4, 8.4], [.6, 5.6], [4.6, 5.3], [4.6, 3.6], [6.4, 8.5], [6.4, .8]]) { if (!tree && R.clearLine(K.x, K.z, x, z)) continue; const G = K.goal || [6.4, 5], s = pathLen(x, z) + (tree || x > 8 ? 0 : 2.5) + (!tree && x < 8 && Math.hypot(x - G[0], z - G[1]) < 3 ? 5 : 0); if (s < bs) { bs = s; best = [x, z]; } }
        if (best) mode = { hide: best, t: 0 };
      }
      if (mode) { mode.t += DT; if (mode.t > 1.5 && risky && Math.hypot(S.P.x - 3.7, S.P.z - 7.25) > .4 && Math.floor(mode.t * 60) % 60 === 0 && mode.t < 90) { mode = null; return I; } if (!up || (mode.t > 1.5 && !risky && Math.hypot(K.x - S.P.x, K.z - S.P.z) > 4.8)) { mode = null; st.path = null; react = 0; } }
      if (mode) {
        const w = walker(S, st, mode.hide[0], mode.hide[1], null, .2); if (w) { I.mx = w.mx; I.my = w.my; }
        I.tip = Math.min(R.hearDist(S, 'dog'), R.hearDist(S, 'dad')) < 4.8; return I;
      }
      // the child's room while the child is up; else leave it for later while asleep is fine too, on tiptoe
      if (left.length > 1 && goal.id === 'kid' && up && K.x > 7 && K.z < 5) goal = R.SPOTS.find(s => s.id === left[1]);
    }
    const w = walker(S, st, goal.x, goal.z, careful ? avoid : null, .28);
    if (w) {
      I.mx = w.mx; I.my = w.my;
      if (careful) {
        const near = Math.min(R.hearDist(S, 'dog'), S.kid.st === 'bed' ? R.hearDist(S, 'kid') : 99, Math.hypot(S.P.x - R.DAD_AT.x, S.P.z - R.DAD_AT.z)); I.tip = near < (kind === 'casual' ? 4.2 : 5);
        // step onto dad's boards on a snore
        const ahead = [S.P.x + (st.path[st.i][0] - S.P.x) * 1.2, S.P.z + (st.path[st.i][1] - S.P.z) * 1.2];
        if (S.on < 0 && !S.dad.snoring && R.BOARDS.slice(7).some(b => ahead[0] > b.x0 - .2 && ahead[0] < b.x1 + .2 && ahead[1] > b.z0 - .1 && ahead[1] < b.z1 + .1) && kind === 'attentive') { I.mx = I.my = 0; }
        if (Math.max(S.dog.m, S.dad.m) > .6) { idle = 1.5; } if (idle > 0) { idle -= DT; I.mx = I.my = 0; }
      }
    } else { face(S, goal.sx, goal.sz); I.act = true; I.tip = true; if (careful && Math.max(S.dog.m, S.dad.m) > .6) I.act = false; }
    return I;
  };
};
}
