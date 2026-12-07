// =====================================================================================
//  DAY 7: THE NAUGHTY LIST: SANTA'S LAST STAND  —  a code-drawn low-poly on-rails shooter.
//  Everything (meshes, lights, particles, music, sound) is made by code in this file.
//  World space: metres, x east, y up, z south. The North Pole village square is near the origin.
// =====================================================================================
const PI = Math.PI, TAU = PI * 2, DEG = PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const $ = id => document.getElementById(id);
const PARAMS = new URLSearchParams(location.search);

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let rnd = mulberry32(7);                       // gameplay randomness (dev ?seed=N fixes it)
const rr = (a, b) => a + (b - a) * rnd();
const wrnd = mulberry32(2026);                 // world building randomness (always the same village)
const wr = (a, b) => a + (b - a) * wrnd();
const hexc = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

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
  ident(o) { o.fill(0); o[0] = o[5] = o[10] = o[15] = 1; return o; },
  copy(o, a) { o.set(a); return o; },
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
    // R = Ry * Rx * Rz
    o[0] = (cy * cz + sy * sx * sz) * s; o[1] = (cx * sz) * s; o[2] = (-sy * cz + cy * sx * sz) * s; o[3] = 0;
    o[4] = (-cy * sz + sy * sx * cz) * s; o[5] = (cx * cz) * s; o[6] = (sy * sz + cy * sx * cz) * s; o[7] = 0;
    o[8] = (sy * cx) * s; o[9] = (-sx) * s; o[10] = (cy * cx) * s; o[11] = 0;
    o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
  },
  // model from a basis: columns right, up, back (= -forward), and position
  basis(o, p, r, u, b, s = 1) {
    o[0] = r[0] * s; o[1] = r[1] * s; o[2] = r[2] * s; o[3] = 0; o[4] = u[0] * s; o[5] = u[1] * s; o[6] = u[2] * s; o[7] = 0;
    o[8] = b[0] * s; o[9] = b[1] * s; o[10] = b[2] * s; o[11] = 0; o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1; return o;
  },
  pt(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; },
};
const _tm = M4.make();
// o = a * trs(...)  (a child transform)
function M4child(o, a, x, y, z, ry = 0, rx = 0, rz = 0, s = 1) { M4.trs(_tm, x, y, z, ry, rx, rz, s); return M4.mul(o, a, _tm); }

// ---- the palette: deep festive night, toybox reds and golds, sickly corrupted purple and green. See DESIGN.md, Style.
const PAL = {
  skyTop: '#070a22', skyHor: '#2b2058', fog: '#1d1a44', snow: '#e6eeff', snowB: '#cfdcf5', road: '#9aa6c8', cobble: '#8d8fb8',
  red: '#d8282f', redD: '#8f1420', green: '#1f9a50', greenD: '#136236', pine: '#1b5a3c', pineD: '#123f2c', gold: '#ffc23d', goldD: '#c98a16',
  cream: '#fff1d6', white: '#ffffff', black: '#141018', wood: '#8a5530', woodD: '#5a3420', ginger: '#c0702f', gingerD: '#8a4a1c', icing: '#fffaf2',
  pink: '#ff6f9f', blue: '#3a6ee8', teal: '#2aa198', mustard: '#e0a630', plum: '#6a2a6a', skin: '#ffd2a6', coal: '#201a22',
  bad: '#9b3cff', badG: '#7dff3a', fur: '#5a3050', furD: '#3a1e36', horn: '#e2d2a8', ember: '#ff7a1a', window: '#ffcf6a', ice: '#bfe6ff', rock: '#4a4a6a',
  outline: '#120814',
};
const C = {};
for (const k in PAL) C[k] = hexc(PAL[k]);
