// =====================================================================================
//  Pixel art, painted by code at boot into one atlas: a tiny pixel canvas (Pix) with rects, ellipses, polygons,
//  thick strokes and an automatic 1 px ink outline; small sprites from text maps. The elf (front, back and side,
//  walking and working), the customers (grown-ups, children and Santa, each in a hat, a scarf and a winter coat, with
//  faces that change with their patience), the toys (a teddy, a wooden train, a Dala horse), the papers (candy stripes,
//  green dots, blue stars) as rolls, flaps, wrapped boxes and crumpled lumps, the ribbons (gold, silver, plum) as
//  spools and bows, the racks, the wrapping table, the bin, the counter, and the market behind it: old town houses
//  with lit windows, the big Christmas tree, red market huts, people passing. The pixel font, glows and sparkles.
// =====================================================================================
class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  px(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); }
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
  blit(src, x, y) { for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) { const v = src.d[j * src.w + i]; if (v) this.px(x + i, y + j, v); } }
}
// a sprite from a text map (one character a pixel, '.' clear), with a 1 px margin for the outline
function fromRows(rows, map, outline = true) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length)), p = new Pix(w + 2, h + 2);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = map[r[x]]; if (c) p.px(x + 1, y + 1, c); } });
  return outline ? p.outline(C.ink) : p;
}
// a copy turned by ang (radians, clockwise) about (ax, ay); returns the new Pix and where the pivot landed
function rotPix(src, ang, ax, ay) {
  const cs = Math.cos(ang), sn = Math.sin(ang), pts = [[0, 0], [src.w, 0], [0, src.h], [src.w, src.h]].map(([x, y]) => [ax + (x - ax) * cs - (y - ay) * sn, ay + (x - ax) * sn + (y - ay) * cs]);
  const x0 = Math.floor(Math.min(...pts.map(p => p[0]))), y0 = Math.floor(Math.min(...pts.map(p => p[1]))), x1 = Math.ceil(Math.max(...pts.map(p => p[0]))), y1 = Math.ceil(Math.max(...pts.map(p => p[1])));
  const p = new Pix(x1 - x0 + 1, y1 - y0 + 1);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const wx = x + x0 + 0.5 - ax, wy = y + y0 + 0.5 - ay, sx = ax + wx * cs + wy * sn, sy = ay - wx * sn + wy * cs;
    const v = src.get(Math.floor(sx), Math.floor(sy)); if (v) p.d[y * p.w + x] = v;
  }
  return { p, ax: Math.round(ax - x0), ay: Math.round(ay - y0) };
}

// ---- the atlas: a shelf packer over one big Pix
const ATL = { W: 1024, H: 1024, pix: null, x: 1, y: 1, rowH: 0, white: [0, 0] };
function addSpr(p, ax = p.w >> 1, ay = p.h - 1) {
  if (ATL.x + p.w + 1 > ATL.W) { ATL.x = 1; ATL.y += ATL.rowH + 1; ATL.rowH = 0; }
  if (ATL.y + p.h + 1 > ATL.H) throw new Error('atlas full');
  const A = ATL.pix;
  for (let y = 0; y < p.h; y++) A.d.set(p.d.subarray(y * p.w, y * p.w + p.w), (ATL.y + y) * A.w + ATL.x);
  const s = { x: ATL.x, y: ATL.y, w: p.w, h: p.h, ax, ay, pix: p };
  ATL.x += p.w + 1; ATL.rowH = Math.max(ATL.rowH, p.h);
  return s;
}
const SPR = {};
const hash2 = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

// ---- papers: each a base colour with a pattern; patC(x, y) is the colour of a pixel of it
const PAPER_C = {
  stripes: { base: C.red, light: col('#ff7a6a'), dark: C.redD, fg: C.white },
  dots: { base: C.green, light: C.greenL, dark: C.greenD, fg: C.cream },
  stars: { base: C.blue, light: C.blueL, dark: C.blueD, fg: C.gold },
};
function patC(name, x, y, k = 1) {
  const P = PAPER_C[name]; let c = P.base;
  if (name === 'stripes') { if (((x + y) % 6 + 6) % 6 < 2) c = P.fg; }
  else if (name === 'dots') { const ox = (Math.floor(y / 4) % 2) * 2; if (((x + ox) % 4 + 4) % 4 === 1 && (y % 4 + 4) % 4 === 1) c = P.fg; }
  else { const ox = Math.floor(y / 6) % 2 ? 3 : 0, gx = ((x + ox) % 6 + 6) % 6, gy = (y % 6 + 6) % 6; if ((gx === 2 && gy >= 1 && gy <= 3) || (gy === 2 && gx >= 1 && gx <= 3)) c = P.fg; }
  return k === 1 ? c : shade(c, k);
}
const RIB_C = {
  gold: { c: C.gold, l: C.goldL, d: C.goldD },
  silver: { c: C.silver, l: C.white, d: C.silverD },
  plum: { c: C.plum, l: C.plumL, d: C.plumD },
};

// ---- the elf: a red pointy hat with a white bobble, pointy ears, a green tunic with a zigzag hem, a belt with a gold
// buckle, red and white stockings, boots. Front (working at a rack), side (walking), back (at the counter).
function paintElf() {
  const mk = (view, leg, arm) => {
    const p = new Pix(17, 23), cx = 8;
    // hat: a cone flopping over to one side, a white brim, a bobble
    p.poly([[2.5, 8], [13.5, 8], [11, 3], [13, 0.5], [8.5, 1.5], [5, 4]], C.elfHat);
    p.poly([[9, 8], [13.5, 8], [11, 3], [13, 0.5], [11, 1.4]], C.elfHatD);
    p.ell(14, 1.4, 1.7, 1.6, C.white);
    // the head and the ears
    p.ell(cx, 10.5, 4.3, 3.4, view === 2 ? C.woodL : C.skin);
    if (view === 2) { p.rect(4, 11, 9, 1, C.wood); p.poly([[4.4, 9.5], [0.5, 7.2], [4.4, 12]], C.skinS); p.poly([[11.6, 9.5], [15.5, 7.2], [11.6, 12]], C.skinS); }
    else if (view === 1) { p.poly([[5, 9.5], [1, 7.2], [5, 12]], C.skin); p.px(4, 10, C.skinS); p.rect(4, 9, 2, 3, C.woodL); p.px(4, 10, C.skin); }
    else { p.poly([[4.4, 9.5], [0.5, 7.2], [4.4, 12]], C.skin); p.poly([[11.6, 9.5], [15.5, 7.2], [11.6, 12]], C.skin); }
    p.rect(3, 7, 11, 2, C.white);
    if (view === 0) { p.px(6, 10, C.ink); p.px(10, 10, C.ink); p.px(5, 11, C.cheek); p.px(11, 11, C.cheek); p.px(8, 12, C.skinS); }
    if (view === 1) { p.px(10, 10, C.ink); p.px(10, 11, C.cheek); p.px(12, 11, C.skin); p.px(13, 10, C.skin); p.px(11, 12, C.skinS); }
    // the tunic with a zigzag hem, the belt
    p.poly([[4, 13.5], [12, 13.5], [13, 18.5], [3, 18.5]], C.elf);
    p.poly([[9.5, 13.5], [12, 13.5], [13, 18.5], [10.5, 18.5]], C.elfD);
    p.rect(4, 13, 8, 1, C.elfL);
    for (let x = 3; x < 13; x++) p.px(x, 18 + (x % 2), x < 10 ? C.elf : C.elfD);
    p.rect(3, 16, 10, 1, C.belt); if (view === 0) p.px(cx, 16, C.gold);
    // arms: down by the sides, or up (carrying, working)
    const ay = arm ? 12 : 14;
    if (view === 1) { p.rect(8, ay, 2, 3, C.elfD); p.px(arm ? 10 : 9, arm ? ay : ay + 3, C.skin); }
    else { p.rect(2, ay, 2, 3, C.elf); p.rect(12, ay, 2, 3, C.elfD); p.px(2, arm ? ay - 1 : ay + 3, C.skin); p.px(13, arm ? ay - 1 : ay + 3, C.skin); }
    // stockings and boots (the legs swing when walking)
    const off = leg === 0 ? [0, 0] : leg === 1 ? [-1, 1] : [1, -1];
    for (let k = 0; k < 2; k++) {
      const x = (view === 1 ? 7 + k * 2 : 6 + k * 3) + off[k];
      p.px(x, 20, C.red); p.px(x, 21, C.white);
      p.rect(view === 1 ? x : x - (k ? 0 : 1), 22, 2, 1, C.boot);
    }
    return addSpr(p.outline(C.ink), 8, 23);
  };
  SPR.elf = [0, 1, 2].map(v => [0, 1, 2].map(l => mk(v, l, false)));
  SPR.elfUp = [0, 1, 2].map(v => [0, 1, 2].map(l => mk(v, l, true)));
}

// ---- the toys, about 12x12
function paintToys() {
  SPR.toy = {};
  let p = new Pix(13, 13);
  p.ell(3, 2.5, 2, 2, C.teddy); p.ell(10, 2.5, 2, 2, C.teddy); p.px(3, 2, C.teddyD); p.px(10, 2, C.teddyD);
  p.ell(6.5, 9.2, 4.2, 3.4, C.teddy); p.ell(2.2, 8.5, 1.4, 1.9, C.teddyD); p.ell(10.8, 8.5, 1.4, 1.9, C.teddyD);
  p.ell(6.5, 9.8, 2.2, 2, C.muzzle);
  p.ell(6.5, 4.8, 3.8, 3.3, C.teddyL); p.ell(6.5, 6, 1.7, 1.2, C.muzzle);
  p.px(5, 4, C.ink); p.px(8, 4, C.ink); p.px(6, 5, C.ink); p.px(7, 5, C.ink);
  p.px(5, 8, C.red); p.px(6, 8, C.redD); p.px(7, 8, C.red); p.ell(3.5, 12, 1.4, 1, C.teddyD); p.ell(9.5, 12, 1.4, 1, C.teddyD);
  SPR.toy.teddy = addSpr(p.outline(C.ink), 7, 13);
  p = new Pix(14, 12);
  p.rect(1, 5, 7, 4, C.red); p.rect(1, 5, 7, 1, C.redL); p.rect(2, 2, 2, 3, C.ink2); p.rect(1, 2, 4, 1, C.gold);
  p.rect(7, 1, 6, 8, C.blue); p.rect(6, 0, 8, 1, C.blueD); p.rect(8, 2, 3, 3, C.snowS); p.px(8, 2, C.white); p.rect(7, 7, 6, 1, C.gold);
  p.rect(0, 9, 14, 1, C.ink2);
  p.ell(3.5, 10, 1.7, 1.7, C.woodD); p.ell(10, 10, 1.9, 1.9, C.woodD); p.px(3, 10, C.gold); p.px(10, 10, C.gold); p.px(0, 7, C.gold);
  SPR.toy.train = addSpr(p.outline(C.ink), 7, 12);
  p = new Pix(13, 13);
  p.rect(3, 5, 8, 4, C.horse); p.poly([[2, 1], [5, 1], [6, 6], [3, 6]], C.horse); p.rect(0, 1, 4, 3, C.horse); p.px(0, 3, 0);
  p.rect(10, 4, 2, 2, C.horse); p.rect(3, 9, 8, 3, C.horse); p.rect(5, 10, 4, 2, 0);
  p.rect(3, 5, 8, 1, C.horseL); p.px(2, 1, C.horseL); p.px(1, 2, C.ink); p.rect(4, 1, 1, 4, C.gold);
  p.rect(5, 6, 4, 2, C.green); p.px(5, 6, C.gold); p.px(8, 6, C.gold); p.px(6, 7, C.white); p.px(7, 7, C.white);
  p.px(4, 8, C.gold); p.px(9, 8, C.gold); p.rect(3, 12, 8, 1, C.horseD);
  SPR.toy.horse = addSpr(p.outline(C.ink), 6, 13);
}

// ---- wrapping: rolls on the rack, the sheet and its flaps on the table, the wrapped box (big for the table and the
// elf's arms, small for the order bubbles), the ribbon and bow over it, and the crumpled lump of a botched one
function boxPix(name, w, h, top) {
  const p = new Pix(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.px(x, y, patC(name, x, y, y < top ? 1.18 : x > w - 3 ? 0.82 : 1));
  for (let x = 0; x < w; x++) p.px(x, top, shade(patC(name, x, top), 0.72));
  return p;
}
const fillPat = (p, n, k = (x, y) => 1) => { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.get(x, y)) p.px(x, y, patC(n, x, y, k(x, y))); };
function paintWrap() {
  SPR.roll = {}; SPR.box = {}; SPR.boxS = {}; SPR.sheet = {}; SPR.flapL = {}; SPR.flapR = {}; SPR.lump = {};
  for (const n of PAPERS) {
    let p = new Pix(26, 9);
    for (let y = 0; y < 9; y++) for (let x = 2; x < 24; x++) p.px(x, y, patC(n, x, y, y < 2 ? 1.2 : y > 6 ? 0.75 : 1));
    p.ell(2, 4.5, 2, 4.4, C.paperS); p.ell(2, 4.5, 1, 1.8, C.kraftD); p.rect(23, 0, 1, 9, shade(PAPER_C[n].base, 0.6));
    SPR.roll[n] = addSpr(p.outline(C.ink), 13, 4);
    SPR.box[n] = addSpr(boxPix(n, 16, 13, 3).outline(C.ink), 8, 14);
    SPR.boxS[n] = addSpr(boxPix(n, 11, 10, 2).outline(C.ink), 6, 11);
    // the sheet laid flat on the table, and the two flaps folded over the toy
    p = new Pix(24, 8); p.poly([[3, 0], [24, 0], [21, 8], [0, 8]], WHITE); fillPat(p, n, () => 0.95);
    SPR.sheet[n] = addSpr(p.outline(C.ink), 12, 6);
    p = new Pix(10, 14); p.poly([[0, 14], [0, 3], [10, 0], [10, 14]], WHITE); fillPat(p, n, x => x > 7 ? 0.8 : 1);
    SPR.flapL[n] = addSpr(p.outline(C.ink), 0, 14);
    p = new Pix(10, 14); p.poly([[10, 14], [10, 3], [0, 0], [0, 14]], WHITE); fillPat(p, n, x => x < 2 ? 0.8 : 1);
    SPR.flapR[n] = addSpr(p.outline(C.ink), 10, 14);
  }
  // crumpled: a lumpy ball of the paper (or plain brown when it had none), creased
  for (const n of [...PAPERS, 'kraft']) {
    const p = new Pix(17, 13), crease = n === 'kraft' ? C.kraftD : shade(PAPER_C[n].base, 0.55);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; p.ell(8.5 + Math.cos(a) * 4.2, 7 + Math.sin(a) * 3, 3.4 + hash2(i, 2) * 1.4, 2.8 + hash2(i, 5) * 1.2, WHITE); }
    for (let y = 0; y < 13; y++) for (let x = 0; x < 17; x++) if (p.get(x, y)) {
      const k = 0.78 + 0.32 * hash2(Math.floor(x / 3), Math.floor(y / 2), 3) - (y > 9 ? 0.15 : 0);
      p.px(x, y, n === 'kraft' ? shade(C.kraft, k) : patC(n, x + Math.floor(y / 3), y, k));
    }
    p.line(4, 4, 8, 7, crease); p.line(11, 3, 9, 9, crease); p.line(5, 9, 12, 8, crease);
    SPR.lump[n] = addSpr(p.outline(C.ink), 9, 13);
  }
  // ribbons: a band down the box and across its top and a bow on top (big and small); spools for the rack
  SPR.bow = {}; SPR.bowS = {}; SPR.spool = {}; SPR.ribbonTail = {};
  for (const n of RIBBONS) {
    const R = RIB_C[n];
    let p = new Pix(18, 20);   // over the 16x13 box (18x15 with its outline), anchored the same; the bow sticks up above
    p.rect(8, 5, 2, 15, R.c); p.px(8, 6, R.l); p.rect(1, 7, 16, 1, R.d);
    p.ell(5.5, 3, 3, 2.2, R.c); p.ell(12.5, 3, 3, 2.2, R.c); p.ell(5.5, 3, 1.2, 0.8, R.d); p.ell(12.5, 3, 1.2, 0.8, R.d);
    p.poly([[8, 4], [5.5, 9], [7.5, 9]], R.d); p.poly([[10, 4], [12.5, 9], [10.5, 9]], R.d);
    p.rect(8, 2, 2, 3, R.l);
    SPR.bow[n] = addSpr(p.outline(C.ink), 9, 21);
    p = new Pix(13, 15);
    p.rect(5, 4, 2, 11, R.c); p.ell(3.5, 2.5, 2.2, 1.6, R.c); p.ell(8.5, 2.5, 2.2, 1.6, R.c); p.rect(5, 2, 2, 2, R.l);
    SPR.bowS[n] = addSpr(p.outline(C.ink), 6, 16);
    p = new Pix(13, 11);
    p.rect(0, 0, 13, 2, C.woodL); p.rect(0, 9, 13, 2, C.woodD); p.rect(1, 2, 11, 7, R.c);
    for (let y = 2; y < 9; y++) { p.px(1, y, R.d); p.px(11, y, R.d); if (y % 2) p.px(6, y, R.l); }
    p.rect(3, 3, 6, 1, R.l);
    SPR.spool[n] = addSpr(p.outline(C.ink), 6, 5);
    p = new Pix(4, 8); p.rect(1, 0, 2, 3, R.c); p.rect(0, 3, 2, 3, R.c); p.rect(2, 5, 2, 3, R.c); p.px(1, 4, R.d);
    SPR.ribbonTail[n] = addSpr(p.outline(C.ink), 2, 0);
  }
}

// ---- the stall: the racks, the wrapping table, the bin, the counter's bell, the valance and garland, a wreath
function paintStall() {
  // the toy shelf: posts, a top, three cubbies (each ROW_H tall); the column is 34 wide
  let p = new Pix(34, 62);
  p.rect(0, 0, 3, 62, C.wood); p.rect(31, 0, 3, 62, C.woodD); p.rect(0, 0, 34, 3, C.woodL);
  for (let i = 0; i < 3; i++) { p.rect(3, 3 + i * 20, 28, 16, C.plankD); p.rect(3, 3 + i * 20, 28, 2, C.woodDD); p.rect(3, 19 + i * 20, 28, 2, C.woodL); p.rect(3, 21 + i * 20, 28, 1, C.woodD); }
  SPR.shelf = addSpr(p.outline(C.ink), 0, 0);
  // the paper stand: posts and three rods
  p = new Pix(34, 62); p.rect(1, 0, 2, 62, C.woodD); p.rect(31, 0, 2, 62, C.woodD); p.rect(0, 0, 34, 2, C.wood); p.rect(0, 60, 34, 2, C.wood);
  for (let i = 0; i < 3; i++) { p.rect(3, 9 + i * 20, 28, 1, C.stoneD); p.ell(2, 9.5 + i * 20, 1.5, 1.5, C.gold); p.ell(32, 9.5 + i * 20, 1.5, 1.5, C.goldD); }
  SPR.paperStand = addSpr(p.outline(C.ink), 0, 0);
  // the ribbon board: a pegboard with three pegs
  p = new Pix(34, 62); p.rect(0, 0, 34, 62, C.creamS); p.rect(0, 0, 34, 2, C.wood); p.rect(0, 0, 2, 62, C.wood); p.rect(32, 0, 2, 62, C.woodD); p.rect(0, 60, 34, 2, C.woodD);
  for (let y = 5; y < 60; y += 5) for (let x = 5; x < 32; x += 5) p.px(x, y, C.paperS);
  for (let i = 0; i < 3; i++) p.rect(16, 6 + i * 20, 2, 4, C.woodD);
  SPR.ribbonBoard = addSpr(p.outline(C.ink), 0, 0);
  // the wrapping table: a pale top seen from just above its front edge, an apron, legs; a tape dispenser and scissors
  p = new Pix(38, 30);
  p.rect(0, 2, 38, 15, C.woodL); p.rect(0, 2, 38, 1, C.cream); for (let x = 4; x < 38; x += 9) p.rect(x, 3, 1, 14, shade(C.woodL, 0.92));
  p.rect(0, 17, 38, 4, C.wood); p.rect(0, 20, 38, 1, C.woodD);
  p.rect(2, 21, 3, 9, C.woodD); p.rect(33, 21, 3, 9, C.woodD); p.rect(5, 26, 28, 1, C.woodDD);
  p.rect(1, 4, 6, 4, C.red); p.rect(1, 4, 6, 1, C.redL); p.ell(4, 5.5, 1.6, 1.6, C.snowS); p.px(7, 4, C.stoneL);
  p.line(31, 5, 36, 9, C.stoneL); p.line(31, 9, 36, 5, C.stoneL); p.ell(30.5, 5, 1.2, 1.2, C.red); p.ell(30.5, 9, 1.2, 1.2, C.red);
  SPR.table = addSpr(p.outline(C.ink), 19, 0);
  // the bin: a wicker basket
  p = new Pix(28, 24);
  p.poly([[0, 3], [28, 3], [25, 24], [3, 24]], C.wood);
  for (let y = 4; y < 24; y++) for (let x = 0; x < 28; x++) if (p.get(x, y)) p.px(x, y, ((x + (y >> 1) * 2) % 4 < 2) ? (y % 2 ? C.woodL : C.wood) : (y % 2 ? C.woodD : C.wood));
  p.rect(0, 0, 28, 4, C.woodL); p.rect(0, 3, 28, 1, C.woodD); p.ell(14, 2, 12, 1.2, C.woodDD);
  SPR.bin = addSpr(p.outline(C.ink), 14, 0);
  // the counter's bell (rung by each new customer) and a cash tin
  p = new Pix(9, 7); p.ell(4.5, 4, 3.6, 3, C.gold); p.rect(0, 5, 9, 2, C.goldD); p.rect(4, 0, 1, 2, C.goldD); p.px(3, 2, C.goldL); p.px(2, 3, C.goldL);
  SPR.bell = addSpr(p.outline(C.ink), 4, 6);
  p = new Pix(12, 7); p.rect(0, 1, 12, 6, C.green); p.rect(0, 1, 12, 1, C.greenL); p.rect(2, 0, 3, 2, C.gold); p.rect(6, 0, 3, 2, C.goldL); p.rect(5, 3, 2, 2, C.gold);
  SPR.tin = addSpr(p.outline(C.ink), 6, 6);
  // the valance at the top of the opening: red and white stripes with a scalloped edge (a tile 12 wide)
  p = new Pix(12, 13);
  for (let y = 0; y < 13; y++) for (let x = 0; x < 12; x++) if (y < 8 || Math.hypot(x - 5.5, y - 7.5) < 5.2) p.px(x, y, x < 6 ? C.red : C.cream);
  for (let x = 0; x < 12; x++) { p.px(x, 0, C.woodD); p.px(x, 1, C.wood); }
  SPR.valance = addSpr(p.outline(C.ink), 0, 0);
  // a pine garland swag (a tile 16 wide) with red berries
  p = new Pix(16, 7); for (let x = 0; x < 16; x++) { const y = 2 + Math.round(Math.sin(x / 16 * PI) * 2); p.rect(x, y - 1, 1, 3, (x % 3) ? C.pine : C.pineL); }
  p.px(4, 3, C.red); p.px(11, 4, C.red); p.px(8, 5, C.pineD);
  SPR.garland = addSpr(p, 0, 0);
  // a wreath for the walls, a lantern
  p = new Pix(19, 19); p.ell(9.5, 9.5, 8.6, 8.6, C.pine); p.ell(9.5, 9.5, 4.4, 4.4, 0);
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; p.px(9.5 + Math.cos(a) * 6.5, 9.5 + Math.sin(a) * 6.5, i % 3 ? C.pineL : C.pineD); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; p.px(9.5 + Math.cos(a) * 7, 9.5 + Math.sin(a) * 7, C.red); }
  p.poly([[6, 15], [9.5, 13], [13, 15], [11, 18], [9.5, 16], [8, 18]], C.red);
  SPR.wreath = addSpr(p.outline(C.ink), 9, 9);
  p = new Pix(9, 15); p.rect(4, 0, 1, 2, C.ink2); p.rect(1, 2, 7, 2, C.ink2); p.rect(1, 4, 7, 8, C.glass); p.rect(0, 12, 9, 2, C.ink2);
  SPR.lantern = addSpr(p.outline(C.ink), 4, 0);
  p = new Pix(5, 6); p.rect(0, 0, 5, 6, C.warmL); p.rect(1, 1, 3, 4, WHITE); SPR.lanternLit = addSpr(p, 2, 0);
}

// ---- the customers. Grown-ups: a winter coat, a scarf, a hat (a bobble hat, a striped one, a fur hat, earmuffs, a
// beret, a hood, or just hair, grey with glasses for some), five skin tones. Children are smaller and rounder, in
// bobble hats. Santa is Santa. Faces are separate sprites drawn over the head, so any face can show any mood.
const SKINS = ['#ffd8b8', '#f0b88c', '#d0905c', '#a0643c', '#6e4228'].map(h => col(h));
const SKINS_S = ['#e8b08c', '#d0946a', '#ac6e40', '#7c4a28', '#4e2e18'].map(h => col(h));
const COATS = ['#2b3f73', '#b8343a', '#2e7a4a', '#c89a2e', '#7a3a8a', '#2a8a8a', '#5a5e6e', '#7a4a2a'].map(h => col(h));
const WOOL = ['#d83a3a', '#3a62c8', '#2e9a52', '#ffcc4d', '#a04ac8', '#ff8aa8', '#eae2d2'].map(h => col(h));
const HAIRS = ['#3a2416', '#c8a050', '#a8482a', '#b8b8c4'].map(h => col(h));
function paintPerson(o) {
  const kid = o.kind === 'kid', santa = o.kind === 'santa';
  const W = kid ? 18 : 24, H = kid ? 26 : 34, cx = W / 2, hy = kid ? 11 : 13, hr = kid ? 5.4 : 6;
  const p = new Pix(W, H), coat = santa ? C.red : COATS[o.coat], coatD = shade(coat, 0.72), coatL = shade(coat, 1.18);
  const skin = santa ? SKINS[0] : SKINS[o.skin], skinS = santa ? SKINS_S[0] : SKINS_S[o.skin], hair = HAIRS[o.hair], hat = WOOL[o.hc % WOOL.length];
  if (!santa && !kid && o.hat === 5) p.ell(cx, hy - 1, hr + 2.2, hr + 2.4, coatD);   // a hood, behind the head
  // the body: shoulders and a coat (only the top shows over the counter)
  p.ell(cx, H + (kid ? 3 : 4), cx - 0.5, kid ? 10 : 13, coat);
  p.ell(cx + 3, H + 5, cx - 4, kid ? 9 : 12, coatD);
  p.ell(cx - 3, H + 2, 3, kid ? 6 : 8, coatL);
  if (santa) p.rect(cx - 1, hy + 7, 2, H, C.white);
  else { p.rect(Math.floor(cx), hy + 9, 1, H, coatD); if (!kid) for (let y = hy + 11; y < H; y += 4) p.px(Math.floor(cx) - 2, y, C.gold); }
  if (!santa && !kid && o.hat === 6 && o.hair !== 3) p.ell(cx, hy + 2, hr + 1.4, hr + 1.6, hair);   // long hair
  // the head
  p.ell(cx, hy, hr, hr, skin); p.ell(cx + 2.2, hy + 1.2, hr * 0.6, hr * 0.75, skinS); p.ell(cx - 0.6, hy, hr - 0.8, hr - 0.6, skin);
  // a scarf (or Santa's beard)
  if (santa) {
    p.ell(cx, hy + 5, 6, 5.5, C.white); p.ell(cx, hy + 8, 4, 4, C.white); p.ell(cx + 2, hy + 6, 3, 3, C.snowS); p.rect(cx - 2, hy + 3, 4, 1, C.white);
    p.ell(cx - 2.5, hy + 2.8, 2.2, 1.2, C.white); p.ell(cx + 2.5, hy + 2.8, 2.2, 1.2, C.white);
  } else {
    const sc = WOOL[o.scarf % WOOL.length], scD = shade(sc, 0.7), sy = hy + hr - 0.5;
    p.rect(cx - (kid ? 4.5 : 6), sy, kid ? 9 : 12, kid ? 2 : 3, sc); p.rect(cx - (kid ? 4.5 : 6), sy + (kid ? 1 : 2), kid ? 9 : 12, 1, scD);
    p.rect(cx + 1, sy + 2, 3, kid ? 5 : 7, sc); p.rect(cx + 3, sy + 2, 1, kid ? 5 : 7, scD); if (!kid) { p.px(cx + 1, sy + 5, C.white); p.px(cx + 2, sy + 5, C.white); }
  }
  // the hat (or hair)
  const top = hy - hr;
  if (santa) {
    p.poly([[cx - 7, top + 4], [cx + 7, top + 4], [cx + 3, top - 3], [cx + 9, top + 1], [cx + 7, top - 4], [cx, top - 5]], C.red);
    p.rect(cx - 7, top + 3, 14, 3, C.white); p.ell(cx + 9, top + 1.5, 2, 2, C.white);
  } else if (kid) {
    p.ell(cx, top + 4, hr + 0.8, 4.6, hat); p.rect(cx - hr - 1, top + 4, hr * 2 + 2, 2, shade(hat, 1.25)); p.rect(cx - hr - 1, top + 5, hr * 2 + 2, 1, shade(hat, 0.75));
    p.ell(cx, top - 1.5, 2.6, 2.4, o.hat % 2 ? C.white : WOOL[(o.hc + 3) % 7]);
  } else if (o.hat <= 1) {
    p.ell(cx, top + 4.5, hr + 0.6, 5.2, hat); p.rect(cx - hr - 1, top + 4, hr * 2 + 2, 3, shade(hat, 1.2)); p.rect(cx - hr - 1, top + 6, hr * 2 + 2, 1, shade(hat, 0.7));
    if (o.hat === 1) for (let y = top + 1; y < top + 4; y += 2) p.rect(cx - hr + 1, y, hr * 2 - 2, 1, C.white);
    p.ell(cx, top - 0.5, 2.2, 2, o.hat === 1 ? C.white : shade(hat, 1.4));
  } else if (o.hat === 2) {
    const fur = col('#7a5636'), furL = col('#a07a52');
    p.rect(cx - hr - 1, top - 1, hr * 2 + 2, 7, fur); p.ell(cx, top - 1, hr + 1, 2, fur); p.rect(cx - hr - 1, top + 3, hr * 2 + 2, 3, furL);
    p.rect(cx - hr - 2, top + 5, 3, 7, fur); p.rect(cx + hr - 1, top + 5, 3, 7, fur);
    for (let x = cx - hr; x < cx + hr; x += 2) p.px(x, top + 4, fur);
  } else if (o.hat === 3) {
    p.ell(cx, top + 4, hr + 0.4, 4.4, hair); p.rect(cx - hr, top + 2, 1, 3, hair); p.rect(cx + hr - 1, top + 2, 1, 3, hair);
    p.line(cx - hr, hy - 1, cx, top, C.ink2); p.line(cx, top, cx + hr, hy - 1, C.ink2);
    p.ell(cx - hr, hy, 2, 2.6, hat); p.ell(cx + hr, hy, 2, 2.6, hat); p.px(cx - hr - 1, hy - 1, C.white); p.px(cx + hr - 1, hy - 1, C.white);
  } else if (o.hat === 4) {
    p.ell(cx, top + 4, hr + 0.4, 4, hair); p.rect(cx - hr, top + 4, 2, 5, hair);
    p.ell(cx + 1, top + 1.5, hr + 2, 2.4, hat); p.ell(cx + 1, top + 0.8, hr + 1, 1.6, shade(hat, 1.2)); p.rect(cx + 1, top - 2, 1, 2, shade(hat, 0.7));
  } else if (o.hat === 5) {
    p.ell(cx, top + 3, hr + 1.6, 4, coatD); p.rect(cx - hr - 1, top + 3, 2, 8, coatD); p.rect(cx + hr - 1, top + 3, 2, 8, coatD);
    p.ell(cx, top + 4.5, hr - 0.5, 2, hair); for (let x = cx - hr - 1; x <= cx + hr; x += 2) p.px(x, top + 1, C.white);
  } else {
    p.ell(cx, top + 4, hr + 0.5, 4.5, hair); p.rect(cx - hr - 0.5, top + 4, 2, o.hair === 3 ? 3 : 6, hair); p.rect(cx + hr - 1.5, top + 4, 2, o.hair === 3 ? 3 : 6, hair);
    if (o.hair === 3) { p.rect(cx - 4, hy - 1, 3, 2, C.ink2); p.rect(cx + 1, hy - 1, 3, 2, C.ink2); p.px(cx - 3, hy - 1, C.snowS); p.px(cx + 2, hy - 1, C.snowS); p.px(cx - 1, hy - 1, C.ink2); }
  }
  return addSpr(p.outline(C.ink), Math.floor(cx), H - 1);
}
// faces (eyes, brows, mouth), drawn over the head: calm, happy, worried, cross, overjoyed, a blink
function paintFaces() {
  const M = { k: C.ink, c: C.cheek, m: col('#8a2a3a'), w: C.white };
  const mk = rows => addSpr(fromRows(rows, M, false), 5, 2);
  SPR.face = {
    calm: mk(['.........', '...k..k..', '.........', 'c..mm...c', '.........']),
    happy: mk(['.........', '..k.k.k.k', '.........', 'c.m...m.c', '...mmm...']),
    worry: mk(['..k....k.', '...k..k..', '.........', '...mmm...', '.........']),
    cross: mk(['...k..k..', '..k....k.', '...k..k..', '.........', '...mmm...']),
    joy: mk(['.........', '..k.k.k.k', '.........', 'c..mmm..c', '...mwm...']),
    blink: mk(['.........', '..kk.kk..', '.........', 'c..mm...c', '.........']),
  };
  SPR.faceSanta = {};
  for (const k in SPR.face) SPR.faceSanta[k] = mk([...{ calm: ['.........', '...k..k..'], happy: ['.........', '..k.k.k.k'], worry: ['..k....k.', '...k..k..'], cross: ['...k..k..', '..k....k.'], joy: ['.........', '..k.k.k.k'], blink: ['.........', '..kk.kk..'] }[k], 'c.......c']);
}
function paintPeople() {
  const r = mulberry32(2212);
  SPR.adult = []; SPR.kid = [];
  for (let i = 0; i < 28; i++) SPR.adult.push({ s: paintPerson({ skin: i % 5, coat: (i * 3) % 8, hat: (i * 5 + 1) % 7, hc: (i * 3 + 2) % 7, hair: Math.floor(r() * 4), scarf: (i * 2 + 3) % 7 }), hy: 13 });
  for (let i = 0; i < 10; i++) SPR.kid.push({ s: paintPerson({ kind: 'kid', skin: (i * 2) % 5, coat: (i * 5 + 2) % 8, hat: i % 7, hc: (i * 4 + 1) % 7, hair: i % 4, scarf: (i + 4) % 7 }), hy: 11 });
  SPR.santa = { s: paintPerson({ kind: 'santa' }), hy: 13 };
  // people out on the square: small, in two steps
  SPR.walker = [];
  for (let i = 0; i < 6; i++) {
    SPR.walker.push([0, 1].map(f => {
      const p = new Pix(7, 15), c = COATS[(i * 3 + 1) % 8], h = WOOL[(i * 2) % 7];
      p.ell(3.5, 3.5, 2.3, 2.3, SKINS[i % 5]); p.rect(1, 0, 5, 2, h); p.rect(1, 6, 5, 6, c); p.rect(0, 7, 1, 3, shade(c, 0.7)); p.rect(6, 7, 1, 3, shade(c, 0.7));
      if (f) { p.rect(1, 12, 2, 3, C.ink2); p.rect(4, 12, 2, 2, C.ink2); } else { p.rect(2, 12, 3, 3, C.ink2); }
      return addSpr(p.outline(C.ink), 3, 14);
    }));
  }
}

// ---- the square: old town houses (stepped and curved gables in ochre, oxblood, orange and green, some windows lit),
// the big Christmas tree, red market huts with lit counters, the moon
function paintMarket() {
  SPR.house = []; SPR.houseLit = [];
  const cols = ['#c8783a', '#9a3a2a', '#d8a848', '#6a8a6a', '#d85a3a', '#b89a7a', '#8a4a5a'].map(h => col(h));
  for (let v = 0; v < 7; v++) {
    const w = [30, 26, 34, 28, 32, 26, 30][v], h = [96, 108, 88, 102, 94, 112, 100][v], c = cols[v], cL = shade(c, 1.12), cD = shade(c, 0.78);
    const p = new Pix(w, h), lit = new Pix(w, h), gh = 24, r = mulberry32(v * 91 + 7);
    p.rect(0, gh, w, h - gh, c); p.rect(w - 3, gh, 3, h - gh, cD);
    // the gable: stepped (odd) or curved (even)
    if (v % 2) { for (let s = 0; s < 4; s++) p.rect(s * 3, gh - s * 5 - 5, w - s * 6, 5, s === 3 ? cL : c); p.rect(Math.floor(w / 2) - 1, gh - 23, 2, 3, cD); }
    else { p.poly([[0, gh], [w * 0.18, gh - 8], [w * 0.3, gh - 10], [w * 0.36, gh - 18], [w * 0.5, gh - 22], [w * 0.64, gh - 18], [w * 0.7, gh - 10], [w * 0.82, gh - 8], [w, gh]], c); p.ell(w / 2, gh - 11, 2.4, 2.8, C.glass); }
    p.rect(0, gh, w, 2, cL); p.rect(0, gh + 1, w, 1, cD);
    // windows: rows of them, some lit; a lit shop window at street level
    const nc = Math.max(2, Math.floor((w - 6) / 7)), stepX = Math.floor((w - 8) / nc);
    for (let fl = 0; fl < 6; fl++) for (let k = 0; k < nc; k++) {
      const x = 4 + k * stepX + 1, y = gh + 6 + fl * 13; if (y + 8 > h - 18) continue;
      p.rect(x - 1, y - 1, 5, 9, cD); p.rect(x, y, 3, 7, C.glass); p.rect(x - 1, y + 7, 5, 1, C.cream);
      if (r() < 0.45) { lit.rect(x, y, 3, 7, C.warm); lit.rect(x, y + 3, 3, 1, C.warmD); if (r() < 0.5) lit.px(x + 1, y + 5, C.warmL); }
    }
    p.rect(3, h - 15, w - 6, 13, cD); p.rect(5, h - 13, w - 10, 11, C.glass); lit.rect(5, h - 13, w - 10, 11, C.warmD); lit.rect(6, h - 12, w - 12, 9, C.warm);
    p.rect(0, h - 2, w, 2, C.stoneD);
    SPR.house.push(addSpr(p.outline(C.ink), 0, h - 1)); SPR.houseLit.push(addSpr(lit, 0, h - 1));
  }
  // the Christmas tree: tiers of pine with snow on them, a star on top (its lights are drawn as they twinkle)
  let p = new Pix(56, 96); const cx = 28;
  p.rect(cx - 2, 86, 4, 10, C.woodD);
  for (let i = 0; i < 6; i++) {
    const base = 90 - i * 13, hw = 26 - i * 4, apex = base - 22;
    p.poly([[cx + 0.5, apex], [cx - hw, base], [cx + hw + 1, base]], C.pine);
    p.poly([[cx + 0.5, apex], [cx + 2, base], [cx + hw + 1, base]], C.pineD);
    for (let x = cx - hw + 2; x < cx + hw; x += 3) { p.px(x, base - 1, C.snow); if (x % 2) p.px(x, base - 2, C.snowS); }
  }
  SPR.tree = addSpr(p.outline(C.ink), cx, 95);
  SPR.treeLights = [];
  const tr = mulberry32(77);
  for (let i = 0; i < 46; i++) { const y = 16 + tr() * 72, hw = Math.max(2, (y - 6) * 0.29); SPR.treeLights.push({ x: Math.round((tr() * 2 - 1) * (hw - 2)), y: Math.round(y) - 95, c: i % 4, ph: tr() * TAU }); }
  p = new Pix(9, 9); p.poly([[4.5, 0], [5.6, 3.4], [9, 3.6], [6.3, 5.6], [7.3, 9], [4.5, 7], [1.7, 9], [2.7, 5.6], [0, 3.6], [3.4, 3.4]], C.goldL); p.ell(4.5, 4.8, 1.6, 1.6, WHITE);
  SPR.star = addSpr(p, 4, 4);
  // market huts: red board walls with white trim, a snowy roof, a lit counter with goods
  SPR.hut = []; SPR.hutLit = [];
  for (let v = 0; v < 3; v++) {
    const h = 30, p = new Pix(44, h), lit = new Pix(44, h);
    p.poly([[0, 9], [22, 0], [44, 9]], C.snow); p.poly([[2, 9], [22, 2], [42, 9]], C.snowS); p.rect(0, 8, 44, 2, C.trim);
    p.rect(2, 10, 40, 20, C.hut); for (let x = 4; x < 42; x += 4) p.rect(x, 10, 1, 20, C.hutD);
    p.rect(2, 10, 1, 20, C.trim); p.rect(41, 10, 1, 20, C.trim);
    p.rect(6, 13, 32, 10, C.hutD); lit.rect(7, 14, 30, 8, C.warmD); lit.rect(8, 14, 28, 6, C.warm);
    const gc = [[C.red, C.gold], [C.green, C.white], [C.blue, C.gold]][v];
    for (let x = 9; x < 35; x += 4) lit.rect(x, 18 - (x % 3), 2, 2 + (x % 3), gc[((x - 9) / 4) % 2]);
    p.rect(4, 23, 36, 2, C.woodL); p.rect(4, 25, 36, 1, C.woodD);
    for (let x = 4; x < 41; x += 3) p.px(x, 10, [C.red, C.gold, C.green][(x + v) % 3]);
    SPR.hut.push(addSpr(p.outline(C.ink), 22, h - 1)); SPR.hutLit.push(addSpr(lit, 22, h - 1));
  }
  p = new Pix(11, 11); p.ell(5.5, 5.5, 5, 5, col('#f4f0d8')); p.ell(4, 4, 1, 1, col('#d8d4bc')); p.ell(7, 7, 1.4, 1.2, col('#d8d4bc')); SPR.moon = addSpr(p, 5, 5);
}

// ---- small things drawn in the scene: hearts, a tick, number badges, a coin
function paintUI() {
  let p = new Pix(7, 6); for (const [x, y] of [[1, 0], [2, 0], [4, 0], [5, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [2, 4], [3, 4], [4, 4], [3, 5]]) p.px(x, y, WHITE);
  SPR.heart = addSpr(p.outline(C.ink), 4, 4);
  p = new Pix(7, 6); for (const [x, y] of [[6, 0], [5, 1], [6, 1], [0, 2], [4, 2], [5, 2], [0, 3], [1, 3], [3, 3], [4, 3], [1, 4], [2, 4], [3, 4], [2, 5]]) p.px(x, y, WHITE);
  SPR.tick = addSpr(p.outline(C.ink), 4, 4);
  p = new Pix(9, 9); p.ell(4.5, 4.5, 4.4, 4.4, WHITE); SPR.badge = addSpr(p.outline(C.ink), 5, 5);
  p = new Pix(7, 7); p.ell(3.5, 3.5, 3.4, 3.4, C.gold); p.ell(3.5, 3.5, 2.2, 2.2, C.goldL); p.rect(3, 2, 1, 3, C.goldD); SPR.coin = addSpr(p.outline(C.ink), 4, 4);
  p = new Pix(5, 5); p.rect(0, 2, 5, 1, WHITE); p.rect(2, 0, 1, 5, WHITE); SPR.plus = addSpr(p, 2, 2);
}

// ---- glows, puffs, sparkles, the pixel font (from Day 21)
function paintProps() {
  let p = new Pix(1, 1); p.d[0] = WHITE; SPR.dot = addSpr(p, 0, 0); ATL.white = [SPR.dot.x, SPR.dot.y];
  for (const r of [2, 3, 4, 5]) { p = new Pix(r * 2 + 2, r * 2 + 2); p.ell(r + 1, r + 1, r + 0.2, r + 0.2, WHITE); SPR['puff' + r] = addSpr(p, r + 1, r + 1); }
  p = new Pix(5, 5); for (const [x, y] of [[2, 0], [2, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [2, 3], [2, 4], [1, 1], [3, 1], [1, 3], [3, 3]]) p.px(x, y, (x === 2 || y === 2) ? WHITE : col('#ffffff', 0.5)); SPR.sparkle = addSpr(p, 2, 2);
  p = new Pix(9, 9); for (let i = 0; i < 9; i++) { const a = Math.abs(i - 4); const c = col('#ffffff', a === 0 ? 1 : a < 2 ? 0.8 : a < 3 ? 0.45 : 0.2); p.px(i, 4, c); p.px(4, i, c); } p.px(3, 3, col('#ffffff', 0.5)); p.px(5, 5, col('#ffffff', 0.5)); p.px(3, 5, col('#ffffff', 0.5)); p.px(5, 3, col('#ffffff', 0.5));
  SPR.twinkle = addSpr(p, 4, 4);
  for (const [name, r] of [['glow8', 8], ['glow16', 16], ['glow32', 32]]) {
    p = new Pix(r * 2, r * 2);
    for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) { const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r; if (d < 1) { const a = Math.round(Math.pow(1 - d, 1.8) * 6) / 6; if (a > 0) p.px(x, y, col('#ffffff', a)); } }
    SPR[name] = addSpr(p, r, r);
  }
}
const FONT = {
  '0': '###/#.#/#.#/#.#/###', '1': '.#./##./.#./.#./###', '2': '###/..#/###/#../###', '3': '###/..#/.##/..#/###', '4': '#.#/#.#/###/..#/..#', '5': '###/#../###/..#/###',
  '6': '###/#../###/#.#/###', '7': '###/..#/.#./.#./.#.', '8': '###/#.#/###/#.#/###', '9': '###/#.#/###/..#/###', '+': '.../.#./###/.#./...', '-': '.../.../###/.../...', '!': '.#./.#./.#./.../.#.',
  '.': '.../.../.../.../.#.', "'": '.#./.#./.../.../...', '?': '###/..#/.##/.../.#.', ':': '.../.#./.../.#./...', '/': '..#/..#/.#./#../#..', 'x': '.../#.#/.#./#.#/...',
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
// pictures for the HTML (the start card's toys)
const ICON = {};
function pixURL(p) {
  const c = document.createElement('canvas'); c.width = p.w; c.height = p.h;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.d.slice().buffer), p.w, p.h), 0, 0);
  return c.toDataURL();
}
function paintIcons() {
  for (const k of TOYS) ICON[k] = pixURL(SPR.toy[k].pix);
  ICON.box = pixURL(SPR.box.stripes.pix);
  ICON.coin = pixURL(SPR.coin.pix);
}
// ---- Santa's sleigh in flight (facing right): two reindeer, the lead one with a red nose, gold reins, a red sleigh on
// curled gold runners, Santa in it and his sack behind
function paintSleigh() {
  const p = new Pix(52, 18), deer = (x, y, leg) => {
    p.ell(x, y, 4.2, 2.2, C.woodL); p.rect(x - 3, y + 1, 6, 1, C.wood);              // body, shaded belly
    p.line(x + 3, y - 1, x + 5, y - 4, C.woodL, 2); p.ell(x + 6, y - 4.5, 1.6, 1.2, C.woodL);   // neck, head
    p.line(x + 4.5, y - 5.5, x + 3.5, y - 8, C.creamS); p.line(x + 3.5, y - 7, x + 2.5, y - 7.5, C.creamS); p.line(x + 5.5, y - 6, x + 6, y - 8.5, C.creamS);
    for (const [lx, d] of [[x - 3, leg], [x - 1.5, -leg], [x + 1.5, leg], [x + 3, -leg]]) p.line(lx, y + 1.5, lx + d, y + 4, C.woodD);
  };
  deer(31, 10, 1.5); deer(42, 9, -1.5);
  p.px(50, 4, C.redL);                                                                  // the lead reindeer's red nose
  p.line(19, 9, 27, 10, C.gold); p.line(34, 10, 39, 9, C.gold);                         // reins
  p.poly([[19, 9], [4, 9], [2, 6], [1, 9], [3, 14], [17, 14], [19, 12]], C.red); p.rect(5, 9, 13, 1, C.redL); p.rect(3, 13, 14, 1, C.redD);
  p.line(2, 16, 19, 16, C.gold); p.line(19, 16, 21, 14, C.gold); p.line(0, 15, 2, 16, C.gold); p.line(16, 14, 16, 16, C.goldD); p.line(6, 14, 6, 16, C.goldD);
  p.ell(6, 6.5, 2.6, 2.6, C.woodL); p.px(6, 4, C.woodD);                                // the sack
  p.ell(11, 7, 3, 2.6, C.red); p.ell(12.5, 5.5, 1.8, 1.6, C.skin); p.ell(12.7, 6.8, 1.8, 1.2, C.white);   // Santa: coat, face, beard
  p.poly([[10, 4], [14, 4], [11, 1], [8.5, 2]], C.red); p.px(8.5, 2, C.white); p.rect(10, 4, 4, 1, C.white);   // his hat
  SPR.sleigh = addSpr(p.outline(C.ink), 26, 9);
}
function buildArt() {
  ATL.pix = new Pix(ATL.W, ATL.H);
  paintProps(); paintFont(); paintUI(); paintElf(); paintToys(); paintWrap(); paintStall(); paintFaces(); paintPeople(); paintMarket(); paintSleigh();
  if (typeof document !== 'undefined') paintIcons();
}
