// =====================================================================================
//  DAY 24: MERRY CHRISTMAS  -  a calm free-flight delivery game over a painted winter night.
//  World space: metres, y up. Heading h: forward is (sin h, 0, cos h); steering right lowers h.
// =====================================================================================
const DAY = 24, TITLE = 'Merry Christmas';
const PI = Math.PI, TAU = PI * 2, DEG = PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrapA = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };   // to -PI..PI
const $ = id => document.getElementById(id);
const PARAMS = new URLSearchParams(location.search);

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let rnd = mulberry32(7);                       // effects randomness
const rr = (a, b) => a + (b - a) * rnd();
const wrnd = mulberry32(2412);                 // world building randomness (always the same village)
const wr = (a, b) => a + (b - a) * wrnd();
const hexc = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
// smooth 2D value noise, -1..1 (used for terrain detail and rocks)
function hash2(i, j) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 * 2 - 1; }
function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
}

// ---- vec3 (small arrays; fine outside the per-vertex loops)
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};

// ---- mat4, column-major Float32Array(16)
const M4 = {
  make: () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(o, a, b) {
    const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3], a4 = a[4], a5 = a[5], a6 = a[6], a7 = a[7], a8 = a[8], a9 = a[9], a10 = a[10], a11 = a[11], a12 = a[12], a13 = a[13], a14 = a[14], a15 = a[15];
    for (let i = 0; i < 4; i++) {
      const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
      o[i * 4] = a0 * b0 + a4 * b1 + a8 * b2 + a12 * b3; o[i * 4 + 1] = a1 * b0 + a5 * b1 + a9 * b2 + a13 * b3;
      o[i * 4 + 2] = a2 * b0 + a6 * b1 + a10 * b2 + a14 * b3; o[i * 4 + 3] = a3 * b0 + a7 * b1 + a11 * b2 + a15 * b3;
    }
    return o;
  },
  persp(o, fy, asp, n, f) { const t = 1 / Math.tan(fy / 2); o.fill(0); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(o, l, r, b, t, n, f) { o.fill(0); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  // view matrix from a camera basis (right, up, forward) and eye
  view(o, eye, r, u, f) {
    o[0] = r[0]; o[4] = r[1]; o[8] = r[2]; o[12] = -V.dot(r, eye);
    o[1] = u[0]; o[5] = u[1]; o[9] = u[2]; o[13] = -V.dot(u, eye);
    o[2] = -f[0]; o[6] = -f[1]; o[10] = -f[2]; o[14] = V.dot(f, eye);
    o[3] = 0; o[7] = 0; o[11] = 0; o[15] = 1; return o;
  },
  // model: translate * rotY(ry) * rotX(rx) * rotZ(rz) * scale(s)
  trs(o, x, y, z, ry = 0, rx = 0, rz = 0, s = 1) {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    o[0] = (cy * cz + sy * sx * sz) * s; o[1] = (cx * sz) * s; o[2] = (-sy * cz + cy * sx * sz) * s; o[3] = 0;
    o[4] = (-cy * sz + sy * sx * cz) * s; o[5] = (cx * cz) * s; o[6] = (sy * sz + cy * sx * cz) * s; o[7] = 0;
    o[8] = (sy * cx) * s; o[9] = (-sx) * s; o[10] = (cy * cx) * s; o[11] = 0;
    o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
  },
  // model from a basis: columns x, y, z axes (right-handed) and position
  basis(o, p, X, Y, Z, s = 1) {
    o[0] = X[0] * s; o[1] = X[1] * s; o[2] = X[2] * s; o[3] = 0; o[4] = Y[0] * s; o[5] = Y[1] * s; o[6] = Y[2] * s; o[7] = 0;
    o[8] = Z[0] * s; o[9] = Z[1] * s; o[10] = Z[2] * s; o[11] = 0; o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1; return o;
  },
  pt(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; },
  dir(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]; },
};
const _tm = M4.make();
// o = a * trs(...)  (a child transform)
function M4child(o, a, x, y, z, ry = 0, rx = 0, rz = 0, s = 1) { M4.trs(_tm, x, y, z, ry, rx, rz, s); return M4.mul(o, a, _tm); }
// a right-handed basis whose Y axis points along d (for limbs): X and Z are any perpendiculars, with X near hint
function axisBasis(d, hint) {
  const Y = V.norm(d); let Z = V.cross(hint, Y); if (V.len(Z) < 1e-4) Z = V.cross([0, 0, 1], Y); Z = V.norm(Z); const X = V.cross(Y, Z); return [X, Y, Z];
}


// Holding 60: when more than one frame in five comes late, draw fewer pixels. If two steps down change nothing (a phone
// saving power, a slow screen) the pixels were not the reason, so they come back. One try at going up again when it is calm.
class Pace {
  constructor(min, step, set) { this.q = 1; this.min = min; this.step = step; this.set = set; this.n = this.late = this.sum = this.calm = this.vain = 0; this.was = 0; this.up = 1; this.hold = 60; }
  skip(n = 60) { this.hold = n; this.n = this.late = this.sum = 0; }
  tick(ms) {
    if (ms > 200) return this.skip(); if (this.hold > 0) { this.hold--; return; } this.sum += ms; if (ms > 20) this.late++; if (++this.n < 60) return;
    const avg = this.sum / 60, slow = this.late > 12; this.n = this.late = this.sum = 0;
    if (!slow) { this.was = this.vain = 0; if (this.q < 1 && this.up && ++this.calm > 8) { this.up = 0; this.calm = 0; this.to(this.q / this.step); } return; }
    this.calm = 0; if (this.was && avg > this.was * .96) { if (++this.vain >= 2) { this.to(1); this.was = this.vain = 0; this.up = 0; this.hold = 1800; return; } } else this.vain = 0;
    if (this.q > this.min) { this.was = avg; this.to(this.q * this.step); }
  }
  to(q) { this.q = clamp(q, this.min, 1); this.set(this.q); this.hold = 10; }
}
// is a box (or anything inside it) in view of this matrix? Boxes are [x0, y0, z0, x1, y1, z1]
function boxSeen(M, b, pad = 0) {
  let all = 63; for (let i = 0; i < 8 && all; i++) { const x = i & 1 ? b[3] + pad : b[0] - pad, y = i & 2 ? b[4] + pad : b[1] - pad, z = i & 4 ? b[5] + pad : b[2] - pad, X = M[0] * x + M[4] * y + M[8] * z + M[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13], Z = M[2] * x + M[6] * y + M[10] * z + M[14], W = M[3] * x + M[7] * y + M[11] * z + M[15];
    all &= (X < -W ? 1 : 0) | (X > W ? 2 : 0) | (Y < -W ? 4 : 0) | (Y > W ? 8 : 0) | (Z < -W ? 16 : 0) | (Z > W ? 32 : 0); } return !all;
}
// sort triangles into square cells on the floor plan, so what is out of view can be left out: [data, [{ first, count, box }]]
function intoCells(d, st, cell) {
  const cells = new Map(), T = st * 3; for (let i = 0; i < d.length; i += T) { const k = Math.floor((d[i] + d[i + st] + d[i + st * 2]) / 3 / cell) + ',' + Math.floor((d[i + 2] + d[i + st + 2] + d[i + st * 2 + 2]) / 3 / cell); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(i); }
  const o = new Float32Array(d.length), list = []; let n = 0; for (const c of cells.values()) { const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], first = n / st; for (const i of c) { for (let v = 0; v < 3; v++) for (let a = 0; a < 3; a++) { const q = d[i + v * st + a]; if (q < box[a]) box[a] = q; if (q > box[a + 3]) box[a + 3] = q; } o.set(d.subarray(i, i + T), n); n += T; } list.push({ first, count: n / st - first, box, d: 0 }); }
  return [o, list];
}
const boxDist = (b, e) => Math.hypot(Math.max(b[0] - e[0], 0, e[0] - b[3]), Math.max(b[1] - e[1], 0, e[1] - b[4]), Math.max(b[2] - e[2], 0, e[2] - b[5]));
