// =====================================================================================
//  DAY 19: STACK THE HALLS  —  a cozy code-drawn pixel-art present-stacking game.
//  Everything (pixels, light, particles, music and sound) is made by code in this file.
//  At the North Pole loading yard an elf swings presents over the sleighs on a crane. Drop them,
//  stack them above the gold line, hold the pile steady, and the reindeer take off with the load.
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
  snow: '#eef4ff', snowS: '#c4d2ee', snowD: '#8ea2cc', snowDD: '#5c6e9e',
  cream: '#fff2d6', creamS: '#e6cfa4',
  red: '#d83a3a', redL: '#ff6a5a', redD: '#8a1e2a', redDD: '#5a1420',
  green: '#2e9a52', greenL: '#5ccf6c', greenD: '#1b5e36', greenDD: '#123e26',
  gold: '#ffcc4d', goldL: '#fff0a0', goldD: '#c78a1e', brass: '#a8782a',
  pine: '#2a6e46', pineD: '#1d5236', pineDD: '#123826',
  wood: '#8a5531', woodL: '#b07444', woodD: '#5a3420', woodDD: '#3a2014',
  falu: '#a83a36', faluD: '#7a262a', faluDD: '#561a20', trim: '#f2e8d8',
  iron: '#3a3850', ironL: '#5e5c7a', ironD: '#24223a',
  warm: '#ffd47a', warmL: '#fff0b8', warmD: '#e8963a',
  glass: '#1a2246',
  skin: '#ffcfa3', skinS: '#e09a72', cheek: '#ff8f8f',
  // elves
  elf: '#3aa860', elfD: '#237a44', elfL: '#6ad888', hatR: '#d8282c', hatRD: '#8e1622',
  // reindeer
  deer: '#9a6440', deerL: '#c08a5c', deerD: '#6a4028', deerDD: '#442818', antler: '#e6d2a8', antlerD: '#b49a70', muzzle: '#e8d0b0', hoof: '#2e2030',
  // sleighs
  sl: '#c8242b', slL: '#ee4a46', slD: '#861620', slDD: '#5a0e18', runner: '#e8b83c', runnerD: '#a87a1e',
  // Santa
  suit: '#d8282c', suitL: '#ff5a4a', suitD: '#8e1622', fur: '#ffffff', furS: '#d4dcf0', boot: '#2a1e2a', belt: '#1e1420',
  // wrapping papers and ribbons
  pR: '#d83a3a', pG: '#2e9a52', pB: '#3f78d8', pV: '#8e4ec6', pC: '#f2ead8', pO: '#e07a2a',
  rGold: '#ffd45a', rRed: '#ff6a5a', rWhite: '#ffffff', rGreen: '#5ccf6c',
  foil: '#c8d4ea', foilL: '#ffffff', foilD: '#7e8cb0', foilG: '#f0c860', foilGL: '#fff4c0', foilGD: '#b0842a',
  jack: '#7a3cc0', jackL: '#a868e8', jackD: '#4e2288',
  star: '#ffd23a', starL: '#fff2a0', starD: '#c88a14',
};
const C = {};
for (const k in PAL) C[k] = col(PAL[k]);
// a darker (k < 1) or lighter (k > 1, toward white) shade of a packed colour
const shade = (c, k) => {
  const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, a = c & 0xff000000;
  const f = v => Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1));
  return (a | (f(b) << 16) | (f(g) << 8) | f(r)) >>> 0;
};
