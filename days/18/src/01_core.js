// =====================================================================================
//  DAY 18: HOP ON THE HOUSETOP  —  a cozy code-drawn pixel-art rooftop platformer.
//  Everything (pixels, light, particles, music and sound) is made by code in this file.
//  Santa runs and jumps across the snowy roofs of a little town on Christmas Eve, lands on every
//  glowing chimney to drop a present down it, and rings the church bell at midnight.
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
const rgbOf = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

// ---- the palette (see DESIGN.md, Style)
const PAL = {
  ink: '#140c24', ink2: '#24183a',
  white: '#ffffff', snow: '#eef4ff', snowS: '#c4d2ee', snowD: '#8ea2cc', snowDD: '#5c6e9e',
  cream: '#fff2d6', creamS: '#e6cfa4',
  red: '#d83a3a', redL: '#ff6a5a', redD: '#8a1e2a', redDD: '#5a1420',
  green: '#2e9a52', greenL: '#5ccf6c', greenD: '#1b5e36',
  gold: '#ffcc4d', goldL: '#fff0a0', goldD: '#c78a1e', brass: '#a8782a',
  pine: '#2a6e46', pineD: '#1d5236', pineDD: '#123826',
  wood: '#8a5531', woodL: '#b07444', woodD: '#5a3420', woodDD: '#3a2014',
  stone: '#6e7290', stoneL: '#9094b0', stoneD: '#4c4f6a', stoneDD: '#34364c',
  glass: '#1a2246', glassD: '#10162e', glassL: '#2e3a6a',
  warm: '#ffd47a', warmL: '#fff0b8', warmD: '#e8963a',
  iron: '#262436', ironL: '#46445e',
  skin: '#ffcfa3', skinS: '#e09a72', cheek: '#ff8f8f',
  // house walls: falu red, ochre, cream plaster, pale blue, sage green (each with a shadow shade)
  wR: '#a83a36', wRD: '#7a262a', wY: '#d8a04a', wYD: '#a87430', wC: '#e6d8bc', wCD: '#b8a88c', wB: '#8eaed0', wBD: '#62809e', wG: '#86a878', wGD: '#5e7a54',
  trim: '#f2e8d8', timber: '#4a2e22',
  // roofs: dark tiles under the snow, and the iced roofs' glassy blue
  tile: '#5a3036', tileD: '#3e2028', slate: '#3e4660', slateD: '#2a3046',
  ice: '#a8dcf4', iceL: '#e4f6ff', iceD: '#6aa8d8',
  brick: '#9a4434', brickL: '#c0604a', brickD: '#6a2a22',
  // Santa
  suit: '#d8282c', suitL: '#ff5a4a', suitD: '#8e1622', fur: '#ffffff', furS: '#d4dcf0', boot: '#2a1e2a', belt: '#1e1420', sack: '#a8723e', sackD: '#7a4e2a', sackL: '#c8945a',
  // presents: four papers with their ribbons
  pR: '#e2463e', pG: '#38a85a', pB: '#4a86e8', pV: '#a05ad8', rR: '#ffd45a', rG: '#ff6a5a', rB: '#ffffff', rV: '#ffd45a',
  star: '#ffd23a', starL: '#fff2a0', starD: '#c88a14',
  awnR: '#d83a3a', awnW: '#f4ecdc', awnG: '#2e8a4e',
};
const C = {};
for (const k in PAL) C[k] = col(PAL[k]);
// a darker (k < 1) or lighter (k > 1, toward white) shade of a packed colour
const shade = (c, k) => {
  const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, a = c & 0xff000000;
  const f = v => Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1));
  return (a | (f(b) << 16) | (f(g) << 8) | f(r)) >>> 0;
};
