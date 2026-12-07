// =====================================================================================
//  The world: one Christmas Eve route around the North Pole village, as a camera rail.
//  Out of the toy workshop's hangar doors, across the yard, through the gingerbread woods,
//  down the village street past the square and its great tree, then up through the storm
//  to Krampus's ice crag above the square. Everything here is static and built once.
// =====================================================================================
const RAIL_PTS = [
  [0, 6, -250], [0, 7, -224], [0, 9, -198], [2, 9, -172], [14, 8, -146], [40, 8, -124], [70, 7, -108], [92, 6, -84],
  [100, 6, -52], [100, 6, -18], [96, 6, 14], [84, 7, 42], [62, 8, 58], [36, 9, 64], [12, 10, 62], [-14, 10, 56],
  [-38, 10, 42], [-56, 11, 18], [-64, 13, -10], [-62, 22, -38], [-42, 40, -62], [-8, 58, -72], [28, 74, -56],
  [50, 88, -22], [46, 98, 16], [26, 104, 46], [0, 107, 58],
];
const BOSS = { c: [0, 100, 24], r: 34, h: 7 };          // ice crag top centre; camera orbit radius and height above it
const SQUARE = [-6, 0, 22];                               // the village square and its great tree
const WORKSHOP = { z0: -270, z1: -226, w: 52, h: 17, door: 18, doorH: 13 };

// ---- rail: Catmull-Rom through the points, resampled by arc length
const RAIL = { pts: [], s: [], len: 0, ctrlS: [] };
(function buildRail() {
  const P = RAIL_PTS, N = 48;
  const cr = (p0, p1, p2, p3, t) => { const t2 = t * t, t3 = t2 * t; return [0, 1, 2].map(i => 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3)); };
  let s = 0, prev = null;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < N; k++) {
      const p = cr(p0, p1, p2, p3, k / N);
      if (prev) s += V.dist(p, prev);
      if (k === 0) RAIL.ctrlS[i] = s;
      RAIL.pts.push(p); RAIL.s.push(s); prev = p;
    }
  }
  const last = P[P.length - 1]; s += V.dist(last, prev); RAIL.pts.push(last.slice()); RAIL.s.push(s); RAIL.ctrlS[P.length - 1] = s; RAIL.len = s;
})();
function railAt(s) {
  s = clamp(s, 0, RAIL.len);
  const S = RAIL.s; let lo = 0, hi = S.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
  const t = (s - S[lo]) / ((S[hi] - S[lo]) || 1);
  return V.lerp(RAIL.pts[lo], RAIL.pts[hi], t);
}
function railTan(s) { return V.norm(V.sub(railAt(s + 2), railAt(s - 2))); }
// a rail-relative point: fwd metres ahead along the tangent at s, side metres to the right, at height y (null = ground)
function railFrame(s) { const p = railAt(s), t = railTan(s), f = V.norm([t[0], 0, t[2]]), r = [-f[2], 0, f[0]]; return { p, t, f, r }; }
function railPt(s, fwd, side, y = 0) { const F = railFrame(s); return [F.p[0] + F.f[0] * fwd + F.r[0] * side, y, F.p[2] + F.f[2] * fwd + F.r[2] * side]; }
const sAt = (i, off = 0) => RAIL.ctrlS[i] + off;
// distance (xz) from a point to the low part of the rail, for keeping the street clear
const LOW_END = 19;
function railDist2D(x, z) {
  let best = 1e9; const end = RAIL.ctrlS[LOW_END];
  for (let i = 0; i < RAIL.pts.length && RAIL.s[i] <= end; i += 2) { const p = RAIL.pts[i], d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < best) best = d; }
  return Math.sqrt(best);
}

// ---- sections: names and checkpoints
const SECTIONS = [
  { id: 'yard', k: 'Stage 1', name: 'The Workshop Yard', s: 0 },
  { id: 'woods', k: 'Stage 2', name: 'Gingerbread Woods', s: sAt(5) },
  { id: 'square', k: 'Stage 3', name: 'Snowman Square', s: sAt(11, 10) },
  { id: 'storm', k: 'Stage 4', name: 'Into the Storm', s: sAt(18, 6) },
  { id: 'boss', k: 'Final stage', name: 'Krampus', s: RAIL.len },
];

// ---- static geometry
const BULBS = [];       // x y z seed size
const PROP_DEFS = [];   // { type, p, ry, v }
const CLOUDS = [];      // storm puffs: x y z size shade
const LAMPS = [];
const HOUSES = [];   // x z footprint radius (for tests)
const TREES = [];
function bulb(p, size = 0.3) { BULBS.push(p[0], p[1], p[2], wrnd(), size); }
function bulbLine(a, b, n, size) { for (let i = 0; i <= n; i++) bulb(V.lerp(a, b, i / n), size); }
function bulbSag(a, b, n, sag, size) { for (let i = 0; i <= n; i++) { const t = i / n, p = V.lerp(a, b, t); p[1] -= sag * 4 * t * (1 - t); bulb(p, size); } }

function pine(b, x, z, s, lit) {
  const g = wr(0, 1), dark = g < 0.5 ? C.pine : C.pineD;
  TREES.push([x, z, 3 * s]);
  b.at(x, 0, z, wr(0, TAU), 0, 0, () => {
    b.push().sc(s);
    b.col('woodD').cyl(0.35, 0.28, 1.6, 5);
    const tiers = [[3.0, 1.1, 3.4], [2.35, 2.9, 3.0], [1.65, 4.5, 2.7]];
    tiers.forEach(([r, y, h], i) => {
      b.col(dark).at(0, y, 0, i * 0.4, 0, 0, () => b.cyl(r, 0, h, 7));
      b.col('snow').at(0, y + h * 0.42, 0, i * 0.4, 0, 0, () => b.cyl(r * 0.6, 0, h * 0.58, 7));
    });
    b.pop();
  });
  if (lit) for (let i = 0; i < 18; i++) { const t = i / 18, a = t * TAU * 2.5 + x, r = (3.0 - t * 2.4) * s * 0.92, y = (1.4 + t * 5.2) * s; bulb([x + Math.cos(a) * r, y, z + Math.sin(a) * r], 0.26); }
}
const WALLS = ['red', 'cream', 'teal', 'mustard', 'blue', '#7a3a7a', 'green', '#e8e0f0'];
// a cottage facing +z in its own frame, with lit windows and a gable of bulbs
function house(b, x, z, ry, big = 1) {
  const w = wr(7, 10) * big, h = wr(4.2, 6) * big, d = wr(7, 10) * big, rh = wr(2.6, 4.2) * big, wall = WALLS[Math.floor(wr(0, WALLS.length))];
  HOUSES.push([x, z, Math.hypot(w, d) / 2 + 0.8]);
  b.at(x, 0, z, ry, 0, 0, () => {
    b.col(wall).at(0, h / 2, 0, 0, 0, 0, () => b.box(w, h, d));
    b.col('snow').at(0, h, 0, 0, 0, 0, () => b.roof(w, rh, d + 1, 0.8));
    b.col('#5a2a2a').at(0, h - 0.05, 0, 0, 0, 0, () => b.box(w + 1.7, 0.25, d + 1.1));
    b.col('#6a3a30').at(w * 0.25, h + rh * 0.6, -d * 0.2, 0, 0, 0, () => b.box(1, rh + 0.6, 1));
    b.col('woodD').at(0, 1.2, d / 2 + 0.05, 0, 0, 0, () => b.box(1.3, 2.4, 0.15));
    b.col('window', 1.3);
    for (const s of [-1, 1]) b.at(s * w * 0.3, h * 0.55, d / 2 + 0.06, 0, 0, 0, () => b.box(1.1, 1.2, 0.1));
    for (const s of [-1, 1]) b.at(s * (w / 2 + 0.06), h * 0.55, 0, 0, 0, 0, () => b.box(0.1, 1.2, 1.4));
    b.col('greenD').at(0, 2.9, d / 2 + 0.2, 0, PI / 2, 0, () => b.torus(0.45, 0.14, 10, 4));
  });
  // bulbs along the front gable and the eaves
  const c = Math.cos(ry), s = Math.sin(ry), W = (lx, ly, lz) => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  const fz = d / 2 + 0.6, ex = w / 2 + 0.8;
  bulbLine(W(-ex, h, fz), W(0, h + rh, fz), 7, 0.3); bulbLine(W(0, h + rh, fz), W(ex, h, fz), 7, 0.3);
  bulbSag(W(-ex, h, fz), W(-ex, h, -fz), 9, 0.25, 0.26); bulbSag(W(ex, h, fz), W(ex, h, -fz), 9, 0.25, 0.26);
}
function lamppost(b, p, ry, hang) {
  b.at(p[0], 0, p[2], ry, 0, 0, () => {
    b.col('#24203a').cyl(0.16, 0.12, 5.2, 6);
    b.at(0, 5.1, 0.7, 0, 0, 0, () => b.box(0.12, 0.12, 1.6));
    b.col('window', 0.65).at(0, 4.5, 1.4, 0, 0, 0, () => b.box(0.4, 0.5, 0.4));
    b.col('#24203a').at(0, 4.8, 1.4, 0, 0, 0, () => b.cyl(0.32, 0, 0.3, 4, PI / 4));
  });
  LAMPS.push(p);
  if (hang) { const c = Math.cos(ry), s = Math.sin(ry), q = [p[0] + 1.4 * s - 0.6 * s, 4.45, p[2] + 1.4 * c - 0.6 * c]; PROP_DEFS.push({ type: hang, p: q, ry, v: Math.floor(wr(0, 6)) }); }
}

function buildWorld() {
  const b = new MB();
  // ground: a big snowfield, flat where we fly, rolling hills beyond
  {
    const N = 44, size = 36, off = -N * size / 2;
    const hgt = (x, z) => { const d = Math.hypot(x - 10, z + 60); const k = sstep(260, 420, d); return k * (18 * (Math.sin(x * 0.011) * Math.cos(z * 0.013) + 0.6) + 9 * Math.sin(x * 0.03 + z * 0.021)); };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x0 = off + i * size, z0 = off + j * size, x1 = x0 + size, z1 = z0 + size;
      const sh = 0.975 + 0.025 * Math.sin(i * 0.37) * Math.cos(j * 0.29);
      b.col([C.snow[0] * sh, C.snow[1] * sh, C.snow[2] * (0.98 + 0.02 * sh)]);
      b.quad([x0, hgt(x0, z1), z1], [x1, hgt(x1, z1), z1], [x1, hgt(x1, z0), z0], [x0, hgt(x0, z0), z0]);
    }
  }
  // far mountains
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * TAU + wr(-0.05, 0.05), r = wr(560, 700), hh = wr(70, 170), rad = hh * wr(0.9, 1.4), x = Math.cos(a) * r, z = Math.sin(a) * r - 40;
    b.col('#3a3a64').at(x, -2, z, wr(0, TAU), 0, 0, () => b.cyl(rad, 0, hh, 6));
    b.col('snow').at(x, -2 + hh * 0.55, z, wr(0, TAU), 0, 0, () => b.cyl(rad * 0.47, 0, hh * 0.47, 6));
  }
  // road under the low rail
  {
    const end = RAIL.ctrlS[LOW_END], step = 4;
    b.col('road');
    for (let s = 0; s < end; s += step) {
      const A = railFrame(s), B = railFrame(Math.min(end, s + step)), w = 4.2;
      const a0 = [A.p[0] - A.r[0] * w, 0.04, A.p[2] - A.r[2] * w], a1 = [A.p[0] + A.r[0] * w, 0.04, A.p[2] + A.r[2] * w];
      const b0 = [B.p[0] - B.r[0] * w, 0.04, B.p[2] - B.r[2] * w], b1 = [B.p[0] + B.r[0] * w, 0.04, B.p[2] + B.r[2] * w];
      b.quad(a0, a1, b1, b0);
    }
  }
  // the square: cobbles, the great tree, the striped North Pole
  {
    const [qx, , qz] = SQUARE;
    b.col('cobble').at(qx, 0.06, qz, 0, 0, 0, () => b.cyl(24, 24, 0.02, 20));
    b.col('woodD').at(qx, 0, qz, 0, 0, 0, () => b.cyl(1.0, 0.8, 3, 7));
    const tiers = [[8.5, 2.2, 6], [7.0, 5.6, 5.6], [5.6, 8.8, 5.2], [4.2, 11.8, 4.8], [2.8, 14.6, 4.4], [1.6, 17.2, 3.6]];
    for (const [r, y, h] of tiers) { b.col('pine').at(qx, y, qz, y, 0, 0, () => b.cyl(r, 0, h, 9)); b.col('snow').at(qx, y + h * 0.5, qz, y, 0, 0, () => b.cyl(r * 0.5, 0, h * 0.5, 9)); }
    for (let i = 0; i < 300; i++) { const t = i / 300, a = t * TAU * 7, r = (8.2 - t * 7.1), y = 2.6 + t * 17.5; bulb([qx + Math.cos(a) * r, y, qz + Math.sin(a) * r], 0.42); }
    const px = qx + 13, pz = qz + 6;
    for (let i = 0; i < 10; i++) b.col(i % 2 ? 'white' : 'red').at(px, i * 0.7, pz, i * 0.3, 0, 0, () => b.cyl(0.42, 0.42, 0.7, 8));
    b.col('gold', 0.5).at(px, 7.6, pz, 0, 0, 0, () => b.sph(0.8, 0.8, 0.8, 8, 5));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; lampSmall(b, [qx + Math.cos(a) * 25, 0, qz + Math.sin(a) * 25]); }
  }
  // the toy workshop: a long red hall with a hangar door facing the yard
  {
    const W = WORKSHOP, zc = (W.z0 + W.z1) / 2, d = W.z1 - W.z0;
    const side = (W.w - W.door) / 2;
    b.col('red');
    for (const s of [-1, 1]) b.at(s * (W.door / 2 + side / 2), W.h / 2, W.z1 - 0.6, 0, 0, 0, () => b.box(side, W.h, 1.2));
    b.at(0, W.doorH + (W.h - W.doorH) / 2, W.z1 - 0.6, 0, 0, 0, () => b.box(W.door, W.h - W.doorH, 1.2));
    b.at(0, W.h / 2, W.z0 + 0.6, 0, 0, 0, () => b.box(W.w, W.h, 1.2));
    for (const s of [-1, 1]) b.at(s * (W.w / 2 - 0.6), W.h / 2, zc, 0, 0, 0, () => b.box(1.2, W.h, d));
    b.col('white');
    b.at(0, W.doorH + 0.4, W.z1 + 0.05, 0, 0, 0, () => b.box(W.door + 2, 0.8, 0.3));
    for (const s of [-1, 1]) b.at(s * (W.door / 2 + 0.4), W.doorH / 2, W.z1 + 0.05, 0, 0, 0, () => b.box(0.8, W.doorH, 0.3));
    b.col('snow').at(0, W.h, zc, PI / 2, 0, 0, () => b.roof(d, 9, W.w + 2, 1.5));
    b.col('#4a1418').at(0, W.h - 0.1, zc, 0, 0, 0, () => b.box(W.w + 3, 0.35, d + 3));
    b.col('#7a2a20').at(-12, W.h + 7, zc + 6, 0, 0, 0, () => b.box(2.4, 8, 2.4));
    b.col('#3a2a2a').at(0, 0.03, zc, 0, 0, 0, () => b.box(W.w - 2, 0.06, d - 2));
    b.col('window', 1.4);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.at(s * (W.door / 2 + 3 + i * 5.2), 8, W.z1 + 0.05, 0, 0, 0, () => b.box(3, 4, 0.2));
    // inside: warm lamps and shelves of toys
    for (let i = 0; i < 4; i++) b.col('window', 2).at(0, W.h - 2, W.z0 + 6 + i * 10, 0, 0, 0, () => b.box(3, 0.6, 3));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      b.col('wood').at(s * 18, 3, W.z0 + 6 + i * 10, 0, 0, 0, () => b.box(6, 6, 3));
      for (let k = 0; k < 3; k++) b.col(GIFT_COLS[(i + k) % 5][0], 0.2).at(s * 18 - 2 + k * 2, 6.6, W.z0 + 6 + i * 10, k, 0, 0, () => b.box(1.4, 1.2, 1.4));
    }
    bulbLine([-W.w / 2 - 1, W.h, W.z1 + 1.6], [0, W.h + 9, W.z1 + 1.6], 18, 0.42); bulbLine([0, W.h + 9, W.z1 + 1.6], [W.w / 2 + 1, W.h, W.z1 + 1.6], 18, 0.42);
    bulbLine([-W.door / 2 - 1, W.doorH + 1, W.z1 + 0.5], [W.door / 2 + 1, W.doorH + 1, W.z1 + 0.5], 16, 0.34);
  }
  // the yard: toy sheds, candy poles, fences
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const z = -205 + i * 24, x = s * wr(17, 21);
    house(b, x, z, s > 0 ? -PI / 2 : PI / 2, 0.85);
  }
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {
    const z = -214 + i * 10, x = s * 9.5;
    for (let k = 0; k < 6; k++) b.col(k % 2 ? 'white' : 'red').at(x, k * 0.5, z, k * 0.4, 0, 0, () => b.cyl(0.16, 0.16, 0.5, 6));
    b.col('red').at(x, 3.0, z, 0, 0, 0, () => b.sph(0.22, 0.22, 0.22, 6, 4));
  }
  // lampposts along the low rail; hanging ornaments and bells in the yard and the village
  {
    const end = RAIL.ctrlS[LOW_END - 1];
    let side = 1;
    for (let s = 30; s < end; s += 17) {
      const F = railFrame(s); side = -side;
      const p = [F.p[0] + F.r[0] * 6.4 * side, 0, F.p[2] + F.r[2] * 6.4 * side];
      if (Math.hypot(p[0] - SQUARE[0], p[2] - SQUARE[2]) < 27) continue;
      const ry = Math.atan2(-F.r[0] * side, -F.r[2] * side);
      const zone = s < sAt(4) || s > sAt(11);
      const r = wr(0, 1), hang = zone ? (r < 0.55 ? 'orn' : r < 0.8 ? 'bell' : null) : (r < 0.25 ? 'orn' : null);
      lamppost(b, p, ry, hang);
      // a swag of bulbs over the street to the next post on the other side
      if (zone && wr(0, 1) < 0.6) { const G = railFrame(s + 17), q = [G.p[0] - G.r[0] * 6.4 * side, 5.3, G.p[2] - G.r[2] * 6.4 * side]; bulbSag([p[0], 5.3, p[2]], q, 16, 1.4, 0.3); }
    }
  }
  // the gingerbread woods, and pines everywhere else
  {
    let n = 0;
    for (let i = 0; i < 2400 && n < 520; i++) {
      const x = wr(-330, 330), z = wr(-360, 300);
      const dr = railDist2D(x, z);
      const inVillage = Math.hypot(x - SQUARE[0], z - SQUARE[2]) < 95 && x < 70;
      const inYard = Math.abs(x) < 34 && z > -275 && z < -130;
      if (dr < 9 || inYard) continue;
      const woods = x > 50 && z > -120 && z < 50;
      if (inVillage && wr(0, 1) < 0.85) continue;
      if (!woods && dr < 40 && wr(0, 1) < 0.5) continue;
      if (woods && wr(0, 1) < 0.15 && false) continue;
      pine(b, x, z, wr(0.8, 1.6) * (woods ? 1.2 : 1), (woods && dr < 30 && wr(0, 1) < 0.35));
      n++;
    }
    // a denser wood edge right along the woods road
    for (let s = sAt(6); s < sAt(11); s += 5) for (const side of [-1, 1]) {
      if (wr(0, 1) < 0.25) continue;
      const q = railPt(s, wr(-2, 2), side * wr(10, 16));
      pine(b, q[0], q[2], wr(0.9, 1.4), wr(0, 1) < 0.25);
    }
  }
  // the village: cottages along the street, a ring round the square, a few behind
  {
    for (let s = sAt(11, -6); s < sAt(18, 6); s += 13) for (const side of [-1, 1]) {
      const off = wr(15, 19), F = railFrame(s), x = F.p[0] + F.r[0] * off * side, z = F.p[2] + F.r[2] * off * side;
      if (Math.hypot(x - SQUARE[0], z - SQUARE[2]) < 34 || railDist2D(x, z) < 13.5) continue;
      house(b, x, z, Math.atan2(-F.r[0] * side, -F.r[2] * side));
    }
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU, x = SQUARE[0] + Math.cos(a) * 40, z = SQUARE[2] + Math.sin(a) * 40;
      if (railDist2D(x, z) < 14) continue;
      house(b, x, z, Math.atan2(SQUARE[0] - x, SQUARE[2] - z), 1.1);
    }
    for (let i = 0; i < 60; i++) {
      const a = wr(0, TAU), r = wr(52, 110), x = SQUARE[0] + Math.cos(a) * r, z = SQUARE[2] + Math.sin(a) * r;
      if (railDist2D(x, z) < 15 || x > 75) continue;
      house(b, x, z, wr(0, TAU), wr(0.8, 1.1));
    }
  }
  // Krampus's ice crag above the square
  {
    const [cx, cy, cz] = BOSS.c;
    b.col('rock').at(cx, cy - 26, cz, 0.3, 0, 0, () => b.cyl(2, 13, 25.5, 9));
    b.col('ice', 0.15).at(cx, cy - 1.2, cz, 0, 0, 0, () => b.cyl(13.5, 12.5, 1.2, 9));
    b.col('snow').at(cx, cy - 0.1, cz, 0.2, 0, 0, () => b.cyl(12.6, 11.5, 0.3, 9));
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + 0.2; b.col('ice', 0.3).at(cx + Math.cos(a) * 12, cy - 1.2, cz + Math.sin(a) * 12, 0, PI, 0, () => b.cyl(wr(0.6, 1.2), 0, wr(2, 6), 5)); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.7; b.col('rock').at(cx + Math.cos(a) * 9, cy, cz + Math.sin(a) * 9, a, 0, 0, () => b.box(2.4, wr(1.5, 3), 2.2, 0.6, 0.6)); }
  }
  // storm clouds: a tube round the climb, a lid over the village
  for (let s = sAt(18); s < RAIL.len; s += 3) {
    const F = railFrame(s);
    for (let k = 0; k < 2; k++) {
      const a = wr(0, TAU), r = wr(14, 55), up = [0, 1, 0], side = F.r;
      const q = [F.p[0] + side[0] * Math.cos(a) * r, F.p[1] + Math.sin(a) * r * 0.6, F.p[2] + side[2] * Math.cos(a) * r];
      if (V.dist(q, BOSS.c) < 60) continue;
      CLOUDS.push([q[0], q[1], q[2], wr(9, 20), wr(0.6, 1)]);
    }
  }
  for (let i = 0; i < 140; i++) { const a = wr(0, TAU), r = Math.sqrt(wr(0, 1)) * 190; CLOUDS.push([BOSS.c[0] + Math.cos(a) * r, wr(64, 80), BOSS.c[2] + Math.sin(a) * r, wr(24, 40), wr(0.5, 0.9)]); }
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, r = wr(85, 130); CLOUDS.push([BOSS.c[0] + Math.cos(a) * r, BOSS.c[1] + wr(-15, 30), BOSS.c[2] + Math.sin(a) * r, wr(22, 38), wr(0.6, 1)]); }
  return b.done();
}
function lampSmall(b, p) { b.at(p[0], 0, p[2], 0, 0, 0, () => { b.col('#24203a').cyl(0.12, 0.1, 3.6, 6); b.col('window', 0.65).at(0, 3.6, 0, 0, 0, 0, () => b.box(0.45, 0.55, 0.45)); }); }

// props placed by the level (on top of the lamppost hangings): gifts, crates and swags of corrupted lights
function addProps() {
  const add = (type, s, fwd, side, y = 0, v) => { const F = railFrame(s), p = railPt(s, fwd, side, y); PROP_DEFS.push({ type, p, ry: Math.atan2(-F.r[0] * Math.sign(side || 1), -F.r[2] * Math.sign(side || 1)), v: v ?? Math.floor(wr(0, 5)) }); };
  // yard: tutorial props straight ahead out of the door
  add('gift', sAt(1, 10), 0, -4.5); add('gift', sAt(1, 10), 0.6, -3.4, 0.8); add('gift', sAt(1, 14), 0, 4.8);
  add('swag', sAt(1, 30), 0, 6, 3.4); add('swag', sAt(1, 46), 0, -6, 3.4);
  add('gift', sAt(2, 20), 0, 4.2); add('gift', sAt(2, 20), 0.2, 4.0, 0.8); add('gift', sAt(3, 4), 0, -4.5);
  add('crate', sAt(3, 30), 0, -3);
  // woods
  add('gift', sAt(7, 8), 0, 5); add('swag', sAt(8, 4), 0, -6.4, 3.4); add('crate', sAt(8, 30), 0, 3.5); add('gift', sAt(9, 6), 0, -4.5); add('crate', sAt(10, 12), 0, -2.5);
  add('swag', sAt(10, 30), 0, 6.4, 3.4); add('gift', sAt(11, 4), 0, 4);
  // village
  add('crate', sAt(12, 18), 0, 4); add('gift', sAt(13, 0), 0, -4.5); add('swag', sAt(13, 20), 0, 6.4, 3.4); add('crate', sAt(14, 26), 0, -5);
  add('gift', sAt(15, 6), 0, 4.5); add('swag', sAt(16, 2), 0, -6.4, 3.4); add('crate', sAt(16, 24), 0, 3); add('gift', sAt(17, 10), 0, -4); add('swag', sAt(17, 26), 0, 6.4, 3.4);
  // around the great tree
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; PROP_DEFS.push({ type: 'gift', p: [SQUARE[0] + Math.cos(a) * 9.5, 0, SQUARE[2] + Math.sin(a) * 9.5], ry: a, v: i % 5 }); }
  PROP_DEFS.push({ type: 'crate', p: [SQUARE[0] + 6, 0, SQUARE[2] + 13], ry: 0.4, v: 0 });
  PROP_DEFS.push({ type: 'crate', p: [SQUARE[0] - 9, 0, SQUARE[2] + 12], ry: -0.4, v: 0 });
}
