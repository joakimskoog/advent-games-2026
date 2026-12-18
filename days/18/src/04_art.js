// =====================================================================================
//  Pixel art, painted by code into one atlas: a tiny pixel canvas (Pix) with rects, ellipses, polygons,
//  thick strokes and an automatic 1 px ink outline. Santa and his poses, presents, chimneys, icicles,
//  lamps, lanterns, the advent star, the bell, the market tree, the pixel font and props (glows,
//  sparkles). Each street's houses, stalls, cornices and church are painted into the atlas's lower
//  part when the street loads (paintStreetArt).
// =====================================================================================
class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  px(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); }
  rrect(x, y, w, h, c, r = 2) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const dx = Math.min(i, w - 1 - i), dy = Math.min(j, h - 1 - j); if (dx + dy >= r) this.px(x + i, y + j, c); }
  }
  ell(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.px(x, y, c);
    }
  }
  poly(pts, c) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
      const px = x + 0.5, py = y + 0.5; let ins = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) ins = !ins; }
      if (ins) this.px(x, y, c);
    }
  }
  line(x0, y0, x1, y1, c, w = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2));
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; if (w <= 1) this.px(x, y, c); else this.ell(x, y, w / 2, w / 2, c); }
  }
  outline(c) {
    const o = new Uint32Array(this.d), w = this.w, h = this.h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (this.d[y * w + x]) continue;
      if ((x > 0 && this.d[y * w + x - 1]) || (x < w - 1 && this.d[y * w + x + 1]) || (y > 0 && this.d[(y - 1) * w + x]) || (y < h - 1 && this.d[(y + 1) * w + x])) o[y * w + x] = c;
    }
    this.d = o; return this;
  }
  over(x, y, c) { if (this.get(Math.round(x), Math.round(y))) this.px(x, y, c); }
  overIf(x, y, c, was) { if (this.get(Math.round(x), Math.round(y)) === was) this.px(x, y, c); }
  blit(src, x, y) { for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) { const v = src.d[j * src.w + i]; if (v) this.px(x + i, y + j, v); } }
}

// ---- the atlas: a shelf packer over one big Pix
const ATL = { W: 1024, H: 1024, lvlY: 0, pix: null, x: 1, y: 1, rowH: 0, white: [0, 0] };
function addSpr(p, ax = p.w >> 1, ay = p.h - 1) {
  if (ATL.x + p.w + 1 > ATL.W) { ATL.x = 1; ATL.y += ATL.rowH + 1; ATL.rowH = 0; }
  if (ATL.y + p.h + 1 > ATL.H) throw new Error('atlas full');
  const A = ATL.pix;
  for (let y = 0; y < p.h; y++) A.d.set(p.d.subarray(y * p.w, y * p.w + p.w), (ATL.y + y) * A.w + ATL.x);
  const s = { x: ATL.x, y: ATL.y, w: p.w, h: p.h, ax, ay, pix: p };
  ATL.x += p.w + 1; ATL.rowH = Math.max(ATL.rowH, p.h);
  return s;
}

// ---- a 3x5 pixel font with a baked outline (pops over the scene)
const FONT = {
  '0': '###/#.#/#.#/#.#/###', '1': '.#./##./.#./.#./###', '2': '###/..#/###/#../###', '3': '###/..#/.##/..#/###', '4': '#.#/#.#/###/..#/..#', '5': '###/#../###/..#/###',
  '6': '###/#../###/#.#/###', '7': '###/..#/.#./.#./.#.', '8': '###/#.#/###/#.#/###', '9': '###/#.#/###/..#/###', '+': '.../.#./###/.#./...', '-': '.../.../###/.../...', '!': '.#./.#./.#./.../.#.',
  '.': '.../.../.../.../.#.', "'": '.#./.#./.../.../...', '?': '###/..#/.##/.../.#.', ':': '.../.#./.../.#./...', '/': '..#/..#/.#./#../#..', '<': '..#/.#./#../.#./..#', '>': '#../.#./..#/.#./#..', '^': '.#./#.#/.../.../...', ',': '.../.../.../.#./#..',
  A: '.#./#.#/###/#.#/#.#', B: '##./#.#/##./#.#/##.', C: '.##/#../#../#../.##', D: '##./#.#/#.#/#.#/##.', E: '###/#../##./#../###', F: '###/#../##./#../#..', G: '.##/#../#.#/#.#/.##',
  H: '#.#/#.#/###/#.#/#.#', I: '###/.#./.#./.#./###', J: '..#/..#/..#/#.#/.#.', K: '#.#/##./#../##./#.#', L: '#../#../#../#../###', M: '#.#/###/###/#.#/#.#', N: '##./#.#/#.#/#.#/#.#',
  O: '.#./#.#/#.#/#.#/.#.', P: '##./#.#/##./#../#..', Q: '.#./#.#/#.#/##./.##', R: '##./#.#/##./#.#/#.#', S: '.##/#../.#./..#/##.', T: '###/.#./.#./.#./.#.', U: '#.#/#.#/#.#/#.#/###',
  V: '#.#/#.#/#.#/#.#/.#.', W: '#.#/#.#/###/###/#.#', X: '#.#/#.#/.#./#.#/#.#', Y: '#.#/#.#/.#./.#./.#.', Z: '###/..#/.#./#../###', ' ': '.../.../.../.../...',
};
const GLYPH = {};
function paintFont() {
  for (const ch in FONT) {
    const rows = FONT[ch].split('/'), p = new Pix(5, 7);
    rows.forEach((r, y) => { for (let x = 0; x < 3; x++) if (r[x] === '#') p.px(x + 1, y + 1, WHITE); });
    GLYPH[ch] = addSpr(p.outline(C.ink), 0, 0);
  }
}

function paintProps() {
  let p = new Pix(1, 1); p.d[0] = WHITE; SPR.dot = addSpr(p, 0, 0); ATL.white = [SPR.dot.x, SPR.dot.y];
  for (const r of [2, 3, 4]) { p = new Pix(r * 2 + 2, r * 2 + 2); p.ell(r + 1, r + 1, r + 0.2, r + 0.2, WHITE); SPR['puff' + r] = addSpr(p, r + 1, r + 1); }
  p = new Pix(5, 5); for (const [x, y] of [[2, 0], [2, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [2, 3], [2, 4], [1, 1], [3, 1], [1, 3], [3, 3]]) p.px(x, y, (x === 2 || y === 2) ? WHITE : col('#ffffff', 0.5)); SPR.sparkle = addSpr(p, 2, 2);
  p = new Pix(9, 9); for (let i = 0; i < 9; i++) { const a = Math.abs(i - 4); const c = col('#ffffff', a === 0 ? 1 : a < 2 ? 0.8 : a < 3 ? 0.45 : 0.2); p.px(i, 4, c); p.px(4, i, c); } p.px(3, 3, col('#ffffff', 0.5)); p.px(5, 5, col('#ffffff', 0.5)); p.px(3, 5, col('#ffffff', 0.5)); p.px(5, 3, col('#ffffff', 0.5));
  SPR.twinkle = addSpr(p, 4, 4);
  // glows: banded radial falloff so light also reads as pixel art
  for (const [name, r] of [['glow8', 8], ['glow16', 16], ['glow32', 32]]) {
    p = new Pix(r * 2, r * 2);
    for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) { const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r; if (d < 1) { const a = Math.round(Math.pow(1 - d, 1.8) * 6) / 6; if (a > 0) p.px(x, y, col('#ffffff', a)); } }
    SPR[name] = addSpr(p, r, r);
  }
  // a ring (the pulse when a bulb is pressed)
  p = new Pix(32, 32); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16); if (d > 13.5 && d < 15.5) p.px(x, y, col('#ffffff', d > 14 && d < 15 ? 1 : 0.5)); }
  SPR.ring = addSpr(p, 16, 16);
  // a big soft ring (the hit target) and a filled disc (the pressed pad)
  p = new Pix(28, 28); for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) { const d = Math.hypot(x + 0.5 - 14, y + 0.5 - 14); if (d > 10.5 && d < 13.5) p.px(x, y, col('#ffffff', d > 11.2 && d < 12.8 ? 1 : 0.45)); }
  SPR.target = addSpr(p, 14, 14);
  p = new Pix(28, 28); for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) { const d = Math.hypot(x + 0.5 - 14, y + 0.5 - 14); if (d < 11) p.px(x, y, col('#ffffff', d < 8 ? 0.5 : 0.3)); }
  SPR.disc = addSpr(p, 14, 14);
}

const SPR = { santa: {}, gift: [], gift9: [] };
const hash2 = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

// =====================================================================================
//  Santa, 18x22, side view facing right (drawn mirrored for left), anchored between his feet.
//  o.legs: [back leg dx, lift], [front leg dx, lift]; o.arm: down | front | up | back | both (both arms up);
//  o.blink, o.dizzy (eyes as x), o.bob (body 1 px lower), o.hatBack (the hat flies back when falling).
// =====================================================================================
function paintSanta(o = {}) {
  const p = new Pix(18, 22), by = o.bob ? 1 : 0;
  const legs = o.legs || [[0, 0], [0, 0]];
  // legs: red trousers, black boots; the back leg is a shade darker
  legs.forEach(([dx, lift], k) => {
    const lx = (k ? 9 : 6) + dx, c = k ? C.suit : C.suitD, top = 17 + by;
    p.rect(lx, top, 2, Math.max(1, 3 - lift), c);
    p.rect(lx, 19 - lift, 3, 2, C.boot); p.px(lx + 3, 20 - lift, C.boot);
  });
  // the sack on his back, bulging over the shoulder
  p.ell(3.6, 10 + by, 3.6, 4.3, C.sack); p.ell(2.6, 9 + by, 1.6, 2, C.sackL); p.rect(1, 13 + by, 5, 1, C.sackD);
  p.rect(3, 5 + by, 2, 2, C.sackD); p.px(2, 5 + by, C.sackD); p.px(5, 6 + by, C.gold);
  // the coat: round belly forward, white fur hem, black belt, gold buckle
  p.rect(5, 9 + by, 7, 8, C.suit); p.ell(9.5, 13.2 + by, 4.6, 4.2, C.suit);
  p.rect(5, 9 + by, 2, 7, C.suitD); p.ell(11.5, 12 + by, 1.6, 2, C.suitL);
  p.rect(5, 16 + by, 9, 2, C.fur); p.rect(5, 17 + by, 9, 1, C.furS); p.rect(9, 9 + by, 1, 7, C.fur);
  p.rect(5, 13 + by, 9, 1, C.belt); p.rect(10, 12 + by, 2, 3, C.gold); p.px(10, 13 + by, C.belt);
  // the head: rosy face, white beard and moustache, eye
  p.ell(10.5, 6.5 + by, 2.7, 2.8, C.skin);
  p.ell(11, 9 + by, 3.2, 2.6, C.fur); p.ell(10.5, 10.5 + by, 2.4, 1.6, C.fur); p.px(9, 11 + by, C.furS); p.px(12, 10 + by, C.furS);
  p.rect(11, 7 + by, 3, 1, C.fur); p.px(13, 6 + by, C.cheek); p.px(13, 7 + by, C.fur);
  if (o.dizzy) { p.px(11, 4 + by, C.ink); p.px(12, 5 + by, C.ink); p.px(12, 4 + by, C.ink); p.px(11, 5 + by, C.ink); }
  else if (o.blink) p.rect(11, 5 + by, 2, 1, C.skinS);
  else { p.px(12, 5 + by, C.ink); p.px(12, 4 + by, C.ink); }
  p.rect(11, 3 + by, 2, 1, C.fur);
  // the hat: white fur band, a red cone flopping back, the pompom
  const hb = o.hatBack ? 1 : 0;
  p.rect(7, 2 + by, 7, 2, C.fur); p.rect(7, 3 + by, 7, 1, C.furS);
  p.poly([[7, 2 + by], [13.5, 2 + by], [10 - hb, -0.5 + by], [5 - hb * 2, 0.5 + by + hb]], C.suit);
  p.ell(4.2 - hb * 2, 1.2 + by + hb, 1.5, 1.5, C.fur);
  // the near arm: a red sleeve with a white cuff and a black mitten
  const arm = (x1, y1) => { p.line(9, 10 + by, x1, y1 + by, C.suit, 2); p.px(x1, y1 + by, C.belt); p.px(x1 + (x1 > 9 ? -1 : 1), y1 + by + (y1 > 10 ? -1 : 1), C.fur); };
  const A = o.arm || 'down';
  if (A === 'down') arm(10, 14); else if (A === 'front') arm(14, 11); else if (A === 'up') arm(13, 4); else if (A === 'back') arm(5, 13);
  else if (A === 'both') { p.line(6, 10 + by, 4, 4 + by, C.suitD, 2); p.px(4, 4 + by, C.belt); arm(13, 4); }
  return p.outline(C.ink);
}
// the landing squash: shorter and wider (resampled), anchored at the same feet
function squashPix(src) {
  const w = src.w + 2, h = src.h - 3, p = new Pix(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.px(x, y, src.get(Math.floor(x * src.w / w), Math.floor(y * src.h / h)));
  return p;
}
function paintSantas() {
  const S = SPR.santa, put = (k, o) => { const px = paintSanta(o); S[k] = addSpr(px, 8, 21); return px; };
  const stand = put('stand', {}); put('blink', { blink: true }); put('breathe', { bob: true });
  const q = squashPix(stand); S.squash = addSpr(q, 9, q.h - 1);
  // a four-frame run: legs apart, passing, apart the other way, passing; the arm swings
  put('run0', { legs: [[-2, 0], [2, 1]], arm: 'front' }); put('run1', { legs: [[0, 1], [0, 0]], arm: 'down', bob: true });
  put('run2', { legs: [[2, 1], [-2, 0]], arm: 'back' }); put('run3', { legs: [[0, 0], [0, 1]], arm: 'down', bob: true });
  put('jump', { legs: [[-1, 1], [2, 2]], arm: 'up' }); put('fall', { legs: [[-2, 0], [2, 1]], arm: 'front', hatBack: true });
  put('float', { legs: [[-1, 0], [1, 0]], arm: 'both', hatBack: true }); put('skid', { legs: [[-2, 0], [3, 0]], arm: 'back' });
  put('cheer', { arm: 'up' }); put('dizzy', { dizzy: true, arm: 'down' }); put('ring', { arm: 'up', legs: [[0, 0], [1, 1]] });
}

// ---- presents: a 7x7 box with a ribbon and a bow (falling down chimneys, bobbing over the waiting ones), and a 9x9 one
function paintGift(k, n) {
  const paper = [C.pR, C.pG, C.pB, C.pV][k], rib = [C.rR, C.rG, C.rB, C.rV][k], p = new Pix(n + 2, n + 4), m = (n + 2) >> 1;
  p.rect(1, 3, n, n, paper); p.rect(1, 3, n, 1, shade(paper, 1.25)); p.rect(1, n + 2, n, 1, shade(paper, 0.7));
  p.rect(m, 3, 1, n, rib); p.rect(1, 3 + (n >> 1), n, 1, rib);
  p.px(m - 1, 2, rib); p.px(m + 1, 2, rib); p.px(m - 2, 1, rib); p.px(m + 2, 1, rib); p.px(m, 2, shade(rib, 0.8));
  return addSpr(p.outline(C.ink), m, n + 3);
}
// ---- a chimney, 16x24: a stone cap under snow, brick body (the bottom is hidden behind the roof)
function paintChimney() {
  const p = new Pix(16, 26);
  p.rect(2, 4, 12, 22, C.brick);
  for (let y = 5; y < 26; y += 3) { p.rect(2, y, 12, 1, C.brickD); const o = (y / 3) & 1 ? 2 : 5; for (let x = 2 + o; x < 14; x += 6) p.px(x, y + 1, C.brickD), p.px(x, y + 2, C.brickD); }
  p.rect(2, 4, 1, 22, C.brickL); p.rect(13, 4, 1, 22, C.brickD);
  p.rect(1, 2, 14, 2, C.stone); p.rect(1, 3, 14, 1, C.stoneD);
  p.rect(1, 0, 14, 2, C.snow); p.px(0, 1, C.snow); p.px(15, 1, C.snowS); p.px(4, 2, C.snow); p.px(11, 2, C.snowS);
  p.rect(5, 1, 6, 1, C.ink2);   // the dark flue
  SPR.chimney = addSpr(p.outline(C.ink), 8, 1);
}
function paintIcicle() {
  const p = new Pix(5, 14);
  for (let y = 0; y < 13; y++) { const hw = Math.max(0, 2 - Math.floor(y / 4.5)); for (let x = 2 - hw; x <= 2 + hw; x++) p.px(x, y, x < 2 ? C.iceL : x > 2 ? C.iceD : C.ice); }
  SPR.icicle = addSpr(p.outline(C.ink), 2, 0);
}
// a street lamp, 9x40, its head lit separately
function paintLamp() {
  const p = new Pix(9, 40);
  p.rect(3, 9, 3, 31, C.iron); p.rect(3, 9, 1, 31, C.ironL); p.rect(1, 37, 7, 3, C.iron); p.rect(2, 20, 5, 1, C.iron);
  p.poly([[0, 3], [4.5, 0], [9, 3]], C.iron); p.rect(1, 3, 7, 5, C.glass); p.rect(4, 3, 1, 5, C.iron); p.rect(1, 8, 7, 1, C.iron); p.rect(0, 2, 9, 1, C.snow);
  SPR.lamp = addSpr(p.outline(C.ink), 4, 39);
  const q = new Pix(7, 5); for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) if (x !== 3) q.px(x, y, y < 2 ? C.warmL : C.warm);
  SPR.lampLit = addSpr(q, 0, 0);
}
// a checkpoint: a little lantern on a short post, unlit until Santa passes
function paintLantern() {
  const p = new Pix(9, 18);
  p.rect(3, 9, 3, 9, C.iron); p.rect(3, 9, 1, 9, C.ironL); p.rect(1, 16, 7, 2, C.iron);
  p.poly([[0, 3], [4, 0], [8, 3]], C.iron); p.rect(1, 3, 7, 5, C.glass); p.rect(4, 3, 1, 5, C.iron); p.rect(1, 8, 7, 1, C.iron); p.rect(0, 2, 9, 1, C.snow);
  SPR.lantern = addSpr(p.outline(C.ink), 4, 17);
}
// the goal: a big paper advent star on a pole (seven points, warm light)
function paintAdventStar() {
  const r1 = 9, r0 = 4, p = new Pix(21, 21), pts = [];
  for (let k = 0; k < 14; k++) { const a = -PI / 2 + k * PI / 7, r = k % 2 ? r0 : r1; pts.push([10.5 + Math.cos(a) * r, 10.5 + Math.sin(a) * r]); }
  p.poly(pts, C.warm); p.ell(10.5, 10.5, 3.5, 3.5, C.warmL);
  for (let k = 0; k < 7; k++) { const a = -PI / 2 + k * 2 * PI / 7; p.line(10.5, 10.5, 10.5 + Math.cos(a) * 7, 10.5 + Math.sin(a) * 7, C.goldL); }
  SPR.advent = addSpr(p.outline(C.goldD), 10, 10);
  const q = new Pix(3, 16); q.rect(1, 0, 1, 16, C.iron); q.rect(0, 15, 3, 1, C.iron); SPR.pole = addSpr(q, 1, 15);
}
// the church bell, 15x14, bronze
function paintBell() {
  const p = new Pix(15, 15);
  p.poly([[4, 2], [10, 2], [11.5, 9], [14, 12], [0, 12], [2.5, 9]], C.brass); p.ell(7, 2.5, 3, 2, C.brass);
  p.rect(4, 3, 2, 8, C.goldL); p.rect(0, 11, 14, 1, C.goldD); p.ell(7, 13, 1.5, 1.5, C.iron); p.rect(6, 0, 2, 1, C.iron);
  SPR.bell = addSpr(p.outline(C.ink), 7, 0);
}
// the market's Christmas tree, 60x112, with baubles and a star (stands in the square)
function paintTree() {
  const p = new Pix(60, 114);
  p.rect(27, 100, 6, 12, C.woodD); p.rect(27, 100, 2, 12, C.wood);
  for (let k = 0; k < 6; k++) {
    const top = 10 + k * 15, bot = top + 22, hw = 8 + k * 4.2;
    p.poly([[30, top], [30 + hw, bot], [30 - hw, bot]], k % 2 ? C.pineD : C.pine);
    for (let x = Math.round(30 - hw) + 1; x < 30 + hw; x += 3) p.px(x, bot - 1, C.snow);
    p.line(30, top + 3, 30 + hw * 0.6, bot - 3, C.pineDD, 1);
  }
  SPR.tree = addSpr(p.outline(C.ink), 30, 113);
  SPR.treeLights = [];
  for (let k = 0; k < 6; k++) for (let j = 0; j < 3 + k; j++) { const top = 10 + k * 15 + 16, hw = 6 + k * 4.2; SPR.treeLights.push([Math.round(30 - hw + (j + 0.5) * hw * 2 / (3 + k)) - 30, top + ((j * 7) % 5) - 113, (k + j) % 4]); }
}

// ---- the street's own art, painted into the lower part of the atlas when a street loads
function paintStreetArt(W) {
  ATL.x = 1; ATL.y = ATL.lvlY; ATL.rowH = 0;
  ATL.pix.d.fill(0, ATL.lvlY * ATL.W);
  for (const h of W.houses) h.spr = paintHouse(h);
  for (const l of W.led) l.spr = l.kind === 'awning' ? paintStall(l) : l.kind === 'cornice' ? paintCornice(l) : paintLedge(l);
  if (W.church) W.church.spr = paintTower(W.church);
}
const WALLS = { R: ['wR', 'wRD'], Y: ['wY', 'wYD'], C: ['wC', 'wCD'], B: ['wB', 'wBD'], G: ['wG', 'wGD'], S: ['stoneL', 'stone'] };
const HOUSE_DEPTH = 110;   // painted rows below the eaves; the floors below are drawn with rectangles
// a house: its roof (flat or gable, snow or ice), the top floors with windows. The house remembers its window rects (for the lights).
function paintHouse(h) {
  const ox = h.x - 3, top = h.y - h.rise - 6, W = h.w + 6, E = h.y - top, H = E + HOUSE_DEPTH, p = new Pix(W, H);
  const church = h.church, [wk, wdk] = WALLS[church ? 'S' : h.wall], wc = C[wk], wd = C[wdk];
  const X = wx => Math.round(wx - ox), x0 = X(h.x), x1 = X(h.x + h.w) - 1;
  // the wall: boards for the wooden houses, stone blocks for the church, plaster for the rest
  for (let y = E + 4; y < H; y++) for (let x = x0; x <= x1; x++) {
    let c = wc;
    if (church) { const row = Math.floor((y - E) / 5), bx = (x + (row & 1) * 4) % 8; if ((y - E) % 5 === 0 || bx === 0) c = wd; }
    else if (h.wall === 'R' || h.wall === 'Y') { if ((x - x0) % 4 === 0) c = shade(wc, 0.86); }
    else if (hash2(x, y, h.k) > 0.93) c = shade(wc, 0.92);
    p.px(x, y, c);
  }
  for (let y = E + 4; y < H; y++) { p.px(x0, y, C.trim); p.px(x0 + 1, y, C.trim); p.px(x1, y, shade(C.trim, 0.8)); p.px(x1 - 1, y, shade(C.trim, 0.8)); }
  // the gable end: the wall rises to the ridge between the barge boards
  if (h.gable) {
    const mx = (x0 + x1) / 2;
    for (let y = E + 4; y >= 0; y--) for (let x = x0; x <= x1; x++) {
      const sy = roofY(h, x + ox + 0.5) - top;
      if (y >= sy + 4) p.px(x, y, (x < mx - 1 || church) ? wc : shade(wc, 0.92));
    }
    // the attic window: round in the gable
    if (h.rise >= 18) { const ay = E - Math.round(h.rise * 0.45); p.ell(mx + 0.5, ay, 3.2, 3.2, C.trim); p.ell(mx + 0.5, ay, 2.2, 2.2, C.glass); p.rect(Math.round(mx), ay - 2, 1, 5, C.trim); h.attic = { x: mx + ox - 1.5, y: ay + top - 2, w: 4, h: 4 }; }
  }
  // the eave band under the roof
  for (let x = x0 - 1; x <= x1 + 1; x++) { p.px(x, E + 4, C.timber); p.px(x, E + 5, shade(C.timber, 0.7)); }
  // windows: a row on each floor, each with a white frame and a cross
  h.wins = [];
  const n = Math.max(1, Math.floor((h.w - 10) / (church ? 26 : 22))), gap = (h.w - n * 8) / (n + 1);
  for (const [k, wy] of [[0, E + 14], [1, E + 46]]) for (let j = 0; j < n; j++) {
    const wx = Math.round(x0 + gap + j * (8 + gap)), wh = church ? 14 : 10;
    p.rect(wx - 1, wy - 1, 10, wh + 2, C.trim);
    if (church) { p.ell(wx + 4, wy, 4, 3, C.trim); p.ell(wx + 4, wy + 0.5, 3, 2.5, C.glass); }
    p.rect(wx, wy, 8, wh, C.glass); p.rect(wx + 4, wy, 1, wh, C.trim); p.rect(wx, wy + (wh >> 1), 8, 1, C.trim);
    p.rect(wx - 2, wy + wh + 1, 12, 1, C.trim);
    h.wins.push({ x: wx + ox, y: wy + top, w: 8, h: wh, k });
  }
  // the roof: a snow cap (or ice) on top; drips and icicles under the edge
  const cap = h.ice ? [C.iceL, C.ice, C.ice, C.iceD] : [WHITE, C.snow, C.snow, C.snowS];
  if (h.gable) {
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      const sy = Math.round(roofY(h, clamp(x + ox + 0.5, h.x, h.x + h.w)) - top);
      for (let k = 0; k < 4; k++) p.px(x, sy + k, cap[k]);
      p.px(x, sy + 4, C.timber); p.px(x, sy + 5, shade(C.timber, 0.7));
      if (h.ice && hash2(x, 3, h.k) > 0.8) p.px(x, sy + 1, WHITE);
    }
  } else {
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      const bump = hash2(x >> 2, 1, h.k) > 0.6 ? 1 : 0;
      for (let k = 0; k < 4; k++) p.px(x, E + k, cap[k]);
      if (bump && !h.ice && x > x0 && x < x1) p.px(x, E - 1, C.snow);
      if (h.ice && hash2(x, 3, h.k) > 0.75) p.px(x, E + 1, WHITE);
    }
  }
  // drips of snow, or icicles on an icy house, under the eaves
  for (let x = x0; x <= x1; x += 1 + Math.floor(hash2(x, 7, h.k) * 4)) {
    const len = h.ice ? 2 + Math.floor(hash2(x, 9, h.k) * 4) : Math.floor(hash2(x, 9, h.k) * 2.4);
    for (let k = 0; k < len; k++) p.px(x, E + 6 + k, h.ice ? (k ? C.ice : C.iceL) : C.snow);
  }
  return addSpr(p.outline(C.ink), 0, 0);
}
// a market stall under its awning: a striped, snowy canvas (the bouncy part), two poles, a counter with wares and lights
function paintStall(l) {
  const w = l.w, H = Y_STREET - l.y + 2, p = new Pix(w + 2, H), st = l.x % 3;
  const stripe = [C.awnR, C.awnG, C.awnR][st];
  p.rect(4, 6, 2, H - 6, C.woodD); p.rect(w - 4, 6, 2, H - 6, C.woodD);
  const cy = H - 22; p.rect(2, cy, w - 2, 10, C.wood); p.rect(2, cy, w - 2, 2, C.woodL); p.rect(2, cy + 10, w - 2, 12, C.woodD);
  for (let x = 5; x < w - 5; x += 6) { const k = (x / 6) % 4 | 0; p.rect(x, cy - 4, 5, 4, [C.pR, C.pG, C.pB, C.gold][k]); p.px(x + 2, cy - 4, WHITE); }
  for (let x = 1; x <= w; x++) {
    const c = Math.floor((x - 1) / 4) % 2 ? C.awnW : stripe;
    for (let y = 1; y < 7; y++) p.px(x, y, y === 1 ? WHITE : c);
    if ((x % 4) === 2) p.px(x, 7, c);
    p.px(x, 0, hash2(x, 2, l.x) > 0.4 ? C.snow : 0);
  }
  return addSpr(p.outline(C.ink), 1, 1);
}
// a snow cornice: a drift that juts out over the gap, with drips underneath
function paintCornice(l) {
  const p = new Pix(l.w + 2, 9);
  for (let x = 1; x <= l.w; x++) {
    const d = 4 + Math.round(Math.sin(x * 0.7 + l.x) * 0.8 + (x > l.w - 6 ? (x - l.w + 6) * -0.5 : 0));
    for (let y = 1; y < 1 + d; y++) p.px(x, y, y === 1 ? WHITE : y < d - 1 ? C.snow : C.snowS);
    if (hash2(x, 4, l.x) > 0.7) p.px(x, 1 + d, C.snowS);
  }
  return addSpr(p.outline(C.ink), 1, 1);
}
// a stone ledge on the tower's wall, on an iron bracket
function paintLedge(l) {
  const p = new Pix(l.w + 2, 16);
  p.line(l.w - 1, 14, 4, 6, C.iron, 2); p.rect(l.w - 1, 6, 2, 10, C.iron);
  p.rect(1, 2, l.w, 5, C.stone); p.rect(1, 6, l.w, 1, C.stoneD); for (let x = 1; x <= l.w; x += 7) p.rect(x, 2, 1, 5, C.stoneD);
  p.rect(1, 1, l.w, 2, C.snow); p.rect(1, 1, l.w, 1, WHITE);
  return addSpr(p.outline(C.ink), 1, 1);
}
// the church tower: stone blocks, a clock face, belfry arches, snow on top; the bell hangs above in a little frame
function paintTower(ch) {
  const w = ch.tw, top = ch.top - 26, H = Y_STREET + 4 - top, p = new Pix(w + 2, H), T0 = ch.top - top;
  for (let y = T0; y < H; y++) for (let x = 1; x <= w; x++) {
    const row = Math.floor((y - T0) / 6), bx = (x + (row & 1) * 5) % 10;
    p.px(x, y, (y - T0) % 6 === 0 || bx === 0 ? C.stone : x < 4 ? C.stoneL : x > w - 3 ? C.stoneD : col('#868aa6'));
  }
  // snow on top, then the belfry frame and its little roof above (decoration only)
  p.rect(0, T0, w + 2, 3, WHITE); p.rect(0, T0 + 2, w + 2, 1, C.snowS);
  p.rect(4, 6, 3, T0 - 6, C.woodD); p.rect(w - 5, 6, 3, T0 - 6, C.woodD); p.rect(3, 6, w - 4, 3, C.woodD);
  p.poly([[0, 7], [w / 2 + 1, 0], [w + 2, 7]], C.slate); p.rect(0, 6, w + 2, 1, C.snow); p.line(1, 6, w / 2 + 1, 0, C.snow);
  // belfry arches and a clock face lower down
  for (const ax of [10, w / 2 + 1, w - 9]) { p.ell(ax, T0 + 18, 4, 5, C.glassD); p.rect(ax - 4, T0 + 18, 8, 10, C.glassD); }
  p.ell(w / 2 + 1, T0 + 52, 9, 9, C.trim); p.ell(w / 2 + 1, T0 + 52, 7.5, 7.5, C.cream);
  for (let k = 0; k < 12; k++) { const a = k * PI / 6; p.px(Math.round(w / 2 + 1 + Math.cos(a) * 6), Math.round(T0 + 52 + Math.sin(a) * 6), C.ink); }
  p.line(w / 2 + 1, T0 + 52, w / 2 + 1, T0 + 46, C.ink); p.line(w / 2 + 1, T0 + 52, w / 2 + 4, T0 + 52, C.ink);
  ch.bellX = ch.tx + w - 14; ch.bellY = ch.top - 17;
  return addSpr(p.outline(C.ink), 1, T0);
}

function buildArt() {
  ATL.pix = new Pix(ATL.W, ATL.H);
  paintProps(); paintFont();
  paintSantas();
  for (let k = 0; k < 4; k++) { SPR.gift.push(paintGift(k, 5)); SPR.gift9.push(paintGift(k, 7)); }
  paintChimney(); paintIcicle(); paintLamp(); paintLantern(); paintAdventStar(); paintBell(); paintTree();
  ATL.lvlY = ATL.y + ATL.rowH + 2;   // everything below is the street's own art
}
