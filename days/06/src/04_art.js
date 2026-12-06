// Code-drawn pixel art: our own raster primitives write into RGBA buffers, which are packed into one atlas texture.
class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 4); }
  set(x, y, c) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return;
    const i = (y * this.w + x) * 4, d = this.d, a = c[3] / 255;
    if (a >= 1 || !d[i + 3]) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a >= 1 ? 255 : c[3]; return; }
    d[i] = d[i] + (c[0] - d[i]) * a; d[i + 1] = d[i + 1] + (c[1] - d[i + 1]) * a; d[i + 2] = d[i + 2] + (c[2] - d[i + 2]) * a; d[i + 3] = Math.max(d[i + 3], c[3]);
  }
  clear(x, y) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[(y * this.w + x) * 4 + 3] = 0; }
  on(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 0; }
  rect(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c); }
  ell(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.set(x, y, c);
    }
  }
  disc(cx, cy, r, c) { this.ell(cx, cy, r, r, c); }
  ring(cx, cy, r, th, c) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x + .5 - cx, y + .5 - cy); if (d <= r && d > r - th) this.set(x, y, c);
    }
  }
  rrect(x, y, w, h, r, c) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const dx = Math.max(x + r - (i + .5), 0, i + .5 - (x + w - r)), dy = Math.max(y + r - (j + .5), 0, j + .5 - (y + h - r));
      if (dx * dx + dy * dy <= r * r) this.set(i, j, c);
    }
  }
  line(x0, y0, x1, y1, c) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  thick(pts, r, c) {
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
      for (let i = 0; i <= n; i++) this.disc(lerp(x0, x1, i / n), lerp(y0, y1, i / n), r, c);
    }
  }
  poly(pts, c) {
    for (let y = 0; y < this.h; y++) {
      const yc = y + .5, xs = [];
      for (let k = 0; k < pts.length; k++) {
        const [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % pts.length];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - .5); x + .5 <= xs[k + 1]; x++) this.set(x, y, c);
    }
  }
  // Recolours every filled pixel: fn(x, y) returns a colour or null to keep it.
  paint(fn) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.on(x, y)) { const c = fn(x, y); if (c) this.set(x, y, c); } }
  outline(c) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++)
      if (!this.on(x, y) && (this.on(x - 1, y) || this.on(x + 1, y) || this.on(x, y - 1) || this.on(x, y + 1))) add.push(x, y);
    for (let i = 0; i < add.length; i += 2) this.set(add[i], add[i + 1], c);
  }
  blit(src, dx, dy) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4; if (src.d[i + 3]) this.set(dx + x, dy + y, [src.d[i], src.d[i + 1], src.d[i + 2], src.d[i + 3]]);
    }
  }
}

const shade = (c, k) => [clamp(Math.round(c[0] * k), 0, 255), clamp(Math.round(c[1] * k), 0, 255), clamp(Math.round(c[2] * k), 0, 255), c[3]];
const W = hex('#ffffff'), SNOW = hex('#f4f8fb'), SNOW2 = hex('#cfdce8'), RED = hex('#c8323a'), RED_D = hex('#8e1f28'), GOLD = hex('#f2c340'), GOLD_L = hex('#ffe48a'), GOLD_D = hex('#b8862a'), PINE = hex('#2f8a4a');

const FONT = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111', '+': '000010111010000',
};
function glyphs(p, str, x, y, c) {
  for (const ch of str) { const g = FONT[ch]; for (let i = 0; i < 15; i++) if (g[i] === '1') p.set(x + i % 3, y + (i / 3 | 0), c); x += 4; }
}

// The ladder. Each icon is drawn on a 20x20 buffer, then outlined in a dark shade of the tile colour.
const TIERS = [null,
  { name: 'Snowflake', bg: '#d4ebf5', ol: '#4f86ad', glow: '#bfe6ff', icon(p) {
    const B = hex('#8cc8ec');
    p.line(4, 4, 14, 14, B); p.line(14, 4, 4, 14, B); p.line(9, 1, 9, 17, W); p.line(1, 9, 17, 9, W);
    for (const [a, b] of [[8, 5], [7, 4], [10, 5], [11, 4]]) { p.set(a, b, W); p.set(a, 18 - b, W); p.set(b, a, W); p.set(18 - b, a, W); }
    p.disc(9.5, 9.5, 1.8, B); p.set(9, 9, W);
  } },
  { name: 'Candy Cane', bg: '#f6e6d6', ol: '#7a1a1a', glow: '#ff9a9a', icon(p) {
    const path = [[7, 17.5], [7, 7]];
    for (let a = 180; a >= 0; a -= 15) path.push([10.5 + Math.cos(a * Math.PI / 180) * 3.5, 7 - Math.sin(a * Math.PI / 180) * 3.5]);
    path.push([14, 10]);
    p.thick(path, 1.7, W);
    p.paint((x, y) => (((x - y) % 5) + 5) % 5 < 2 ? hex('#d42a2a') : null);
    p.set(6, 9, hex('#ffffff')); p.set(6, 13, hex('#ffffff'));
  } },
  { name: 'Mitten', bg: '#8cc7b5', ol: '#5a1018', glow: '#ff7a7a', icon(p) {
    p.rrect(6, 2, 10, 13, 4, RED); p.ell(4, 9.5, 2.3, 3.4, RED); p.rect(5, 8, 2, 5, RED);
    p.paint((x, y) => x >= 14 && y >= 5 && y <= 13 ? RED_D : null);
    p.line(6, 7, 6, 11, RED_D);
    p.rrect(3, 13, 12, 5, 2, SNOW); p.rect(4, 17, 10, 1, SNOW2);
    for (const [x, y] of [[9, 5], [12, 8], [9, 10], [13, 4]]) p.set(x, y, SNOW);
    p.set(8, 4, hex('#ff8080'));
  } },
  { name: 'Bell', bg: '#3d7f58', ol: '#3a2406', glow: '#ffd86a', icon(p) {
    p.disc(9.5, 8.5, 5, GOLD); p.poly([[4.5, 8.5], [14.5, 8.5], [17, 15], [2, 15]], GOLD);
    p.paint((x, y) => x >= 12 && y >= 6 ? GOLD_D : null);
    p.rect(2, 14, 16, 2, GOLD_D); p.disc(9.5, 17, 1.6, hex('#6a4a10'));
    p.line(6, 6, 5, 12, GOLD_L); p.set(7, 5, GOLD_L);
    p.disc(7, 3, 1.6, RED); p.disc(12, 3, 1.6, RED); p.rect(9, 2, 2, 3, RED_D);
  } },
  { name: 'Gingerbread Man', bg: '#f0d4a4', ol: '#4a2008', glow: '#ffb070', icon(p) {
    const G = hex('#b8692e');
    p.disc(9.5, 4.6, 3.4, G); p.rrect(6, 7, 8, 7, 2, G); p.rrect(2, 8, 16, 3, 1.5, G);
    p.rrect(5, 12, 4, 6, 1.5, G); p.rrect(11, 12, 4, 6, 1.5, G);
    p.paint((x, y) => x >= 13 && y >= 8 ? hex('#9a5524') : null);
    p.set(8, 4, hex('#2a1206')); p.set(11, 4, hex('#2a1206'));
    p.set(8, 5, W); p.set(9, 6, W); p.set(10, 6, W); p.set(11, 5, W);
    p.rect(9, 9, 2, 1, hex('#e03030')); p.rect(9, 11, 2, 1, hex('#3aa050'));
    for (let y = 8; y <= 10; y++) { p.set(4, y, W); p.set(15, y, W); }
    p.rect(5, 16, 4, 1, W); p.rect(11, 16, 4, 1, W);
  } },
  { name: 'Ornament', bg: '#2e4a86', ol: '#1a0814', glow: '#ff6a78', icon(p) {
    p.disc(9.5, 11, 6.6, hex('#d8303a'));
    p.paint((x, y) => (x - 9.5) * .6 + (y - 11) > 3.4 ? hex('#9a1a26') : null);
    p.paint((x, y) => y === 10 || y === 11 ? ((x + y) % 3 === 0 ? GOLD_L : GOLD) : null);
    p.paint((x, y) => y === 14 && x % 2 ? GOLD : null);
    p.rect(7, 3, 6, 2, GOLD); p.rect(7, 4, 6, 1, GOLD_D); p.rect(9, 1, 2, 2, GOLD_D);
    p.disc(7, 8, 1.5, hex('#ff8a80')); p.set(6, 7, W);
  } },
  { name: 'Stocking', bg: '#6a3a75', ol: '#2a0610', glow: '#ff8a8a', icon(p) {
    p.rect(6, 5, 7, 8, RED); p.rrect(6, 10, 12, 7, 3, RED);
    p.paint((x, y) => y === 8 || y === 9 ? PINE : null);
    p.paint((x, y) => x >= 15 && y >= 10 ? SNOW : x <= 8 && y >= 15 ? SNOW : null);
    p.paint((x, y) => x === 12 && y < 12 ? RED_D : null);
    p.rrect(5, 1, 9, 5, 2, SNOW); p.rect(6, 5, 7, 1, SNOW2);
  } },
  { name: 'Present', bg: '#e0a83c', ol: '#3a1c0a', glow: '#ffd060', icon(p) {
    const Gr = hex('#2f9a4a');
    p.rect(3, 10, 14, 8, Gr); p.rect(15, 10, 2, 8, hex('#1f6a32'));
    p.rrect(2, 7, 16, 4, 1, hex('#45b862')); p.rect(3, 7, 14, 1, hex('#7ad890'));
    p.rect(9, 7, 2, 11, hex('#e0303a')); p.rect(2, 9, 16, 1, hex('#b02028'));
    p.ring(6.5, 4.5, 2.8, 1.4, hex('#e0303a')); p.ring(13.5, 4.5, 2.8, 1.4, hex('#e0303a')); p.rect(9, 4, 2, 3, hex('#b02028'));
  } },
  { name: 'Reindeer', bg: '#5d8bbf', ol: '#2a1408', glow: '#ff4050', icon(p) {
    const Br = hex('#9a5a30'), T = hex('#e0bc80');
    p.thick([[7, 6], [5, 1]], .6, T); p.thick([[5.5, 3], [3, 2]], .6, T); p.thick([[12, 6], [14, 1]], .6, T); p.thick([[13.5, 3], [16, 2]], .6, T);
    p.ell(3.5, 8, 2.4, 1.3, Br); p.ell(15.5, 8, 2.4, 1.3, Br); p.set(3, 8, hex('#e8a890')); p.set(16, 8, hex('#e8a890'));
    p.ell(9.5, 10, 4.8, 5.3, Br);
    p.paint((x, y) => x >= 12 && y >= 7 ? hex('#7a4422') : null);
    p.ell(9.5, 13.6, 3.6, 2.6, hex('#d4a070'));
    p.set(7, 9, hex('#1a0a05')); p.set(12, 9, hex('#1a0a05')); p.set(7, 8, W);
    p.disc(9.5, 12.4, 1.9, hex('#ff3040')); p.set(9, 12, hex('#ffa0a0'));
  } },
  { name: 'Santa Hat', bg: '#e8eef2', ol: '#4a0a10', glow: '#ffffff', icon(p) {
    const R = hex('#d4202c');
    p.poly([[3, 14], [16, 14], [14.5, 8], [16.5, 4.5], [12, 3.5], [7.5, 6]], R);
    p.paint((x, y) => x >= 12 && y >= 7 ? hex('#9a1420') : null);
    p.disc(16.5, 5, 2.4, SNOW); p.set(17, 6, SNOW2);
    p.rrect(2, 13, 16, 5, 2, SNOW); p.rect(3, 17, 14, 1, SNOW2);
    p.set(5, 13, SNOW2); p.set(11, 14, SNOW2); p.set(8, 9, hex('#ff5a5a')); p.set(9, 8, hex('#ff5a5a'));
  } },
  { name: 'Christmas Star', bg: '#1f2a5c', ol: '#7a4a00', glow: '#ffe070', icon(p) {
    const pts = [];
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 3.9 : 9.2; pts.push([9.5 + Math.cos(a) * r, 10.3 + Math.sin(a) * r]); }
    p.poly(pts, hex('#ffd23a'));
    p.paint((x, y) => x < 9.5 && y < 10.5 ? hex('#fff3a0') : x >= 9.5 && y >= 10.5 ? hex('#e09a1a') : null);
    p.set(9, 9, W); p.set(10, 9, W); p.set(9, 10, W); p.set(10, 10, W);
  } },
];
for (let i = 1; i < TIERS.length; i++) TIERS[i].glowRGB = rgbF(TIERS[i].glow);

// ---- atlas layout (art pixels)
const T = 30, GAP = 4, BOARD = 4 * T + 5 * GAP;            // 140
const FRAME_PAD = 6, FRAME = BOARD + FRAME_PAD * 2;          // 152
const SPR = {};
const atlas = new Pix(512, 512);
function region(name, x, y, w, h) { SPR[name] = { x, y, w, h }; }

function drawTile(tier) {
  const t = TIERS[tier], bg = hex(t.bg), p = new Pix(T, T);
  p.rrect(0, 0, T, T, 4, shade(bg, .68)); p.rrect(0, 0, T, T - 2, 4, bg);
  p.rect(4, 1, T - 8, 1, shade(bg, 1.12)); p.rect(1, 4, 1, T - 10, shade(bg, 1.06));
  const r = mulberry32(tier * 977);
  for (let i = 0; i < 7; i++) p.set(3 + r() * (T - 6), 3 + r() * (T - 8), shade(bg, 1.08));
  const ic = new Pix(20, 20); t.icon(ic); ic.outline(hex(t.ol));
  p.blit(ic, 5, 1);
  const lum = (bg[0] * .3 + bg[1] * .59 + bg[2] * .11) / 255, str = String(2 ** tier), w = str.length * 4 - 1, x = Math.floor((T - w) / 2);
  const nc = lum > .55 ? shade(bg, .38) : hex('#fff4e0');
  glyphs(p, str, x, 22, nc);
  return p;
}
function drawFrame() {
  const p = new Pix(FRAME + 4, FRAME + 8), fx = 2, fy = 6;
  const wood = hex('#6b3a22'), woodL = hex('#8a5030'), woodD = hex('#4a2414');
  p.rrect(fx, fy, FRAME, FRAME, 8, woodD); p.rrect(fx, fy, FRAME, FRAME - 2, 8, wood);
  p.rrect(fx + 1, fy + 1, FRAME - 2, FRAME - 4, 7, woodL); p.rrect(fx + 2, fy + 2, FRAME - 4, FRAME - 5, 6, wood);
  const r = mulberry32(42);
  for (let i = 0; i < 60; i++) { const x = fx + 2 + r() * (FRAME - 4) | 0, y = fy + 2 + r() * (FRAME - 4) | 0; if (p.on(x, y)) p.set(x, y, shade(wood, .88)); }
  const bx = fx + FRAME_PAD, by = fy + FRAME_PAD, field = hex('#24344f');
  p.rrect(bx - 1, by - 1, BOARD + 2, BOARD + 2, 6, woodD); p.rrect(bx, by, BOARD, BOARD, 5, field);
  for (let i = 0; i < 16; i++) {
    const x = bx + GAP + (i % 4) * (T + GAP), y = by + GAP + (i / 4 | 0) * (T + GAP);
    p.rrect(x, y, T, T, 4, hex('#1b2840')); p.rect(x + 3, y, T - 6, 1, hex('#141e31')); p.rect(x + 4, y + T - 1, T - 8, 1, hex('#2c4060'));
  }
  // snow resting on the top of the frame
  for (let x = fx + 4; x < fx + FRAME - 3; x++) {
    const hgt = Math.round(2.2 + Math.sin(x * .23) * 1.1 + Math.sin(x * .071 + 1) * 1.3), edge = x < fx + 8 || x > fx + FRAME - 8 ? 1 : 0;
    for (let y = fy - hgt + edge; y <= fy + 2; y++) p.set(x, y, y >= fy + 1 ? SNOW2 : SNOW);
    p.set(x, fy - hgt + edge, W);
  }
  for (const [x, len] of [[34, 3], [61, 2], [97, 4], [128, 2]]) { p.rect(fx + x, fy + 3, 2, len, SNOW2); p.rect(fx + x, fy + 3, 1, len - 1, SNOW); }
  // holly sprig on the top-left corner
  const L = hex('#2f7a3a'), LD = hex('#1f5428');
  p.poly([[fx - 1, fy + 3], [fx + 6, fy - 1], [fx + 13, fy + 1], [fx + 7, fy + 5]], L); p.line(fx + 1, fy + 3, fx + 11, fy + 1, LD);
  p.poly([[fx + 2, fy + 5], [fx + 4, fy + 12], [fx + 2, fy + 19], [fx - 1, fy + 11]], L); p.line(fx + 1, fy + 6, fx + 1, fy + 17, LD);
  p.disc(fx + 4, fy + 4, 1.7, hex('#d42030')); p.disc(fx + 7, fy + 5.5, 1.7, hex('#e03040')); p.disc(fx + 4.5, fy + 7.5, 1.7, hex('#c01a28'));
  p.set(fx + 3, fy + 3, hex('#ff9090')); p.set(fx + 6, fy + 5, hex('#ff9090'));
  return p;
}
function drawCandle() {
  const p = new Pix(11, 22), c = hex('#f3e6c8'), cd = hex('#cdb994');
  p.rect(3, 4, 5, 14, c); p.rect(6, 4, 2, 14, cd); p.rect(3, 4, 5, 1, hex('#fff6e0'));
  p.rect(2, 4, 1, 3, c); p.rect(3, 8, 1, 2, hex('#fff6e0'));
  p.rect(5, 2, 1, 2, hex('#3a2a20'));
  p.rect(0, 18, 11, 2, GOLD); p.rect(1, 20, 9, 2, GOLD_D); p.rect(0, 18, 11, 1, GOLD_L);
  return p;
}
function drawFlame(k) {
  const p = new Pix(7, 10);
  const lean = [0, .6, -.5][k], tall = [0, .8, .4][k];
  p.poly([[3.5 + lean * 1.6, 0 - tall], [6, 6], [5.4, 8.5], [1.6, 8.5], [1, 6]], hex('#ffb340'));
  p.poly([[3.5 + lean, 2.5 - tall * .5], [4.9, 6.5], [4.3, 8.5], [2.7, 8.5], [2.1, 6.5]], hex('#fff3a0'));
  p.set(3, 9, hex('#6aa0ff'));
  return p;
}

// ---- the Christmas tree (Milestone 2). Foliage, trunk, bucket and the unlit light wires are baked into one sprite;
// decorations, bulbs and the star are drawn on top at run time so they can appear one by one.
const TREE_W = 76, TREE_H = 126, TREE_CX = 38, TREE_TIP = 8, STAR_Y = 5;
const LAYERS = [[TREE_TIP, 34, 13], [22, 56, 22], [40, 80, 30], [60, 104, 37]];            // [top, bottom, half width at the bottom]
const STRANDS = [[31, 21, 47, 27, 2], [23, 42, 55, 48, 3], [19, 62, 60, 70, 3], [14, 85, 63, 95, 3]];  // x0 y0 x1 y1 sag, top to bottom
const BULB_COLS = ['#ff4a4a', '#ffd040', '#6aff8a', '#6ab8ff', '#ff8ad8'];
const TREE = { bulbs: [], decos: [] };
const inLayer = ([top, bot, hw], x, y) => {
  const cx = x + .5 - TREE_CX, cy = y + .5, yb = bot - Math.abs(Math.sin(cx * .45)) * 2.6;
  return cy >= top && cy <= yb && Math.abs(cx) <= hw * (cy - top) / (bot - top) + .6;
};
function strandPts([x0, y0, x1, y1, sag], step) {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / step)), out = [];
  for (let i = 0; i <= n; i++) { const u = i / n; out.push([lerp(x0, x1, u), lerp(y0, y1, u) + Math.sin(Math.PI * u) * sag]); }
  return out;
}
function drawTree() {
  const p = new Pix(TREE_W, TREE_H), fol = new Uint8Array(TREE_W * TREE_H), r = mulberry32(1225);
  const PL = hex('#4caa62'), PM = hex('#2f8a4a'), PD = hex('#1d6034'), PS = hex('#143f22');
  p.rect(34, 98, 8, 14, hex('#5a3418')); p.rect(39, 98, 3, 14, hex('#3e220e'));
  p.poly([[25, 111], [51, 111], [48, 125], [28, 125]], hex('#b8242c'));
  p.paint((x, y) => x >= 42 && y >= 111 ? hex('#8a1820') : x <= 29 && y >= 111 ? hex('#d23a40') : null);
  p.rect(24, 109, 28, 3, GOLD); p.rect(24, 109, 28, 1, GOLD_L); p.rect(44, 110, 8, 2, GOLD_D); p.rect(27, 119, 22, 1, GOLD_D);
  for (let i = LAYERS.length - 1; i >= 0; i--) {
    const Ly = LAYERS[i], [top, bot, hw] = Ly;
    for (let y = 0; y < TREE_H; y++) for (let x = 0; x < TREE_W; x++)          // this layer's shadow on the one below
      if (fol[y * TREE_W + x] && inLayer(Ly, x, y - 2) && !inLayer(Ly, x, y)) p.set(x, y, PS);
    for (let y = 0; y < TREE_H; y++) for (let x = 0; x < TREE_W; x++) {
      if (!inLayer(Ly, x, y)) continue;
      const half = Math.max(1, hw * (y + .5 - top) / (bot - top)), u = (x + .5 - TREE_CX) / half, d = (x + y) & 1;
      let c = u < -.5 ? PL : u < -.3 ? (d ? PL : PM) : u < .3 ? PM : u < .5 ? (d ? PM : PD) : PD;
      const n = r(); if (n < .07) c = shade(c, 1.2); else if (n < .14) c = shade(c, .8);
      if (!inLayer(Ly, x, y - 1) && u < .3 && r() < .8) c = r() < .55 ? SNOW : SNOW2;   // snow along the upper left edges
      else if (!inLayer(Ly, x, y + 1) && r() < .25) c = SNOW2;                          // and a little on the tips
      p.set(x, y, c); fol[y * TREE_W + x] = 1;
    }
  }
  const wire = hex('#16220f');
  STRANDS.forEach((st, k) => {
    for (const [x, y] of strandPts(st, .5)) if (fol[(y | 0) * TREE_W + (x | 0)]) p.set(x, y, wire);
    const pts = strandPts(st, 5);
    let n = 0;
    pts.forEach(([x, y], i) => {
      if (i === 0 || i === pts.length - 1) return;
      const c = rgbF(BULB_COLS[(i + k * 2) % BULB_COLS.length]);
      TREE.bulbs.push({ x: Math.round(x) - 1, y: Math.round(y), k, i: n++, c, dim: c.map(v => v * .32) });
    });
  });
  TREE.fol = fol;
  return p;
}
// Small treasures that hang on the tree: one kind per tier, drawn with a 1 px dark outline so they read on the pine.
function mini(w, h, fn, ol = '#1a0e08') { const p = new Pix(w + 2, h + 2), q = new Pix(w, h); fn(q); p.blit(q, 1, 1); p.outline(hex(ol)); return p; }
const MINIS = {
  dCane: mini(3, 5, p => { p.set(1, 0, RED); p.set(2, 0, W); p.set(0, 1, W); p.set(2, 1, RED); p.set(0, 2, RED); p.set(0, 3, W); p.set(0, 4, RED); }),
  dMitten: mini(4, 5, p => { p.rect(1, 0, 3, 3, RED); p.set(0, 1, RED); p.set(3, 1, RED_D); p.set(3, 2, RED_D); p.rect(1, 3, 3, 2, SNOW); p.set(3, 4, SNOW2); }),
  dBell: mini(5, 5, p => { p.set(2, 0, RED); p.rect(1, 1, 3, 2, GOLD); p.rect(0, 3, 5, 1, GOLD); p.set(3, 1, GOLD_D); p.set(3, 2, GOLD_D); p.set(4, 3, GOLD_D); p.set(1, 1, GOLD_L); p.set(2, 4, hex('#6a4a10')); }),
  dGinger: mini(5, 6, p => { const G = hex('#b8692e'); p.rect(1, 0, 3, 2, G); p.rect(0, 2, 5, 1, G); p.rect(1, 3, 3, 1, G); p.set(1, 4, G); p.set(3, 4, G); p.set(1, 5, G); p.set(3, 5, G); p.set(2, 3, W); p.set(1, 1, hex('#2a1206')); p.set(3, 1, hex('#2a1206')); }),
  dBauble: mini(5, 6, p => { p.set(2, 0, hex('#d8d0b0')); p.disc(2.5, 3.5, 2.5, hex('#d0d0d0')); p.paint((x, y) => x + y >= 6 ? hex('#909090') : null); p.set(1, 2, W); }),
  dStock: mini(4, 6, p => { p.rect(0, 0, 3, 1, SNOW); p.rect(0, 1, 2, 3, RED); p.rect(0, 4, 4, 1, RED); p.rect(1, 5, 3, 1, RED); p.set(3, 4, RED_D); p.set(1, 2, PINE); p.set(0, 2, PINE); }),
  dDeer: mini(5, 5, p => { const B = hex('#9a5a30'), Tn = hex('#e0bc80'); p.set(0, 0, Tn); p.set(4, 0, Tn); p.set(1, 1, Tn); p.set(3, 1, Tn); p.rect(1, 2, 3, 2, B); p.set(2, 4, hex('#ff3040')); p.set(1, 2, hex('#1a0a05')); p.set(3, 2, hex('#1a0a05')); }),
  dGift1: mini(14, 12, p => { const R = hex('#e0303a'); p.rect(0, 4, 14, 8, hex('#2f9a4a')); p.rect(11, 4, 3, 8, hex('#1f6a32')); p.rect(0, 4, 14, 1, hex('#5ac070'));
    p.rect(6, 4, 2, 8, R); p.rect(0, 7, 14, 1, hex('#b02028')); p.ring(4.5, 2.5, 2.4, 1.2, R); p.ring(9.5, 2.5, 2.4, 1.2, R); p.rect(6, 2, 2, 2, hex('#b02028')); }),
  dGift2: mini(11, 9, p => { p.rect(0, 2, 11, 7, hex('#d8303a')); p.rect(8, 2, 3, 7, hex('#9a1a26')); p.rect(0, 2, 11, 1, hex('#ff6a6a'));
    p.rect(5, 2, 1, 7, GOLD); p.rect(0, 5, 11, 1, GOLD); p.set(3, 1, GOLD); p.set(4, 0, GOLD); p.set(6, 0, GOLD); p.set(7, 1, GOLD); }),
  dGift3: mini(8, 7, p => { p.rect(0, 0, 8, 7, hex('#4a78c8')); p.rect(6, 0, 2, 7, hex('#2e4a86')); p.rect(0, 0, 8, 1, hex('#7aa8f0')); p.rect(3, 0, 2, 7, SNOW); p.rect(0, 3, 8, 1, SNOW); }),
  dHat: mini(9, 8, p => { const R = hex('#d4202c'); p.poly([[1, 6], [8, 6], [7, 3], [8, 1], [5, 0], [2, 2]], R); p.paint((x, y) => x >= 6 && y >= 3 ? hex('#9a1420') : null); p.disc(8, 1.2, 1.3, SNOW); p.rect(0, 5, 9, 3, SNOW); p.rect(1, 7, 7, 1, SNOW2); }, '#3a0a10'),
};
const BAUBLE_TINTS = ['#ff4a50', '#ffd040', '#5aa0ff', '#e080ff', '#ff9a40'].map(rgbF);
// Where each tier's treasures hang: seeded spots over the visible pine, clear of the light wires, the tip and each
// other, then dealt out to the tiers in a shuffled order so every kind spreads over the whole tree.
function placeDecos() {
  const fol = TREE.fol, r = mulberry32(2026), taken = TREE.bulbs.map(b => [b.x + 1, b.y + 1, 3]);
  const pine = (x, y) => x >= 0 && y >= 0 && x < TREE_W && y < TREE_H && fol[(y | 0) * TREE_W + (x | 0)];
  const plan = [[2, 'dCane', 3], [3, 'dMitten', 2], [4, 'dBell', 3], [5, 'dGinger', 2], [6, 'dBauble', 5], [7, 'dStock', 2], [9, 'dDeer', 2]];
  const bag = plan.flatMap(([tier, name, n]) => Array.from({ length: n }, (_, k) => ({ tier, name, k })));
  for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  const spots = [];
  for (let gap = 8; spots.length < bag.length && gap >= 4; gap--)
    for (let tries = 0; tries < 4000 && spots.length < bag.length; tries++) {
      const x = Math.round(5 + r() * (TREE_W - 10)), y = Math.round(14 + r() * 90);
      if (![[-2, -3], [2, -3], [-2, 3], [2, 3], [0, 0]].every(([dx, dy]) => pine(x + dx, y + dy))) continue;
      if (Math.hypot(x - TREE_CX, y - TREE_TIP) < 12 || !taken.every(([tx, ty, tr]) => Math.hypot(x - tx, y - ty) > tr + gap * .6)) continue;
      taken.push([x, y, gap * .5]); spots.push([x, y]);
    }
  for (let tier = 2; tier <= 10; tier++) TREE.decos[tier] = [];
  bag.forEach(({ tier, name, k }, i) => {
    if (!spots[i]) return;
    const [x, y] = spots[i];
    TREE.decos[tier].push({ spr: name, x, y, c: tier === 6 ? BAUBLE_TINTS[k % BAUBLE_TINTS.length] : [1, 1, 1], glow: tier === 9 ? [0, 2] : null });
  });
  TREE.decos[8] = [{ spr: 'dGift1', x: 15, y: 119 }, { spr: 'dGift2', x: 58, y: 120 }, { spr: 'dGift3', x: 69, y: 121 }].map(d => ({ ...d, c: [1, 1, 1] }));
  TREE.decos[10] = [{ spr: 'dHat', x: TREE_CX + 1, y: TREE_TIP - 2, c: [1, 1, 1] }];
}
function buildAtlas() {
  for (let t = 1; t < TIERS.length; t++) { const x = (t - 1) * 32, y = 0; atlas.blit(drawTile(t), x, y); region('t' + t, x, y, T, T); }
  const fr = drawFrame(); atlas.blit(fr, 0, 32); region('frame', 0, 32, fr.w, fr.h);
  const cd = drawCandle(); atlas.blit(cd, 160, 32); region('candle', 160, 32, cd.w, cd.h);
  for (let k = 0; k < 3; k++) { const f = drawFlame(k); atlas.blit(f, 176 + k * 8, 32); region('flame' + k, 176 + k * 8, 32, f.w, f.h); }
  const sp = new Pix(7, 7); sp.rect(3, 0, 1, 7, W); sp.rect(0, 3, 7, 1, W); sp.rect(2, 2, 3, 3, W); atlas.blit(sp, 208, 32); region('spark', 208, 32, 7, 7);
  const sm = new Pix(3, 3); sm.rect(1, 0, 1, 3, W); sm.rect(0, 1, 3, 1, W); atlas.blit(sm, 216, 32); region('spark3', 216, 32, 3, 3);
  atlas.rect(220, 32, 4, 4, W); region('px', 221, 33, 2, 2);
  const fl = new Pix(3, 3); fl.rect(1, 0, 1, 3, [255, 255, 255, 200]); fl.rect(0, 1, 3, 1, [255, 255, 255, 200]); fl.set(1, 1, W); atlas.blit(fl, 226, 32); region('flake', 226, 32, 3, 3);

  // tree, its treasures and the star: packed in rows below the frame
  let px = 0, py = 204, rowH = 0;
  const put = (name, p) => { if (px + p.w > atlas.w) { px = 0; py += rowH + 1; rowH = 0; } atlas.blit(p, px, py); region(name, px, py, p.w, p.h); px += p.w + 1; rowH = Math.max(rowH, p.h); };
  put('tree', drawTree()); placeDecos();
  for (const [k, p] of Object.entries(MINIS)) put(k, p);
  const ic = new Pix(20, 20); TIERS[11].icon(ic);
  const star = new Pix(22, 22); star.blit(ic, 1, 1); star.outline(hex(TIERS[11].ol)); put('star', star);
  const ghost = new Pix(22, 22), solid = new Pix(22, 22); solid.blit(ic, 1, 1);
  for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++)
    if (solid.on(x, y) && !(solid.on(x - 1, y) && solid.on(x + 1, y) && solid.on(x, y - 1) && solid.on(x, y + 1))) ghost.set(x, y, GOLD_L);
  put('starGhost', ghost);
  for (const ch of Object.keys(FONT)) { const i = ch === '+' ? 10 : +ch, g = new Pix(3, 5); glyphs(g, ch, 0, 0, W); atlas.blit(g, 160 + i * 4, 60); region('g' + ch, 160 + i * 4, 60, 3, 5); }
}
buildAtlas();
const ATLAS = makeTex(atlas.w, atlas.h, atlas.d, false);
// An atlas sprite as a PNG data URL, for treasure pictures in the HTML toast and cards.
const ICONS = {};
function spriteURL(name) {
  if (ICONS[name]) return ICONS[name];
  const q = SPR[name], c = document.createElement('canvas'); c.width = q.w; c.height = q.h;
  const x2 = c.getContext('2d'), img = x2.createImageData(q.w, q.h);
  for (let y = 0; y < q.h; y++) img.data.set(atlas.d.subarray(((q.y + y) * atlas.w + q.x) * 4, ((q.y + y) * atlas.w + q.x + q.w) * 4), y * q.w * 4);
  x2.putImageData(img, 0, 0);
  return (ICONS[name] = c.toDataURL());
}
const icoTag = tier => `<img class="ico" alt="" src="${spriteURL('t' + tier)}">`;
// String lights around the wooden frame (offsets from the frame's top-left): along the top under the snow, down the sides, along the bottom.
const FRAME_BULBS = [];
{
  const cols = ['#ffd27a', '#ff5a5a', '#7aff9a', '#ffd27a', '#6ab8ff'].map(rgbF), e = FRAME - 3, add = (x, y) => FRAME_BULBS.push({ x, y, c: cols[FRAME_BULBS.length % cols.length] });
  for (let x = 12; x <= FRAME - 14; x += 10) add(x, 3);
  for (let y = 14; y <= FRAME - 16; y += 10) add(e - 1, y);
  for (let x = FRAME - 14; x >= 12; x -= 10) add(x, FRAME - 5);
  for (let y = FRAME - 16; y >= 14; y -= 10) add(1, y);
}
const GLOW = (() => {
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x + .5 - n / 2, y + .5 - n / 2) / (n / 2), a = Math.pow(clamp(1 - r, 0, 1), 1.8);
    const i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 255;
  }
  return makeTex(n, n, d, true);
})();

// Draw a sprite centred at (cx, cy), scaled by s.
function spr(name, cx, cy, s = 1, r = 1, g = 1, b = 1, a = 1, add = false) {
  const q = SPR[name], w = q.w * s, h = q.h * s;
  quad(ATLAS, add, Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), Math.round(h), q.x, q.y, q.x + q.w, q.y + q.h, r, g, b, a);
}
function sprTL(name, x, y, r = 1, g = 1, b = 1, a = 1, add = false) {
  const q = SPR[name]; quad(ATLAS, add, Math.round(x), Math.round(y), q.w, q.h, q.x, q.y, q.x + q.w, q.y + q.h, r, g, b, a);
}
function glow(cx, cy, size, r, g, b, a) { quad(GLOW, true, cx - size / 2, cy - size / 2, size, size, 0, 0, 64, 64, r, g, b, a); }
function box(x, y, w, h, c, a = 1, add = false) { const q = SPR.px; quad(ATLAS, add, x, y, w, h, q.x, q.y, q.x + q.w, q.y + q.h, c[0], c[1], c[2], a); }
function text(str, x, y, r, g, b, a, add) { for (const ch of str) { if (SPR['g' + ch]) sprTL('g' + ch, x, y, r, g, b, a, add); x += 4; } }
