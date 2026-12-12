// =====================================================================================
//  Renderer: raw WebGL (GLSL ES 1.00, so WebGL1 and WebGL2 both work), our own.
//  The scene is drawn into a small framebuffer (the layout's art pixels), then scaled up by a
//  whole number of device pixels with no smoothing, so every game pixel is a crisp square.
//  Three programs, three draw calls a frame:
//   SCENE  the night sky, stars, moon, northern lights, far hills with pines and the snowy ground,
//          lit by up to 16 point lights as flattened pools on the snow, posterised with a 4x4 ordered dither.
//   SPRITE one batched draw: every sprite, cookie, glow, particle and glyph comes from one atlas that
//          art.js paints in code at boot. Per vertex: tint, white flash, emissive and additive flags.
//          Non-emissive sprites are shaded by the ambient light (cool at night, warm in the payoff).
//   BLIT   framebuffer to screen: whole-pixel upscale, vignette, flash and a warm tint.
// =====================================================================================
const QMAX = 8000, NLIGHT = 16;
const R = { gl: null, cv: null, Vw: 300, Vh: 180, dps: 4, dpr: 1, cssW: 1, cssH: 1, ox: 0, oy: 0, px: 1, draws: 0, quads: 0, fbo: null, fboTex: null, tex: null };
const VS_SPR = `attribute vec2 aP; attribute vec2 aUV; attribute vec4 aC; attribute vec4 aF;
uniform vec2 uRes; uniform vec2 uAtlas;
varying vec2 vUV; varying vec4 vC; varying vec4 vF;
void main() { gl_Position = vec4(aP.x / uRes.x * 2.0 - 1.0, 1.0 - aP.y / uRes.y * 2.0, 0.0, 1.0); vUV = aUV / uAtlas; vC = aC; vF = aF; }`;
const FS_SPR = `precision mediump float;
uniform sampler2D uT; uniform vec3 uAmb; varying vec2 vUV; varying vec4 vC; varying vec4 vF;
void main() {
  vec4 t = texture2D(uT, vUV) * vC;
  vec3 c = t.rgb * mix(uAmb, vec3(1.0), max(vF.y, vF.w));
  c = mix(c, vec3(1.0, 0.98, 0.9), vF.x);
  gl_FragColor = vec4(c * t.a, t.a * (1.0 - vF.w));
}`;
const VS_FULL = `attribute vec2 aP; varying vec2 vUV; void main() { vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;
const FS_SCENE = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes; uniform float uT, uHor, uDim, uWarm, uAur, uGold; uniform vec3 uAmb; uniform vec2 uMoon;
uniform vec4 uL[${NLIGHT}]; uniform vec3 uLC[${NLIGHT}];
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float b2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer(vec2 a) { return b2(0.5 * a) * 0.25 + b2(a); }
void main() {
  vec2 p = floor(gl_FragCoord.xy);
  float x = p.x + 0.5, y = uRes.y - p.y - 0.5;
  vec3 c;
  if (y < uHor) {
    // the night sky: deep navy overhead to a soft violet at the horizon, twinkling stars, the moon
    float up = uHor - y, k = clamp(up / 150.0, 0.0, 1.0);
    c = mix(vec3(0.19, 0.18, 0.38), vec3(0.03, 0.04, 0.13), pow(k, 0.7));
    float s = h(p);
    if (s > 0.984 && up > 34.0) c += vec3(0.7, 0.75, 1.0) * (0.22 + 0.6 * step(0.5, fract(s * 91.0 + uT * (0.08 + fract(s * 17.0) * 0.4)))) * clamp((up - 34.0) / 40.0, 0.0, 1.0);
    vec2 dm = vec2(x, y) - uMoon; float d = length(dm);
    c += vec3(0.28, 0.31, 0.48) * exp(-d * 0.055);
    if (d < 7.5) { c = vec3(0.97, 0.95, 0.84); if (length(dm - vec2(-2.0, 1.5)) < 1.8 || length(dm - vec2(2.5, -2.0)) < 1.3 || length(dm - vec2(1.5, 3.2)) < 0.9) c = vec3(0.86, 0.84, 0.74); }
    // the northern lights: two slow curtains, green below and violet above, banded like pixel art
    if (uAur > 0.001) {
      float w1 = uHor - 70.0 - 16.0 * sin(x * 0.021 + uT * 0.31) - 9.0 * sin(x * 0.053 - uT * 0.47);
      float w2 = uHor - 96.0 - 12.0 * sin(x * 0.017 - uT * 0.23 + 2.0) - 7.0 * sin(x * 0.071 + uT * 0.6);
      float a1 = exp(-abs(y - w1) / 9.0) * (0.55 + 0.45 * sin(x * 0.13 + uT * 1.7));
      float a2 = exp(-abs(y - w2) / 7.0) * (0.5 + 0.5 * sin(x * 0.09 - uT * 1.3 + 1.0));
      float r1 = clamp((y - w1 + 30.0) / 30.0, 0.0, 1.0) * step(y, w1 + 4.0);
      c += (vec3(0.16, 0.85, 0.52) * a1 * (0.4 + 0.6 * r1) + vec3(0.55, 0.3, 0.9) * a2 * 0.7) * uAur * 0.55;
    }
    // a golden shimmer high in the sky during a frenzy
    c += vec3(0.32, 0.22, 0.04) * uGold * exp(-up / 70.0) * (0.8 + 0.2 * sin(x * 0.05 + uT * 4.0));
    // warm haze over the village once the bakery glows
    c += vec3(0.3, 0.17, 0.06) * uWarm * exp(-up / 46.0);
    // far ridge, then a nearer snowy hill crowned with pines
    float r1 = uHor - 24.0 - 7.0 * sin(x * 0.021 + 1.3) - 4.0 * sin(x * 0.067 + 0.4);
    if (y > r1) { c = vec3(0.16, 0.19, 0.37) + vec3(0.1, 0.06, 0.02) * uWarm; if (h(vec2(floor(x), floor(y)) + 1.3) > 0.95) c += 0.05; }
    float r2 = uHor - 9.0 - 4.0 * sin(x * 0.033 + 2.1) - 2.0 * sin(x * 0.11);
    float cell = floor(x / 6.0), cx = cell * 6.0 + 3.0, ph = 5.0 + 9.0 * h(vec2(cell, 3.0));
    bool pine = h(vec2(cell, 5.0)) > 0.3 && y > r2 - ph + abs(x - cx) * ph / 3.0 && y <= r2 + 1.0;
    if (y > r2) c = vec3(0.3, 0.34, 0.56) + vec3(0.14, 0.08, 0.02) * uWarm;
    if (pine) c = vec3(0.07, 0.11, 0.19);
    c *= mix(vec3(1.0), uAmb * 1.15, 0.35);
  } else {
    // the snowy square: bluer far away, lighter near, soft drifts, glints that wink
    float g = y - uHor;
    c = mix(vec3(0.5, 0.56, 0.8), vec3(0.72, 0.78, 0.96), clamp(g / 70.0, 0.0, 1.0));
    c *= 0.95 + 0.05 * sin(x * 0.06 + sin(g * 0.15) * 2.0 + g * 0.2);
    float s = h(p + 3.7);
    if (s > 0.992) c += vec3(0.28) * step(0.55, fract(s * 37.0 + uT * 0.6));
    // light: the ambient night plus pools from the lights, flattened because the ground recedes
    vec3 L = uAmb;
    for (int i = 0; i < ${NLIGHT}; i++) {
      vec4 l = uL[i];
      if (l.w > 0.001) { vec2 dd = vec2(x, y) - l.xy; dd.y *= 2.4; L += uLC[i] * l.w * exp(-length(dd) / l.z); }
    }
    c *= L;
  }
  c *= uDim;
  c = floor(c * 24.0 + bayer(p) * 0.999) / 24.0;
  gl_FragColor = vec4(c, 1.0);
}`;
const FS_BLIT = `precision mediump float;
uniform sampler2D uT; uniform float uFlash; uniform vec3 uTint; varying vec2 vUV;
void main() {
  vec3 c = texture2D(uT, vUV).rgb * uTint;
  vec2 q = vUV - 0.5; c *= 1.0 - dot(q, q) * 0.5;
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

// ---- the sprite batch: 6 words a vertex: x, y, u, v (floats), rgba, fx (bytes: flash, emissive, -, additive)
const BATCH = { ab: new ArrayBuffer(QMAX * 4 * 24), f: null, u: null, n: 0 };
BATCH.f = new Float32Array(BATCH.ab); BATCH.u = new Uint32Array(BATCH.ab);
const FX = (flash = 0, add = 0, emit = 0) => ((add ? 0xff000000 : 0) | (emit ? 0xff00 : 0) | Math.round(sat(flash) * 255)) >>> 0;
const FX_ADD = FX(0, 1), FX_EMIT = FX(0, 0, 1);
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
// a sprite stretched to sx by sy about a pivot (px, py inside the sprite), for squash and stretch
function sprXY(s, x, y, sx, sy, px, py, c = WHITE, fx = 0) {
  const w = Math.max(1, Math.round(s.w * sx)), h = Math.max(1, Math.round(s.h * sy));
  quad(Math.round(x - px * w / s.w), Math.round(y - py * h / s.h), w, h, s.x, s.y, s.w, s.h, c, fx);
}
// a solid rectangle in any colour (uses the atlas's white pixel)
function rect(x, y, w, h, c, fx = 0) { quad(Math.round(x), Math.round(y), Math.round(w), Math.round(h), ATL.white[0], ATL.white[1], 1, 1, c, fx); }

function initGL() {
  const cv = R.cv = $('gl');
  const opts = { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
  const gl = R.gl = cv.getContext('webgl2', opts) || cv.getContext('webgl', opts);
  if (!gl) throw new Error('This game needs WebGL.');
  R.spr = compile(VS_SPR, FS_SPR, ['aP', 'aUV', 'aC', 'aF']);
  R.scene = compile(VS_FULL, FS_SCENE, ['aP']);
  R.blit = compile(VS_FULL, FS_BLIT, ['aP']);
  R.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.vbo); gl.bufferData(gl.ARRAY_BUFFER, BATCH.ab.byteLength, gl.DYNAMIC_DRAW);
  const idx = new Uint16Array(QMAX * 6);
  for (let i = 0; i < QMAX; i++) { const v = i * 4, k = i * 6; idx[k] = v; idx[k + 1] = v + 1; idx[k + 2] = v + 2; idx[k + 3] = v; idx[k + 4] = v + 2; idx[k + 5] = v + 3; }
  R.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  R.tri = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.tri); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  R.fboTex = gl.createTexture(); R.fbo = gl.createFramebuffer();
  R.lights = new Float32Array(NLIGHT * 4); R.lightC = new Float32Array(NLIGHT * 3);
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
// whole-number scaling: the layout (scene.js) picks portrait or landscape and the biggest whole pixels that fit the scene beside the cards;
// the game pixel is dps device pixels, and the canvas may overhang the window by a few device pixels
function resize() {
  const gl = R.gl, dpr = R.dpr = window.devicePixelRatio || 1, cw = window.innerWidth, ch = window.innerHeight;
  const dw = Math.max(1, Math.round(cw * dpr)), dh = Math.max(1, Math.round(ch * dpr));
  const ins = R.ins = safeInsets();
  const fit = pickLayout(cw, ch, dpr, ins);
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
// one frame: the scene into the framebuffer, then the sprite batch over it, then the upscale to the screen.
// env.lights: up to NLIGHT of [x, y, radius, intensity, r, g, b] (pools on the snow)
function renderFrame(env) {
  const gl = R.gl; R.draws = 0; R.quads = BATCH.n;
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo); gl.viewport(0, 0, R.Vw, R.Vh);
  gl.disable(gl.BLEND);
  const L = R.lights, LC = R.lightC; L.fill(0); LC.fill(0);
  env.lights.slice(0, NLIGHT).forEach((l, i) => { L[i * 4] = l[0]; L[i * 4 + 1] = l[1]; L[i * 4 + 2] = l[2]; L[i * 4 + 3] = l[3]; LC[i * 3] = l[4]; LC[i * 3 + 1] = l[5]; LC[i * 3 + 2] = l[6]; });
  let u = fullTri(R.scene);
  gl.uniform2f(u.uRes, R.Vw, R.Vh); gl.uniform1f(u.uT, env.t); gl.uniform1f(u.uHor, env.hor); gl.uniform1f(u.uDim, env.dim); gl.uniform1f(u.uWarm, env.warm); gl.uniform1f(u.uAur, env.aur || 0); gl.uniform1f(u.uGold, env.gold || 0);
  gl.uniform3f(u.uAmb, env.amb[0], env.amb[1], env.amb[2]); gl.uniform2f(u.uMoon, env.moon[0], env.moon[1]);
  gl.uniform4fv(u.uL, L); gl.uniform3fv(u.uLC, LC);
  gl.drawArrays(gl.TRIANGLES, 0, 3); R.draws++;
  if (BATCH.n) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(R.spr.p); u = R.spr.u;
    gl.uniform2f(u.uRes, R.Vw, R.Vh); gl.uniform2f(u.uAtlas, ATL.W, ATL.H); gl.uniform3f(u.uAmb, env.samb[0], env.samb[1], env.samb[2]);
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
