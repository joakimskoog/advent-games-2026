// =====================================================================================
//  Renderer: raw WebGL2. The canvas is tiny (about 240 px on the short side) and CSS
//  scales it up with nearest-neighbour pixels; the fragment shader lights, fogs and
//  dithers to 15-bit colour itself, so there is no offscreen pass.
//  Vertex: pos3 nrm3 col3 uv2 tile room emis  (14 floats)
// =====================================================================================
const VSTRIDE = 14, MAXL = 16, MAXG = 32, ATLAS = 256, TILE_PX = 32;
const ROOM = { living: 0, kitchen: 1, hall: 2, out: 3 };
const VS_MAIN = `#version 300 es
in vec3 aPos; in vec3 aNrm; in vec3 aCol; in vec2 aUV; in float aTile; in float aRoom; in float aEmis;
uniform mat4 uVP, uModel; uniform vec2 uRes; uniform ivec2 uHi; uniform int uRoomOv;
out vec3 vPos, vNrm, vCol, vAff; out vec2 vUV; out float vHi;
flat out int vTile, vRoom, vEmis;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vec4 cp = uVP * wp;
  if (cp.w > 0.05) { vec2 g = uRes * 0.5; cp.xy = floor(cp.xy / cp.w * g + 0.5) / g * cp.w; }   // PS1 vertex snap
  gl_Position = cp;
  vPos = wp.xyz; vNrm = mat3(uModel) * aNrm; vCol = aCol; vUV = aUV; vAff = vec3(aUV * cp.w, cp.w);
  vTile = int(aTile + 0.5); vRoom = uRoomOv >= 0 ? uRoomOv : int(aRoom + 0.5); vEmis = int(aEmis + 0.5);
  vHi = (gl_VertexID >= uHi.x && gl_VertexID < uHi.y) ? 1.0 : 0.0;
}`;
const FS_MAIN = `#version 300 es
precision highp float; precision highp int;
in vec3 vPos, vNrm, vCol, vAff; in vec2 vUV; in float vHi;
flat in int vTile, vRoom, vEmis;
uniform sampler2D uAtlas;
uniform vec3 uLP[${MAXL}], uLC[${MAXL}]; uniform vec4 uLW[${MAXL}]; uniform float uLR[${MAXL}]; uniform int uNL;
uniform vec3 uAmb[4]; uniform vec3 uMoonDir, uMoonCol, uEye, uFogC, uFogIn; uniform float uFogD, uAffine, uFade, uHiAmt;
uniform float uGrp[${MAXG}]; uniform vec2 uRes; uniform vec3 uShad;
out vec4 o;
const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main() {
  vec2 uv = mix(vUV, vAff.xy / vAff.z, uAffine);
  ivec2 tc = ivec2((vTile % 8) * ${TILE_PX}, (vTile / 8) * ${TILE_PX}) + ivec2(fract(uv) * ${TILE_PX}.0);
  vec3 base = texelFetch(uAtlas, tc, 0).rgb * vCol;
  vec3 n = normalize(vNrm);
  vec3 L = uAmb[vRoom];
  if (vRoom == 3) L += uMoonCol * max(dot(n, -uMoonDir), 0.0);
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= uNL) break;
    float w = uLW[i][vRoom];
    if (w <= 0.0) continue;
    vec3 d = uLP[i] - vPos; float dd = dot(d, d), r2 = uLR[i] * uLR[i];
    if (dd >= r2) continue;
    float a = 1.0 - dd / r2; a *= a;
    float ndl = max(dot(n, d * inversesqrt(dd + 1e-4)), 0.0) * 0.75 + 0.25;
    L += uLC[i] * (a * w * ndl);
  }
  // the moonlight through the hall window: a long patch across the hall floor that climbs the far wall; a shadow
  // crosses it when someone walks past outside (uShad: patch strength, the walker's x, shadow amount).
  // s runs from the window wall across the floor (metres) and on up the north wall
  if (vRoom == 2 && uShad.x > 0.0) {
    float s = -1.0, dx = vPos.x - 7.85;
    if (n.y > 0.9 && vPos.y < 0.06) s = 6.84 - vPos.z;
    else if (n.z > 0.9 && vPos.z < 4.8 && vPos.y < 1.2) s = 2.16 + vPos.y * 0.9;
    float hw = 0.5 + max(s, 0.0) * 0.15;
    if (s > 0.0 && s < 3.1 && abs(dx) < hw) {
      float e = smoothstep(hw, hw - 0.12, abs(dx)) * smoothstep(3.1, 2.75, s) * step(0.035, abs(dx)) * step(0.045, abs(s - 1.3));
      float sx = vPos.x - uShad.y;
      float body = step(s, 1.8) * step(abs(sx), 0.34 - 0.04 * s), head = step(length(vec2(sx, (s - 2.05) * 0.8)), 0.19);
      float hat = step(2.2, s) * step(s, 2.9) * step(abs(sx + (s - 2.2) * 0.3), 0.17 * (2.9 - s) / 0.7);
      float sh = max(body, max(head, hat)) * uShad.z;
      L += vec3(0.6, 0.68, 1.0) * uShad.x * e * (1.0 - sh);
      L *= 1.0 - 0.35 * sh * e;
    }
  }
  vec3 c = base * L + base * uGrp[vEmis];
  c += vHi * uHiAmt * vec3(0.30, 0.20, 0.08);
  float dist = length(vPos - uEye);
  float fd = vRoom == 3 ? uFogD : 0.045;
  c = mix(vRoom == 3 ? uFogC : uFogIn, c, exp(-dist * dist * fd * fd));
  vec2 q = gl_FragCoord.xy / uRes - 0.5;
  c *= (1.0 - 0.55 * dot(q, q) * 1.6) * uFade;
  int bi = (int(gl_FragCoord.x) & 3) + (int(gl_FragCoord.y) & 3) * 4;
  c = floor(c * 31.0 + BAYER[bi] / 16.0) / 31.0;
  o = vec4(c, 1.0);
}`;
const VS_SNOW = `#version 300 es
in vec3 aSeed;
uniform mat4 uVP; uniform vec3 uEye; uniform float uTime; uniform vec2 uRes; uniform vec4 uHouse;
out float vFog;
void main() {
  float S = 30.0, H = 9.0;
  vec3 p = vec3(5.0 + (aSeed.x - 0.5) * S * 2.0, 0.0, 3.5 + (aSeed.y - 0.5) * S * 2.0);
  p.y = 7.5 - mod(uTime * (0.55 + aSeed.z * 0.35) + aSeed.z * 37.0, H);
  p.x += sin(uTime * 0.9 + aSeed.z * 40.0) * 0.35 + uTime * 0.25; p.z += cos(uTime * 0.7 + aSeed.x * 30.0) * 0.25;
  p.x = 5.0 + mod(p.x - 5.0 + S, S * 2.0) - S;
  bool inside = p.x > uHouse.x && p.x < uHouse.z && p.z > uHouse.y && p.z < uHouse.w;
  vec4 cp = uVP * vec4(p, 1.0);
  float d = length(p - uEye);
  gl_Position = inside ? vec4(2.0, 2.0, 2.0, 1.0) : cp;
  gl_PointSize = inside ? 0.0 : clamp(uRes.y / 240.0 * 2.2 / max(d, 0.5) * 2.0, 1.0, 3.0);
  vFog = exp(-d * d * 0.0025);
}`;
const FS_SNOW = `#version 300 es
precision mediump float;
in float vFog; uniform vec3 uSnowC; out vec4 o;
void main() { o = vec4(uSnowC * vFog, 1.0); }`;

const G = {
  gl: null, w: 0, h: 0, calls: 0, tris: 0, tanV: Math.tan(30 * PI / 180), aspect: 1,
  VP: new Float32Array(16), V: new Float32Array(16), P: new Float32Array(16), I: M4.ident(new Float32Array(16)),
  init(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('This browser has no WebGL2.');
    this.gl = gl; this.canvas = canvas;
    this.main = this.prog(VS_MAIN, FS_MAIN, ['aPos', 'aNrm', 'aCol', 'aUV', 'aTile', 'aRoom', 'aEmis']);
    this.snow = this.prog(VS_SNOW, FS_SNOW, ['aSeed']);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    this.lp = new Float32Array(MAXL * 3); this.lc = new Float32Array(MAXL * 3); this.lw = new Float32Array(MAXL * 4); this.lr = new Float32Array(MAXL);
    this.grp = new Float32Array(MAXG); this.amb = new Float32Array(12);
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
  // a static or dynamic mesh from a vertex array (non-indexed triangles)
  mesh(data) {
    const gl = this.gl, vao = gl.createVertexArray(), vbo = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const B = VSTRIDE * 4, sizes = [3, 3, 3, 2, 1, 1, 1]; let off = 0;
    sizes.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, B, off); off += s * 4; });
    gl.bindVertexArray(null);
    return { vao, vbo, count: data.length / VSTRIDE, model: M4.ident(new Float32Array(16)), visible: true, hi: [-1, -1], room: -1 };
  },
  snowMesh(n) {
    const gl = this.gl, vao = gl.createVertexArray(), vbo = gl.createBuffer(), r = new RNG(7), d = new Float32Array(n * 3);
    for (let i = 0; i < d.length; i++) d[i] = r.next();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); gl.bindVertexArray(null);
    return { vao, count: n };
  },
  // the canvas is about 240 px on its short side; CSS stretches it to the window
  resize(cssW, cssH, short = 240) {
    const k = Math.min(cssW, cssH) / short, w = Math.max(64, Math.round(cssW / k)), h = Math.max(64, Math.round(cssH / k));
    if (w !== this.w || h !== this.h) { this.w = this.canvas.width = w; this.h = this.canvas.height = h; }
    this.aspect = w / h;
    // 60 degrees vertical on landscape; on a portrait phone widen it so the view is not a slit (capped at 90)
    const t34 = Math.tan(34 * PI / 180), t50 = Math.tan(45 * PI / 180);
    let tanV = Math.tan(30 * PI / 180); if (this.aspect * tanV < t34) tanV = Math.min(t34 / this.aspect, t50);
    this.tanV = tanV;
  },
  // per-frame scene state: camera, lights, emissive groups, ambient
  begin(cam, scene) {
    const gl = this.gl; this.calls = 0; this.tris = 0;
    M4.persp(this.P, this.tanV, this.aspect, 0.05, 90); M4.fps(this.V, cam.x, cam.y, cam.z, cam.yaw, cam.pitch, cam.roll || 0); M4.mul(this.VP, this.P, this.V);
    gl.viewport(0, 0, this.w, this.h); gl.clearColor(scene.fog[0] * scene.fade, scene.fog[1] * scene.fade, scene.fog[2] * scene.fade, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const m = this.main, u = m.u; gl.useProgram(m.p);
    const L = scene.lights; let n = 0;
    for (let i = 0; i < L.length && n < MAXL; i++) {
      const l = L[i], k = l.on * l.k; if (k <= 0.001) continue;
      this.lp.set(l.p, n * 3); this.lc[n * 3] = l.c[0] * k; this.lc[n * 3 + 1] = l.c[1] * k; this.lc[n * 3 + 2] = l.c[2] * k; this.lw.set(l.w, n * 4); this.lr[n] = l.r; n++;
    }
    gl.uniform3fv(u.uLP, this.lp); gl.uniform3fv(u.uLC, this.lc); gl.uniform4fv(u.uLW, this.lw); gl.uniform1fv(u.uLR, this.lr); gl.uniform1i(u.uNL, n);
    gl.uniform3fv(u.uAmb, scene.amb); gl.uniform3fv(u.uMoonDir, scene.moonDir); gl.uniform3fv(u.uMoonCol, scene.moonCol); gl.uniform3f(u.uEye, cam.x, cam.y, cam.z);
    gl.uniform3fv(u.uFogC, scene.fog); gl.uniform3fv(u.uFogIn, scene.fogIn); gl.uniform1f(u.uFogD, scene.fogD); gl.uniform1f(u.uAffine, scene.affine); gl.uniform1f(u.uFade, scene.fade); gl.uniform1f(u.uHiAmt, scene.hiAmt);
    gl.uniform1fv(u.uGrp, scene.grp); gl.uniform3fv(u.uShad, scene.shad); gl.uniform2f(u.uRes, this.w, this.h); gl.uniformMatrix4fv(u.uVP, false, this.VP);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uAtlas, 0);
    this.nLights = n;
  },
  again() { this.gl.useProgram(this.main.p); },
  draw(mesh) {
    if (!mesh.visible || !mesh.count) return;
    const gl = this.gl, u = this.main.u;
    gl.uniformMatrix4fv(u.uModel, false, mesh.model); gl.uniform2i(u.uHi, mesh.hi[0], mesh.hi[1]); gl.uniform1i(u.uRoomOv, mesh.room);
    gl.bindVertexArray(mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    this.calls++; this.tris += mesh.count / 3;
  },
  drawSnow(sm, cam, t, scene) {
    const gl = this.gl, s = this.snow, u = s.u; gl.useProgram(s.p);
    gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniform3f(u.uEye, cam.x, cam.y, cam.z); gl.uniform1f(u.uTime, t); gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform4f(u.uHouse, -0.2, -0.2, 10.2, 7.2); gl.uniform3f(u.uSnowC, .62 * scene.fade, .68 * scene.fade, .80 * scene.fade);
    gl.bindVertexArray(sm.vao); gl.drawArrays(gl.POINTS, 0, sm.count); this.calls++;
  },
};
