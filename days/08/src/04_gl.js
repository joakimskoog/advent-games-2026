// =====================================================================================
//  Renderer: raw WebGL (GLSL ES 1.00, so WebGL1 and WebGL2 both work), our own.
//  The scene is drawn into a small framebuffer (about 320x180 in landscape, 234 wide in
//  portrait), then scaled up by a whole number of device pixels with no smoothing, so every
//  game pixel is a crisp square. Three programs:
//   SKY    night gradient with ordered dithering, twinkling stars and the aurora (uAur).
//   SPRITE one batched draw a frame: every sprite, particle and glyph comes from one atlas that
//          art.js paints in code at boot. Per vertex: tint, hit flash, frost tint, additive flag.
//   BLIT   framebuffer to screen: whole-pixel upscale, vignette, white flash.
// =====================================================================================
const QMAX = 9000;
const R = { gl: null, cv: null, Vw: 320, Vh: 180, dps: 4, dpr: 1, cssW: 1, cssH: 1, ox: 0, oy: 0, draws: 0, quads: 0, fbo: null, fboTex: null, tex: null };
const VS_SPR = `attribute vec2 aP; attribute vec2 aUV; attribute vec4 aC; attribute vec4 aF;
uniform vec2 uRes; uniform vec2 uAtlas;
varying vec2 vUV; varying vec4 vC; varying vec4 vF;
void main() { gl_Position = vec4(aP.x / uRes.x * 2.0 - 1.0, 1.0 - aP.y / uRes.y * 2.0, 0.0, 1.0); vUV = aUV / uAtlas; vC = aC; vF = aF; }`;
const FS_SPR = `precision mediump float;
uniform sampler2D uT; varying vec2 vUV; varying vec4 vC; varying vec4 vF;
void main() {
  vec4 t = texture2D(uT, vUV) * vC;
  vec3 c = mix(t.rgb, vec3(1.0), vF.x);
  float l = dot(c, vec3(0.3, 0.5, 0.2));
  c = mix(c, vec3(0.55, 0.82, 1.0) * (l * 0.75 + 0.42), vF.y);
  gl_FragColor = vec4(c * t.a, t.a * (1.0 - vF.w));
}`;
const VS_FULL = `attribute vec2 aP; varying vec2 vUV; void main() { vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;
const FS_SKY = `precision highp float;
uniform vec2 uRes; uniform float uT, uAur, uCam, uHor;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float b2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer(vec2 a) { return b2(0.5 * a) * 0.25 + b2(a); }
void main() {
  vec2 p = floor(gl_FragCoord.xy); float y = uRes.y - p.y - 0.5;
  float k = clamp(y / uHor, 0.0, 1.0);
  vec3 c = mix(vec3(0.027, 0.043, 0.15), vec3(0.17, 0.18, 0.45), pow(k, 1.7));
  float x = p.x + uCam * 0.12;
  // stars, a few twinkling
  float s = h(vec2(floor(x), y));
  if (s > 0.992 && k < 0.8) c += vec3(0.75, 0.8, 1.0) * (0.45 + 0.55 * step(0.35, fract(s * 91.0 + uT * (0.2 + fract(s * 37.0) * 0.6))));
  // aurora curtains: a wavy lower edge, vertical rays, green at the hem fading to violet above
  float w = sin(x * 0.017 + uT * 0.21) * 0.55 + sin(x * 0.043 - uT * 0.16 + 1.3) * 0.3 + sin(x * 0.09 + uT * 0.5) * 0.1;
  float edge = uHor * (0.36 + 0.09 * w - 0.06 * uAur);
  float dy = edge - y;
  float hgt = uHor * (0.10 + 0.22 * uAur);
  float cur = dy > 0.0 ? exp(-dy / hgt) : exp(dy * 0.9);
  float ray = 0.55 + 0.45 * sin(x * 0.31 + sin(x * 0.047 + uT * 0.7) * 2.5);
  vec3 ac = mix(vec3(0.25, 1.0, 0.55), vec3(0.62, 0.35, 1.0), clamp(dy / (hgt * 2.2), 0.0, 1.0));
  ac = mix(ac, vec3(1.0, 0.45, 0.75), clamp(uAur - 0.6, 0.0, 1.0) * 0.5 * clamp(dy / hgt - 0.5, 0.0, 1.0));
  c += ac * cur * ray * (0.12 + 0.75 * uAur);
  // pixel-art banding: posterise with a 4x4 ordered dither
  c = floor(c * 20.0 + bayer(p) * 0.999) / 20.0;
  gl_FragColor = vec4(c, 1.0);
}`;
const FS_BLIT = `precision mediump float;
uniform sampler2D uT; uniform float uFlash; uniform vec3 uTint; varying vec2 vUV;
void main() {
  vec3 c = texture2D(uT, vUV).rgb * uTint;
  vec2 q = vUV - 0.5; c *= 1.0 - dot(q, q) * 0.6;
  gl_FragColor = vec4(mix(c, vec3(1.0, 0.98, 0.92), uFlash), 1.0);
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
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}

// ---- the sprite batch: 6 words a vertex: x, y, u, v (floats), rgba, fx (bytes: flash, frost, -, additive)
const BATCH = { ab: new ArrayBuffer(QMAX * 4 * 24), f: null, u: null, n: 0 };
BATCH.f = new Float32Array(BATCH.ab); BATCH.u = new Uint32Array(BATCH.ab);
const FX = (flash = 0, frost = 0, add = 0) => ((add ? 0xff000000 : 0) | (Math.round(sat(frost) * 255) << 8) | Math.round(sat(flash) * 255)) >>> 0;
const FX_ADD = FX(0, 0, 1);
// an axis-aligned quad: atlas rect (sx, sy, sw, sh) to screen rect (x, y, w, h); flip mirrors it
function quad(x, y, w, h, sx, sy, sw, sh, c = WHITE, fx = 0, flip = false) {
  if (BATCH.n >= QMAX) return;
  const f = BATCH.f, u = BATCH.u; let k = BATCH.n * 24;
  const x0 = x, x1 = x + w, y0 = y, y1 = y + h;
  let u0 = sx, u1 = sx + sw; if (flip) { u0 = sx + sw; u1 = sx; }
  const v0 = sy, v1 = sy + sh;
  f[k] = x0; f[k + 1] = y0; f[k + 2] = u0; f[k + 3] = v0; u[k + 4] = c; u[k + 5] = fx;
  f[k + 6] = x1; f[k + 7] = y0; f[k + 8] = u1; f[k + 9] = v0; u[k + 10] = c; u[k + 11] = fx;
  f[k + 12] = x1; f[k + 13] = y1; f[k + 14] = u1; f[k + 15] = v1; u[k + 16] = c; u[k + 17] = fx;
  f[k + 18] = x0; f[k + 19] = y1; f[k + 20] = u0; f[k + 21] = v1; u[k + 22] = c; u[k + 23] = fx;
  BATCH.n++;
}
// a quad turned by rot around its centre (cx, cy)
function quadR(cx, cy, w, h, rot, sx, sy, sw, sh, c = WHITE, fx = 0, flip = false) {
  if (BATCH.n >= QMAX) return;
  const f = BATCH.f, u = BATCH.u; let k = BATCH.n * 24;
  const co = Math.cos(rot), si = Math.sin(rot), hw = w / 2, hh = h / 2;
  let u0 = sx, u1 = sx + sw; if (flip) { u0 = sx + sw; u1 = sx; }
  const P = [[-hw, -hh, u0, sy], [hw, -hh, u1, sy], [hw, hh, u1, sy + sh], [-hw, hh, u0, sy + sh]];
  for (let i = 0; i < 4; i++) {
    const p = P[i];
    f[k] = cx + p[0] * co - p[1] * si; f[k + 1] = cy + p[0] * si + p[1] * co; f[k + 2] = p[2]; f[k + 3] = p[3]; u[k + 4] = c; u[k + 5] = fx; k += 6;
  }
  BATCH.n++;
}
// a sprite (from the atlas) placed by its anchor, snapped to whole pixels
function spr(s, x, y, c = WHITE, fx = 0, flip = false) {
  const ax = flip ? s.w - 1 - s.ax : s.ax;
  quad(Math.round(x) - ax, Math.round(y) - s.ay, s.w, s.h, s.x, s.y, s.w, s.h, c, fx, flip);
}
// a solid rectangle in any colour (uses the atlas's white pixel)
function rect(x, y, w, h, c, fx = 0) { quad(Math.round(x), Math.round(y), Math.round(w), Math.round(h), ATL.white[0], ATL.white[1], 1, 1, c, fx); }

function initGL() {
  const cv = R.cv = $('gl');
  const opts = { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
  const gl = R.gl = cv.getContext('webgl2', opts) || cv.getContext('webgl', opts);
  if (!gl) throw new Error('This game needs WebGL.');
  R.spr = compile(VS_SPR, FS_SPR, ['aP', 'aUV', 'aC', 'aF']);
  R.sky = compile(VS_FULL, FS_SKY, ['aP']);
  R.blit = compile(VS_FULL, FS_BLIT, ['aP']);
  R.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.vbo); gl.bufferData(gl.ARRAY_BUFFER, BATCH.ab.byteLength, gl.DYNAMIC_DRAW);
  const idx = new Uint16Array(QMAX * 6);
  for (let i = 0; i < QMAX; i++) { const v = i * 4, k = i * 6; idx[k] = v; idx[k + 1] = v + 1; idx[k + 2] = v + 2; idx[k + 3] = v; idx[k + 4] = v + 2; idx[k + 5] = v + 3; }
  R.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  R.tri = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.tri); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  R.fboTex = gl.createTexture(); R.fbo = gl.createFramebuffer();
  resize();
}
function uploadAtlas() {
  const gl = R.gl; R.tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, R.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ATL.W, ATL.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(ATL.pix.d.buffer));
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
}

// whole-number scaling: the game pixel is dps device pixels; the canvas may overhang the window by a few
function resize() {
  const gl = R.gl, dpr = R.dpr = window.devicePixelRatio || 1, cw = window.innerWidth, ch = window.innerHeight;
  const dw = Math.max(1, Math.round(cw * dpr)), dh = Math.max(1, Math.round(ch * dpr));
  R.dps = Math.max(1, Math.round(Math.min(dh / (R.baseH || 180), dw / (R.baseW || 200))));   // baseH/W: the trailer zooms in
  R.Vw = Math.ceil(dw / R.dps); R.Vh = Math.ceil(dh / R.dps);
  R.cv.width = R.Vw * R.dps; R.cv.height = R.Vh * R.dps;
  R.cssW = R.cv.width / dpr; R.cssH = R.cv.height / dpr;
  R.cv.style.width = R.cssW + 'px'; R.cv.style.height = R.cssH + 'px';
  R.ox = (cw - R.cssW) / 2; R.oy = (ch - R.cssH) / 2;
  R.cv.style.left = R.ox + 'px'; R.cv.style.top = R.oy + 'px';
  R.px = R.dps / dpr;                     // CSS pixels per game pixel
  gl.bindTexture(gl.TEXTURE_2D, R.fboTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, R.Vw, R.Vh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.fboTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
// window CSS pixels -> game pixels
const toGame = (cx, cy) => [(cx - R.ox) / R.px, (cy - R.oy) / R.px];

function fullTri(prog) {
  const gl = R.gl; gl.useProgram(prog.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, R.tri);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
  for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i);
  return prog.u;
}
// one frame: sky into the framebuffer, then the sprite batch over it, then the upscale to the screen
function renderFrame(env) {
  const gl = R.gl; R.draws = 0; R.quads = BATCH.n;
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo); gl.viewport(0, 0, R.Vw, R.Vh);
  gl.disable(gl.BLEND);
  let u = fullTri(R.sky);
  gl.uniform2f(u.uRes, R.Vw, R.Vh); gl.uniform1f(u.uT, env.t); gl.uniform1f(u.uAur, env.aurora); gl.uniform1f(u.uCam, env.cam); gl.uniform1f(u.uHor, env.hor);
  gl.drawArrays(gl.TRIANGLES, 0, 3); R.draws++;
  if (BATCH.n) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(R.spr.p); u = R.spr.u;
    gl.uniform2f(u.uRes, R.Vw, R.Vh); gl.uniform2f(u.uAtlas, ATL.W, ATL.H);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.tex); gl.uniform1i(u.uT, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(BATCH.ab, 0, BATCH.n * 96));
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ibo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 24, 20);
    gl.drawElements(gl.TRIANGLES, BATCH.n * 6, gl.UNSIGNED_SHORT, 0); R.draws++;
    gl.disable(gl.BLEND);
  }
  BATCH.n = 0;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.cv.width, R.cv.height);
  u = fullTri(R.blit);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.fboTex); gl.uniform1i(u.uT, 0);
  gl.uniform1f(u.uFlash, env.flash); gl.uniform3f(u.uTint, env.tint[0], env.tint[1], env.tint[2]);
  gl.drawArrays(gl.TRIANGLES, 0, 3); R.draws++;
}
