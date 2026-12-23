// =====================================================================================
//  The mesh builder: soft, rounded things. surf() turns any f(u, v) into a smooth sheet; ell, lathe and tube are
//  made with it. Colours are sRGB; ch(p, u, v) may paint each corner. Output: STRIDE floats a vertex.
// =====================================================================================
const INKS = { falu: '#9c3a2e', faluD: '#6f2a26', ochre: '#c98f45', ochreD: '#94632f', sage: '#7d9a80', sageD: '#566f5f', blue: '#5f83a8', blueD: '#40607f', roof: '#3b3a4c', brick: '#8b5a4c', stone: '#78788a', stoneD: '#565769',
  snow: '#f0f3fa', snow2: '#dce5f2', snow3: '#b9c8dd', rock: '#5f6a82', rockD: '#454e66', pine: '#25493f', pine2: '#2f5a48', pine3: '#1d3b3a', trunk: '#5d4334', night: '#2a3854', white: '#f4eee2', cream: '#ecdfc6',
  red: '#b8322c', redD: '#7a2224', gold: '#dba648', goldD: '#a5752f', green: '#3a7352', fur: '#8a6146', furD: '#5d4032', furL: '#bfa084', skin: '#eab795', black: '#2a2830', sack: '#94704a', sea1: '#2f5f96', sea2: '#8fb0d6', foam: '#dfeaf6', pink: '#cf7a80', wood: '#7a5640', woodD: '#4f382c', glass: '#22304c' };
const P = {}; for (const k in INKS) P[k] = hexc(INKS[k]);
const C_ = c => typeof c === 'string' ? P[c] : c, mixc = (a, b, t) => V.lerp(C_(a), C_(b), sat(t));
class MB {
  constructor() { this.f = new Float32Array(STRIDE * 3072); this.n = 0; this.m = M4.make(); this.c = [1, 1, 1]; this.e = 0; this.x = [-999, -1]; this.g = [0, 0]; }
  col(c, e = 0) { this.c = C_(c); this.e = e; return this; }
  ext(base, id = -1) { this.x = [base, id]; return this; }
  glow(i, s) { this.g = [i, s]; return this; }
  at(x, y, z, ry, rx, rz, fn, sc = 1) { const s = this.m.slice(); M4child(this.m, s, x, y, z, ry || 0, rx || 0, rz || 0, sc); fn(this); this.m = s; return this; }
  v(p, n, c = this.c, e = this.e, g = this.g) {
    if (this.n + STRIDE > this.f.length) { const f = new Float32Array(this.f.length * 2); f.set(this.f); this.f = f; }
    const m = this.m, f = this.f; let k = this.n; this.n += STRIDE;
    f[k++] = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]; f[k++] = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]; f[k++] = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14];
    f[k++] = m[0] * n[0] + m[4] * n[1] + m[8] * n[2]; f[k++] = m[1] * n[0] + m[5] * n[1] + m[9] * n[2]; f[k++] = m[2] * n[0] + m[6] * n[1] + m[10] * n[2];
    f[k++] = c[0]; f[k++] = c[1]; f[k++] = c[2]; f[k++] = e; f[k++] = g[0]; f[k++] = g[1]; f[k++] = this.x[0]; f[k] = this.x[1];
  }
  tri(a, b, c, ca = this.c, cb = ca, cc = ca) { const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); this.v(a, n, ca); this.v(b, n, cb); this.v(c, n, cc); return this; }
  // a flat four-corner sheet; two colours: the first two corners and the last two
  quad(a, b, c, d, c1 = this.c, c2 = c1) { this.tri(a, b, c, c1, c1, c2); this.tri(a, c, d, c1, c2, c2); return this; }
  surf(nu, nv, f, ch) {
    const Q = [], E = .002; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), vv = clamp(v, E * 2, 1 - E * 2), du = V.sub(f(u + E, vv), f(u - E, vv)), dv = V.sub(f(u, vv + E), f(u, vv - E)); Q.push([p, V.norm(V.cross(du, dv)), ch ? C_(ch(p, u, v)) : this.c]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = Q[j * (nu + 1) + i], b = Q[j * (nu + 1) + i + 1], c = Q[(j + 1) * (nu + 1) + i + 1], d = Q[(j + 1) * (nu + 1) + i]; for (const q of [a, b, c, a, c, d]) this.v(q[0], q[1], q[2]); }
    return this;
  }
  ell(x, y, z, rx, ry = rx, rz = rx, nu = 10, nv = 7, ch) { return this.surf(nu, nv, (u, v) => { const a = u * TAU, b = v * PI, s = Math.sin(b); return [x + Math.cos(a) * s * rx, y - Math.cos(b) * ry, z + Math.sin(a) * s * rz]; }, ch); }
  // pr: [[radius, height], ...] turned round the y axis
  lathe(pr, seg = 12, ch) { const n = pr.length - 1; return this.surf(seg, n, (u, v) => { const q = clamp(v, 0, 1) * n, i = Math.min(n - 1, Math.floor(q)), t = q - i, r = lerp(pr[i][0], pr[i + 1][0], t), a = u * TAU; return [Math.cos(a) * r, lerp(pr[i][1], pr[i + 1][1], t), Math.sin(a) * r]; }, ch); }
  tube(pts, rad, seg = 7, hint = [1, 0, 0], ch) {
    const n = pts.length - 1, r = typeof rad === 'number' ? pts.map(() => rad) : rad, T = pts.map((_, i) => V.norm(V.sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])));
    return this.surf(seg, n, (u, v) => { const q = clamp(v, 0, 1) * n, i = Math.min(n - 1, Math.floor(q)), t = q - i, [X, , Z] = axisBasis(V.lerp(T[i], T[i + 1], t), hint), a = u * TAU, R0 = lerp(r[i], r[i + 1], t); return V.add(V.lerp(pts[i], pts[i + 1], t), V.add(V.mul(X, Math.cos(a) * R0), V.mul(Z, Math.sin(a) * R0))); }, ch);
  }
  box(w, h, d, c2 = this.c) {     // stands on y = 0; the second colour is the top edge's
    const x = w / 2, z = d / 2, p = [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [-x, h, -z], [x, h, -z], [x, h, z], [-x, h, z]];
    for (const [a, b, c, e] of [[3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]]) this.quad(p[a], p[b], p[c], p[e], this.c, c2); this.quad(p[7], p[6], p[5], p[4], c2); return this.quad(p[0], p[1], p[2], p[3]);
  }
  gem(x, y, z, r) { const p = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]].map(q => [x + q[0], y, z + q[2]]), t = [x, y + r, z], b = [x, y - r, z]; for (let i = 0; i < 4; i++) { this.tri(p[(i + 1) % 4], p[i], t); this.tri(p[i], p[(i + 1) % 4], b); } return this; }      // a small bulb
  // a fat star, five points, bulging in the middle; k2 is the colour of the shaded side of each point
  star(r, th = r * .3, q = .5, k2) { const o = []; for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, k = i % 2 ? r * q : r; o.push([Math.cos(a) * k, Math.sin(a) * k, 0]); } for (const s of [1, -1]) for (let i = 0; i < 10; i++) { const c = k2 && (i % 2) ? k2 : this.c; this.tri(o[i], o[(i + 1) % 10], [0, 0, s * th], c); } return this; }
  mesh(a, s = 1, ao) { const e0 = this.e, x0 = this.x; for (let i = 0; i < a.length; i += STRIDE) { if (ao) this.x = [ao(a[i], a[i + 1], a[i + 2]), -1]; this.v([a[i] * s, a[i + 1] * s, a[i + 2] * s], [a[i + 3], a[i + 4], a[i + 5]], [a[i + 6], a[i + 7], a[i + 8]], a[i + 9]); } this.e = e0; this.x = x0; return this; }   // another part, through the current transform
  done() { const o = this.f.slice(0, this.n); this.f = null; return o; }
}
const mk = fn => { const b = new MB(); fn(b); return b.done(); };
// a fir under heavy snow: drooping skirts, dark underneath, white on top. snow 0..1
function fir(b, h, r, tiers, seg, snow, seed, dark = 'pine') {
  const H = i => hash2(i, seed * 13 + 5); b.col('trunk').lathe([[r * .1, -.3], [r * .085, h * .2]], 5);
  if (seg < 7) { for (let i = 0; i < 3; i++) { const y = h * (.10 + i * .27), rr = r * (.98 - i * .3), t = i === 2 ? h : y + h * .46; for (let j = 0; j < seg; j++) { const a = j / seg * TAU, c = (j + 1) / seg * TAU; b.v([Math.cos(a) * rr, y, Math.sin(a) * rr], [Math.cos(a), .5, Math.sin(a)], mixc(dark, 'snow2', snow * .3)); b.v([Math.cos(c) * rr, y, Math.sin(c) * rr], [Math.cos(c), .5, Math.sin(c)], mixc(dark, 'snow2', snow * .3)); b.v([0, t, 0], [0, 1, 0], mixc(dark, 'snow', snow)); } } return; }      // far away, in shadows and in the water
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers, dh = h * .88 / tiers, y = h * .12 + i * dh, rr = r * Math.pow(1 - f * .93, .92), top = Math.min(h, y + dh * 1.55), lean = H(i) * .05 * r, ph = H(i + 40) * 3;
    const pr = [[.34, .16], [1, -.10], [.90, .07], [.52, .48], [.03, 1]];
    b.surf(seg, 4, (u, v) => { const q = clamp(v, 0, 1) * 4, j = Math.min(3, Math.floor(q)), t = q - j, a = u * TAU, w = 1 + .15 * Math.sin(a * 3 + ph) + .09 * Math.sin(a * 5 + ph * 2.3), k = lerp(pr[j][0], pr[j + 1][0], t), rad = rr * k * lerp(1, w, k); return [Math.cos(a) * rad + lean, y + (top - y) * lerp(pr[j][1], pr[j + 1][1], t) - .10 * rr * k * k * w, Math.sin(a) * rad]; },
      (p, u, v) => { const j = Math.round(v * 4), n = .5 + .5 * Math.sin(u * TAU * 4 + i * 2 + ph); return j === 0 ? mixc(dark, 'black', .45) : j === 1 ? mixc(dark, 'snow2', snow * .22 * n) : mixc(dark, j === 2 ? 'snow2' : 'snow', snow * (j === 4 && i < tiers - 1 ? .5 : j === 2 ? .60 + .5 * n : .82 + .4 * n)); });
  }
}
