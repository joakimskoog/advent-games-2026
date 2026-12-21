// =====================================================================================
//  DAY 21: THE LONGEST NIGHT  —  a cozy-tense code-drawn pixel-art survival night.
//  Everything (pixels, light, particles, music and sound) is made by code in this file.
//  December 21, the winter solstice: a log cabin in a Swedish forest. Keep the stove burning from
//  15:00 until the sun comes back at 08:30. The world is laid out in game pixels (art px), seen from above.
// =====================================================================================
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - sat(t), 3);
const easeIn = t => { t = sat(t); return t * t; };
const easeInOut = t => { t = sat(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const $ = id => document.getElementById(id);
const PARAMS = new URLSearchParams(location.search);

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const vr = (a, b) => a + (b - a) * Math.random();   // looks only: particles, twinkles

// ---- colours: '#rrggbb' -> packed 0xAABBGGRR (the byte order a Uint32Array has on little-endian machines)
const col = (h, a = 1) => ((Math.round(a * 255) << 24) | (parseInt(h.slice(5, 7), 16) << 16) | (parseInt(h.slice(3, 5), 16) << 8) | parseInt(h.slice(1, 3), 16)) >>> 0;
const WHITE = 0xffffffff;
const tint = (r, g, b, a = 1) => ((Math.round(sat(a) * 255) << 24) | (Math.round(sat(b) * 255) << 16) | (Math.round(sat(g) * 255) << 8) | Math.round(sat(r) * 255)) >>> 0;

// ---- the palette (see DESIGN.md, Style)
const PAL = {
  ink: '#140c24', ink2: '#24183a',
  white: '#ffffff', snow: '#eef4ff', snowS: '#c4d2ee', snowD: '#8ea2cc', snowDD: '#5c6e9e',
  cream: '#fff2d6', creamS: '#e6cfa4',
  red: '#d83a3a', redL: '#ff6a5a', redD: '#8a1e2a', redDD: '#5a1420',
  green: '#2e9a52', greenL: '#5ccf6c', greenD: '#1b5e36',
  gold: '#ffcc4d', goldL: '#fff0a0', goldD: '#c78a1e',
  pine: '#2a6e46', pineL: '#3c8a58', pineD: '#1d5236', pineDD: '#123826',
  wood: '#8a5531', woodL: '#b07444', woodD: '#5a3420', woodDD: '#3a2014',
  bark: '#7c6e62', barkL: '#a09080', barkD: '#544a42', ring: '#d8b884', ringD: '#b0905c',
  log: '#9a6a40', logL: '#c08a56', logD: '#6a4428', logDD: '#4a2c18',
  floor: '#8a5a36', floorL: '#a06a40', floorD: '#6a4228',
  stone: '#6e7290', stoneL: '#8e92ae', stoneD: '#4c4f6a',
  iron: '#2a2836', ironL: '#4a4860', ironD: '#18161f',
  fire: '#ff9a3a', fireL: '#ffe08a', fireD: '#d8502a',
  glass: '#1a2246', warm: '#ffd47a', warmL: '#fff0b8', warmD: '#e8963a',
  rug: '#a8343a', rugL: '#d85a50', rugD: '#6a1e2a', rugC: '#e8d8b0',
  quilt: '#3e78d8', quiltL: '#6a9ae8', quiltD: '#2a4e98', sheet: '#eae2d2',
  skin: '#ffcfa3', skinS: '#e09a72', cheek: '#ff8f8f',
  coat: '#c83a3a', coatL: '#e8604e', coatD: '#882230', hat: '#2b3f73', hatL: '#4060a0', scarf: '#ffcc4d', boot: '#3a2a22',
  cat: '#e8964a', catL: '#ffc07a', catD: '#a85a28', catN: '#ff9aa8',
  owl: '#9a8670', owlL: '#c8b494',
};
const C = {};
for (const k in PAL) C[k] = col(PAL[k]);
// a darker (k < 1) or lighter (k > 1, toward white) shade of a packed colour
const shade = (c, k) => {
  const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, a = c & 0xff000000;
  const f = v => Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1));
  return (a | (f(b) << 16) | (f(g) << 8) | f(r)) >>> 0;
};
