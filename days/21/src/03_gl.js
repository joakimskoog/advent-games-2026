// =====================================================================================
//  Renderer: raw WebGL (GLSL ES 1.00, so WebGL1 and WebGL2 both work), our own (the Day 20 engine, lit from above).
//  The scene is drawn into a small framebuffer (the view's art pixels), then scaled up by a whole number of device
//  pixels with no smoothing, so every game pixel is a crisp square. Three programs, three draw calls a frame:
//   SCENE  the snow seen from above, anchored to the world (drifts, glints; trodden trails from the snow-depth texture), lit by the night's ambient light (the
//          northern lights ripple green over it late in the night) and up to 12 point lights, posterised with a 4x4
//          ordered dither so the pools of light fall off in bands.
//   SPRITE one batched draw: every sprite, glow, particle and glyph comes from one atlas that art.js paints in code at
//          boot. Sprites are lit per pixel by the same lights (so trees step out of the dark into the lantern's pool);
//          emissive ones (flames, windows, sparks, text) ignore the light. Per vertex: tint, white flash, emissive, additive.
//   BLIT   framebuffer to screen: whole-pixel upscale, vignette, frost creeping in from the edges when you're cold,
//          a fade to black when you collapse, a flash.
// =====================================================================================
const QMAX = 7000, NLIGHT = 12;
const R = { gl: null, cv: null, Vw: 320, Vh: 200, dps: 4, dpr: 1, cssW: 1, cssH: 1, ox: 0, oy: 0, px: 1, draws: 0, quads: 0, fbo: null, fboTex: null, tex: null };
const PREC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
// the light at a pixel (top-down y): the ambient plus each light's pool, a smooth disc that ends at its radius
const LIGHT_GLSL = `uniform vec3 uAmb; uniform vec4 uL[${NLIGHT}]; uniform vec3 uLC[${NLIGHT}];
vec3 lightAt(vec2 q) {
  vec3 L = uAmb;
  for (int i = 0; i < ${NLIGHT}; i++) {
    vec4 l = uL[i];
    if (l.w > 0.001) { float k = clamp(1.0 - length(q - l.xy) / l.z, 0.0, 1.0); L += uLC[i] * l.w * k * k * (3.0 - 2.0 * k); }
  }
  return L;
}
float b2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer(vec2 a) { return b2(0.5 * a) * 0.25 + b2(a); }
`;
const VS_SPR = `attribute vec2 aP; attribute vec2 aUV; attribute vec4 aC; attribute vec4 aF;
uniform vec2 uRes; uniform vec2 uAtlas;
varying vec2 vUV; varying vec4 vC; varying vec4 vF;
void main() { gl_Position = vec4(aP.x / uRes.x * 2.0 - 1.0, 1.0 - aP.y / uRes.y * 2.0, 0.0, 1.0); vUV = aUV / uAtlas; vC = aC; vF = aF; }`;
const FS_SPR = PREC + LIGHT_GLSL + `
uniform sampler2D uT; uniform vec2 uRes; varying vec2 vUV; varying vec4 vC; varying vec4 vF;
void main() {
  vec4 t = texture2D(uT, vUV) * vC;
  vec2 p = floor(gl_FragCoord.xy);
  vec3 L = min(lightAt(vec2(p.x + 0.5, uRes.y - p.y - 0.5)), vec3(1.5));
  vec3 c = t.rgb * mix(L, vec3(1.0), max(vF.y, vF.w));
  c = mix(c, vec3(1.0, 0.98, 0.9), vF.x);
  if (vF.y + vF.w < 0.5) c = floor(c * 24.0 + bayer(p) * 0.999) / 24.0;
  gl_FragColor = vec4(c * t.a, t.a * (1.0 - vF.w));
}`;
const VS_FULL = `attribute vec2 aP; varying vec2 vUV; void main() { vUV = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;
const FS_SCENE = PREC + LIGHT_GLSL + `
uniform vec2 uRes, uCam; uniform float uT, uAur, uStorm, uWorld; uniform sampler2D uSnow;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 p = floor(gl_FragCoord.xy);
  vec2 s = vec2(p.x + 0.5, uRes.y - p.y - 0.5), w = floor(s + uCam);
  // the snow: soft drifts (two scales of noise), wind ripples, a glint here and there that winks
  float d = vn(w / 46.0) * 0.6 + vn(w / 13.0 + 7.3) * 0.4;
  vec3 c = mix(vec3(0.70, 0.76, 0.93), vec3(0.88, 0.92, 1.0), smoothstep(0.25, 0.8, d));
  c *= 0.97 + 0.03 * sin(w.x * 0.11 + w.y * 0.05 + sin(w.y * 0.07) * 2.0);
  // the depth of the snow (smooth between its 6 px cells, the edge roughened): fresh deep snow is bright and drifted;
  // a trail is trodden flat, greyer and bluer, grainy with boot prints, with a lip of pushed-up snow along its edges
  vec2 jit = vec2(vn(w / 4.0) - 0.5, vn(w / 4.0 + 17.0) - 0.5) * 4.0;
  float dep = texture2D(uSnow, (w + jit) / uWorld).r;
  float trod = 1.0 - smoothstep(0.15, 0.5, dep);
  vec3 cT = vec3(0.50, 0.55, 0.76) * (0.9 + 0.1 * h(floor(w / 2.0) + 1.3));
  c = mix(c * (0.94 + 0.1 * dep), cT, trod * 0.9);
  float lip = smoothstep(0.38, 0.52, dep) * (1.0 - smoothstep(0.52, 0.7, dep));
  c += vec3(0.12, 0.12, 0.13) * lip;
  float g = h(w + 3.7);
  if (g > 0.993 && dep > 0.4) c += vec3(0.35) * step(0.55, fract(g * 37.0 + uT * 0.5));
  // beyond the edge of the world: deep forest shadow
  float edge = min(min(w.x, w.y), min(uWorld - w.x, uWorld - w.y));
  c *= mix(0.35, 1.0, clamp(edge / 30.0, 0.0, 1.0));
  // the light: the ambient night (the northern lights ripple over it late in the night) plus the pools
  vec3 L = lightAt(s);
  float a1 = 0.5 + 0.5 * sin(w.x * 0.013 + uT * 0.35 + sin(w.y * 0.009 + uT * 0.21) * 2.4);
  float a2 = 0.5 + 0.5 * sin(w.y * 0.017 - uT * 0.27 + sin(w.x * 0.011) * 2.0);
  L += (vec3(0.06, 0.42, 0.22) * a1 * a1 + vec3(0.24, 0.07, 0.28) * a2 * a2 * 0.6) * uAur;
  c *= L;
  // a snowstorm whites everything out a little where there's light, and greys it where there isn't
  c = mix(c, vec3(0.62, 0.68, 0.82) * min(L * 1.1, vec3(1.0)) + vec3(0.03, 0.035, 0.06), uStorm * 0.35);
  c = floor(c * 24.0 + bayer(p) * 0.999) / 24.0;
  gl_FragColor = vec4(c, 1.0);
}`;
const FS_BLIT = PREC + `
uniform sampler2D uT; uniform float uFlash, uCold, uDim; uniform vec3 uTint; uniform vec2 uRes; varying vec2 vUV;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 c = texture2D(uT, vUV).rgb * uTint;
  vec2 q = vUV - 0.5; q.x *= uRes.x / uRes.y; float r = length(q);
  c *= 1.0 - dot(q, q) * 0.45;
  // frost: crystals creep in from the edges as you get cold (chunky, on a coarse grid of screen pixels)
  if (uCold > 0.001) {
    vec2 g = floor(vUV * uRes);
    float n = h(floor(g / 2.0)) * 0.5 + h(floor(g / 7.0)) * 0.3 + h(vec2(floor(g.x / 5.0 + g.y / 9.0), floor(g.y / 5.0 - g.x / 9.0))) * 0.2;
    float f = smoothstep(0.92 - uCold * 0.34, 1.12 - uCold * 0.34, r * 1.1 + (n - 0.5) * 0.28);
    c = mix(c, vec3(0.8, 0.88, 1.0) * (0.8 + 0.2 * h(g)), f * (0.3 + 0.35 * uCold));
  }
  c *= uDim;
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
let ALPHA = 1;
// an axis-aligned quad: atlas rect (sx, sy, sw, sh) to screen rect (x, y, w, h); flip mirrors it
function quad(x, y, w, h, sx, sy, sw, sh, c = WHITE, fx = 0, flip = false) {
  if (BATCH.n >= QMAX) return;
  if (ALPHA < 1) c = ((((c >>> 24) * ALPHA) & 255) << 24 | (c & 0xffffff)) >>> 0;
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
// part of a sprite: rows from the top (h rows), for things that rise out of the snow or get covered
function sprRows(s, x, y, rows, c = WHITE, fx = 0, flip = false) {
  const ax = flip ? s.w - 1 - s.ax : s.ax, hh = Math.max(0, Math.min(s.h, Math.round(rows)));
  if (hh) quad(Math.round(x) - ax, Math.round(y) - s.ay, s.w, hh, s.x, s.y, s.w, hh, c, fx, flip);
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
  // the snow's depth, one texel a 6 px cell, smoothed between them
  R.snowTex = gl.createTexture(); R.snowBuf = new Uint8Array(SNN * SNN); R.snowV = -1;
  gl.bindTexture(gl.TEXTURE_2D, R.snowTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, SNN, SNN, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, R.snowBuf);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
}
// send the night's snow depth to the GPU when it has changed
function uploadSnow(a, ver) {
  if (ver === R.snowV) return;
  R.snowV = ver; const b = R.snowBuf, gl = R.gl;
  for (let i = 0; i < b.length; i++) b[i] = Math.round(a[i] * 255);
  gl.bindTexture(gl.TEXTURE_2D, R.snowTex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SNN, SNN, gl.LUMINANCE, gl.UNSIGNED_BYTE, b);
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
// whole-number scaling: the biggest game pixel that still shows at least VIEW_MIN game pixels across the screen's short side
const VIEW_MIN = 200;
function resize() {
  const gl = R.gl, dpr = R.dpr = window.devicePixelRatio || 1, cw = window.innerWidth, ch = window.innerHeight;
  const dw = Math.max(1, Math.round(cw * dpr)), dh = Math.max(1, Math.round(ch * dpr));
  R.ins = safeInsets();
  R.dps = Math.max(1, Math.floor(Math.min(dw, dh) / VIEW_MIN));
  R.Vw = Math.ceil(dw / R.dps); R.Vh = Math.ceil(dh / R.dps);
  R.cv.width = R.Vw * R.dps; R.cv.height = R.Vh * R.dps;
  R.cssW = R.cv.width / dpr; R.cssH = R.cv.height / dpr;
  R.cv.style.width = R.cssW + 'px'; R.cv.style.height = R.cssH + 'px';
  R.ox = 0; R.oy = 0; R.cv.style.left = '0px'; R.cv.style.top = '0px';
  R.px = R.dps / dpr;                     // CSS pixels per game pixel
  R.portrait = ch > cw;
  gl.bindTexture(gl.TEXTURE_2D, R.fboTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, R.Vw, R.Vh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.fboTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
// window CSS pixels <-> game pixels (screen)
const toGame = (cx, cy) => [(cx - R.ox) / R.px, (cy - R.oy) / R.px];
const toCss = (gx, gy) => [R.ox + gx * R.px, R.oy + gy * R.px];

function fullTri(prog) {
  const gl = R.gl; gl.useProgram(prog.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, R.tri);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
  for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i);
  return prog.u;
}
function setLights(u, env) { gl0().uniform3f(u.uAmb, env.amb[0], env.amb[1], env.amb[2]); gl0().uniform4fv(u.uL, R.lights); gl0().uniform3fv(u.uLC, R.lightC); }
const gl0 = () => R.gl;
// one frame: the snow into the framebuffer, then the sprite batch over it, then the upscale to the screen.
// env.lights: up to NLIGHT of [x, y, radius, intensity, r, g, b] in view pixels
function renderFrame(env) {
  const gl = R.gl; R.draws = 0; R.quads = BATCH.n;
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo); gl.viewport(0, 0, R.Vw, R.Vh);
  gl.disable(gl.BLEND);
  const L = R.lights, LC = R.lightC; L.fill(0); LC.fill(0);
  env.lights.slice(0, NLIGHT).forEach((l, i) => { L[i * 4] = l[0]; L[i * 4 + 1] = l[1]; L[i * 4 + 2] = l[2]; L[i * 4 + 3] = l[3]; LC[i * 3] = l[4]; LC[i * 3 + 1] = l[5]; LC[i * 3 + 2] = l[6]; });
  let u = fullTri(R.scene);
  gl.uniform2f(u.uRes, R.Vw, R.Vh); gl.uniform2f(u.uCam, env.cam[0], env.cam[1]); gl.uniform1f(u.uT, env.t);
  gl.uniform1f(u.uAur, env.aur); gl.uniform1f(u.uStorm, env.storm); gl.uniform1f(u.uWorld, WORLD);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.snowTex); gl.uniform1i(u.uSnow, 1); gl.activeTexture(gl.TEXTURE0);
  setLights(u, env);
  gl.drawArrays(gl.TRIANGLES, 0, 3); R.draws++;
  if (BATCH.n) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(R.spr.p); u = R.spr.u;
    gl.uniform2f(u.uRes, R.Vw, R.Vh); gl.uniform2f(u.uAtlas, ATL.W, ATL.H);
    setLights(u, { amb: env.samb });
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
  gl.uniform1f(u.uCold, env.cold); gl.uniform1f(u.uDim, env.dim); gl.uniform2f(u.uRes, R.Vw, R.Vh);
  gl.drawArrays(gl.TRIANGLES, 0, 3); R.draws++;
}
