// =====================================================================================
//  The village layout and the rules. No drawing in here, so node can run whole nights.
// =====================================================================================
// islands are stacks of cut paper: each layer is a wobbly outline (star-shaped round its centre)
const LAYER_H = 1.7;
const ISLES = [
  { x: 0, z: 0, r: 92, n: 3, s: 1, a: [.10, .07, .05], shr: .085 },
  { x: -12, z: 34, r: 46, n: 6, s: 4, a: [.09, .06, .05], shr: .115, y0: 3 * LAYER_H, dh: 2.6, hill: 1 },
  { x: 148, z: 92, r: 47, n: 3, s: 2, a: [.12, .07, .05], shr: .12 },
  { x: -152, z: 62, r: 50, n: 3, s: 3, a: [.11, .08, .05], shr: .12 },
  { x: 74, z: -146, r: 44, n: 3, s: 5, a: [.12, .06, .06], shr: .12 },
  { x: -108, z: -118, r: 27, n: 2, s: 6, a: [.12, .1, .05], shr: .16 },   // the lighthouse skerry
];
function isleR(I, k, th) {
  const w = I.a[0] * Math.sin(2 * th + I.s * 1.7 + k * .35) + I.a[1] * Math.sin(3 * th + I.s * 2.9 - k * .5) + I.a[2] * Math.sin(5 * th + I.s * 4.1 + k * .9);
  return I.r * (1 - k * I.shr) * (1 + w);
}
const isleTop = (I, k) => (I.y0 || 0) + (k + 1) * (I.dh || LAYER_H);
function groundH(x, z) {
  let h = 0;
  for (const I of ISLES) {
    const dx = x - I.x, dz = z - I.z, d = Math.hypot(dx, dz); if (d > I.r * 1.3) continue;
    const th = Math.atan2(dz, dx);
    for (let k = I.n - 1; k >= 0; k--) if (d < isleR(I, k, th)) { h = Math.max(h, isleTop(I, k)); break; }
  }
  return h;
}
// houses: x z heading, width depth wall roof, colour
const HOUSES = [
  [44, -44, .5, 9, 12, 5, 4.6, 'falu'], [2, -58, -.15, 8, 11, 4.6, 4.4, 'ochre'], [-46, -38, -.7, 9.5, 12, 5.4, 4.8, 'falu'],
  [62, 8, 1.35, 8.5, 11, 5, 4.4, 'sage'], [-10, 36, .4, 8.5, 10, 5, 4.8, 'falu'], [48, 48, 2.2, 9, 11, 4.8, 4.6, 'blue'],
  [138, 72, .8, 9, 12, 5, 4.6, 'falu'], [164, 98, -.5, 8, 10, 4.8, 4.4, 'ochre'], [134, 112, 1.9, 8.5, 11, 5, 4.6, 'sage'],
  [-140, 40, .2, 9, 12, 5, 4.6, 'falu'], [-172, 66, 1.2, 8, 10, 4.8, 4.4, 'blue'], [-140, 86, -.8, 8.5, 11, 5, 4.6, 'falu'],
  [60, -138, .9, 9, 11, 5, 4.6, 'ochre'], [92, -152, -.4, 8.5, 11, 5, 4.4, 'falu'],
].map(([x, z, h, w, d, wall, roof, col], i) => {
  const c = Math.cos(h), s = Math.sin(h); let base = 1e9;
  for (const [a, b] of [[0, 0], [w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]) base = Math.min(base, groundH(x + a * c + b * s, z - a * s + b * c));
  base = Math.max(base, groundH(x, z) - 1.7);
  const cx = w * .17, cz = -d * .14;
  return { i, x, z, h, w, d, wall, roof, col, base, c, s, cx, cz, mx: x + cx * c + cz * s, mz: z - cx * s + cz * c, my: base + wall + roof + 2.1 };
});
const TREE = { x: 14, z: -14, r: 8, h: 21 };
const LIGHTHOUSE = { x: -108, z: -118, r: 3.4, h: 22 };
// ---- the three acts of the night: calm, northern lights, snowstorm, then a clear night
const actOf = t => t < TUNE.ACT[1] ? 0 : t < TUNE.ACT[2] ? 1 : t < TUNE.ACT[3] ? 2 : 3;
const skyFor = n => { const H = TUNE.ACT_HOUSES, A = TUNE.ACT; let i = H.length - 1; while (i && n < H[i]) i--; return i === H.length - 1 ? A[i] : lerp(A[i], A[i + 1], (n - H[i]) / (H[i + 1] - H[i])); };
// how far the sky drifts by itself with n houses lit: to just before the next act begins to show
const skyCap = n => { const H = TUNE.ACT_HOUSES, A = TUNE.ACT; let i = H.length - 1; while (i && n < H[i]) i--; return i === H.length - 1 ? A[i] + 9 : A[i + 1] - 6; };
const auroraAt = t => sstep(TUNE.ACT[1] - 4, TUNE.ACT[1] + 1, t) * (1 - sstep(TUNE.ACT[2] - 2, TUNE.ACT[2] + 2, t));
const stormAt = t => sstep(TUNE.ACT[2] - 3, TUNE.ACT[2] + 6, t) * (1 - sstep(TUNE.ACT[3] - 6, TUNE.ACT[3] + 2, t));
// the wind of the storm: k counts the gusts, g is how hard it blows (0..1), a is where it blows to
const gustAt = t => { const P = TUNE.GUST_EVERY, k = Math.floor(t / P), q = t - k * P; return { k, g: sstep(.6, 1.3, q) * (1 - sstep(2.8, 3.8, q)), a: k * 2.4 + 1.1 }; };
// ---- bridges: a paper arch between two islands, built from the edge of one to the edge of the other
// walking from the centre of island A towards B (or back), the first place that is no longer land
function edgeAlong(A, B, back) {
  const L = Math.hypot(B.x - A.x, B.z - A.z), dx = (B.x - A.x) / L, dz = (B.z - A.z) / L;
  if (!back) { let d = A.r * .5; while (d < L && groundH(A.x + dx * d, A.z + dz * d) > 0) d += .5; return d; }
  let d = L - B.r * .5; while (d > 0 && groundH(A.x + dx * d, A.z + dz * d) > 0) d -= .5; return d;
}
const BRIDGE_APEX = 17, BRIDGE_W = 3.3, BRIDGE_THICK = 2.1;
const BRIDGES = [[0, 3], [0, 2], [0, 4]].map(([i, j]) => {
  const A = ISLES[i], B = ISLES[j], L0 = Math.hypot(B.x - A.x, B.z - A.z), dx = (B.x - A.x) / L0, dz = (B.z - A.z) / L0, d0 = edgeAlong(A, B, false) - 3.5, d1 = edgeAlong(A, B, true) + 3.5;
  const a = [A.x + dx * d0, A.z + dz * d0], b = [A.x + dx * d1, A.z + dz * d1];
  return { a, b, L: d1 - d0, dx, dz, nx: -dz, nz: dx, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
});
const bridgeUnder = u => 1.7 + BRIDGE_APEX * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
// where a spot is under or on a bridge: [underside, top, u, which] or null
function bridgeAt(x, z) {
  for (let k = 0; k < BRIDGES.length; k++) { const B = BRIDGES[k], rx = x - B.a[0], rz = z - B.a[1], u = (rx * B.dx + rz * B.dz) / B.L; if (u < 0 || u > 1) continue; if (Math.abs(rx * B.nx + rz * B.nz) > BRIDGE_W) continue; const un = bridgeUnder(u); return [un, un + BRIDGE_THICK, u, k]; }
  return null;
}
// ---- two trees with a garland between them: fly between them, lower than the garland
const GATES = [[-60, 2, 90], [137, 92, 0], [-141, 62, 0], [72, -160, 90]].map(([x, z, deg]) => { const a = deg * DEG, ux = Math.cos(a), uz = Math.sin(a); return { x, z, ux, uz, nx: -uz, nz: ux, g: groundH(x, z) }; });
// the beam from the lighthouse lamp: a sheet that sweeps round
const BEAM = { len: 52, y: groundH(LIGHTHOUSE.x, LIGHTHOUSE.z) + 18.5, ang: t => t * TUNE.BEAM_W };
const beamOn = t => t < TUNE.DAWN * .8;
function inBeam(p, t) {
  const a = BEAM.ang(t), dx = p[0] - LIGHTHOUSE.x, dz = p[2] - LIGHTHOUSE.z, u = dx * Math.cos(a) - dz * Math.sin(a), w = dx * Math.sin(a) + dz * Math.cos(a);
  return u > 2 && u < BEAM.len && Math.abs(w) < 1.8 && Math.abs(p[1] - BEAM.y) < .3 + (u - 1.4) * .0865 + .8;
}
function houseAt(x, z, m) {
  for (const H of HOUSES) {
    const dx = x - H.x, dz = z - H.z; if (dx * dx + dz * dz > 120) continue;
    const lx = dx * H.c - dz * H.s, lz = dx * H.s + dz * H.c;
    if (Math.abs(lx) < H.w / 2 + m && Math.abs(lz) < H.d / 2 + m) return [H, H.base + H.wall + H.roof * (1 - Math.min(1, Math.abs(lx) / (H.w / 2)))];
  }
  return null;
}
function surfaceAt(x, z) {
  let y = groundH(x, z); const h = houseAt(x, z, .3); if (h) y = Math.max(y, h[1]); const b = bridgeAt(x, z); if (b && b[2] > .04 && b[2] < .96) y = Math.max(y, b[1]);
  return y;
}
// solid things to bump into: roofs, the great tree, the lighthouse
function bumpAt(x, z, y) {
  const h = houseAt(x, z, .5); if (h && y < h[1]) return h[1];
  let d = Math.hypot(x - TREE.x, z - TREE.z), g = groundH(TREE.x, TREE.z); if (d < TREE.r) { const t = g + TREE.h * (1 - d / TREE.r); if (y < t) return Math.min(t, y + 4); }
  const br = bridgeAt(x, z); if (br && br[2] > .04 && br[2] < .96 && y + 3.3 > br[0] && y < br[1]) return br[1];
  d = Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z); g = groundH(LIGHTHOUSE.x, LIGHTHOUSE.z); if (d < LIGHTHOUSE.r && y < g + LIGHTHOUSE.h) return y + 4;
  return -1;
}

function newNight() {
  return {
    p: [-34, 30, -205], h: .12, pitch: -.1, v: TUNE.CRUISE, bank: 0, yr: 0, sx: 0, sy: 0,
    t: 0, gap: 0, chain: 0, best: 0, low: 0, score: 0, done: HOUSES.map(() => false), count: 0,
    drops: [], ev: [], over: null, safe: 0, bumps: 0, miss: 0, thrown: 0, top: 0, edge: 0, target: -1,
    chainT: 0, act: 0, skim: false, spr: 0, inBeam: false, inBridge: -1, gside: GATES.map(() => 0), gcd: GATES.map(() => 0),
    tw: { beam: 0, bridge: 0, gate: 0, spray: 0 }, tcd: { beam: 0, bridge: 0, gate: 0, spray: 0 }, tricks: { beam: 0, bridge: 0, gate: 0, spray: 0 }, nt: 0, sky: 0, tscore: 0, gust: 0, gustA: 0, gustK: -1,
  };
}
const fwdOf = N => { const c = Math.cos(N.pitch); return [Math.sin(N.h) * c, Math.sin(N.pitch), Math.cos(N.h) * c]; };
const flatV = N => Math.cos(N.pitch) * N.v;
// where the drop would be when it has fallen to height y: [time, along]
function fallTo(N, y) {
  const vy = Math.sin(N.pitch) * N.v * .6 - TUNE.DROP_V, h = N.p[1] - 1 - y; if (h <= 0) return null;
  const t = (vy + Math.sqrt(vy * vy + 2 * TUNE.FALL * h)) / TUNE.FALL; return [t, flatV(N) * t];
}
// the chimney a present dropped right now would find, or -1
function catchNow(N) {
  let best = -1, bd = 1e9; const fx = Math.sin(N.h), fz = Math.cos(N.h);
  for (const H of HOUSES) {
    if (N.done[H.i] || N.drops.some(d => d.to === H.i)) continue;
    const f = fallTo(N, H.my); if (!f || N.p[1] - H.my > 48) continue;
    const dx = H.mx - N.p[0], dz = H.mz - N.p[2], along = dx * fx + dz * fz - f[1], side = dx * fz - dz * fx;
    const k = Math.max(TUNE.CATCH_MIN, 1 - (N.p[1] - H.my) * TUNE.CATCH_LOSS * .1), q = Math.hypot(along / (TUNE.CATCH_ALONG * k), side / (TUNE.CATCH_SIDE * k));
    if (q < 1 && q < bd) { bd = q; best = H.i; }
  }
  return best;
}
// where a drop would land with no help: a point on the surface
function landPoint(N) {
  const vy0 = Math.sin(N.pitch) * N.v * .6 - TUNE.DROP_V, hv = flatV(N), sx = Math.sin(N.h) * hv, sz = Math.cos(N.h) * hv; let p = [N.p[0], N.p[1] - 1, N.p[2]], vy = vy0;
  for (let i = 0; i < 70; i++) { p[0] += sx * .05; p[2] += sz * .05; vy -= TUNE.FALL * .05; p[1] += vy * .05; const s = surfaceAt(p[0], p[2]); if (p[1] <= s) { p[1] = s; return p; } }
  return p;
}
// the house to point the player at: near and roughly ahead, sticky so it does not flicker
function pickTarget(N) {
  let best = -1, bd = 1e9;
  for (const H of HOUSES) {
    if (N.done[H.i] || N.drops.some(d => d.to === H.i)) continue;
    const dx = H.mx - N.p[0], dz = H.mz - N.p[2], d = Math.hypot(dx, dz), a = Math.abs(wrapA(Math.atan2(dx, dz) - N.h));
    let c = d + a * 32 + (d < 40 && a > .9 ? 60 : 0); if (H.i === N.target) c -= 22;
    if (c < bd) { bd = c; best = H.i; }
  }
  return best;
}
function dropNow(N) {
  if (N.over || N.gap > 0) return;
  const to = catchNow(N), hv = flatV(N), d = { p: [N.p[0], N.p[1] - 1, N.p[2]], vx: Math.sin(N.h) * hv, vz: Math.cos(N.h) * hv, vy: Math.sin(N.pitch) * N.v * .6 - TUNE.DROP_V, to, t: 0, T: 9, low: false, c: N.thrown % 4 };
  if (to >= 0) { const H = HOUSES[to], f = fallTo(N, H.my - .4); d.T = f[0]; d.vx = (H.mx - d.p[0]) / f[0]; d.vz = (H.mz - d.p[2]) / f[0]; d.low = N.p[1] - H.my < TUNE.LOW; }
  N.thrown++; N.gap = TUNE.DROP_GAP; N.drops.push(d); N.ev.push({ k: 'drop', to });
}
// one fixed step. c: { x: -1 left..1 right, y: -1 dive..1 climb, drop }
function simStep(N, c, dt) {
  if (N.over) return;
  const T = TUNE;
  N.t += dt; N.gap = Math.max(0, N.gap - dt); N.safe = Math.max(0, N.safe - dt);
  // ---- flying
  let x = clamp(c.x, -1, 1), y = clamp(c.y, -1, 1);
  const r = Math.hypot(N.p[0], N.p[2]); N.edge = sat((r - T.EDGE) / 45);
  const home = wrapA(Math.atan2(-N.p[0], -N.p[2]) - N.h);
  if (N.edge > 0) x = lerp(x, clamp(-home * 1.6, -1, 1), N.edge);          // the wind turns you back towards the village
  N.target = pickTarget(N);
  if (T.YAW_HELP && N.target >= 0 && Math.abs(c.x) < .35 && N.edge <= 0) {  // a small nudge when nearly lined up
    const H = HOUSES[N.target], dx = H.mx - N.p[0], dz = H.mz - N.p[2], d = Math.hypot(dx, dz), a = wrapA(Math.atan2(dx, dz) - N.h);
    if (d < 95 && d > 12 && Math.abs(a) < .3) x += clamp(-a * 4, -1, 1) * T.YAW_HELP * (1 - Math.abs(c.x) / .35);
  }
  N.sx = damp(N.sx, x, T.TURN_EASE, dt);
  N.yr = N.sx * T.TURN * lerp(1.08, .82, sat((N.v - T.VMIN) / (T.VMAX - T.VMIN)));
  N.h = wrapA(N.h - N.yr * dt); N.bank = damp(N.bank, N.sx * .62, 6, dt);
  let pt = y * T.PITCH;
  if (y > 0) pt *= sat((N.v - T.VMIN * .8) / 7);                            // no speed, no climb
  if (N.p[1] > T.CEIL - 14) pt = Math.min(pt, (T.CEIL - N.p[1]) / 14 * .6);
  const clr = N.p[1] - Math.max(groundH(N.p[0], N.p[2]), groundH(N.p[0] + Math.sin(N.h) * N.v * .5, N.p[2] + Math.cos(N.h) * N.v * .5));
  if (clr < 9) pt = Math.max(pt, lerp(.34, -T.PITCH, sat((clr - 2) / 7)));  // pull out before the snow or the sea
  N.pitch = damp(N.pitch, pt, T.PITCH_EASE, dt);
  N.v += (-Math.sin(N.pitch) * T.GRAV - (N.v - T.CRUISE) * T.DRAG) * dt; N.v = clamp(N.v, T.VMIN, T.VMAX); N.top = Math.max(N.top, N.v);
  const f = fwdOf(N); for (let i = 0; i < 3; i++) N.p[i] += f[i] * N.v * dt;
  const S = stormAt(N.sky), W = gustAt(N.t); if (S > .5 && W.k !== N.gustK) { N.gustK = W.k; N.ev.push({ k: 'bolt' }); }
  N.gust = W.g * S; N.gustA = W.a; N.p[0] += Math.sin(W.a) * N.gust * T.GUST * dt; N.p[2] += Math.cos(W.a) * N.gust * T.GUST * dt;
  const g = groundH(N.p[0], N.p[2]) + 1.7; if (N.p[1] < g) { N.p[1] = g; N.pitch = Math.max(N.pitch, .16); }
  // ---- bumps: bounce up, lose some speed and the chain
  if (N.safe <= 0) for (const a of [0, 4]) {
    const b = bumpAt(N.p[0] + f[0] * a, N.p[2] + f[2] * a, N.p[1] - .9);
    if (b > 0) { N.p[1] = Math.max(N.p[1], b + 1.2); N.pitch = .5; N.v = Math.max(T.VMIN + 3, N.v * .68); N.chain = 0; N.safe = 1.3; N.bumps++; N.ev.push({ k: 'bump' }); break; }
  }
  // ---- presents: as many as you like, but a miss ends the chain
  if (c.drop) dropNow(N);
  for (const d of N.drops) {
    d.t += dt; d.vy -= T.FALL * dt; d.p[0] += d.vx * dt; d.p[2] += d.vz * dt; d.p[1] += d.vy * dt;
    if (d.to >= 0) { if (d.t >= d.T) { d.dead = true; deliver(N, d); } }
    else { const s = surfaceAt(d.p[0], d.p[2]); if (d.p[1] <= s || d.t > 6) { d.dead = true; N.miss++; const had = N.chain; N.chain = 0; N.ev.push({ k: 'miss', p: d.p.slice(), sea: s <= 0, had }); } }
  }
  if (N.drops.some(d => d.dead)) N.drops = N.drops.filter(d => !d.dead);
  // ---- the acts, tricks and the chain clock
  N.sky = Math.max(N.sky, Math.min(skyFor(N.count), N.sky + T.SKY_RATE * dt), Math.min(skyCap(N.count), N.sky + dt));
  const act = actOf(N.sky); if (act !== N.act) { N.act = act; N.ev.push({ k: 'act', a: act }); }
  tricks(N, dt);
  if (N.chain > 0) { N.chainT -= dt; if (N.chainT <= 0) { N.ev.push({ k: 'chainEnd', chain: N.chain }); N.chain = 0; } }
  // ---- nothing ends a night but the last house: there is no way to lose
  if (N.count === HOUSES.length && !N.drops.length) N.over = 'win';
}
// a trick: a few points, less if that kind came round lately; it tops up the chain clock too
function trick(N, kind, p) {
  const T = TUNE; if (N.tcd[kind] > 0) return; N.tcd[kind] = T.TRICK_COOL;
  const w = N.tw[kind], f = Math.max(0, 1 - w * T.TRICK_FADE), pts = Math.round(T.TRICK_PTS * f); N.tw[kind] = w + 1;
  N.score += pts; N.tscore += pts; N.tricks[kind]++; N.nt++;
  if (N.chain > 0 && f > 0) N.chainT = Math.min(T.CHAIN_TIME, N.chainT + T.TRICK_CHAIN);
  N.ev.push({ k: 'trick', kind, f, pts, p: p.slice() });
}
function tricks(N, dt) {
  const T = TUNE, p = N.p; for (const k in N.tw) { N.tw[k] = Math.max(0, N.tw[k] - dt / T.TRICK_HEAL); N.tcd[k] = Math.max(0, N.tcd[k] - dt); }
  // the lighthouse beam
  const ib = beamOn(N.sky) && inBeam(p, N.t); if (ib && !N.inBeam) trick(N, 'beam', p); N.inBeam = ib;
  // under a bridge: into the footprint of the arch with the sleigh clear below it
  const br = bridgeAt(p[0], p[2]), under = br && br[2] > .08 && br[2] < .92 && p[1] + 3 < br[0] && p[1] > .6 ? br[3] : -1; if (under >= 0 && N.inBridge < 0) trick(N, 'bridge', p); N.inBridge = under;
  // between two trees: cross the line between them, near the middle, below the garland
  for (let i = 0; i < GATES.length; i++) { const G = GATES[i]; N.gcd[i] = Math.max(0, N.gcd[i] - dt); const dx = p[0] - G.x, dz = p[2] - G.z, s = dx * G.nx + dz * G.nz, a = dx * G.ux + dz * G.uz, was = N.gside[i]; N.gside[i] = s;
    if (was * s < 0 && Math.abs(a) < T.GATE_WIN && Math.abs(was) < 12 && p[1] - G.g < T.GATE_H && p[1] - G.g > 2 && N.gcd[i] <= 0) { N.gcd[i] = 8; trick(N, 'gate', p); } }
  // low over the waves
  const sea = groundH(p[0], p[2]) <= 0 && !br, skim = sea && p[1] < T.SPRAY_H; N.skim = skim; N.spr = skim ? N.spr + dt : Math.max(0, N.spr - dt * 2); if (N.spr >= T.SPRAY_T) { N.spr = 0; trick(N, 'spray', p); }
}
function deliver(N, d) {
  const T = TUNE; N.done[d.to] = true; N.count++; N.chain++; N.chainT = T.CHAIN_TIME; N.best = Math.max(N.best, N.chain); if (d.low) N.low++;
  const m = Math.min(N.chain, T.CHAIN_MAX), pts = 100 * m + (d.low ? 50 : 0); N.score += pts;
  N.ev.push({ k: 'deliver', i: d.to, chain: N.chain, low: d.low, pts });
}
const starsOf = N => N.over !== 'win' ? 0 : N.best >= TUNE.STAR3 ? 3 : N.best >= TUNE.STAR2 ? 2 : 1;
