// =====================================================================================
//  Mesh builder: boxes, cylinders and cones from code, flat-shaded (PS1 facets), with
//  world-space UVs (one atlas tile a metre), baked corner darkening and a room id per
//  vertex (the room the face looks into, so light never leaks through a wall).
// =====================================================================================
class Builder {
  constructor(roomAt, aoAt) {
    this.v = []; this.roomAt = roomAt || (() => 3); this.aoAt = aoAt || (() => 1);
    this.o = { col: [1, 1, 1], tile: T.flat, emis: 0, uv: 1, ao: false, room: -1, div: 0 };
    this.fr = [0, 0, 0, 0]; this.stack = [];
  }
  set(o) { Object.assign(this.o, o); return this; }
  with(o, fn) { const keep = Object.assign({}, this.o); Object.assign(this.o, o); fn(); this.o = keep; return this; }
  // local frame: origin and a turn about y (props are authored facing north, -z)
  at(x, y, z, ry, fn) { this.stack.push(this.fr); const p = this.xf(x, y, z); this.fr = [p[0], p[1], p[2], this.fr[3] + (ry || 0)]; fn(); this.fr = this.stack.pop(); return this; }
  xf(x, y, z) { const [ox, oy, oz, r] = this.fr, c = Math.cos(r), s = Math.sin(r); return [ox + x * c - z * s, oy + y, oz + x * s + z * c]; }
  xn(x, y, z) { const r = this.fr[3], c = Math.cos(r), s = Math.sin(r); return [x * c - z * s, y, x * s + z * c]; }
  get count() { return this.v.length / VSTRIDE; }
  // the room of a face is taken at its centre, nudged along its normal, so a face never mixes two rooms
  faceRoom(c, n) { return this.o.room >= 0 ? this.o.room : this.roomAt(c[0] + n[0] * .2, c[2] + n[2] * .2); }
  vert(p, n, uv, room) {
    const o = this.o, ao = o.ao ? this.aoAt(p[0], p[1], p[2], n, room) : 1;
    const c = o.col; this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0] * ao, c[1] * ao, c[2] * ao, uv[0], uv[1], o.tile, room, o.emis);
  }
  // a flat quad a-b-c-d, counter-clockwise seen from the front; uvs per corner
  quad(a, b, c, d, ua, ub, uc, ud) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    const r = this.faceRoom([(a[0] + c[0]) / 2, 0, (a[2] + c[2]) / 2], n);
    this.vert(a, n, ua, r); this.vert(b, n, ub, r); this.vert(c, n, uc, r); this.vert(a, n, ua, r); this.vert(c, n, uc, r); this.vert(d, n, ud, r);
  }
  tri(a, b, c, ua, ub, uc) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    const r = this.faceRoom([(a[0] + b[0] + c[0]) / 3, 0, (a[2] + b[2] + c[2]) / 3], n);
    this.vert(a, n, ua, r); this.vert(b, n, ub, r); this.vert(c, n, uc, r);
  }
  // axis-aligned box in the local frame; skip: faces to leave out ('px nx py ny pz nz'); div: subdivide big faces (metres)
  box(x0, y0, z0, x1, y1, z1, skip = '') {
    const s = this.o.uv, unit = this.o.uvUnit, div = this.o.div;
    const face = (name, P, U, V, nu, nv) => {   // P(u,v) -> local point; U,V spans in metres
      if (skip.includes(name)) return;
      const cu = div ? Math.max(1, Math.round(U / div)) : 1, cv = div ? Math.max(1, Math.round(V / div)) : 1;
      for (let j = 0; j < cv; j++) for (let i = 0; i < cu; i++) {
        const a = [i / cu, j / cv], b = [(i + 1) / cu, j / cv], c = [(i + 1) / cu, (j + 1) / cv], d = [i / cu, (j + 1) / cv];
        const pt = q => this.xf(...P(q[0], q[1])), uv = q => unit ? [q[0] * (unit[0] || 1), (1 - q[1]) * (unit[1] || 1)] : [nu(q[0]) * s, nv(q[1]) * s];
        this.quad(pt(a), pt(b), pt(c), pt(d), uv(a), uv(b), uv(c), uv(d));
      }
    };
    const W = x1 - x0, H = y1 - y0, D = z1 - z0, wx = this.xf(x0, 0, z0);   // world anchor keeps planks continuous across boxes
    const L = (a, b, t) => a + (b - a) * t;
    face('pz', (u, v) => [L(x0, x1, u), L(y0, y1, v), z1], W, H, u => wx[0] + u * W, v => -(y0 + v * H));
    face('nz', (u, v) => [L(x1, x0, u), L(y0, y1, v), z0], W, H, u => -(wx[0] + (1 - u) * W), v => -(y0 + v * H));
    face('px', (u, v) => [x1, L(y0, y1, v), L(z1, z0, u)], D, H, u => -(wx[2] + (1 - u) * D), v => -(y0 + v * H));
    face('nx', (u, v) => [x0, L(y0, y1, v), L(z0, z1, u)], D, H, u => wx[2] + u * D, v => -(y0 + v * H));
    face('py', (u, v) => [L(x0, x1, u), y1, L(z1, z0, v)], W, D, u => wx[0] + u * W, v => wx[2] + (1 - v) * D);
    face('ny', (u, v) => [L(x0, x1, u), y0, L(z0, z1, v)], W, D, u => wx[0] + u * W, v => wx[2] + v * D);
    return this;
  }
  // box from centre and size
  cbox(cx, cy, cz, sx, sy, sz, skip) { return this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, skip); }
  // flat-shaded frustum/cylinder/cone around y; r1 is the top radius (0 for a cone)
  cyl(cx, y0, cz, r0, r1, h, seg = 6, caps = 'tb', a0 = 0) {
    const P = (a, r, y) => this.xf(cx + Math.sin(a) * r, y, cz - Math.cos(a) * r), s = this.o.uv;
    for (let i = 0; i < seg; i++) {
      const a = a0 + i / seg * TAU, b = a0 + (i + 1) / seg * TAU, u0 = i / seg * TAU * Math.max(r0, .05) * s, u1 = (i + 1) / seg * TAU * Math.max(r0, .05) * s;
      if (r1 > 0) this.quad(P(b, r0, y0), P(a, r0, y0), P(a, r1, y0 + h), P(b, r1, y0 + h), [u1, 0], [u0, 0], [u0, -h * s], [u1, -h * s]);
      else this.tri(P(b, r0, y0), P(a, r0, y0), P(a, 0, y0 + h), [u1, 0], [u0, 0], [(u0 + u1) / 2, -h * s]);
      if (caps.includes('b') && r0 > 0) this.tri(P(a, r0, y0), P(b, r0, y0), this.xf(cx, y0, cz), [Math.sin(a) * r0, Math.cos(a) * r0], [Math.sin(b) * r0, Math.cos(b) * r0], [0, 0]);
      if (caps.includes('t') && r1 > 0) this.tri(P(b, r1, y0 + h), P(a, r1, y0 + h), this.xf(cx, y0 + h, cz), [Math.sin(b) * r1, Math.cos(b) * r1], [Math.sin(a) * r1, Math.cos(a) * r1], [0, 0]);
    }
    return this;
  }
  out() { return new Float32Array(this.v); }
}
