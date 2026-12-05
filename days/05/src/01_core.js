// =====================================================================================
//  DAY 5: YULE SHALL NOT PASS  —  a 1930s rubber-hose cartoon tower defense on Christmas Eve.
//  Everything (shapes, ink, film, music, sound) is made by code in this file.
//  Map space: units, u east (0..MAP.W), v south (0..MAP.H), as on a landscape screen.
//  On a portrait screen the map is transposed (u runs down, v runs right); characters stay upright.
// =====================================================================================
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const easeOutBack = t => { const c = 1.9; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; };

// deterministic hash (line boil, scatter, coal lumps)
function hash2(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
class RNG {
  constructor(seed) { this.s = (seed >>> 0) || 1; }
  next() { let t = this.s += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
}

// ---- colours: packed premultiplied RGBA bytes (little endian), as the vertex buffer wants them
function rgba(r, g, b, a = 1) {
  return ((Math.round(a * 255) << 24) | (Math.round(b * a * 255) << 16) | (Math.round(g * a * 255) << 8) | Math.round(r * a * 255)) >>> 0;
}
const hexRGB = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const col = (h, a = 1) => { const c = hexRGB(h); return rgba(c[0], c[1], c[2], a); };
// additive light: premultiplied colour with zero alpha adds to what is under it
const glow = (h, k = 1) => { const c = hexRGB(h); return ((Math.round(c[2] * k * 255) << 16) | (Math.round(c[1] * k * 255) << 8) | Math.round(c[0] * k * 255)) >>> 0; };
const mixCol = (h1, h2, t, a = 1) => { const a1 = hexRGB(h1), b1 = hexRGB(h2); return rgba(lerp(a1[0], b1[0], t), lerp(a1[1], b1[1], t), lerp(a1[2], b1[2], t), a); };

// The palette: warm sepia paper and snow, with holiday red, green and gold accents. See DESIGN.md, Style.
const PAL = {
  ink: '#1c130d', paper: '#efe0bf', snow: '#f4ead3', snowShade: '#dccaa6', snowDeep: '#c9b48c',
  road: '#bfa27c', roadEdge: '#9a7c58', rut: '#a68a66', cobble: '#d3bd98',
  sky: '#2a1f27', skyLow: '#5a4446', moon: '#f6e8c2', hill: '#3b2d2f',
  red: '#c43a2c', redDark: '#8e2419', green: '#2f7448', greenDark: '#1f5133', gold: '#e2a82f', goldLight: '#f6d27a',
  cream: '#fbf2de', wood: '#8a5a36', woodDark: '#5e3a22', skin: '#f0cfa6', coal: '#2a2321', coalHi: '#5b4c45',
  brass: '#d9a13a', brassDark: '#9c6b1e', mint: '#e8e1d0', glove: '#fbf6ea', window: '#ffd27a',
  pine: '#3e6a46', pineDark: '#264a30', brick: '#a5503a', shadow: '#2a1a10',
};
const C = {};
for (const k in PAL) C[k] = col(PAL[k]);
C.shadow = col(PAL.shadow, .22); C.white = rgba(1, 1, 1); C.none = 0;
