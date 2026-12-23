// =====================================================================================
//  Test pilots: used by the balance tests and by the browser smoke. They only use the stick and the
//  drop button. delay: how old the picture they react to is; err: how sloppily they steer.
// =====================================================================================
const PILOTS = { good: { delay: .12, err: .05, wait: .02, k: 2.4 }, average: { delay: .28, err: .4, wait: .16, k: 1.7 }, clumsy: { delay: .36, err: .6, wait: .26, k: 1.3 } };
PILOTS.spray = PILOTS.good;                       // steers perfectly and never lets go of the drop button: that ends every chain
function newBot(kind, seed) { return { kind, r: mulberry32(seed + 11), q: [], ex: 0, ey: 0, et: 0, hold: 0, out: { x: 0, y: 0, drop: false }, t: 0 }; }
// the exploit players: perfect pilots that never deliver. tricks goes round every trick, farm repeats one,
const PERFECT = ['tricks', 'farm'];
function pass(a, c, y) { return [-70, -26, 26, 70].map(k => [a[0] + c.nx * k, a[1] + c.nz * k, y]); }
function trickRoute(kind) {
  const r = [], orbit = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; orbit.push([LIGHTHOUSE.x + Math.cos(a) * 26, LIGHTHOUSE.z + Math.sin(a) * 26, BEAM.y]); }
  if (kind === 'farm') return pass(BRIDGES[1].m, BRIDGES[1], 7);
  r.push(...pass(BRIDGES[0].m, BRIDGES[0], 7), ...pass([GATES[0].x, GATES[0].z], GATES[0], GATES[0].g + 6.5), ...orbit, ...orbit, [-100, -205, 3], [10, -205, 3], ...pass(BRIDGES[2].m, BRIDGES[2], 7), ...pass([GATES[3].x, GATES[3].z], GATES[3], GATES[3].g + 6.5), ...pass(BRIDGES[1].m, BRIDGES[1], 7), ...pass([GATES[1].x, GATES[1].z], GATES[1], GATES[1].g + 6.5));
  return r;
}
function steer(N, o, g, aimY) {
  const dx = g[0] - N.p[0], dz = g[1] - N.p[2], d = Math.hypot(dx, dz), a = wrapA(Math.atan2(dx, dz) - N.h);
  o.x = d < 26 && Math.abs(a) > .8 ? 0 : clamp(-a * 2.6, -1, 1); o.y = clamp((aimY - N.p[1]) * .11 - N.pitch * .5, -1, 1);
  const ahead = Math.max(groundH(N.p[0] + Math.sin(N.h) * 22, N.p[2] + Math.cos(N.h) * 22), (houseAt(N.p[0] + Math.sin(N.h) * 22, N.p[2] + Math.cos(N.h) * 22, .3) || [0, 0])[1]); if (N.p[1] - ahead < 4) o.y = Math.max(o.y, .7);
  return d;
}
function perfectThink(N, b) {
  const o = { x: 0, y: 0, drop: false };
  if (!b.route) { b.route = trickRoute(b.kind); b.wi = 0; }
  const w = b.route[b.wi], d = steer(N, o, w, w[2]); if (d < 15) b.wi = (b.wi + 1) % b.route.length; return o;
}
function botThink(N, b, dt) {
  const o = { x: 0, y: 0, drop: false }; b.t += dt;
  if (b.kind === 'idle') return o;
  if (PERFECT.includes(b.kind)) return perfectThink(N, b);
  if (b.kind === 'spam') { o.drop = true; return o; }
  if (b.kind === 'mash') { b.et -= dt; if (b.et <= 0) { b.et = .15 + b.r() * .5; b.ex = Math.floor(b.r() * 3) - 1; b.ey = Math.floor(b.r() * 3) - 1; } return { x: b.ex, y: b.ey, drop: true }; }
  if (b.kind === 'circle') return { x: .45, y: 0, drop: true };
  const S = PILOTS[b.kind]; let g = null, aimY = 0;
  if (N.target >= 0) { const H = HOUSES[N.target]; g = [H.mx, H.my, H.mz]; const d = Math.hypot(g[0] - N.p[0], g[2] - N.p[2]); aimY = H.my + 7 + clamp((d - 45) * .22, 0, 16); }
  if (g) {
    const dx = g[0] - N.p[0], dz = g[2] - N.p[2], d = Math.hypot(dx, dz), a = wrapA(Math.atan2(dx, dz) - N.h);
    o.x = d < 26 && Math.abs(a) > .8 ? 0 : clamp(-a * S.k, -1, 1);          // too close to turn in: fly on and come back
    o.y = clamp((aimY - N.p[1]) * .11 - N.pitch * .5, -1, 1);
  }
  const ahead = surfaceAt(N.p[0] + Math.sin(N.h) * 22, N.p[2] + Math.cos(N.h) * 22); if (N.p[1] - ahead < 4) o.y = Math.max(o.y, .7);
  b.et -= dt; if (b.et <= 0) { b.et = .5 + b.r() * .7; b.ex = (b.r() * 2 - 1) * S.err; b.ey = (b.r() * 2 - 1) * S.err; }
  o.x = clamp(o.x + b.ex, -1, 1); o.y = clamp(o.y + b.ey, -1, 1);
  if (b.kind === 'spray') o.drop = true; else if (catchNow(N) >= 0) { b.hold += dt; if (b.hold > S.wait) { o.drop = true; b.hold = 0; } } else b.hold = 0;
  b.q.push(o); return b.q.length > S.delay / dt ? b.q.shift() : { x: 0, y: 0, drop: false };
}
function botNight(kind, seed, max = 600) { const N = newNight(), b = newBot(kind, seed); N.h += (b.r() - .5) * .5; while (!N.over && N.t < max) simStep(N, botThink(N, b, 1 / 60), 1 / 60); return N; }
