// =====================================================================================
//  Mesh builder: chunky flat-shaded primitives from code (boxes with tapers, cylinders and
//  cones, low-poly spheres, tori), each with an optional ink outline: an enlarged copy of the
//  same primitive with its winding flipped, so only its back shows as a dark rim (inverted hull).
//  Output: Float32Array, STRIDE floats a vertex: pos3 nrm3 rgb emissive.
// =====================================================================================
class MB {
  constructor() { this.d = []; this.m = M4.make(); this.st = []; this.c = [1, 1, 1]; this.e = 0; this.ol = 0; this.flip = false; this.olc = C.outline; }
  col(c, e = 0) { this.c = typeof c === 'string' ? (C[c] || hexc(c)) : c; this.e = e; return this; }
  line(t) { this.ol = t; return this; }
  push() { this.st.push(this.m.slice()); return this; }
  pop() { this.m = this.st.pop(); return this; }
  t(x, y, z) { M4child(this.m, this.m.slice(), x, y, z); return this; }
  r(ry, rx = 0, rz = 0) { M4child(this.m, this.m.slice(), 0, 0, 0, ry, rx, rz); return this; }
  sc(s) { M4child(this.m, this.m.slice(), 0, 0, 0, 0, 0, 0, s); return this; }
  // run fn in a local frame
  at(x, y, z, ry, rx, rz, fn) { this.push(); M4child(this.m, this.m.slice(), x, y, z, ry || 0, rx || 0, rz || 0); fn(); return this.pop(); }
  tri(a, b, c) {
    const m = this.m, A = M4.pt(m, a[0], a[1], a[2]), B0 = M4.pt(m, b[0], b[1], b[2]), C0 = M4.pt(m, c[0], c[1], c[2]);
    let P = A, Q = B0, S = C0; if (this.flip) { Q = C0; S = B0; }
    const n = V.norm(V.cross(V.sub(Q, P), V.sub(S, P)));
    const col = this.flip ? this.olc : this.c, e = this.flip ? 0 : this.e;
    for (const p of [P, Q, S]) this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2], e);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  // run gen(grow) once normally and, if outlined, once more grown by the outline width with flipped faces
  _o(gen) { gen(0); if (this.ol > 0) { this.flip = true; gen(this.ol); this.flip = false; } return this; }
  // box centred at the origin; top face scaled by tx, tz (a taper); w h d full sizes
  box(w, h, d, tx = 1, tz = 1) {
    return this._o(g => {
      const x = w / 2 + g, y = h / 2 + g, z = d / 2 + g, X = x * tx + (tx < 1 ? g * (1 - tx) : 0), Z = z * tz + (tz < 1 ? g * (1 - tz) : 0);
      const p = [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], [-X, y, -Z], [X, y, -Z], [X, y, Z], [-X, y, Z]];
      const f = (a, b, c, e) => this.quad(p[a], p[b], p[c], p[e]);
      f(3, 2, 6, 7); f(1, 0, 4, 5); f(2, 1, 5, 6); f(0, 3, 7, 4); f(7, 6, 5, 4); f(0, 1, 2, 3);
    });
  }
  // cylinder / cone / frustum along +y from 0 to h; seg sides; caps
  cyl(r0, r1, h, seg = 8, rot = 0) {
    return this._o(g => {
      const a0 = r0 + g, a1 = r1 > 0 ? r1 + g : 0, y0 = -g, y1 = h + g * (r1 > 0 ? 1 : 1.6);
      for (let i = 0; i < seg; i++) {
        const t0 = rot + i / seg * TAU, t1 = rot + (i + 1) / seg * TAU, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
        const b0 = [c0 * a0, y0, s0 * a0], b1 = [c1 * a0, y0, s1 * a0], u0 = [c0 * a1, y1, s0 * a1], u1 = [c1 * a1, y1, s1 * a1];
        if (a1 > 0) this.quad(b1, b0, u0, u1); else this.tri(b1, b0, u0);
        this.tri([0, y0, 0], b0, b1);
        if (a1 > 0) this.tri([0, y1, 0], u1, u0);
      }
    });
  }
  // low-poly ellipsoid centred at the origin
  sph(rx, ry = rx, rz = rx, seg = 8, rings = 5) {
    return this._o(g => {
      const X = rx + g, Y = ry + g, Z = rz + g, P = (i, j) => { const th = j / rings * PI, ph = i / seg * TAU; return [Math.sin(th) * Math.cos(ph) * X, Math.cos(th) * Y, Math.sin(th) * Math.sin(ph) * Z]; };
      for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
        const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
        if (j === 0) this.tri(a, c, d); else if (j === rings - 1) this.tri(a, b, d); else this.quad(a, b, c, d);
      }
    });
  }
  // torus in the xz plane (R ring radius, r tube radius); arc < TAU makes an open ring
  torus(Rr, r, seg = 12, sides = 5, arc = TAU) {
    return this._o(g => {
      const rr2 = r + g, P = (i, j) => { const u = i / seg * arc, v = j / sides * TAU, k = Rr + Math.cos(v) * rr2; return [Math.cos(u) * k, Math.sin(v) * rr2, Math.sin(u) * k]; };
      for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) this.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j));
    });
  }
  // triangular prism roof along z: width w (x), height h, length d
  roof(w, h, d, over = 0) {
    return this._o(g => {
      const x = w / 2 + over + g, z = d / 2 + g, y = h + g;
      const a = [-x, -g, -z], b = [x, -g, -z], c = [x, -g, z], e = [-x, -g, z], t0 = [0, y, -z], t1 = [0, y, z];
      this.tri(e, c, t1); this.tri(b, a, t0);
      this.quad(c, b, t0, t1); this.quad(a, e, t1, t0); this.quad(a, b, c, e);
    });
  }
  done() { return new Float32Array(this.d); }
}
// a model part: mesh in local coordinates, drawn through a matrix built each frame
const mk = fn => { const b = new MB(); fn(b); return b.done(); };
