// =====================================================================================
//  Paint: a tiny WebGL2 storybook renderer. Every primitive is one instanced quad whose
//  fragment shader evaluates a signed distance field and paints it as watercolour:
//  wobbly edges, darker rims, wash blooms, soft bleeding, sepia ink and paper grain.
//  Instance layout (16 floats): cx cy angle type+flags*16 | hx hy p bleed | fill rgba | ink rgb inkWidth
// =====================================================================================
const SHAPE = { ell: 0, box: 1, cap: 2, tri: 3, trap: 4, dome: 5, ring: 6 };
// lit: untouched by the night tint (moon, stars, lamplight, the storybook frame)
const FLAG = { boil: 1, fine: 2, glow: 4, lit: 8 };
const PAINT_VS = `#version 300 es
layout(location=0) in vec2 q;
layout(location=1) in vec4 i0;
layout(location=2) in vec4 i1;
layout(location=3) in vec4 i2;
layout(location=4) in vec4 i3;
uniform vec4 uView;
uniform float uPx;
out vec2 vL;
out vec2 vW;
flat out vec4 vA;
flat out vec4 vB;
flat out vec4 vF;
flat out vec4 vK;
void main() {
  float typ = mod(i0.w, 16.0);
  float inkw = i3.w > 0.0 ? max(i3.w, uPx * 0.7) : 0.0;
  float pad = inkw + i1.w + uPx * 2.0 + 1.0;
  vec2 ext = i1.xy + pad;
  if (typ == 2.0) ext.x += i1.y;
  if (typ == 3.0) ext += i1.z;
  if (typ == 4.0) ext.x = max(i1.x, i1.z) + pad;
  if ((int(floor(i0.w / 16.0 + 0.5)) & 4) != 0) ext += i1.x * 2.5;
  vec2 l = q * ext;
  float c = cos(i0.z), s = sin(i0.z);
  vec2 w = i0.xy + vec2(l.x * c - l.y * s, l.x * s + l.y * c);
  gl_Position = vec4((w - uView.xy) * uView.zw, 0.0, 1.0);
  vL = l; vW = w; vA = i0; vB = i1; vF = i2; vK = vec4(i3.rgb, inkw);
}`;
const PAINT_FS = `#version 300 es
precision highp float;
in vec2 vL;
in vec2 vW;
flat in vec4 vA;
flat in vec4 vB;
flat in vec4 vF;
flat in vec4 vK;
uniform float uPx;
uniform float uBoil;
uniform float uGrain;
uniform vec4 uTint;
out vec4 o;
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + 1.0), f.x), f.y);
}
float sdEll(vec2 p, vec2 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k1 > 0.0 ? k0 * (k0 - 1.0) / k1 : -min(r.x, r.y); }
float sdBox(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float sdCap(vec2 p, float hx, float r1, float r2) {
  float t = clamp((p.x + hx) / (2.0 * hx + 1e-4), 0.0, 1.0);
  return length(p - vec2(clamp(p.x, -hx, hx), 0.0)) - mix(r1, r2, t);
}
float sdTri(vec2 p, vec2 q) {
  p.x = abs(p.x);
  vec2 a = p - q * clamp(dot(p, q) / dot(q, q), 0.0, 1.0);
  vec2 b = p - q * vec2(clamp(p.x / q.x, 0.0, 1.0), 1.0);
  vec2 d = min(vec2(dot(a, a), -(p.x * q.y - p.y * q.x)), vec2(dot(b, b), -(p.y - q.y)));
  return -sqrt(d.x) * sign(d.y);
}
float sdTrap(vec2 p, float r1, float r2, float he) {
  p.y = -p.y; p.x = abs(p.x);
  vec2 k1 = vec2(r2, he), k2 = vec2(r2 - r1, 2.0 * he);
  vec2 ca = vec2(p.x - min(p.x, p.y < 0.0 ? r1 : r2), abs(p.y) - he);
  vec2 cb = p - k1 + k2 * clamp(dot(k1 - p, k2) / dot(k2, k2), 0.0, 1.0);
  float s = (cb.x < 0.0 && ca.y < 0.0) ? -1.0 : 1.0;
  return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
}
void main() {
  float typ = mod(vA.w, 16.0);
  int fl = int(floor(vA.w / 16.0 + 0.5));
  vec2 p = vL, hs = vB.xy;
  float pr = vB.z, d;
  if (typ < 0.5) d = sdEll(p, hs);
  else if (typ < 1.5) d = sdBox(p, hs, min(pr, min(hs.x, hs.y)));
  else if (typ < 2.5) d = sdCap(p, hs.x, hs.y, hs.y * pr);
  else if (typ < 3.5) d = sdTri(p + vec2(0.0, hs.y), vec2(hs.x, 2.0 * hs.y)) - pr;
  else if (typ < 4.5) { float r = min(hs.y, min(hs.x, pr)) * 0.2; d = sdTrap(p, hs.x - r, max(pr - r, 0.0), hs.y - r) - r; }
  else if (typ < 5.5) d = max(sdEll(p - vec2(0.0, hs.y), vec2(hs.x, 2.0 * hs.y)), p.y - hs.y);
  else d = abs(sdEll(p, hs)) - pr;
  // the hand-drawn wobble lives on the paper; animated figures redraw it six times a second
  vec2 nw = vW + ((fl & 1) != 0 ? vec2(floor(uBoil * 6.0) * 7.31, floor(uBoil * 6.0) * 3.17) : vec2(0.0));
  float amp = (fl & 2) != 0 ? 0.32 : 0.75;
  amp = min(amp, min(hs.x, hs.y) * 0.22);
  d += ((vn(nw * 0.33) - 0.5) + (vn(nw * 1.13 + 5.0) - 0.5) * 0.5) * amp;
  float aa = max(fwidth(d), 1e-4) * 0.8;
  float bleed = vB.w, a;
  if (bleed > 0.0) {
    float bd = d + (vn(vW * 0.09 + 11.0) - 0.5) * bleed * 0.9;
    a = 1.0 - smoothstep(-bleed * 0.5 - aa, bleed * 0.5 + aa, bd);
  } else a = 1.0 - smoothstep(-aa, aa, d);
  vec3 col = vF.rgb;
  if ((fl & 4) != 0) {
    // glow: a soft light pool. Daylight glows (the sun) fade at night; lit ones (lamps, windows) brighten
    float q = clamp((d + hs.x) / hs.x, 0.0, 1.0), g = (1.0 - q) * (1.0 - q);
    bool lit = (fl & 8) != 0;
    o = vec4(lit ? col : mix(col, col * uTint.rgb, uTint.a), g * vF.a * (lit ? 1.0 + uTint.a : 1.0 - 0.7 * uTint.a));
    if (o.a < 0.003) discard;
    return;
  }
  float bloom = vn(vW * 0.035 + vF.rg * 13.0) * 0.65 + vn(vW * 0.11 + 3.0) * 0.35;
  col *= 0.955 + 0.09 * bloom;
  if (bleed < 1.5) col *= 1.0 - 0.13 * exp(min(d, 0.0) / 1.1);
  float inkw = vK.w;
  if (inkw > 0.0) {
    float iw = inkw * (0.6 + 0.8 * vn(vW * 0.7 + 2.0));
    float ia = (1.0 - smoothstep(iw * 0.5 - aa, iw * 0.5 + aa, abs(d + inkw * 0.2))) * 0.92;
    col = mix(col, vK.rgb, ia);
    a = max(a, ia);
  }
  float g = vn(vW * 1.7) * 0.55 + vn(vW * 5.3 + 9.0) * 0.45;
  col *= 1.0 - uGrain * (g - 0.5) * 2.0;
  if ((fl & 8) == 0) col = mix(col, col * uTint.rgb, uTint.a);
  a *= vF.a;
  if (a < 0.003) discard;
  o = vec4(col, a);
}`;
class Paint {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('This picture needs WebGL 2 (Safari 15 or newer, or a current Chrome, Edge or Firefox).');
    this.gl = gl; this.canvas = canvas;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = this.prog = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, PAINT_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, PAINT_FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    this.u = {}; for (const n of ['uView', 'uPx', 'uBoil', 'uGrain', 'uTint']) this.u[n] = gl.getUniformLocation(pr, n);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.ibuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibuf);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
    this.cap = 0; this.reserve(8192);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    this.w = 1; this.h = 1; this.dpr = 1; this.calls = 0; this.inst = 0; this.tint = [1, 1, 1, 0];
  }
  reserve(n) {
    if (n <= this.cap) return; const gl = this.gl;
    this.cap = Math.max(n, this.cap * 2); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibuf); gl.bufferData(gl.ARRAY_BUFFER, this.cap * 64, gl.DYNAMIC_DRAW);
  }
  resize(w, h, dpr) {
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.w = w; this.h = h; this.dpr = dpr; this.gl.viewport(0, 0, W, H);
  }
  begin(bg) { const gl = this.gl; gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); this.calls = 0; this.inst = 0; }
  // draw a brush's instances seen from (cx, cy) at zoom z (CSS pixels per world unit)
  draw(brush, cx, cy, z, time, grain = 0) {
    const n = brush.n; if (!n) return; const gl = this.gl;
    this.reserve(n);
    gl.useProgram(this.prog); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.cap * 64, gl.DYNAMIC_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, brush.f, 0, n * 16);
    gl.uniform4f(this.u.uView, cx, cy, 2 * z / this.w, -2 * z / this.h);
    gl.uniform1f(this.u.uPx, 1 / z); gl.uniform1f(this.u.uBoil, time); gl.uniform1f(this.u.uGrain, grain);
    gl.uniform4f(this.u.uTint, this.tint[0], this.tint[1], this.tint[2], this.tint[3]);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    this.calls++; this.inst += n;
  }
}
