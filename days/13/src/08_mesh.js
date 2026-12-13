// =====================================================================================
//  Mesh builder: boxes, cylinders, cones and gable roofs from code, flat-shaded (PS1 facets),
//  with world-space UVs (one atlas tile a metre) and a local frame (place and turn about y;
//  props are authored facing north, -z). Optional per-vertex darkening (baked occlusion).
// =====================================================================================
class Builder {
  constructor(aoAt) {
    this.v = []; this.aoAt = aoAt || null;
    this.o = Builder.fresh();
    this.fr = [0, 0, 0, 0]; this.stack = [];
  }
  static fresh() { return { col: [1, 1, 1], tile: T.flat, emis: 0, uv: 1 }; }
  set(o) { Object.assign(this.o, o); return this; }
  with(o, fn) { const keep = Object.assign({}, this.o); Object.assign(this.o, o); fn(); this.o = keep; return this; }
  at(x, y, z, ry, fn) { this.stack.push(this.fr); const p = this.xf(x, y, z); this.fr = [p[0], p[1], p[2], this.fr[3] + (ry || 0)]; fn(); this.fr = this.stack.pop(); return this; }
  xf(x, y, z) { const [ox, oy, oz, r] = this.fr, c = Math.cos(r), s = Math.sin(r); return [ox + x * c - z * s, oy + y, oz + x * s + z * c]; }
  get count() { return this.v.length / VSTRIDE; }
  vert(p, n, uv) {
    const o = this.o, ao = this.aoAt ? this.aoAt(p[0], p[1], p[2], n) : 1, c = o.col;
    this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0] * ao, c[1] * ao, c[2] * ao, uv[0], uv[1], o.tile, o.emis);
  }
  normal(a, b, c) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  }
  // a flat quad a-b-c-d, counter-clockwise seen from the front
  quad(a, b, c, d, ua, ub, uc, ud) { const n = this.normal(a, b, d); this.vert(a, n, ua); this.vert(b, n, ub); this.vert(c, n, uc); this.vert(a, n, ua); this.vert(c, n, uc); this.vert(d, n, ud); }
  tri(a, b, c, ua, ub, uc) { const n = this.normal(a, b, c); this.vert(a, n, ua); this.vert(b, n, ub); this.vert(c, n, uc); }
  // local-frame quad from four local points, uv by size
  lquad(a, b, c, d, w = 1, h = 1) { this.quad(this.xf(...a), this.xf(...b), this.xf(...c), this.xf(...d), [0, h], [w, h], [w, 0], [0, 0]); return this; }
  // a flat rectangle in the local xy plane at depth z, facing -z (dir -1, the default) or +z (dir 1); the texture reads upright from the front
  face(x0, y0, x1, y1, z, dir = -1, w = 1, h = 1) {
    if (dir < 0) return this.lquad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], w, h);
    return this.lquad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], w, h);
  }
  // axis-aligned box in the local frame; skip: faces to leave out ('px nx py ny pz nz'); fit: one tile across each face
  box(x0, y0, z0, x1, y1, z1, skip = '', fit = false) {
    const s = this.o.uv, W_ = x1 - x0, H = y1 - y0, D = z1 - z0, L = (a, b, t) => a + (b - a) * t;
    const face = (name, P, U, V) => {
      if (skip.includes(name)) return;
      const pt = (u, v) => this.xf(...P(u, v)), uv = (u, v) => fit ? [u, 1 - v] : [u * U * s, (1 - v) * V * s];
      this.quad(pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1), uv(0, 0), uv(1, 0), uv(1, 1), uv(0, 1));
    };
    face('pz', (u, v) => [L(x0, x1, u), L(y0, y1, v), z1], W_, H);
    face('nz', (u, v) => [L(x1, x0, u), L(y0, y1, v), z0], W_, H);
    face('px', (u, v) => [x1, L(y0, y1, v), L(z1, z0, u)], D, H);
    face('nx', (u, v) => [x0, L(y0, y1, v), L(z0, z1, u)], D, H);
    face('py', (u, v) => [L(x0, x1, u), y1, L(z1, z0, v)], W_, D);
    face('ny', (u, v) => [L(x0, x1, u), y0, L(z0, z1, v)], W_, D);
    return this;
  }
  cbox(cx, cy, cz, sx, sy, sz, skip, fit) { return this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, skip, fit); }
  // flat-shaded frustum/cylinder/cone around y; r1 is the top radius (0 for a cone)
  cyl(cx, y0, cz, r0, r1, h, seg = 6, caps = 'tb', a0 = 0) {
    const P = (a, r, y) => this.xf(cx + Math.sin(a) * r, y, cz - Math.cos(a) * r), s = this.o.uv;
    for (let i = 0; i < seg; i++) {
      const a = a0 + i / seg * TAU, b = a0 + (i + 1) / seg * TAU, u0 = i / seg * TAU * Math.max(r0, .05) * s, u1 = (i + 1) / seg * TAU * Math.max(r0, .05) * s;
      if (r1 > 0) this.quad(P(b, r0, y0), P(a, r0, y0), P(a, r1, y0 + h), P(b, r1, y0 + h), [u1, h * s], [u0, h * s], [u0, 0], [u1, 0]);
      else this.tri(P(b, r0, y0), P(a, r0, y0), P(a, 0, y0 + h), [u1, h * s], [u0, h * s], [(u0 + u1) / 2, 0]);
      if (caps.includes('b') && r0 > 0) this.tri(P(a, r0, y0), P(b, r0, y0), this.xf(cx, y0, cz), [Math.sin(a) * r0 * s, Math.cos(a) * r0 * s], [Math.sin(b) * r0 * s, Math.cos(b) * r0 * s], [0, 0]);
      if (caps.includes('t') && r1 > 0) this.tri(P(b, r1, y0 + h), P(a, r1, y0 + h), this.xf(cx, y0 + h, cz), [Math.sin(b) * r1 * s, Math.cos(b) * r1 * s], [Math.sin(a) * r1 * s, Math.cos(a) * r1 * s], [0, 0]);
    }
    return this;
  }
  // a cylinder lying along x (wheels, logs): centre, radius, half-length
  xcyl(cx, cy, cz, r, hl, seg = 8, capTile) {
    const P = (a, x) => this.xf(x, cy + Math.cos(a) * r, cz + Math.sin(a) * r), s = this.o.uv;
    for (let i = 0; i < seg; i++) {
      const a = i / seg * TAU, b = (i + 1) / seg * TAU;
      this.quad(P(a, cx + hl), P(a, cx - hl), P(b, cx - hl), P(b, cx + hl), [0, 0], [hl * 2 * s, 0], [hl * 2 * s, r * s], [0, r * s]);
    }
    const keep = this.o.tile; if (capTile !== undefined) this.o.tile = capTile;
    for (let i = 0; i < seg; i++) {
      const a = i / seg * TAU, b = (i + 1) / seg * TAU, uv = t => [.5 + Math.sin(t) * .5, .5 + Math.cos(t) * .5];
      this.tri(P(b, cx + hl), this.xf(cx + hl, cy, cz), P(a, cx + hl), uv(b), [.5, .5], uv(a));
      this.tri(P(a, cx - hl), this.xf(cx - hl, cy, cz), P(b, cx - hl), uv(a), [.5, .5], uv(b));
    }
    this.o.tile = keep; return this;
  }
  // gable roof over x0..x1 (ridge along x) and z0..z1, eaves at y0, ridge h above; with the gable ends
  roof(x0, x1, z0, z1, y0, h, gableTile) {
    const zm = (z0 + z1) / 2, s = this.o.uv, slope = Math.hypot(h, (z1 - z0) / 2);
    this.lquad([x0, y0, z1], [x1, y0, z1], [x1, y0 + h, zm], [x0, y0 + h, zm], (x1 - x0) * s, slope * s);
    this.lquad([x1, y0, z0], [x0, y0, z0], [x0, y0 + h, zm], [x1, y0 + h, zm], (x1 - x0) * s, slope * s);
    // undersides
    this.lquad([x0, y0, z1], [x0, y0 + h, zm], [x1, y0 + h, zm], [x1, y0, z1], 1, 1);
    this.lquad([x1, y0, z0], [x1, y0 + h, zm], [x0, y0 + h, zm], [x0, y0, z0], 1, 1);
    if (gableTile !== undefined) this.with({ tile: gableTile }, () => {
      const a = this.xf(x0, y0, z0), b = this.xf(x0, y0, z1), c = this.xf(x0, y0 + h, zm), d = this.xf(x1, y0, z1), e = this.xf(x1, y0, z0), f = this.xf(x1, y0 + h, zm);
      const w = (z1 - z0) * s;
      this.tri(a, b, c, [0, h * s], [w, h * s], [w / 2, 0]); this.tri(d, e, f, [0, h * s], [w, h * s], [w / 2, 0]);
    });
    return this;
  }
  out() { return new Float32Array(this.v); }
}
