// =====================================================================================
//  Brush: builds instance lists in a local frame (origin, scale, mirror). Figures are drawn
//  facing +x at their feet; at(x, y, s, flip) places and mirrors them. Tracks bounds.
// =====================================================================================
const INK_W = 0.45;
class Brush {
  constructor(cap = 1024) { this.f = new Float32Array(cap * 16); this.n = 0; this.flags = 0; this.alpha = 1; this.inkC = P.ink; this.inkW = INK_W; this.reset(); this.bounds(); }
  clear() { this.n = 0; return this; }
  at(x, y, s = 1, flip = 1) { this.ox = x; this.oy = y; this.s = s; this.fx = flip < 0 ? -1 : 1; return this; }
  reset() { this.flags = 0; this.alpha = 1; return this.at(0, 0, 1, 1); }
  bounds() { this.bx0 = this.by0 = Infinity; this.bx1 = this.by1 = -Infinity; }
  grow(k) {
    if ((this.n + k) * 16 <= this.f.length) return;
    const nf = new Float32Array(Math.max(this.f.length * 2, (this.n + k) * 16)); nf.set(this.f); this.f = nf;
  }
  // append a baked chunk of instances
  chunk(arr) { const k = arr.length / 16; this.grow(k); this.f.set(arr, this.n * 16); this.n += k; }
  bake() { return this.f.slice(0, this.n * 16); }
  // one instance in world space
  put(type, wx, wy, hx, hy, ang, p, c, k, bleed) {
    this.grow(1);
    const f = this.f, o = this.n++ * 16;
    f[o] = wx; f[o + 1] = wy; f[o + 2] = ang; f[o + 3] = type + this.flags * 16;
    f[o + 4] = hx; f[o + 5] = hy; f[o + 6] = p; f[o + 7] = bleed;
    f[o + 8] = c[0]; f[o + 9] = c[1]; f[o + 10] = c[2]; f[o + 11] = (c.length > 3 ? c[3] : 1) * this.alpha;
    if (k) { const ic = this.inkC; f[o + 12] = ic[0]; f[o + 13] = ic[1]; f[o + 14] = ic[2]; f[o + 15] = this.inkW * k; }
    else { f[o + 12] = f[o + 13] = f[o + 14] = 0; f[o + 15] = 0; }
    // axis-aligned bounds of the rotated shape (plus its soft edge)
    const ax = type === SHAPE.cap ? hx + hy : type === SHAPE.trap ? Math.max(hx, p) : type === SHAPE.tri ? hx + p : hx, ay = type === SHAPE.tri ? hy + p : hy;
    const ca = Math.abs(Math.cos(ang)), sa = Math.abs(Math.sin(ang)), pad = bleed + .5, ex = ca * ax + sa * ay + pad, ey = sa * ax + ca * ay + pad;
    if (wx - ex < this.bx0) this.bx0 = wx - ex; if (wx + ex > this.bx1) this.bx1 = wx + ex;
    if (wy - ey < this.by0) this.by0 = wy - ey; if (wy + ey > this.by1) this.by1 = wy + ey;
  }
  // one instance in the local frame (shapes symmetric about their own y axis mirror as angle -> -angle)
  prim(type, x, y, hx, hy, ang, p, c, k, bleed = 0, scaleP = true) {
    const s = this.s;
    this.put(type, this.ox + x * s * this.fx, this.oy + y * s, hx * s, hy * s, ang * this.fx, scaleP ? p * s : p, c, k, bleed * s);
  }
  ell(x, y, rx, ry, c, k = 1, a = 0) { this.prim(SHAPE.ell, x, y, rx, ry, a, 0, c, k); }
  dot(x, y, r, c) { this.prim(SHAPE.ell, x, y, r, r, 0, 0, c, 0); }
  box(x, y, hx, hy, r, c, k = 1, a = 0) { this.prim(SHAPE.box, x, y, hx, hy, a, r, c, k); }
  tri(x, y, hx, hy, r, c, k = 1, a = 0) { this.prim(SHAPE.tri, x, y, hx, hy, a, r, c, k); }        // apex at y - hy
  trap(x, y, bot, top, hy, c, k = 1, a = 0) { this.prim(SHAPE.trap, x, y, bot, hy, a, top, c, k); }  // bottom half width, top half width
  dome(x, y, hx, hy, c, k = 1, a = 0) { this.prim(SHAPE.dome, x, y, hx, hy, a, 0, c, k); }        // flat at y + hy
  ring(x, y, rx, ry, th, c, k = 0) { this.prim(SHAPE.ring, x, y, rx, ry, 0, th, c, k); }
  // tapered capsule between two local points: transform the ends first (mirroring swaps direction)
  seg(x1, y1, x2, y2, r1, r2, c, k = 1) {
    const s = this.s, ax = this.ox + x1 * s * this.fx, ay = this.oy + y1 * s, bx = this.ox + x2 * s * this.fx, by = this.oy + y2 * s;
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) / 2 || .01;
    this.put(SHAPE.cap, (ax + bx) / 2, (ay + by) / 2, L, r1 * s, Math.atan2(dy, dx), r2 / r1, c, k, 0);
  }
  // a polyline of capsules (branches, horns, ropes)
  path(pts, r1, r2, c, k = 1) { const n = pts.length / 2 - 1; for (let i = 0; i < n; i++) this.seg(pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3], lerp(r1, r2, i / n), lerp(r1, r2, (i + 1) / n), c, k); }
  // soft wash without ink: sky bands, snow shadows, smoke
  wash(type, x, y, hx, hy, c, bleed, ang = 0, p = 0) { this.prim(type, x, y, hx, hy, ang, p, c, 0, bleed); }
  shadow(x, y, rx, ry, a = .5) { this.wash(SHAPE.ell, x, y, rx, ry, withA(P.shadow, a), Math.min(rx, ry) * .9 + 1.5); }
  glow(x, y, r, c, a = 1, lit = 0) { const f = this.flags; this.flags = FLAG.glow | (lit ? FLAG.lit : 0); this.prim(SHAPE.ell, x, y, r, r, 0, 0, withA(c, a), 0); this.flags = f; }
}
