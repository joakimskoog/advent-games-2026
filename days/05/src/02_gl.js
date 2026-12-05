// =====================================================================================
//  Renderer: raw WebGL2, our own. Everything is coloured triangles in CSS-pixel space,
//  batched into one vertex buffer (x, y, premultiplied RGBA8) with 32-bit indices.
//  Two batches: a static one for the ground and road (rebuilt on resize) and a dynamic
//  one refilled every frame. The scene renders into a multisampled framebuffer, then one
//  post pass makes it old film: a sepia grade, grain, flicker, gate weave, scratches,
//  dust, a vignette and the iris.
//  Shapes: ellipses, rounded rects, convex polygons, stars, thick polylines and cubic
//  "noodles", each with an optional ink outline whose weight boils at 12 frames a second.
// =====================================================================================
class Batch {
  constructor(cap) { this.alloc(cap); this.vbo = null; this.ibo = null; this.vao = null; this.nv = 0; this.ni = 0; this.gpuNi = 0; }
  alloc(cap) {
    const old = this.f32, oldI = this.ib, nv = this.nv || 0, ni = this.ni || 0;
    this.cap = cap; this.buf = new ArrayBuffer(cap * 12); this.f32 = new Float32Array(this.buf); this.u32 = new Uint32Array(this.buf); this.ib = new Uint32Array(cap * 3);
    if (old) { this.f32.set(old.subarray(0, nv * 3)); this.ib.set(oldI.subarray(0, ni)); }
  }
  reset() { this.nv = 0; this.ni = 0; }
}

const R = {
  gl: null, cv: null, W: 1, H: 1, dpr: 1, dyn: new Batch(1 << 16), stat: new Batch(1 << 15), b: null,
  boil: 0, seed: 0, ink: 2.2, sc: 1, draws: 0, tris: 0, verts: 0,
  film: { frame: 0, flick: 1, weaveX: 0, weaveY: 0, sepia: .32, iris: -1, irisX: 0, irisY: 0, shakeX: 0, shakeY: 0, flash: 0 },
  // the camera, for the payoff: screen point (cx, cy) is scaled by z about itself and moved to (tx, ty)
  cam: { cx: 0, cy: 0, z: 1, tx: 0, ty: 0 }, noStatic: false,
};
R.b = R.dyn;

// ---- current 2D transform (a c e / b d f), with a small stack
let ta = 1, tb = 0, tc = 0, td = 1, te = 0, tf = 0, tsp = 0;
const tstack = new Float64Array(6 * 32);
function gsave() { const o = tsp++ * 6; tstack[o] = ta; tstack[o + 1] = tb; tstack[o + 2] = tc; tstack[o + 3] = td; tstack[o + 4] = te; tstack[o + 5] = tf; }
function grestore() { const o = --tsp * 6; ta = tstack[o]; tb = tstack[o + 1]; tc = tstack[o + 2]; td = tstack[o + 3]; te = tstack[o + 4]; tf = tstack[o + 5]; R.sc = Math.sqrt(Math.abs(ta * td - tb * tc)); }
function gident() { ta = 1; tb = 0; tc = 0; td = 1; te = 0; tf = 0; R.sc = 1; }
function gtrans(x, y) { te += ta * x + tc * y; tf += tb * x + td * y; }
function gscale(sx, sy = sx) { ta *= sx; tb *= sx; tc *= sy; td *= sy; R.sc = Math.sqrt(Math.abs(ta * td - tb * tc)); }
function grot(r) { const c = Math.cos(r), s = Math.sin(r), a = ta, b = tb; ta = a * c + tc * s; tb = b * c + td * s; tc = -a * s + tc * c; td = -b * s + td * c; }
// a shear that leans the top of a shape sideways (characters lean into a run, towers into a shot)
function gshear(k) { tc += ta * k; td += tb * k; }

function V(x, y, c) {
  const b = R.b; if (b.nv >= b.cap) b.alloc(b.cap * 2);
  const i = b.nv++, o = i * 3; b.f32[o] = ta * x + tc * y + te; b.f32[o + 1] = tb * x + td * y + tf; b.u32[o + 2] = c; return i;
}
function I3(a, b2, c) { const b = R.b; if (b.ni + 3 > b.ib.length) b.alloc(b.cap * 2); b.ib[b.ni++] = a; b.ib[b.ni++] = b2; b.ib[b.ni++] = c; }
const segFor = r => clamp(Math.round(5 + Math.sqrt(Math.abs(r) * R.sc * R.dpr) * 2.2), 8, 56);
const boilK = i => .7 + .6 * hash2(i, R.seed, R.boil);

// ---- ellipses
function ellipse(x, y, rx, ry, c, cOut = c, seg = 0) {
  seg = seg || segFor(Math.max(rx, ry)); const c0 = V(x, y, c);
  for (let i = 0; i < seg; i++) { const a = i / seg * TAU; V(x + Math.cos(a) * rx, y + Math.sin(a) * ry, cOut); }
  for (let i = 0; i < seg; i++) I3(c0, c0 + 1 + i, c0 + 1 + (i + 1) % seg);
}
// outline drawn first, its weight boiling; then the fill
function inkEllipse(x, y, rx, ry, fill, w = R.ink) {
  const seg = segFor(Math.max(rx, ry) + w); const c0 = V(x, y, C.ink);
  for (let i = 0; i < seg; i++) { const a = i / seg * TAU, k = w * boilK(i); V(x + Math.cos(a) * (rx + k), y + Math.sin(a) * (ry + k), C.ink); }
  for (let i = 0; i < seg; i++) I3(c0, c0 + 1 + i, c0 + 1 + (i + 1) % seg);
  if (fill) ellipse(x, y, rx, ry, fill, fill, seg);
}
// a lumpy blob (coal, snow drifts, puffs): radius varies by a seeded hash per rim vertex
function lumpy(x, y, rx, ry, fill, seed, amt = .14, w = R.ink, seg = 0) {
  seg = seg || segFor(Math.max(rx, ry)); const lump = i => 1 + amt * (hash2(i * 7 % seg, seed, 5) - .5) * 2;
  if (w > 0) {
    const c0 = V(x, y, C.ink);
    for (let i = 0; i < seg; i++) { const a = i / seg * TAU, l = lump(i), k = w * boilK(i); V(x + Math.cos(a) * (rx * l + k), y + Math.sin(a) * (ry * l + k), C.ink); }
    for (let i = 0; i < seg; i++) I3(c0, c0 + 1 + i, c0 + 1 + (i + 1) % seg);
  }
  const c1 = V(x, y, fill);
  for (let i = 0; i < seg; i++) { const a = i / seg * TAU, l = lump(i); V(x + Math.cos(a) * rx * l, y + Math.sin(a) * ry * l, fill); }
  for (let i = 0; i < seg; i++) I3(c1, c1 + 1 + i, c1 + 1 + (i + 1) % seg);
}
// a ring (annulus)
function ring(x, y, r, w, c, seg = 0) {
  seg = seg || segFor(r); const b0 = R.b.nv;
  for (let i = 0; i < seg; i++) { const a = i / seg * TAU, cs = Math.cos(a), sn = Math.sin(a); V(x + cs * (r - w / 2), y + sn * (r - w / 2), c); V(x + cs * (r + w / 2), y + sn * (r + w / 2), c); }
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; I3(b0 + i * 2, b0 + i * 2 + 1, b0 + j * 2 + 1); I3(b0 + i * 2, b0 + j * 2 + 1, b0 + j * 2); }
}
// a pie slice from a0 to a1
function wedge(x, y, rx, ry, a0, a1, c) {
  const n = Math.max(3, Math.ceil(Math.abs(a1 - a0) / TAU * segFor(Math.max(rx, ry)))), c0 = V(x, y, c);
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); V(x + Math.cos(a) * rx, y + Math.sin(a) * ry, c); }
  for (let i = 0; i < n; i++) I3(c0, c0 + 1 + i, c0 + 2 + i);
}

// ---- polygons (convex) and polylines; P is a scratch point list [x0, y0, x1, y1, ...]
const P = new Float32Array(512);
function poly(pts, n, c) { const b0 = R.b.nv; for (let i = 0; i < n; i++) V(pts[i * 2], pts[i * 2 + 1], c); for (let i = 1; i < n - 1; i++) I3(b0, b0 + i, b0 + i + 1); }
// thick polyline with mitred joins; closed or open; optional boiling weight
function stroke(pts, n, w, c, closed = false, boil = false) {
  const b0 = R.b.nv;
  for (let i = 0; i < n; i++) {
    const ip = closed ? (i - 1 + n) % n : Math.max(i - 1, 0), inx = closed ? (i + 1) % n : Math.min(i + 1, n - 1);
    let x0 = pts[ip * 2], y0 = pts[ip * 2 + 1], x1 = pts[i * 2], y1 = pts[i * 2 + 1], x2 = pts[inx * 2], y2 = pts[inx * 2 + 1];
    let dx1 = x1 - x0, dy1 = y1 - y0, dx2 = x2 - x1, dy2 = y2 - y1;
    let l1 = Math.hypot(dx1, dy1), l2 = Math.hypot(dx2, dy2);
    if (l1 < 1e-6) { dx1 = dx2; dy1 = dy2; l1 = l2; } if (l2 < 1e-6) { dx2 = dx1; dy2 = dy1; l2 = l1; }
    if (l1 < 1e-6) { dx1 = dx2 = 1; dy1 = dy2 = 0; l1 = l2 = 1; }
    const n1x = -dy1 / l1, n1y = dx1 / l1, n2x = -dy2 / l2, n2y = dx2 / l2;
    let mx = n1x + n2x, my = n1y + n2y; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
    const dot = mx * n1x + my * n1y, k = (boil ? boilK(i + 11) : 1) * w / 2 / Math.max(dot, .45);
    V(x1 + mx * k, y1 + my * k, c); V(x1 - mx * k, y1 - my * k, c);
  }
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) { const j = (i + 1) % n, a = b0 + i * 2, b = b0 + j * 2; I3(a, a + 1, b + 1); I3(a, b + 1, b); }
}
function inkPoly(pts, n, fill, w = R.ink) { stroke(pts, n, w * 2, C.ink, true, true); if (fill) poly(pts, n, fill); }
// cubic bezier into P (n points)
function bez(x0, y0, x1, y1, x2, y2, x3, y3, n) {
  for (let i = 0; i < n; i++) { const t = i / (n - 1), u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    P[i * 2] = a * x0 + b * x1 + c * x2 + d * x3; P[i * 2 + 1] = a * y0 + b * y1 + c * y2 + d * y3; }
}
// a rubber-hose limb: an inked cubic with round ends
function noodle(x0, y0, x1, y1, x2, y2, x3, y3, w, c, ink = R.ink) {
  const n = 9; bez(x0, y0, x1, y1, x2, y2, x3, y3, n);
  if (ink > 0) { stroke(P, n, w + ink * 2, C.ink, false, true); ellipse(x0, y0, w / 2 + ink, w / 2 + ink, C.ink, C.ink, 10); ellipse(x3, y3, w / 2 + ink, w / 2 + ink, C.ink, C.ink, 10); }
  stroke(P, n, w, c); ellipse(x0, y0, w / 2, w / 2, c, c, 10); ellipse(x3, y3, w / 2, w / 2, c, c, 10);
}
function line(x0, y0, x1, y1, w, c) { P[0] = x0; P[1] = y0; P[2] = x1; P[3] = y1; stroke(P, 2, w, c); }
// rounded rect, corner radius r, as a convex point list (filled by a fan)
function rrPts(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2); let n = 0; const k = 4;
  const corner = (cx, cy, a0) => { for (let i = 0; i <= k; i++) { const a = a0 + i / k * PI / 2; P[n * 2] = cx + Math.cos(a) * r; P[n * 2 + 1] = cy + Math.sin(a) * r; n++; } };
  corner(x + w - r, y + h - r, 0); corner(x + r, y + h - r, PI / 2); corner(x + r, y + r, PI); corner(x + w - r, y + r, PI * 1.5);
  return n;
}
function rrect(x, y, w, h, r, c) { poly(P, rrPts(x, y, w, h, r), c); }
function inkRRect(x, y, w, h, r, fill, iw = R.ink) { const n = rrPts(x, y, w, h, r); stroke(P, n, iw * 2, C.ink, true, true); if (fill) poly(P, n, fill); }
function star(x, y, r1, r2, n, rot, c) {
  const c0 = V(x, y, c);
  for (let i = 0; i < n * 2; i++) { const a = rot + i / (n * 2) * TAU - PI / 2, r = i & 1 ? r2 : r1; V(x + Math.cos(a) * r, y + Math.sin(a) * r, c); }
  for (let i = 0; i < n * 2; i++) I3(c0, c0 + 1 + i, c0 + 1 + (i + 1) % (n * 2));
}
function inkStar(x, y, r1, r2, n, rot, fill, w = R.ink) { star(x, y, r1 + w * 1.7, r2 + w * 1.2, n, rot, C.ink); star(x, y, r1, r2, n, rot, fill); }
function tri(x0, y0, x1, y1, x2, y2, c) { I3(V(x0, y0, c), V(x1, y1, c), V(x2, y2, c)); }
function quad(x0, y0, x1, y1, x2, y2, x3, y3, c) { const a = V(x0, y0, c); V(x1, y1, c); V(x2, y2, c); V(x3, y3, c); I3(a, a + 1, a + 2); I3(a, a + 2, a + 3); }
function rect(x, y, w, h, c) { quad(x, y, x + w, y, x + w, y + h, x, y + h, c); }
// vertical gradient rect
function vgrad(x, y, w, h, c0, c1) { const a = V(x, y, c0); V(x + w, y, c0); V(x + w, y + h, c1); V(x, y + h, c1); I3(a, a + 1, a + 2); I3(a, a + 2, a + 3); }
// the rubber-hose eye: a white oval, inked, with a black pill pupil and its pie cut
function pieEye(x, y, rx, ry, lookX = 0, lookY = 0, blink = 0) {
  if (blink > .5) { line(x - rx, y, x + rx, y, R.ink * 1.6, C.ink); return; }
  inkEllipse(x, y, rx, ry, C.cream, R.ink * .8);
  const px = x + lookX * rx * .35, py = y + lookY * ry * .3 + ry * .12, prx = rx * .62, pry = ry * .78;
  ellipse(px, py, prx, pry, C.ink);
  wedge(px, py, prx * 1.02, pry * 1.02, -PI * .5, -PI * .18, C.cream);
}

// ---- GL setup
const VS = `#version 300 es
in vec2 aP; in vec4 aC; uniform vec2 uRes; uniform vec2 uOff; uniform vec3 uCam; uniform vec2 uCamT; out vec4 vC;
void main() { vec2 p = ((aP - uCam.xy) * uCam.z + uCamT + uOff) / uRes * 2.0 - 1.0; gl_Position = vec4(p.x, -p.y, 0.0, 1.0); vC = aC; }`;
const FS = `#version 300 es
precision mediump float; in vec4 vC; out vec4 o; void main() { o = vC; }`;
const PVS = `#version 300 es
out vec2 vUV; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); vUV = p * .5 + .5; gl_Position = vec4(p, 0.0, 1.0); }`;
const PFS = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec2 uRes; uniform float uF, uFlick, uSep, uGs, uFlash; uniform vec2 uWeave; uniform vec3 uIris;
in vec2 vUV; out vec4 o;
float h(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
void main() {
  vec3 c = texture(uTex, vUV + uWeave / uRes).rgb;
  float l = dot(c, vec3(.299, .587, .114));
  c = mix(c, l * vec3(1.10, .97, .78) + vec3(.025, .012, 0.0), uSep);
  c = (c - .5) * 1.07 + .5;
  c *= uFlick;
  vec2 fc = gl_FragCoord.xy;
  c += (h(floor(fc / uGs) + uF * 17.31) - .5) * .085;
  // dust: one speck in a few cells, a new set each film frame; dark and light
  float cs = uRes.y * .045; vec2 cell = floor(fc / cs); float r = h(cell + uF * 3.17);
  if (r > .9965) { vec2 cp = (cell + vec2(h(cell + uF), h(cell - uF))) * cs; float d = length(fc - cp), rad = cs * (.05 + .1 * h(cell * 1.7 + uF));
    c = mix(c, r > .9985 ? vec3(.98, .95, .88) : vec3(.12, .08, .05), smoothstep(rad, rad * .4, d) * .8); }
  // a vertical scratch on some frames
  float sOn = step(.55, h(vec2(uF, 7.7)));
  float sx = h(vec2(uF, 3.1)) * uRes.x + sin(fc.y * .01 + uF) * 6.0;
  c = mix(c, vec3(.16, .1, .06), smoothstep(1.4 * uGs, 0.0, abs(fc.x - sx)) * sOn * .45 * (.4 + .6 * h(vec2(floor(fc.y / 40.0), uF))));
  // vignette: the projector's soft oval
  vec2 q = vUV * 2.0 - 1.0; q *= vec2(.92, 1.0);
  float v = 1.0 - dot(q, q) * .22; v *= smoothstep(1.62, 1.05, length(q * vec2(.9, 1.0)));
  c *= mix(.42, 1.0, v);
  c = mix(c, vec3(1.0, .96, .86), uFlash);
  if (uIris.z >= 0.0) c *= smoothstep(uIris.z + 1.5 * uGs, uIris.z - 1.5 * uGs, length(fc - uIris.xy));
  o = vec4(c, 1.0);
}`;

function compile(vs, fs) {
  const gl = R.gl, mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'aP'); gl.bindAttribLocation(p, 1, 'aC'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}
function glInit(cv) {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  if (!gl) return false;
  R.gl = gl; R.cv = cv;
  R.scene = compile(VS, FS); R.post = compile(PVS, PFS);
  for (const b of [R.dyn, R.stat]) {
    b.vao = gl.createVertexArray(); gl.bindVertexArray(b.vao);
    b.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b.vbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 12, 8);
    b.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.ibo);
  }
  gl.bindVertexArray(null);
  R.samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
  R.post.vao = gl.createVertexArray();
  return true;
}
function glResize(w, h, dpr) {
  const gl = R.gl; R.W = w; R.H = h; R.dpr = dpr;
  const pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
  R.cv.width = pw; R.cv.height = ph; R.pw = pw; R.ph = ph;
  if (R.msFbo) { gl.deleteFramebuffer(R.msFbo); gl.deleteRenderbuffer(R.msRb); gl.deleteFramebuffer(R.texFbo); gl.deleteTexture(R.tex); }
  R.msFbo = gl.createFramebuffer(); R.msRb = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, R.msRb);
  if (R.samples > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, R.samples, gl.RGBA8, pw, ph); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, pw, ph);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.msFbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, R.msRb);
  R.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, pw, ph, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  R.texFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, R.texFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function upload(b, usage) {
  const gl = R.gl; gl.bindVertexArray(b.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, b.vbo); gl.bufferData(gl.ARRAY_BUFFER, b.f32.subarray(0, b.nv * 3), usage);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.ib.subarray(0, b.ni), usage);
  b.gpuNi = b.ni; b.gpuNv = b.nv;
}
function drawBatch(b) {
  if (!b.gpuNi) return; const gl = R.gl; gl.bindVertexArray(b.vao); gl.drawElements(gl.TRIANGLES, b.gpuNi, gl.UNSIGNED_INT, 0);
  R.draws++; R.tris += b.gpuNi / 3; R.verts += b.gpuNv;
}
// one frame: static batch, then the dynamic batch, both under the camera shake; then the film pass
function glFrame(clearRGB) {
  const gl = R.gl, F = R.film; R.draws = 0; R.tris = 0; R.verts = 0;
  upload(R.dyn, gl.STREAM_DRAW);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.msFbo); gl.viewport(0, 0, R.pw, R.ph);
  gl.clearColor(clearRGB[0], clearRGB[1], clearRGB[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(R.scene.p); gl.uniform2f(R.scene.u.uRes, R.W, R.H);
  gl.uniform2f(R.scene.u.uOff, F.shakeX, F.shakeY);
  const cm = R.cam; gl.uniform3f(R.scene.u.uCam, cm.cx, cm.cy, cm.z); gl.uniform2f(R.scene.u.uCamT, cm.tx, cm.ty);
  if (!R.noStatic) drawBatch(R.stat);
  drawBatch(R.dyn);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.texFbo);
  gl.blitFramebuffer(0, 0, R.pw, R.ph, 0, 0, R.pw, R.ph, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND);
  const u = R.post.u; gl.useProgram(R.post.p); gl.bindVertexArray(R.post.vao);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.tex); gl.uniform1i(u.uTex, 0);
  gl.uniform2f(u.uRes, R.pw, R.ph); gl.uniform1f(u.uF, F.frame % 997); gl.uniform1f(u.uFlick, F.flick); gl.uniform1f(u.uSep, F.sepia); gl.uniform1f(u.uFlash, F.flash);
  gl.uniform1f(u.uGs, Math.max(1, R.dpr * 1.25)); gl.uniform2f(u.uWeave, F.weaveX * R.dpr, F.weaveY * R.dpr);
  gl.uniform3f(u.uIris, F.irisX * R.dpr, (R.H - F.irisY) * R.dpr, F.iris < 0 ? -1 : F.iris * R.dpr);
  gl.drawArrays(gl.TRIANGLES, 0, 3); R.draws++;
}
