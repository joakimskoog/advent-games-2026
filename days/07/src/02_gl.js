// =====================================================================================
//  Renderer: raw WebGL2, our own. Five programs:
//   MESH   flat-shaded vertex-coloured triangles (pos3 nrm3 rgb+emissive), cel-banded moonlight,
//          hemisphere ambient, up to 6 point lights (muzzle flash, explosions), lightning, fog.
//          One static buffer for the world, two dynamic ones refilled each frame (world actors, and
//          the gun in your hands, drawn after a depth clear so it never clips into the world).
//   SPRITE camera-facing quads built on the CPU (glow, ring, sparkle, puff, square, streak),
//          premultiplied alpha: alpha 0 means additive light.
//   LIGHTS every Christmas bulb in the world as one point draw. The shader flickers them sickly
//          purple and green (corrupted) and turns them festive behind the payoff wave (uRest).
//   SNOW   falling flakes as points in a box that follows the camera.
//   SKY    one full-screen triangle: gradient, stars, moon, aurora, storm and lightning.
// =====================================================================================
const STRIDE = 10, SSTRIDE = 10;
const MAXPL = 6;
const R = { gl: null, cv: null, W: 1, H: 1, dpr: 1, scale: 1, aspect: 1, fovY: 60 * DEG, draws: 0, tris: 0,
  vp: M4.make(), view: M4.make(), proj: M4.make(), inv: null, eye: [0, 0, 0], fwd: [0, 0, -1], right: [1, 0, 0], up: [0, 1, 0],
  pl: [], env: null };

const VS_MESH = `#version 300 es
in vec3 aPos; in vec3 aNrm; in vec4 aCol;
uniform mat4 uVP;
out vec3 vPos; out vec3 vNrm; out vec4 vCol;
void main() { vPos = aPos; vNrm = aNrm; vCol = aCol; gl_Position = uVP * vec4(aPos, 1.0); }`;
const FS_MESH = `#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNrm; in vec4 vCol;
uniform vec3 uEye, uSunDir, uSunCol, uSky, uGround, uFog; uniform float uFogD, uFlash;
uniform vec4 uPL[${MAXPL}]; uniform vec3 uPC[${MAXPL}]; uniform int uNPL;
out vec4 o;
void main() {
  vec3 n = normalize(vNrm);
  float nd = dot(n, -uSunDir);
  float band = smoothstep(0.0, 0.06, nd) * 0.55 + smoothstep(0.45, 0.5, nd) * 0.45;   // two cel bands
  vec3 L = mix(uGround, uSky, n.y * 0.5 + 0.5) + uSunCol * band;
  for (int i = 0; i < ${MAXPL}; i++) {
    if (i >= uNPL) break;
    vec3 d = uPL[i].xyz - vPos; float r = uPL[i].w, dd = dot(d, d);
    if (dd < r * r) { float a = 1.0 - sqrt(dd) / r; L += uPC[i] * a * a * (max(dot(n, normalize(d)), 0.0) * 0.7 + 0.3); }
  }
  L += uFlash * vec3(0.55, 0.6, 1.0) * (n.y * 0.4 + 0.6);
  vec3 c = vCol.rgb * L + vCol.rgb * vCol.a * 1.5;
  float dist = length(vPos - uEye);
  c = mix(uFog, c, exp(-pow(dist * uFogD, 1.6)));
  o = vec4(c, 1.0);
}`;
const VS_SPR = `#version 300 es
in vec3 aPos; in vec2 aUV; in vec4 aCol; in float aShape;
uniform mat4 uVP; uniform vec3 uEye; uniform float uFogD;
out vec2 vUV; out vec4 vCol; flat out int vShape; out float vFog;
void main() { gl_Position = uVP * vec4(aPos, 1.0); vUV = aUV; vCol = aCol; vShape = int(aShape + 0.5); vFog = exp(-pow(length(aPos - uEye) * uFogD * 0.7, 1.6)); }`;
const FS_SPR = `#version 300 es
precision mediump float;
in vec2 vUV; in vec4 vCol; flat in int vShape; in float vFog;
uniform vec3 uFog;
out vec4 o;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 p = vUV; float r2 = dot(p, p), r = sqrt(r2), a = 0.0;
  if (vShape == 0) a = exp(-r2 * 3.2) * step(r2, 1.0);
  else if (vShape == 1) a = 1.0 - smoothstep(0.82, 1.0, r);
  else if (vShape == 2) a = smoothstep(0.66, 0.76, r) * (1.0 - smoothstep(0.9, 1.0, r));
  else if (vShape == 3) a = max(max(exp(-abs(p.x) * 16.0) * (1.0 - abs(p.y)), exp(-abs(p.y) * 16.0) * (1.0 - abs(p.x))), exp(-r2 * 9.0)) * step(r2, 1.0);
  else if (vShape == 4) { float n = h(floor(p * 3.0 + 7.0)) * 0.25; a = (1.0 - smoothstep(0.35 + n, 1.0, r)); }
  else if (vShape == 5) a = 1.0;
  else if (vShape == 6) a = exp(-p.y * p.y * 10.0) * (1.0 - p.x * p.x);
  else if (vShape == 7) { float ang = atan(p.y, p.x); float s = 0.55 + 0.45 * abs(cos(ang * 2.5)); a = 1.0 - smoothstep(s * 0.85, s, r); }
  vec4 c = vCol * a;
  if (vCol.a > 0.0) c.rgb = mix(uFog * c.a, c.rgb, vFog);
  else c.rgb *= mix(0.35, 1.0, vFog);
  o = c;
}`;
const VS_LIGHTS = `#version 300 es
in vec3 aPos; in vec2 aSeed;
uniform mat4 uVP; uniform vec3 uEye; uniform float uTime, uPx, uBoost; uniform vec4 uRest;
out vec3 vCol; out float vHot;
vec3 festive(float s) { int i = int(fract(s * 7.13) * 5.0);
  return i == 0 ? vec3(1.0, 0.16, 0.14) : i == 1 ? vec3(0.15, 1.0, 0.3) : i == 2 ? vec3(1.0, 0.78, 0.2) : i == 3 ? vec3(0.25, 0.5, 1.0) : vec3(1.0, 0.45, 0.85); }
void main() {
  vec4 cp = uVP * vec4(aPos, 1.0); gl_Position = cp;
  float s = aSeed.x, d = length(aPos - uEye);
  float rd = length(aPos.xz - uRest.xz);
  float k = uRest.w > 0.0 ? smoothstep(uRest.w, uRest.w - 10.0, rd) : 0.0;
  float front = uRest.w > 0.0 ? exp(-pow((rd - uRest.w) / 7.0, 2.0)) : 0.0;
  float fl = fract(sin(s * 91.7 + floor(uTime * (5.0 + s * 9.0)) * 13.1) * 43758.5);
  vec3 bad = mix(vec3(0.62, 0.16, 1.0), vec3(0.45, 1.0, 0.2), step(0.62, fract(s * 3.7))) * (fl > 0.3 ? 0.9 : 0.1);
  vec3 good = festive(s) * (0.95 + 0.3 * sin(uTime * 2.3 + s * 40.0));
  vCol = mix(bad, good, k) + front * vec3(1.0, 0.95, 0.8) * 1.4;
  vHot = front;
  gl_PointSize = clamp(aSeed.y * uPx * mix(1.0, uBoost, k) / max(d, 1.0), 2.0 + k * uBoost, 48.0) * (1.0 + front * 1.6) * mix(0.8, 1.15, k);
}`;
const FS_LIGHTS = `#version 300 es
precision mediump float;
in vec3 vCol; in float vHot; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r2 = dot(p, p); if (r2 > 1.0) discard;
  float a = exp(-r2 * 5.0) + step(r2, 0.07) * 0.8; o = vec4(vCol * a, 0.0); }`;
const VS_SNOW = `#version 300 es
in vec3 aSeed;
uniform mat4 uVP; uniform vec3 uEye, uDrift; uniform float uBox, uPx, uAmt;
out float vA;
void main() {
  vec3 p = fract(aSeed - (uEye + uDrift) / uBox) * uBox - uBox * 0.5;
  vec3 w = uEye + p; gl_Position = uVP * vec4(w, 1.0);
  float d = length(p);
  vA = step(aSeed.x * 0.999, uAmt) * (1.0 - smoothstep(uBox * 0.3, uBox * 0.5, d)) * smoothstep(0.6, 2.0, d);
  gl_PointSize = clamp(uPx * (0.05 + 0.04 * fract(aSeed.y * 13.0)) / max(d, 0.5), 1.0, 22.0);
}`;
const FS_SNOW = `#version 300 es
precision mediump float;
in float vA; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float a = (1.0 - smoothstep(0.4, 1.0, length(p))) * vA * 0.85; o = vec4(vec3(0.92, 0.95, 1.0) * a, a); }`;
const VS_SKY = `#version 300 es
in vec2 aP; out vec2 vP;
void main() { vP = aP; gl_Position = vec4(aP, 0.9999, 1.0); }`;
const FS_SKY = `#version 300 es
precision highp float;
in vec2 vP; uniform mat4 uInv; uniform vec3 uEye, uTop, uHor, uMoon; uniform float uStorm, uFlash, uTime, uAur;
out vec4 o;
float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void main() {
  vec4 w = uInv * vec4(vP, 1.0, 1.0); vec3 d = normalize(w.xyz / w.w - uEye);
  float y = d.y;
  vec3 c = mix(uHor, uTop, pow(clamp(y, 0.0, 1.0), 0.55));
  if (y < 0.0) c = mix(uHor, uHor * 0.6, clamp(-y * 3.0, 0.0, 1.0));
  float clear = 1.0 - uStorm;
  vec3 q = floor(d * 220.0); float s = h3(q);
  if (s > 0.9965 && y > 0.02) c += vec3(0.9, 0.9, 1.0) * (s - 0.9965) * 260.0 * clear * (0.6 + 0.4 * sin(uTime * 3.0 + s * 900.0));
  float m = dot(d, uMoon);
  c += vec3(1.0, 0.95, 0.85) * (smoothstep(0.9988, 0.9992, m) * 1.2 + pow(max(m, 0.0), 60.0) * 0.25) * clear;
  if (y > 0.0 && uAur > 0.0) {
    float band = sin(d.x * 5.0 + sin(d.z * 3.0 + uTime * 0.15) * 2.0 + uTime * 0.1) * 0.5 + 0.5;
    float a = smoothstep(0.08, 0.3, y) * (1.0 - smoothstep(0.45, 0.85, y)) * pow(band, 3.0);
    c += mix(vec3(0.1, 0.9, 0.5), vec3(0.8, 0.3, 0.9), smoothstep(0.2, 0.6, y)) * a * 0.55 * uAur * clear;
  }
  float n = h3(floor(d * 18.0 + vec3(0.0, uTime * 0.3, 0.0)));
  c = mix(c, vec3(0.07, 0.05, 0.1) + vec3(0.03) * n, uStorm * 0.85);
  c += uFlash * vec3(0.55, 0.6, 0.95) * (0.5 + 0.5 * n);
  o = vec4(c, 1.0);
}`;

function compile(vs, fs, attrs) {
  const gl = R.gl, p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i), name = info.name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}
// a vertex array over one buffer; layout: [[size, offsetFloats], ...] with a stride in floats
function makeVAO(buf, layout, stride) {
  const gl = R.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  layout.forEach(([size, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, off * 4); });
  gl.bindVertexArray(null); return vao;
}
const MESH_LAYOUT = [[3, 0], [3, 3], [4, 6]];

// growable float batch for dynamic triangles
class DynMesh {
  constructor(cap) { this.f = new Float32Array(cap * STRIDE); this.n = 0; this.buf = null; this.vao = null; this.gpuCap = 0; }
  reset() { this.n = 0; }
  grow(need) { let c = this.f.length / STRIDE; while (c < need) c *= 2; const f = new Float32Array(c * STRIDE); f.set(this.f.subarray(0, this.n * STRIDE)); this.f = f; }
}
class SprBatch {
  constructor(cap) { this.cap = cap; this.f = new Float32Array(cap * 4 * SSTRIDE); this.n = 0; }
  reset() { this.n = 0; }
}

function initGL() {
  const cv = R.cv = $('gl');
  const gl = R.gl = cv.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) throw new Error('This game needs WebGL2.');
  R.mesh = compile(VS_MESH, FS_MESH, ['aPos', 'aNrm', 'aCol']);
  R.spr = compile(VS_SPR, FS_SPR, ['aPos', 'aUV', 'aCol', 'aShape']);
  R.lights = compile(VS_LIGHTS, FS_LIGHTS, ['aPos', 'aSeed']);
  R.snow = compile(VS_SNOW, FS_SNOW, ['aSeed']);
  R.sky = compile(VS_SKY, FS_SKY, ['aP']);
  // dynamic meshes
  R.dyn = new DynMesh(1 << 15); R.vm = new DynMesh(1 << 12);
  for (const d of [R.dyn, R.vm]) { d.buf = gl.createBuffer(); d.vao = makeVAO(d.buf, MESH_LAYOUT, STRIDE); }
  // sprites with a shared quad index buffer
  R.sb = new SprBatch(6000);
  R.sbuf = gl.createBuffer(); R.svao = makeVAO(R.sbuf, [[3, 0], [2, 3], [4, 5], [1, 9]], SSTRIDE);
  const idx = new Uint16Array(R.sb.cap * 6);
  for (let i = 0; i < R.sb.cap; i++) { const v = i * 4, k = i * 6; idx[k] = v; idx[k + 1] = v + 1; idx[k + 2] = v + 2; idx[k + 3] = v; idx[k + 4] = v + 2; idx[k + 5] = v + 3; }
  gl.bindVertexArray(R.svao); R.sidx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.sidx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
  // sky triangle
  const sk = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sk); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  R.skyVao = makeVAO(sk, [[2, 0]], 2);
  // snow seeds
  const N = 2600, seeds = new Float32Array(N * 3), sr = mulberry32(99);
  for (let i = 0; i < N; i++) { seeds[i * 3] = i / N; seeds[i * 3 + 1] = sr(); seeds[i * 3 + 2] = sr(); }
  // aSeed.x doubles as the "amount" gate, so shuffle the other axes from it: x is i/N, y and z random; spread x too
  for (let i = 0; i < N; i++) { const j = i * 3; seeds[j] = (i * 0.61803398875) % 1; }
  R.snowN = N; const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
  R.snowVao = makeVAO(sb, [[3, 0]], 3);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
  resize();
}

function uploadStatic(f32) {
  const gl = R.gl; R.statN = f32.length / STRIDE;
  R.statBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.statBuf); gl.bufferData(gl.ARRAY_BUFFER, f32, gl.STATIC_DRAW);
  R.statVao = makeVAO(R.statBuf, MESH_LAYOUT, STRIDE);
}
function uploadLights(f32) {
  const gl = R.gl; R.lightN = f32.length / 5;
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, f32, gl.STATIC_DRAW);
  R.lightVao = makeVAO(b, [[3, 0], [2, 3]], 5);
}

function resize() {
  const touch = matchMedia('(pointer: coarse)').matches;
  R.dpr = Math.min(window.devicePixelRatio || 1, touch ? 2 : 2) * R.scale;
  R.W = window.innerWidth; R.H = window.innerHeight; R.aspect = R.W / R.H;
  R.cv.width = Math.max(1, Math.round(R.W * R.dpr)); R.cv.height = Math.max(1, Math.round(R.H * R.dpr));
  // keep at least ~64 degrees across: portrait screens get a taller view, capped
  const hx = 64 * DEG / 2;
  R.fovY = clamp(2 * Math.atan(Math.tan(hx) / R.aspect), 52 * DEG, 88 * DEG);
}

function setCamera(eye, fwd, up) {
  const f = V.norm(fwd), r = V.norm(V.cross(f, up)), u = V.cross(r, f);
  R.eye = eye; R.fwd = f; R.right = r; R.up = u;
  M4.view(R.view, eye, r, u, f);
  M4.persp(R.proj, R.fovY, R.aspect, 0.1, 1400);
  M4.mul(R.vp, R.proj, R.view);
}
// world -> CSS pixels (null when behind the camera)
function project(p) {
  const m = R.vp, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  if (w < 0.1) return null;
  return [(x / w * 0.5 + 0.5) * R.W, (0.5 - y / w * 0.5) * R.H, w];
}
// CSS pixels -> world ray direction
function screenRay(sx, sy) {
  const nx = sx / R.W * 2 - 1, ny = 1 - sy / R.H * 2, t = Math.tan(R.fovY / 2);
  return V.norm(V.add(V.add(R.fwd, V.mul(R.right, nx * t * R.aspect)), V.mul(R.up, ny * t)));
}

// ---- dynamic mesh writes: copy a part mesh through a matrix, with an optional white hit-flash
function putMesh(B, a, m, flash = 0, glow = 0) {
  const nv = a.length / STRIDE; if (B.n + nv > B.f.length / STRIDE) B.grow(B.n + nv);
  const o = B.f; let k = B.n * STRIDE;
  const m0 = m[0], m1 = m[1], m2 = m[2], m4 = m[4], m5 = m[5], m6 = m[6], m8 = m[8], m9 = m[9], m10 = m[10], m12 = m[12], m13 = m[13], m14 = m[14];
  const fl = flash, kf = 1 - fl;
  for (let i = 0; i < a.length; i += STRIDE) {
    const x = a[i], y = a[i + 1], z = a[i + 2], nx = a[i + 3], ny = a[i + 4], nz = a[i + 5];
    o[k] = m0 * x + m4 * y + m8 * z + m12; o[k + 1] = m1 * x + m5 * y + m9 * z + m13; o[k + 2] = m2 * x + m6 * y + m10 * z + m14;
    o[k + 3] = m0 * nx + m4 * ny + m8 * nz; o[k + 4] = m1 * nx + m5 * ny + m9 * nz; o[k + 5] = m2 * nx + m6 * ny + m10 * nz;
    if (fl > 0) { o[k + 6] = a[i + 6] * kf + fl; o[k + 7] = a[i + 7] * kf + fl; o[k + 8] = a[i + 8] * kf + fl; o[k + 9] = a[i + 9] + fl * 0.6 + glow; }
    else { o[k + 6] = a[i + 6]; o[k + 7] = a[i + 7]; o[k + 8] = a[i + 8]; o[k + 9] = a[i + 9] + glow; }
    k += STRIDE;
  }
  B.n += nv;
}

const QU = [-1, 1, 1, -1], QV = [-1, -1, 1, 1];
// ---- sprites: a quad facing the camera; shape 0 glow, 1 disc, 2 ring, 3 sparkle, 4 puff, 5 square, 6 streak, 7 star
// col = [r, g, b, a] straight colour; a = 0 makes it additive light. rot turns it in the screen plane.
function spr(p, size, r, g, b, a, shape = 0, rot = 0, sx = 1) {
  const B = R.sb; if (B.n >= B.cap) return;
  const o = B.f; let k = B.n * 4 * SSTRIDE;
  const c = Math.cos(rot), s = Math.sin(rot), RX = R.right, UP = R.up;
  const ax = (RX[0] * c + UP[0] * s) * size * sx, ay = (RX[1] * c + UP[1] * s) * size * sx, az = (RX[2] * c + UP[2] * s) * size * sx;
  const bx = (UP[0] * c - RX[0] * s) * size, by = (UP[1] * c - RX[1] * s) * size, bz = (UP[2] * c - RX[2] * s) * size;
  const pa = a > 0 ? a : 1, cr = r * pa, cg = g * pa, cb = b * pa;
  for (let i = 0; i < 4; i++) {
    const u = QU[i], v = QV[i];
    o[k] = p[0] + ax * u + bx * v; o[k + 1] = p[1] + ay * u + by * v; o[k + 2] = p[2] + az * u + bz * v;
    o[k + 3] = u; o[k + 4] = v; o[k + 5] = cr; o[k + 6] = cg; o[k + 7] = cb; o[k + 8] = a; o[k + 9] = shape; k += SSTRIDE;
  }
  B.n++;
}
// a streak between two world points (tracers, lightning), width in metres
function streak(p0, p1, w, r, g, b, a = 0) {
  const B = R.sb; if (B.n >= B.cap) return;
  const d = V.sub(p1, p0), mid = V.lerp(p0, p1, 0.5), toE = V.sub(R.eye, mid);
  let side = V.cross(d, toE); const sl = V.len(side) || 1; side = V.mul(side, w / sl);
  const hd = V.mul(d, 0.5), o = B.f; let k = B.n * 4 * SSTRIDE;
  const pa = a > 0 ? a : 1;
  for (let i = 0; i < 4; i++) {
    const u = QU[i], v = QV[i];
    o[k] = mid[0] + hd[0] * u + side[0] * v; o[k + 1] = mid[1] + hd[1] * u + side[1] * v; o[k + 2] = mid[2] + hd[2] * u + side[2] * v;
    o[k + 3] = u; o[k + 4] = v; o[k + 5] = r * pa; o[k + 6] = g * pa; o[k + 7] = b * pa; o[k + 8] = a; o[k + 9] = 6; k += SSTRIDE;
  }
  B.n++;
}
function pointLight(p, r, col, k = 1) { if (R.pl.length < MAXPL) R.pl.push([p[0], p[1], p[2], r, col[0] * k, col[1] * k, col[2] * k]); }

// ---- one frame: sky, world, actors, bulbs, sprites, snow, then the gun
function renderFrame(env, t) {
  const gl = R.gl; R.draws = 0; R.tris = 0;
  gl.viewport(0, 0, R.cv.width, R.cv.height);
  gl.clearColor(env.fog[0], env.fog[1], env.fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // sky
  if (!R.inv) R.inv = new Float32Array(16);
  invert4(R.inv, R.vp);
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  gl.useProgram(R.sky.p); const su = R.sky.u;
  gl.uniformMatrix4fv(su.uInv, false, R.inv); gl.uniform3fv(su.uEye, R.eye); gl.uniform3fv(su.uTop, env.top); gl.uniform3fv(su.uHor, env.hor); gl.uniform3fv(su.uMoon, env.moon);
  gl.uniform1f(su.uStorm, env.storm); gl.uniform1f(su.uFlash, env.flash); gl.uniform1f(su.uTime, t); gl.uniform1f(su.uAur, env.aurora);
  gl.bindVertexArray(R.skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); R.draws++;
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  // meshes
  gl.useProgram(R.mesh.p); const mu = R.mesh.u;
  gl.uniformMatrix4fv(mu.uVP, false, R.vp); gl.uniform3fv(mu.uEye, R.eye); gl.uniform3fv(mu.uSunDir, env.sunDir); gl.uniform3fv(mu.uSunCol, env.sunCol);
  gl.uniform3fv(mu.uSky, env.sky); gl.uniform3fv(mu.uGround, env.ground); gl.uniform3fv(mu.uFog, env.fog); gl.uniform1f(mu.uFogD, env.fogD); gl.uniform1f(mu.uFlash, env.flash);
  const pl = R.pl, plp = R.plp || (R.plp = new Float32Array(MAXPL * 4)), plc = R.plc || (R.plc = new Float32Array(MAXPL * 3));
  for (let i = 0; i < pl.length; i++) { for (let j = 0; j < 4; j++) plp[i * 4 + j] = pl[i][j]; for (let j = 0; j < 3; j++) plc[i * 3 + j] = pl[i][4 + j]; }
  gl.uniform4fv(mu.uPL, plp); gl.uniform3fv(mu.uPC, plc); gl.uniform1i(mu.uNPL, pl.length);
  if (R.statVao) { gl.bindVertexArray(R.statVao); gl.drawArrays(gl.TRIANGLES, 0, R.statN); R.draws++; R.tris += R.statN / 3; }
  drawDyn(R.dyn);
  // bulbs
  gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.CULL_FACE);
  if (R.lightVao) {
    gl.useProgram(R.lights.p); const lu = R.lights.u;
    gl.uniformMatrix4fv(lu.uVP, false, R.vp); gl.uniform3fv(lu.uEye, R.eye); gl.uniform1f(lu.uTime, t); gl.uniform1f(lu.uPx, R.cv.height / (2 * Math.tan(R.fovY / 2)));
    gl.uniform4fv(lu.uRest, env.rest); gl.uniform1f(lu.uBoost, env.boost);
    gl.bindVertexArray(R.lightVao); gl.drawArrays(gl.POINTS, 0, R.lightN); R.draws++;
  }
  // sprites
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (R.sb.n) {
    gl.useProgram(R.spr.p); const pu = R.spr.u;
    gl.uniformMatrix4fv(pu.uVP, false, R.vp); gl.uniform3fv(pu.uEye, R.eye); gl.uniform1f(pu.uFogD, env.fogD); gl.uniform3fv(pu.uFog, env.fog);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.sbuf); gl.bufferData(gl.ARRAY_BUFFER, R.sb.f.subarray(0, R.sb.n * 4 * SSTRIDE), gl.STREAM_DRAW);
    gl.bindVertexArray(R.svao); gl.drawElements(gl.TRIANGLES, R.sb.n * 6, gl.UNSIGNED_SHORT, 0); R.draws++; R.tris += R.sb.n * 2;
  }
  // snow
  if (env.snow > 0) {
    gl.useProgram(R.snow.p); const nu = R.snow.u;
    gl.uniformMatrix4fv(nu.uVP, false, R.vp); gl.uniform3fv(nu.uEye, R.eye); gl.uniform3fv(nu.uDrift, env.drift); gl.uniform1f(nu.uBox, 46);
    gl.uniform1f(nu.uPx, R.cv.height / (2 * Math.tan(R.fovY / 2))); gl.uniform1f(nu.uAmt, env.snow);
    gl.bindVertexArray(R.snowVao); gl.drawArrays(gl.POINTS, 0, R.snowN); R.draws++;
  }
  gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE);
  // the gun and sleigh in your hands
  if (R.vm.n) {
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(R.mesh.p); gl.uniform1f(R.mesh.u.uFogD, 0); drawDyn(R.vm);
  }
  gl.bindVertexArray(null);
}
function drawDyn(B) {
  if (!B.n) return;
  const gl = R.gl; gl.bindBuffer(gl.ARRAY_BUFFER, B.buf);
  if (B.f.length > B.gpuCap) { gl.bufferData(gl.ARRAY_BUFFER, B.f.byteLength, gl.DYNAMIC_DRAW); B.gpuCap = B.f.length; }
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, B.f, 0, B.n * STRIDE);
  gl.bindVertexArray(B.vao); gl.drawArrays(gl.TRIANGLES, 0, B.n); R.draws++; R.tris += B.n / 3;
}
function invert4(o, m) {
  const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7], a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!det) return o; det = 1 / det;
  o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return o;
}
