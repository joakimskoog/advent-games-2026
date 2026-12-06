// Raw WebGL engine: a sprite batcher drawing into a low-resolution "art" framebuffer, a procedural
// background shader, and a post chain (emissive bloom + integer-scale nearest upscale + vignette).
// The art framebuffer's alpha channel is the emissive mask: normal sprites erase it, additive glows add to it.
const canvas = $('gl');
const gl = canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
if (!gl) throw new Error('WebGL is not available on this device.');

const GX = { fw: 1, fh: 1, scale: 1, ox: 0, oy: 0, dpr: 1, cw: 1, ch: 1, shakeX: 0, shakeY: 0, bloom: 1, frame: { drawCalls: 0, quads: 0 } };

function compile(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
  return s;
}
function program(vs, fs, attrs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
  attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
  const cache = {};
  return { p, u: n => n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n)) };
}

const FS_HEAD = 'precision mediump float;\n';
const VS_FULL = 'attribute vec2 aPos; varying vec2 vUV; void main(){ vUV = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }';
const P_SPRITE = program(
  `attribute vec2 aPos; attribute vec2 aUV; attribute vec4 aCol; uniform vec2 uRes; uniform vec2 uOff; varying vec2 vUV; varying vec4 vCol;
   void main(){ vUV = aUV; vCol = aCol; vec2 p = (aPos + uOff) / uRes; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.); }`,
  FS_HEAD + 'uniform sampler2D uTex; varying vec2 vUV; varying vec4 vCol; void main(){ gl_FragColor = texture2D(uTex, vUV) * vCol; }',
  ['aPos', 'aUV', 'aCol']);
// Wooden workshop wall: planks, grain, seams, a warm light pool behind the board, two flickering candles and the lit tree; dithered to a pixel palette.
const P_BG = program(VS_FULL, FS_HEAD + `
  uniform vec2 uRes; uniform vec2 uC; uniform vec2 uL1; uniform vec2 uL2; uniform float uF1; uniform float uF2; uniform float uWarm; uniform vec2 uL3; uniform float uF3;
  float h(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  void main(){
    vec2 p = floor(gl_FragCoord.xy); vec2 q = vec2(p.x, uRes.y - 1. - p.y);
    float pw = 22.; float pi = floor((q.x + 7.) / pw); float px = mod(q.x + 7., pw);
    vec3 wood = mix(vec3(.24, .12, .07), vec3(.31, .16, .09), h(pi));
    float off = h(pi + 3.1) * 90.;
    float grain = sin((q.y + off) * .31 + sin((q.y + off) * .045 + pi) * 3.2) * .5 + .5;
    wood *= .86 + .2 * grain;
    if (px < 1.) wood *= .45; else if (px < 2.) wood *= 1.15;
    float jt = mod(q.y + off * 2., 140.); if (jt < 1.) wood *= .55;
    float dim = max(uRes.x, uRes.y);
    float pool = 1. - smoothstep(0., .62, length((q - uC) / vec2(1.15, 1.)) / dim);
    float l1 = uF1 * (1. - smoothstep(0., .34, length(q - uL1) / dim));
    float l2 = uF2 * (1. - smoothstep(0., .34, length(q - uL2) / dim));
    float l3 = uF3 * (1. - smoothstep(0., .3, length(q - uL3) / dim));
    float light = pool * .85 * uWarm + l1 + l2 + l3 * .8;
    vec3 c = wood * (.28 + 1.05 * light) + vec3(.09, .04, .01) * (l1 + l2) + vec3(.07, .03, .05) * l3;
    float b = mod(p.x + p.y * 2., 4.) / 4. - .4;
    c = floor(c * 26. + b) / 26.;
    gl_FragColor = vec4(c, 0.);
  }`, ['aPos']);
const P_BRIGHT = program(VS_FULL, FS_HEAD + 'uniform sampler2D uTex; varying vec2 vUV; void main(){ vec4 c = texture2D(uTex, vUV); gl_FragColor = vec4(c.rgb * c.a, 1.); }', ['aPos']);
const P_BLUR = program(VS_FULL, FS_HEAD + `uniform sampler2D uTex; uniform vec2 uDir; varying vec2 vUV;
  void main(){ vec3 s = texture2D(uTex, vUV).rgb * .2270;
    s += (texture2D(uTex, vUV + uDir * 1.385).rgb + texture2D(uTex, vUV - uDir * 1.385).rgb) * .3162;
    s += (texture2D(uTex, vUV + uDir * 3.231).rgb + texture2D(uTex, vUV - uDir * 3.231).rgb) * .0703;
    gl_FragColor = vec4(s, 1.); }`, ['aPos']);
const P_FINAL = program(VS_FULL, FS_HEAD + `uniform sampler2D uScene; uniform sampler2D uBloom; uniform float uBloomK; uniform float uFlash; varying vec2 vUV;
  void main(){ vec3 c = texture2D(uScene, vUV).rgb + texture2D(uBloom, vUV).rgb * uBloomK + vec3(1., .85, .6) * uFlash;
    vec2 d = vUV - .5; c *= 1. - dot(d, d) * .9;
    c = mix(c, c * vec3(1.06, .98, .9), .5);
    gl_FragColor = vec4(c, 1.); }`, ['aPos']);

const fullBuf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, fullBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

function makeTex(w, h, data, linear) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  const f = linear ? gl.LINEAR : gl.NEAREST;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  t.w = w; t.h = h;
  return t;
}
function makeTarget(w, h, linear) {
  const tex = makeTex(w, h, null, linear), fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fb, w, h };
}
function freeTarget(t) { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } }
let RT = null, BA = null, BB = null;

// ---- sprite batch
const MAXQ = 4000, FLOATS = 8;
const vdata = new Float32Array(MAXQ * 4 * FLOATS);
const vbuf = gl.createBuffer(), ibuf = gl.createBuffer();
{
  const idx = new Uint16Array(MAXQ * 6);
  for (let i = 0; i < MAXQ; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbuf); gl.bufferData(gl.ARRAY_BUFFER, vdata.byteLength, gl.DYNAMIC_DRAW);
}
let nq = 0, curTex = null, curAdd = false;
function flush() {
  if (!nq) return;
  gl.useProgram(P_SPRITE.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vdata.subarray(0, nq * 4 * FLOATS));
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
  gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 8); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
  gl.uniform2f(P_SPRITE.u('uRes'), GX.fw, GX.fh); gl.uniform2f(P_SPRITE.u('uOff'), GX.shakeX, GX.shakeY);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, curTex); gl.uniform1i(P_SPRITE.u('uTex'), 0);
  gl.enable(gl.BLEND);
  if (curAdd) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
  else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
  gl.drawElements(gl.TRIANGLES, nq * 6, gl.UNSIGNED_SHORT, 0);
  GX.frame.drawCalls++; GX.frame.quads += nq; nq = 0;
}
// Draws a w x h quad with its top-left at (x, y) in art pixels, sampling texture rect (u0,v0)-(u1,v1) in texels.
function quad(tex, add, x, y, w, h, u0, v0, u1, v1, r, g, b, a) {
  if (tex !== curTex || add !== curAdd || nq >= MAXQ) { flush(); curTex = tex; curAdd = add; }
  const iw = 1 / tex.w, ih = 1 / tex.h; u0 *= iw; u1 *= iw; v0 *= ih; v1 *= ih;
  let o = nq * 4 * FLOATS; const d = vdata;
  d[o++] = x; d[o++] = y; d[o++] = u0; d[o++] = v0; d[o++] = r; d[o++] = g; d[o++] = b; d[o++] = a;
  d[o++] = x + w; d[o++] = y; d[o++] = u1; d[o++] = v0; d[o++] = r; d[o++] = g; d[o++] = b; d[o++] = a;
  d[o++] = x + w; d[o++] = y + h; d[o++] = u1; d[o++] = v1; d[o++] = r; d[o++] = g; d[o++] = b; d[o++] = a;
  d[o++] = x; d[o++] = y + h; d[o++] = u0; d[o++] = v1; d[o++] = r; d[o++] = g; d[o++] = b; d[o++] = a;
  nq++;
}

function fullscreen(prog) {
  gl.useProgram(prog.p); gl.bindBuffer(gl.ARRAY_BUFFER, fullBuf);
  gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3); GX.frame.drawCalls++;
}

// Picks the scene (a list of [w, h] in art pixels) that allows the largest integer scale, sizes every target
// and returns the chosen index. Ties go to the first scene on wide screens and the second on tall ones.
function resizeGX(scenes) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3), cssW = window.innerWidth, cssH = window.innerHeight;
  const cw = Math.max(1, Math.round(cssW * dpr)), ch = Math.max(1, Math.round(cssH * dpr));
  const fit = s => Math.max(1, Math.floor(Math.min(cw / s[0], ch / s[1])));
  let pick = cw >= ch || scenes.length < 2 ? 0 : 1;
  scenes.forEach((s, i) => { if (fit(s) > fit(scenes[pick])) pick = i; });
  const scale = fit(scenes[pick]), fw = Math.ceil(cw / scale), fh = Math.ceil(ch / scale);
  canvas.width = cw; canvas.height = ch;
  Object.assign(GX, { dpr, cw, ch, scale, fw, fh, ox: Math.floor((cw - fw * scale) / 2), oy: Math.floor((ch - fh * scale) / 2) });
  if (!RT || RT.w !== fw || RT.h !== fh) {
    freeTarget(RT); freeTarget(BA); freeTarget(BB);
    RT = makeTarget(fw, fh, false);
    BA = makeTarget(Math.ceil(fw / 2), Math.ceil(fh / 2), true); BB = makeTarget(BA.w, BA.h, true);
  }
  return pick;
}
// Art pixel -> CSS pixel, for placing HTML (HUD, toast) over the canvas.
const artToCss = (x, y) => [(GX.ox + x * GX.scale) / GX.dpr, (GX.oy + y * GX.scale) / GX.dpr];

function beginFrame(bg) {
  GX.frame.drawCalls = 0; GX.frame.quads = 0;
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fb); gl.viewport(0, 0, RT.w, RT.h);
  gl.disable(gl.BLEND);
  const P = P_BG; gl.useProgram(P.p);
  gl.uniform2f(P.u('uRes'), RT.w, RT.h); gl.uniform2f(P.u('uC'), bg.cx, bg.cy);
  gl.uniform2f(P.u('uL1'), bg.l1x, bg.l1y); gl.uniform2f(P.u('uL2'), bg.l2x, bg.l2y);
  gl.uniform1f(P.u('uF1'), bg.f1); gl.uniform1f(P.u('uF2'), bg.f2); gl.uniform1f(P.u('uWarm'), bg.warm);
  gl.uniform2f(P.u('uL3'), bg.l3x, bg.l3y); gl.uniform1f(P.u('uF3'), bg.f3);
  fullscreen(P);
}
function endFrame(flash) {
  flush();
  gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, BA.fb); gl.viewport(0, 0, BA.w, BA.h);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RT.tex);
  gl.useProgram(P_BRIGHT.p); gl.uniform1i(P_BRIGHT.u('uTex'), 0); fullscreen(P_BRIGHT);
  gl.useProgram(P_BLUR.p); gl.uniform1i(P_BLUR.u('uTex'), 0);
  for (let i = 0; i < 2; i++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, BB.fb); gl.bindTexture(gl.TEXTURE_2D, BA.tex);
    gl.uniform2f(P_BLUR.u('uDir'), (1 + i) / BA.w, 0); fullscreen(P_BLUR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, BA.fb); gl.bindTexture(gl.TEXTURE_2D, BB.tex);
    gl.uniform2f(P_BLUR.u('uDir'), 0, (1 + i) / BA.h); fullscreen(P_BLUR);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(GX.ox, GX.ch - GX.oy - GX.fh * GX.scale, GX.fw * GX.scale, GX.fh * GX.scale);
  gl.useProgram(P_FINAL.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RT.tex); gl.uniform1i(P_FINAL.u('uScene'), 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, BA.tex); gl.uniform1i(P_FINAL.u('uBloom'), 1);
  gl.uniform1f(P_FINAL.u('uBloomK'), 1.6 * GX.bloom); gl.uniform1f(P_FINAL.u('uFlash'), flash || 0);
  fullscreen(P_FINAL);
  gl.activeTexture(gl.TEXTURE0);
}
