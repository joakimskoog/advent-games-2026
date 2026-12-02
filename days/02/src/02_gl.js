// =====================================================================================
//  Tiny WebGL batcher: coloured triangles in world space, one shader, two blend modes
// =====================================================================================
class Gfx {
  constructor(canvas) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL is not available on this device.');
    this.gl = gl; this.canvas = canvas;
    const vs = 'attribute vec2 p;attribute vec4 c;uniform vec4 v;varying vec4 vc;void main(){gl_Position=vec4((p.x-v.x)*v.z,(p.y-v.y)*v.w,0.,1.);vc=c;}';
    const fs = 'precision mediump float;varying vec4 vc;void main(){gl_FragColor=vc;}';
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    this.uV = gl.getUniformLocation(pr, 'v');
    this.cap = 65536 * 3; this.data = new Float32Array(this.cap * 6); this.n = 0;
    this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    const ap = gl.getAttribLocation(pr, 'p'), ac = gl.getAttribLocation(pr, 'c');
    gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(ac); gl.vertexAttribPointer(ac, 4, gl.FLOAT, false, 24, 8);
    gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    this.additive = false; this.setBlend(false);
    this.calls = 0; this.tris = 0; this.w = 1; this.h = 1;
  }
  resize(w, h, dpr) {
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.w = w; this.h = h; this.gl.viewport(0, 0, W, H);
  }
  begin(bg) { const gl = this.gl; gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); this.calls = 0; this.tris = 0; }
  // world view: centre (cx, cy), scale in pixels per unit
  view(cx, cy, ppu) { this.flush(); this.vx = cx; this.vy = cy; this.ppu = ppu; this.gl.uniform4f(this.uV, cx, cy, 2 * ppu / this.w, 2 * ppu / this.h); }
  screen() { this.view(this.w / 2, this.h / 2, 1); }
  setBlend(add) { this.flush(); const gl = this.gl; this.additive = add; if (add) gl.blendFunc(gl.SRC_ALPHA, gl.ONE); else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
  flush() {
    if (!this.n) return; const gl = this.gl;
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.n * 6));
    gl.drawArrays(gl.TRIANGLES, 0, this.n); this.calls++; this.tris += this.n / 3; this.n = 0;
  }
  v(x, y, c) { if (this.n >= this.cap) this.flush(); const d = this.data, o = this.n * 6; d[o] = x; d[o + 1] = y; d[o + 2] = c[0]; d[o + 3] = c[1]; d[o + 4] = c[2]; d[o + 5] = c[3]; this.n++; }
  tri(x1, y1, x2, y2, x3, y3, c, c2, c3) { if (this.n + 3 > this.cap) this.flush(); this.v(x1, y1, c); this.v(x2, y2, c2 || c); this.v(x3, y3, c3 || c); }
  // quad a-b-c-d (counter-clockwise), optional per-corner colours
  quad(ax, ay, bx, by, cx, cy, dx, dy, ca, cb, cc, cd) { cb = cb || ca; cc = cc || cb; cd = cd || cc; this.tri(ax, ay, bx, by, cx, cy, ca, cb, cc); this.tri(ax, ay, cx, cy, dx, dy, ca, cc, cd); }
  rect(x, y, w, h, c, ctop) { this.quad(x, y, x + w, y, x + w, y + h, x, y + h, c, c, ctop || c, ctop || c); }
  circle(x, y, r, c, cedge, seg) {
    seg = seg || Math.max(10, Math.min(40, Math.round(r * (this.ppu || 1) * .6)));
    const ce = cedge || c; let px = x + r, py = y;
    for (let i = 1; i <= seg; i++) { const a = i / seg * TAU, nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r; this.tri(x, y, px, py, nx, ny, c, ce, ce); px = nx; py = ny; }
  }
  line(x1, y1, x2, y2, w, c, c2) {
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w * .5, ny = dx / l * w * .5;
    this.quad(x1 + nx, y1 + ny, x1 - nx, y1 - ny, x2 - nx, y2 - ny, x2 + nx, y2 + ny, c, c, c2 || c, c2 || c);
  }
  // local transform helpers for rigid shapes: points given in a frame (ox, oy, angle, scale)
  poly(pts, c, fr) { // convex fan
    const [ox, oy, ca, sa, s] = fr; const tx = i => ox + (pts[i] * ca - pts[i + 1] * sa) * s, ty = i => oy + (pts[i] * sa + pts[i + 1] * ca) * s;
    for (let i = 2; i + 3 < pts.length; i += 2) this.tri(tx(0), ty(0), tx(i), ty(i), tx(i + 2), ty(i + 2), c);
  }
}
const frame = (ox, oy, ang, s = 1) => [ox, oy, Math.cos(ang), Math.sin(ang), s];
