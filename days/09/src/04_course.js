// =====================================================================================
//  The run: one heightfield function used by the physics and by the mesh alike.
//  y(x, z) = downhill profile (integrated from a gradient that flattens into a table before each
//  kicker and steepens into a landing after it) + banks at the run's edges + rollers + a little
//  snow detail + the kickers themselves. The run meanders by a centre line c(z) and has a half
//  width W(z); "u" is the offset across the run from the centre line (x = c(z) + u).
//  DOM-free: tools/test.mjs loads this in Node.
// =====================================================================================
// the start gate sits at z 105: the run above it is only scenery behind the start (the Warm-Up Ridge used to
// begin at the very top, and was a long empty glide before the first kicker)
const RUN = { z0: 15, start: 105, finish: 1772, stop: 1852, end: 1990, bigLip: 1640 };
// kickers: lip z, offset u, lip height H (m), lip angle a (deg), width w, knuckle distance kn after the lip,
// landing length ld and landing gradient gl. A kicker without kn shares its neighbour's table and landing.
const KICKERS = [
  // Warm-Up Ridge: a small one to learn on, a pair to pick from, then one a little bigger
  { z: 165, u: 0, H: 0.9, a: 19, w: 9, kn: 9, ld: 18, gl: 0.42 },
  { z: 232, u: -10, H: 1.1, a: 21, w: 7.5, kn: 11, ld: 22, gl: 0.45 },
  { z: 232, u: 10, H: 1.1, a: 21, w: 7.5 },
  { z: 300, u: 0, H: 1.3, a: 22, w: 8, kn: 12, ld: 22, gl: 0.46 },
  // Kicker Garden
  { z: 450, u: -7, H: 1.3, a: 22, w: 8, kn: 12, ld: 22, gl: 0.48 },
  { z: 514, u: 5, H: 1.5, a: 24, w: 8, kn: 14, ld: 24, gl: 0.5 },
  { z: 578, u: -3, H: 1.8, a: 26, w: 9, kn: 16, ld: 26, gl: 0.52 },
  { z: 668, u: -13, H: 1.5, a: 24, w: 7.5, kn: 13, ld: 24, gl: 0.5 },
  { z: 668, u: 13, H: 1.5, a: 24, w: 7.5 },
  { z: 736, u: 0, H: 2.0, a: 27, w: 9, kn: 17, ld: 28, gl: 0.55 },
  // Pine Glade: a line of kickers through clearings in the trees, close enough to chain, alternating sides
  { z: 845, u: -6, H: 1.6, a: 24, w: 8, kn: 14, ld: 24, gl: 0.5 },
  { z: 940, u: 6, H: 1.7, a: 25, w: 8, kn: 15, ld: 25, gl: 0.5 },
  { z: 1035, u: -5, H: 1.8, a: 25, w: 8, kn: 15, ld: 26, gl: 0.52 },
  { z: 1130, u: 4, H: 1.9, a: 26, w: 8.5, kn: 16, ld: 27, gl: 0.55 },
  // The Chute
  { z: 1250, u: -6, H: 2.0, a: 25, w: 9, kn: 18, ld: 30, gl: 0.6 },
  { z: 1345, u: 6, H: 2.2, a: 26, w: 9, kn: 19, ld: 30, gl: 0.6 },
  { z: 1440, u: 0, H: 1.7, a: 22, w: 10, kn: 17, ld: 30, gl: 0.55 },
  { z: 1640, u: 0, H: 3.6, a: 33, w: 13, kn: 20, ld: 44, gl: 0.72, big: true },
];
for (const k of KICKERS) { k.len = 2 * k.H / Math.tan(k.a * DEG); k.back = Math.max(1.0, k.H * 0.8); k.z0 = k.z - k.len; }
const BIG = KICKERS.find(k => k.big);
const ROLLERS = [
  // (none in the Pine Glade: its kickers' tables and landings fill it)
  { z0: 352, n: 2, lam: 20, A: 0.7 }, { z0: 1500, n: 3, lam: 22, A: 0.6 },
];
const SECTIONS = [
  { id: 'top', z: -1e9, k: '', name: 'The Summit' },
  { id: 'ridge', z: 110, k: 'Section 1', name: 'Warm-Up Ridge' },
  { id: 'garden', z: 405, k: 'Section 2', name: 'Kicker Garden' },
  { id: 'glade', z: 782, k: 'Section 3', name: 'Pine Glade' },
  { id: 'chute', z: 1165, k: 'Section 4', name: 'The Chute' },
  { id: 'lodge', z: 1492, k: 'Last section', name: 'Lodge Run' },
];
const sectionAt = z => { let s = SECTIONS[0]; for (const S of SECTIONS) if (z >= S.z) s = S; return s; };

// piecewise smooth keyframes [z, value]
function keyed(K, z) {
  if (z <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (z <= K[i][0]) { const a = K[i - 1], b = K[i]; return lerp(a[1], b[1], sstep(a[0], b[0], z)); }
  return K[K.length - 1][1];
}
const GRAD_K = [[-200, 0.05], [60, 0.06], [95, 0.15], [125, 0.22], [380, 0.24], [420, 0.22], [760, 0.22], [800, 0.24], [1140, 0.25], [1185, 0.37], [1470, 0.37], [1500, 0.3], [1600, 0.32], [1700, 0.12], [1760, 0.07], [1800, 0.02], [2200, 0.01]];
const WIDTH_K = [[0, 26], [100, 33], [400, 38], [760, 36], [805, 24], [1140, 24], [1185, 29], [1480, 30], [1570, 44], [2200, 60]];
const halfW = z => keyed(WIDTH_K, z);
function gradAt(z) {
  let g = keyed(GRAD_K, z);
  for (const k of KICKERS) {
    if (!k.kn) continue;
    const kn = k.z + k.kn;
    const wT = sstep(k.z - 34, k.z - 24, z) * (1 - sstep(kn - 2, kn + 3, z));
    const wL = sstep(kn - 2, kn + 3, z) * (1 - sstep(kn + k.ld - 5, kn + k.ld + 3, z));
    if (wT > 0) g = lerp(g, 0.12, wT);
    if (wL > 0) g = lerp(g, k.gl, wL);
  }
  return g;
}
// the profile: integrate the gradient once into a table (0.5 m steps); y = 0 at z = 0
const PROF = (() => {
  const step = 0.5, z0 = -220, n = Math.ceil((2240 - z0) / step) + 1, Y = new Float32Array(n);
  let y = 0; Y[0] = 0;
  for (let i = 1; i < n; i++) { const z = z0 + (i - 0.5) * step; y -= gradAt(z) * step; Y[i] = y; }
  const off = Y[Math.round((0 - z0) / step)]; for (let i = 0; i < n; i++) Y[i] -= off;
  return { z0, step, Y, n };
})();
function profY(z) {
  const f = (z - PROF.z0) / PROF.step, i = clamp(Math.floor(f), 0, PROF.n - 2), t = f - i;
  return PROF.Y[i] + (PROF.Y[i + 1] - PROF.Y[i]) * t;
}
// the centre line meanders, then runs straight into the lodge area
const MEANDER = z => 22 * Math.sin(z / 170 + 0.4) + 9 * Math.sin(z / 67 + 2.1);
const CL_END = MEANDER(1480);
const clX = z => { const s = sstep(1480, 1600, z); return MEANDER(z) * (1 - s) + CL_END * s; };
function bankH(d, z) {
  if (d <= 0) return 0;
  const k = 1 + 0.6 * sstep(1170, 1200, z) * (1 - sstep(1470, 1500, z)) - 0.45 * sstep(1560, 1640, z);   // the chute's walls are steeper, the lodge's softer
  const a = 0.045 * k;
  return d < 14 ? a * d * d : a * 196 + a * 28 * (d - 14) * (1 - sat((d - 14) / 60) * 0.55) + 0.0011 * (d - 14) * (d - 14);
}
function rollerH(z) {
  for (const r of ROLLERS) { const e = r.z0 + r.n * r.lam; if (z > r.z0 && z < e) return r.A * 0.5 * (1 - Math.cos(TAU * (z - r.z0) / r.lam)); }
  return 0;
}
// the kicker's height above the snow at offset `along` from its ramp start and `across` from its centre
function kickerH(k, along, across) {
  const hw = k.w / 2, a = Math.abs(across);
  if (a > hw + 1.2 || along < 0 || along > k.len + k.back) return 0;
  let h = along <= k.len ? k.H * (along / k.len) * (along / k.len) : k.H * (1 - (along - k.len) / k.back);
  if (a > hw - 0.2) h *= 1 - sstep(hw - 0.2, hw + 1.2, a);
  return h;
}
// the snow without kickers
function snowH(x, z) {
  const c = clX(z), u = x - c, d = Math.abs(u) - halfW(z);
  let y = profY(z) + bankH(d, z) + rollerH(z) + 0.05 * vnoise(x / 6, z / 6);
  if (d > 0) y += 0.8 * vnoise(x / 13 + 40, z / 13) * sat(d / 14) + 3 * vnoise(x / 47, z / 47) * sat((d - 10) / 30);
  return y;
}
function kickerAt(x, z) {
  for (let i = 0; i < KICKERS.length; i++) {
    const k = KICKERS[i]; if (z < k.z0 - 0.1) break; if (z > k.z + k.back + 0.1) continue;
    const across = x - clX(z) - k.u; if (Math.abs(across) < k.w / 2 + 1.2) return k;
  }
  return null;
}
function groundH(x, z) {
  let y = snowH(x, z);
  const k = kickerAt(x, z);
  if (k) y += kickerH(k, z - k.z0, x - clX(z) - k.u);
  return y;
}
// the snow's normal; one-sided across a kicker's lip, so the ramp never feels its back face (or the reverse)
function groundN(x, z) {
  const e = 0.2; let z0 = z - e, z1 = z + e;
  const k = kickerAt(x, z);
  if (k) { const a = z - k.z0; if (a <= k.len && a > k.len - e) z1 = z; else if (a > k.len && a < k.len + e) z0 = z; }
  const hx = groundH(x + e, z) - groundH(x - e, z), hz = (groundH(x, z1) - groundH(x, z0)) * (2 * e) / (z1 - z0);
  return V.norm([-hx, 2 * e, -hz]);
}
// downhill direction (horizontal unit vector) of the run at z
function runDir(z) { const dx = clX(z + 2) - clX(z - 2); const l = Math.hypot(dx, 4); return [dx / l, 0, 4 / l]; }

// ---- things on the mountain (placed once, the same every run)
const TREES = [], ROCKS = [], POLES = [], CROWD = [];
const BUCKET = 10, TREE_B = [];
function placeThings() {
  if (TREES.length) return;
  const avoidKicker = (z, u) => KICKERS.some(k => z > k.z0 - 30 && z < k.z + (k.kn || 14) + (k.ld || 22) * 0.7 && Math.abs(u - k.u) < k.w / 2 + 3.5);
  // the glade's line: a lane clear of trees from each landing to the next kicker's ramp
  const GK = KICKERS.filter(k => k.z > 782 && k.z < 1165);
  const lineU = z => { for (let i = 0; i + 1 < GK.length; i++) { const a = GK[i], b = GK[i + 1]; if (z >= a.z && z <= b.z) return lerp(a.u, b.u, sstep(a.z + a.kn + 6, b.z0 - 12, z)); } return null; };
  // the forest on both banks
  for (let z = RUN.z0 + 2; z < RUN.end; z += 5.5) {
    const W = halfW(z);
    for (const s of [-1, 1]) {
      const near = 1 + Math.floor(wr(0, 2.4));
      for (let i = 0; i < near; i++) { const d = wr(6, 28); if (z > 1620 && z < 1860 && d < 16) continue; TREES.push({ x: clX(z) + s * (W + d), z: z + wr(-2.5, 2.5), s: wr(0.85, 1.6), far: false }); }
      for (let i = 0; i < 2; i++) TREES.push({ x: clX(z) + s * (W + wr(28, 110)), z: z + wr(-3, 3), s: wr(1.0, 2.0), far: true });
    }
  }
  // the Pine Glade: groves inside the run, leaving lanes between them
  for (let z = 795; z < 1155; z += 9) {
    const W = halfW(z), n = 3;
    for (let i = 0; i < n; i++) {
      const u = wr(-W + 3, W - 3), zz = z + wr(-4, 4);
      if (avoidKicker(zz, u)) continue;
      const lu = lineU(zz); if (lu !== null && Math.abs(u - lu) < 4.5) continue;
      if (TREES.some(t => !t.far && Math.hypot(t.x - clX(zz) - u, t.z - zz) < 7.5)) continue;
      TREES.push({ x: clX(zz) + u, z: zz, s: wr(0.9, 1.3), far: false, glade: true });
    }
  }
  // rocks: decoration on the banks, a few hazards in the glade and at the chute's edges
  for (let z = RUN.start + 20; z < 1700; z += wr(30, 60)) { const W = halfW(z), s = wrnd() < 0.5 ? -1 : 1; ROCKS.push({ x: clX(z) + s * (W + wr(2, 14)), z, r: wr(0.8, 2.2) }); }
  for (const [z, u, r] of [[893, -13, 1.0], [1012, 11, 1.1], [1085, 11, 0.9], [1210, -20, 1.2], [1300, 22, 1.0], [1395, -21, 1.1]]) ROCKS.push({ x: clX(z) + u, z, r });
  // marker poles along both edges
  for (let z = RUN.start; z < RUN.finish - 20; z += 16) for (const s of [-1, 1]) POLES.push({ x: clX(z) + s * (halfW(z) + 0.8), z });
  // the crowd by the Big One's landing and the finish, behind the fences
  for (let z = 1690; z < 1800; z += 4.2) for (const s of [-1, 1]) {
    const n = 1 + (wrnd() < 0.55 ? 1 : 0);
    for (let i = 0; i < n; i++) CROWD.push({ x: clX(z) + s * (FENCE_U + 1.3 + i * 1.2 + wr(0, 0.5)), z: z + wr(-1, 1), col: ['red', 'blue', 'green', 'purple', 'orange', 'teal'][Math.floor(wr(0, 6))], ph: wr(0, TAU), side: s, kid: wrnd() < 0.3 });
  }
  for (const t of TREES) { if (t.far) continue; const b = Math.floor((t.z - RUN.z0) / BUCKET); (TREE_B[b] ||= []).push(t); }
  for (const r of ROCKS) { const b = Math.floor((r.z - RUN.z0) / BUCKET); (TREE_B[b] ||= []).push({ x: r.x, z: r.z, s: 0, rock: r.r }); }
}
const FENCE_U = 14, FENCE_Z0 = 1688, FENCE_Z1 = 1800;
// a tree or rock within reach of (x, z)? returns it (with its blocking radius) or null
function obstacleAt(x, z, rad) {
  const b = Math.floor((z - RUN.z0) / BUCKET);
  for (let i = b - 1; i <= b + 1; i++) { const L = TREE_B[i]; if (!L) continue;
    for (const t of L) { const r = t.rock ? t.rock * 0.85 : 0.55 * t.s; if (Math.hypot(t.x - x, t.z - z) < r + rad) return { t, r }; } }
  return null;
}
