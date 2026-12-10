// =====================================================================================
//  DAY 10: JINGLE MATCH  —  a cozy code-drawn pixel-art memory game.
//  Everything (pixels, light, particles, music and sound) is made by code in this file.
//  The scene is laid out in game pixels (art px): a room with a window, a fireplace, a tree
//  and an elf, and a felt board of 16 cards. Positions are absolute framebuffer pixels.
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

// ---- the palette (see DESIGN.md, Style)
const PAL = {
  ink: '#1a1030', ink2: '#2a1c3a',
  cream: '#fff4dc', creamS: '#e8d2a8', creamD: '#c9a878', white: '#ffffff', snow: '#f4f8ff', snowS: '#c6d4f0',
  red: '#d8323c', redL: '#ff6b5e', redD: '#8e1c2b', green: '#2e9e4f', greenL: '#5fcf6e', greenD: '#1b6236',
  gold: '#ffcc4d', goldL: '#fff0a0', goldD: '#c78a1e', yellow: '#ffe066',
  pine: '#2f7a4a', pineL: '#3f9a5a', pineD: '#1f5a3a', pineDD: '#143a2a', wire: '#0e2418',
  wood: '#8a5531', woodL: '#b07444', woodD: '#5a3420', woodDD: '#3a2014',
  brick: '#8e3a2c', brickL: '#a84e38', brickD: '#5e2620', mortar: '#4a2a24', soot: '#1e1014',
  skin: '#ffcfa3', skinS: '#e09a72', cheek: '#ff8f8f', hair: '#a0562a',
  blue: '#3a5fd0', blueL: '#7a9cff', blueD: '#23388a',
  ginger: '#b8682e', gingerL: '#d88a48', gingerD: '#7a3e1a',
  felt: '#1e5a44', feltD: '#174a38', feltL: '#246650', slot: '#143c2e',
  flame: '#fff3a0', flame2: '#ffb340', flame3: '#e8602a', ember: '#ff7a3a',
  // card panels
  pGreen: '#3a9a5a', pNavy: '#2a3368', pSky: '#79b4ee', pTeal: '#4fbfb0', pPink: '#f39ab8', pCoral: '#e8644e', pLav: '#a58be0', pButter: '#ffd86a',
};
const C = {};
for (const k in PAL) C[k] = col(PAL[k]);
// a darker shade of a packed colour (for panel bevels)
const shade = (c, k) => ((c & 0xff000000) | (Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k)) >>> 0;
