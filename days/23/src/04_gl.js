// =====================================================================================
//  Renderer: raw WebGL2. A felt doll's house: soft fuzzy shading, smooth light by room,
//  and three shadow maps: the embers in the fireplace, the moon, and the child's torch.
//  Vertex: pos3 nrm3 col3 uv2 tile room emis  (14 floats)
// =====================================================================================
const VSTRIDE = 14, MAXL = 14, TEX = 128, NROOM = 6;
M4.look = (o, e, d, up = [0, 1, 0]) => {   // view matrix from an eye and a direction
  const l = Math.hypot(...d), f = d.map(v => v / l); let r = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]; const rl = Math.hypot(...r); r = r.map(v => v / rl);
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  o.set([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]), -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), f[0] * e[0] + f[1] * e[1] + f[2] * e[2], 1]); return o;
};
M4.ortho = (o, s, n, f) => { o.fill(0); o[0] = o[5] = 1 / s; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; return o; };
const VS_MAIN = `#version 300 es
in vec3 aPos; in vec3 aNrm; in vec3 aCol; in vec2 aUV; in float aTile; in float aRoom; in float aEmis;
uniform mat4 uVP, uModel; uniform int uRoomOv;
out vec3 vPos, vNrm, vCol; out vec2 vUV; flat out int vTile, vRoom, vEmis;
void main() { vec4 wp = uModel * vec4(aPos, 1.0); gl_Position = uVP * wp; vPos = wp.xyz; vNrm = mat3(uModel) * aNrm; vCol = aCol; vUV = aUV;
  vTile = int(aTile + .5); vRoom = uRoomOv >= 0 ? uRoomOv : int(aRoom + .5); vEmis = int(aEmis + .5); }`;
const FS_MAIN = `#version 300 es
precision highp float; precision highp int; precision mediump sampler2DArray; precision highp sampler2DShadow;
in vec3 vPos, vNrm, vCol; in vec2 vUV; flat in int vTile, vRoom, vEmis;
uniform sampler2DArray uTex; uniform sampler2DShadow uFireS, uMoonS, uTorchS; uniform mat4 uFireM, uMoonM, uTorchM;
uniform vec3 uLP[${MAXL}], uLC[${MAXL}]; uniform float uLR[${MAXL}], uLW[${MAXL * NROOM}]; uniform int uNL;
uniform vec3 uAmb[${NROOM}], uEye, uMoonD, uMoonC, uTorchP, uTorchD, uTorchC; uniform float uGrp[24], uTime, uFade, uExp, uAlarm;
uniform vec2 uRes; out vec4 o;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float shade(sampler2DShadow m, mat4 M, float bias, float px) {
  vec4 q = M * vec4(vPos, 1.0); if (q.w <= 0.0) return 0.0; vec3 s = q.xyz / q.w * .5 + .5; if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1.) return 0.0; s.z -= bias / max(q.w, 1.);
  float a = 0.; for (int i = 0; i < 4; i++) a += texture(m, vec3(s.xy + (vec2(i & 1, i >> 1) - .5) * px, s.z)); return a * .25;
}
void main() {
  vec3 n = normalize(vNrm), v = normalize(uEye - vPos); if (dot(n, v) < 0.0) n = -n;
  if (vTile == ${19}) {   // a window pane: a winter night with falling snow, frost creeping in from the corners
    vec2 u = vec2(vUV.x, 1. - vUV.y); vec3 c = mix(vec3(.05, .09, .22), vec3(.17, .24, .44), 1. - u.y); c += .10 * smoothstep(.42, .30, u.y + .06 * sin(u.x * 9.)); 
    for (int i = 0; i < 3; i++) { float k = float(i), s = 9. + k * 6.; vec2 q = u * vec2(1.6, 1.) * s + vec2(sin(uTime * .3 + k) * .4, uTime * (.9 + k * .3)); vec2 id = floor(q); vec2 f = fract(q) - vec2(.3 + .4 * h21(id + k * 7.), .3 + .4 * h21(id + 3.1)); c += step(.62, h21(id + 9.)) * smoothstep(.16, .04, length(f)) * vec3(.55, .62, .78); }
    vec2 e = abs(u - .5) * 2.; float fr = smoothstep(.75, 1.25, max(e.x, e.y) * .6 + e.x * e.y * .7 + .1 * h21(floor(u * 60.))); c = mix(c, vec3(.55, .66, .85), fr * .7); o = vec4(sqrt(c) * uFade, 1.); return; }
  vec3 base = texture(uTex, vec3(vUV, float(vTile))).rgb * vCol; base *= base;
  vec3 L = uAmb[vRoom] * (.72 + .4 * n.y);
  for (int i = 0; i < uNL; i++) {
    float w = uLW[i * ${NROOM} + vRoom]; if (w <= 0.) continue; vec3 d = uLP[i] - vPos; float dd = dot(d, d), r2 = uLR[i] * uLR[i]; if (dd >= r2) continue;
    float a = 1. - dd / r2; a *= a; vec3 l = d * inversesqrt(dd + 1e-4); float nd = max((dot(n, l) + .3) / 1.3, 0.); if (i == 0) nd *= .16 + .84 * shade(uFireS, uFireM, .03, .003);
    L += uLC[i] * (a * w * nd / (1. + dd * .22)); }
  if (vRoom < 5) { float md = max(dot(n, -uMoonD), 0.); if (md > 0.) L += uMoonC * md * shade(uMoonS, uMoonM, .008, .0014); } else L += uMoonC * .55 * max((dot(n, vec3(.5, .55, .66)) + .25) / 1.25, 0.);
  if (uTorchC.r > 0.) { vec3 d = uTorchP - vPos; float ds = length(d); vec3 l = d / ds; float c = dot(-l, uTorchD), sp = smoothstep(.885, .925, c) * (.75 + .4 * smoothstep(.93, .99, c)); if (sp > 0. && ds < 6.5) L += uTorchC * sp * max((dot(n, l) + .25) / 1.25, 0.) * (1. - ds / 6.5) * (2.6 / (1. + ds * .5)) * shade(uTorchS, uTorchM, .03, .002); }
  float fz = pow(1. - max(dot(n, v), 0.), 3.);
  vec3 c = base * L + (base * .5 + .02) * L * fz * 1.3 + base * uGrp[vEmis];
  c = 1. - exp(-c * uExp); c = sqrt(c);
  vec2 q = gl_FragCoord.xy / uRes - .5; c *= 1. - .5 * dot(q, q); c = mix(c, c * vec3(1.15, .72, .62), uAlarm * smoothstep(.12, .5, dot(q, q)));
  c += (h21(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 110.; o = vec4(c * uFade, 1.);
}`;
const VS_DEPTH = `#version 300 es
in vec3 aPos; uniform mat4 uVP, uModel; void main() { gl_Position = uVP * uModel * vec4(aPos, 1.0); }`;
const FS_DEPTH = `#version 300 es
precision mediump float; void main() {}`;
const VS_GLOW = `#version 300 es
in vec4 aP; in vec4 aC; uniform mat4 uVP; uniform float uH; out vec4 vC;
void main() { gl_Position = uVP * vec4(aP.xyz, 1.); gl_PointSize = clamp(aP.w * uH / max(gl_Position.w, .15), 1., 500.); vC = aC; }`;
const FS_GLOW = `#version 300 es
precision mediump float; in vec4 vC; uniform float uFade; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = length(q); float a = max(0., 1. - r); a = a * a; if (vC.a > .5) { float s = max(0., 1. - abs(q.x) * 9. ) * max(0., 1. - abs(q.y)) + max(0., 1. - abs(q.y) * 9.) * max(0., 1. - abs(q.x)); a = a * .55 + s * s * .8; } o = vec4(vC.rgb * a * uFade, 0.); }`;
const VS_BEAM = `#version 300 es
in vec3 aPos; in vec3 aNrm; uniform mat4 uVP, uModel; uniform vec3 uEye; out float vA;
void main() { vec4 w = uModel * vec4(aPos, 1.); gl_Position = uVP * w; vec3 n = normalize(mat3(uModel) * aNrm); float f = abs(dot(n, normalize(uEye - w.xyz))); vA = f * f * (1. - aPos.z / -5.0) ; }`;
const FS_BEAM = `#version 300 es
precision mediump float; in float vA; uniform vec3 uC; out vec4 o; void main() { o = vec4(uC * max(vA, 0.), 0.); }`;

const G = {
  gl: null, w: 0, h: 0, calls: 0, tris: 0, tanV: .6, aspect: 1, q: 1, VP: new Float32Array(16), V: new Float32Array(16), P: new Float32Array(16),
  init(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('This browser has no WebGL2.');
    this.gl = gl; this.canvas = canvas; const A = ['aPos', 'aNrm', 'aCol', 'aUV', 'aTile', 'aRoom', 'aEmis'];
    this.main = this.prog(VS_MAIN, FS_MAIN, A); this.depth = this.prog(VS_DEPTH, FS_DEPTH, ['aPos']); this.glow = this.prog(VS_GLOW, FS_GLOW, ['aP', 'aC']); this.beam = this.prog(VS_BEAM, FS_BEAM, ['aPos', 'aNrm']);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    this.fire = this.shadow(1024); this.fire0 = this.shadow(1024); this.moon = this.shadow(2048); this.torch = this.shadow(1024);
    this.lp = new Float32Array(MAXL * 3); this.lc = new Float32Array(MAXL * 3); this.lr = new Float32Array(MAXL); this.lw = new Float32Array(MAXL * NROOM);
    this.gv = gl.createVertexArray(); this.gb = gl.createBuffer(); gl.bindVertexArray(this.gv); gl.bindBuffer(gl.ARRAY_BUFFER, this.gb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.bindVertexArray(null); this.gd = new Float32Array(8 * 240);
  },
  prog(vs, fs, attrs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); } return { p, u };
  },
  shadow(size) {
    const gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, f, size, M: new Float32Array(16), V: new Float32Array(16), P: new Float32Array(16) };
  },
  // draw meshes into a shadow map from its matrix; base: a map of what never moves, copied in first
  cast(s, meshes, base) {
    const gl = this.gl; M4.mul(s.M, s.P, s.V); if (base) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, base.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, s.f); gl.blitFramebuffer(0, 0, s.size, s.size, 0, 0, s.size, s.size, gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.viewport(0, 0, s.size, s.size); if (!base) gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.depth.p); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    gl.uniformMatrix4fv(this.depth.u.uVP, false, s.M); for (const m of meshes) { if (!this.seen(m, s.M)) continue; gl.uniformMatrix4fv(this.depth.u.uModel, false, m.model); gl.bindVertexArray(m.vao); this.go(m, s.M); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
  textures(layers) {
    const gl = this.gl, t = this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.RGBA8, TEX, TEX, layers.length);
    layers.forEach((px, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, TEX, TEX, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  },
  mesh(data, cell = 0) {
    let cells = null, rad = 0; if (cell) [data, cells] = intoCells(data, VSTRIDE, cell); else for (let i = 0; i < data.length; i += VSTRIDE) rad = Math.max(rad, Math.hypot(data[i], data[i + 1], data[i + 2]));
    const gl = this.gl, vao = gl.createVertexArray(), vbo = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); let off = 0;
    [3, 3, 3, 2, 1, 1, 1].forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, VSTRIDE * 4, off); off += s * 4; }); gl.bindVertexArray(null);
    return { vao, count: data.length / VSTRIDE, model: M4.ident(new Float32Array(16)), room: -1, cells, rad: rad * 1.3 + .05 };
  },
  seen(m, M) { if (m.cells) return true; const q = m.model, r = m.rad; return boxSeen(M, [q[12] - r, q[13] - r, q[14] - r, q[12] + r, q[13] + r, q[14] + r]); },
  // the draw calls of a mesh; one in cells leaves out what is out of view and goes from near to far, so walls hide the rest cheaply
  go(m, M, eye) {
    const gl = this.gl, one = (a, n) => { gl.drawArrays(gl.TRIANGLES, a, n); this.calls++; this.tris += n / 3; }; if (!m.cells) return one(0, m.count);
    const see = m.cells.filter(c => boxSeen(M, c.box)); if (eye) { for (const c of see) c.d = boxDist(c.box, eye); see.sort((a, b) => a.d - b.d); } for (const c of see) one(c.first, c.count);
  },
  resize(W, H) {
    const px = Math.min(W * H * Math.min(devicePixelRatio || 1, 2) ** 2, 2.1e6) * this.q, k = Math.sqrt(px / (W * H)), w = Math.max(64, Math.round(W * k)), h = Math.max(64, Math.round(H * k)); if (w !== this.w || h !== this.h) { this.w = this.canvas.width = w; this.h = this.canvas.height = h; }
    this.aspect = w / h; let t = Math.tan(31 * PI / 180); const side = Math.tan(33 * PI / 180); if (this.aspect * t < side) t = Math.min(side / this.aspect, Math.tan(43 * PI / 180)); this.tanV = t;
  },
  begin(cam, sc) {
    const gl = this.gl; this.eye = [cam.x, cam.y, cam.z]; M4.persp(this.P, this.tanV * (cam.zoom || 1), this.aspect, .04, 60); M4.fps(this.V, cam.x, cam.y, cam.z, cam.yaw, cam.pitch, cam.roll || 0); M4.mul(this.VP, this.P, this.V);
    gl.viewport(0, 0, this.w, this.h); gl.clearColor(sc.sky[0] * sc.fade, sc.sky[1] * sc.fade, sc.sky[2] * sc.fade, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const u = this.main.u; gl.useProgram(this.main.p); let n = 0;
    for (const l of sc.lights) { const k = l.on * l.k * l.gain; if (n >= MAXL || (n && k < .002)) continue; this.lp.set(l.p, n * 3); this.lc.set([l.c[0] * k, l.c[1] * k, l.c[2] * k], n * 3); this.lr[n] = l.r; this.lw.set(l.w, n * NROOM); n++; }
    gl.uniform3fv(u.uLP, this.lp); gl.uniform3fv(u.uLC, this.lc); gl.uniform1fv(u.uLR, this.lr); gl.uniform1fv(u.uLW, this.lw); gl.uniform1i(u.uNL, n); gl.uniform3fv(u.uAmb, sc.amb); gl.uniform3f(u.uEye, cam.x, cam.y, cam.z);
    gl.uniform3fv(u.uMoonD, sc.moonD); gl.uniform3fv(u.uMoonC, sc.moonC); gl.uniform3fv(u.uTorchP, sc.torchP); gl.uniform3fv(u.uTorchD, sc.torchD); gl.uniform3fv(u.uTorchC, sc.torchC); gl.uniform1fv(u.uGrp, sc.grp); gl.uniform1f(u.uTime, sc.t % 1000); gl.uniform1f(u.uFade, sc.fade); gl.uniform1f(u.uExp, sc.exp); gl.uniform1f(u.uAlarm, sc.alarm); gl.uniform2f(u.uRes, this.w, this.h); gl.uniformMatrix4fv(u.uVP, false, this.VP);
    gl.uniformMatrix4fv(u.uFireM, false, this.fire.M); gl.uniformMatrix4fv(u.uMoonM, false, this.moon.M); gl.uniformMatrix4fv(u.uTorchM, false, this.torch.M);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.uniform1i(u.uTex, 0); [[this.fire, 'uFireS'], [this.moon, 'uMoonS'], [this.torch, 'uTorchS']].forEach(([s, k], i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform1i(u[k], 1 + i); });
  },
  draw(m) { if (!this.seen(m, this.VP)) return; const gl = this.gl, u = this.main.u; gl.uniformMatrix4fv(u.uModel, false, m.model); gl.uniform1i(u.uRoomOv, m.room); gl.bindVertexArray(m.vao); this.go(m, this.VP, this.eye); },
  // additive light: halos [x, y, z, size, r, g, b, star], and the torch beam
  glows(list, fade, through) {
    const gl = this.gl, n = Math.min(list.length, 240); if (!n) return; for (let i = 0; i < n; i++) this.gd.set(list[i], i * 8); gl.useProgram(this.glow.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); if (through) gl.disable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(this.glow.u.uVP, false, this.VP); gl.uniform1f(this.glow.u.uH, this.h / this.tanV); gl.uniform1f(this.glow.u.uFade, fade); gl.bindVertexArray(this.gv); gl.bindBuffer(gl.ARRAY_BUFFER, this.gb); gl.bufferData(gl.ARRAY_BUFFER, this.gd.subarray(0, n * 8), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, n); this.calls++;
    gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
  },
  cone(m, cam, c) { const gl = this.gl, u = this.beam.u; gl.useProgram(this.beam.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniformMatrix4fv(u.uModel, false, m.model); gl.uniform3f(u.uEye, cam.x, cam.y, cam.z); gl.uniform3fv(u.uC, c); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.count); this.calls++; gl.disable(gl.BLEND); gl.depthMask(true); },
};
