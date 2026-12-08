// =====================================================================================
//  DAY 8: NORTH POLE SHOWDOWN  —  a code-drawn pixel-art lane battle.
//  Everything (pixels, light, particles, music and sound) is made by code in this file.
//  The battle is one dimensional: x runs from Santa's Workshop (0, left) to the Frost
//  Workshop (FIELD.W, right). Team 0 is yours, team 1 is Jack Frost's.
// =====================================================================================
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const $ = id => document.getElementById(id);
const PARAMS = new URLSearchParams(location.search);

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let rnd = mulberry32(8);                        // battle randomness (seeded, so bots and tests repeat)
const rr = (a, b) => a + (b - a) * rnd();
const vr = (a, b) => a + (b - a) * Math.random(); // looks only: particles, twinkles

// ---- colours: '#rrggbb' -> packed 0xAABBGGRR (the byte order a Uint32Array has on little-endian machines)
const col = (h, a = 1) => ((Math.round(a * 255) << 24) | (parseInt(h.slice(5, 7), 16) << 16) | (parseInt(h.slice(3, 5), 16) << 8) | parseInt(h.slice(1, 3), 16)) >>> 0;
const rgb = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const WHITE = 0xffffffff;
// tint helper for sprites: r, g, b, a in 0..1
const tint = (r, g, b, a = 1) => ((Math.round(sat(a) * 255) << 24) | (Math.round(sat(b) * 255) << 16) | (Math.round(sat(g) * 255) << 8) | Math.round(sat(r) * 255)) >>> 0;

// ---- the palette (see DESIGN.md, Style)
const PAL = {
  ink: '#1a1030', ink2: '#2a1c4a',
  snow: '#f4f8ff', snowS: '#c6d4f0', snowD: '#8fa3d6', snowDD: '#5f6fa8',
  skyTop: '#070b26', skyHor: '#2c2f72',
  red: '#d8323c', redL: '#ff6b5e', redD: '#8e1c2b', green: '#2e9e4f', greenL: '#5fcf6e', greenD: '#1b6236', gold: '#ffcc4d', goldD: '#c78a1e',
  skin: '#ffcfa3', skinS: '#e09a72', cheek: '#ff8f8f', wood: '#8a5531', woodL: '#b07444', woodD: '#5a3420', coal: '#222033', carrot: '#ff8a2a', white: '#ffffff',
  tan: '#d9b07a', tanD: '#a87c4c', brick: '#a8433a', brickD: '#6e2a2a', stone: '#6f7aa8', stoneD: '#4a5280', warm: '#ffd36b', warmL: '#fff0b0',
  ice: '#bdf0ff', ice2: '#79c8f0', ice3: '#3f7fd0', ice4: '#2a4f9e', navy: '#273a7a', navyD: '#18214f', purple: '#7a3cc8', purpleL: '#b07cff', cyan: '#7ff6ff',
  frost: '#9fd8ff', frostS: '#6aa6e0', pine: '#1f5a4a', pineD: '#143a36', pineL: '#2f7a5c',
};
const C = {};
for (const k in PAL) C[k] = col(PAL[k]);
