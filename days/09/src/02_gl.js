// =====================================================================================
//  Renderer: raw WebGL2, our own. Programs:
//   DEPTH  the shadow pass: the world and the rider into a depth texture seen from the sun
//          (orthographic box that follows the rider, snapped to whole texels so it never shimmers).
//   MESH   flat-shaded vertex-coloured triangles (pos3 nrm3 rgb+emissive): sun lambert with the
//          shadow map (hardware PCF, 4 taps), sky/snow hemisphere ambient, haze to the horizon.
//          The static world is one buffer written in chunks down the run; the visible chunks are
//          always one contiguous range, so the whole world is one draw call.
//   TRAIL  carve tracks: a ribbon on the snow, multiplied into the colour under it.
//   SPRITE camera-facing quads built on the CPU (glow, disc, ring, sparkle, puff, square, streak),
//          premultiplied alpha: alpha 0 means additive light.
//   BULBS  the lodge's Christmas lights as one point draw that twinkles in the shader.
//   SKY    one full-screen triangle: gradient, sun disc and halo, soft clouds.
// =====================================================================================
const STRIDE = 10, SSTRIDE = 10, TSTRIDE = 4;
const SHADOW_N = 2048, SHADOW_HALF = 58;
const R = { gl: null, cv: null, W: 1, H: 1, dpr: 1, scale: 1, aspect: 1, fovY: 60 * DEG, draws: 0, tris: 0,
  vp: M4.make(), view: M4.make(), proj: M4.make(), inv: new Float32Array(16), svp: M4.make(), sview: M4.make(), sproj: M4.make(),
  eye: [0, 0, 0], fwd: [0, 0, 1], right: [-1, 0, 0], up: [0, 1, 0], stat: [], shadowOn: true, statN: 0, viewDist: 820 };

const VS_DEPTH = `#version 300 es
in vec3 aPos; uniform mat4 uVP;
void main() { gl_Position = uVP * vec4(aPos, 1.0); }`;
const FS_DEPTH = `#version 300 es
precision mediump float; void main() {}`;

const VS_MESH = `#version 300 es
in vec3 aPos; in vec3 aNrm; in vec4 aCol;
uniform mat4 uVP;
out vec3 vPos; out vec3 vNrm; out vec4 vCol;
void main() { vPos = aPos; vNrm = aNrm; vCol = aCol; gl_Position = uVP * vec4(aPos, 1.0); }`;
const FS_MESH = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vPos; in vec3 vNrm; in vec4 vCol;
uniform vec3 uEye, uSunDir, uSunCol, uSky, uGround, uFog; uniform float uFogD, uFlash;
uniform sampler2DShadow uShadow; uniform mat4 uSVP; uniform float uShOn, uShBias, uShTex;
out vec4 o;
float shadowF(vec3 p, vec3 n, float nd) {
  vec3 q = (uSVP * vec4(p + n * 0.07, 1.0)).xyz * 0.5 + 0.5;
  vec2 e = min(q.xy, 1.0 - q.xy);
  float edge = smoothstep(0.0, 0.1, min(e.x, e.y)) * uShOn;
  if (edge <= 0.0 || q.z >= 1.0) return 1.0;
  float z = q.z - uShBias * (0.05 + 0.25 * (1.0 - nd));
  float t = uShTex * 0.6;
  float s = texture(uShadow, vec3(q.xy + vec2(-t, -t), z)) + texture(uShadow, vec3(q.xy + vec2(t, -t), z))
          + texture(uShadow, vec3(q.xy + vec2(-t, t), z)) + texture(uShadow, vec3(q.xy + vec2(t, t), z));
  return mix(1.0, s * 0.25, edge);
}
void main() {
  vec3 n = normalize(vNrm);
  float nd = dot(n, uSunDir);
  float sh = nd > 0.0 ? shadowF(vPos, n, nd) : 0.0;
  vec3 L = mix(uGround, uSky, n.y * 0.5 + 0.5) + uSunCol * (max(nd, 0.0) * sh);
  vec3 c = vCol.rgb * L + vCol.rgb * vCol.a * 1.4 + uFlash;
  float d = length(vPos - uEye);
  c = mix(uFog, c, exp(-pow(d * uFogD, 1.5)));
  o = vec4(c, 1.0);
}`;
const VS_TRAIL = `#version 300 es
in vec3 aPos; in float aA;
uniform mat4 uVP; uniform vec3 uEye; uniform float uFogD;
out float vA;
void main() { gl_Position = uVP * vec4(aPos, 1.0); vA = aA * exp(-pow(length(aPos - uEye) * uFogD, 1.5)); }`;
const FS_TRAIL = `#version 300 es
precision mediump float;
in float vA; uniform vec3 uCol; out vec4 o;
void main() { o = vec4(mix(vec3(1.0), uCol, vA), 1.0); }`;
const VS_SPR = `#version 300 es
in vec3 aPos; in vec2 aUV; in vec4 aCol; in float aShape;
uniform mat4 uVP; uniform vec3 uEye; uniform float uFogD;
out vec2 vUV; out vec4 vCol; flat out int vShape; out float vFog;
void main() { gl_Position = uVP * vec4(aPos, 1.0); vUV = aUV; vCol = aCol; vShape = int(aShape + 0.5); vFog = exp(-pow(length(aPos - uEye) * uFogD, 1.5)); }`;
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
  vec4 c = vCol * a;
  if (vCol.a > 0.0) c.rgb = mix(uFog * c.a, c.rgb, vFog);
  else c.rgb *= vFog;
  o = c;
}`;
const VS_BULB = `#version 300 es
in vec3 aPos; in vec2 aSeed;
uniform mat4 uVP; uniform vec3 uEye; uniform float uTime, uPx, uBoost;
out vec3 vCol;
vec3 festive(float s) { int i = int(fract(s * 7.13) * 5.0);
  return i == 0 ? vec3(1.0, 0.2, 0.16) : i == 1 ? vec3(0.2, 1.0, 0.35) : i == 2 ? vec3(1.0, 0.8, 0.25) : i == 3 ? vec3(0.3, 0.55, 1.0) : vec3(1.0, 0.45, 0.85); }
void main() {
  gl_Position = uVP * vec4(aPos, 1.0);
  float s = aSeed.x, d = length(aPos - uEye);
  float tw = 0.55 + 0.45 * sin(uTime * (1.5 + s * 3.0) + s * 40.0);
  vCol = festive(s) * mix(0.7, 1.2, tw) * uBoost;
  gl_PointSize = clamp(aSeed.y * uPx * (0.8 + 0.5 * uBoost) / max(d, 1.0), 1.5, 40.0);
}`;
const FS_BULB = `#version 300 es
precision mediump float;
in vec3 vCol; out vec4 o;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r2 = dot(p, p); if (r2 > 1.0) discard;
  float a = exp(-r2 * 5.0) + step(r2, 0.08) * 0.8; o = vec4(vCol * a, 0.0); }`;
const VS_SKY = `#version 300 es
in vec2 aP; out vec2 vP;
void main() { vP = aP; gl_Position = vec4(aP, 0.9999, 1.0); }`;
const FS_SKY = `#version 300 es
precision highp float;
in vec2 vP; uniform mat4 uInv; uniform vec3 uEye, uTop, uHor, uSun, uSunCol, uCloud; uniform float uTime;
out vec4 o;
float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec4 w = uInv * vec4(vP, 1.0, 1.0); vec3 d = normalize(w.xyz / w.w - uEye);
  float y = d.y;
  vec3 c = mix(uHor, uTop, pow(clamp(y, 0.0, 1.0), 0.55));
  float m = max(dot(d, uSun), 0.0);
  c += uSunCol * (pow(m, 8.0) * 0.28 + pow(m, 90.0) * 0.5);
  c = mix(c, vec3(1.0, 0.98, 0.92) + uSunCol * 0.3, smoothstep(0.99955, 0.99975, m));
  if (y > 0.0) {
    vec2 uv = d.xz / (y + 0.1) * 0.7 + vec2(uTime * 0.006, uTime * 0.002);
    float n = vn(uv) * 0.5 + vn(uv * 2.03 + 3.1) * 0.27 + vn(uv * 4.1 + 7.7) * 0.15 + vn(uv * 8.3 + 1.3) * 0.08;
    float a = smoothstep(0.5, 0.74, n) * smoothstep(0.0, 0.2, y) * (1.0 - smoothstep(0.55, 0.95, y));
    vec3 cc = mix(uCloud * 0.86, uCloud, smoothstep(0.55, 0.8, n)) + uSunCol * pow(m, 6.0) * 0.4;
    c = mix(c, cc, a * 0.9);
  } else c = mix(uHor, uHor * 0.92, clamp(-y * 4.0, 0.0, 1.0));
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
  constructor(cap, stride = STRIDE) { this.st = stride; this.f = new Float32Array(cap * stride); this.n = 0; this.buf = null; this.vao = null; this.gpuCap = 0; }
  reset() { this.n = 0; }
  grow(need) { let c = this.f.length / this.st; while (c < need) c *= 2; const f = new Float32Array(c * this.st); f.set(this.f.subarray(0, this.n * this.st)); this.f = f; }
}
class SprBatch {
  constructor(cap) { this.cap = cap; this.f = new Float32Array(cap * 4 * SSTRIDE); this.n = 0; }
  reset() { this.n = 0; }
}

function initGL() {
  const cv = R.cv = $('gl');
  const gl = R.gl = cv.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) throw new Error('This game needs WebGL2.');
  R.depth = compile(VS_DEPTH, FS_DEPTH, ['aPos']);
  R.mesh = compile(VS_MESH, FS_MESH, ['aPos', 'aNrm', 'aCol']);
  R.trail = compile(VS_TRAIL, FS_TRAIL, ['aPos', 'aA']);
  R.spr = compile(VS_SPR, FS_SPR, ['aPos', 'aUV', 'aCol', 'aShape']);
  R.bulb = compile(VS_BULB, FS_BULB, ['aPos', 'aSeed']);
  R.sky = compile(VS_SKY, FS_SKY, ['aP']);
  R.dyn = new DynMesh(1 << 14); R.dyn.buf = gl.createBuffer(); R.dyn.vao = makeVAO(R.dyn.buf, MESH_LAYOUT, STRIDE);
  R.tr = new DynMesh(1 << 12, TSTRIDE); R.tr.buf = gl.createBuffer(); R.tr.vao = makeVAO(R.tr.buf, [[3, 0], [1, 3]], TSTRIDE);
  R.sb = new SprBatch(5000);
  R.sbuf = gl.createBuffer(); R.svao = makeVAO(R.sbuf, [[3, 0], [2, 3], [4, 5], [1, 9]], SSTRIDE);
  const idx = new Uint16Array(R.sb.cap * 6);
  for (let i = 0; i < R.sb.cap; i++) { const v = i * 4, k = i * 6; idx[k] = v; idx[k + 1] = v + 1; idx[k + 2] = v + 2; idx[k + 3] = v; idx[k + 4] = v + 2; idx[k + 5] = v + 3; }
  gl.bindVertexArray(R.svao); R.sidx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.sidx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
  const sk = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sk); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  R.skyVao = makeVAO(sk, [[2, 0]], 2);
  // the shadow map: a depth texture compared in hardware (sampler2DShadow, linear = 2x2 PCF)
  R.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.shTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_N, SHADOW_N);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  R.shFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, R.shFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.shTex, 0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  R.shadowOn = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
  resize();
}

// the static world: two buffers (0: the run and everything near it, which casts shadows; 1: the mountain
// sides and far forest), each written in chunks down the run ({first, count, c, r} in vertices / metres)
function uploadStatic(set, f32, chunks) {
  const gl = R.gl, buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, f32, gl.STATIC_DRAW);
  R.stat[set] = { vao: makeVAO(buf, MESH_LAYOUT, STRIDE), n: f32.length / STRIDE, chunks };
  R.statN = R.stat.reduce((a, s) => a + (s ? s.n : 0), 0);
}
function uploadFar(f32) {
  const gl = R.gl; R.farN = f32.length / STRIDE;
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, f32, gl.STATIC_DRAW);
  R.farVao = makeVAO(b, MESH_LAYOUT, STRIDE);
}
function uploadBulbs(f32) {
  const gl = R.gl; R.bulbN = f32.length / 5;
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, f32, gl.STATIC_DRAW);
  R.bulbVao = makeVAO(b, [[3, 0], [2, 3]], 5);
}

function resize() {
  R.dpr = Math.min(window.devicePixelRatio || 1, 2) * R.scale;
  R.W = window.innerWidth; R.H = window.innerHeight; R.aspect = R.W / R.H;
  R.cv.width = Math.max(1, Math.round(R.W * R.dpr)); R.cv.height = Math.max(1, Math.round(R.H * R.dpr));
}

// frustum planes (Gribb-Hartmann) of a view-projection matrix, for chunk culling
function planes(m) {
  const P = [];
  for (const [s, r] of [[1, 0], [-1, 0], [1, 1], [-1, 1], [1, 2], [-1, 2]]) {
    const a = m[3] + s * m[r], b = m[7] + s * m[4 + r], c = m[11] + s * m[8 + r], d = m[15] + s * m[12 + r], l = Math.hypot(a, b, c);
    P.push([a / l, b / l, c / l, d / l]);
  }
  return P;
}
// the visible chunks as one contiguous range [first, count] of vertices (chunks run in order down the mountain)
function visRange(ch, m, eye, maxD) {
  const P = planes(m); let lo = -1, hi = -1;
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i].c, r = ch[i].r; let inside = true;
    if (eye && Math.hypot(c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]) - r > maxD) continue;
    for (const p of P) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] < -r) { inside = false; break; }
    if (inside) { if (lo < 0) lo = i; hi = i; }
  }
  if (lo < 0) return null;
  return [ch[lo].first, ch[hi].first + ch[hi].count - ch[lo].first];
}
function drawStatic(set, m, eye, maxD) {
  const S = R.stat[set]; if (!S) return; const vr = visRange(S.chunks, m, eye, maxD); if (!vr) return;
  const gl = R.gl; gl.bindVertexArray(S.vao); gl.drawArrays(gl.TRIANGLES, vr[0], vr[1]); R.draws++; R.tris += vr[1] / 3;
}
function setCamera(eye, fwd, up, fovY) {
  const f = V.norm(fwd), r = V.norm(V.cross(f, up)), u = V.cross(r, f);
  R.eye = eye; R.fwd = f; R.right = r; R.up = u; R.fovY = fovY;
  M4.view(R.view, eye, r, u, f);
  M4.persp(R.proj, R.fovY, R.aspect, 0.25, 4200);
  M4.mul(R.vp, R.proj, R.view);
}
// the sun's camera: an orthographic box around `focus`, snapped to whole shadow texels
function setShadow(focus, sunDir) {
  const f = V.mul(sunDir, -1), up = Math.abs(f[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0];
  const r = V.norm(V.cross(f, up)), u = V.cross(r, f), texel = SHADOW_HALF * 2 / SHADOW_N;
  // snap the focus in light space
  const fx = Math.round(V.dot(focus, r) / texel) * texel, fy = Math.round(V.dot(focus, u) / texel) * texel, fz = V.dot(focus, f);
  const c = V.add(V.add(V.mul(r, fx), V.mul(u, fy)), V.mul(f, fz)), eye = V.mad(c, f, -260);
  M4.view(R.sview, eye, r, u, f);
  M4.ortho(R.sproj, -SHADOW_HALF, SHADOW_HALF, -SHADOW_HALF, SHADOW_HALF, 1, 520);
  M4.mul(R.svp, R.sproj, R.sview);
  R.shSpan = 519;
}
// world -> CSS pixels (null when behind the camera)
function project(p) {
  const m = R.vp, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  if (w < 0.1) return null;
  return [(x / w * 0.5 + 0.5) * R.W, (0.5 - y / w * 0.5) * R.H, w];
}

// ---- dynamic mesh writes: copy a part mesh through a matrix, with an optional colour flash
function putMesh(B, a, m, flash = 0, glow = 0) {
  const nv = a.length / STRIDE; if (B.n + nv > B.f.length / STRIDE) B.grow(B.n + nv);
  const o = B.f; let k = B.n * STRIDE;
  const m0 = m[0], m1 = m[1], m2 = m[2], m4 = m[4], m5 = m[5], m6 = m[6], m8 = m[8], m9 = m[9], m10 = m[10], m12 = m[12], m13 = m[13], m14 = m[14];
  const kf = 1 - flash;
  for (let i = 0; i < a.length; i += STRIDE) {
    const x = a[i], y = a[i + 1], z = a[i + 2], nx = a[i + 3], ny = a[i + 4], nz = a[i + 5];
    o[k] = m0 * x + m4 * y + m8 * z + m12; o[k + 1] = m1 * x + m5 * y + m9 * z + m13; o[k + 2] = m2 * x + m6 * y + m10 * z + m14;
    o[k + 3] = m0 * nx + m4 * ny + m8 * nz; o[k + 4] = m1 * nx + m5 * ny + m9 * nz; o[k + 5] = m2 * nx + m6 * ny + m10 * nz;
    o[k + 6] = a[i + 6] * kf + flash; o[k + 7] = a[i + 7] * kf + flash; o[k + 8] = a[i + 8] * kf + flash; o[k + 9] = a[i + 9] + glow;
    k += STRIDE;
  }
  B.n += nv;
}
// a trail quad strip vertex
function trailVert(x, y, z, a) { const B = R.tr; if (B.n + 1 > B.f.length / TSTRIDE) B.grow(B.n + 64); const o = B.f, k = B.n * TSTRIDE; o[k] = x; o[k + 1] = y; o[k + 2] = z; o[k + 3] = a; B.n++; }

const QU = [-1, 1, 1, -1], QV = [-1, -1, 1, 1];
// ---- sprites: a quad facing the camera; shape 0 glow, 1 disc, 2 ring, 3 sparkle, 4 puff, 5 square, 6 streak
// colour is straight; a = 0 makes it additive light. rot turns it in the screen plane, sx stretches it.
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

// ---- one frame: shadow pass, sky, far peaks, world, rider, tracks, bulbs, sprites
function meshUniforms(env, fogK, shadow) {
  const gl = R.gl, mu = R.mesh.u;
  gl.uniformMatrix4fv(mu.uVP, false, R.vp); gl.uniform3fv(mu.uEye, R.eye); gl.uniform3fv(mu.uSunDir, env.sunDir); gl.uniform3fv(mu.uSunCol, env.sunCol);
  gl.uniform3fv(mu.uSky, env.sky); gl.uniform3fv(mu.uGround, env.ground); gl.uniform3fv(mu.uFog, env.fog); gl.uniform1f(mu.uFogD, env.fogD * fogK); gl.uniform1f(mu.uFlash, env.flash);
  gl.uniformMatrix4fv(mu.uSVP, false, R.svp); gl.uniform1f(mu.uShOn, shadow && R.shadowOn ? 1 : 0); gl.uniform1f(mu.uShBias, 1 / R.shSpan); gl.uniform1f(mu.uShTex, 1 / SHADOW_N);
  gl.uniform1i(mu.uShadow, 0);
}
function renderFrame(env, t) {
  const gl = R.gl; R.draws = 0; R.tris = 0;
  // shadow pass
  if (R.shadowOn) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.shFbo); gl.viewport(0, 0, SHADOW_N, SHADOW_N);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(R.depth.p); gl.uniformMatrix4fv(R.depth.u.uVP, false, R.svp);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.0, 3.0); gl.disable(gl.CULL_FACE);
    drawStatic(0, R.svp);
    if (R.dyn.n) { uploadDyn(R.dyn); gl.bindVertexArray(R.dyn.vao); gl.drawArrays(gl.TRIANGLES, 0, R.dyn.n); R.draws++; R.tris += R.dyn.n / 3; }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  gl.viewport(0, 0, R.cv.width, R.cv.height);
  gl.clearColor(env.fog[0], env.fog[1], env.fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // sky
  invert4(R.inv, R.vp);
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  gl.useProgram(R.sky.p); const su = R.sky.u;
  gl.uniformMatrix4fv(su.uInv, false, R.inv); gl.uniform3fv(su.uEye, R.eye); gl.uniform3fv(su.uTop, env.top); gl.uniform3fv(su.uHor, env.hor);
  gl.uniform3fv(su.uSun, env.sunDir); gl.uniform3fv(su.uSunCol, env.sunGlow); gl.uniform3fv(su.uCloud, env.cloud); gl.uniform1f(su.uTime, t);
  gl.bindVertexArray(R.skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); R.draws++;
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  // meshes
  gl.useProgram(R.mesh.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.shTex);
  if (R.farVao) { meshUniforms(env, 0.16, false); gl.bindVertexArray(R.farVao); gl.drawArrays(gl.TRIANGLES, 0, R.farN); R.draws++; R.tris += R.farN / 3; }
  meshUniforms(env, 1, true);
  drawStatic(0, R.vp, R.eye, R.viewDist); drawStatic(1, R.vp, R.eye, R.viewDist + 300);
  if (R.dyn.n) { if (!R.shadowOn) uploadDyn(R.dyn); gl.bindVertexArray(R.dyn.vao); gl.drawArrays(gl.TRIANGLES, 0, R.dyn.n); R.draws++; R.tris += R.dyn.n / 3; }
  // carve tracks, multiplied into the snow
  gl.depthMask(false); gl.enable(gl.BLEND); gl.disable(gl.CULL_FACE);
  if (R.tr.n) {
    gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -4);
    gl.useProgram(R.trail.p); const tu = R.trail.u;
    gl.uniformMatrix4fv(tu.uVP, false, R.vp); gl.uniform3fv(tu.uEye, R.eye); gl.uniform1f(tu.uFogD, env.fogD * 1.6); gl.uniform3fv(tu.uCol, env.track);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.tr.buf); gl.bufferData(gl.ARRAY_BUFFER, R.tr.f.subarray(0, R.tr.n * TSTRIDE), gl.STREAM_DRAW);
    gl.bindVertexArray(R.tr.vao); gl.drawArrays(gl.TRIANGLES, 0, R.tr.n); R.draws++; R.tris += R.tr.n / 3;
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  // Christmas lights
  gl.blendFunc(gl.ONE, gl.ONE);
  if (R.bulbVao && env.bulbs > 0) {
    gl.useProgram(R.bulb.p); const lu = R.bulb.u;
    gl.uniformMatrix4fv(lu.uVP, false, R.vp); gl.uniform3fv(lu.uEye, R.eye); gl.uniform1f(lu.uTime, t); gl.uniform1f(lu.uPx, R.cv.height / (2 * Math.tan(R.fovY / 2))); gl.uniform1f(lu.uBoost, env.bulbs);
    gl.bindVertexArray(R.bulbVao); gl.drawArrays(gl.POINTS, 0, R.bulbN); R.draws++;
  }
  // sprites
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (R.sb.n) {
    gl.useProgram(R.spr.p); const pu = R.spr.u;
    gl.uniformMatrix4fv(pu.uVP, false, R.vp); gl.uniform3fv(pu.uEye, R.eye); gl.uniform1f(pu.uFogD, env.fogD); gl.uniform3fv(pu.uFog, env.fog);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.sbuf); gl.bufferData(gl.ARRAY_BUFFER, R.sb.f.subarray(0, R.sb.n * 4 * SSTRIDE), gl.STREAM_DRAW);
    gl.bindVertexArray(R.svao); gl.drawElements(gl.TRIANGLES, R.sb.n * 6, gl.UNSIGNED_SHORT, 0); R.draws++; R.tris += R.sb.n * 2;
  }
  gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE);
  gl.bindVertexArray(null);
}
function uploadDyn(B) {
  const gl = R.gl; gl.bindBuffer(gl.ARRAY_BUFFER, B.buf);
  if (B.f.length > B.gpuCap) { gl.bufferData(gl.ARRAY_BUFFER, B.f.byteLength, gl.DYNAMIC_DRAW); B.gpuCap = B.f.length; }
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, B.f, 0, B.n * B.st);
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
