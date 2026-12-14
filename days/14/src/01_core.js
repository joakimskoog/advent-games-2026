// =====================================================================================
//  DAY 14: A LITTLE CHRISTMAS EVENING  —  a cozy walk through a snow-globe clearing to a cabin.
//  Everything (geometry, light, shadows, physics, sound) is made by code here.
//  Coordinates: metres; x east, y up, z south. Heading 0 faces north (-z), positive turns right.
//  The camera looks from the south-east, so "up the screen" is north-west.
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
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const fmtTime = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${m}:${r < 10 ? '0' : ''}${r}`; };

// deterministic hash and value noise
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
  pick(a) { return a[Math.floor(this.next() * a.length)]; }
}

// ---- 4x4 matrices (column-major Float32Array, as GL wants them)
const M4 = {
  ident(o) { o.fill(0); o[0] = o[5] = o[10] = o[15] = 1; return o; },
  persp(o, tanHalfV, aspect, n, f) { o.fill(0); o[0] = 1 / (tanHalfV * aspect); o[5] = 1 / tanHalfV; o[10] = -(f + n) / (f - n); o[11] = -1; o[14] = -2 * f * n / (f - n); return o; },
  ortho(o, l, r, b, t, n, f) { o.fill(0); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  // view from eye toward target, with a roll about the view axis
  look(o, ex, ey, ez, tx, ty, tz, roll = 0) {
    let fx = tx - ex, fy = ty - ey, fz = tz - ez; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    let rx = -fz, ry = 0, rz = fx; let rl = Math.hypot(rx, rz); if (rl < 1e-5) { rx = 1; rz = 0; rl = 1; } rx /= rl; rz /= rl;   // right = forward x up(0,1,0)
    let ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
    const cr = Math.cos(roll), sr = Math.sin(roll);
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
  // model matrix from a position and an orthonormal frame: R (local +x), U (local +y), F (forward = local -z)
  frame(o, x, y, z, R, U, F, s = 1) {
    o[0] = R[0] * s; o[1] = R[1] * s; o[2] = R[2] * s; o[3] = 0;
    o[4] = U[0] * s; o[5] = U[1] * s; o[6] = U[2] * s; o[7] = 0;
    o[8] = -F[0] * s; o[9] = -F[1] * s; o[10] = -F[2] * s; o[11] = 0;
    o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
  },
  // translate, turn about y (heading: 0 faces -z, positive turns right), then about local x (pitch) and z (roll)
  trs(o, x, y, z, yaw = 0, pitch = 0, roll = 0, s = 1) {
    const F = [Math.sin(yaw), 0, -Math.cos(yaw)], R0 = [Math.cos(yaw), 0, Math.sin(yaw)];
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const F1 = [F[0] * cp, sp, F[2] * cp], U1 = [-F[0] * sp, cp, -F[2] * sp];
    const R = [R0[0] * cr + U1[0] * sr, R0[1] * cr + U1[1] * sr, R0[2] * cr + U1[2] * sr], U = [U1[0] * cr - R0[0] * sr, U1[1] * cr - R0[1] * sr, U1[2] * cr - R0[2] * sr];
    return this.frame(o, x, y, z, R, U, F1, s);
  },
};
// map coordinates: mx to the right of the screen, my up the screen (the camera's fixed iso view)
const SQ2 = Math.SQRT1_2;
const toW = (mx, my) => ({ x: (mx - my) * SQ2, z: (-mx - my) * SQ2 });
const toM = (x, z) => ({ mx: (x - z) * SQ2, my: -(x + z) * SQ2 });
