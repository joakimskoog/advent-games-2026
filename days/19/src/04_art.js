// =====================================================================================
//  Pixel art, painted by code into one atlas: a tiny pixel canvas (Pix) with rects, ellipses, polygons,
//  thick strokes and an automatic 1 px ink outline. The presents (every shape, paper and pattern, foil
//  and jack-in-the-boxes, painted the first time they are needed), the three sleighs, reindeer and their
//  poses, elves, Santa, the crane (beam, lattice posts, the elf's cab, the hook), the workshop, pines,
//  lanterns, the pixel font and props (glows, sparkles).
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


const SPR = { deer: {}, elf: {}, present: {}, sleigh: {}, santa: {} };
const hash2 = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

// =====================================================================================
//  Presents. A box exactly its physics size (M px to the metre) with a 1 px outline, its paper's pattern,
//  a ribbon cross and a bow on top; the sprite's anchor is the box's middle (it turns about it).
//  Papers: red, green, blue, violet, cream, orange; patterns: stripes, dots, plaid, tiny stars.
//  Foil: silver or gold, with diagonal shine. Jack-in-the-box: violet with gold stars and a gold lid.
// =====================================================================================
const PAPERS = [['pR', 'rGold'], ['pG', 'rRed'], ['pB', 'rWhite'], ['pV', 'rGold'], ['pC', 'rRed'], ['pO', 'rGreen']];
function presentSpr(p) {
  const key = `${p.shape}|${p.kind}|${p.col}|${p.pat}`;
  if (SPR.present[key]) return SPR.present[key];
  const w = Math.round(p.hw * 2 * M), h = Math.round(p.hh * 2 * M), BOW = 5;
  const P = new Pix(w + 2, h + BOW + 2), ox = 1, oy = BOW + 1;
  const gold = p.col % 2 === 1;
  let base, rib;
  if (p.kind === 'foil') { base = gold ? C.foilG : C.foil; rib = gold ? C.red : C.pB; }
  else if (p.kind === 'jack') { base = C.jack; rib = C.gold; }
  else { base = C[PAPERS[p.col][0]]; rib = C[PAPERS[p.col][1]]; }
  const light = shade(base, 1.22), dark = shade(base, 0.8);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c = base;
    if (p.kind === 'foil') { const d = (x + y * 2) % 11; if (d < 2) c = gold ? C.foilGL : C.foilL; else if (d > 8) c = gold ? C.foilGD : C.foilD; }
    else if (p.kind === 'jack') {
      const sx = (x + (Math.floor(y / 6) % 2) * 3) % 6, sy = y % 6;
      if ((sx === 3 && sy >= 2 && sy <= 4) || (sy === 3 && sx >= 2 && sx <= 4)) c = C.gold;
      if (y < 3) c = C.jackD;
    }
    else if (p.pat === 0) { if ((x + y) % 6 < 2) c = light; }
    else if (p.pat === 1) { if (x % 4 === 1 && (y + (x >> 2 & 1) * 2) % 4 === 1) c = light; }
    else if (p.pat === 2) { if (x % 6 === 2 || y % 6 === 2) c = dark; if (x % 6 === 2 && y % 6 === 2) c = light; }
    else { const sx = x % 5, sy = (y + (Math.floor(x / 5) % 2) * 2) % 5; if ((sx === 2 && sy >= 1 && sy <= 3) || (sy === 2 && sx >= 1 && sx <= 3)) c = light; }
    P.px(ox + x, oy + y, c);
  }
  // light on the top edge, shadow on the bottom and the right
  for (let x = 0; x < w; x++) { P.px(ox + x, oy, shade(P.get(ox + x, oy), 1.25)); P.px(ox + x, oy + h - 1, shade(P.get(ox + x, oy + h - 1), 0.72)); }
  for (let y = 1; y < h - 1; y++) P.px(ox + w - 1, oy + y, shade(P.get(ox + w - 1, oy + y), 0.8));
  if (p.kind === 'jack') for (let x = 0; x < w; x++) P.px(ox + x, oy + 3, C.gold);
  // the ribbon cross (a single band on the narrowest), then the bow
  const rw = w >= 12 ? 2 : 1, rx = ox + Math.round(w / 2 - rw / 2), ry = oy + Math.round(h / 2 - 1);
  P.rect(rx, oy, rw, h, rib); for (let y = 0; y < h; y++) P.px(rx + rw - 1, oy + y, shade(rib, 0.82));
  if (h >= 9) { P.rect(ox, ry, w, 2, rib); for (let x = 0; x < w; x++) P.px(ox + x, ry + 1, shade(rib, 0.82)); }
  const bx = rx + rw / 2;
  P.ell(bx - 2.6, oy - 2.2, 2.6, 2, rib); P.ell(bx + 2.6, oy - 2.2, 2.6, 2, rib);
  P.px(Math.round(bx - 3), oy - 2, shade(rib, 0.7)); P.px(Math.round(bx + 2), oy - 2, shade(rib, 0.7));
  P.rect(Math.round(bx - 1), oy - 2, 2, 2, shade(rib, 0.75));
  P.outline(C.ink);
  return SPR.present[key] = addSpr(P, ox + w / 2, oy + h / 2);
}
// the jack popping out: a coiled spring and a round, grinning head with a pointed hat
function paintJackHead() {
  const p = new Pix(11, 15);
  for (let y = 9; y < 15; y++) { const k = (y - 9) % 3; p.px(k === 0 ? 3 : k === 1 ? 5 : 7, y, C.gold); p.px(k === 0 ? 4 : k === 1 ? 6 : 6, y, C.goldD); }
  p.ell(5.5, 6, 3.6, 3.4, C.skin); p.px(4, 5, C.ink); p.px(7, 5, C.ink); p.px(5, 7, C.red); p.px(6, 7, C.red); p.rect(4, 8, 4, 1, C.redD);
  p.px(2, 7, C.cheek); p.px(9, 7, C.cheek);
  p.poly([[2, 4], [9, 4], [5.5, -0.5]], C.red); p.px(5, 0, C.gold);
  p.outline(C.ink);
  return addSpr(p, 5, 14);
}

// =====================================================================================
//  A sleigh, in two layers so the presents sit inside it: the back (the far rim, behind the presents)
//  and the front (the near side panel, the high back rest, the curled dash and the gold runners).
//  Anchored at the middle of the deck's top edge.
// =====================================================================================
function paintSleigh(deckHW, kind) {
  const D = Math.round(deckHW * 2 * M), L = 12, R = 26, TOP = 18, BODY = Math.round((GROUND_Y - DECK_TOP) * M);
  const W = L + D + R, H = TOP + BODY + 1, dy = TOP, x0 = L, x1 = L + D;
  const big = kind === 'santa', little = kind === 'sled';
  const back = new Pix(W, H), front = new Pix(W, H);
  const red = C.sl, redL = C.slL, redD = C.slD;
  // the far rim behind the presents
  back.rect(x0, dy - 6, D, 6, C.slDD); back.rect(x0, dy - 6, D, 1, C.runnerD);
  back.outline(C.ink);
  // the near side panel: from just above the deck down, its bottom edge sweeping up at both ends
  const bot = dy + BODY - 5;
  front.poly([[x0 - 3, dy - 4], [x1 + 3, dy - 4], [x1 + 3, bot - 3], [x1 - 3, bot], [x0 + 3, bot], [x0 - 3, bot - 4]], red);
  front.rect(x0 - 3, dy - 4, D + 6, 1, C.runner); front.rect(x0 - 3, dy - 3, D + 6, 1, C.runnerD);
  front.rect(x0, bot - 2, D, 1, redD);
  // a gold scroll along the panel
  for (let x = x0 + 6; x < x1 - 6; x += 12) { front.ell(x, dy + 3, 2.2, 1.6, C.runner); front.ell(x, dy + 3, 1.1, 0.8, red); front.px(x + 3, dy + 4, C.runner); front.px(x + 4, dy + 3, C.runner); front.px(x - 3, dy + 2, C.runner); front.px(x - 4, dy + 3, C.runner); }
  for (let x = x0 - 2; x < x1 + 2; x++) if (hash2(x, 3) > 0.6) front.px(x, dy - 2, redL);
  // the back rest (left), high and curled
  const bh = big ? 20 : little ? 10 : 15;
  front.poly([[x0 - 9, bot - 4], [x0 - 11, dy - bh + 4], [x0 - 8, dy - bh], [x0 - 3, dy - bh + 1], [x0 + 2, dy - 6], [x0 + 2, dy - 3], [x0 - 3, dy - 4], [x0 - 3, bot - 4]], red);
  front.line(x0 - 10, dy - bh + 4, x0 - 4, dy - bh + 1, C.runner); front.ell(x0 - 6, dy - 4, 2, 2, C.runnerD); front.ell(x0 - 6, dy - 4, 1, 1, red);
  // the dash (right), curling forward
  const dh = big ? 14 : little ? 8 : 11;
  front.poly([[x1 + 3, bot - 3], [x1 - 1, dy - 4], [x1 + 2, dy - dh + 2], [x1 + 8, dy - dh], [x1 + 13, dy - dh - 3], [x1 + 15, dy - dh + 1], [x1 + 11, dy - dh + 3], [x1 + 8, dy - 2], [x1 + 8, bot - 6]], red);
  front.line(x1 + 2, dy - dh + 2, x1 + 13, dy - dh - 2, C.runner);
  front.ell(x1 + 4, dy + 1, 2, 2, C.runnerD); front.ell(x1 + 4, dy + 1, 1, 1, red);
  // runners: struts down to a gold runner that curls up in front
  const ry = H - 2;
  for (let x = x0 + 4; x <= x1 - 2; x += 14) front.rect(x, bot, 2, ry - bot, C.runnerD);
  front.rect(x0 - 8, ry, D + 26, 2, C.runner); front.rect(x0 - 8, ry + 1, D + 26, 1, C.runnerD);
  for (let k = 0; k <= 10; k++) { const a = k / 10 * PI * 0.95, cx = x1 + 18, cy = ry - 7; front.px(Math.round(cx + Math.sin(a) * 6), Math.round(cy + Math.cos(a) * 7), C.runner); front.px(Math.round(cx + Math.sin(a) * 6) - 1, Math.round(cy + Math.cos(a) * 7), C.runner); }
  front.ell(x1 + 18, ry - 13, 2, 2, C.runner);
  if (big) for (let x = x0 + 2; x < x1; x += 6) front.px(x, dy - 1, C.goldL);
  front.outline(C.ink);
  const ax = x0 + D / 2;
  return { back: addSpr(back, ax, dy), front: addSpr(front, ax, dy), w: W, front_x: x1 + 18 - ax };
}

// =====================================================================================
//  Reindeer, 30x26, facing right, anchored between the hooves. o.legs: four [x at the body, x at the hoof,
//  lift] (back pair first); o.head: 0 level, 1 raised; o.far: a shade darker (the far deer of a pair).
// =====================================================================================
function paintDeer(o = {}) {
  const p = new Pix(30, 26), k = o.far ? 0.8 : 1;
  const body = shade(C.deer, k), light = shade(C.deerL, k), dark = shade(C.deerD, k), leg = shade(C.deerD, k * 0.9);
  const legs = o.legs || [[6, 6, 0], [9, 9, 0], [18, 18, 0], [21, 21, 0]];
  legs.forEach(([xt, xb, lift], j) => {
    const c = j === 0 || j === 2 ? shade(leg, 0.85) : leg, yb = 23 - lift;
    p.line(xt, 15, xb, yb, c, 2); p.rect(Math.round(xb) - 1, yb, 3, 2, C.hoof);
  });
  p.ell(13.5, 12.5, 10, 5, body); p.ell(13, 14.5, 7, 2.5, light);
  p.ell(4.5, 10, 2, 2.2, C.snow);                                   // the white tail
  const hu = o.head ? -2 : 0;
  p.poly([[18, 9], [23, 3 + hu], [26, 4 + hu], [23, 12]], body);   // the neck
  p.ell(24.5, 4 + hu, 3.4, 2.6, body); p.ell(27.6, 5 + hu, 2, 1.7, C.muzzle); p.px(29, 5 + hu, C.ink);
  p.px(25, 3 + hu, C.ink); p.poly([[21, 2 + hu], [22.5, 1 + hu], [23, 3 + hu]], dark);
  // antlers
  const ac = shade(C.antler, k);
  p.line(23, 2 + hu, 21, -3 + hu, ac); p.line(21.5, -1 + hu, 19, -2 + hu, ac); p.line(22, 0 + hu, 24, -3 + hu, ac);
  p.line(24.5, 2 + hu, 26, -2 + hu, ac); p.line(25.5, -1 + hu, 27.5, -2 + hu, ac);
  // harness: a red collar with a gold bell, a red band round the middle
  p.line(19, 8, 22, 12, C.red, 2); p.ell(21, 12.5, 1.3, 1.3, C.gold);
  p.rect(13, 8, 2, 10, C.red); p.rect(13, 8, 2, 1, C.redL);
  p.rect(12, 14, 4, 1, C.gold);
  p.outline(C.ink);
  return addSpr(p, 14, 25);
}
function paintDeers() {
  const L = (a, b, c, d) => [a, b, c, d];
  const poses = {
    stand: L([6, 6, 0], [9, 9, 0], [18, 18, 0], [21, 21, 0]),
    stamp: L([6, 6, 0], [9, 9, 0], [18, 18, 0], [21, 23, 4]),
    trot0: L([6, 3, 1], [9, 11, 0], [18, 16, 0], [21, 24, 3]),
    trot1: L([6, 9, 0], [9, 6, 2], [18, 21, 3], [21, 19, 0]),
    leap: L([6, 1, 4], [9, 3, 5], [18, 24, 6], [21, 26, 8]),
    fly0: L([6, 0, 6], [9, 2, 6], [18, 25, 7], [21, 27, 8]),
    fly1: L([6, 4, 3], [9, 6, 4], [18, 22, 4], [21, 24, 5]),
  };
  for (const k in poses) { SPR.deer[k] = paintDeer({ legs: poses[k], head: k === 'leap' || k.startsWith('fly') ? 1 : 0 }); SPR.deer[k + 'F'] = paintDeer({ legs: poses[k], head: k === 'leap' || k.startsWith('fly') ? 1 : 0, far: true }); }
}

// =====================================================================================
//  Elves, 11x15, facing us, anchored between the feet: stand, cheer (both arms up), worry (hands on
//  the head), wave, and blink. A red hat with a bell, pointed ears, a green tunic with a belt.
// =====================================================================================
function paintElf(o = {}) {
  const p = new Pix(13, 17), X = 1;
  // legs (red and white stripes) and curled shoes
  for (let y = 12; y < 15; y++) { p.px(X + 4, y, y % 2 ? C.red : C.snow); p.px(X + 6, y, y % 2 ? C.red : C.snow); }
  p.rect(X + 2, 15, 3, 1, C.elfD); p.px(X + 2, 14, C.elfD); p.rect(X + 6, 15, 3, 1, C.elfD); p.px(X + 8, 14, C.elfD);
  // tunic with zigzag hem and belt
  p.rect(X + 3, 8, 5, 4, C.elf); p.px(X + 3, 12, C.elf); p.px(X + 5, 12, C.elf); p.px(X + 7, 12, C.elf);
  p.rect(X + 3, 10, 5, 1, C.belt); p.px(X + 5, 10, C.gold);
  // arms
  const arm = (side, pose) => {
    const sx = side < 0 ? X + 2 : X + 8;
    if (pose === 'up') { p.px(sx, 7, C.elf); p.px(sx + side, 6, C.elf); p.px(sx + side, 5, C.skin); }
    else if (pose === 'head') { p.px(sx, 7, C.elf); p.px(sx, 6, C.elf); p.px(sx - side, 4, C.skin); p.px(sx, 5, C.elf); }
    else { p.px(sx, 8, C.elf); p.px(sx, 9, C.elf); p.px(sx, 10, C.skin); }
  };
  arm(-1, o.l || 'down'); arm(1, o.r || 'down');
  // head: face, ears, eyes, cheeks
  p.rect(X + 3, 4, 5, 4, C.skin); p.px(X + 2, 5, C.skin); p.px(X + 1, 4, C.skin); p.px(X + 8, 5, C.skin); p.px(X + 9, 4, C.skin);
  if (o.blink) { p.px(X + 4, 6, C.skinS); p.px(X + 6, 6, C.skinS); } else { p.px(X + 4, 5, C.ink); p.px(X + 6, 5, C.ink); }
  p.px(X + 3, 6, C.cheek); p.px(X + 7, 6, C.cheek);
  if (o.mouth) p.px(X + 5, 7, C.redD);
  // the hat, flopping to one side, with a bell
  p.rect(X + 2, 3, 7, 1, C.snow); p.poly([[X + 3, 3], [X + 8, 3], [X + 7, 0], [X + 9, -1], [X + 10, 1]], C.hatR);
  p.px(X + 10, 1, C.gold);
  p.outline(C.ink);
  return addSpr(p, 6, 16);
}
function paintElves() {
  SPR.elf.stand = paintElf(); SPR.elf.blink = paintElf({ blink: true });
  SPR.elf.cheer = paintElf({ l: 'up', r: 'up', mouth: true }); SPR.elf.worry = paintElf({ l: 'head', r: 'head', mouth: true });
  SPR.elf.wave = paintElf({ r: 'up' });
}
// Santa on the bench of his sleigh, 16x16, anchored at the seat: sitting, or waving
function paintSanta(wave) {
  const p = new Pix(18, 18), X = 1;
  p.rect(X + 3, 9, 10, 7, C.suit); p.rect(X + 3, 13, 10, 1, C.belt); p.px(X + 8, 13, C.gold);
  p.rect(X + 3, 15, 10, 1, C.fur);
  p.ell(X + 8, 6, 3.4, 3.2, C.skin); p.px(X + 7, 5, C.ink); p.px(X + 10, 5, C.ink); p.px(X + 6, 7, C.cheek); p.px(X + 11, 7, C.cheek);
  p.ell(X + 8.5, 9.5, 4, 2.6, C.fur); p.px(X + 8, 7, C.skinS);
  p.poly([[X + 4, 4], [X + 12, 4], [X + 11, 1], [X + 7, 0], [X + 3, 2]], C.suit); p.rect(X + 4, 3, 9, 2, C.fur); p.ell(X + 3, 2.5, 1.6, 1.6, C.fur);
  if (wave) { p.line(X + 13, 10, X + 15, 5, C.suit, 2); p.ell(X + 15.5, 4, 1.4, 1.4, C.fur); }
  else { p.line(X + 12, 10, X + 13, 13, C.suit, 2); p.px(X + 13, 14, C.fur); }
  p.line(X + 4, 10, X + 3, 13, C.suit, 2);
  p.outline(C.ink);
  return addSpr(p, 9, 16);
}

// =====================================================================================
//  The crane: a candy-striped beam, wooden lattice posts, the elf's cab that runs along the beam, the hook.
// =====================================================================================
function paintCrane() {
  // a beam tile, 8x7: red and white stripes between two dark iron edges
  let p = new Pix(8, 7);
  for (let y = 1; y < 6; y++) for (let x = 0; x < 8; x++) p.px(x, y, ((x + y) % 8) < 4 ? C.red : C.snow);
  for (let x = 0; x < 8; x++) { p.px(x, 0, C.ink); p.px(x, 6, C.ink); p.px(x, 1, shade(p.get(x, 1), 1.15)); p.px(x, 5, shade(p.get(x, 5), 0.75)); }
  SPR.beam = addSpr(p, 0, 0);
  // a post tile, 10x10: two uprights and a cross brace
  p = new Pix(10, 10);
  for (let y = 0; y < 10; y++) { p.rect(0, y, 2, 1, C.wood); p.rect(8, y, 2, 1, C.woodD); p.px(1, y, C.woodL); }
  for (let k = 0; k < 10; k++) { p.px(1 + k * 0.8, k, C.woodD); p.px(8 - k * 0.8, k, C.wood); }
  SPR.post = addSpr(p, 0, 0);
  // the cab: wheels on the beam, a red cabin with a lit window (the elf sits in it), a lamp underneath
  p = new Pix(24, 19);
  p.ell(6, 2, 2.2, 2.2, C.iron); p.ell(17, 2, 2.2, 2.2, C.iron); p.px(6, 2, C.ironL); p.px(17, 2, C.ironL);
  p.rect(5, 3, 14, 2, C.ironD);
  p.rrect(2, 4, 20, 13, C.sl, 3); p.rect(3, 5, 18, 1, C.slL); p.rect(2, 14, 20, 2, C.slD);
  p.rrect(5, 6, 14, 7, C.warmL, 1); p.rect(5, 12, 14, 1, C.warmD);
  p.rect(11, 16, 2, 2, C.ironD);
  p.outline(C.ink);
  SPR.cab = addSpr(p, 12, 18);
  // the hook: open (empty) and closed (holding)
  for (const shut of [0, 1]) {
    p = new Pix(11, 7);
    p.rect(4, 0, 3, 3, C.ironL); p.px(5, 0, C.snowS);
    if (shut) { p.line(4, 3, 1, 6, C.ironL); p.line(6, 3, 9, 6, C.ironL); }
    else { p.line(4, 3, 0, 5, C.ironL); p.line(6, 3, 10, 5, C.ironL); }
    p.outline(C.ink);
    SPR[shut ? 'hookShut' : 'hook'] = addSpr(p, 5, 0);
  }
}

// =====================================================================================
//  The workshop: a long red hall with a snowy gable, lit windows and open doors, and a tall loading
//  tower on its right whose door opens onto a little sill, where the next present waits.
//  Painted in world metres: the hall from x -3.2 to 1.6, the tower to 3.4, the sill to 3.95.
// =====================================================================================
const SHOP = { x0: -3.2, x1: 3.95, top: 1.5, sillY: 5.0, sillX: 3.2, towerX: 1.6, towerX1: 3.4 };
function paintWorkshop() {
  const X = m => Math.round((m - SHOP.x0) * M), Y = m => Math.round((m - SHOP.top) * M);
  const W = X(SHOP.x1) + 2, H = Y(GROUND_Y) + 1, p = new Pix(W, H);
  const wall = (x0, x1, y0) => {
    for (let y = y0; y < H; y++) for (let x = x0; x < x1; x++) p.px(x, y, (x - x0) % 4 === 0 ? C.faluD : hash2(x, y, 4) > 0.95 ? shade(C.falu, 0.92) : C.falu);
    p.rect(x0, y0, 2, H - y0, C.trim); p.rect(x1 - 2, y0, 2, H - y0, shade(C.trim, 0.8));
  };
  const win = (x, y, w, h) => { p.rect(x - 1, y - 1, w + 2, h + 2, C.trim); p.rect(x, y, w, h, C.warm); p.rect(x, y + h - 2, w, 2, C.warmD); p.rect(x + (w >> 1), y, 1, h, C.trim); p.rect(x, y + (h >> 1), w, 1, C.trim); p.rect(x - 2, y + h + 1, w + 4, 1, C.snow); };
  // the hall
  const hx0 = X(SHOP.x0), hx1 = X(SHOP.towerX) + 1, eave = Y(5.8), peak = Y(3.7), mid = (hx0 + hx1) / 2;
  wall(hx0, hx1, eave);
  for (let y = peak; y < eave; y++) for (let x = hx0; x < hx1; x++) if (y > peak + Math.abs(x - mid) * (eave - peak) / ((hx1 - hx0) / 2)) p.px(x, y, (x - hx0) % 4 === 0 ? C.faluD : C.falu);
  p.ell(mid, (peak + eave) / 2 + 3, 4, 4, C.trim); p.ell(mid, (peak + eave) / 2 + 3, 3, 3, C.warm); p.rect(Math.round(mid), (peak + eave) / 2, 1, 7, C.trim);
  // the roof: dark tiles under thick snow, with icicles
  for (let x = hx0 - 4; x <= hx1 + 3; x++) {
    const ty = Math.round(peak + Math.abs(x - mid) * (eave - peak) / ((hx1 - hx0) / 2)) - 1;
    p.rect(x, ty - 3, 1, 3, C.snow); p.px(x, ty - 4, C.snowS); p.rect(x, ty, 1, 2, C.woodDD);
    if (x % 5 === 0 && ty > peak + 6) p.rect(x, ty + 2, 1, 2 + (x % 3), C.snowS);
  }
  // windows, a sign and the big doors, open on a warm, busy hall
  for (const wy of [Y(6.7), Y(8.6)]) for (const wx of [hx0 + 7, hx0 + 25, hx0 + 43]) win(wx, wy, 10, 12);
  const dx = hx0 + 18, dw = 30, dt = Y(10.8);
  p.rect(dx - 2, dt - 2, dw + 4, H - dt + 2, C.woodDD); p.rect(dx, dt, dw, H - dt, C.warm);
  for (let y = dt; y < H; y++) for (let x = dx; x < dx + dw; x++) if (hash2(x, y, 9) > 0.92) p.px(x, y, C.warmL);
  p.rect(dx, H - 9, dw, 9, C.warmD); p.rect(dx + 4, H - 14, 7, 5, C.pR); p.rect(dx + 7, H - 14, 1, 5, C.gold); p.rect(dx + 18, H - 12, 8, 3, C.pG); p.rect(dx + 21, H - 12, 1, 3, C.red);
  p.rect(dx - 8, dt, 7, H - dt, C.wood); p.rect(dx + dw + 1, dt, 7, H - dt, C.wood);
  for (const ddx of [dx - 8, dx + dw + 1]) { p.line(ddx, dt, ddx + 6, H - 1, C.woodD); p.line(ddx + 6, dt, ddx, H - 1, C.woodD); }
  const sy = dt - 13; p.rect(dx + 1, sy, dw - 2, 9, C.woodD); p.rect(dx + 2, sy + 1, dw - 4, 7, C.wood);
  const sign = 'TOYS'; let gx = dx + Math.round(dw / 2 - sign.length * 2) + 1;
  for (const ch of sign) { FONT[ch].split('/').forEach((r, ry) => { for (let rx = 0; rx < 3; rx++) if (r[rx] === '#') p.px(gx + rx, sy + 2 + ry, C.gold); }); gx += 4; }
  // a wreath above the sign
  p.ell(dx + dw / 2, sy - 6, 4, 4, C.green); p.ell(dx + dw / 2, sy - 6, 2, 2, 0); p.px(Math.round(dx + dw / 2), sy - 2, C.red);
  // the loading tower, a steep little roof, its door open onto the sill
  const tx0 = X(SHOP.towerX), tx1 = X(SHOP.towerX1), tTop = Y(2.6), tPeak = Y(SHOP.top) + 1, tm = (tx0 + tx1) / 2;
  wall(tx0, tx1, tTop);
  for (let y = tPeak; y < tTop + 2; y++) { const half = (y - tPeak) / (tTop + 2 - tPeak) * ((tx1 - tx0) / 2 + 3); for (let x = Math.round(tm - half); x <= Math.round(tm + half); x++) p.px(x, y, y > tTop - 2 || Math.abs(x - tm) > half - 2 ? C.snow : C.woodDD); }
  p.px(Math.round(tm), tPeak - 1, C.gold); p.px(Math.round(tm), tPeak - 2, C.gold);
  win(tx0 + 8, Y(7.2), 9, 11); win(tx0 + 8, Y(9.6), 9, 11);
  const sill = Y(SHOP.sillY), doorTop = sill - 22;
  p.rect(tx0 + 4, doorTop - 1, tx1 - tx0 - 6, 23, C.woodDD); p.rect(tx0 + 5, doorTop, tx1 - tx0 - 7, 22, C.warm); p.rect(tx0 + 5, sill - 5, tx1 - tx0 - 7, 5, C.warmD);
  // the sill sticking out, on two brackets, with a pulley beam over it
  p.rect(tx0 + 2, sill, X(SHOP.x1) - tx0 - 1, 3, C.wood); p.rect(tx0 + 2, sill, X(SHOP.x1) - tx0 - 1, 1, C.woodL); p.rect(tx0 + 2, sill - 1, X(SHOP.x1) - tx0 - 1, 1, C.snow);
  p.line(tx1 - 2, sill + 3, X(SHOP.x1) - 2, sill + 3, C.woodD); p.line(tx1 - 2, sill + 10, X(SHOP.x1) - 2, sill + 3, C.woodD, 2);
  p.rect(tx0 + 2, doorTop - 6, X(SHOP.x1) - tx0, 3, C.woodD); p.ell(X(SHOP.x1) - 3, doorTop - 2, 2, 2, C.iron);
  // a little lit lamp beside the big doors
  p.outline(C.ink);
  return addSpr(p, 0, 0);
}

// =====================================================================================
//  Scenery: snowy pines in three sizes, a lantern post, the North Pole itself, a little Christmas tree.
// =====================================================================================
function paintPine(h) {
  const w = Math.round(h * 0.62), p = new Pix(w + 2, h + 2), cx = (w + 2) / 2;
  const tiers = Math.max(3, Math.round(h / 12));
  for (let t = 0; t < tiers; t++) {
    const y0 = 1 + t * (h - 6) / tiers, y1 = y0 + (h - 6) / tiers + 5, hw = (t + 1.6) / (tiers + 0.6) * w / 2;
    p.poly([[cx, y0], [cx + hw, y1], [cx - hw, y1]], C.pine);
    for (let x = Math.round(cx - hw); x <= cx + hw; x++) { p.over(x, Math.round(y1) - 1, C.pineD); if (hash2(x, t) > 0.35) p.over(x, Math.round(y1) - 2, C.snowS); }
    p.poly([[cx, y0], [cx - hw * 0.5, y0 + (y1 - y0) * 0.55], [cx - hw * 0.15, y0 + (y1 - y0) * 0.5]], C.snow);
  }
  p.rect(Math.round(cx) - 1, h - 5, 3, 6, C.woodD);
  p.outline(C.ink);
  return addSpr(p, Math.round(cx), h + 1);
}
function paintScenery() {
  SPR.pines = [paintPine(34), paintPine(50), paintPine(70)];
  // a lantern on a post, 9x34, its glass lit separately
  let p = new Pix(9, 34);
  p.rect(3, 9, 3, 25, C.iron); p.rect(4, 9, 1, 25, C.ironL); p.rect(1, 32, 7, 2, C.ironD);
  p.rect(1, 1, 7, 2, C.ironD); p.rect(2, 3, 5, 6, C.warm); p.rect(1, 8, 7, 2, C.ironD); p.px(4, 0, C.ironD);
  p.outline(C.ink); SPR.lamp = addSpr(p, 4, 33);
  // the North Pole: a candy-striped pole with a gold ball on top, 7x60
  p = new Pix(9, 64);
  for (let y = 8; y < 62; y++) for (let x = 2; x < 7; x++) p.px(x, y, ((y + x) % 8) < 4 ? C.red : C.snow);
  for (let y = 8; y < 62; y++) p.px(6, y, shade(p.get(6, y), 0.8));
  p.ell(4.5, 4.5, 4, 4, C.gold); p.ell(3.5, 3.5, 1.5, 1.5, C.goldL);
  p.rect(0, 61, 9, 3, C.snow);
  p.outline(C.ink); SPR.pole = addSpr(p, 4, 63);
  // a signpost: "NORTH POLE"
  p = new Pix(36, 30);
  p.rect(16, 6, 3, 24, C.woodD);
  p.rect(1, 3, 34, 9, C.wood); p.rect(1, 3, 34, 1, C.woodL); p.rect(1, 11, 34, 1, C.woodD); p.rect(1, 2, 34, 1, C.snow);
  let gx = 3; for (const ch of 'NORTH POLE') { if (FONT[ch]) FONT[ch].split('/').forEach((r, ry) => { for (let rx = 0; rx < 3; rx++) if (r[rx] === '#') p.px(gx + rx, 5 + ry, C.cream); }); gx += ch === ' ' ? 2 : 3.2; }
  p.outline(C.ink); SPR.sign = addSpr(p, 17, 29);
  // a small decorated tree by the workshop, 30x44
  p = new Pix(32, 46);
  for (let t = 0; t < 4; t++) { const y0 = 4 + t * 9, hw = 5 + t * 3.4; p.poly([[16, y0 - 2], [16 + hw, y0 + 11], [16 - hw, y0 + 11]], C.pine); for (let x = Math.round(16 - hw); x < 16 + hw; x++) p.over(x, y0 + 10, C.pineD); }
  p.rect(14, 40, 4, 5, C.woodD);
  p.outline(C.ink); SPR.xtree = addSpr(p, 16, 45);
  SPR.xtreeLights = []; for (let k = 0; k < 14; k++) SPR.xtreeLights.push([Math.round(Math.sin(k * 2.4) * (3 + k * 0.9)), -40 + k * 2.6, k % 4]);
  // a small gold star (the line's flag)
  p = new Pix(9, 9);
  p.poly([[4.5, 0], [5.8, 3.2], [9, 3.4], [6.4, 5.4], [7.4, 8.8], [4.5, 6.8], [1.6, 8.8], [2.6, 5.4], [0, 3.4], [3.2, 3.2]], C.star); p.px(4, 3, C.starL); p.px(4, 4, C.starL);
  SPR.star = addSpr(p, 4, 4);
  // a big star for the finale
  p = new Pix(19, 19);
  const st = []; for (let k = 0; k < 10; k++) { const a = -PI / 2 + k * PI / 5, r = k % 2 ? 3.8 : 9; st.push([9.5 + Math.cos(a) * r, 9.5 + Math.sin(a) * r]); }
  p.poly(st, C.star); p.ell(8, 8, 2, 2, C.starL); p.outline(C.ink); SPR.bigStar = addSpr(p, 9, 9);
}

function buildArt() {
  ATL.pix = new Pix(ATL.W, ATL.H);
  paintProps(); paintFont(); paintDeers(); paintElves(); paintCrane(); paintScenery();
  SPR.santa.sit = paintSanta(false); SPR.santa.wave = paintSanta(true);
  SPR.jackHead = paintJackHead();
  SPR.shop = paintWorkshop();
  SPR.sleigh.std = paintSleigh(3.0, 'std'); SPR.sleigh.sled = paintSleigh(2.0, 'sled'); SPR.sleigh.santa = paintSleigh(3.4, 'santa');
  // every present the game can deal, painted up front so the atlas is uploaded once
  for (const s in SHAPES) for (let c = 0; c < 6; c++) { for (let pt = 0; pt < 4; pt++) presentSpr({ shape: s, hw: SHAPES[s][0] / 2, hh: SHAPES[s][1] / 2, kind: 'plain', col: c, pat: pt }); presentSpr({ shape: s, hw: SHAPES[s][0] / 2, hh: SHAPES[s][1] / 2, kind: 'foil', col: c % 2, pat: 0 }); }
  for (const s in SHAPES) presentSpr({ shape: s, hw: SHAPES[s][0] / 2, hh: SHAPES[s][1] / 2, kind: 'jack', col: 0, pat: 0 });
}
const sleighSpr = L => L.deck <= 2.2 ? SPR.sleigh.sled : L.santa ? SPR.sleigh.santa : SPR.sleigh.std;
// a present's sprite key: foil only comes in silver and gold, jacks in one paper
const specOf = b => ({ shape: b.shape, hw: b.hw, hh: b.hh, kind: b.kind, col: b.kind === 'foil' ? b.col % 2 : b.kind === 'jack' ? 0 : b.col, pat: b.kind === 'plain' ? b.pat : 0 });
