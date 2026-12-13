// =====================================================================================
//  The world: one compact valley. Terrain is a height grid (2 m cells) built from a designed
//  height function, flattened and smoothed under the roads; roads are centripetal Catmull-Rom
//  curves sampled every 2 m. Houses, pickups, lamps, trees and snowmen are laid out from a
//  fixed seed, and everything solid becomes a collider. Pure data: no GL, no DOM (tested in node).
// =====================================================================================
const GRID = { x0: -210, z0: -478, nx: 230, nz: 309, cell: 2 };       // x -210..250, z -478..140
const BOUNDS = { x0: -150, x1: 212, z0: -442, z1: 120, r: 40 };        // where you can drive
const ROAD_STEP = 2;
const ROADS = [
  { id: 'loop', name: 'the main loop', hw: 4.3, closed: true, village: true,
    pts: [[0, 84], [-50, 86], [-96, 74], [-118, 36], [-120, 4], [-112, -36], [-86, -64], [-46, -76], [-8, -80], [40, -76], [84, -66], [110, -34], [118, 2], [114, 40], [96, 70], [50, 84]] },
  { id: 'high', name: 'High Street', hw: 4, village: true, pts: [[0, 84], [3, 50], [6, 18], [6, 0], [4, -20], [-2, -50], [-8, -80]] },
  { id: 'mill', name: 'Mill Lane', hw: 3.8, village: true, pts: [[-120, 4], [-80, 10], [-40, 2], [-14, 4], [6, 0], [30, -4], [70, 6], [118, 2]] },
  { id: 'ring', name: 'the roundabout', hw: 4.4, closed: true, village: true, ring: [6, 0, 11.5] },
  { id: 'east', name: 'East Hill', hw: 4, pts: [[96, 70], [140, 72], [172, 48], [186, 8], [180, -30], [160, -58], [124, -74], [84, -66]] },
  // the mountain road: four switchbacks with S-bends and a chicane between them, up to the workshop
  { id: 'mount', name: 'the mountain road', hw: 4.3, pts: [[-46, -76], [-56, -104], [-40, -130], [10, -140], [52, -150],
    [86, -158], [106, -176], [98, -198], [70, -206],                                         // hairpin 1 (east)
    [40, -198], [12, -210], [-18, -202], [-48, -212], [-76, -222],                           // S-bends west
    [-98, -242], [-92, -266], [-66, -274],                                                   // hairpin 2 (west)
    [-36, -266], [-8, -280], [22, -272], [52, -284], [82, -286],                             // the chicane east
    [108, -302], [104, -326], [78, -334],                                                    // hairpin 3 (east)
    [48, -326], [18, -340], [-14, -332], [-46, -342], [-76, -352],                           // S-bends west
    [-98, -370], [-92, -390], [-62, -398], [-30, -404], [-8, -408]] },                       // hairpin 4, then the run into the yard
  { id: 'trail', name: 'the forest trail', hw: 2.9, trail: true, pts: [[160, -58], [158, -90], [134, -116], [96, -134], [52, -150]] },
];
const ROUND = { x: 6, z: 0, island: 6.2, cut: 10.5 };                  // the roundabout: High Street and Mill Lane stop at its ring
const POND = { x: -60, z: 44, rx: 23, rz: 14 };                         // frozen: ice
const WORKSHOP = { x: 0, z: -410, pad: 28, door: -430, zone: [0, -416, 7.5], tree: [-21, -422], santa: [0, -427.2], hall: -442 };
// bumps and jumps, placed by a world point near the road (resolved to a distance along it); dir -1 when the route
// drives that road toward its start. kicker: a wooden ramp that steepens to a sharp lip and drops away (you fly);
// table: up, a flat top, down; whoops: rolling humps that throw you at speed
const FEATURES = [
  { road: 'high', at: [3, 46], type: 'whoops', n: 1, w: 12, h: .55 },
  { road: 'mill', at: [-28, 3], dir: -1, type: 'kicker', h: 1.05, up: 9, down: 8 },
  { road: 'loop', at: [-119, 12], dir: -1, type: 'whoops', n: 3, w: 10, h: .6 },
  { road: 'loop', at: [-30, 86], dir: -1, type: 'kicker', h: 1.1, up: 10, down: 8 },
  { road: 'east', at: [132, 72], type: 'table', h: 1.2, up: 7, top: 2.5, down: 7 },
  { road: 'east', at: [180, 34], type: 'whoops', n: 3, w: 11, h: .6 },
  { road: 'mount', at: [-50, -92], type: 'whoops', n: 1, w: 10, h: .5 },
  { road: 'mount', at: [60, -203], type: 'kicker', h: 1.1, up: 10, down: 8 },
  { road: 'mount', at: [-44, -266], type: 'whoops', n: 2, w: 10, h: .55 },
  { road: 'mount', at: [56, -325], type: 'kicker', h: 1.1, up: 10, down: 8 },
  { road: 'mount', at: [-80, -396], type: 'kicker', h: 1.2, up: 10, down: 8 },
  { road: 'trail', at: [158, -78], type: 'whoops', n: 2, w: 9, h: .6 },
];
const GULLY = { at: [116, -126], road: 'trail', depth: 2.2, lip: 2.0 };   // a creek across the forest trail: jump it or climb out
// the eight wish lists, in order; side: the compass side of the road the house stands on
const PICKUPS = [
  { kid: 'Elsa', road: 'mill', at: [-80, 10], side: 'n', col: '#c23b33' },
  { kid: 'Noah', road: 'loop', at: [-58, 86], side: 's', col: '#d9a441' },
  { kid: 'Maja', road: 'loop', at: [52, 84], side: 's', col: '#3f6fa8' },
  { kid: 'Oscar', road: 'east', at: [182, -20], side: 'e', col: '#4f8a4a' },
  { kid: 'Ida', road: 'mount', at: [16, -142], side: 's', col: '#b0523a' },
  { kid: 'Felix', road: 'mount', at: [-30, -206], side: 's', col: '#7a4f9a' },
  { kid: 'Saga', road: 'mount', at: [22, -272], side: 'n', col: '#3d6f73' },
  { kid: 'Hugo', road: 'mount', at: [-14, -332], side: 'n', col: '#c9a24c' },
];
const START = { road: 'high', at: [2.6, 64] };
const COMPASS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

// ---- the natural lie of the land, before roads
function boundsOut(x, z) {      // signed distance outside the driveable rounded rectangle
  const b = BOUNDS, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, hx = (b.x1 - b.x0) / 2 - b.r, hz = (b.z1 - b.z0) / 2 - b.r;
  const qx = Math.abs(x - cx) - hx, qz = Math.abs(z - cz) - hz;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - b.r;
}
function h0(x, z) {
  let h = 2.4 * (vnoise(x / 46 + 3, z / 46, 1) - .5) + .9 * (vnoise(x / 15, z / 15, 2) - .5);
  h += 56 * (.5 * sat((-84 - z) / 308) + .5 * sstep(-84, -392, z));     // the mountain to the north: a steady climb
  h += 46 * sstep(-442, -483, z) * (.8 + .4 * vnoise(x / 30, 7, 3));     // peaks behind the workshop
  h += 10 * Math.exp(-((x - 168) ** 2 + (z + 12) ** 2) / 2200);          // East Hill
  const o = boundsOut(x, z);
  if (o > -12) h += 30 * sstep(-12, 46, o) * (.75 + .5 * vnoise(x / 22, z / 22, 4));   // the valley walls
  return h;
}

// ---- road curves
function catmull(p0, p1, p2, p3, t) {      // centripetal Catmull-Rom (Barry and Goldman)
  const d = (a, b) => Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-3, .5);
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), u = t1 + (t2 - t1) * t;
  const L = (a, b, ta, tb) => [((tb - u) * a[0] + (u - ta) * b[0]) / (tb - ta), ((tb - u) * a[1] + (u - ta) * b[1]) / (tb - ta)];
  const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3), B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
  return L(B1, B2, t1, t2);
}
function sampleRoad(r) {
  let dense = [];
  if (r.ring) { const [cx, cz, R] = r.ring; for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU; dense.push([cx + Math.sin(a) * R, cz - Math.cos(a) * R]); } }
  else {
    const P = r.pts, n = P.length, segs = r.closed ? n : n - 1;
    const get = i => r.closed ? P[(i % n + n) % n] : i < 0 ? [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]] : i >= n ? [2 * P[n - 1][0] - P[n - 2][0], 2 * P[n - 1][1] - P[n - 2][1]] : P[i];
    for (let i = 0; i < segs; i++) for (let k = 0; k < 24; k++) dense.push(catmull(get(i - 1), get(i), get(i + 1), get(i + 2), k / 24));
    dense.push(r.closed ? P[0] : P[n - 1]);
  }
  // resample every ROAD_STEP metres of arc
  const out = []; let acc = 0, s = 0; out.push({ x: dense[0][0], z: dense[0][1], s: 0 });
  for (let i = 1; i < dense.length; i++) {
    const a = dense[i - 1], b = dense[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let used = 0;
    while (acc + (l - used) >= ROAD_STEP) { const need = ROAD_STEP - acc; used += need; s += need; const t = used / l; out.push({ x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), s }); acc = 0; }
    acc += l - used; s += l - used;
  }
  if (r.closed) { const f = out[0], l = out[out.length - 1]; if (Math.hypot(f.x - l.x, f.z - l.z) < ROAD_STEP * .5) out.pop(); }
  else { const e = dense[dense.length - 1], l = out[out.length - 1]; if (Math.hypot(e[0] - l.x, e[1] - l.z) > .2) out.push({ x: e[0], z: e[1], s: l.s + Math.hypot(e[0] - l.x, e[1] - l.z) }); }
  const n = out.length;
  for (let i = 0; i < n; i++) {
    const a = out[r.closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = out[r.closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; out[i].tx = dx / l; out[i].tz = dz / l;
  }
  r.samples = out; r.len = r.closed ? out.length * ROAD_STEP : out[n - 1].s;
  // High Street and Mill Lane stop at the roundabout's ring
  for (const p of out) p.cut = !r.ring && Math.hypot(p.x - ROUND.x, p.z - ROUND.z) < ROUND.cut;
  return r;
}
// nearest sample of a road to a point
function nearestOn(r, x, z) {
  let best = 0, bd = 1e9;
  for (let i = 0; i < r.samples.length; i++) { const p = r.samples[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i; } }
  return { i: best, p: r.samples[best], d: Math.sqrt(bd) };
}
function featureHeight(f, s) {
  const u = f.dir === -1 ? f.s0 - s : s - f.s0;
  if (f.type === 'kicker') {
    if (u < 0) return 0; if (u < f.up) return f.h * Math.pow(u / f.up, 1.5);
    const v = u - f.up; return v < f.down ? f.h * .5 * (1 + Math.cos(Math.PI * v / f.down)) : 0;   // a long, eased landing slope
  }
  if (f.type === 'whoops') { if (u < 0 || u > f.n * f.w) return 0; return f.h * .5 * (1 - Math.cos(TAU * u / f.w)); }
  if (f.type === 'table') {
    if (u < 0) return 0; if (u < f.up) return f.h * u / f.up; if (u < f.up + f.top) return f.h;
    const v = u - f.up - f.top; return v < f.down ? f.h * .5 * (1 + Math.cos(Math.PI * v / f.down)) : 0;
  }
  return 0;
}

// ---- building the valley
function buildWorld() {
  const W = { roads: {}, list: [], houses: [], lamps: [], trees: [], snowmen: [], circles: [], boxes: [], pickups: [], cells: new Map() };
  for (const r of ROADS) { const rr = sampleRoad(Object.assign({}, r)); W.roads[r.id] = rr; W.list.push(rr); }
  const { x0, z0, nx, nz, cell } = GRID, NX = nx + 1, NZ = nz + 1;
  W.grid = GRID;
  const nat = new Float32Array(NX * NZ), H = new Float32Array(NX * NZ), edge = new Float32Array(NX * NZ).fill(99);
  const nearR = new Int8Array(NX * NZ).fill(-1), nearS = new Float32Array(NX * NZ), nearD = new Float32Array(NX * NZ).fill(99);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) nat[j * NX + i] = h0(x0 + i * cell, z0 + j * cell);
  // a blurred copy: the road surface follows it, so every road agrees at its junctions
  const blur = Float32Array.from(nat), tmp = new Float32Array(NX * NZ), R = 6;
  for (let pass = 0; pass < 3; pass++) {
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let s = 0, c = 0; for (let k = -R; k <= R; k++) { const ii = i + k; if (ii < 0 || ii >= NX) continue; s += blur[j * NX + ii]; c++; } tmp[j * NX + i] = s / c; }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let s = 0, c = 0; for (let k = -R; k <= R; k++) { const jj = j + k; if (jj < 0 || jj >= NZ) continue; s += tmp[jj * NX + i]; c++; } blur[j * NX + i] = s / c; }
  }
  // distance to the nearest road edge (negative on the road), and which road, how far along
  W.list.forEach((r, ri) => {
    const S = r.samples, n = S.length, segs = r.closed ? n : n - 1, reach = r.hw + 14;
    for (let k = 0; k < segs; k++) {
      const a = S[k], b = S[(k + 1) % n]; if (a.cut && b.cut) continue;
      const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - reach - x0) / cell)), i1 = Math.min(nx, Math.ceil((Math.max(a.x, b.x) + reach - x0) / cell));
      const j0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - reach - z0) / cell)), j1 = Math.min(nz, Math.ceil((Math.max(a.z, b.z) + reach - z0) / cell));
      const dx = b.x - a.x, dz = b.z - a.z, ll = dx * dx + dz * dz || 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = x0 + i * cell, pz = z0 + j * cell, t = clamp(((px - a.x) * dx + (pz - a.z) * dz) / ll, 0, 1);
        const qx = a.x + dx * t, qz = a.z + dz * t, d = Math.hypot(px - qx, pz - qz), e = d - r.hw, id = j * NX + i;
        if (Math.hypot(qx - ROUND.x, qz - ROUND.z) < ROUND.island + 1 && !r.ring) continue;   // the cut roads never flatten the island
        if (e < edge[id]) { edge[id] = e; nearR[id] = ri; nearS[id] = a.s + t * Math.sqrt(ll); nearD[id] = d; }
      }
    }
  });
  // the workshop yard: flat, packed like a road
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const px = x0 + i * cell, pz = z0 + j * cell, id = j * NX + i, e = Math.hypot(px - WORKSHOP.x, pz - WORKSHOP.z) - WORKSHOP.pad;
    if (e < edge[id]) { edge[id] = e; nearR[id] = -1; }
  }
  // features in road coordinates
  W.ramps = [];
  for (const f of FEATURES) {
    const r = W.roads[f.road]; f.ri = W.list.indexOf(r); f.s0 = nearestOn(r, f.at[0], f.at[1]).p.s;
    if (f.type === 'kicker' || f.type === 'table') {   // where the lip is, for the posts that mark it
      const sl = f.s0 + (f.dir || 1) * f.up, q = r.samples[clamp(Math.round(sl / ROAD_STEP), 0, r.samples.length - 1)];
      const R = { f, x: q.x, z: q.z, tx: q.tx * (f.dir || 1), tz: q.tz * (f.dir || 1), hw: r.hw, road: r, posts: [] };
      for (const sd of [-1, 1]) { const px = q.x - q.tz * sd * (r.hw + .8), pz = q.z + q.tx * sd * (r.hw + .8); R.posts.push([px, pz]); W.circles.push({ x: px, z: pz, r: .2, kind: 'post' }); }
      W.ramps.push(R);
    }
  }
  { const r = W.roads[GULLY.road], q = nearestOn(r, GULLY.at[0], GULLY.at[1]).p; GULLY.c = [q.x, q.z]; GULLY.t = [q.tx, q.tz]; GULLY.hw = r.hw; }
  const padY = (() => { const i = Math.round((WORKSHOP.x - x0) / cell), j = Math.round((WORKSHOP.z - z0) / cell); return blur[j * NX + i]; })();
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const id = j * NX + i, px = x0 + i * cell, pz = z0 + j * cell, e = edge[id];
    let road = blur[id];
    const dw = Math.hypot(px - WORKSHOP.x, pz - WORKSHOP.z); if (dw < WORKSHOP.pad + 14) road = lerp(padY, road, sstep(WORKSHOP.pad - 4, WORKSHOP.pad + 14, dw));
    let h = lerp(road, nat[id], sstep(.5, 9, e));
    const ri = nearR[id];
    if (ri >= 0) for (const f of FEATURES) if (f.ri === ri) { const fh = featureHeight(f, nearS[id]); if (fh) h += fh * sstep(W.list[ri].hw + 3, W.list[ri].hw + .3, nearD[id]); }
    // the gully
    //   going up the trail (the way the route runs) a kicker lifts you over the creek onto the far bank;
    //   too slow and you drop in and climb out the far side
    { const dx = px - GULLY.c[0], dz = pz - GULLY.c[1], sa = dx * GULLY.t[0] + dz * GULLY.t[1], l = Math.abs(-dx * GULLY.t[1] + dz * GULLY.t[0]);
      if (sa > -14 && sa < 10 && l < 40) {
        const lat = sstep(34, 18, l), onRoad = sstep(GULLY.hw + 3, GULLY.hw + .3, l);
        const inK = sa < 0 ? sstep(-4.2, -2.4, sa) : 1 - sstep(2.2, 5, sa);
        const ramp = sa < 0 ? Math.pow(clamp((sa + 12) / 8, 0, 1), 1.35) : 0;
        h += -GULLY.depth * lat * inK + GULLY.lip * onRoad * ramp * (1 - inK);
      } }
    // the roundabout island: a snowy mound
    { const d = Math.hypot(px - ROUND.x, pz - ROUND.z); if (d < ROUND.island + .5) h += .9 * sstep(ROUND.island + .5, ROUND.island - 2, d); }
    // the pond: flat ice
    { const q = ((px - POND.x) / POND.rx) ** 2 + ((pz - POND.z) / POND.rz) ** 2; if (q < 1.6) h = lerp(blur[id] - .25, h, sstep(.9, 1.6, q)); }
    H[id] = h;
  }
  W.H = H; W.edge = edge; W.nearR = nearR; W.nearS = nearS; W.padY = padY; W.NX = NX;
  // ---- pickups: house, mailbox, ring on the road, the child at the door
  // circles that houses and trees keep out of: big ones in a list, small ones bucketed in 10 m cells
  const big = [], occ = new Map(), okey = (i, j) => i * 4096 + j;
  const addOcc = (x, z, r) => { if (r > 6) { big.push([x, z, r]); return; } const k = okey(Math.floor(x / 10), Math.floor(z / 10)); let b = occ.get(k); if (!b) occ.set(k, b = []); b.push([x, z, r]); };
  const free = (x, z, r) => {
    for (const [ox, oz, or] of big) if (Math.hypot(ox - x, oz - z) <= or + r) return false;
    const i0 = Math.floor((x - r - 6) / 10), i1 = Math.floor((x + r + 6) / 10), j0 = Math.floor((z - r - 6) / 10), j1 = Math.floor((z + r + 6) / 10);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const b = occ.get(okey(i, j)); if (b) for (const [ox, oz, or] of b) if (Math.hypot(ox - x, oz - z) <= or + r) return false; }
    return true;
  };
  const roadClear = (x, z, m) => edgeAt(W, x, z) > m;
  const inPond = (x, z, m = 0) => ((x - POND.x) / (POND.rx + m)) ** 2 + ((z - POND.z) / (POND.rz + m)) ** 2 < 1;
  const rng = new RNG(1213);
  const housePalette = ['#b8403a', '#c9a24c', '#4d74a6', '#5f8a5c', '#e8e0cc', '#9c5a3c', '#7d5c96', '#3d6f73'];
  const makeHouse = (cx, cz, ang, w, d, col, pickup) => {
    const h = { x: cx, z: cz, ang, w, d, wall: 3.1 + rng.next() * .9, col, roof: rng.pick(['#4a2f2a', '#2f3a4a', '#5a3a2a', '#3a3a3a']), y: heightAt(W, cx, cz), pickup: !!pickup, seed: Math.floor(rng.next() * 1e6), lights: rng.next() < .6 };
    W.houses.push(h); addOcc(cx, cz, Math.hypot(w, d) / 2 + 1.5);
    W.boxes.push({ x: cx, z: cz, hx: w / 2, hz: d / 2, c: Math.cos(ang), s: Math.sin(ang), kind: 'house' });
    return h;
  };
  PICKUPS.forEach((P, k) => {
    const r = W.roads[P.road], q = nearestOn(r, P.at[0], P.at[1]).p, c = COMPASS[P.side];
    let nx_ = -q.tz, nz_ = q.tx; if (nx_ * c[0] + nz_ * c[1] < 0) { nx_ = -nx_; nz_ = -nz_; }
    const w = 8.5, d = 7, off = r.hw + 5.5 + d / 2;
    const hx = q.x + nx_ * off, hz = q.z + nz_ * off, ang = Math.atan2(-nx_, nz_);   // the house's front (-z local) faces the road
    const house = makeHouse(hx, hz, ang, w, d, P.col, true);
    const zone = { x: q.x + nx_ * r.hw * .35, z: q.z + nz_ * r.hw * .35, r: 6.5 };
    const mail = { x: q.x + nx_ * (r.hw + 1.4) - q.tx * 2.6, z: q.z + nz_ * (r.hw + 1.4) - q.tz * 2.6 };
    const kid = { x: hx - nx_ * (d / 2 + 1.1) + q.tx * 1.6, z: hz - nz_ * (d / 2 + 1.1) + q.tz * 1.6, face: Math.atan2(-nx_, nz_) };
    W.pickups.push({ i: k, kid: P.kid, col: P.col, road: P.road, s: q.s, zone, mail, kidAt: kid, house, n: [nx_, nz_], t: [q.tx, q.tz] });
    W.circles.push({ x: mail.x, z: mail.z, r: .3, kind: 'mailbox' }); addOcc(mail.x, mail.z, 1.5); addOcc(zone.x, zone.z, 7);
  });
  // ---- village houses along the village roads, facing them
  for (const r of W.list) {
    if (!r.village || r.ring) continue;
    for (let s = 8 + rng.next() * 10; s < r.len - 6; s += 20 + rng.next() * 16) {
      const q = r.samples[Math.min(r.samples.length - 1, Math.round(s / ROAD_STEP))]; if (q.cut) continue;
      for (const side of rng.next() < .5 ? [1, -1] : [-1, 1]) {
        if (rng.next() < .25) continue;
        const nx_ = -q.tz * side, nz_ = q.tx * side, w = 6.5 + rng.next() * 3.5, d = 5.5 + rng.next() * 2.5, off = r.hw + 5 + rng.next() * 3 + d / 2;
        const hx = q.x + nx_ * off, hz = q.z + nz_ * off, ang = Math.atan2(-nx_, nz_), rad = Math.hypot(w, d) / 2;
        const cs = Math.cos(ang), sn = Math.sin(ang);
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => [hx + a * w / 2 * cs - b * d / 2 * sn, hz + a * w / 2 * sn + b * d / 2 * cs]);
        if (!corners.every(([x, z]) => roadClear(x, z, 3.2) && !inPond(x, z, 4) && boundsOut(x, z) < -14)) continue;
        if (!free(hx, hz, rad + 1)) continue;
        if (Math.hypot(hx - ROUND.x, hz - ROUND.z) < 24) continue;
        makeHouse(hx, hz, ang, w, d, rng.pick(housePalette), false); break;
      }
    }
  }
  // ---- street lamps along the village roads and the mountain road
  for (const r of W.list) {
    if (r.trail || r.ring) continue;
    let side = 1;
    for (let s = 14; s < r.len - 8; s += r.village ? 36 : 48) {
      const q = r.samples[Math.round(s / ROAD_STEP)]; if (!q || q.cut) continue;
      side = -side;
      const x = q.x - q.tz * side * (r.hw + 1.7), z = q.z + q.tx * side * (r.hw + 1.7);
      if (!roadClear(x, z, 1.1) || !free(x, z, 1.2) || inPond(x, z, 2)) continue;
      const lamp = { x, z, y: heightAt(W, x, z) }; W.lamps.push(lamp); W.circles.push({ x, z, r: .28, kind: 'lamp', lamp }); addOcc(x, z, 2.5);
    }
  }
  for (const a of [-1, 1]) { const x = WORKSHOP.x + a * 12, z = WORKSHOP.z + 6; const lamp = { x, z, y: heightAt(W, x, z), yard: true }; W.lamps.push(lamp); W.circles.push({ x, z, r: .28, kind: 'lamp', lamp }); addOcc(x, z, 2); }
  // ---- the workshop, its tree and Santa
  W.workshop = Object.assign({}, WORKSHOP, { y: padY });
  W.boxes.push({ x: WORKSHOP.x, z: WORKSHOP.hall, hx: 19, hz: 12, c: 1, s: 0, kind: 'workshop' }); addOcc(WORKSHOP.x, WORKSHOP.hall, 24);
  W.circles.push({ x: WORKSHOP.tree[0], z: WORKSHOP.tree[1], r: 3.4, kind: 'bigtree' }); addOcc(WORKSHOP.tree[0], WORKSHOP.tree[1], 8);
  W.circles.push({ x: ROUND.x, z: ROUND.z, r: ROUND.island - .4, kind: 'island' }); addOcc(ROUND.x, ROUND.z, ROUND.island + 3);
  // ---- snowmen to burst
  for (let k = 0, tries = 0; k < 14 && tries < 400; tries++) {
    const r = rng.pick(W.list.filter(r => (r.village && !r.ring) || r.id === 'mount')), q = r.samples[Math.floor(rng.next() * r.samples.length)], side = rng.next() < .5 ? 1 : -1;
    const x = q.x - q.tz * side * (r.hw + 2.6), z = q.z + q.tx * side * (r.hw + 2.6);
    if (q.cut || !roadClear(x, z, 1.8) || !free(x, z, 2) || inPond(x, z, 2)) continue;
    W.snowmen.push({ x, z, y: heightAt(W, x, z), face: rng.next() * TAU, hit: false }); addOcc(x, z, 2.5); k++;
  }
  // ---- pine forest: thin in the village, thick on the slopes and walls
  { const sx = W.list.find(r => r.id === START.road); const st = nearestOn(sx, START.at[0], START.at[1]).p; addOcc(st.x, st.z, 12); }
  for (let gz = GRID.z0 + 4; gz < GRID.z0 + nz * cell - 4; gz += 7) for (let gx = GRID.x0 + 4; gx < GRID.x0 + nx * cell - 4; gx += 7) {
    const x = gx + (rng.next() - .5) * 6, z = gz + (rng.next() - .5) * 6, o = boundsOut(x, z), village = x > -128 && x < 126 && z > -90 && z < 96;
    let p = village ? .09 : .42; if (o > -20) p = .62; if (o > 30) p = .35; if (z < -130 && o < -20) p = .5;
    if (rng.next() > p) continue;
    const e = edgeAt(W, x, z), rr = W.list[nearAt(W, x, z)];
    if (e < (rr && rr.trail ? 1.8 : 3.2)) continue;
    if (inPond(x, z, 3) || !free(x, z, 1.4)) continue;
    if (Math.hypot(x - WORKSHOP.x, z - WORKSHOP.z) < WORKSHOP.pad + 6) continue;
    const s = .75 + rng.next() * .7, tree = { x, z, y: heightAt(W, x, z), s, lights: village && rng.next() < .25, k: rng.next() };
    W.trees.push(tree); addOcc(x, z, 1.2 * s);
    if (o < 6) W.circles.push({ x, z, r: .55 * s + .15, kind: 'tree', tree });
  }
  // ---- collider buckets (16 m cells)
  const put = (c, x0b, z0b, x1b, z1b) => { for (let j = Math.floor(z0b / 16); j <= Math.floor(z1b / 16); j++) for (let i = Math.floor(x0b / 16); i <= Math.floor(x1b / 16); i++) { const k = i * 4096 + j; let b = W.cells.get(k); if (!b) W.cells.set(k, b = []); b.push(c); } };
  for (const c of W.circles) put(c, c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r);
  for (const b of W.boxes) { const r = Math.hypot(b.hx, b.hz); put(b, b.x - r, b.z - r, b.x + r, b.z + r); }
  // ---- the start: on High Street, facing north to the mountain
  { const r = W.roads[START.road], q = nearestOn(r, START.at[0], START.at[1]).p; let hd = Math.atan2(q.tx, -q.tz); if (Math.cos(hd) < 0) hd = angNorm(hd + PI); W.start = { x: q.x + Math.cos(hd) * 1.6, z: q.z + Math.sin(hd) * 1.6, heading: hd }; }
  W.graph = buildGraph(W);
  return W;
}

// ---- queries
function gridAt(W, arr, x, z) {
  const g = W.grid, fx = clamp((x - g.x0) / g.cell, 0, g.nx - 1e-4), fz = clamp((z - g.z0) / g.cell, 0, g.nz - 1e-4), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, N = g.nx + 1, k = j * N + i;
  return (arr[k] * (1 - u) + arr[k + 1] * u) * (1 - v) + (arr[k + N] * (1 - u) + arr[k + N + 1] * u) * v;
}
// the ground is drawn as two triangles a cell (split on the i+j diagonal), so the physics reads it the same way
function heightAt(W, x, z) {
  const g = W.grid, fx = clamp((x - g.x0) / g.cell, 0, g.nx - 1e-4), fz = clamp((z - g.z0) / g.cell, 0, g.nz - 1e-4), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, N = g.nx + 1, k = j * N + i, H = W.H;
  const a = H[k], b = H[k + 1], c = H[k + N], d = H[k + N + 1];
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
function edgeAt(W, x, z) { return gridAt(W, W.edge, x, z); }
function nearAt(W, x, z) { const g = W.grid, i = clamp(Math.round((x - g.x0) / g.cell), 0, g.nx), j = clamp(Math.round((z - g.z0) / g.cell), 0, g.nz); return W.nearR[j * (g.nx + 1) + i]; }
function slopeAt(W, x, z) { const e = .8; return [(heightAt(W, x + e, z) - heightAt(W, x - e, z)) / (2 * e), (heightAt(W, x, z + e) - heightAt(W, x, z - e)) / (2 * e)]; }
function onRampFace(ri, s) { for (const f of FEATURES) if (f.ri === ri && (f.type === 'kicker' || f.type === 'table')) { const u = f.dir === -1 ? f.s0 - s : s - f.s0; if (u >= 0 && u <= f.up + (f.top || 0)) return true; } return false; }
function inCreekAt(x, z) { if (!GULLY.c) return false; const dx = x - GULLY.c[0], dz = z - GULLY.c[1]; return Math.abs(dx * GULLY.t[0] + dz * GULLY.t[1]) < 2.6 && Math.abs(-dx * GULLY.t[1] + dz * GULLY.t[0]) < 26; }   // drawn as ice; you drive on its packed snow
function inPondAt(x, z) { return ((x - POND.x) / POND.rx) ** 2 + ((z - POND.z) / POND.rz) ** 2 < 1; }
// what the tyres are on: road (packed snow), trail (narrower, a little looser), snow (deep, off-road), ice (the pond)
function surfaceAt(W, x, z) {
  if (inPondAt(x, z)) return 'ice';
  const e = edgeAt(W, x, z);
  if (e < .4) { const r = W.list[nearAt(W, x, z)]; return r && r.trail ? 'trail' : 'road'; }
  return 'snow';
}
// trees and lamps break when you hit them at speed; a new game stands them all back up
function unbreakAll(W) { const out = []; for (const c of W.circles) if (c.broken) { c.broken = false; out.push(c); } return out; }
function collidersNear(W, x, z, out) {
  out.length = 0; const i0 = Math.floor((x - 4) / 16), i1 = Math.floor((x + 4) / 16), j0 = Math.floor((z - 4) / 16), j1 = Math.floor((z + 4) / 16);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const b = W.cells.get(i * 4096 + j); if (b) for (const c of b) if (!out.includes(c)) out.push(c); }
  return out;
}

// ---- the road graph: nodes every 4 m along every road, joined where roads meet (for the autopilot and the HUD)
function buildGraph(W) {
  const nodes = [], adj = [];
  const add = (x, z, road) => { nodes.push({ x, z, road }); adj.push([]); return nodes.length - 1; };
  const link = (a, b) => { const d = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z); adj[a].push([b, d]); adj[b].push([a, d]); };
  const per = [];
  for (const r of W.list) {
    const ids = []; let prev = -1, first = -1;
    for (let i = 0; i < r.samples.length; i += 2) {
      const p = r.samples[i]; if (p.cut) { prev = -1; continue; }
      const id = add(p.x, p.z, r.id); ids.push(id); if (prev >= 0) link(prev, id); else if (first < 0) first = id; prev = id;
    }
    if (!r.closed) { const p = r.samples[r.samples.length - 1]; if (!p.cut && ids.length) { const l = nodes[ids[ids.length - 1]]; if (Math.hypot(l.x - p.x, l.z - p.z) > .5) { const id = add(p.x, p.z, r.id); link(ids[ids.length - 1], id); ids.push(id); } } }
    if (r.closed && ids.length > 2) link(ids[ids.length - 1], ids[0]);
    per.push(ids);
  }
  // junctions: the nearest pair of nodes between two roads, when they come within 6 m
  for (let a = 0; a < per.length; a++) for (let b = a + 1; b < per.length; b++) {
    const A = per[a], B = per[b];
    for (const ia of A) {
      let bi = -1, bd = 1e9; for (const ib of B) { const d = Math.hypot(nodes[ia].x - nodes[ib].x, nodes[ia].z - nodes[ib].z); if (d < bd) { bd = d; bi = ib; } }
      if (bd < 6.5 && !adj[ia].some(([k]) => nodes[k].road === nodes[bi].road)) link(ia, bi);
    }
  }
  return { nodes, adj };
}
function graphNearest(G, x, z) { let b = 0, bd = 1e18; for (let i = 0; i < G.nodes.length; i++) { const n = G.nodes[i], d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; }
// shortest road path between two points (Dijkstra; a few hundred nodes)
function roadPath(G, ax, az, bx, bz) {
  const s = graphNearest(G, ax, az), t = graphNearest(G, bx, bz), n = G.nodes.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  dist[s] = 0;
  for (;;) {
    let u = -1, ud = Infinity; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < ud) { ud = dist[i]; u = i; }
    if (u < 0 || u === t) break; done[u] = 1;
    for (const [v, w] of G.adj[u]) if (ud + w < dist[v]) { dist[v] = ud + w; prev[v] = u; }
  }
  const path = []; for (let u = t; u >= 0; u = prev[u]) path.push([G.nodes[u].x, G.nodes[u].z]);
  path.reverse(); path.push([bx, bz]);
  return { path, len: dist[t] };
}
