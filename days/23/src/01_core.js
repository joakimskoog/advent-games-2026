// =====================================================================================
//  DAY 23: NOT A CREATURE WAS STIRRING  —  you are Santa, on tiptoe, in a house made of felt.
//  Everything (geometry, textures, shaders, light, sound) is made by code in this file.
//  Coordinates: metres; x east (0..12), y up, z south (0..9); yaw 0 looks north (-z).
// =====================================================================================
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const angNorm = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const mul3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// deterministic hash and value noise (textures, creaky boards, scatter)
function hash2(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s = 0, p = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = i => p ? ((i % p) + p) % p : i;
  const a = hash2(w(xi), w(yi), s), b = hash2(w(xi + 1), w(yi), s), c = hash2(w(xi), w(yi + 1), s), d = hash2(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
class RNG {
  constructor(seed) { this.s = (seed >>> 0) || 1; }
  next() { let t = this.s += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
}

// ---- 4x4 matrices (column-major Float32Array, as GL wants them)
const M4 = {
  persp(o, tanHalfV, aspect, n, f) { o.fill(0); o[0] = 1 / (tanHalfV * aspect); o[5] = 1 / tanHalfV; o[10] = -(f + n) / (f - n); o[11] = -1; o[14] = -2 * f * n / (f - n); return o; },
  // first-person view: eye e, yaw (0 looks -z, positive turns right), pitch (positive looks up), roll
  fps(o, ex, ey, ez, yaw, pitch, roll) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const fx = sy * cp, fy = sp, fz = -cy * cp;                      // forward
    const rx = cy, ry = 0, rz = sy;                                   // right (level)
    const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;   // up = right x forward
    const Rx = rx * cr + ux * sr, Ry = ry * cr + uy * sr, Rz = rz * cr + uz * sr;
    const Ux = ux * cr - rx * sr, Uy = uy * cr - ry * sr, Uz = uz * cr - rz * sr;
    o[0] = Rx; o[4] = Ry; o[8] = Rz; o[12] = -(Rx * ex + Ry * ey + Rz * ez);
    o[1] = Ux; o[5] = Uy; o[9] = Uz; o[13] = -(Ux * ex + Uy * ey + Uz * ez);
    o[2] = -fx; o[6] = -fy; o[10] = -fz; o[14] = fx * ex + fy * ey + fz * ez;
    o[3] = o[7] = o[11] = 0; o[15] = 1; return o;
  },
  mul(o, a, b) {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  // model matrix: translate, then rotate about y, then about x (doors, pendulum)
  trs(o, x, y, z, ry = 0, rx = 0, s = 1) {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    o[0] = cy * s; o[1] = 0; o[2] = -sy * s; o[3] = 0;
    o[4] = sy * sx * s; o[5] = cx * s; o[6] = cy * sx * s; o[7] = 0;
    o[8] = sy * cx * s; o[9] = -sx * s; o[10] = cy * cx * s; o[11] = 0;
    o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
  },
  ident(o) { o.fill(0); o[0] = o[5] = o[10] = o[15] = 1; return o; },
};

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
