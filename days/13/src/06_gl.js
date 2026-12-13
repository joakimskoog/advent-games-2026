// =====================================================================================
//  Renderer: raw WebGL2. The canvas is small (about 270 px on its short side) and CSS scales
//  it up with square pixels. The main shader lights (hemisphere ambient, moon, a capped list
//  of nearest point lights, the van's headlight cone), fogs, snaps vertices to the pixel grid
//  and dithers to 15-bit colour. Extra passes: sky (stars, moon, aurora), additive glows,
//  alpha decals (tyre tracks, shadows), particles and falling snow.
//  Main vertex: pos3 nrm3 col3 uv2 tile emis  (13 floats)
// =====================================================================================
const VSTRIDE = 13, MAXL = 12, MAXG = 40, ATLAS = 256, TILE_PX = 32;
const DITHER = `const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
vec3 dither(vec3 c) { int bi = (int(gl_FragCoord.x) & 3) + (int(gl_FragCoord.y) & 3) * 4; return floor(c * 31.0 + BAYER[bi] / 16.0) / 31.0; }`;
const FOG = `uniform vec3 uFogC; uniform float uFogD, uFogK;
float fogF(float d) { float k = d * uFogD * uFogK; return exp(-k * k); }`;
const VS_MAIN = `#version 300 es
in vec3 aPos; in vec3 aNrm; in vec3 aCol; in vec2 aUV; in float aTile; in float aEmis;
uniform mat4 uVP, uModel; uniform vec2 uRes; uniform float uSnap;
out vec3 vPos, vNrm, vCol, vAff; out vec2 vUV;
flat out int vTile, vEmis;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vec4 cp = uVP * wp;
  if (cp.w > 0.1 && uSnap > 0.0) { vec2 g = uRes * 0.5 * uSnap; cp.xy = floor(cp.xy / cp.w * g + 0.5) / g * cp.w; }   // PS1 vertex snap
  gl_Position = cp;
  vPos = wp.xyz; vNrm = mat3(uModel) * aNrm; vCol = aCol; vUV = aUV; vAff = vec3(aUV * cp.w, cp.w);
  vTile = int(aTile + 0.5); vEmis = int(aEmis + 0.5);
}`;
const FS_MAIN = `#version 300 es
precision highp float; precision highp int;
in vec3 vPos, vNrm, vCol, vAff; in vec2 vUV;
flat in int vTile, vEmis;
uniform sampler2D uAtlas;
uniform vec3 uLP[${MAXL}], uLC[${MAXL}]; uniform float uLR[${MAXL}]; uniform int uNL;
uniform vec3 uSky, uGround, uMoonDir, uMoonCol, uEye, uTint;
uniform vec3 uHP, uHD, uHC; uniform float uAffine, uFade;
uniform float uGrp[${MAXG}]; uniform vec2 uRes;
${FOG}
${DITHER}
out vec4 o;
void main() {
  vec2 uv = mix(vUV, vAff.xy / vAff.z, uAffine);
  ivec2 tc = ivec2((vTile % 8) * ${TILE_PX}, (vTile / 8) * ${TILE_PX}) + ivec2(fract(uv) * ${TILE_PX}.0);
  vec3 base = texelFetch(uAtlas, tc, 0).rgb * vCol * uTint;
  vec3 n = normalize(vNrm);
  vec3 L = mix(uGround, uSky, n.y * 0.5 + 0.5) + uMoonCol * max(dot(n, -uMoonDir), 0.0);
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= uNL) break;
    vec3 d = uLP[i] - vPos; float dd = dot(d, d), r2 = uLR[i] * uLR[i];
    if (dd >= r2) continue;
    float a = 1.0 - dd / r2; a *= a;
    float ndl = max(dot(n, d * inversesqrt(dd + 1e-4)), 0.0) * 0.8 + 0.2;
    L += uLC[i] * (a * ndl);
  }
  // headlights: one cone from between the lamps
  { vec3 d = vPos - uHP; float dl = length(d); vec3 dn = d / max(dl, 1e-3);
    float cone = smoothstep(0.80, 0.95, dot(dn, uHD)), fall = 1.0 - smoothstep(4.0, 48.0, dl), near = smoothstep(0.6, 2.5, dl);
    L += uHC * cone * fall * fall * near * (max(dot(n, -dn), 0.0) * 0.85 + 0.15); }
  vec3 c = base * L + base * uGrp[vEmis];
  float dist = length(vPos - uEye);
  c = mix(uFogC, c, fogF(dist));
  vec2 q = gl_FragCoord.xy / uRes - 0.5;
  c *= (1.0 - 0.5 * dot(q, q)) * uFade;
  o = vec4(dither(c), 1.0);
}`;
// sky: a full-screen triangle; the ray comes from the inverse view-projection
const VS_SKY = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vNdc;
void main() { vNdc = P[gl_VertexID]; gl_Position = vec4(P[gl_VertexID], 0.9999, 1.0); }`;
const FS_SKY = `#version 300 es
precision highp float;
in vec2 vNdc; uniform mat4 uInv; uniform vec3 uTop, uHor, uMoonDir; uniform float uTime, uAurora, uFade; uniform vec2 uRes;
${DITHER}
out vec4 o;
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec4 a = uInv * vec4(vNdc, -1.0, 1.0), b = uInv * vec4(vNdc, 1.0, 1.0);
  vec3 d = normalize(b.xyz / b.w - a.xyz / a.w);
  float y = d.y;
  vec3 c = mix(uHor, uTop, smoothstep(-0.05, 0.55, y));
  // stars: a hashed grid on the sky sphere, twinkling
  vec3 g = floor(d * 160.0); float s = h3(g);
  if (s > 0.985 && y > 0.02) { float tw = 0.6 + 0.4 * sin(uTime * (1.5 + s * 4.0) + s * 40.0); c += vec3(0.75, 0.8, 1.0) * (s - 0.985) * 60.0 * tw * smoothstep(0.02, 0.25, y); }
  // the moon and its halo
  float m = dot(d, -uMoonDir);
  c += vec3(0.95, 0.95, 1.0) * smoothstep(0.9993, 0.9996, m) + vec3(0.25, 0.3, 0.45) * pow(max(m, 0.0), 60.0) * 0.6;
  // the aurora: curtains that wake at the payoff
  if (uAurora > 0.001 && y > 0.0) {
    float ang = atan(d.x, -d.z), band = sin(ang * 3.0 + uTime * 0.15) * 0.08 + 0.28;
    float curtain = smoothstep(0.16, 0.0, abs(y - band)) * (0.55 + 0.45 * sin(ang * 23.0 + uTime * 0.7 + sin(ang * 7.0 - uTime * 0.4) * 2.0));
    c += mix(vec3(0.1, 0.9, 0.5), vec3(0.5, 0.3, 0.9), smoothstep(0.25, 0.45, y)) * curtain * uAurora * 0.55 * smoothstep(0.0, 0.12, y);
  }
  vec2 q = gl_FragCoord.xy / uRes - 0.5; c *= (1.0 - 0.5 * dot(q, q)) * uFade;
  o = vec4(dither(c), 1.0);
}`;
// points: glows (additive, soft) and particles (alpha); size in metres
const VS_PTS = `#version 300 es
in vec3 aPos; in vec4 aCol; in float aSize;
uniform mat4 uVP; uniform vec3 uEye; uniform vec2 uRes; uniform float uProj, uMaxPx;
${FOG}
out vec4 vCol;
void main() {
  vec4 cp = uVP * vec4(aPos, 1.0); gl_Position = cp;
  float px = aSize * uProj * uRes.y * 0.5 / max(cp.w, 0.1);
  gl_PointSize = clamp(px, 0.0, uMaxPx);
  float f = fogF(length(aPos - uEye));
  vCol = vec4(aCol.rgb, aCol.a * f * smoothstep(0.0, 1.5, px) * smoothstep(2.0, 5.5, cp.w));   // nothing blots out the lens
}`;
const FS_PTS = `#version 300 es
precision mediump float;
in vec4 vCol; uniform float uSoft, uFade, uAlpha; out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q);
  if (r > 1.0) discard;
  float a = uSoft > 0.5 ? (1.0 - r) * (1.0 - r) : smoothstep(1.0, 0.55, r);
  o = vec4(vCol.rgb * uFade, vCol.a * a * uAlpha);
}`;
// additive triangles: beams, the beacon, rings. pos3 col4
const VS_ADD = `#version 300 es
in vec3 aPos; in vec4 aCol; uniform mat4 uVP, uModel; uniform vec3 uEye; ${FOG}
out vec4 vCol;
void main() { vec4 wp = uModel * vec4(aPos, 1.0); gl_Position = uVP * wp; vCol = vec4(aCol.rgb, aCol.a * fogF(length(wp.xyz - uEye))); }`;
const FS_ADD = `#version 300 es
precision mediump float; in vec4 vCol; uniform vec4 uMul; uniform float uFade; out vec4 o;
void main() { o = vec4(vCol.rgb * uMul.rgb * uFade, vCol.a * uMul.a); }`;
// decals: tyre tracks (fade with age) and the blob shadow. pos3 birth1 alpha1
const VS_DEC = `#version 300 es
in vec3 aPos; in float aBirth; in float aA; uniform mat4 uVP; uniform vec3 uEye; uniform float uTime, uLife; ${FOG}
out float vA;
void main() { gl_Position = uVP * vec4(aPos, 1.0); float age = uTime - aBirth; vA = aA * clamp(1.0 - age / uLife, 0.0, 1.0) * fogF(length(aPos - uEye)); }`;
const FS_DEC = `#version 300 es
precision mediump float; in float vA; uniform vec3 uCol; ${DITHER} out vec4 o;
void main() { int bi = (int(gl_FragCoord.x) & 3) + (int(gl_FragCoord.y) & 3) * 4; if (vA * 16.0 < BAYER[bi] + 0.5) discard; o = vec4(uCol, 1.0); }`;
// falling snow around the camera, all on the GPU
const VS_SNOW = `#version 300 es
in vec3 aSeed; uniform mat4 uVP; uniform vec3 uEye; uniform float uTime, uProj; uniform vec2 uRes; ${FOG}
out float vA;
void main() {
  float S = 34.0, H = 22.0;
  vec3 p = vec3(aSeed.x * S * 2.0, 0.0, aSeed.y * S * 2.0);
  p.y = mod(-uTime * (1.1 + aSeed.z * 0.8) + aSeed.z * 97.0, H);
  p.x += sin(uTime * 0.8 + aSeed.z * 40.0) * 0.6 + uTime * 0.7; p.z += cos(uTime * 0.6 + aSeed.x * 30.0) * 0.5;
  p.xz = uEye.xz + mod(p.xz - uEye.xz + S, S * 2.0) - S; p.y += uEye.y - H * 0.4;
  vec4 cp = uVP * vec4(p, 1.0); gl_Position = cp;
  gl_PointSize = clamp(0.09 * uProj * uRes.y * 0.5 / max(cp.w, 0.1), 1.0, 3.0);
  vA = fogF(length(p - uEye) * 1.6);
}`;
const FS_SNOW = `#version 300 es
precision mediump float; in float vA; uniform float uFade; out vec4 o;
void main() { o = vec4(vec3(0.85, 0.9, 1.0) * uFade, vA * 0.9); }`;

const G = {
  gl: null, w: 0, h: 0, calls: 0, tris: 0, tanV: Math.tan(30 * PI / 180), aspect: 1, short: 270,
  VP: new Float32Array(16), V: new Float32Array(16), P: new Float32Array(16), INV: new Float32Array(16), I: M4.ident(new Float32Array(16)),
  init(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('This browser has no WebGL2.');
    this.gl = gl; this.canvas = canvas;
    this.main = this.prog(VS_MAIN, FS_MAIN, ['aPos', 'aNrm', 'aCol', 'aUV', 'aTile', 'aEmis']);
    this.sky = this.prog(VS_SKY, FS_SKY, []);
    this.pts = this.prog(VS_PTS, FS_PTS, ['aPos', 'aCol', 'aSize']);
    this.add = this.prog(VS_ADD, FS_ADD, ['aPos', 'aCol']);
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
  atlas(pixels) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ATLAS, ATLAS, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.tex = t;
  },
  // a vertex buffer with a layout: sizes per attribute (floats)
  buffer(data, sizes, dynamic) {
    const gl = this.gl, vao = gl.createVertexArray(), vbo = gl.createBuffer(), stride = sizes.reduce((a, b) => a + b, 0);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    let off = 0; sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, stride * 4, off); off += s * 4; });
    gl.bindVertexArray(null);
    return { vao, vbo, stride, count: data.length / stride, cap: data.length };
  },
  sub(buf, at, data) {     // overwrite floats from float index at
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, buf.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, at * 4, data);
  },
  update(buf, data, n) {   // n floats from data
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, buf.vbo);
    if (n > buf.cap) { gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); buf.cap = data.length; } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n);
    buf.count = n / buf.stride;
  },
  mesh(data) { const b = this.buffer(data, [3, 3, 3, 2, 1, 1]); b.model = M4.ident(new Float32Array(16)); b.fogK = 1; b.tint = [1, 1, 1]; b.first = 0; return b; },
  resize(cssW, cssH) {
    const k = Math.min(cssW, cssH) / this.short, w = Math.max(64, Math.round(cssW / k)), h = Math.max(64, Math.round(cssH / k));
    if (w !== this.w || h !== this.h) { this.w = this.canvas.width = w; this.h = this.canvas.height = h; }
    this.aspect = w / h;
  },
  // camera and per-frame scene state
  begin(cam, sc) {
    const gl = this.gl; this.calls = 0; this.tris = 0;
    // vertical field of view: from cam.fov on landscape; wider on a portrait phone so the road is not a slit (capped)
    let tanV = Math.tan(cam.fov * .5 * PI / 180); const tanHmin = Math.tan(cam.fovH * .5 * PI / 180);
    if (this.aspect * tanV < tanHmin) tanV = Math.min(tanHmin / this.aspect, Math.tan(52 * PI / 180));
    this.tanV = tanV;
    M4.persp(this.P, tanV, this.aspect, .3, 900); M4.look(this.V, cam.x, cam.y, cam.z, cam.tx, cam.ty, cam.tz, cam.roll || 0); M4.mul(this.VP, this.P, this.V);
    invert4(this.INV, this.VP);
    gl.viewport(0, 0, this.w, this.h); gl.clearColor(sc.fog[0], sc.fog[1], sc.fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.cam = cam; this.sc = sc;
    // sky first (depth test off)
    { const s = this.sky, u = s.u; gl.useProgram(s.p); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      gl.uniformMatrix4fv(u.uInv, false, this.INV); gl.uniform3fv(u.uTop, sc.skyTop); gl.uniform3fv(u.uHor, sc.fog); gl.uniform3fv(u.uMoonDir, sc.moonDir);
      gl.uniform1f(u.uTime, sc.t); gl.uniform1f(u.uAurora, sc.aurora); gl.uniform1f(u.uFade, sc.fade); gl.uniform2f(u.uRes, this.w, this.h);
      gl.bindVertexArray(this.emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); this.calls++; }
    const m = this.main, u = m.u; gl.useProgram(m.p);
    const L = sc.lights; let n = 0;
    for (let i = 0; i < L.length && n < MAXL; i++) { const l = L[i]; if (l.k <= .001) continue; this.lp.set(l.p, n * 3); this.lc[n * 3] = l.c[0] * l.k; this.lc[n * 3 + 1] = l.c[1] * l.k; this.lc[n * 3 + 2] = l.c[2] * l.k; this.lr[n] = l.r; n++; }
    gl.uniform3fv(u.uLP, this.lp); gl.uniform3fv(u.uLC, this.lc); gl.uniform1fv(u.uLR, this.lr); gl.uniform1i(u.uNL, n);
    gl.uniform3fv(u.uSky, sc.ambSky); gl.uniform3fv(u.uGround, sc.ambGround); gl.uniform3fv(u.uMoonDir, sc.moonDir); gl.uniform3fv(u.uMoonCol, sc.moonCol); gl.uniform3f(u.uEye, cam.x, cam.y, cam.z);
    gl.uniform3fv(u.uHP, sc.headP); gl.uniform3fv(u.uHD, sc.headD); gl.uniform3fv(u.uHC, sc.headC);
    gl.uniform3fv(u.uFogC, sc.fog); gl.uniform1f(u.uFogD, sc.fogD); gl.uniform1f(u.uAffine, sc.affine); gl.uniform1f(u.uFade, sc.fade); gl.uniform1f(u.uSnap, sc.snap);
    gl.uniform1fv(u.uGrp, sc.grp); gl.uniform2f(u.uRes, this.w, this.h); gl.uniformMatrix4fv(u.uVP, false, this.VP);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uAtlas, 0);
    this.nLights = n; this.lastFogK = -1;
  },
  draw(mesh, count) {
    const n = count === undefined ? mesh.count : count; if (!n) return;
    const gl = this.gl, u = this.main.u;
    gl.uniformMatrix4fv(u.uModel, false, mesh.model);
    gl.uniform1f(u.uFogK, mesh.fogK); gl.uniform3fv(u.uTint, mesh.tint);
    gl.bindVertexArray(mesh.vao); gl.drawArrays(gl.TRIANGLES, mesh.first || 0, n);
    this.calls++; this.tris += n / 3;
  },
  // is an axis-aligned box (world) anywhere in the view?
  visible(x0, y0, z0, x1, y1, z1) {
    const m = this.VP; let l = 0, r = 0, b = 0, t = 0, n = 0;
    for (let i = 0; i < 8; i++) {
      const x = i & 1 ? x1 : x0, y = i & 2 ? y1 : y0, z = i & 4 ? z1 : z0;
      const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (cx < -cw) l++; if (cx > cw) r++; if (cy < -cw) b++; if (cy > cw) t++; if (cw < .3) n++;
    }
    return !(l === 8 || r === 8 || b === 8 || t === 8 || n === 8);
  },
  points(buf, n, soft, additive, alpha = 1, first = 0) {
    if (!n || alpha <= .001) return;
    const gl = this.gl, s = this.pts, u = s.u, sc = this.sc; gl.useProgram(s.p);
    gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniform3f(u.uEye, this.cam.x, this.cam.y, this.cam.z); gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform1f(u.uProj, 1 / this.tanV); gl.uniform1f(u.uMaxPx, Math.min(this.maxPt, 96)); gl.uniform1f(u.uSoft, soft ? 1 : 0); gl.uniform1f(u.uFade, sc.fade); gl.uniform1f(u.uAlpha, alpha);
    gl.uniform3fv(u.uFogC, sc.fog); gl.uniform1f(u.uFogD, sc.fogD); gl.uniform1f(u.uFogK, buf.fogK || 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.bindVertexArray(buf.vao); gl.drawArrays(gl.POINTS, first, n);
    gl.depthMask(true); gl.disable(gl.BLEND); this.calls++;
  },
  additive(buf, model, mul, fogK = 1) {
    if (!buf.count) return;
    const gl = this.gl, s = this.add, u = s.u, sc = this.sc; gl.useProgram(s.p);
    gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniformMatrix4fv(u.uModel, false, model || this.I); gl.uniform3f(u.uEye, this.cam.x, this.cam.y, this.cam.z);
    gl.uniform4fv(u.uMul, mul || [1, 1, 1, 1]); gl.uniform1f(u.uFade, sc.fade); gl.uniform3fv(u.uFogC, sc.fog); gl.uniform1f(u.uFogD, sc.fogD); gl.uniform1f(u.uFogK, fogK);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(buf.vao); gl.drawArrays(gl.TRIANGLES, 0, buf.count);
    gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND); this.calls++;
  },
  decals(buf, n, t, life, col) {
    if (!n) return;
    const gl = this.gl, s = this.dec, u = s.u, sc = this.sc; gl.useProgram(s.p);
    gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniform3f(u.uEye, this.cam.x, this.cam.y, this.cam.z); gl.uniform1f(u.uTime, t); gl.uniform1f(u.uLife, life);
    gl.uniform3fv(u.uCol, col); gl.uniform3fv(u.uFogC, sc.fog); gl.uniform1f(u.uFogD, sc.fogD); gl.uniform1f(u.uFogK, 1);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); gl.depthMask(false);
    gl.bindVertexArray(buf.vao); gl.drawArrays(gl.TRIANGLES, 0, n);
    gl.depthMask(true); gl.disable(gl.POLYGON_OFFSET_FILL); this.calls++;
  },
  snowfall(buf, t) {
    const gl = this.gl, s = this.snow, u = s.u, sc = this.sc; gl.useProgram(s.p);
    gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniform3f(u.uEye, this.cam.x, this.cam.y, this.cam.z); gl.uniform1f(u.uTime, t); gl.uniform1f(u.uProj, 1 / this.tanV); gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform3fv(u.uFogC, sc.fog); gl.uniform1f(u.uFogD, .02); gl.uniform1f(u.uFogK, 1); gl.uniform1f(u.uFade, sc.fade);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.bindVertexArray(buf.vao); gl.drawArrays(gl.POINTS, 0, buf.count);
    gl.depthMask(true); gl.disable(gl.BLEND); this.calls++;
  },
};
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
