// =====================================================================================
//  Renderer: raw WebGL (GLSL ES 1.00, so WebGL1 and WebGL2 both work), our own.
//  The scene is drawn into a small framebuffer (the layout's art pixels), then scaled up by a
//  whole number of device pixels with no smoothing, so every game pixel is a crisp square.
//  Three programs, three draw calls a frame:
//   ROOM   wallpaper, wainscot, floor planks and the night sky through the window, lit by the
//          fire's flicker and (once lit) the tree, posterised with a 4x4 ordered dither.
//   SPRITE one batched draw: every sprite, card, particle and glyph comes from one atlas that
//          art.js paints in code at boot. Per vertex: tint, white flash, additive flag.
//   BLIT   framebuffer to screen: whole-pixel upscale, vignette, flash and a warm tint.
// =====================================================================================
const QMAX = 6000;
const R = { gl: null, cv: null, Vw: 300, Vh: 180, dps: 4, dpr: 1, cssW: 1, cssH: 1, ox: 0, oy: 0, px: 1, draws: 0, quads: 0, fbo: null, fboTex: null, tex: null };
const VS_SPR = `attribute vec2 aP; attribute vec2 aUV; attribute vec4 aC; attribute vec4 aF;
uniform vec2 uRes; uniform vec2 uAtlas;
varying vec2 vUV; varying vec4 vC; varying vec4 vF;
void main() { gl_Position = vec4(aP.x / uRes.x * 2.0 - 1.0, 1.0 - aP.y / uRes.y * 2.0, 0.0, 1.0); vUV = aUV / uAtlas; vC = aC; vF = aF; }`;
const FS_SPR = `precision mediump float;
uniform sampler2D uT; varying vec2 vUV; varying vec4 vC; varying vec4 vF;
void main() {
  vec4 t = texture2D(uT, vUV) * vC;
  vec3 c = mix(t.rgb, vec3(1.0, 0.98, 0.9), vF.x);
  gl_FragColor = vec4(c * t.a, t.a * (1.0 - vF.w));
}`;
const VS_FULL = `attribute vec2 aP; varying vec2 vUV; void main() { vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;
const FS_ROOM = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes; uniform float uT, uFloor, uDim, uLit; uniform vec4 uWin; uniform vec3 uFire, uTree;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float b2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer(vec2 a) { return b2(0.5 * a) * 0.25 + b2(a); }
void main() {
  vec2 p = floor(gl_FragCoord.xy);
  float x = p.x + 0.5, y = uRes.y - p.y - 0.5;
  vec3 c; bool lit = true;
  if (x > uWin.x && x < uWin.z && y > uWin.y && y < uWin.w) {
    // the night outside: deep sky, stars, the moon, snowy hills with a far-off cottage light
    lit = false;
    float gw = uWin.z - uWin.x, gh = uWin.w - uWin.y, u = (x - uWin.x) / gw, k = (y - uWin.y) / gh;
    c = mix(vec3(0.04, 0.06, 0.19), vec3(0.17, 0.17, 0.38), k);
    float s = h(vec2(floor(x - uWin.x), floor(y - uWin.y)));
    if (s > 0.975 && k < 0.66) c += vec3(0.7, 0.75, 1.0) * (0.35 + 0.65 * step(0.45, fract(s * 71.0 + uT * (0.15 + fract(s * 13.0) * 0.4))));
    vec2 m = vec2(uWin.x + gw * 0.74, uWin.y + gh * 0.2);
    float d = length(vec2(x, y) - m);
    c += vec3(0.42, 0.44, 0.6) * exp(-d * 0.11) * (0.55 + 0.35 * uLit);
    if (d < 4.6) { c = vec3(0.98, 0.96, 0.84); if (length(vec2(x, y) - m - vec2(-1.2, 0.8)) < 1.3 || length(vec2(x, y) - m - vec2(1.5, -1.4)) < 0.9) c = vec3(0.86, 0.84, 0.74); }
    float hill = 0.74 + 0.05 * sin(u * 7.0 + 1.0) + 0.03 * sin(u * 17.0);
    float far = 0.68 + 0.04 * sin(u * 11.0 + 2.0) - step(0.5, fract(u * 9.0)) * 0.025;
    if (k > far) c = vec3(0.1, 0.13, 0.26);
    if (k > hill) { c = mix(vec3(0.72, 0.78, 0.94), vec3(0.5, 0.56, 0.82), (k - hill) * 4.0); if (h(vec2(floor(x), floor(y))) > 0.93) c += 0.08; }
    if (abs(u - 0.24) < 0.03 && abs(k - (hill - 0.035)) < 0.03) c = vec3(1.0, 0.8, 0.4) * (0.85 + 0.15 * sin(uT * 3.0));
  } else if (y < uFloor) {
    // wallpaper: warm stripes with a pinstripe and a little diamond motif, a dado rail, wainscot, skirting
    float sx = mod(x, 10.0);
    c = sx < 5.0 ? vec3(0.27, 0.125, 0.122) : vec3(0.31, 0.145, 0.134);
    if (sx < 1.0) c = vec3(0.37, 0.19, 0.16);
    vec2 q = vec2(mod(x - 7.5, 10.0), mod(y, 12.0));
    if (abs(q.x - 0.0) + abs(q.y - 6.0) < 1.6) c = vec3(0.45, 0.26, 0.18);
    float dado = uFloor - 30.0;
    if (y > dado) {
      c = vec3(0.23, 0.125, 0.08);
      float px = mod(x, 32.0), py = y - dado;
      if ((px > 3.0 && px < 4.0 || px > 28.0 && px < 29.0) && py > 6.0 && py < 23.0 || (py > 6.0 && py < 7.0 || py > 22.0 && py < 23.0) && px > 3.0 && px < 29.0) c = vec3(0.3, 0.17, 0.1);
      if (py < 3.0) c = py < 1.0 ? vec3(0.5, 0.3, 0.17) : vec3(0.36, 0.2, 0.12);
      if (y > uFloor - 4.0) c = y < uFloor - 3.0 ? vec3(0.34, 0.19, 0.11) : vec3(0.17, 0.09, 0.06);
    }
  } else {
    // floor planks, staggered
    float fy = y - uFloor, row = floor(fy / 5.0), off = row * 23.0, pl = floor((x + off) / 38.0);
    c = mix(vec3(0.3, 0.17, 0.1), vec3(0.36, 0.205, 0.12), h(vec2(row, pl)));
    if (mod(fy, 5.0) < 1.0 || mod(x + off, 38.0) < 1.0) c *= 0.66;
    c *= 1.0 - min(fy, 40.0) * 0.004;
  }
  if (lit) {
    // light: a dim night room, darker toward the ceiling; the fire's flicker; the tree once it is lit; cool moonlight by the window
    float amb = 0.5 + 0.12 * clamp(y / uRes.y, 0.0, 1.0);
    vec2 fd = (vec2(x, y) - uFire.xy) * vec2(1.0, 1.25);
    vec3 L = vec3(amb) + vec3(1.0, 0.58, 0.3) * uFire.z * exp(-length(fd) / 80.0);
    float td = length((vec2(x, y) - uTree.xy) * vec2(1.0, 0.8));
    L += vec3(1.0, 0.82, 0.55) * uTree.z * exp(-td / 75.0) * 1.1;
    vec2 wc = vec2((uWin.x + uWin.z) * 0.5, uWin.w + 10.0);
    L += vec3(0.32, 0.4, 0.7) * 0.22 * exp(-length((vec2(x, y) - wc) * vec2(0.8, 1.0)) / 34.0);
    c *= L;
  }
  c *= uDim;
  c = floor(c * 26.0 + bayer(p) * 0.999) / 26.0;
  gl_FragColor = vec4(c, 1.0);
}`;
const FS_BLIT = `precision mediump float;
uniform sampler2D uT; uniform float uFlash; uniform vec3 uTint; varying vec2 vUV;
void main() {
  vec3 c = texture2D(uT, vUV).rgb * uTint;
  vec2 q = vUV - 0.5; c *= 1.0 - dot(q, q) * 0.55;
  gl_FragColor = vec4(mix(c, vec3(1.0, 0.97, 0.88), uFlash), 1.0);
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

// ---- the sprite batch: 6 words a vertex: x, y, u, v (floats), rgba, fx (bytes: flash, -, -, additive)
const BATCH = { ab: new ArrayBuffer(QMAX * 4 * 24), f: null, u: null, n: 0 };
BATCH.f = new Float32Array(BATCH.ab); BATCH.u = new Uint32Array(BATCH.ab);
const FX = (flash = 0, add = 0) => ((add ? 0xff000000 : 0) | Math.round(sat(flash) * 255)) >>> 0;
const FX_ADD = FX(0, 1);
// an axis-aligned quad: atlas rect (sx, sy, sw, sh) to screen rect (x, y, w, h); flip mirrors it
function quad(x, y, w, h, sx, sy, sw, sh, c = WHITE, fx = 0, flip = false) {
  if (BATCH.n >= QMAX) return;
  const f = BATCH.f, u = BATCH.u, k = BATCH.n * 24;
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
function quadR(cx, cy, w, h, rot, sx, sy, sw, sh, c = WHITE, fx = 0) {
  if (BATCH.n >= QMAX) return;
  const f = BATCH.f, u = BATCH.u; let k = BATCH.n * 24;
  const co = Math.cos(rot), si = Math.sin(rot), hw = w / 2, hh = h / 2;
  const P = [[-hw, -hh, sx, sy], [hw, -hh, sx + sw, sy], [hw, hh, sx + sw, sy + sh], [-hw, hh, sx, sy + sh]];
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
// a sprite scaled about its anchor (whole-pixel sizes)
function sprS(s, x, y, k, c = WHITE, fx = 0) {
  const w = Math.max(1, Math.round(s.w * k)), h = Math.max(1, Math.round(s.h * k));
  quad(Math.round(x - s.ax * w / s.w), Math.round(y - s.ay * h / s.h), w, h, s.x, s.y, s.w, s.h, c, fx);
}
// a solid rectangle in any colour (uses the atlas's white pixel)
function rect(x, y, w, h, c, fx = 0) { quad(Math.round(x), Math.round(y), Math.round(w), Math.round(h), ATL.white[0], ATL.white[1], 1, 1, c, fx); }

function initGL() {
  const cv = R.cv = $('gl');
  const opts = { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
  const gl = R.gl = cv.getContext('webgl2', opts) || cv.getContext('webgl', opts);
  if (!gl) throw new Error('This game needs WebGL.');
  R.spr = compile(VS_SPR, FS_SPR, ['aP', 'aUV', 'aC', 'aF']);
  R.room = compile(VS_FULL, FS_ROOM, ['aP']);
  R.blit = compile(VS_FULL, FS_BLIT, ['aP']);
  R.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.vbo); gl.bufferData(gl.ARRAY_BUFFER, BATCH.ab.byteLength, gl.DYNAMIC_DRAW);
  const idx = new Uint16Array(QMAX * 6);
  for (let i = 0; i < QMAX; i++) { const v = i * 4, k = i * 6; idx[k] = v; idx[k + 1] = v + 1; idx[k + 2] = v + 2; idx[k + 3] = v; idx[k + 4] = v + 2; idx[k + 5] = v + 3; }
  R.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  R.tri = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.tri); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  R.fboTex = gl.createTexture(); R.fbo = gl.createFramebuffer();
}
function uploadAtlas() {
  const gl = R.gl; R.tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, R.tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ATL.W, ATL.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(ATL.pix.d.buffer));
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
}

// the safe area (notches, home bar) in CSS pixels, read from a probe padded with env(safe-area-inset-*)
function safeInsets() {
  const s = getComputedStyle($('safe'));
  return { t: parseFloat(s.paddingTop) || 0, r: parseFloat(s.paddingRight) || 0, b: parseFloat(s.paddingBottom) || 0, l: parseFloat(s.paddingLeft) || 0 };
}
// whole-number scaling: the layout (scene.js) picks the orientation whose scene gets the biggest pixels inside the safe area;
// the game pixel is dps device pixels, and the canvas may overhang the window by a few device pixels
function resize() {
  const gl = R.gl, dpr = R.dpr = window.devicePixelRatio || 1, cw = window.innerWidth, ch = window.innerHeight;
  const dw = Math.max(1, Math.round(cw * dpr)), dh = Math.max(1, Math.round(ch * dpr));
  const ins = R.ins = safeInsets();
  const fit = pickLayout((cw - ins.l - ins.r) * dpr, (ch - ins.t - ins.b) * dpr);
  R.dps = fit.dps; LAY.portrait = fit.portrait;
  R.Vw = Math.ceil(dw / R.dps); R.Vh = Math.ceil(dh / R.dps);
  R.cv.width = R.Vw * R.dps; R.cv.height = R.Vh * R.dps;
  R.cssW = R.cv.width / dpr; R.cssH = R.cv.height / dpr;
  R.cv.style.width = R.cssW + 'px'; R.cv.style.height = R.cssH + 'px';
  R.ox = 0; R.oy = 0; R.cv.style.left = '0px'; R.cv.style.top = '0px';
  R.px = R.dps / dpr;                     // CSS pixels per game pixel
  gl.bindTexture(gl.TEXTURE_2D, R.fboTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, R.Vw, R.Vh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.fboTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
// window CSS pixels <-> game pixels
const toGame = (cx, cy) => [(cx - R.ox) / R.px, (cy - R.oy) / R.px];
const toCss = (gx, gy) => [R.ox + gx * R.px, R.oy + gy * R.px];

function fullTri(prog) {
  const gl = R.gl; gl.useProgram(prog.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, R.tri);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
  for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i);
  return prog.u;
}
// one frame: the room into the framebuffer, then the sprite batch over it, then the upscale to the screen
function renderFrame(env) {
  const gl = R.gl; R.draws = 0; R.quads = BATCH.n;
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo); gl.viewport(0, 0, R.Vw, R.Vh);
  gl.disable(gl.BLEND);
  let u = fullTri(R.room);
  gl.uniform2f(u.uRes, R.Vw, R.Vh); gl.uniform1f(u.uT, env.t); gl.uniform1f(u.uFloor, env.floor); gl.uniform1f(u.uDim, env.dim); gl.uniform1f(u.uLit, env.lit);
  gl.uniform4f(u.uWin, env.win[0], env.win[1], env.win[2], env.win[3]);
  gl.uniform3f(u.uFire, env.fire[0], env.fire[1], env.fire[2]); gl.uniform3f(u.uTree, env.tree[0], env.tree[1], env.tree[2]);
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
