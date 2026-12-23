// =====================================================================================
//  The house as data: rooms, walls, furniture boxes, loose boards, squeaky toys, rugs and
//  the five places to deliver to. Rules, geometry and tests all read this one description.
// =====================================================================================
const CEIL = 2.6, WT = .16, HX = 12, HZ = 9;
const ROOMS = [
  { id: 0, name: 'living', x0: 0, z0: 4.2, x1: 5.2, z1: 9 },
  { id: 1, name: 'kitchen', x0: 0, z0: 0, x1: 5.2, z1: 4.2 },
  { id: 2, name: 'hall', x0: 5.2, z0: 0, x1: 7.6, z1: 9 },
  { id: 3, name: 'kid', x0: 7.6, z0: 0, x1: 12, z1: 4.8 },
  { id: 4, name: 'parents', x0: 7.6, z0: 4.8, x1: 12, z1: 9 },
];
const roomAt = (x, z) => { x = clamp(x, .01, HX - .01); z = clamp(z, .01, HZ - .01); for (const r of ROOMS) if (x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return r.id; return 2; };
// [axis, fixed coordinate, from, to, openings [a, b, y0, y1, walkable]]
const WALLS = [
  ['z', 0, 0, 12, [[2.0, 3.4, 1.1, 2.1], [5.95, 6.85, 1.0, 2.1]]],
  ['z', 9, 0, 12, [[1.3, 3.1, .85, 2.1], [8.9, 10.5, .85, 2.1]]],
  ['x', 0, 0, 9, []],
  ['x', 12, 0, 9, [[1.5, 2.9, .95, 2.1]]],
  ['z', 4.2, 0, 5.2, [[3.2, 4.4, 0, 2.1, 1]]],
  ['x', 5.2, 0, 9, [[1.2, 2.4, 0, 2.1, 1], [6.0, 7.2, 0, 2.1, 1]]],
  ['x', 7.6, 0, 9, [[3.0, 4.1, 0, 2.1, 1], [6.9, 8.0, 0, 2.1, 1]]],
  ['z', 4.8, 7.6, 12, []],
];
const WINDOWS = [
  { axis: 'z', at: 0, a: 2.0, b: 3.4, y0: 1.1, y1: 2.1, in: 1 }, { axis: 'z', at: 0, a: 5.95, b: 6.85, y0: 1.0, y1: 2.1, in: 1 },
  { axis: 'z', at: 9, a: 1.3, b: 3.1, y0: .85, y1: 2.1, in: -1 }, { axis: 'z', at: 9, a: 8.9, b: 10.5, y0: .85, y1: 2.1, in: -1 },
  { axis: 'x', at: 12, a: 1.5, b: 2.9, y0: .95, y1: 2.1, in: -1 },
];
// furniture: solid boxes [x0, z0, x1, z1, height]. Taller than TALL they also hide you from a torch.
const TALL = 1.5;
const FURN = {
  breast: [0, 5.8, .62, 7.6, CEIL], tree: [3.72, 7.55, 5.12, 8.92, 2.2], sofa: [.25, 4.28, 2.35, 5.15, .85], snack: [1.45, 8.3, 2.35, 8.92, .6], lampT: [.15, 8.2, .75, 8.8, .6],
  counter: [.75, .08, 4.55, .7, .9], stove: [.08, .1, .75, 1.35, 1.5], basket: [.3, 3.2, 1.2, 4.05, .3], table: [2.0, 1.75, 3.35, 2.65, .75], fridge: [4.45, .08, 5.12, .75, 1.75],
  dresser: [7.08, 4.95, 7.52, 6.05, .85], clock: [5.28, 7.9, 5.72, 8.45, 2.1], bench: [5.75, .1, 7.05, .5, .45],
  kidBed: [9.6, .1, 11.9, 1.2, .7], chest: [11.15, 3.75, 11.9, 4.7, .55], shelf: [7.7, .1, 8.6, .45, 1.8],
  bigBed: [9.95, 6.1, 11.9, 7.9, .8], wardrobe: [8.7, 4.88, 10.0, 5.42, 2.1], night: [11.4, 5.45, 11.9, 6.0, .55],
};
const COLL = [];   // { x0, z0, x1, z1, y1, wall }
for (const [axis, at, from, to, ops] of WALLS) {
  let a = from; const h = WT / 2, walk = ops.filter(o => o[4]).sort((p, q) => p[0] - q[0]);
  const put = (p, q) => { if (q - p > .001) COLL.push(axis === 'z' ? { x0: p, z0: at - h, x1: q, z1: at + h, y1: CEIL, wall: 1 } : { x0: at - h, z0: p, x1: at + h, z1: q, y1: CEIL, wall: 1 }); };
  for (const o of walk) { put(a, o[0]); a = o[1]; } put(a, to);
}
for (const k in FURN) { const f = FURN[k]; COLL.push({ x0: f[0], z0: f[1], x1: f[2], z1: f[3], y1: f[4], wall: 0 }); }

// loose boards: they creak as you step on; pale and warped with popped nails, so the eye can find them
const BOARDS = [
  { x0: 3.2, z0: 4.28, x1: 3.76, z1: 4.66 }, { x0: 2.55, z0: 7.72, x1: 3.42, z1: 8.05 },
  { x0: 4.62, z0: 6.0, x1: 5.1, z1: 6.72 }, { x0: 5.3, z0: 1.55, x1: 5.72, z1: 2.4 },
  { x0: 5.3, z0: 4.95, x1: 5.95, z1: 5.3 }, { x0: 7.02, z0: 2.95, x1: 7.5, z1: 3.62 },
  { x0: 8.55, z0: 1.55, x1: 9.3, z1: 1.9 }, { x0: 7.72, z0: 6.9, x1: 8.14, z1: 8.0 }, { x0: 9.0, z0: 6.3, x1: 9.42, z1: 7.62 },
];
const TOYS = [{ x: 1.75, z: 3.1, kind: 'duck' }, { x: 1.2, z: 1.75, kind: 'duck' }, { x: 9.95, z: 2.2, kind: 'duck' }, { x: 8.75, z: 2.9, kind: 'duck' }];
const TOY_R = .27;
const RUGS = [{ x0: 1.3, z0: 5.7, x1: 3.9, z1: 7.5 }, { x0: 6.02, z0: 1.0, x1: 6.82, z1: 8.1 }, { x0: 9.3, z0: 2.75, x1: 11.0, z1: 4.25 }];
const inRect = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
const onRug = (x, z) => RUGS.some(r => inRect(r, x, z));

// where to stand (x, z), what to look at (sx, sy, sz)
const SPOTS = [
  { id: 'tree', name: 'Under the tree', who: 'everyone', verb: 'Leave the big present', x: 3.55, z: 7.35, sx: 3.95, sy: .45, sz: 7.7 },
  { id: 'dog', name: "The dog's sock", who: 'the dog', verb: "Fill the dog's sock", x: .55, z: 2.25, sx: .16, sy: 1.15, sz: 2.25 },
  { id: 'mum', name: "Mum's stocking", who: 'Mum', verb: "Fill Mum's stocking", x: 5.65, z: 4.3, sx: 5.36, sy: 1.15, sz: 4.3 },
  { id: 'kid', name: "Elsa's stocking", who: 'Elsa', verb: "Fill Elsa's stocking", x: 9.25, z: 1.05, sx: 9.5, sy: .95, sz: 1.0 },
  { id: 'dad', name: "Dad's stocking", who: 'Dad', verb: "Fill Dad's stocking", x: 9.6, z: 7.0, sx: 9.86, sy: .85, sz: 7.0 },
];
const SNACK = { id: 'snack', name: 'Cookies', verb: 'Eat a cookie (crunchy!)', x: 1.8, z: 8.03, sx: 1.85, sy: .68, sz: 8.58 };
const MILK = { id: 'milk', name: 'Milk', verb: 'Drink the milk', x: 2.08, z: 8.03, sx: 2.12, sy: .72, sz: 8.52 };
const HOME = { id: 'home', verb: 'Up the chimney', x: 1.0, z: 6.7, sx: .3, sy: .9, sz: 6.7 };
const DOG_AT = { x: .78, z: 3.6 }, DAD_AT = { x: 11.35, z: 6.62 }, KID_BED = { x: 11.2, z: .65 }, KID_OUT = { x: 10.1, z: 1.55 };
const TREE_AT = { x: 4.42, z: 8.22 };

// straight line between two points, blocked by walls and tall furniture
function segHits(c, x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0; let a = 0, b = 1;
  for (const [p, d, lo, hi] of [[x0, dx, c.x0, c.x1], [z0, dz, c.z0, c.z1]]) {
    if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return false; continue; }
    let t0 = (lo - p) / d, t1 = (hi - p) / d; if (t0 > t1) [t0, t1] = [t1, t0]; a = Math.max(a, t0); b = Math.min(b, t1); if (a >= b) return false;
  }
  return true;
}
const clearLine = (x0, z0, x1, z1, wallsOnly) => !COLL.some(c => (c.wall || (!wallsOnly && c.y1 >= TALL)) && segHits(c, x0, z0, x1, z1));

// walking grid for the child (and the test players): A* with cut corners straightened
const NAV = { s: .15, w: Math.ceil(HX / .15), h: Math.ceil(HZ / .15), g: null };
function navInit() {
  const { s, w, h } = NAV; NAV.g = new Uint8Array(w * h); const pad = .285;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i + .5) * s, z = (j + .5) * s; if (COLL.some(c => x > c.x0 - pad && x < c.x1 + pad && z > c.z0 - pad && z < c.z1 + pad)) NAV.g[j * w + i] = 1; }
}
function navCell(x, z) {   // the nearest free cell
  const { s, w, h, g } = NAV, ci = clamp(Math.floor(x / s), 0, w - 1), cj = clamp(Math.floor(z / s), 0, h - 1);
  if (!g[cj * w + ci]) return cj * w + ci;
  let best = -1, bd = 1e9; for (let j = Math.max(0, cj - 9); j < Math.min(h, cj + 10); j++) for (let i = Math.max(0, ci - 9); i < Math.min(w, ci + 10); i++) if (!g[j * w + i]) { const d = (i - ci) ** 2 + (j - cj) ** 2 + (clearLine(x, z, (i + .5) * s, (j + .5) * s, 1) ? 0 : 200); if (d < bd) { bd = d; best = j * w + i; } }
  return best;
}
function navPath(x0, z0, x1, z1, cost) {
  if (!NAV.g) navInit(); const { s, w, h, g } = NAV, a = navCell(x0, z0), b = navCell(x1, z1), D = new Float32Array(w * h).fill(1e9), from = new Int32Array(w * h).fill(-1), done = new Uint8Array(w * h), open = [[0, a]]; D[a] = 0;
  const bx = b % w, bz = Math.floor(b / w);
  while (open.length) {
    const [, c] = open[0], tail = open.pop(); if (open.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= open.length) break; if (k + 1 < open.length && open[k + 1][0] < open[k][0]) k++; if (open[k][0] >= tail[0]) break; open[i] = open[k]; i = k; } open[i] = tail; }
    if (c === b) break; if (done[c]) continue; done[c] = 1;
    const cx = c % w, cz = Math.floor(c / w);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue; const n = nz * w + nx; if (g[n] || (dx && dz && (g[cz * w + nx] || g[nz * w + cx]))) continue;
      const nd = D[c] + Math.hypot(dx, dz) * (1 + (cost ? cost((nx + .5) * s, (nz + .5) * s) : 0)); if (nd < D[n] - 1e-6) { D[n] = nd; from[n] = c; const e = [nd + Math.hypot(nx - bx, nz - bz), n]; let i = open.push(e) - 1; while (i) { const u = (i - 1) >> 1; if (open[u][0] <= e[0]) break; open[i] = open[u]; i = u; } open[i] = e; }
    }
  }
  const pts = []; for (let c = b; c >= 0; c = from[c]) pts.push([(c % w + .5) * s, (Math.floor(c / w) + .5) * s]); pts.reverse();
  if (cost) return pts;
  const free = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .07); for (let i = 1; i < n; i++) { const x = p[0] + (q[0] - p[0]) * i / n, z = p[1] + (q[1] - p[1]) * i / n; if (g[Math.floor(z / s) * w + Math.floor(x / s)]) return false; } return true; };
  const o = [pts[0]]; let i = 0; while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !free(pts[i], pts[j])) j--; o.push(pts[j]); i = j; } return o;
}
