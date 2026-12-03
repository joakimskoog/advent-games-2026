// =====================================================================================
//  HIDE AND SLEIGH: core helpers and the palette (no DOM; shared by the game and the node tests)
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
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
}
function hash1(i, s) { let h = Math.imul(i | 0, 374761393) ^ Math.imul((s | 0) + 1, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
// stepped storybook pose: which of n poses is showing at time t (fps poses a second, phase in poses)
const poseAt = (t, fps, n, phase = 0) => ((Math.floor(t * fps + phase) % n) + n) % n;
// colours are [r, g, b] or [r, g, b, a] in 0..1
function hex(h, a) { const n = parseInt(h.slice(1), 16), c = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; if (a != null) c.push(a); return c; }
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const withA = (c, a) => [c[0], c[1], c[2], a];
// The locked palette (see DESIGN.md, Style). Muted Beskow winter.
const P = {
  paper: hex('#f4eee0'), snow: hex('#fbf8f0'), snowSh: hex('#c6d0d6'), snowMid: hex('#e4e8e6'), trodden: hex('#e2dccf'),
  ink: hex('#5a4535'), inkSoft: hex('#8b7461'),
  skin: hex('#f0d2b6'), skinDk: hex('#e2b598'), cheek: hex('#e39a8c'),
  red: hex('#b8473b'), redDk: hex('#8e3a30'), falu: hex('#a8483a'), faluDk: hex('#83392f'),
  white: hex('#f8f5ee'), cream: hex('#efe5cf'), ochre: hex('#c99a4a'), straw: hex('#d9b86a'), strawDk: hex('#b38f45'),
  spruce: hex('#4b6650'), spruceDk: hex('#33483b'), spruceFar: hex('#7d9087'),
  birch: hex('#ece8de'), birchGrey: hex('#a7a49b'), bark: hex('#4a4038'),
  wood: hex('#8a6446'), woodDk: hex('#5e4433'), woodLt: hex('#b08a62'),
  blue: hex('#5f7a8e'), blueDk: hex('#465d70'), blueLt: hex('#9fb3c0'), grey: hex('#8d8a86'), greyDk: hex('#5f5c59'), greyLt: hex('#c2beb6'),
  black: hex('#3a3230'), moss: hex('#7f8f58'), mustard: hex('#c9a24a'), plum: hex('#7d5a6b'), brown: hex('#7a5a40'), rose: hex('#c98a86'),
  green: hex('#5d7a5a'), teal: hex('#557a78'),
  sky1: hex('#c9d4d7'), sky2: hex('#e6e2d4'), sky3: hex('#f0d6b8'), sun: hex('#f7e6c2'),
  hill: hex('#e9ece8'), hillFar: hex('#d9dfe0'), glass: hex('#7f9099'), glassWarm: hex('#d9a85a'), shadow: hex('#9fb0bd'),
  ice: hex('#dbe4e6'), iceDk: hex('#aebfc6'), iceDeep: hex('#7f97a2'), water: hex('#4f6773'), fox: hex('#c4733a'), crow: hex('#3d3838'),
  roof: hex('#6c5a52'), stone: hex('#a39d94'), stoneDk: hex('#7d776f'), smoke: hex('#d6d8d8'), carrot: hex('#d9803f'),
};
// One storybook page. World units, y down. Every page of the book has the same size.
const WORLD = { w: 1600, h: 1000, horizon: 318 };
