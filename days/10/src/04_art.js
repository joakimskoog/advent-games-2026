// =====================================================================================
//  Pixel art, painted by code at boot into one atlas: a tiny pixel canvas (Pix) with rects,
//  ellipses, polygons, thick strokes and an automatic 1 px ink outline. Cards are 28x36 with
//  a 20x20 icon on a coloured panel; the tree, window, fireplace, board and elf are single
//  sprites with their hooks (glass rect, fire spot, bulbs, ornament slots) kept as data.
// =====================================================================================
class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  px(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); }
  // a rectangle with cut corners (r = 2 gives the soft pixel-art round)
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
  // only where already painted (shading, patterns)
  over(x, y, c) { if (this.get(Math.round(x), Math.round(y))) this.px(x, y, c); }
  overIf(x, y, c, was) { if (this.get(Math.round(x), Math.round(y)) === was) this.px(x, y, c); }
  blit(src, x, y) { for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) { const v = src.d[j * src.w + i]; if (v) this.px(x + i, y + j, v); } }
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
const SPR = { face: {}, mini: {}, icon: {} };
const hash2 = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

// =====================================================================================
//  The cards: 28x36 with a 1 px ink outline, a cream face with a coloured panel, or the red back
// =====================================================================================
const CARD_W = 28, CARD_H = 36;
const PANEL = { bell: 'pGreen', star: 'pNavy', mitten: 'pSky', cane: 'pTeal', bauble: 'pPink', gift: 'pCoral', ginger: 'pLav', stocking: 'pButter' };
function cardMask() { const p = new Pix(CARD_W, CARD_H); p.rrect(1, 1, CARD_W - 2, CARD_H - 2, WHITE, 2); return p; }
function paintBack() {
  const p = new Pix(CARD_W, CARD_H);
  p.rrect(1, 1, 26, 34, C.red, 2);
  for (let y = 4; y < 31; y++) for (let x = 4; x < 24; x++) if ((x + y) % 6 === 0 || (x - y + 60) % 6 === 0) p.px(x, y, C.redD);
  // cream border inside the edge
  for (let x = 4; x < 24; x++) { p.px(x, 3, C.cream); p.px(x, 31, C.cream); }
  for (let y = 4; y < 31; y++) { p.px(3, y, C.cream); p.px(24, y, C.cream); }
  for (let x = 3; x < 25; x++) p.px(x, 1, C.redL);
  for (let x = 1; x < 27; x++) { p.over(x, 33, C.redD); p.over(x, 34, C.redD); }
  // the emblem: a gold snowflake on a cream disc
  p.ell(14, 17, 6.2, 6.2, C.redD); p.ell(14, 17, 5.4, 5.4, C.cream); p.ell(14, 17, 4.6, 4.6, C.creamS); p.ell(13.6, 16.6, 4.3, 4.3, C.cream);
  for (let a = 0; a < 6; a++) {
    const ca = Math.cos(a * PI / 3 + PI / 2), sa = Math.sin(a * PI / 3 + PI / 2);
    for (let r = 0; r <= 4; r += 0.5) p.px(13.5 + ca * r + 0.5, 16.5 + sa * r + 0.5, r > 3.2 ? C.goldD : C.gold);
    p.px(13.5 + ca * 2.6 + sa * 1 + 0.5, 16.5 + sa * 2.6 - ca * 1 + 0.5, C.gold); p.px(13.5 + ca * 2.6 - sa * 1 + 0.5, 16.5 + sa * 2.6 + ca * 1 + 0.5, C.gold);
  }
  p.px(14, 17, C.goldL);
  return addSpr(p.outline(C.ink), 14, 18);
}
function paintFace(icon) {
  const p = new Pix(CARD_W, CARD_H), pc = C[PANEL[icon]];
  p.rrect(1, 1, 26, 34, C.cream, 2);
  for (let x = 3; x < 25; x++) p.px(x, 1, C.white);
  p.rect(2, 33, 24, 1, C.creamS); p.rect(3, 34, 22, 1, C.creamS);
  p.rrect(3, 3, 22, 28, pc, 2);
  for (let x = 3; x < 25; x++) { p.overIf(x, 29, shade(pc, 0.8), pc); p.overIf(x, 30, shade(pc, 0.8), pc); }
  if (icon === 'star') for (const [x, y] of [[5, 6], [21, 5], [6, 26], [22, 25], [19, 9], [8, 22]]) p.px(x, y, (x + y) % 3 ? C.snowS : C.white);
  p.blit(SPR.icon[icon].pix, 4, 7);
  return addSpr(p.outline(C.ink), 14, 18);
}
// the gold rim a matched card gets (the card body's edge)
function paintRim() {
  const m = cardMask(), p = new Pix(CARD_W, CARD_H);
  for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) if (m.get(x, y) && (!m.get(x - 1, y) || !m.get(x + 1, y) || !m.get(x, y - 1) || !m.get(x, y + 1) || !m.get(x - 1, y - 1) || !m.get(x + 1, y + 1))) p.px(x, y, (x + y) % 4 ? C.gold : C.goldL);
  return addSpr(p, 14, 18);
}
// the keyboard cursor: a gold frame 2 px outside the card
function paintSel() {
  const p = new Pix(CARD_W + 6, CARD_H + 6);
  p.rrect(0, 0, CARD_W + 6, CARD_H + 6, C.ink, 3); p.rrect(1, 1, CARD_W + 4, CARD_H + 4, C.gold, 3); p.rrect(3, 3, CARD_W, CARD_H, 0, 0);
  for (let y = 3; y < CARD_H + 3; y++) for (let x = 3; x < CARD_W + 3; x++) p.d[y * p.w + x] = 0;
  for (const [x, y] of [[2, 2], [CARD_W + 3, 2], [2, CARD_H + 3], [CARD_W + 3, CARD_H + 3]]) p.px(x, y, C.goldL);
  return addSpr(p, 17, 21);
}
// a shine that sweeps across a face-down card now and then (additive, masked to the card)
function paintGlints() {
  const m = cardMask(), out = [];
  for (let f = 0; f < 8; f++) {
    const p = new Pix(CARD_W, CARD_H), o = -14 + f * 6;
    for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) { const d = x - y * 0.55 - o; if (m.get(x, y) && d >= 0 && d < 4) p.px(x, y, col('#ffffff', d < 1 || d >= 3 ? 0.18 : 0.34)); }
    out.push(addSpr(p, 14, 18));
  }
  return out;
}

// ---- the icons, 20x20 each, ink outlined
function icoBell() {
  const p = new Pix(20, 20), cx = 10, hw = [2.6, 3.4, 4, 4.4, 4.8, 5.2, 5.6, 6.1, 6.7, 7.6, 8.4];
  hw.forEach((w, j) => {
    const y = 5 + j;
    for (let x = 0; x < 20; x++) { const d = x + 0.5 - cx; if (Math.abs(d) <= w) p.px(x, y, d < -w * 0.35 && d > -w * 0.75 ? C.goldL : d > w * 0.45 ? C.goldD : C.gold); }
  });
  for (let x = 2; x < 18; x++) p.over(x, 15, C.goldD);
  for (let x = 4; x < 16; x += 2) p.over(x, 12, C.goldD);
  p.rect(9, 16, 2, 2, C.goldD); p.px(9, 16, C.gold);
  // the red bow
  p.ell(6.4, 3.6, 2.6, 1.9, C.red); p.ell(13.6, 3.6, 2.6, 1.9, C.red); p.px(6, 3, C.redD); p.px(13, 3, C.redD);
  p.line(9.5, 5, 7.5, 8.5, C.red, 2); p.line(10.5, 5, 12.5, 8.5, C.redD, 2);
  p.rect(9, 3, 2, 2, C.redL);
  return p.outline(C.ink);
}
function icoStar() {
  const p = new Pix(20, 20), pts = [];
  for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 3.9 : 9.2; pts.push([10 + Math.cos(a) * r, 10.8 + Math.sin(a) * r]); }
  p.poly(pts, C.yellow);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) if (p.get(x, y)) { const dx = x + 0.5 - 10, dy = y + 0.5 - 10.8; if (dx * 0.8 + dy > 2.2) p.px(x, y, C.gold); else if (dx + dy < -3.2) p.px(x, y, C.goldL); }
  p.px(8, 8, C.white); p.px(9, 8, C.white); p.px(8, 9, C.white);
  return p.outline(C.ink);
}
function icoMitten() {
  // a rounded hand, a thumb that sticks out to the left with a clear notch, a fluffy cuff
  const p = new Pix(20, 20);
  p.ell(12, 6.6, 4.3, 5.8, C.red); p.rect(8, 7, 9, 7, C.red);
  p.line(8, 12, 4.4, 6.4, C.red, 3.4); p.px(4, 5, C.red);
  for (const [x, y] of [[7, 5], [7, 6], [8, 6], [8, 5], [7, 7]]) p.px(x, y, 0);    // the notch between thumb and hand
  for (let y = 0; y < 20; y++) for (let x = 15; x < 20; x++) p.overIf(x, y, C.redD, C.red);
  p.px(10, 2, C.redL); p.px(11, 1, C.redL); p.px(10, 3, C.redL); p.px(4, 5, C.redL);
  for (const [x, y] of [[12, 6], [12, 7], [12, 8], [11, 7], [13, 7]]) p.px(x, y, C.white);
  for (const [x, y] of [[10, 10], [14, 10], [12, 11]]) p.px(x, y, C.snowS);
  // a ribbed white cuff, narrower than the hand and thumb
  p.rect(7, 14, 11, 4, C.white); for (let x = 8; x < 18; x += 2) p.rect(x, 14, 1, 4, C.snowS);
  return p.outline(C.ink);
}
function icoCane() {
  const p = new Pix(20, 20), pts = [];
  for (let y = 18; y >= 7; y -= 0.25) pts.push([12.5, y]);
  for (let a = 0; a <= PI; a += 0.05) pts.push([8.5 + Math.cos(a) * 4, 7 - Math.sin(a) * 4]);
  for (let y = 7; y <= 9.5; y += 0.25) pts.push([4.5, y]);
  let s = 0;
  for (let i = 0; i < pts.length; i++) { if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); p.ell(pts[i][0], pts[i][1], 1.75, 1.75, Math.floor(s / 2.3) % 2 ? C.red : C.white); }
  for (let y = 7; y < 19; y++) { const v = p.get(14, y); if (v === C.red) p.px(14, y, C.redD); else if (v === C.white) p.px(14, y, C.snowS); }
  return p.outline(C.ink);
}
function icoBauble() {
  const p = new Pix(20, 20);
  p.ell(10, 12, 7, 7, C.blueD); p.ell(9.5, 11.4, 6.3, 6.3, C.blue);
  for (let x = 3; x < 17; x++) { const y = 12 + (x % 4 < 2 ? 0 : 1); p.over(x, y, C.gold); p.over(x, y + 1, x % 4 === 1 ? C.goldD : C.gold); }
  p.ell(7, 8.6, 1.6, 1.6, C.blueL); p.px(6, 8, C.white); p.px(12, 16, C.blueL);
  p.rect(8, 4, 5, 2, C.gold); p.rect(8, 5, 5, 1, C.goldD); p.px(9, 4, C.goldL);
  p.px(10, 3, C.goldD); p.px(9, 2, C.goldD); p.px(11, 2, C.goldD); p.px(10, 1, C.goldD);
  return p.outline(C.ink);
}
function icoGift() {
  const p = new Pix(20, 20);
  p.rect(4, 10, 13, 8, C.green); for (let y = 10; y < 18; y++) { p.px(14, y, C.greenD); p.px(15, y, C.greenD); p.px(16, y, C.greenD); } p.rect(4, 17, 13, 1, C.greenD);
  p.rect(3, 7, 15, 3, C.greenL); p.rect(3, 9, 15, 1, C.green);
  p.rect(9, 7, 3, 11, C.gold); p.rect(11, 7, 1, 11, C.goldD); p.rect(4, 13, 13, 2, C.gold); p.rect(4, 14, 13, 1, C.goldD); p.rect(9, 13, 3, 2, C.goldL);
  p.ell(6.8, 5, 2.7, 1.9, C.gold); p.ell(14.2, 5, 2.7, 1.9, C.gold); p.px(7, 5, C.goldD); p.px(14, 5, C.goldD);
  p.rect(9, 4, 3, 3, C.goldL); p.px(11, 6, C.goldD);
  return p.outline(C.ink);
}
function icoGinger() {
  const p = new Pix(20, 20);
  const fig = (o, c) => {
    p.ell(10 + o, 4.6 + o, 3.7, 3.6, c); p.ell(10 + o, 11.4 + o, 4.1, 4.2, c);
    p.line(4.2 + o, 9.6 + o, 15.8 + o, 9.6 + o, c, 3.2);
    p.line(8.2 + o, 13 + o, 6.2 + o, 17.6 + o, c, 3.2); p.line(11.8 + o, 13 + o, 13.8 + o, 17.6 + o, c, 3.2);
  };
  fig(0.6, C.gingerD); fig(0, C.ginger);
  p.px(8, 2, C.gingerL); p.px(7, 3, C.gingerL); p.px(7, 9, C.gingerL); p.px(5, 9, C.gingerL);
  for (const [x, y] of [[4, 9], [5, 10], [4, 10], [15, 9], [16, 10], [15, 10], [6, 17], [7, 17], [13, 17], [14, 17]]) p.px(x, y, C.white);
  p.px(8, 4, C.ink); p.px(11, 4, C.ink); p.px(9, 6, C.redD); p.px(10, 6, C.redD);
  p.px(10, 10, C.red); p.px(10, 13, C.red); p.px(9, 10, C.white); p.px(9, 13, C.white);
  return p.outline(C.ink);
}
function icoStocking() {
  const p = new Pix(20, 20);
  p.rect(6, 6, 8, 8, C.red); p.ell(11.2, 15.4, 5.4, 3.1, C.red);
  p.rect(6, 9, 8, 2, C.green); for (let x = 6; x < 14; x += 2) p.px(x, 9, C.greenL);
  for (let y = 12; y < 19; y++) for (let x = 5; x < 9; x++) if (x + (y - 12) * 0.4 < 8.5) p.overIf(x, y, C.green, C.red);
  for (let y = 12; y < 19; y++) for (let x = 14; x < 18; x++) p.overIf(x, y, C.green, C.red);
  for (let y = 6; y < 13; y++) p.overIf(13, y, C.redD, C.red);
  p.px(7, 7, C.redL); p.px(7, 8, C.redL);
  p.rect(5, 2, 10, 4, C.white); p.rect(5, 5, 10, 1, C.snowS); for (let x = 5; x < 15; x += 2) p.px(x, 1, C.white);
  p.px(15, 0, C.goldD); p.px(16, 1, C.goldD); p.px(15, 2, C.goldD);
  return p.outline(C.ink);
}

// ---- miniatures for the tree (hang from the top centre) and the presents under it (stand on their base)
function paintMinis() {
  let p = new Pix(9, 10); // bell
  p.poly([[2.5, 8], [6.5, 8], [5.6, 3], [3.4, 3]], C.gold); p.rect(2, 7, 5, 1, C.goldD); p.px(4, 8, C.goldD); p.px(3, 4, C.goldL); p.px(3, 2, C.red); p.px(5, 2, C.red); p.px(4, 2, C.redL); p.px(4, 1, C.goldD);
  SPR.mini.bell = addSpr(p.outline(C.ink), 4, 1);
  p = new Pix(9, 10); // bauble
  p.ell(4.5, 6, 3.4, 3.4, C.blueD); p.ell(4.2, 5.7, 3, 3, C.blue); p.px(3, 4, C.blueL); for (let x = 1; x < 8; x++) p.over(x, 6, C.gold); p.rect(3, 2, 3, 1, C.gold); p.px(4, 1, C.goldD);
  SPR.mini.bauble = addSpr(p.outline(C.ink), 4, 1);
  p = new Pix(8, 11); // cane
  { const pts = []; for (let y = 9.5; y >= 3.5; y -= 0.25) pts.push([4.8, y]); for (let a = 0; a <= PI; a += 0.1) pts.push([3.2 + Math.cos(a) * 1.6, 3.5 - Math.sin(a) * 1.6]); pts.push([1.6, 4.2]); let s = 0; pts.forEach((q, i) => { if (i) s += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]); p.ell(q[0], q[1], 0.75, 0.75, Math.floor(s / 1.6) % 2 ? C.red : C.white); }); }
  SPR.mini.cane = addSpr(p.outline(C.ink), 3, 1);
  p = new Pix(9, 10); // mitten
  p.ell(5.4, 3.6, 2.1, 2.6, C.red); p.rect(4, 4, 4, 3, C.red); p.px(2, 3, C.red); p.px(2, 4, C.red); p.px(3, 5, C.red); p.px(6, 4, C.redD); p.px(6, 5, C.redD); p.rect(3, 7, 5, 2, C.white); p.px(4, 8, C.snowS); p.px(6, 8, C.snowS);
  SPR.mini.mitten = addSpr(p.outline(C.ink), 4, 1);
  p = new Pix(9, 11); // gingerbread
  p.ell(4.5, 2.8, 1.8, 1.8, C.ginger); p.rect(3, 4, 3, 3, C.ginger); p.rect(1, 4, 7, 1, C.ginger); p.px(3, 7, C.ginger); p.px(2, 8, C.ginger); p.px(5, 7, C.ginger); p.px(6, 8, C.ginger);
  p.px(5, 5, C.gingerD); p.px(5, 6, C.gingerD); p.px(4, 5, C.white); p.px(1, 4, C.white); p.px(7, 4, C.white); p.px(4, 2, C.ink);
  SPR.mini.ginger = addSpr(p.outline(C.ink), 4, 1);
  p = new Pix(9, 11); // stocking
  p.rect(2, 1, 5, 2, C.white); p.rect(3, 3, 3, 4, C.red); p.rect(3, 7, 5, 2, C.red); p.px(7, 7, C.green); p.px(7, 8, C.green); p.px(3, 8, C.green); p.px(5, 4, C.green); p.px(4, 4, C.green); p.px(5, 5, C.redD);
  SPR.mini.stocking = addSpr(p.outline(C.ink), 4, 1);
  // the topper star: unlit gold, and lit (white-hot centre)
  const star = (lit) => {
    const q = new Pix(15, 15), pts = [];
    for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 2.7 : 6.4; pts.push([7.5 + Math.cos(a) * r, 7.9 + Math.sin(a) * r]); }
    q.poly(pts, lit ? C.yellow : C.gold);
    for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) if (q.get(x, y)) { const dx = x + 0.5 - 7.5, dy = y + 0.5 - 7.9; if (dx * 0.8 + dy > 1.5) q.px(x, y, lit ? C.gold : C.goldD); else if (lit && Math.hypot(dx, dy) < 2.2) q.px(x, y, C.white); else if (dx + dy < -2.5) q.px(x, y, lit ? C.goldL : C.gold); }
    return addSpr(q.outline(C.ink), 7, 13);
  };
  SPR.topper = star(false); SPR.topperLit = star(true);
  p = new Pix(15, 15); { const pts = []; for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 2.7 : 6.4; pts.push([7.5 + Math.cos(a) * r, 7.9 + Math.sin(a) * r]); } p.poly(pts, col('#ffe9a0', 0.22)); }
  SPR.topperGhost = addSpr(p, 7, 13);
  p = new Pix(16, 13); // the big present: green box, gold ribbon and bow
  p.rect(1, 5, 14, 7, C.green); p.rect(11, 5, 4, 7, C.greenD); p.rect(0, 3, 16, 3, C.greenL); p.rect(7, 3, 3, 9, C.gold); p.rect(9, 3, 1, 9, C.goldD);
  p.ell(5.6, 1.6, 2.3, 1.5, C.gold); p.ell(11.2, 1.6, 2.3, 1.5, C.gold); p.px(8, 2, C.goldL);
  SPR.giftA = addSpr(p.outline(C.ink), 8, 12);
  p = new Pix(13, 11); // the small present: red box, white ribbon
  p.rect(1, 4, 11, 6, C.red); p.rect(9, 4, 3, 6, C.redD); p.rect(0, 2, 13, 3, C.redL); p.rect(5, 2, 3, 8, C.white); p.rect(7, 2, 1, 8, C.snowS); p.ell(4.4, 1, 1.9, 1.2, C.white); p.ell(8.6, 1, 1.9, 1.2, C.white);
  SPR.giftB = addSpr(p.outline(C.ink), 6, 10);
}

// =====================================================================================
//  The tree: four tiers of pine, a red bucket, four garland wires with 38 bulbs, ornament slots
// =====================================================================================
const TREE = { W: 70, H: 108, cx: 35, tiers: [[6, 31, 12.5], [23, 52, 20], [42, 74, 26.5], [62, 97, 33]], bulbs: [], slots: {}, strands: 4 };
function tierW(t, y) { const [top, base, hw] = TREE.tiers[t]; const v = sat((y - top) / (base - top)); return hw * Math.pow(v, 0.82); }
function paintTree() {
  const T = TREE, p = new Pix(T.W, T.H), cx = T.cx;
  for (let t = T.tiers.length - 1; t >= 0; t--) {
    const [top, base, hw] = T.tiers[t], prev = t ? T.tiers[t - 1][1] : -99;
    for (let y = top; y <= base + 1; y++) {
      const jag = (y + t) % 3 === 0 ? 0.9 : 0;
      for (let x = 0; x < T.W; x++) {
        const d = x + 0.5 - cx, w = tierW(t, y) + jag;
        if (Math.abs(d) > w) continue;
        if (y >= base && (Math.floor((x + t * 3) / 2) % 3 === 0)) continue;          // drooping branch tips along the hem
        if (y === base + 1 && (Math.floor((x + t * 3) / 2) % 3 !== 1)) continue;
        const u = d / Math.max(1, w), r = hash2(x, y, t);
        let c = u < -0.42 ? C.pineL : u > 0.38 ? C.pineD : C.pine;
        if (r < 0.12) c = u > 0 ? C.pineDD : C.pineD; else if (r > 0.9 && u < 0.2) c = C.pineL;
        if (y > prev && y <= prev + 3) c = y <= prev + 1 ? C.pineDD : C.pineD;     // shade under the tier above
        if (y >= base) c = u < -0.3 ? C.pine : C.pineD;
        p.px(x, y, c);
      }
    }
  }
  p.px(cx - 1, 4, C.pineD); p.px(cx, 4, C.pine); p.px(cx, 3, C.pineD); p.px(cx - 1, 5, C.pine); p.px(cx, 5, C.pine);
  // trunk and a red bucket with a gold band
  p.rect(cx - 3, 97, 6, 3, C.woodD); p.px(cx - 3, 97, C.wood);
  for (let y = 99; y < 107; y++) { const w = 10 - (y - 99) * 0.4; for (let x = Math.round(cx - w); x < Math.round(cx + w); x++) p.px(x, y, x > cx + w * 0.4 ? C.redD : x < cx - w * 0.5 ? C.redL : C.red); }
  for (let x = cx - 11; x < cx + 11; x++) p.px(x, 99, C.redL);
  for (let x = cx - 10; x < cx + 10; x++) p.over(x, 102, x > cx + 4 ? C.goldD : C.gold);
  // garland wires: one swag per tier, left end a little higher; bulbs every 5 px along it
  const BCOL = [0, 1, 2, 3, 4];
  T.bulbs.length = 0;
  for (let t = 0; t < 4; t++) {
    const [, base] = T.tiers[t], yL = base - 8, yR = base - 4;
    const wl = tierW(t, yL) - 1.5, wr = tierW(t, yR) - 1.5, x0 = cx - wl, x1 = cx + wr;
    let k = 0;
    for (let x = Math.ceil(x0); x <= Math.floor(x1); x++) {
      const u = (x - x0) / (x1 - x0), y = Math.round(lerp(yL, yR, u) + 3.2 * Math.sin(PI * u));
      if (p.get(x, y)) p.px(x, y, C.wire);
      if ((x - Math.ceil(x0)) % 5 === 2) T.bulbs.push({ x: x - cx, y: y - (T.H - 1) + 1, s: t, k: k++, c: BCOL[(T.bulbs.length * 3 + t) % 5] });
    }
  }
  // ornament slots: two per icon (stars go to the top, presents under the tree)
  const slot = (t, u, v) => {
    const top = t ? T.tiers[t - 1][1] + 3 : T.tiers[0][0] + 9, bot = T.tiers[t][1] - 9, y = Math.round(lerp(top, bot, v));
    return [Math.round(u * (tierW(t, y) - 4)), y - (T.H - 1)];
  };
  T.slots = {
    bell: [slot(1, -0.55, 0.2), slot(3, 0.55, 0.15)],
    bauble: [slot(0, 0.5, 0.7), slot(2, -0.62, 0.35)],
    cane: [slot(1, 0.6, 0.3), slot(3, -0.15, 0.45)],
    mitten: [slot(2, 0.62, 0.15), slot(3, -0.78, 0.1)],
    ginger: [slot(2, 0.02, 0.1), slot(3, 0.86, 0.55)],
    stocking: [slot(1, 0.02, 0.75), slot(2, 0.35, 0.95)],
    star: [[0, T.tiers[0][0] - T.H + 2], [0, T.tiers[0][0] - T.H + 2]],
    gift: [[-17, 1], [15, 1]],
  };
  return addSpr(p.outline(C.ink), cx, T.H - 1);
}

// =====================================================================================
//  The room: a frosted window (the glass is left empty: the room shader paints the night
//  outside), a brick fireplace with four fire frames, and the felt board
// =====================================================================================
const WIN = { W: 74, H: 84, glass: [9, 11, 56, 62] };
function paintWindow() {
  const p = new Pix(WIN.W, WIN.H), [gx, gy, gw, gh] = WIN.glass, fx = gx - 4, fy = gy - 4, fw = gw + 8, fh = gh + 8;
  p.rect(fx, fy, fw, fh, C.cream);
  for (let x = fx; x < fx + fw; x++) { p.px(x, fy, C.white); p.px(x, fy + fh - 1, C.creamD); }
  for (let y = fy; y < fy + fh; y++) { p.px(fx, y, C.white); p.px(fx + fw - 1, y, C.creamD); }
  for (let y = gy - 1; y <= gy + gh; y++) { p.px(gx - 1, y, C.creamD); }
  for (let x = gx - 1; x <= gx + gw; x++) p.px(x, gy - 1, C.creamD);
  p.rect(gx, gy, gw, gh, 0);
  // mullions: a cross, the bar a little above the middle
  const mx = gx + (gw >> 1) - 1, my = gy + Math.round(gh * 0.42);
  p.rect(mx, gy, 3, gh, C.cream); p.rect(mx + 2, gy, 1, gh, C.creamS); p.rect(gx, my, gw, 3, C.cream); p.rect(gx, my + 2, gw, 1, C.creamS);
  // the sill
  p.rect(fx - 4, fy + fh, fw + 8, 4, C.cream); p.rect(fx - 4, fy + fh + 3, fw + 8, 1, C.creamD); p.rect(fx - 4, fy + fh, fw + 8, 1, C.white);
  // a pine garland along the top with a red bow and berries
  for (let x = fx - 2; x < fx + fw + 2; x++) {
    const sag = Math.sin((x - fx) / fw * PI) * 4, y = Math.round(fy + 1 + sag);
    for (let k = -2; k <= 1; k++) if (hash2(x, k, 3) > 0.25) p.px(x, y + k, hash2(x, k, 9) > 0.6 ? C.pineL : hash2(x, k, 5) > 0.5 ? C.pine : C.pineD);
    if (x % 9 === 4) { p.px(x, y + 2, C.red); p.px(x + 1, y + 2, C.redL); }
  }
  const bx = fx + (fw >> 1);
  p.ell(bx - 3, fy + 3, 3, 2, C.red); p.ell(bx + 3, fy + 3, 3, 2, C.red); p.rect(bx - 1, fy + 2, 2, 3, C.redD); p.line(bx - 1, fy + 5, bx - 3, fy + 10, C.red, 2); p.line(bx, fy + 5, bx + 2, fy + 10, C.redD, 2);
  p.outline(C.ink);
  // frost creeping in from the glass corners (after the outline, so it isn't inked)
  for (const [cx0, cy0, sx, sy] of [[gx, gy, 1, 1], [gx + gw - 1, gy, -1, 1], [gx, gy + gh - 1, 1, -1], [gx + gw - 1, gy + gh - 1, -1, -1], [mx - 1, my - 1, -1, -1], [mx + 3, my + 3, 1, 1], [mx - 1, my + 3, -1, 1], [mx + 3, my - 1, 1, -1]]) {
    for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) {
      const x = cx0 + i * sx, y = cy0 + j * sy, r = i + j + hash2(x, y, 2) * 3;
      if (r < 6.5 && !p.get(x, y)) p.px(x, y, col('#e8f2ff', r < 3 ? 0.55 : 0.28));
    }
  }
  SPR.window = addSpr(p, 0, 0);
}
const FIRE = { W: 52, H: 62, spot: [26, 54] };
function paintFireplace() {
  const p = new Pix(FIRE.W, FIRE.H);
  // brick surround
  for (let y = 10; y < 58; y++) for (let x = 3; x < 49; x++) {
    const row = Math.floor((y - 10) / 4), bx = Math.floor((x - 3 + (row % 2) * 4) / 8);
    const mortar = (y - 10) % 4 === 3 || (x - 3 + (row % 2) * 4) % 8 === 7;
    const r = hash2(bx, row, 4);
    p.px(x, y, mortar ? C.mortar : r < 0.3 ? C.brickD : r > 0.78 ? C.brickL : C.brick);
  }
  // the opening: an arch, sooty inside, darker brick at the back
  const ox = 13, ow = 26, oy = 28;
  for (let y = oy - 6; y < 58; y++) for (let x = ox; x < ox + ow; x++) {
    const dx = (x + 0.5 - (ox + ow / 2)) / (ow / 2), dy = (y + 0.5 - oy) / 6;
    if (y >= oy || dx * dx + dy * dy <= 1) p.px(x, y, ((x + Math.floor(y / 3)) % 6 === 0 || y % 3 === 0) && y < 50 ? col('#2a1416') : C.soot);
  }
  for (let x = ox - 1; x <= ox + ow; x++) { const dx = (x + 0.5 - (ox + ow / 2)) / (ow / 2 + 1); const y = Math.round(oy - 7 * Math.sqrt(Math.max(0, 1 - dx * dx))); p.px(x, y - 1, C.brickL); }
  // logs and the grate
  p.line(17, 53, 33, 50, C.woodD, 3); p.line(35, 53, 20, 50, C.wood, 3); p.px(34, 51, C.woodL); p.px(18, 51, C.woodL);
  p.rect(14, 55, 24, 1, C.ink2); for (let x = 15; x < 38; x += 4) p.rect(x, 52, 1, 4, C.ink2);
  // mantel shelf with a garland and berries
  p.rect(0, 5, 52, 5, C.wood); p.rect(0, 5, 52, 1, C.woodL); p.rect(0, 9, 52, 1, C.woodD); p.rect(2, 10, 48, 1, C.woodDD);
  for (let x = 1; x < 51; x++) { const y = 3 + Math.round(Math.sin(x * 0.6) * 0.6); if (hash2(x, 1, 7) > 0.2) p.px(x, y, hash2(x, 2, 7) > 0.5 ? C.pineL : C.pine); if (hash2(x, 3, 7) > 0.4) p.px(x, y + 1, C.pineD); if (x % 7 === 3) p.px(x, y - 1, C.red); }
  // hearth slab
  p.rect(0, 58, 52, 4, col('#6a5458')); p.rect(0, 58, 52, 1, col('#8a7276')); p.rect(0, 61, 52, 1, col('#4a3a40'));
  SPR.fireplace = addSpr(p.outline(C.ink), 0, 0);
  // fire: four frames of layered flame tongues
  SPR.fire = [];
  for (let f = 0; f < 4; f++) {
    const q = new Pix(22, 20);
    for (const [k, c, s] of [[1, C.flame3, 1], [0.72, C.flame2, 0.8], [0.42, C.flame, 0.6]]) {
      for (let x = 0; x < 22; x++) {
        const u = (x + 0.5 - 11) / 11, env = Math.max(0, 1 - u * u * (1.2 / s));
        const h = (6 + 11 * env + 3 * Math.sin(x * 1.3 + f * 1.7) * env + 2 * Math.sin(x * 0.7 - f * 2.3)) * k;
        for (let y = 0; y < h; y++) { const yy = 19 - y; if (y > h - 2 && (x + f) % 2) continue; q.px(x, yy, c); }
      }
    }
    for (let i = 0; i < 3; i++) q.px(4 + ((f * 7 + i * 5) % 14), 2 + ((f * 3 + i * 4) % 6), C.flame2);
    SPR.fire.push(addSpr(q, 11, 19));
  }
}
const BOARD = { W: 138, H: 170, inset: 7, gap: 4 };
function paintBoard() {
  const p = new Pix(BOARD.W, BOARD.H), W = BOARD.W, H = BOARD.H;
  p.rrect(1, 1, W - 2, H - 2, C.wood, 3);
  for (let x = 3; x < W - 3; x++) { p.px(x, 1, C.woodL); p.px(x, 2, C.woodL); p.px(x, H - 2, C.woodDD); p.px(x, H - 3, C.woodD); }
  for (let y = 3; y < H - 3; y++) { p.px(1, y, C.woodL); p.px(W - 2, y, C.woodD); }
  for (let i = 0; i < 40; i++) { const x = 3 + Math.floor(hash2(i, 1, 1) * (W - 6)), y = Math.random() < 0.5 ? 3 : H - 5; p.over(x, y, C.woodD); }
  // felt
  p.rrect(5, 5, W - 10, H - 10, C.woodDD, 2);
  p.rrect(6, 6, W - 12, H - 12, C.felt, 2);
  for (let y = 7; y < H - 7; y++) for (let x = 7; x < W - 7; x++) { const r = hash2(x, y, 11); if (r < 0.07) p.px(x, y, C.feltD); else if (r > 0.95) p.px(x, y, C.feltL); }
  for (let x = 7; x < W - 7; x++) p.px(x, 6, C.feltD);
  // the slot under each card
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) p.rrect(BOARD.inset + c * (CARD_W + BOARD.gap) + 1, BOARD.inset + r * (CARD_H + BOARD.gap) + 1, CARD_W - 2, CARD_H - 2, C.slot, 2);
  p.outline(C.ink);
  // holly in two corners
  const holly = (x, y, sx) => {
    p.poly([[x, y], [x + 7 * sx, y - 2], [x + 10 * sx, y + 1], [x + 6 * sx, y + 3]], C.greenD); p.poly([[x, y], [x + 2 * sx, y + 7], [x - 1 * sx, y + 10], [x - 3 * sx, y + 5]], C.green);
    p.px(x + 4 * sx, y, C.greenL); p.ell(x + 1.5 * sx, y + 1.5, 1.6, 1.6, C.red); p.ell(x - 0.5 * sx, y - 0.5, 1.4, 1.4, C.redD); p.px(x + 1 * sx, y + 1, C.redL);
  };
  holly(3, 3, 1); holly(W - 4, H - 6, -1);
  SPR.board = addSpr(p, 0, 0);
}

// =====================================================================================
//  The elf helper: 24x31, facing you. Poses: idle, blink, cheer (arms up), think (hand on chin), clap.
//  Code adds the breath, hops and sways when drawing.
// =====================================================================================
function paintElf(pose) {
  const p = new Pix(24, 32), cx = 12, up = pose === 'cheer', think = pose === 'think', clap = pose === 'clap';
  // striped stockings and curly shoes with little bells
  for (const lx of [cx - 3, cx + 1]) for (let y = 22; y <= 26; y++) { p.px(lx, y, y % 2 ? C.red : C.white); p.px(lx + 1, y, y % 2 ? C.redD : C.snowS); }
  p.rect(cx - 6, 27, 5, 2, C.green); p.px(cx - 7, 26, C.green); p.px(cx - 7, 25, C.gold); p.rect(cx - 6, 28, 5, 1, C.greenD);
  p.rect(cx + 1, 27, 5, 2, C.green); p.px(cx + 6, 26, C.green); p.px(cx + 6, 25, C.gold); p.rect(cx + 1, 28, 5, 1, C.greenD);
  // tunic with a zigzag hem, a belt and a buckle
  for (let y = 15; y <= 22; y++) { const w = 3.6 + (y - 15) * 0.45; for (let x = Math.round(cx - w); x < Math.round(cx + w); x++) p.px(x, y, x >= cx + 2 ? C.greenD : x <= cx - 3 ? C.greenL : C.green); }
  for (let x = cx - 7; x < cx + 7; x++) if (x % 2) p.px(x, 23, C.green); else p.over(x, 22, C.greenD);
  p.rect(cx - 5, 19, 10, 1, C.woodD); p.rect(cx - 1, 19, 2, 1, C.gold);
  // arms (behind the scarf)
  const arm = (x0, y0, x1, y1) => { p.line(x0, y0, x1, y1, C.green, 2); p.rect(Math.round(x1) - 1, Math.round(y1) - 1, 2, 2, C.skin); };
  if (up) { arm(cx - 4, 16, cx - 8, 10); arm(cx + 3, 16, cx + 7, 10); }
  else if (clap) { arm(cx - 4, 16, cx - 1, 18); arm(cx + 3, 16, cx + 1, 18); p.rect(cx - 1, 17, 2, 2, C.skin); }
  else if (think) { arm(cx - 4, 16, cx - 6, 20); p.line(cx + 3, 16, cx + 6, 18, C.green, 2); p.line(cx + 6, 18, cx + 3, 14, C.green, 2); p.rect(cx + 2, 13, 2, 2, C.skin); }
  else { arm(cx - 4, 16, cx - 6, 20); arm(cx + 3, 16, cx + 5, 20); }
  // red scarf with a tail
  p.rect(cx - 4, 14, 8, 2, C.red); p.rect(cx - 4, 15, 8, 1, C.redD); if (!think) { p.rect(cx + 2, 16, 2, 4, C.red); p.px(cx + 3, 19, C.redD); p.px(cx + 2, 20, C.white); p.px(cx + 3, 20, C.white); }
  // head, pointy ears, hair
  const hx = cx + (think ? 1 : 0);
  p.ell(hx, 10, 4.4, 4.1, C.skin); for (let y = 11; y < 14; y++) p.overIf(hx + 3, y, C.skinS, C.skin);
  p.px(hx - 5, 9, C.skin); p.px(hx - 6, 8, C.skin); p.px(hx - 5, 10, C.skinS); p.px(hx + 4, 9, C.skin); p.px(hx + 5, 8, C.skin); p.px(hx + 4, 10, C.skinS);
  p.px(hx - 4, 7, C.hair); p.px(hx - 3, 7, C.hair); p.px(hx + 3, 7, C.hair); p.px(hx - 4, 8, C.hair);
  // face
  if (pose === 'blink') { p.px(hx - 2, 10, C.skinS); p.px(hx + 1, 10, C.skinS); }
  else if (up || clap) { p.px(hx - 3, 10, C.ink); p.px(hx - 2, 9, C.ink); p.px(hx - 1, 10, C.ink); p.px(hx, 10, C.ink); p.px(hx + 1, 9, C.ink); p.px(hx + 2, 10, C.ink); }
  else if (think) { p.px(hx - 1, 9, C.ink); p.px(hx + 2, 9, C.ink); }
  else { p.px(hx - 2, 10, C.ink); p.px(hx + 1, 10, C.ink); }
  p.px(hx - 3, 11, C.cheek); p.px(hx + 2, 11, C.cheek);
  if (up || clap) { p.rect(hx - 1, 12, 2, 1, C.ink); p.px(hx - 1, 13, C.redD); p.px(hx, 13, C.redD); }
  else if (think) p.px(hx + 1, 12, C.ink);
  else { p.px(hx - 1, 12, C.ink); p.px(hx, 12, C.ink); }
  // the hat: fur brim, a cone that flops to the right, a jingle bell
  p.rect(hx - 5, 5, 10, 2, C.white); p.rect(hx - 5, 6, 10, 1, C.snowS);
  p.poly([[hx - 4.5, 5.2], [hx + 4.5, 5.2], [hx + 3, 1.2], [hx + 7.5, 0.2], [hx + 1, 0.6]], C.green); p.px(hx + 2, 3, C.greenD); p.px(hx + 3, 4, C.greenD); p.px(hx - 2, 3, C.greenL);
  p.ell(hx + 8.6, 1.4, 1.4, 1.4, C.gold); p.px(hx + 8, 1, C.goldL);
  return addSpr(p.outline(C.ink), cx, 29);
}

// ---- a 3x5 pixel font with a baked outline (pops over the board)
const FONT = {
  '0': '###/#.#/#.#/#.#/###', '1': '.#./##./.#./.#./###', '2': '###/..#/###/#../###', '3': '###/..#/.##/..#/###', '4': '#.#/#.#/###/..#/..#', '5': '###/#../###/..#/###',
  '6': '###/#../###/#.#/###', '7': '###/..#/.#./.#./.#.', '8': '###/#.#/###/#.#/###', '9': '###/#.#/###/..#/###', '+': '.../.#./###/.#./...', '-': '.../.../###/.../...', '!': '.#./.#./.#./.../.#.',
  '.': '.../.../.../.../.#.', "'": '.#./.#./.../.../...', '?': '###/..#/.##/.../.#.', ':': '.../.#./.../.#./...', '/': '..#/..#/.#./#../#..',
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
    for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) { const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r; if (d < 1) { const a = Math.round(Math.pow(1 - d, 1.8) * 5) / 5; if (a > 0) p.px(x, y, col('#ffffff', a)); } }
    SPR[name] = addSpr(p, r, r);
  }
  // the restart icon for the HUD button: a round arrow
  p = new Pix(13, 13);
  for (let a = 0.7; a < TAU - 0.35; a += 0.05) { p.px(6.5 + Math.cos(a) * 4.2 - 0.5, 6.5 + Math.sin(a) * 4.2 - 0.5, WHITE); p.px(6.5 + Math.cos(a) * 3.3 - 0.5, 6.5 + Math.sin(a) * 3.3 - 0.5, WHITE); }
  p.poly([[8.2, 0.6], [12.2, 4.4], [7.2, 5.6]], WHITE);
  SPR.restart = addSpr(p.outline(C.ink), 6, 6);
}

function buildArt() {
  ATL.pix = new Pix(ATL.W, ATL.H);
  paintProps(); paintFont();
  const ico = { bell: icoBell, star: icoStar, mitten: icoMitten, cane: icoCane, bauble: icoBauble, gift: icoGift, ginger: icoGinger, stocking: icoStocking };
  for (const k of ICONS) { const p = ico[k](); SPR.icon[k] = addSpr(p, 10, 10); }
  SPR.back = paintBack();
  for (const k of ICONS) SPR.face[k] = paintFace(k);
  SPR.rim = paintRim(); SPR.sel = paintSel(); SPR.glint = paintGlints();
  paintMinis();
  SPR.tree = paintTree();
  paintWindow(); paintFireplace(); paintBoard();
  SPR.elf = { idle: paintElf('idle'), blink: paintElf('blink'), cheer: paintElf('cheer'), think: paintElf('think'), clap: paintElf('clap') };
}
// paint a sprite into a 2D canvas (the HUD's restart icon)
function sprToCanvas(s, cv) {
  cv.width = s.w; cv.height = s.h;
  const g = cv.getContext('2d'), img = g.createImageData(s.w, s.h), u = new Uint32Array(img.data.buffer);
  u.set(s.pix.d); g.putImageData(img, 0, 0);
}
