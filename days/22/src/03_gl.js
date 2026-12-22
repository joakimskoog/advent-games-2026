// =====================================================================================
//  Renderer: raw WebGL (GLSL ES 1.00, so WebGL1 and WebGL2 both work), our own (the Day 21 engine, turned to face the
//  counter). The scene is drawn into a small framebuffer (the view's art pixels), then scaled up by a whole number of
//  device pixels with no smoothing, so every game pixel is a crisp square. Three programs, three draw calls a frame:
//   SCENE  everything flat, anchored to the stall: the evening sky (stars, a last glow of dusk low down), the snow on
//          the square, the stall's plank walls beside the opening and its plank floor, lit by the hour's ambient light
//          and up to 12 point lights, posterised with a 4x4 ordered dither so the pools of light fall off in bands.
//   SPRITE one batched draw: every sprite, glow, particle and glyph comes from one atlas that art.js paints in code at
//          boot. Sprites are lit per pixel by the same lights; emissive ones (bulbs, windows, sparks, text) ignore the
//          light. Per vertex: tint, white flash, emissive, additive.
//   BLIT   framebuffer to screen: whole-pixel upscale, a soft vignette, a fade, a flash.
// =====================================================================================
const QMAX = 9000, NLIGHT = 12;
const R = { gl: null, cv: null, Vw: 320, Vh: 200, dps: 4, dpr: 1, cssW: 1, cssH: 1, ox: 0, oy: 0, px: 1, draws: 0, quads: 0, fbo: null, fboTex: null, tex: null, side: true, coreX: 0, coreY: 0 };
const PREC = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
// the light at a pixel: the ambient plus each light's pool, a smooth disc that ends at its radius
const LIGHT_GLSL = `uniform vec3 uAmb; uniform vec4 uL[${NLIGHT}]; uniform vec3 uLC[${NLIGHT}];
vec3 pools(vec2 q) {
  vec3 L = vec3(0.0);
  for (int i = 0; i < ${NLIGHT}; i++) {
    vec4 l = uL[i];
    if (l.w > 0.001) { float k = clamp(1.0 - length(q - l.xy) / l.z, 0.0, 1.0); L += uLC[i] * l.w * k * k * (3.0 - 2.0 * k); }
  }
  return L;
}
vec3 lightAt(vec2 q) { return uAmb + pools(q); }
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
// world px: the horizon (where the square's snow meets the sky), the counter's foot (the floor starts), the opening's posts
const FS_SCENE = PREC + LIGHT_GLSL + `
uniform vec2 uRes, uCam; uniform float uT, uDusk, uHor, uFloor, uPostL, uPostR; uniform vec3 uAmbIn;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 p = floor(gl_FragCoord.xy);
  vec2 s = vec2(p.x + 0.5, uRes.y - p.y - 0.5), w = floor(s + uCam);
  vec3 c;
  if (w.y >= uFloor) {
    // the stall's floor: worn boards running across, seams staggered row to row, a darker gap between boards
    float row = floor((w.y - uFloor) / 7.0), y = mod(w.y - uFloor, 7.0);
    float off = h(vec2(row, 3.0)) * 60.0, seam = mod(w.x + off, 52.0);
    float shade = 0.86 + 0.14 * h(vec2(row, floor((w.x + off) / 52.0)));
    c = vec3(0.42, 0.27, 0.16) * shade * (0.94 + 0.08 * vn(vec2(w.x / 9.0, w.y * 1.7)));
    if (y < 1.0 || seam < 1.0) c *= 0.55; else if (y < 2.0) c *= 1.1;
    c *= uAmbIn + pools(s);
  } else if (w.x < uPostL || w.x >= uPostR) {
    // the stall's walls beside the opening: upright boards
    float bx = mod(w.x, 9.0), col = floor(w.x / 9.0);
    c = vec3(0.36, 0.22, 0.13) * (0.85 + 0.15 * h(vec2(col, 1.0))) * (0.93 + 0.1 * vn(vec2(w.x * 1.3, w.y / 11.0)));
    if (bx < 1.0) c *= 0.5; else if (bx < 2.0) c *= 1.12;
    c *= uAmbIn + pools(s);
  } else if (w.y >= uHor) {
    // the square: trodden snow, bluer far off, with lamplight on it
    float d = vn(w / 17.0) * 0.6 + vn(w / 5.0 + 3.1) * 0.4;
    c = mix(vec3(0.62, 0.68, 0.86), vec3(0.8, 0.84, 0.96), smoothstep(0.3, 0.8, d));
    c *= mix(0.8, 1.0, clamp((w.y - uHor) / 20.0, 0.0, 1.0));
    c *= lightAt(s);
  } else {
    // the sky: deep blue overhead, a last violet glow of dusk low down (fading through the evening), stars that twinkle
    float k = clamp((uHor - w.y) / 160.0, 0.0, 1.0);
    c = mix(vec3(0.2, 0.2, 0.42) + vec3(0.18, 0.08, 0.12) * uDusk, vec3(0.04, 0.05, 0.16), pow(k, 0.7));
    float st = h(floor(w / 2.0) + 7.7);
    if (st > 0.992 && k > 0.25) c += vec3(0.55, 0.55, 0.62) * (0.5 + 0.5 * sin(uT * 2.0 + st * 400.0)) * (1.0 - uDusk * 0.6);
  }
  c = floor(c * 24.0 + bayer(p) * 0.999) / 24.0;
  gl_FragColor = vec4(c, 1.0);
}`;
const FS_BLIT = PREC + `
uniform sampler2D uT; uniform float uFlash, uDim; uniform vec3 uTint; uniform vec2 uRes; varying vec2 vUV;
void main() {
  vec3 c = texture2D(uT, vUV).rgb * uTint;
  vec2 q = vUV - 0.5; q.x *= uRes.x / uRes.y;
  c *= 1.0 - dot(q, q) * 0.35;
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
// the safe area (notches, home bar) in CSS pixels, read from a probe padded with env(safe-area-inset-*)
function safeInsets() {
  const s = getComputedStyle($('safe'));
  return { t: parseFloat(s.paddingTop) || 0, r: parseFloat(s.paddingRight) || 0, b: parseFloat(s.paddingBottom) || 0, l: parseFloat(s.paddingLeft) || 0 };
}
// whole-number scaling. The stall's core (CW x CH, plus a little room for the order bubbles above it) must always fit.
// Side layout: the HUD in the plank walls beside the stall's opening (landscape, desktop). Stack layout (portrait):
// the HUD above, over the sky, and the buttons below the floor.
const SIDE_MIN = 118, HUD_TOP = 62, BTN_ZONE = 66;   // CSS px
function resize() {
  const gl = R.gl, dpr = R.dpr = window.devicePixelRatio || 1, cw = window.innerWidth, ch = window.innerHeight;
  const dw = Math.max(1, Math.round(cw * dpr)), dh = Math.max(1, Math.round(ch * dpr));
  const ins = R.ins = safeInsets(), needH = CH + 8;
  let dps = Math.max(1, Math.floor(Math.min(dw / CW, (dh - (ins.t + ins.b) * dpr) / needH)));
  R.side = (cw - CW * dps / dpr) / 2 >= SIDE_MIN + Math.max(ins.l, ins.r);
  if (!R.side) dps = Math.max(1, Math.floor(Math.min(dw / (CW + 4), (dh - (HUD_TOP + BTN_ZONE + ins.t + ins.b) * dpr) / needH)));
  R.dps = dps;
  R.Vw = Math.ceil(dw / R.dps); R.Vh = Math.ceil(dh / R.dps);
  R.cv.width = R.Vw * R.dps; R.cv.height = R.Vh * R.dps;
  R.cssW = R.cv.width / dpr; R.cssH = R.cv.height / dpr;
  R.cv.style.width = R.cssW + 'px'; R.cv.style.height = R.cssH + 'px';
  R.ox = 0; R.oy = 0; R.cv.style.left = '0px'; R.cv.style.top = '0px';
  R.px = R.dps / dpr;                     // CSS pixels per game pixel
  // where the core sits on screen (view px)
  R.coreX = Math.round((R.Vw - CW) / 2);
  if (R.side) R.coreY = Math.round(ins.t / R.px + (R.Vh - ins.t / R.px - ins.b / R.px - CH) / 2 + 3);
  else R.coreY = Math.round(R.Vh - CH - (BTN_ZONE + ins.b) / R.px);
  R.coreY = Math.max(R.coreY, 6);
  document.body.classList.toggle('side', R.side); document.body.classList.toggle('stack', !R.side);
  document.body.style.setProperty('--core-top', (R.coreY * R.px) + 'px');
  document.body.style.setProperty('--core-bot', (R.cssH - (R.coreY + CH) * R.px) + 'px');
  document.body.style.setProperty('--core-l', (R.coreX * R.px) + 'px');
  document.body.style.setProperty('--px', R.px + 'px');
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
function setLights(u, amb) { const gl = R.gl; gl.uniform3f(u.uAmb, amb[0], amb[1], amb[2]); gl.uniform4fv(u.uL, R.lights); gl.uniform3fv(u.uLC, R.lightC); }
// one frame: the flat scene into the framebuffer, then the sprite batch over it, then the upscale to the screen.
// env.lights: up to NLIGHT of [x, y, radius, intensity, r, g, b] in view pixels
function renderFrame(env) {
  const gl = R.gl; R.draws = 0; R.quads = BATCH.n;
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.fbo); gl.viewport(0, 0, R.Vw, R.Vh);
  gl.disable(gl.BLEND);
  const L = R.lights, LC = R.lightC; L.fill(0); LC.fill(0);
  env.lights.slice(0, NLIGHT).forEach((l, i) => { L[i * 4] = l[0]; L[i * 4 + 1] = l[1]; L[i * 4 + 2] = l[2]; L[i * 4 + 3] = l[3]; LC[i * 3] = l[4]; LC[i * 3 + 1] = l[5]; LC[i * 3 + 2] = l[6]; });
  let u = fullTri(R.scene);
  gl.uniform2f(u.uRes, R.Vw, R.Vh); gl.uniform2f(u.uCam, env.cam[0], env.cam[1]); gl.uniform1f(u.uT, env.t);
  gl.uniform1f(u.uDusk, env.dusk); gl.uniform1f(u.uHor, HORIZON); gl.uniform1f(u.uFloor, FLOOR_Y); gl.uniform1f(u.uPostL, POST_L); gl.uniform1f(u.uPostR, POST_R);
  gl.uniform3f(u.uAmbIn, env.ambIn[0], env.ambIn[1], env.ambIn[2]);
  setLights(u, env.amb);
  gl.drawArrays(gl.TRIANGLES, 0, 3); R.draws++;
  if (BATCH.n) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(R.spr.p); u = R.spr.u;
    gl.uniform2f(u.uRes, R.Vw, R.Vh); gl.uniform2f(u.uAtlas, ATL.W, ATL.H);
    setLights(u, env.samb);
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
  gl.uniform1f(u.uDim, env.dim); gl.uniform2f(u.uRes, R.Vw, R.Vh);
  gl.drawArrays(gl.TRIANGLES, 0, 3); R.draws++;
}
