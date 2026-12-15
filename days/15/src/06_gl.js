// =====================================================================================
//  Renderer: raw WebGL2, an orthographic iso camera. Flat colours: per-vertex colour, flat
//  face normals, a two-tone moon with baked shadows on the ground, banded warm point lights,
//  emissive groups (lanterns) driven by uniforms. Bold outlines: every solid mesh is drawn
//  again with front faces culled and pushed out along its smoothed normals (inverted hull).
//  The ice: deep water first, then the world mirrored under the ice plane (clipped to below
//  it), then the ice itself, see-through, with its own patterns and a marks texture that
//  remembers every scratch, spray and crack (drawn into with marks(), faded with fadeMarks()).
//  Extra passes: the night backdrop, additive glows and particles, footprints and blob
//  shadows, the snowfall.
//  Mesh vertex: pos3 nrm3 col3 mat1 smooth-normal3 (13 floats)
// =====================================================================================
const VSTRIDE = 13, MAXL = 12, MAXG = 48;
const BAYER = `const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float bayer() { int bi = (int(gl_FragCoord.x) & 3) + (int(gl_FragCoord.y) & 3) * 4; return (BAYER[bi] + .5) / 16.0; }`;
const VS_MAIN = `#version 300 es
in vec3 aPos; in vec3 aNrm; in vec3 aCol; in float aMat; in vec3 aSn;
uniform mat4 uVP, uModel; uniform vec2 uRes; uniform float uOutline, uOW;
out vec3 vPos, vNrm, vCol; flat out int vMat;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vec4 cp = uVP * wp;
  if (uOutline > 0.5 && uOutline < 1.5) {
    if (dot(aSn, aSn) < 0.01) { gl_Position = vec4(0.0, 0.0, -3.0, 1.0); return; }
    vec3 wn = normalize(mat3(uModel) * aSn);
    vec2 d = (uVP * vec4(wn, 0.0)).xy * uRes; float l = length(d);
    if (l > 1e-5) cp.xy += d / l * uOW * 2.0 / uRes * cp.w;
    cp.z += 0.0006 * cp.w;
  }
  gl_Position = cp;
  vPos = wp.xyz; vNrm = mat3(uModel) * aNrm; vCol = aCol; vMat = int(aMat + 0.5);
}`;
const MAT_ICE = 47, MAT_SEA = 46, MAT_LAND = 45;
const FS_MAIN = `#version 300 es
precision highp float; precision highp int;
in vec3 vPos, vNrm, vCol; flat in int vMat;
uniform vec3 uLP[${MAXL}], uLC[${MAXL}]; uniform float uLR[${MAXL}]; uniform int uNL;
uniform vec3 uSky, uGround, uMoonDir, uMoonCol, uOutCol, uBackCol, uTint, uSilCol, uHaze;
uniform float uGlow[${MAXG}], uMoonK, uOutline, uCut, uCutY, uFade, uShK, uMir, uClipY, uIce, uTime;
uniform vec3 uThin;
uniform int uCutMode; uniform sampler2D uShadow, uMarks; uniform vec4 uShXf, uMkXf; uniform vec2 uRes;
${BAYER}
out vec4 o;
float h21(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0)), f.x), f.y); }
void main() {
  if (uMir < 0.0 && vPos.y > uClipY) discard;   // the reflection only shows under the ice
  if (uCutMode == 1 && vPos.y > uCutY + bayer() * 0.08) discard;
  if (uCutMode == 2 && bayer() < uCut) discard;
  if (uOutline > 1.5) { if (bayer() > 0.62) discard; o = vec4(uSilCol, 1.0); return; }
  vec2 q = gl_FragCoord.xy / uRes - 0.5; float vig = (1.0 - 0.55 * dot(q, q)) * uFade;
  if (uOutline > 0.5) { o = vec4(uOutCol * vig, 1.0); return; }
  if (!gl_FrontFacing) { o = vec4(uBackCol * vig, 1.0); return; }
  vec3 n = normalize(vNrm); n.y *= uMir;   // a reflection is lit like the thing it reflects
  bool ice = vMat == ${MAT_ICE}, sea = vMat == ${MAT_SEA};
  float ndl = dot(n, -uMoonDir), lit = vMat == ${MAT_LAND} ? smoothstep(0.0, 0.6, ndl) : smoothstep(0.02, 0.16, ndl);   // (the mountains: shaded by how square they face the moon)
  if (vMat == 1 || ice) {
    vec2 g = vPos.xz + uMoonDir.xz * (vPos.y / -uMoonDir.y);
    lit *= 1.0 - texture(uShadow, g * uShXf.xy + uShXf.zw).r * uShK;
  }
  vec3 L = mix(uGround, uSky, n.y * 0.5 + 0.5) + uMoonCol * lit * uMoonK;
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= uNL) break;
    vec3 d = uLP[i] - vPos; float dd = dot(d, d), r2 = uLR[i] * uLR[i];
    if (dd >= r2) continue;
    float a = 1.0 - dd / r2; a *= a;
    a = (floor(a * 4.0) + smoothstep(0.0, 0.2, fract(a * 4.0))) * 0.25;   // soft bands
    float w = max(dot(n, d * inversesqrt(dd + 1e-4)), 0.0) * 0.88 + 0.12;
    L += uLC[i] * (a * w);
  }
  L = L / (1.0 + max(L - 1.0, 0.0) * 0.7);   // a soft shoulder so pools of light don't burn out
  vec3 base = vCol * uTint; float alpha = 1.0;
  if (ice) {
    if (uIce < 0.5) { o = vec4(vec3(0.13, 0.22, 0.4) * L * vig, 1.0); return; }   // the deep water under the ice
    vec2 p = vPos.xz;
    float nz = vn(p * 0.15) * 0.6 + vn(p * 0.48 + 7.0) * 0.4;
    float shore = smoothstep(0.78, 0.9, vCol.r);
    float clear = smoothstep(0.58, 0.6, nz) * (1.0 - shore), milky = smoothstep(0.4, 0.38, nz) * (1.0 - shore);
    base = mix(base, vec3(0.56, 0.76, 0.9), clear * 0.5);
    base = mix(base, vec3(0.78, 0.9, 0.97), milky * 0.45);
    // frozen bubbles, here and there
    vec2 gc = floor(p * 2.5); vec2 f = fract(p * 2.5) - 0.5 - (vec2(h21(gc + 3.1), h21(gc + 7.7)) - 0.5) * 0.6;
    float bub = h21(gc) > 0.955 ? 1.0 - smoothstep(0.03, 0.05, length(f) - h21(gc + 1.3) * 0.05) : 0.0;
    base = mix(base, vec3(0.92, 0.97, 1.0), bub * 0.8 * (1.0 - shore));
    // thin ice by the old fishing holes: dark and clear, the water right under it
    float th = (1.0 - smoothstep(uThin.z * 0.45, uThin.z, length(p - uThin.xy) + (vn(p * 1.4) - 0.5) * 0.7)) * (1.0 - shore);
    base = mix(base, vec3(0.1, 0.19, 0.36), th * 0.82); clear *= 1.0 - th;
    // what's been done to it: blade scratches (r), snow shavings (g), cracks (b)
    vec4 mk = texture(uMarks, p * uMkXf.xy + uMkXf.zw);
    float sc = clamp(mk.r, 0.0, 1.0), fr = clamp(mk.g, 0.0, 1.0), cr = clamp(mk.b, 0.0, 1.0);
    base = mix(base, vec3(0.9, 0.96, 1.0), sc * 0.8);
    base = mix(base, vec3(0.97, 0.98, 1.0), fr * 0.92);
    base = mix(base, vec3(0.16, 0.27, 0.5), cr * 0.9);
    alpha = mix(0.76, 0.96, max(shore, max(sc * 0.75, max(fr, cr)))) - clear * 0.1 * (1.0 - sc);
    alpha = mix(alpha, 0.55, th * (1.0 - max(sc, fr) * 0.7));
  }
  float glint = 0.0;
  if (sea) {
    if (uIce < 0.5) { o = vec4(mix(vec3(0.06, 0.11, 0.24) * L, uHaze, smoothstep(36.0, 125.0, length(vPos.xz)) * 0.85) * vig, 1.0); return; }   // the deep
    // pack ice: cells of a jittered grid, each a floe or open water (how many are floes: the red in the vertex colour)
    vec2 p = vPos.xz, g = p * 0.62, gi = floor(g), id = gi; float d1 = 9.0, d2 = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 cc = gi + vec2(float(i), float(j)), q = cc + 0.1 + vec2(h21(cc), h21(cc + 17.3)) * 0.8; float d = length(g - q);
      if (d < d1) { d2 = d1; d1 = d; id = cc; } else if (d < d2) d2 = d;
    }
    float icy = vCol.r + (vn(p * 0.3) - 0.5) * 0.25;
    float floe = step(h21(id + 5.1), icy) * smoothstep(0.05, 0.12, d2 - d1);
    vec3 water = vec3(0.1, 0.18, 0.34), fc = mix(vec3(0.74, 0.86, 0.95), vec3(0.93, 0.96, 1.0), step(0.45, h21(id + 2.7)));
    base = mix(water, fc, floe);
    alpha = mix(0.62, 0.97, floe);
    // the moon glinting on the open water, now here, now there
    vec2 gc = floor(p * 4.0); float tw = h21(gc + floor(uTime * 2.0 + h21(gc) * 7.0) * 3.7);
    glint = step(0.992, tw) * (1.0 - floe) * smoothstep(0.35, 0.7, vn(p * 0.15 + vec2(uTime * 0.03, 0.0)));
  }
  vec3 c = base * L + glint * vec3(0.75, 0.8, 0.95);
  if (vMat >= 2 && vMat < ${MAT_LAND}) { float g = uGlow[vMat]; c = mix(c, base * 1.3, clamp(g, 0.0, 1.0)); }
  if (!ice) c = mix(c, uHaze, smoothstep(36.0, 125.0, length(vPos.xz)) * 0.85);   // the far land fades into the night
  o = vec4(c * vig, alpha);
}`;
// the night behind the diorama: a gradient, stars, a soft glow behind the plinth
const VS_BG = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vP; void main() { vP = P[gl_VertexID]; gl_Position = vec4(P[gl_VertexID], 0.9999, 1.0); }`;
const FS_BG = `#version 300 es
precision highp float;
in vec2 vP; uniform vec3 uTop, uBot, uGlowC; uniform vec2 uRes, uC; uniform float uTime, uFade, uWarm;
out vec4 o;
float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
void main() {
  vec2 px = gl_FragCoord.xy; float y = vP.y * 0.5 + 0.5;
  vec3 c = mix(uBot, uTop, smoothstep(0.0, 1.0, y));
  float asp = uRes.x / uRes.y; vec2 d = (vP - uC) * vec2(asp, 1.0);
  c += uGlowC * exp(-dot(d, d) * 1.6) * (0.55 + 0.45 * uWarm);
  vec2 g = floor(px / 3.0); float s = h2(g);
  if (s > 0.9965) c += vec3(0.7, 0.75, 0.95) * (0.5 + 0.5 * sin(uTime * (1.0 + s * 3.0) + s * 50.0)) * smoothstep(0.2, 0.8, y);
  vec2 q = px / uRes - 0.5; c *= (1.0 - 0.55 * dot(q, q)) * uFade;
  o = vec4(c, 1.0);
}`;
// points: glows (additive) and particles (alpha). pos3 col4 size1 group1; size in metres
const VS_PTS = `#version 300 es
in vec3 aPos; in vec4 aCol; in float aSize; in float aGrp;
uniform mat4 uVP; uniform float uPxM, uMaxPx, uGlow[${MAXG}];
out vec4 vCol;
void main() {
  gl_Position = uVP * vec4(aPos, 1.0);
  float g = uGlow[int(aGrp + 0.5)];
  gl_PointSize = clamp(aSize * uPxM * (0.6 + 0.4 * min(g, 1.0)), 0.0, uMaxPx);
  vCol = vec4(aCol.rgb, aCol.a * g);
  if (g < 0.002) gl_Position = vec4(0.0, 0.0, -3.0, 1.0);
}`;
const FS_PTS = `#version 300 es
precision mediump float;
in vec4 vCol; uniform float uSoft, uFade; out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q);
  if (r > 1.0) discard;
  float a = uSoft > 0.5 ? (1.0 - r) * (1.0 - r) : smoothstep(1.0, 0.6, r);
  o = vec4(vCol.rgb * uFade, vCol.a * a);
}`;
// decals on the ground: footprints (fade with age) and blob shadows. pos3 birth1 alpha1
const VS_DEC = `#version 300 es
in vec3 aPos; in float aBirth; in float aA; uniform mat4 uVP; uniform float uTime, uLife;
out float vA;
void main() { gl_Position = uVP * vec4(aPos, 1.0); float age = uTime - aBirth; vA = aA * clamp(1.0 - age / uLife, 0.0, 1.0) * clamp(age * 8.0, 0.0, 1.0); }`;
const FS_DEC = `#version 300 es
precision mediump float; in float vA; uniform vec3 uCol; uniform float uFade; out vec4 o;
void main() { o = vec4(uCol * uFade, vA); }`;
// the snow globe's snowfall, all on the GPU, inside the plinth's cylinder
const VS_SNOW = `#version 300 es
in vec3 aSeed; uniform mat4 uVP; uniform float uTime, uPxM, uR, uH, uSpeed, uGC, uGR;
out float vA;
void main() {
  float a = aSeed.x * 6.2832, r = sqrt(aSeed.y) * uR;
  vec3 p = vec3(cos(a) * r, 0.0, sin(a) * r);
  float fall = uTime * (0.55 + aSeed.z * 0.45) * uSpeed;
  p.y = uH - mod(fall + aSeed.z * 97.0, uH) - 0.3;
  p.x += sin(uTime * 0.7 + aSeed.z * 40.0) * 0.5; p.z += cos(uTime * 0.5 + aSeed.x * 30.0) * 0.5;
  float lim = sqrt(max(0.0, uGR * uGR - (p.y - uGC) * (p.y - uGC))) - 0.8, l = length(p.xz); if (l > lim) p.xz *= max(lim, 0.0) / l;   // inside the glass
  gl_Position = uVP * vec4(p, 1.0);
  gl_PointSize = max(1.5, (0.035 + aSeed.z * 0.04) * uPxM);
  vA = smoothstep(0.0, 1.5, p.y + 0.3) * smoothstep(uH, uH - 3.0, p.y);
}`;
const FS_SNOW = `#version 300 es
precision mediump float; in float vA; uniform float uFade; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; if (dot(q, q) > 1.0) discard; o = vec4(vec3(0.93, 0.95, 1.0) * uFade, vA * 0.9); }`;

// marks on the ice, drawn into a texture laid over the pond: pos2 (world x, z), across1 (-1..1 over a line's width,
// 0 at a splat's centre and 1 at its rim), col3 (how much scratch, shavings, crack). Added up, so the ice wears in.
const VS_MK = `#version 300 es
in vec2 aPos; in float aU; in vec3 aCol; uniform vec4 uXf; out float vU; out vec3 vC;
void main() { vec2 t = aPos * uXf.xy + uXf.zw; gl_Position = vec4(t * 2.0 - 1.0, 0.0, 1.0); vU = aU; vC = aCol; }`;
const FS_MK = `#version 300 es
precision mediump float; in float vU; in vec3 vC; out vec4 o;
void main() { float a = 1.0 - smoothstep(0.35, 1.0, abs(vU)); o = vec4(vC * a, 1.0); }`;
const VS_FULL = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`;
const FS_FULL = `#version 300 es
precision mediump float; uniform vec4 uC; out vec4 o; void main() { o = uC; }`;

const G = {
  gl: null, w: 0, h: 0, calls: 0, tris: 0, aspect: 1, dpr: 1, quality: 1, pxM: 30,
  VP: new Float32Array(16), V: new Float32Array(16), P: new Float32Array(16), I: M4.ident(new Float32Array(16)),
  init(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('This browser has no WebGL2.');
    this.gl = gl; this.canvas = canvas;
    this.main = this.prog(VS_MAIN, FS_MAIN, ['aPos', 'aNrm', 'aCol', 'aMat', 'aSn']);
    this.bg = this.prog(VS_BG, FS_BG, []);
    this.pts = this.prog(VS_PTS, FS_PTS, ['aPos', 'aCol', 'aSize', 'aGrp']);
    this.dec = this.prog(VS_DEC, FS_DEC, ['aPos', 'aBirth', 'aA']);
    this.snow = this.prog(VS_SNOW, FS_SNOW, ['aSeed']);
    this.emptyVao = gl.createVertexArray();
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    this.lp = new Float32Array(MAXL * 3); this.lc = new Float32Array(MAXL * 3); this.lr = new Float32Array(MAXL);
    this.maxPt = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1] || 64;
  },
  prog(vs, fs, attrs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  },
  shadowTex(mask, n) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, mask);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.shTex = t;
  },
  buffer(data, sizes, dynamic) {
    const gl = this.gl, vao = gl.createVertexArray(), vbo = gl.createBuffer(), stride = sizes.reduce((a, b) => a + b, 0);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    let off = 0; sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, stride * 4, off); off += s * 4; });
    gl.bindVertexArray(null);
    return { vao, vbo, stride, count: data.length / stride, cap: data.length };
  },
  update(buf, data, n) {
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, buf.vbo);
    if (n > buf.cap) { gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); buf.cap = data.length; } else if (n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n);
    buf.count = n / buf.stride;
  },
  mesh(data, dynamic) { const b = this.buffer(data, [3, 3, 3, 1, 3], dynamic); b.model = M4.ident(new Float32Array(16)); b.tint = [1, 1, 1]; b.moonK = 1; b.outline = true; b.cut = 0; return b; },
  resize(cssW, cssH) {
    this.cssW = cssW; this.cssH = cssH;
    let dpr = Math.min(window.devicePixelRatio || 1, 2) * this.quality;
    const maxPx = 2.6e6; if (cssW * cssH * dpr * dpr > maxPx) dpr = Math.sqrt(maxPx / (cssW * cssH));
    const w = Math.max(64, Math.round(cssW * dpr)), h = Math.max(64, Math.round(cssH * dpr));
    if (w !== this.w || h !== this.h) { this.w = this.canvas.width = w; this.h = this.canvas.height = h; }
    this.dpr = dpr; this.aspect = w / h;
  },
  // cam: target (tx, ty, tz), yaw (0 = from the south-east), pitch, halfH (metres, half the view's height)
  begin(cam, sc) {
    const gl = this.gl; this.calls = 0; this.tris = 0;
    const halfH = cam.halfH, halfW = halfH * this.aspect, D = 130;
    const az = PI * .75 + cam.yaw; this.az = az; const ex = Math.sin(az) * Math.cos(cam.pitch), ez = -Math.cos(az) * Math.cos(cam.pitch), ey = Math.sin(cam.pitch);
    M4.ortho(this.P, -halfW, halfW, -halfH, halfH, 1, 320);
    M4.look(this.V, cam.tx + ex * D, cam.ty + ey * D, cam.tz + ez * D, cam.tx, cam.ty, cam.tz, 0); M4.mul(this.VP, this.P, this.V);
    this.pxM = this.h / (2 * halfH);
    gl.viewport(0, 0, this.w, this.h); gl.clearColor(0, 0, 0, 1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    this.cam = cam; this.sc = sc;
    { const s = this.bg, u = s.u; gl.useProgram(s.p); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      gl.uniform3fv(u.uTop, sc.bgTop); gl.uniform3fv(u.uBot, sc.bgBot); gl.uniform3fv(u.uGlowC, sc.bgGlow); gl.uniform2f(u.uRes, this.w, this.h);
      const c = this.project(0, -1, 0); gl.uniform2f(u.uC, c[0], c[1]);
      gl.uniform1f(u.uTime, sc.t); gl.uniform1f(u.uFade, sc.fade); gl.uniform1f(u.uWarm, sc.warm);
      gl.bindVertexArray(this.emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); this.calls++; }
    const m = this.main, u = m.u; gl.useProgram(m.p);
    const L = sc.lights; let n = 0;
    for (let i = 0; i < L.length && n < MAXL; i++) { const l = L[i]; if (l.k <= .001) continue; this.lp.set(l.p, n * 3); this.lc[n * 3] = l.c[0] * l.k; this.lc[n * 3 + 1] = l.c[1] * l.k; this.lc[n * 3 + 2] = l.c[2] * l.k; this.lr[n] = l.r; n++; }
    gl.uniform3fv(u.uLP, this.lp); gl.uniform3fv(u.uLC, this.lc); gl.uniform1fv(u.uLR, this.lr); gl.uniform1i(u.uNL, n);
    gl.uniform3fv(u.uSky, sc.ambSky); gl.uniform3fv(u.uGround, sc.ambGround); gl.uniform3fv(u.uMoonDir, sc.moonDir); gl.uniform3fv(u.uMoonCol, sc.moonCol);
    gl.uniform3fv(u.uHaze, sc.haze); gl.uniform1f(u.uTime, sc.t); gl.uniform3fv(u.uOutCol, sc.outCol); gl.uniform3fv(u.uBackCol, sc.backCol); gl.uniform3fv(u.uSilCol, sc.silCol);
    gl.uniform1fv(u.uGlow, sc.glow); gl.uniform1f(u.uFade, sc.fade); gl.uniform1f(u.uShK, sc.shK); gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform4fv(u.uShXf, sc.shXf); gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniform3fv(u.uThin, sc.thin || [0, 0, 0]);
    gl.uniform1f(u.uOW, Math.max(1.4, sc.outlinePx * this.dpr));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.uniform1i(u.uShadow, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.mkTex); gl.uniform1i(u.uMarks, 1); gl.uniform4fv(u.uMkXf, this.mkXf); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(u.uMir, 1); gl.uniform1f(u.uClipY, 0); gl.uniform1f(u.uIce, 1); gl.frontFace(gl.CCW);
    this.nLights = n; this.state = {};
  },
  project(x, y, z) { const m = this.VP; const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15]; return [cx / cw, cy / cw]; },
  // draw a mesh: pass 0 fill, 1 outline, 2 silhouette (where something hides it)
  draw(mesh, pass = 0, count) {
    const n = count === undefined ? mesh.count : count; if (!n) return;
    if (pass === 1 && !mesh.outline) return;
    const gl = this.gl, u = this.main.u, st = this.state;
    if (st.model !== mesh.model) { gl.uniformMatrix4fv(u.uModel, false, mesh.model); st.model = mesh.model; }
    if (st.pass !== pass) {
      gl.uniform1f(u.uOutline, pass); st.pass = pass;
      gl.cullFace(pass === 1 ? gl.FRONT : gl.BACK);
    }
    const cutMode = mesh.cut ? mesh.cutMode : 0;
    if (st.cutMode !== cutMode || (cutMode && (st.cut !== mesh.cut || st.cutY !== mesh.cutY))) { gl.uniform1i(u.uCutMode, cutMode); gl.uniform1f(u.uCut, mesh.cut); gl.uniform1f(u.uCutY, mesh.cutY || 0); st.cutMode = cutMode; st.cut = mesh.cut; st.cutY = mesh.cutY; }
    if (st.tint !== mesh.tint) { gl.uniform3fv(u.uTint, mesh.tint); st.tint = mesh.tint; }
    if (st.moonK !== mesh.moonK) { gl.uniform1f(u.uMoonK, mesh.moonK); st.moonK = mesh.moonK; }
    const both = cutMode === 1 && pass === 0;
    if (both) gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(mesh.vao); gl.drawArrays(gl.TRIANGLES, mesh.first || 0, n);
    if (both) gl.enable(gl.CULL_FACE);
    this.calls++; this.tris += n / 3;
  },
  endMain() { const gl = this.gl; gl.cullFace(gl.BACK); this.state = {}; },
  // mark what's drawn next in the stencil (the hero), so its silhouette only shows where something else hides it
  mark(on) { const gl = this.gl; if (on) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); } else gl.disable(gl.STENCIL_TEST); },
  silhouette(meshes) {
    const gl = this.gl; gl.useProgram(this.main.p); this.state = {};
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.NOTEQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    gl.depthFunc(gl.GREATER); gl.depthMask(false);
    for (const m of meshes) this.draw(m, 2);
    gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.STENCIL_TEST); this.endMain();
  },
  points(buf, n, soft, additive, first = 0) {
    if (!n) return;
    const gl = this.gl, s = this.pts, u = s.u, sc = this.sc; gl.useProgram(s.p);
    gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniform1f(u.uPxM, this.pxM); gl.uniform1f(u.uMaxPx, Math.min(this.maxPt, 256));
    gl.uniform1f(u.uSoft, soft ? 1 : 0); gl.uniform1f(u.uFade, sc.fade); gl.uniform1fv(u.uGlow, sc.glow);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.bindVertexArray(buf.vao); gl.drawArrays(gl.POINTS, first, n);
    gl.depthMask(true); gl.disable(gl.BLEND); this.calls++;
  },
  decals(buf, n, t, life, col) {
    if (!n) return;
    const gl = this.gl, s = this.dec, u = s.u, sc = this.sc; gl.useProgram(s.p);
    gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniform1f(u.uTime, t); gl.uniform1f(u.uLife, life); gl.uniform3fv(u.uCol, col); gl.uniform1f(u.uFade, sc.fade);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -6); gl.depthMask(false);
    gl.bindVertexArray(buf.vao); gl.drawArrays(gl.TRIANGLES, 0, n);
    gl.depthMask(true); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); this.calls++;
  },
  // ---- the ice's marks texture (n x n over the square [x0, x0 + size] in x and z)
  marksInit(n, x0, size) {
    const gl = this.gl; this.mkProg = this.prog(VS_MK, FS_MK, ['aPos', 'aU', 'aCol']); this.fullProg = this.prog(VS_FULL, FS_FULL, []);
    const t = this.mkTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.mkFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.mkFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.mkN = n; this.mkXf = [1 / size, 1 / size, -x0 / size, -x0 / size];
    this.mkBuf = this.buffer(new Float32Array(6 * 4096), [2, 1, 3], true);
    this.clearMarks();
  },
  mkBegin() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.mkFbo); gl.viewport(0, 0, this.mkN, this.mkN); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); },
  mkEnd() { const gl = this.gl; gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); },
  clearMarks() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.mkFbo); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); },
  // add marks: data is (x, z, across, r, g, b) per vertex, triangles
  marks(data, nVerts) {
    if (!nVerts) return;
    const gl = this.gl, s = this.mkProg; this.update(this.mkBuf, data, nVerts * 6);
    this.mkBegin(); gl.useProgram(s.p); gl.uniform4fv(s.u.uXf, this.mkXf); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.FUNC_ADD);
    gl.bindVertexArray(this.mkBuf.vao); gl.drawArrays(gl.TRIANGLES, 0, nVerts); this.mkEnd(); this.calls++;
  },
  // wear every mark down a little (snow dusting over it); k in 0..1, at least one 8-bit step
  fadeMarks(k) {
    const gl = this.gl, s = this.fullProg; this.mkBegin(); gl.useProgram(s.p);
    gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.uniform4f(s.u.uC, k, k, k, 0);
    gl.bindVertexArray(this.emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); this.mkEnd(); this.calls++;
  },
  // under the ice: the deep water (no depth, so the reflection can draw over it), then the ice on top, see-through
  ice(mesh, top) {
    const gl = this.gl, u = this.main.u; gl.useProgram(this.main.p); this.state = {};
    gl.uniform1f(u.uIce, top ? 1 : 0);
    if (top) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else gl.depthMask(false);
    this.draw(mesh, 0);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.uniform1f(u.uIce, 1); this.state = {};
  },
  // the reflection: meshes drawn with a mirror matrix flip their winding
  mirror(on, clipY) {
    const gl = this.gl, u = this.main.u; gl.useProgram(this.main.p); this.state = {};
    gl.uniform1f(u.uMir, on ? -1 : 1); gl.uniform1f(u.uClipY, clipY || 0); gl.frontFace(on ? gl.CW : gl.CCW);
  },
  snowfall(buf, t, speed, r, h) {
    const gl = this.gl, s = this.snow, u = s.u, sc = this.sc; gl.useProgram(s.p);
    gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniform1f(u.uTime, t); gl.uniform1f(u.uPxM, this.pxM); gl.uniform1f(u.uR, r); gl.uniform1f(u.uH, h); gl.uniform1f(u.uSpeed, speed); gl.uniform1f(u.uFade, sc.fade); gl.uniform1f(u.uGC, GLOBE.cy); gl.uniform1f(u.uGR, GLOBE.r);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.bindVertexArray(buf.vao); gl.drawArrays(gl.POINTS, 0, buf.count);
    gl.depthMask(true); gl.disable(gl.BLEND); this.calls++;
  },
};
