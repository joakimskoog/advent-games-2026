// =====================================================================================
//  DAY 22: JINGLE BELL WRAP  —  a cozy time-management game in code-drawn pixel art.
//  Everything (pixels, light, particles, music and sound) is made by code in this file.
//  December 22, the Christmas market on the old town square: you're the elf at the gift-wrapping stall. Read each
//  order, then tap the toy, the paper and the ribbon; fold the paper with three taps in time; hand it over.
//  The stall is laid out in game pixels (art px): a 180x184 core (the counter, the floor, the stations) that is
//  always on screen, with the market drawn around it as far as the screen goes.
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
  cream: '#fff2d6', creamS: '#e6cfa4', paper: '#f4ead8', paperS: '#d8c8aa',
  red: '#d83a3a', redL: '#ff6a5a', redD: '#8a1e2a', redDD: '#5a1420',
  green: '#2e9a52', greenL: '#5ccf6c', greenD: '#1b5e36', greenDD: '#123e26',
  blue: '#3a62c8', blueL: '#6a92ee', blueD: '#24408a', blueDD: '#182a5c',
  gold: '#ffcc4d', goldL: '#fff0a0', goldD: '#c78a1e', goldDD: '#8a5a12',
  silver: '#dfe6f2', silverL: '#ffffff', silverD: '#98a4bc',
  plum: '#a04ac8', plumL: '#cc7aee', plumD: '#6a2a8a',
  pine: '#2a6e46', pineL: '#3c8a58', pineD: '#1d5236', pineDD: '#123826',
  wood: '#8a5531', woodL: '#b07444', woodD: '#5a3420', woodDD: '#3a2014',
  plank: '#6a4428', plankL: '#82563a', plankD: '#4a2c18',
  hut: '#a8302e', hutL: '#c8483e', hutD: '#701c22', trim: '#f0e6d0',
  stone: '#6e7290', stoneL: '#8e92ae', stoneD: '#4c4f6a',
  warm: '#ffd47a', warmL: '#fff0b8', warmD: '#e8963a', glass: '#1a2246',
  skin: '#ffcfa3', skinS: '#e09a72', cheek: '#ff8f8f',
  elf: '#3a9a4a', elfL: '#5cc066', elfD: '#22663a', elfHat: '#d83a3a', elfHatD: '#8a1e2a', boot: '#3a2a22', belt: '#2a1a12',
  teddy: '#b07444', teddyL: '#d89a5c', teddyD: '#7a4a28', muzzle: '#f0cc96',
  horse: '#d8343a', horseL: '#ff6a5a', horseD: '#8a1e2a',
  kraft: '#b08a5a', kraftD: '#7a5a34',
  sky0: '#0c1030', sky1: '#28305e',
};
const C = {};
for (const k in PAL) C[k] = col(PAL[k]);
// a darker (k < 1) or lighter (k > 1, toward white) shade of a packed colour
const shade = (c, k) => {
  const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, a = c & 0xff000000;
  const f = v => Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1));
  return (a | (f(b) << 16) | (f(g) << 8) | f(r)) >>> 0;
};
