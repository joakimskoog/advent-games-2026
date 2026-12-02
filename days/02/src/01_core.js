'use strict';
// =====================================================================================
//  IT'S ALL DOWNHILL FROM HERE: core helpers (no DOM; shared by the game and the node tests)
// =====================================================================================
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
class RNG {
  constructor(seed) { this.s = (seed >>> 0) || 1; }
  next() { let t = this.s += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
}
function hash1(i, s) { let h = Math.imul(i | 0, 374761393) ^ Math.imul((s | 0) + 1, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function noise1(x, s) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash1(i, s), hash1(i + 1, s), u); }
function fbm1(x, oct, s) { let a = .5, sum = 0, n = 0, f = 1; for (let i = 0; i < oct; i++) { sum += a * noise1(x * f, s + i * 17); n += a; a *= .5; f *= 2; } return sum / n; }
// colours are [r, g, b, a] in 0..1
function hex(h, a = 1) { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, a]; }
const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t), lerp(c1[3], c2[3], t)];
const alpha = (c, a) => [c[0], c[1], c[2], a];
