// =====================================================================================
//  Mesh builder: boxes, cylinders, cones, low-poly balls (lathes) and gable roofs from code,
//  flat-shaded, coloured per vertex, in a local frame (place and turn about y). Each vertex
//  also carries a smoothed normal for the outline hull (open pieces like panes and rugs set
//  ol: false and stay out of it).
// =====================================================================================
class Builder {
  constructor() { this.v = []; this.o = { col: [1, 1, 1], mat: 0, ol: true }; this.fr = [0, 0, 0, 0]; this.stack = []; }
  set(o) { Object.assign(this.o, o); return this; }
  with(o, fn) { const keep = Object.assign({}, this.o); Object.assign(this.o, o); fn(); this.o = keep; return this; }
  c(h, mat) { this.o.col = typeof h === 'string' ? hex(h) : h; if (mat !== undefined) this.o.mat = mat; return this; }
  at(x, y, z, ry, fn) { this.stack.push(this.fr); const p = this.xf(x, y, z); this.fr = [p[0], p[1], p[2], this.fr[3] + (ry || 0)]; fn(); this.fr = this.stack.pop(); return this; }
  xf(x, y, z) { const [ox, oy, oz, r] = this.fr, c = Math.cos(r), s = Math.sin(r); return [ox + x * c - z * s, oy + y, oz + x * s + z * c]; }
  get count() { return this.v.length / VSTRIDE; }
  vert(p, n) { const o = this.o, c = o.col; this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], o.mat, o.ol ? 1 : 0, 0, 0); }
  normal(a, b, c) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  }
  // a triangle with a colour per corner
  triC(a, b, c, ca, cb, cc) { const n = this.normal(a, b, c), k = this.o.col; this.o.col = ca; this.vert(a, n); this.o.col = cb; this.vert(b, n); this.o.col = cc; this.vert(c, n); this.o.col = k; return this; }
  tri(a, b, c) { const n = this.normal(a, b, c); this.vert(a, n); this.vert(b, n); this.vert(c, n); return this; }
  quad(a, b, c, d) { const n = this.normal(a, b, d); this.vert(a, n); this.vert(b, n); this.vert(c, n); this.vert(a, n); this.vert(c, n); this.vert(d, n); return this; }
  lquad(a, b, c, d) { return this.quad(this.xf(...a), this.xf(...b), this.xf(...c), this.xf(...d)); }
  // a flat rectangle in the local xy plane at depth z facing -z (dir -1) or +z (dir 1)
  face(x0, y0, x1, y1, z, dir = -1) {
    return dir < 0 ? this.lquad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]) : this.lquad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  }
  // flat rectangle on the ground plane (y), facing up
  flat(x0, z0, x1, z1, y) { return this.lquad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]); }
  box(x0, y0, z0, x1, y1, z1, skip = '') {
    const P = (x, y, z) => [x, y, z];
    if (!skip.includes('pz')) this.lquad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1));
    if (!skip.includes('nz')) this.lquad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0));
    if (!skip.includes('px')) this.lquad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1));
    if (!skip.includes('nx')) this.lquad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0));
    if (!skip.includes('py')) this.lquad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0));
    if (!skip.includes('ny')) this.lquad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1));
    return this;
  }
  cbox(cx, cy, cz, sx, sy, sz, skip) { return this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, skip); }
  // a box turned about y by a (local), centred at (cx, cy, cz)
  rbox(cx, cy, cz, sx, sy, sz, a) { return this.at(cx, cy, cz, a, () => this.cbox(0, 0, 0, sx, sy, sz)); }
  // flat-shaded frustum / cone round y; r1 = top radius (0 for a cone)
  cyl(cx, y0, cz, r0, r1, h, seg = 7, caps = 'tb', a0 = 0) {
    const P = (a, r, y) => this.xf(cx + Math.sin(a) * r, y, cz - Math.cos(a) * r);
    for (let i = 0; i < seg; i++) {
      const a = a0 + i / seg * TAU, b = a0 + (i + 1) / seg * TAU;
      if (r1 > 0) this.quad(P(b, r0, y0), P(a, r0, y0), P(a, r1, y0 + h), P(b, r1, y0 + h));
      else this.tri(P(b, r0, y0), P(a, r0, y0), P(a, 0, y0 + h));
      if (caps.includes('b') && r0 > 0) this.tri(P(a, r0, y0), P(b, r0, y0), this.xf(cx, y0, cz));
      if (caps.includes('t') && r1 > 0) this.tri(P(b, r1, y0 + h), P(a, r1, y0 + h), this.xf(cx, y0 + h, cz));
    }
    return this;
  }
  // a cylinder lying along local x (logs, rungs): centre, radius, half-length
  xcyl(cx, cy, cz, r, hl, seg = 6) {
    const P = (a, x) => this.xf(x, cy + Math.cos(a) * r, cz + Math.sin(a) * r);
    for (let i = 0; i < seg; i++) {
      const a = i / seg * TAU, b = (i + 1) / seg * TAU;
      this.quad(P(a, cx + hl), P(a, cx - hl), P(b, cx - hl), P(b, cx + hl));
      this.tri(P(b, cx + hl), this.xf(cx + hl, cy, cz), P(a, cx + hl)); this.tri(P(a, cx - hl), this.xf(cx - hl, cy, cz), P(b, cx - hl));
    }
    return this;
  }
  // a cylinder along local z
  zcyl(cx, cy, cz, r, hl, seg = 6) { return this.at(cx, cy, cz, PI / 2, () => this.xcyl(0, 0, 0, r, hl, seg)); }
  // a lathe round y: profile [[r, y], ...] from bottom to top; sx/sz squash it
  lathe(cx, cy, cz, prof, seg = 8, sx = 1, sz = 1, a0 = 0) {
    const P = (a, r, y) => this.xf(cx + Math.sin(a) * r * sx, cy + y, cz - Math.cos(a) * r * sz);
    for (let i = 0; i < seg; i++) {
      const a = a0 + i / seg * TAU, b = a0 + (i + 1) / seg * TAU;
      for (let k = 0; k + 1 < prof.length; k++) {
        const [r0, y0] = prof[k], [r1, y1] = prof[k + 1];
        if (r0 < 1e-4) this.tri(P(b, r1, y1), P(a, 0, y0), P(a, r1, y1));
        else if (r1 < 1e-4) this.tri(P(b, r0, y0), P(a, r0, y0), P(a, 0, y1));
        else this.quad(P(b, r0, y0), P(a, r0, y0), P(a, r1, y1), P(b, r1, y1));
      }
    }
    return this;
  }
  // a cone from a base disc at a (radius r) to a tip at b, any direction (noses, beaks)
  spike(ax, ay, az, bx, by, bz, r, seg = 5) {
    const d = [bx - ax, by - ay, bz - az], l = Math.hypot(...d), f = d.map(v => v / l);
    const up = Math.abs(f[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    let u = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]; const ul = Math.hypot(...u); u = u.map(v => v / ul);
    const w = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
    const P = a => this.xf(ax + (u[0] * Math.cos(a) + w[0] * Math.sin(a)) * r, ay + (u[1] * Math.cos(a) + w[1] * Math.sin(a)) * r, az + (u[2] * Math.cos(a) + w[2] * Math.sin(a)) * r);
    const tip = this.xf(bx, by, bz), base = this.xf(ax, ay, az);
    for (let i = 0; i < seg; i++) { const a = i / seg * TAU, c = (i + 1) / seg * TAU; this.tri(P(a), P(c), tip); this.tri(P(c), P(a), base); }
    return this;
  }
  ball(cx, cy, cz, r, seg = 8, rings = 5, sy = 1) {
    const prof = []; for (let k = 0; k <= rings; k++) { const t = -PI / 2 + k / rings * PI; prof.push([Math.cos(t) * r, Math.sin(t) * r * sy]); }
    prof[0][0] = 0; prof[rings][0] = 0;
    return this.lathe(cx, cy, cz, prof, seg, 1, 1, PI / seg);
  }
  // a gable roof, ridge along local x, eaves at y0, ridge h above, sloped slabs `th` thick
  roof(x0, x1, z0, z1, y0, h, th) {
    const zm = (z0 + z1) / 2;
    this.lquad([x0, y0, z1], [x1, y0, z1], [x1, y0 + h, zm], [x0, y0 + h, zm]);
    this.lquad([x1, y0, z0], [x0, y0, z0], [x0, y0 + h, zm], [x1, y0 + h, zm]);
    this.lquad([x0, y0 - th, z1], [x0, y0, z1], [x0, y0 + h, zm], [x0, y0 + h - th, zm]);
    this.lquad([x1, y0, z1], [x1, y0 - th, z1], [x1, y0 + h - th, zm], [x1, y0 + h, zm]);
    this.lquad([x1, y0 - th, z0], [x1, y0, z0], [x1, y0 + h, zm], [x1, y0 + h - th, zm]);
    this.lquad([x0, y0, z0], [x0, y0 - th, z0], [x0, y0 + h - th, zm], [x0, y0 + h, zm]);
    this.lquad([x0, y0 - th, z1], [x0, y0 + h - th, zm], [x1, y0 + h - th, zm], [x1, y0 - th, z1]);
    this.lquad([x1, y0 - th, z0], [x1, y0 + h - th, zm], [x0, y0 + h - th, zm], [x0, y0 - th, z0]);
    this.lquad([x0, y0 - th, z1], [x1, y0 - th, z1], [x1, y0, z1], [x0, y0, z1]);
    this.lquad([x1, y0 - th, z0], [x0, y0 - th, z0], [x0, y0, z0], [x1, y0, z0]);
    return this;
  }
  // a gable end (triangle) at local x, facing +x (dir 1) or -x
  gable(x, z0, z1, y0, h, dir) {
    const zm = (z0 + z1) / 2, a = [x, y0, z0], b = [x, y0, z1], c = [x, y0 + h, zm];
    return dir > 0 ? this.tri(this.xf(...b), this.xf(...a), this.xf(...c)) : this.tri(this.xf(...a), this.xf(...b), this.xf(...c));
  }
  // the vertex data, with smoothed normals (averaged per position) for the outline hull
  out() {
    const v = this.v, n = v.length / VSTRIDE, acc = new Map(), key = i => `${Math.round(v[i] * 500)},${Math.round(v[i + 1] * 500)},${Math.round(v[i + 2] * 500)}`;
    for (let k = 0; k < n; k++) { const i = k * VSTRIDE; if (!v[i + 10]) continue; const kk = key(i); let a = acc.get(kk); if (!a) acc.set(kk, a = [0, 0, 0]); a[0] += v[i + 3]; a[1] += v[i + 4]; a[2] += v[i + 5]; }
    for (let k = 0; k < n; k++) {
      const i = k * VSTRIDE; if (!v[i + 10]) { v[i + 10] = v[i + 11] = v[i + 12] = 0; continue; }
      const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]);
      if (l >= .05) { v[i + 10] = a[0] / l; v[i + 11] = a[1] / l; v[i + 12] = a[2] / l; }
      // opposite faces meeting at a point (a lid on a tin): use the face's own normal, never zero (a zero one is dropped by the shader and smears its triangle)
      else { v[i + 10] = v[i + 3]; v[i + 11] = v[i + 4]; v[i + 12] = v[i + 5]; }
    }
    return new Float32Array(v);
  }
}
