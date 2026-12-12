// =====================================================================================
//  DAY 12: CHRISTMAS COOKIE CLICKER  —  a cozy code-drawn pixel-art idle clicker.
//  Everything (pixels, light, particles, music and sound) is made by code in this file.
//  The scene is laid out in game pixels (art px): a tiny gingerbread bakery at the North Pole
//  at night, a giant gingerbread cookie in front of it. Positions are absolute framebuffer pixels.
// =====================================================================================
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - sat(t), 3);
const easeInOut = t => { t = sat(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const $ = id => document.getElementById(id);
const PARAMS = new URLSearchParams(location.search);

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const vr = (a, b) => a + (b - a) * Math.random();   // looks only: particles, twinkles

// ---- colours: '#rrggbb' -> packed 0xAABBGGRR (the byte order a Uint32Array has on little-endian machines)
const col = (h, a = 1) => ((Math.round(a * 255) << 24) | (parseInt(h.slice(5, 7), 16) << 16) | (parseInt(h.slice(3, 5), 16) << 8) | parseInt(h.slice(1, 3), 16)) >>> 0;
const WHITE = 0xffffffff;
const tint = (r, g, b, a = 1) => ((Math.round(sat(a) * 255) << 24) | (Math.round(sat(b) * 255) << 16) | (Math.round(sat(g) * 255) << 8) | Math.round(sat(r) * 255)) >>> 0;
const rgbOf = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

// ---- the palette (see DESIGN.md, Style): everything in the bakery is baked, iced or candy
const PAL = {
  ink: '#1c0f1a', ink2: '#2c1a2a',
  white: '#ffffff', snow: '#eef4ff', snowS: '#c4d2ee', snowD: '#8ea2cc', snowDD: '#5c6e9e',
  // gingerbread, from sugar-crisp to the dark baked rim
  doughLL: '#f4c784', doughL: '#e3a35c', dough: '#c98245', doughD: '#a3602e', doughDD: '#7a421f', crust: '#5a2c16',
  icing: '#fff8ec', icingS: '#dde4f4', icingD: '#b4bedc',
  red: '#e2384a', redL: '#ff6a6a', redD: '#9a1e32', green: '#3cb85a', greenL: '#7ee07a', greenD: '#1f7038', greenDD: '#14502a',
  gold: '#ffcc4d', goldL: '#fff0a0', goldD: '#c78a1e', goldDD: '#8a5a1a',
  wood: '#8a5531', woodL: '#b07444', woodD: '#5a3420', woodDD: '#3a2014',
  brick: '#a8483c', brickL: '#c4644c', brickD: '#7a3030', mortar: '#5a2a2a',
  stone: '#6e7290', stoneL: '#8c90ac', stoneD: '#4c4f6a',
  cream: '#fff2d6', creamS: '#e6cfa4', pink: '#f49ab4', pinkD: '#c86a8a', mint: '#8ee0c4',
  roof: '#f4f8ff', roofS: '#c8d4ee', roofD: '#8a98be',
  glass: '#1a2246', glassL: '#2c3866', glassD: '#10162e',
  warm: '#ffd47a', warmL: '#fff0b8', warmD: '#e8963a', fire: '#ff8a2a', fireL: '#ffd060',
  iron: '#262436', ironL: '#46445e',
  skin: '#ffcfa3', skinS: '#e09a72', cheek: '#ff8f8f', hair: '#7a4020',
  fur: '#5e3a22', furL: '#8a5a34', furLL: '#c49a6a', antler: '#ecd8ae', antlerD: '#b49a6a',
  sack: '#9a6a3a', sackD: '#6a4424',
  smoke: '#9aa4c4',
};
const C = {};
for (const k in PAL) C[k] = col(PAL[k]);
// a darker (k < 1) or lighter (k > 1, toward white) shade of a packed colour
const shade = (c, k) => {
  const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, a = c & 0xff000000;
  const f = v => Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1));
  return (a | (f(b) << 16) | (f(g) << 8) | f(r)) >>> 0;
};
