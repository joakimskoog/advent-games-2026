// =====================================================================================
//  Renderer: raw WebGL2, a painted winter night. Passes: moon shadows; the world mirrored in the fjord (half size);
//  the world itself in HDR; bloom; the grade. Colours are painted in sRGB and lit in linear light.
//  Vertex: pos3 nrm3 rgb+e glow2 ext2. glow: which house's warm light falls here and how strongly (follows LIT).
//  ext.y: 0..19 a house or tree band (its lamps follow LIT); +100 glows until it is lit;
//  400+i: stands up by house i when it is lit. e: 0..2 warm glass, above 2 a lamp in its own colour, -1 its own light,
//  -2 its own light that also shows through fog.
// =====================================================================================
const STRIDE = 14, SSTRIDE = 10, SHADOW_N = 2048, SHADOW_HALF = 105, WATER = .4;
const LIT = new Float32Array(24), HOP = new Float32Array(24), PU = new Float32Array(16), POOL = new Float32Array(16), HC = new Float32Array(32);
const R = { gl: null, cv: null, W: 1, H: 1, dpr: 1, scale: 1, aspect: 1, fovY: 1, draws: 0, tris: 0, pop: 99, t: 0,
  vp: M4.make(), view: M4.make(), proj: M4.make(), inv: new Float32Array(16), svp: M4.make(), sview: M4.make(), sproj: M4.make(), mvp: M4.make(),
  eye: [0, 0, 0], fwd: [0, 0, 1], right: [-1, 0, 0], up: [0, 1, 0], stat: [], shadowOn: true, nose: [0, 0, 0], noseA: 0, lamp: [0, 0, 0], aur: .3, inst: [], instN: 0, sprMark: 0 };

const GLSL_FOLD = `
uniform float uTime; uniform float uLit[24]; uniform float uHop[24]; uniform float uPu[16]; uniform mat4 uModel;
vec3 fold(vec3 p, vec2 e) {
  p = (uModel * vec4(p, 1.0)).xyz;
  if (e.y >= 399.5) { float k = uPu[int(e.y - 399.5)]; p.y = k < 0.01 ? -20.0 : e.x + (p.y - e.x) * k; }
  else if (e.y > -0.5 && e.y < 199.0) p.y = e.x + (p.y - e.x) * (1.0 + uHop[int(mod(e.y, 100.0) + 0.5)]);
  return p;
}`;
const GLSL_NOISE = `
float hh(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
// value noise with its slope
vec3 vnd(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = hh(i), b = hh(i + vec2(1, 0)), c = hh(i + vec2(0, 1)), d = hh(i + vec2(1, 1));
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }`;
// the air: one colour for the far end of every ray, so land, water and sky melt into each other
const GLSL_AIR = `
uniform vec3 uEye, uTop, uHor, uFog, uMoon, uSun, uSunGlow; uniform float uFogD, uMoonA, uDawn, uMist, uAirT, uAurL;
// the shadows of slow clouds: 0 in shadow, 1 in the open
float cloudAt(vec2 p) { vec2 q = p * 0.0085 + vec2(uAirT * 0.010, uAirT * 0.006); return smoothstep(0.36, 0.60, vn(q) * 0.72 + vn(q * 2.7 + 5.0) * 0.28); }
vec3 airGlow(vec3 d) { float m = max(dot(d, uMoon), 0.0), s = max(dot(d, uSun), 0.0);
  return vec3(0.42, 0.56, 0.95) * uMoonA * (pow(m, 5.0) * 0.10 + pow(m, 40.0) * 0.16) + uSunGlow * (pow(s, 4.0) * 0.45 + pow(s, 24.0) * 0.8); }
vec3 airCol(vec3 d) { float y = max(d.y, 0.0); vec3 c = mix(uHor, uTop, 1.0 - exp(-3.4 * y)); return mix(c, uFog, exp(-13.0 * y)) + airGlow(d); }
// how much of a thing at p is lost in the air: distance, and the mist that lies low over the fjord
float airLoss(vec3 p, float d) { float k = exp(-pow(d * uFogD, 1.5)), dy = uEye.y - p.y, H = 6.5; vec2 mq = p.xz * 0.013 + vec2(uAirT * 0.012, -uAirT * 0.007); float dens = 0.25 + 1.9 * smoothstep(0.30, 0.78, vn(mq) * 0.68 + vn(mq * 2.9) * 0.32);
  float a = exp(-max(p.y, 0.0) / H), b = exp(-max(uEye.y, 0.0) / H), m = abs(dy) < 0.5 ? a : H * (a - b) / dy; return 1.0 - k * exp(-uMist * dens * d * clamp(m, 0.0, 1.0)); }
vec3 airLit(vec3 c, vec3 p, vec3 lit) { vec3 v = p - uEye; float d = length(v); v /= d; return mix(c, airCol(vec3(v.x, max(v.y, 0.0) * 0.6, v.z)) * 0.92 + lit, airLoss(p, d)); }
vec3 air(vec3 c, vec3 p) { return airLit(c, p, vec3(0.0)); }`;
const VS_DEPTH = `#version 300 es
precision highp float;
in vec3 aPos; in vec2 aExt; uniform mat4 uVP;${GLSL_FOLD}
void main() { gl_Position = uVP * vec4(fold(aPos, aExt), 1.0); }`;
const FS_DEPTH = `#version 300 es
precision mediump float; void main() {}`;
const VS_MESH = `#version 300 es
precision highp float;
in vec3 aPos; in vec3 aNrm; in vec4 aCol; in vec2 aUV; in vec2 aExt;
uniform mat4 uVP; uniform vec4 uTint;${GLSL_FOLD}
out vec3 vPos; out vec3 vNrm; out vec4 vCol; out vec2 vG; out float vAO;
void main() {
  vAO = aExt.y < -0.5 && aExt.x > -900.0 ? clamp(aExt.x, 0.0, 1.0) : 1.0;                  // how open to the sky a corner is, worked out when the world is built
  vec3 p = fold(aPos, aExt); vPos = p; vNrm = mat3(uModel) * aNrm; vCol = vec4(aCol.rgb * uTint.rgb, aCol.a + uTint.a);
  float l = 1.0; if (aExt.y > -0.5 && aExt.y < 199.0) { l = uLit[int(mod(aExt.y, 100.0) + 0.5)]; if (aExt.y > 99.0) l = 1.0 - l; }
  vG = vec2(aUV.y > 0.0 ? uLit[int(aUV.x + 0.5)] * aUV.y : 0.0, l);
  gl_Position = uVP * vec4(p, 1.0);
}`;
const FS_MESH = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vPos; in vec3 vNrm; in vec4 vCol; in vec2 vG; in float vAO;
uniform vec3 uSunDir, uSunCol, uSky, uGround; uniform vec4 uNose, uLamp; uniform float uNoseA, uLampA, uClip;
uniform sampler2DShadow uShadow; uniform mat4 uSVP; uniform float uShOn, uShTex;
out vec4 o;${GLSL_NOISE}${GLSL_AIR}
const vec2 K[6] = vec2[6](vec2(-0.7, -0.3), vec2(0.4, -0.8), vec2(0.8, 0.35), vec2(-0.35, 0.75), vec2(-1.7, 0.9), vec2(1.5, 1.5));
float shadowF(vec3 p, vec3 n) {
  vec3 q = (uSVP * vec4(p + n * 0.22, 1.0)).xyz * 0.5 + 0.5; vec2 e = min(q.xy, 1.0 - q.xy);
  float edge = smoothstep(0.0, 0.12, min(e.x, e.y)) * uShOn; if (edge <= 0.0 || q.z >= 1.0) return 1.0;
  float s = 0.0; for (int i = 0; i < 6; i++) s += texture(uShadow, vec3(q.xy + K[i] * uShTex * 1.6, q.z - 0.0011));
  return mix(1.0, s / 6.0, edge);
}
void main() {
  if (vPos.y < uClip) discard;
  vec3 v = uEye - vPos; float dist = length(v); v /= dist;
  if (vCol.a < -0.5) { vec3 c = vCol.rgb; o = vec4(vCol.a < -1.5 ? mix(c, air(c, vPos), 0.12) : air(c, vPos), 1.0); return; }
  vec3 n = normalize(vNrm); vec3 gn = cross(dFdx(vPos), dFdy(vPos)); if (dot(n, gn) * dot(gn, v) < 0.0) n = -n;
  vec3 alb = vCol.rgb * vCol.rgb; float snow = smoothstep(0.60, 0.80, min(vCol.r, vCol.g)) * step(abs(vCol.a), 0.01), near = 1.0 - smoothstep(30.0, 130.0, dist);
  // drifts and brush strokes, fading out before they get smaller than a pixel
  vec2 wp = vec2(vPos.x * 0.86 + vPos.z * 0.51, vPos.z * 0.86 - vPos.x * 0.51);                 // the way the wind has combed the snow
  vec3 w1 = vnd(wp * vec2(0.09, 0.30) + vPos.y * 0.1), w2 = vnd(wp * vec2(0.42, 1.55) + 9.0 + w1.x * 2.0);
  { vec2 a1 = w1.yz * vec2(0.10, 0.26), a2 = w2.yz * vec2(0.05, 0.13) * near, a = (a1 + a2) * snow; n = normalize(n - vec3(a.x * 0.86 - a.y * 0.51, 0.0, a.x * 0.51 + a.y * 0.86)); }
  alb *= 0.90 + 0.20 * w1.x + (w2.x - 0.5) * 0.14 * near;
  float cl = mix(0.14, 1.0, cloudAt(vPos.xz + vPos.y * 0.7)), nd = dot(n, uSunDir), sh = (nd > -0.2 ? shadowF(vPos, n) : 1.0) * mix(cl, 1.0, uDawn * 0.6), ao = vAO * vAO, wrap = max((nd + 0.22 * snow) / (1.0 + 0.22 * snow), 0.0);
  vec3 L = mix(uGround, uSky, n.y * 0.5 + 0.5) * mix(0.16, 1.0, ao) + uSunCol * wrap * sh * mix(0.55, 1.0, vAO);
  // the northern lights fall on the snow in slow sweeps of green and violet, with dark between them
  if (uAurL > 0.01) { vec2 aq = vPos.xz * vec2(0.026, 0.011) + vec2(uAirT * 0.050, uAirT * 0.021); float a1 = smoothstep(0.50, 0.92, vn(aq)), a2 = smoothstep(0.50, 0.84, vn(aq * 1.25 + vec2(17.0 - uAirT * 0.03, 4.0)));
    L += (vec3(0.030, 0.17, 0.115) * a1 + vec3(0.13, 0.055, 0.24) * a2) * uAurL * (0.30 + 0.70 * max(n.y, 0.0)) * mix(0.25, 1.0, ao); }
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); L += (uSky * 0.9 + uSunCol * 0.30 * max(dot(-v, uSunDir) * 0.6 + 0.4, 0.0)) * rim * (0.45 + 0.55 * n.y) * 0.9 * ao;
  L += vec3(1.0, 0.40, 0.105) * (vG.x * vG.x * 1.25 + vG.x * 0.22) * mix(0.45, 1.0, vAO);                                                      // the light of a house
  vec3 ll = uLamp.xyz - vPos; float ld = length(ll), la = 1.0 - clamp(ld / uLamp.w, 0.0, 1.0); L += vec3(1.0, 0.55, 0.22) * uLampA * la * la * (0.35 + 0.65 * max(dot(n, ll / ld), 0.0));   // the sleigh's lantern
  float nz = uNoseA * (1.0 - smoothstep(0.0, uNose.w, length(vPos - uNose.xyz))); L += vec3(1.0, 0.36, 0.20) * nz * 0.28;
  vec3 c = alb * L;
  if (snow > 0.0 && near > 0.0) { vec2 g = vPos.xz * 5.0; float s = hh(floor(g)), tw = hh(floor(g) + floor(v.xz * 24.0)); c += (uSunCol * sh + vec3(1.0, 0.5, 0.2) * vG.x) * step(0.982, s) * step(0.72, tw) * smoothstep(0.36, 0.0, length(fract(g) - 0.5)) * near * near * snow * 1.7; }
  float e = vCol.a;
  if (e > 2.0) c = mix(alb * 0.35 + c * 0.3, vCol.rgb * vCol.rgb * (e - 2.0) * 2.6 + 0.05, vG.y);
  else if (e > 0.0) c = mix(c * 0.5 + airCol(reflect(-v, n)) * 0.25, vec3(1.0, 0.50, 0.16) * e * 1.9, vG.y);
  o = vec4(airLit(c, vPos, vec3(0.62, 0.26, 0.075) * vG.x), 1.0);                             // the mist round a lit house is gold
}`;
const VS_SPR = `#version 300 es
precision highp float;
in vec3 aPos; in vec2 aUV; in vec4 aCol; in float aShape;
uniform mat4 uVP; uniform vec3 uEye; uniform float uFogD;
out vec2 vUV; out vec4 vCol; flat out int vShape; out float vFog;
void main() { float far = step(9.5, aShape); gl_Position = uVP * vec4(aPos, 1.0); vUV = aUV; vCol = aCol; vShape = int(aShape - far * 10.0 + 0.5); vFog = exp(-pow(length(aPos - uEye) * uFogD * (1.0 - 0.9 * far), 1.5)); }`;
const FS_SPR = `#version 300 es
precision highp float;
in vec2 vUV; in vec4 vCol; flat in int vShape; in float vFog;
uniform vec3 uFog; uniform float uTime;
out vec4 o;${GLSL_NOISE}
void main() {
  vec2 p = vUV; float r2 = dot(p, p), r = sqrt(r2), a = 0.0;
  if (vShape == 0) { a = max(exp(-r2 * 4.2) - 0.015, 0.0) * 0.6 + max(exp(-r2 * 34.0), 0.0) * 0.4; }
  else if (vShape == 1) a = smoothstep(1.0, 0.25, r);
  else if (vShape == 2) a = exp(-pow((r - 0.8) * 11.0, 2.0));
  else if (vShape == 3) a = max(max(exp(-abs(p.x) * 16.0) * (1.0 - abs(p.y)), exp(-abs(p.y) * 16.0) * (1.0 - abs(p.x))), exp(-r2 * 9.0)) * step(r2, 1.0);
  else if (vShape == 4) a = max(exp(-r2 * 3.4) - 0.034, 0.0) * (0.55 + 0.75 * vn(p * 2.2 + vCol.a * 40.0));
  else if (vShape == 5) a = 1.0;
  else if (vShape == 6) a = exp(-p.y * p.y * 10.0) * (1.0 - p.x * p.x);
  else if (vShape == 7) a = max(exp(-r2 * 3.0) - 0.05, 0.0) * smoothstep(-0.80, 0.05, p.y) * smoothstep(0.15, 0.85, vn(p * vec2(2.4, 1.6) + vec2(uTime * 0.03, vCol.a * 90.0)) * 0.65 + vn(p * vec2(6.0, 3.5) - uTime * 0.04) * 0.35);
  else if (vShape == 8) { vec2 h = (p - vec2(-0.28, -0.50)) * mat2(0.94, 0.34, -0.34, 0.94) / vec2(0.40, 0.29); a = smoothstep(1.15, 0.8, length(h)); a = max(a, smoothstep(0.10, 0.05, abs(p.x - 0.06)) * step(-0.5, p.y) * step(p.y, 0.85)); a = max(a, smoothstep(0.16, 0.08, abs(p.y - 0.80 + (p.x - 0.06) * 0.75)) * step(0.04, p.x) * step(p.x, 0.55)); }   // a note
  else if (vShape == 9) { vec2 h = vec2(abs(p.x) * 1.15, p.y * 1.15 + 0.12); float d = h.y - sqrt(h.x) * 0.62; a = smoothstep(1.0, 0.82, h.x * h.x + d * d * 1.25 + 0.12); a = a * 0.75 + 0.25 * exp(-r2 * 3.0) * smoothstep(1.0, 0.7, r); }   // a heart
  vec4 c = vCol * a;
  if (vCol.a > 0.0) c.rgb = mix(uFog * c.a, c.rgb, vFog); else c.rgb *= vFog;
  o = c;
}`;
// ---- the northern lights: curtains hung in the sky. uv: metres along, 0..1 up
const VS_AUR = `#version 300 es
precision highp float;
in vec3 aPos; in vec4 aCol; in vec2 aUV; in vec2 aExt; uniform mat4 uVP; uniform float uAur, uTime; uniform vec3 uEye;
out vec2 vUV; out vec3 vCol; flat out float vK; out float vA; out float vD;
void main() { vUV = aUV; vCol = aCol.rgb * aCol.a; vK = aExt.x; vec3 p = aPos; int i = int(aExt.y + 0.5);
  vA = uAur;
  if (vK < 0.5) { float s = 16.0; p.xz += s * aUV.y * vec2(sin(aUV.x * 0.02 + uTime * 0.21), cos(aUV.x * 0.017 + uTime * 0.17)); }
  vD = length(p - uEye); gl_Position = uVP * vec4(p, 1.0); }`;
const FS_AUR = `#version 300 es
precision highp float;
in vec2 vUV; in vec3 vCol; flat in float vK; in float vA; in float vD; uniform float uTime; out vec4 o;${GLSL_NOISE}
void main() { float u = vUV.x, v = vUV.y, a; vec3 c;
  {
    float ray = vn(vec2(u * 0.11 + uTime * 0.22, uTime * 0.05)) * 0.6 + vn(vec2(u * 0.37 - uTime * 0.3, 3.0)) * 0.4, big = vn(vec2(u * 0.013 - uTime * 0.03, 7.0));
    a = smoothstep(0.0, 0.07, v - 0.05 * ray) * exp(-v * (3.9 - 2.2 * ray)) * (1.0 - smoothstep(0.75, 1.0, v)) * (0.25 + 1.0 * ray * ray) * smoothstep(0.12, 0.62, big);
    c = mix(vCol, vec3(0.42, 0.16, 0.85), smoothstep(0.08, 0.55, v)); c = mix(c, vec3(0.75, 1.0, 0.80), 0.35 * exp(-v * 16.0));
  }
  o = vec4(c * a * vA * smoothstep(3.0, 26.0, vD), 0.0); }`;
const VS_SKY = `#version 300 es
in vec2 aP; out vec2 vP;
void main() { vP = aP; gl_Position = vec4(aP, 0.9999, 1.0); }`;
const FS_SKY = `#version 300 es
precision highp float;
in vec2 vP; uniform mat4 uInv; uniform float uTime, uStars;
out vec4 o;${GLSL_NOISE}${GLSL_AIR}
float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 stars(vec3 d, float k, float keep) { vec3 p = d * k, i = floor(p), f = fract(p) - 0.5; float a = h3(i); if (a > keep) return vec3(0.0);
  vec3 q = (vec3(h3(i + 7.1), h3(i + 3.7), h3(i + 1.9)) - 0.5) * 0.5; float b = h3(i + 5.3), r = length(f - q); 
  return mix(vec3(0.70, 0.82, 1.0), vec3(1.0, 0.86, 0.68), step(0.75, h3(i + 9.7))) * exp(-r * r * 90.0) * (0.25 + 2.2 * b * b * b) * (0.75 + 0.25 * sin(uTime * (1.0 + 2.5 * b) + a * 900.0)); }
void main() {
  vec4 w = uInv * vec4(vP, 1.0, 1.0); vec3 d = normalize(w.xyz / w.w - uEye); vec3 c = airCol(d); float up = smoothstep(0.0, 0.22, d.y);
  if (uStars > 0.01 && d.y > 0.0) {
    vec3 ax = normalize(vec3(0.55, 0.42, -0.72)); float band = dot(d, ax), mw = exp(-band * band * 16.0), cl = vn(d.xz * 5.0 + d.y * 3.0) * 0.6 + vn(d.xz * 13.0 - d.y * 7.0) * 0.4;
    c += (vec3(0.055, 0.065, 0.13) * mw * cl * 1.5 + stars(d, 62.0, 0.20) * 1.5 + stars(d, 128.0, 0.10 + 0.32 * mw * cl) * 0.7) * uStars * up;
  }
  // high thin cloud, silvered near the moon and warmed at dawn
  if (d.y > 0.005) { vec2 q = d.xz / (d.y + 0.16); float n = vn(q * vec2(1.1, 1.9) + uTime * 0.012) * 0.55 + vn(q * vec2(2.7, 4.3) - uTime * 0.008) * 0.30 + vn(q * 9.0) * 0.15;
    float k = smoothstep(0.47, 0.86, n) * smoothstep(0.02, 0.16, d.y) * (0.30 + 0.45 * uDawn); vec3 cc = mix(uHor * 0.9, uTop * 1.5, 0.4) + airGlow(d) * 2.1 + uSunGlow * 0.16; c = mix(c, cc, k); }
  float m = acos(clamp(dot(d, uMoon), -1.0, 1.0)), R0 = 0.050;
  if (m < R0 * 1.03) { vec3 mr = normalize(cross(uMoon, vec3(0, 1, 0))), mu = cross(mr, uMoon); vec2 q = vec2(dot(d, mr), dot(d, mu)) / R0; float sea = smoothstep(0.42, 0.66, vn(q * 1.7 + 4.0) * 0.7 + vn(q * 4.4) * 0.3);
    vec3 mc = vec3(1.0, 0.95, 0.82) * (1.02 - 0.42 * sea) * (1.0 - 0.18 * dot(q, q)); c = mix(c, mc, smoothstep(R0 * 1.02, R0 * 0.97, m) * uMoonA); }
  float s = acos(clamp(dot(d, uSun), -1.0, 1.0)); c += uSunGlow * 5.0 * smoothstep(0.052, 0.042, s) * step(-0.02, d.y);
  o = vec4(c, 1.0);
}`;
// ---- the fjord: nearly a mirror. It shows the half-size picture of the world upside down, smeared a little by slow swells
const VS_WAT = `#version 300 es
precision highp float;
in vec2 aP; uniform mat4 uVP; out vec3 vPos;
void main() { vPos = vec3(aP.x, ${WATER.toFixed(2)}, aP.y); gl_Position = uVP * vec4(vPos, 1.0); }`;
const FS_WAT = `#version 300 es
precision highp float;
in vec3 vPos; uniform sampler2D uRefl; uniform vec2 uRes; uniform float uTime, uWind; out vec4 o;${GLSL_NOISE}${GLSL_AIR}
void main() {
  vec3 v = uEye - vPos; float d = length(v); v /= d; vec2 p = vPos.xz;
  float calm = 0.35 + 0.65 * smoothstep(0.35, 0.75, vn(p * 0.011 + uTime * 0.006)) + uWind;                          // cat's-paws of wind and glassy places between them
  vec2 g = (vnd(p * 0.10 + vec2(uTime * 0.10, uTime * 0.06)).yz * 0.5 + vnd(p * 0.31 - vec2(uTime * 0.22, -uTime * 0.12)).yz * 0.6 * exp(-d * 0.006) + vnd(p * vec2(1.3, 0.9) + uTime * 0.5).yz * 0.45 * exp(-d * 0.022)) * calm;
  vec3 n = normalize(vec3(-g.x * 0.055, 1.0, -g.y * 0.055)); vec2 s = gl_FragCoord.xy / uRes, k = vec2(n.x * 0.35, abs(n.z) * 0.5 + n.x * 0.3) * (0.35 + 0.65 * exp(-d * 0.004));
  float sp = 0.004 + 0.010 * calm; vec3 r = texture(uRefl, s + k * vec2(0.5, 0.9)).rgb * 0.4 + texture(uRefl, s + k + vec2(0.0, sp)).rgb * 0.25 + texture(uRefl, s + k * 0.7 - vec2(0.0, sp)).rgb * 0.2 + texture(uRefl, s + k * 1.3 - vec2(0.0, sp * 2.4)).rgb * 0.15;
  float f = 0.40 + 0.60 * pow(1.0 - max(dot(n, v), 0.0), 2.5); vec3 deep = uTop * 0.35 + vec3(0.002, 0.010, 0.022); vec3 c = mix(deep, r * vec3(0.90, 0.96, 1.0), f);
  vec3 rr = reflect(-v, normalize(vec3(-g.x * 0.13, 1.0, -g.y * 0.13))); float sg = vn(p * 1.7 + uTime * 0.8);
  c += vec3(0.75, 0.85, 1.0) * uMoonA * pow(max(dot(rr, uMoon), 0.0), 90.0) * (0.25 + 1.5 * smoothstep(0.62, 0.9, sg)) * 0.62 * mix(0.12, 1.0, cloudAt(p)) + uSunGlow * pow(max(dot(rr, uSun), 0.0), 60.0) * (0.5 + sg);
  o = vec4(air(c, vPos), 1.0);
}`;
// ---- after the picture: bloom and the grade
const FS_DOWN = `#version 300 es
precision highp float; in vec2 vP; uniform sampler2D uT; uniform vec2 uPx; uniform float uCut; out vec4 o;
void main() { vec2 u = vP * 0.5 + 0.5; vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) c += min(texture(uT, u + uPx * (vec2(i & 1, i >> 1) * 2.0 - 1.0)).rgb, vec3(12.0)); c *= 0.25;
  if (uCut > 0.0) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(uCut * 0.55, uCut * 1.6, m); } o = vec4(c, 1.0); }`;
const FS_UP = `#version 300 es
precision highp float; in vec2 vP; uniform sampler2D uT; uniform vec2 uPx; uniform float uK; out vec4 o;
void main() { vec2 u = vP * 0.5 + 0.5; vec3 c = texture(uT, u).rgb * 0.28; for (int i = 0; i < 4; i++) { vec2 q = vec2(i & 1, i >> 1) * 2.0 - 1.0; c += texture(uT, u + uPx * q).rgb * 0.18; } o = vec4(c * uK, 1.0); }`;
const FS_FIN = `#version 300 es
precision highp float; in vec2 vP; uniform sampler2D uT, uB; uniform float uTime; uniform vec3 uTone; out vec4 o;
void main() { vec2 u = vP * 0.5 + 0.5; vec3 c = texture(uT, u).rgb + texture(uB, u).rgb * 0.75; float v = dot(vP, vP); c *= uTone * (1.0 - 0.30 * smoothstep(0.3, 2.0, v)); { float y = dot(c, vec3(0.25, 0.65, 0.10)); c = mix(c * vec3(1.0, 0.95, 1.10), c * vec3(1.05, 1.0, 0.93), smoothstep(0.02, 0.45, y)); }
  c = c * 1.02; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  float l = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(vec3(l), c, 1.10);
  o = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(uTime) * 7.0, vec2(0.06711056, 0.00583715)))) - 0.5) / 160.0, 1.0); }`;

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
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i), name = info.name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}
// a vertex array over one buffer; layout: [[size, offsetFloats], ...] with a stride in floats
function makeVAO(buf, layout, stride) {
  const gl = R.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  layout.forEach(([size, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, off * 4); });
  gl.bindVertexArray(null); return vao;
}
const MESH_LAYOUT = [[3, 0], [3, 3], [4, 6], [2, 10], [2, 12]];

// growable float batch for dynamic triangles
class DynMesh {
  constructor(cap, stride = STRIDE) { this.st = stride; this.f = new Float32Array(cap * stride); this.n = 0; this.buf = null; this.vao = null; this.gpuCap = 0; }
  reset() { this.n = 0; }
  grow(need) { let c = this.f.length / this.st; while (c < need) c *= 2; const f = new Float32Array(c * this.st); f.set(this.f.subarray(0, this.n * this.st)); this.f = f; }
}
class SprBatch {
  constructor(cap) { this.cap = cap; this.f = new Float32Array(cap * 4 * SSTRIDE); this.n = 0; }
  reset() { this.n = 0; }
}



function initGL() {
  const cv = R.cv = $('gl');
  const gl = R.gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This game needs WebGL2.');
  R.hdr = gl.getExtension('EXT_color_buffer_float') ? 2 : gl.getExtension('EXT_color_buffer_half_float') ? 1 : 0;
  const A = ['aPos', 'aNrm', 'aCol', 'aUV', 'aExt'], Q = ['aP'];
  R.depth = compile(VS_DEPTH, FS_DEPTH, A); R.mesh = compile(VS_MESH, FS_MESH, A); R.aurP = compile(VS_AUR, FS_AUR, A);
  R.spr = compile(VS_SPR, FS_SPR, ['aPos', 'aUV', 'aCol', 'aShape']); R.sky = compile(VS_SKY, FS_SKY, Q); R.wat = compile(VS_WAT, FS_WAT, Q);
  R.down = compile(VS_SKY, FS_DOWN, Q); R.upP = compile(VS_SKY, FS_UP, Q); R.fin = compile(VS_SKY, FS_FIN, Q);
  R.dyn = new DynMesh(1 << 14); R.dyn.buf = gl.createBuffer(); R.dyn.vao = makeVAO(R.dyn.buf, MESH_LAYOUT, STRIDE);
  R.sb = new SprBatch(3000); R.sbuf = gl.createBuffer(); R.svao = makeVAO(R.sbuf, [[3, 0], [2, 3], [4, 5], [1, 9]], SSTRIDE);
  const idx = new Uint16Array(R.sb.cap * 6);
  for (let i = 0; i < R.sb.cap; i++) { const v = i * 4, k = i * 6; idx[k] = v; idx[k + 1] = v + 1; idx[k + 2] = v + 2; idx[k + 3] = v; idx[k + 4] = v + 2; idx[k + 5] = v + 3; }
  gl.bindVertexArray(R.svao); R.sidx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.sidx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
  const flat = a => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); return makeVAO(b, [[2, 0]], 2); };
  R.skyVao = flat([-1, -1, 3, -1, -1, 3]); { const w = []; for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, b = (i + 1) / 48 * TAU; w.push(0, 0, Math.cos(a) * 1500, Math.sin(a) * 1500, Math.cos(b) * 1500, Math.sin(b) * 1500); } R.watVao = flat(w); R.watN = w.length / 2; }
  R.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, R.shTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_N, SHADOW_N);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  R.shFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, R.shFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  R.shadowOn = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  resize();
}
function uploadStatic(set, f32, cell = 60) {
  let cells; [f32, cells] = intoCells(f32, STRIDE, cell); const gl = R.gl, buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, f32, gl.STATIC_DRAW);
  R.stat[set] = { vao: makeVAO(buf, MESH_LAYOUT, STRIDE), n: f32.length / STRIDE, cells };
}
// a part that is drawn where it lies on the card, with its own matrix, instead of being copied every frame
function own(f) { const gl = R.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW); f.vao = makeVAO(b, MESH_LAYOUT, STRIDE); return f; }
function target(w, h, depth, ms) {
  const gl = R.gl, o = { w, h, fbo: gl.createFramebuffer() }, fmt = R.hdr === 2 ? gl.R11F_G11F_B10F : R.hdr === 1 ? gl.RGBA16F : gl.RGBA8;
  o.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, o.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tex, 0);
  if (ms) { o.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, o.ms); o.rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, o.rc); }
  if (depth) { o.rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.rd); if (ms) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH_COMPONENT24, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.rd); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); return o;
}
function freeTarget(o) { const gl = R.gl; if (!o) return; gl.deleteTexture(o.tex); gl.deleteFramebuffer(o.fbo); if (o.ms) gl.deleteFramebuffer(o.ms); if (o.rc) gl.deleteRenderbuffer(o.rc); if (o.rd) gl.deleteRenderbuffer(o.rd); }
function resize() {
  R.dpr = Math.min(window.devicePixelRatio || 1, 2) * R.scale;
  R.W = window.innerWidth; R.H = window.innerHeight; R.aspect = R.W / R.H;
  const w = R.cv.width = Math.max(16, Math.round(R.W * R.dpr)), h = R.cv.height = Math.max(16, Math.round(R.H * R.dpr));
  if (R.main) { freeTarget(R.main); freeTarget(R.refl); R.bl.forEach(freeTarget); }
  R.main = target(w, h, true, true); R.refl = target(Math.ceil(w * .5), Math.ceil(h * .5), true, false); R.bl = []; for (let i = 0, a = w >> 1, b = h >> 1; i < 6 && a > 8 && b > 8; i++, a >>= 1, b >>= 1) R.bl.push(target(a, b));
}

function setCamera(eye, fwd, up, fovY) {
  const f = V.norm(fwd), r = V.norm(V.cross(f, up)), u = V.cross(r, f);
  R.eye = eye; R.fwd = f; R.right = r; R.up = u; R.fovY = fovY;
  M4.view(R.view, eye, r, u, f);
  M4.persp(R.proj, R.fovY, R.aspect, 0.5, 2200);
  M4.mul(R.vp, R.proj, R.view);
}
// the light's camera: a box around focus, snapped to whole shadow texels
function setShadow(focus, sunDir) {
  const f = V.mul(sunDir, -1), r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f), texel = SHADOW_HALF * 2 / SHADOW_N;
  const fx = Math.round(V.dot(focus, r) / texel) * texel, fy = Math.round(V.dot(focus, u) / texel) * texel, c = V.add(V.add(V.mul(r, fx), V.mul(u, fy)), V.mul(f, V.dot(focus, f)));
  M4.view(R.sview, V.mad(c, f, -220), r, u, f); M4.ortho(R.sproj, -SHADOW_HALF, SHADOW_HALF, -SHADOW_HALF, SHADOW_HALF, 1, 440); M4.mul(R.svp, R.sproj, R.sview);
}
// world -> CSS pixels (null when behind the camera)
function project(p) {
  const m = R.vp, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  if (w < 0.1) return null;
  return [(x / w * 0.5 + 0.5) * R.W, (0.5 - y / w * 0.5) * R.H, w];
}


// put a part in the picture: big ones keep their own buffer, small ones are copied through the matrix
function putMesh(B, a, m, tint, glow = 0) {
  if (a.vao) { const q = R.inst[R.instN] || (R.inst[R.instN] = { m: new Float32Array(16), t: [1, 1, 1, 0], a: null }); R.instN++; q.a = a; q.m.set(m); q.t[0] = tint ? tint[0] : 1; q.t[1] = tint ? tint[1] : 1; q.t[2] = tint ? tint[2] : 1; q.t[3] = glow; return; }
  const nv = a.length / STRIDE; if (B.n + nv > B.f.length / STRIDE) B.grow(B.n + nv);
  const o = B.f; let k = B.n * STRIDE; const r = tint ? tint[0] : 1, g = tint ? tint[1] : 1, b = tint ? tint[2] : 1;
  for (let i = 0; i < a.length; i += STRIDE, k += STRIDE) {
    const x = a[i], y = a[i + 1], z = a[i + 2], nx = a[i + 3], ny = a[i + 4], nz = a[i + 5];
    o[k] = m[0] * x + m[4] * y + m[8] * z + m[12]; o[k + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; o[k + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    o[k + 3] = m[0] * nx + m[4] * ny + m[8] * nz; o[k + 4] = m[1] * nx + m[5] * ny + m[9] * nz; o[k + 5] = m[2] * nx + m[6] * ny + m[10] * nz;
    o[k + 6] = a[i + 6] * r; o[k + 7] = a[i + 7] * g; o[k + 8] = a[i + 8] * b; o[k + 9] = a[i + 9] + glow; o[k + 10] = 0; o[k + 11] = 0; o[k + 12] = -999; o[k + 13] = -1;
  }
  B.n += nv;
}
const QU = [-1, 1, 1, -1], QV = [-1, -1, 1, 1];
// ---- sprites: a quad facing the camera; shape 0 glow, 1 disc, 2 ring, 3 sparkle, 4 puff, 5 square, 6 streak
// colour is straight; a = 0 makes it additive light. rot turns it in the screen plane, sx stretches it.
function spr(p, size, r, g, b, a, shape = 0, rot = 0, sx = 1) {
  const B = R.sb; if (B.n >= B.cap) return;
  const o = B.f; let k = B.n * 4 * SSTRIDE;
  const c = Math.cos(rot), s = Math.sin(rot), RX = R.right, UP = R.up;
  const ax = (RX[0] * c + UP[0] * s) * size * sx, ay = (RX[1] * c + UP[1] * s) * size * sx, az = (RX[2] * c + UP[2] * s) * size * sx;
  const bx = (UP[0] * c - RX[0] * s) * size, by = (UP[1] * c - RX[1] * s) * size, bz = (UP[2] * c - RX[2] * s) * size;
  const pa = a > 0 ? a : 1, cr = r * pa, cg = g * pa, cb = b * pa;
  for (let i = 0; i < 4; i++) {
    const u = QU[i], v = QV[i];
    o[k] = p[0] + ax * u + bx * v; o[k + 1] = p[1] + ay * u + by * v; o[k + 2] = p[2] + az * u + bz * v;
    o[k + 3] = u; o[k + 4] = v; o[k + 5] = cr; o[k + 6] = cg; o[k + 7] = cb; o[k + 8] = a; o[k + 9] = shape; k += SSTRIDE;
  }
  B.n++;
}



function drawVao(vao, n) { if (!n) return; const gl = R.gl; gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, n); R.draws++; R.tris += n / 3; }
// a static set, without what is out of view (3 m to spare: houses hop); near to far when eye is given
function drawSet(s, M, eye, d0 = -1, d1 = 1e9) {
  const gl = R.gl, see = s.cells.filter(c => boxSeen(M, c.box, 3) && (!eye || (c.d = boxDist(c.box, eye)) >= d0 && c.d < d1)); if (eye) see.sort((a, b) => a.d - b.d);
  gl.bindVertexArray(s.vao); for (let i = 0; i < see.length;) { const a = see[i].first; let n = 0; while (i < see.length && see[i].first === a + n) n += see[i++].count; gl.drawArrays(gl.TRIANGLES, a, n); R.draws++; R.tris += n / 3; }   // neighbours in one call
}
const ID = M4.make(), WHITE = [1, 1, 1, 0], lin = c => [c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2];
function drawParts(u, big) { const gl = R.gl; for (let i = 0; i < R.instN; i++) { const q = R.inst[i]; if (big && !q.a.big) continue; gl.uniformMatrix4fv(u.uModel, false, q.m); if (u.uTint) gl.uniform4fv(u.uTint, q.t); drawVao(q.a.vao, q.a.length / STRIDE); } gl.uniformMatrix4fv(u.uModel, false, ID); if (u.uTint) gl.uniform4fv(u.uTint, WHITE); drawVao(R.dyn.vao, R.dyn.n); }
function foldUniforms(u) { const gl = R.gl; gl.uniform1f(u.uTime, R.t); gl.uniform1fv(u.uLit, LIT); gl.uniform1fv(u.uHop, HOP); gl.uniform1fv(u.uPu, PU); gl.uniformMatrix4fv(u.uModel, false, ID); }
function airUniforms(u, env, eye) { const gl = R.gl; gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uTop, env.lTop); gl.uniform3fv(u.uHor, env.lHor); gl.uniform3fv(u.uFog, env.lFog); gl.uniform3fv(u.uMoon, env.moon); gl.uniform3fv(u.uSun, env.sun); gl.uniform3fv(u.uSunGlow, env.glow); gl.uniform1f(u.uFogD, env.fogD); gl.uniform1f(u.uMoonA, env.moonA); gl.uniform1f(u.uDawn, env.k); gl.uniform1f(u.uMist, env.mist); gl.uniform1f(u.uAirT, R.t); gl.uniform1f(u.uAurL, env.aurL || 0); }
// the world from one eye: solid things, the fjord (not in its own reflection), the sky, then everything made of light
function drawWorld(env, t, vp, eye, mirror) {
  const gl = R.gl; gl.useProgram(R.mesh.p); const u = R.mesh.u; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.shTex); foldUniforms(u); airUniforms(u, env, eye);
  gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uSunDir, env.dir); gl.uniform3fv(u.uSunCol, env.light); gl.uniform3fv(u.uSky, env.sky); gl.uniform3fv(u.uGround, env.ground); gl.uniform1f(u.uClip, mirror ? WATER - .15 : -99);
  gl.uniform4f(u.uNose, R.nose[0], R.nose[1], R.nose[2], TUNE.NOSE_R); gl.uniform1f(u.uNoseA, R.noseA); gl.uniform4f(u.uLamp, R.lamp[0], R.lamp[1], R.lamp[2], 17); gl.uniform1f(u.uLampA, env.lamp); gl.uniformMatrix4fv(u.uSVP, false, R.svp); gl.uniform1f(u.uShOn, R.shadowOn ? 1 : 0); gl.uniform1f(u.uShTex, 1 / SHADOW_N); gl.uniform1i(u.uShadow, 0);
  drawParts(u, mirror); drawSet(R.stat[0], vp, eye); if (mirror) drawSet(R.stat[4], vp, eye); else { drawSet(R.stat[3], vp, eye, -1, 120); drawSet(R.stat[4], vp, eye, 120); } drawSet(R.stat[1], vp, eye);
  if (!mirror) { gl.useProgram(R.wat.p); const w = R.wat.u; airUniforms(w, env, eye); gl.bindTexture(gl.TEXTURE_2D, R.refl.tex); gl.uniform1i(w.uRefl, 0); gl.uniform2f(w.uRes, R.main.w, R.main.h); gl.uniform1f(w.uTime, t); gl.uniform1f(w.uWind, env.wind); gl.uniformMatrix4fv(w.uVP, false, vp); drawVao(R.watVao, R.watN); }
  invert4(R.inv, vp); gl.depthMask(false); gl.useProgram(R.sky.p); const s = R.sky.u; airUniforms(s, env, eye); gl.uniformMatrix4fv(s.uInv, false, R.inv); gl.uniform1f(s.uTime, t); gl.uniform1f(s.uStars, env.stars * (mirror ? .3 : 1)); drawVao(R.skyVao, 3);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (R.aur > .01) { gl.useProgram(R.aurP.p); const a = R.aurP.u; gl.uniformMatrix4fv(a.uVP, false, vp); gl.uniform1f(a.uAur, R.aur); gl.uniform1f(a.uTime, t); gl.uniform3fv(a.uEye, eye); drawVao(R.stat[2].vao, R.stat[2].n); }
  const n = mirror ? R.sprMark : R.sb.n; if (n) { gl.useProgram(R.spr.p); const p = R.spr.u; gl.uniformMatrix4fv(p.uVP, false, vp); gl.uniform3fv(p.uEye, eye); gl.uniform1f(p.uFogD, env.fogD); gl.uniform3fv(p.uFog, env.lFog); gl.uniform1f(p.uTime, t); gl.bindVertexArray(R.svao); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0); R.draws++; }
  gl.disable(gl.BLEND); gl.depthMask(true);
}
const _mir = M4.make();
function renderFrame(env, t) {
  const gl = R.gl; R.draws = 0; R.tris = 0; R.t = t; uploadDyn(R.dyn); env.lTop = lin(env.top); env.lHor = lin(env.hor); env.lFog = lin(env.fog);
  if (R.sb.n) { gl.bindBuffer(gl.ARRAY_BUFFER, R.sbuf); gl.bufferData(gl.ARRAY_BUFFER, R.sb.f.subarray(0, R.sb.n * 4 * SSTRIDE), gl.STREAM_DRAW); }
  gl.enable(gl.DEPTH_TEST);
  if (R.shadowOn) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.shFbo); gl.viewport(0, 0, SHADOW_N, SHADOW_N); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(R.depth.p); gl.uniformMatrix4fv(R.depth.u.uVP, false, R.svp); foldUniforms(R.depth.u); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); drawSet(R.stat[0], R.svp); drawSet(R.stat[4], R.svp); drawParts(R.depth.u, true); gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  // the mirror picture: the same camera, the world folded over at the water line
  _mir[5] = -1; _mir[13] = WATER * 2; M4.mul(R.mvp, R.vp, _mir); gl.bindFramebuffer(gl.FRAMEBUFFER, R.refl.fbo); gl.viewport(0, 0, R.refl.w, R.refl.h); gl.clear(gl.DEPTH_BUFFER_BIT); drawWorld(env, t, R.mvp, [R.eye[0], WATER * 2 - R.eye[1], R.eye[2]], true);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.main.ms); gl.viewport(0, 0, R.main.w, R.main.h); gl.clear(gl.DEPTH_BUFFER_BIT); drawWorld(env, t, R.vp, R.eye, false);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.main.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.main.fbo); gl.blitFramebuffer(0, 0, R.main.w, R.main.h, 0, 0, R.main.w, R.main.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.main.ms); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  gl.disable(gl.DEPTH_TEST); let src = R.main; const D = R.down.u, U = R.upP.u; gl.useProgram(R.down.p); gl.uniform1i(D.uT, 0);
  R.bl.forEach((b, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.fbo); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform2f(D.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(D.uCut, i ? 0 : .85); drawVao(R.skyVao, 3); src = b; });
  gl.useProgram(R.upP.p); gl.uniform1i(U.uT, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  for (let i = R.bl.length - 1; i > 0; i--) { const a = R.bl[i], b = R.bl[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.fbo); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, a.tex); gl.uniform2f(U.uPx, 1 / a.w, 1 / a.h); gl.uniform1f(U.uK, .62); drawVao(R.skyVao, 3); }
  gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.cv.width, R.cv.height); gl.useProgram(R.fin.p); const F = R.fin.u; gl.bindTexture(gl.TEXTURE_2D, R.main.tex); gl.uniform1i(F.uT, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.bl[0].tex); gl.uniform1i(F.uB, 1); gl.activeTexture(gl.TEXTURE0);
  gl.uniform1f(F.uTime, t); gl.uniform3fv(F.uTone, env.tone || [1, 1, 1]); drawVao(R.skyVao, 3); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
}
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


function uploadDyn(B) {
  const gl = R.gl; gl.bindBuffer(gl.ARRAY_BUFFER, B.buf);
  if (B.f.length > B.gpuCap) { gl.bufferData(gl.ARRAY_BUFFER, B.f.byteLength, gl.DYNAMIC_DRAW); B.gpuCap = B.f.length; }
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, B.f, 0, B.n * B.st);
}
