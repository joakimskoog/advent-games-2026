// =====================================================================================
//  DAY 11: LIGHT THE CHRISTMAS TREE  —  a cozy code-drawn pixel-art sequence-memory game.
//  Everything (pixels, light, particles, music and sound) is made by code in this file.
//  The scene is laid out in game pixels (art px): a village square at night with a big tree
//  whose six bulbs are the controller. Positions are absolute framebuffer pixels.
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

// ---- the palette (see DESIGN.md, Style)
const PAL = {
  ink: '#140c24', ink2: '#24183a',
  white: '#ffffff', snow: '#eef4ff', snowS: '#c4d2ee', snowD: '#8ea2cc', snowDD: '#5c6e9e',
  cream: '#fff2d6', creamS: '#e6cfa4', creamD: '#c4a878',
  red: '#d83a3a', redL: '#ff6a5a', redD: '#8a1e2a',
  green: '#2e9a52', greenL: '#5ccf6c', greenD: '#1b5e36',
  gold: '#ffcc4d', goldL: '#fff0a0', goldD: '#c78a1e', brass: '#a8782a',
  pine: '#2a6e46', pineL: '#3c8c56', pineLL: '#52a466', pineD: '#1d5236', pineDD: '#123826', wire: '#0c2016',
  wood: '#8a5531', woodL: '#b07444', woodD: '#5a3420', woodDD: '#3a2014',
  stone: '#6e7290', stoneL: '#8c90ac', stoneD: '#4c4f6a',
  plaster: '#e2d4b6', plasterS: '#bfae8c', timber: '#5a3a2a', timberD: '#3e281c',
  redWall: '#a8343a', redWallL: '#c4484a', redWallD: '#7a2430', trim: '#f2e8d8',
  blueWall: '#5a6e9a', blueWallD: '#3e5078', blueWallL: '#7488b4',
  roof: '#f4f8ff', roofS: '#c8d4ee', roofD: '#8a98be', tile: '#6a3a3a', tileD: '#4a2830',
  glass: '#1a2246', glassL: '#2c3866', glassD: '#10162e',
  warm: '#ffd47a', warmL: '#fff0b8', warmD: '#e8963a',
  iron: '#262436', ironL: '#46445e',
  skin: '#ffcfa3', skinS: '#e09a72', cheek: '#ff8f8f', hair: '#7a4020',
  smoke: '#9aa4c4',
  // the six big bulbs: gold, red, green, blue, silver white, pink
  b0: '#ffc83a', b1: '#ff4a48', b2: '#3ee06a', b3: '#3f8cff', b4: '#e8f4ff', b5: '#ff5ad2',
};
const C = {};
for (const k in PAL) C[k] = col(PAL[k]);
// a darker (k < 1) or lighter (k > 1, toward white) shade of a packed colour
const shade = (c, k) => {
  const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, a = c & 0xff000000;
  const f = v => Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1));
  return (a | (f(b) << 16) | (f(g) << 8) | f(r)) >>> 0;
};
