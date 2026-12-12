// =====================================================================================
//  Pixel art, painted by code at boot into one atlas: a tiny pixel canvas (Pix) with rects,
//  ellipses, polygons, thick strokes and an automatic 1 px ink outline. The giant cookie, the
//  golden cookie, the bakery's buildings (each with a separate overlay of its lit windows), the
//  elves, Santa's sleigh and reindeer are single sprites; hooks (chimneys, doors) are kept as data.
//  Style rule: everything at the bakery is baked, iced or candy.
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
  overIf(x, y, c, was) { if (this.get(Math.round(x), Math.round(y)) === was) this.px(x, y, c); }
  flipX() { const o = new Pix(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) o.d[y * this.w + this.w - 1 - x] = this.d[y * this.w + x]; return o; }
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
const SPR = { elf: {}, deer: [], mini: [], bld: {} };
const ICON = {};
const hash2 = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

// =====================================================================================
//  Cookies. One painter for the giant gingerbread cookie (R 44) and the golden one (R 13):
//  a slightly wobbly round, a browned rim lit from the top left, a flat top with spice specks,
//  a scalloped ring of royal icing, an iced snowflake in the middle and six gumdrops.
// =====================================================================================
const DOUGH = { LL: C.doughLL, L: C.doughL, M: C.dough, D: C.doughD, DD: C.doughDD, crust: C.crust, ice: C.icing, iceS: C.icingS, candy: [C.red, C.green], candyD: [C.redD, C.greenD], candyL: [C.redL, C.greenL] };
const GOLDEN = { LL: col('#fffbd8'), L: col('#ffe680'), M: col('#ffcc3a'), D: col('#d89a1e'), DD: col('#a86a12'), crust: col('#7a4a0e'), ice: WHITE, iceS: col('#fff4c0'), candy: [col('#ff5a6a'), col('#fff6d0')], candyD: [col('#b02a3a'), col('#d8b860')], candyL: [col('#ffb0b8'), WHITE] };
function paintCookie(R, P) {
  const S = Math.ceil(R * 2 + 4), p = new Pix(S, S), c = S / 2, k = R / 44, big = R > 20;
  const edge = a => R + k * (0.9 * Math.sin(a * 7 + 0.5) + 0.6 * Math.sin(a * 13 + 1.3) + 0.4 * Math.sin(a * 23));
  const LX = -0.56, LY = -0.83;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy), e = edge(Math.atan2(dy, dx)), n = d / e;
    if (n > 1) continue;
    const b = d > 0 ? (dx * LX + dy * LY) / d : 0, r = hash2(x, y, R);
    let col;
    if (n > 0.86) {
      // the rim: browned and rounded, lit on the top left
      col = b > 0.55 ? P.LL : b > 0.1 ? P.L : b > -0.45 ? P.D : P.DD;
      if (n > 0.965 && b < -0.2) col = P.crust;
    } else {
      // the flat top: gently lighter toward the light, dithered so it reads as pixels
      const l = (dx * LX + dy * LY) / e;
      col = l > 0.42 + r * 0.25 ? P.L : l < -0.5 - r * 0.2 ? P.D : P.M;
      if (n > 0.8 && b < -0.3) col = P.D;
      if (big && r > 0.972) col = P.D;
      else if (big && r < 0.018) col = P.LL;
    }
    p.px(x, y, col);
  }
  // royal icing: a scalloped ring, then a six-armed snowflake, each with a soft baked shadow under it
  const ring = [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), e = edge(a);
    const ri = e * 0.8 - (big ? 2.4 : 1) * Math.abs(Math.sin(a * 9)) * (big ? 1 : 0.6);
    if (Math.abs(d - ri) < (big ? 1.15 : 0.6)) ring.push([x, y, dx * LX + dy * LY < 0]);
  }
  const arms = [];
  const Ls = R * 0.5, w = big ? 2.2 : 1;
  for (let i = 0; i < 6; i++) {
    const a = -PI / 2 + i * PI / 3, ca = Math.cos(a), sa = Math.sin(a);
    arms.push([c, c, c + ca * Ls, c + sa * Ls, w]);
    if (big) for (const [f, len] of [[0.5, 0.32], [0.78, 0.22]]) for (const s of [-1, 1]) {
      const bx = c + ca * Ls * f, by = c + sa * Ls * f, ba = a + s * 0.85;
      arms.push([bx, by, bx + Math.cos(ba) * Ls * len, by + Math.sin(ba) * Ls * len, 1.6]);
    }
  }
  if (big) {
    for (const [x, y] of ring) p.overIf(x + 1, y + 1, P.D, P.M), p.overIf(x + 1, y + 1, P.D, P.L);
    for (const [x0, y0, x1, y1, ww] of arms) p.line(x0 + 1, y0 + 1, x1 + 1, y1 + 1, P.D, ww);
  }
  for (const [x, y, shadow] of ring) p.px(x, y, shadow ? P.iceS : P.ice);
  for (const [x0, y0, x1, y1, ww] of arms) p.line(x0, y0, x1, y1, P.ice, ww);
  if (big) { p.ell(c, c, 3.6, 3.6, P.ice); p.px(c + 1, c + 2, P.iceS); p.px(c + 2, c + 1, P.iceS); for (const [x0, y0, x1, y1] of arms) { p.px(x1 + 0.6, y1 + 0.6, P.iceS); } }
  else p.ell(c, c, 1.6, 1.6, P.ice);
  // six gumdrops between the arms
  for (let i = 0; i < 6; i++) {
    const a = -PI / 2 + PI / 6 + i * PI / 3, rr = R * 0.6, x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr, j = i % 2;
    if (big) {
      p.ell(x + 0.6, y + 0.8, 3.9, 3.9, P.candyD[j]); p.ell(x, y, 3.2, 3.2, P.candy[j]);
      p.px(x - 1.5, y - 1.5, P.candyL[j]); p.px(x - 0.5, y - 1.8, P.candyL[j]); p.px(x - 1.8, y - 0.5, P.candyL[j]);
      p.px(x + 1.5, y + 1.5, P.candyD[j]);
    } else { p.ell(x, y, 1.3, 1.3, P.candy[j]); p.px(x - 0.5, y - 0.5, P.candyL[j]); }
  }
  return p.outline(C.ink);
}
// tiny cookies for the pile and the payoff: gingerbread (iced dot), sugar (sprinkles), chocolate chip
function paintMini(kind) {
  const p = new Pix(9, 9), cx = 4.5, cy = 4.5;
  const pal = [[C.dough, C.doughL, C.doughD], [C.cream, WHITE, C.creamS], [col('#d8a668'), col('#ecc68a'), col('#b07a40')]][kind];
  p.ell(cx, cy, 3.9, 3.6, pal[2]); p.ell(cx - 0.4, cy - 0.4, 3.3, 3.0, pal[0]); p.px(2, 2, pal[1]); p.px(3, 2, pal[1]); p.px(2, 3, pal[1]);
  if (kind === 0) { p.px(4, 4, C.icing); p.px(5, 4, C.icing); p.px(4, 5, C.icingS); }
  else if (kind === 1) { p.px(3, 5, C.red); p.px(5, 3, C.green); p.px(6, 5, C.red); p.px(4, 4, C.mint); }
  else { p.px(3, 5, C.crust); p.px(5, 3, C.crust); p.px(6, 5, C.crust); p.px(4, 4, C.doughDD); }
  return addSpr(p.outline(C.ink), 4, 8);
}
// a gingerbread man (flies into Santa's sack in the payoff)
function paintGinger() {
  const p = new Pix(13, 15), cx = 6.5;
  p.ell(cx, 3.5, 3, 3, C.dough);
  p.rect(4, 6, 5, 5, C.dough); p.line(4, 7, 1.5, 9, C.dough, 2.4); p.line(9, 7, 11.5, 9, C.dough, 2.4);
  p.line(5, 10, 3.5, 13.5, C.dough, 2.6); p.line(8, 10, 9.5, 13.5, C.dough, 2.6);
  for (let y = 0; y < 15; y++) for (let x = 0; x < 13; x++) if (p.get(x, y) === C.dough && (x > 8 || y > 12)) p.px(x, y, C.doughD);
  p.px(5, 3, C.ink); p.px(8, 3, C.ink); p.px(6, 5, C.icing); p.px(7, 5, C.icing);
  p.px(6, 7, C.red); p.px(6, 9, C.green); p.px(2, 9, C.icing); p.px(11, 9, C.icing);
  return addSpr(p.outline(C.ink), 6, 14);
}

// =====================================================================================
//  The bakery, a gingerbread house at the North Pole that grows: the tiny kitchen (then with a
//  second floor), the brick oven, the shop and, behind them all, the cookie factory. Each building
//  is a dark sprite plus an emissive overlay of its lit windows (drawn with a flicker), and keeps
//  its chimney tops (for smoke) and door (for the elves) relative to its anchor (bottom centre).
// =====================================================================================
function bldNew(W, H) { return { p: new Pix(W, H), q: new Pix(W, H), W, H, chim: [], door: null }; }
// a window: icing frame, dark glass, mullions; the lit pane goes to the overlay (warm, lighter at the top)
function bWin(B, x, y, w, h, round = false) {
  const { p, q } = B, inside = (i, j) => !round || Math.hypot(i + 0.5 - w / 2, j + 0.5 - h / 2) <= w / 2;
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
    const edge = i < 0 || j < 0 || i >= w || j >= h;
    if (round) { const d = Math.hypot(i + 0.5 - w / 2, j + 0.5 - h / 2); if (d > w / 2 + 1) continue; if (d > w / 2) { p.px(x + i, y + j, C.icing); continue; } }
    else if (edge) { p.px(x + i, y + j, C.icing); continue; }
    const mull = i === (w >> 1) || j === (h >> 1);
    p.px(x + i, y + j, mull ? C.icingS : j === 0 ? C.glassD : C.glass);
    if (!mull && inside(i, j)) q.px(x + i, y + j, j < h * 0.3 ? C.warmL : j > h * 0.75 ? C.warmD : (i + j) % 6 === 0 ? C.warmL : C.warm);
  }
}
// a snowy gable roof from (x0..x1) at the eave y, peak height above; thick snow that drips over the eave like icing
function bRoof(B, x0, x1, ey, peak, base = C.roof) {
  const { p } = B, mid = (x0 + x1) / 2;
  p.poly([[x0 - 0.5, ey + 1], [mid, ey - peak], [x1 + 0.5, ey + 1]], base);
  for (let y = ey - peak; y <= ey + 1; y++) for (let x = x0; x <= x1; x++) if (p.get(x, y) === base) { const r = hash2(x, y, 7); if (x > mid + 1) p.px(x, y, r > 0.8 ? C.roof : C.roofS); else if (r > 0.93) p.px(x, y, C.roofS); }
  for (let x = Math.ceil(x0); x <= x1; x++) { const n = 1 + Math.floor(Math.abs(Math.sin(x * 0.9)) * 2.4); for (let k = 0; k < n; k++) p.px(x, ey + 2 + k, k === n - 1 ? C.roofS : C.roof); }
}
// gingerbread walls with icing piped down the corners and along the top
function bGinger(B, x, y, w, h) {
  const { p } = B;
  p.rect(x, y, w, h, C.dough);
  for (let j = 0; j < h; j++) { p.px(x + w - 1, y + j, C.doughD); p.px(x + w - 2, y + j, C.doughD); if (hash2(j, w, 3) > 0.7) p.px(x + 2 + Math.floor(hash2(j, h, 4) * (w - 5)), y + j, C.doughL); }
  for (let j = 0; j < h; j++) { p.px(x, y + j, C.icing); p.px(x + w - 1, y + j, C.icingS); }
  for (let i = 0; i < w; i++) { p.px(x + i, y, C.icing); if (i % 4 === 1) p.px(x + i, y + 1, C.icing); if (i % 4 === 2) p.px(x + i, y + 2, C.icingS); }
  for (let i = 0; i < w; i++) p.px(x + i, y + h - 1, C.doughDD);
}
function bDoor(B, x, y, w, h) {
  const { p } = B;
  p.rect(x, y, w, h, C.woodD); p.ell(x + w / 2, y + 1, w / 2, 2, C.woodD);
  p.rect(x + 1, y, 1, h, C.wood); p.px(x + w - 2, y + (h >> 1), C.gold);
  // candy cane stripes up the door frame
  for (let j = -2; j < h; j++) { p.px(x - 1, y + j, (j >> 1) % 2 ? C.red : C.icing); p.px(x + w, y + j, (j >> 1) % 2 ? C.icing : C.red); }
  B.door = [x + w / 2, y + h];
}
function bChimney(B, x, y, h, striped = false) {
  const { p } = B;
  for (let j = 0; j < h; j++) for (let i = 0; i < 6; i++) p.px(x + i, y + j, striped ? (((j + i) >> 1) % 2 ? C.red : C.icing) : ((j % 3 === 2) || ((i + (j / 3 | 0) * 3) % 6 === 5) ? C.mortar : i < 2 ? C.brickL : C.brick));
  p.rect(x - 1, y - 1, 8, 2, C.snow); p.px(x + 6, y - 1, C.snowS);
  B.chim.push([x + 3, y - 2]);
}
function bDone(B, name) {
  B.p.outline(C.ink);
  const ax = B.W >> 1, ay = B.H - 1, s = addSpr(B.p, ax, ay), lit = addSpr(B.q, ax, ay);
  const rel = ([x, y]) => [x - ax, y - ay];
  return (SPR.bld[name] = { s, lit, chim: B.chim.map(rel), door: B.door ? rel(B.door) : [0, 0], W: B.W, H: B.H });
}
// the tiny kitchen (two: with a second floor and a BAKERY sign, once the bakery has grown)
function paintHut(two) {
  const W = 50, H = two ? 76 : 50, B = bldNew(W, H), wx = 4, ww = 42, wh = two ? 46 : 24, wy = H - wh;
  bGinger(B, wx, wy, ww, wh);
  bDoor(B, 21, H - 13, 8, 13);
  bWin(B, 8, H - 15, 8, 8, true); bWin(B, 34, H - 16, 8, 8);
  if (two) {
    bWin(B, 8, wy + 8, 8, 9); bWin(B, 21, wy + 7, 8, 10); bWin(B, 34, wy + 8, 8, 9);
    // a little sign over the door
    const sy = H - 22; B.p.rect(14, sy, 22, 7, C.woodD); B.p.rect(14, sy, 22, 1, C.wood);
    paintWord(B.p, 'BAKE', 17, sy + 1, C.icing);
  }
  bChimney(B, 34, wy - 22, 14);
  bRoof(B, 1, W - 2, wy, 20);
  // a gumdrop on the peak and two on the eaves
  B.p.ell(W / 2, wy - 21, 2.2, 2.2, C.red); B.p.px(W / 2 - 1, wy - 22, C.redL);
  return bDone(B, two ? 'hut2' : 'hut');
}
// the brick oven: a snowy dome with a glowing mouth and a tall chimney
function paintOven() {
  const W = 34, H = 38, B = bldNew(W, H), { p, q } = B;
  bChimney(B, 22, 4, 16);
  p.ell(16, 27, 15, 13, C.brick);
  for (let y = 14; y < H; y++) for (let x = 1; x < 32; x++) if (p.get(x, y) === C.brick) {
    const row = (y / 3) | 0, mort = y % 3 === 2 || ((x + (row % 2) * 2) % 5 === 4);
    p.px(x, y, mort ? C.mortar : x > 22 ? C.brickD : x < 7 ? C.brickL : C.brick);
  }
  p.rect(1, H - 2, 31, 2, C.stoneD);
  // snow on the dome
  for (let x = 4; x < 29; x++) { const top = 27 - Math.round(13 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 16) / 15) ** 2))); for (let k = 0; k < 3; k++) p.px(x, top + k, k < 2 ? C.snow : C.snowS); }
  // the oven mouth: an arch, fire in the overlay
  for (let y = 26; y < H - 2; y++) for (let x = 9; x < 23; x++) {
    const dx = x + 0.5 - 16, dy = y + 0.5 - 30; if (dy < 0 && Math.hypot(dx, dy * 1.4) > 7) continue;
    p.px(x, y, C.ink2);
    const v = (y - 26) / 10, r = hash2(x, y, 5);
    q.px(x, y, v < 0.35 ? C.fire : v < 0.7 ? (r > 0.5 ? C.fireL : C.fire) : (r > 0.4 ? C.fireL : C.warmL));
  }
  for (let x = 8; x < 24; x++) p.px(x, H - 3, C.stone);
  return bDone(B, 'oven');
}
// the shop: cream walls with a striped awning, a big display window full of cookies and a COOKIES sign
function paintShop() {
  const W = 40, H = 42, B = bldNew(W, H), { p, q } = B;
  const wy = 14;
  p.rect(3, wy, 34, H - wy, C.cream);
  for (let j = wy; j < H; j++) { p.px(3, j, (j >> 1) % 2 ? C.red : C.icing); p.px(36, j, (j >> 1) % 2 ? C.icing : C.red); p.px(35, j, C.creamS); }
  // the sign board on the roof line
  p.rect(5, 4, 30, 9, C.woodD); p.rect(5, 4, 30, 1, C.wood); p.rect(5, 12, 30, 1, C.woodDD);
  paintWord(p, 'COOKIES', 7, 6, C.gold);
  for (let x = 2; x < 38; x++) p.px(x, 3, C.snow);
  p.rect(1, wy - 1, 38, 2, C.roof);
  // the awning: red and white stripes with a scalloped hem
  for (let y = wy + 1; y < wy + 7; y++) for (let x = 2; x < 38; x++) p.px(x, y, ((x - 2) >> 2) % 2 ? C.icing : C.red);
  for (let x = 2; x < 38; x++) if ((x - 2) % 4 < 3) p.px(x, wy + 7, ((x - 2) >> 2) % 2 ? C.icingS : C.redD);
  // display window with cookies on shelves (cookies are dark shapes in the lit overlay)
  const x0 = 7, y0 = wy + 10, w = 18, h = 12;
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
    if (i < 0 || j < 0 || i >= w || j >= h) { p.px(x0 + i, y0 + j, C.woodD); continue; }
    p.px(x0 + i, y0 + j, C.glass);
    const shelf = j === 5 || j === 11, ck = (j === 3 || j === 4 || j === 9 || j === 10) && (i % 4 === 1 || i % 4 === 2);
    q.px(x0 + i, y0 + j, shelf ? C.woodL : ck ? (j < 6 ? C.dough : C.doughL) : j < 3 ? C.warmL : C.warm);
  }
  bDoor(B, 28, H - 12, 6, 12);
  return bDone(B, 'shop');
}
// the cookie factory: a long brick hall behind everything, a saw-tooth roof under snow, three candy-cane stacks
function paintFactory() {
  const W = 130, H = 76, B = bldNew(W, H), { p } = B;
  const wy = 34;
  for (let y = wy; y < H; y++) for (let x = 2; x < W - 2; x++) {
    const row = (y / 3) | 0, mort = y % 3 === 2 || ((x + (row % 2) * 3) % 6 === 5);
    p.px(x, y, mort ? C.mortar : x > W - 12 ? C.brickD : C.brick);
  }
  for (let x = 2; x < W - 2; x++) { p.px(x, wy, C.icing); p.px(x, wy + 1, C.icingS); }
  // saw-tooth roof: four teeth with snow on the slopes
  for (let k = 0; k < 4; k++) {
    const x0 = 2 + k * 31.5, x1 = x0 + 31.5;
    p.poly([[x0, wy], [x0, wy - 12], [x1, wy]], C.roofS);
    for (let y = wy - 12; y < wy; y++) for (let x = Math.floor(x0); x < x1; x++) if (p.get(x, y) === C.roofS && hash2(x, y, 9) > 0.35) p.px(x, y, C.roof);
    for (let y = wy - 11; y < wy; y++) p.px(Math.round(x0), y, C.glassL);
  }
  for (let k = 0; k < 3; k++) bChimney(B, 24 + k * 38, 6, 22, true);
  // tall windows in a row and a big gate in the middle
  for (let k = 0; k < 8; k++) { const x = 8 + k * 15 + (k >= 4 ? 4 : 0) - (k >= 4 ? 0 : 0); if (k === 4 || k === 3) continue; bWin(B, x, wy + 7, 8, 14); }
  p.rect(52, H - 22, 26, 22, C.ink2); p.rect(52, H - 22, 26, 2, C.woodD);
  for (let x = 53; x < 77; x += 3) p.rect(x, H - 20, 1, 20, C.woodDD);
  B.door = [65, H];
  return bDone(B, 'factory');
}
// a candy-cane lamp post: a striped post curling over at the top, a lantern hanging from the hook (overlay: its flame)
function paintLamp() {
  const B = bldNew(14, 40), { p, q } = B;
  for (let y = 6; y < 38; y++) for (let x = 5; x < 8; x++) p.px(x, y, ((y + x) >> 1) % 2 ? C.red : C.icing);
  for (let k = 0; k < 9; k++) { const a = PI + k / 8 * PI, x = 9 + Math.cos(a) * 3, y = 6 + Math.sin(a) * 3.5; p.ell(x, y, 1.3, 1.3, k % 3 === 1 ? C.icing : C.red); }
  p.rect(10, 7, 1, 3, C.iron); p.rect(9, 10, 4, 1, C.iron); p.rect(9, 11, 4, 4, C.glass); p.rect(9, 15, 4, 1, C.iron);
  q.rect(10, 11, 2, 4, C.warm); q.px(10, 11, C.warmL);
  p.rect(3, 37, 7, 3, C.iron); p.rect(4, 5, 2, 1, C.snow);
  return bDone(B, 'lamp');
}
// a word in the 3x5 font straight into a sprite (shop signs)
function paintWord(p, s, x, y, c) { for (const ch of s) { const rows = FONT[ch].split('/'); rows.forEach((r, j) => { for (let i = 0; i < 3; i++) if (r[i] === '#') p.px(x + i, y + j, c); }); x += 4; } }

// =====================================================================================
//  Elves: 13x18, facing right (mirrored for left). A red pointy hat with a white bobble that
//  flops back, a pointed ear, a green tunic with a gold belt, red-and-white striped legs, curly
//  boots. Walk is 4 frames (contact, pass, contact, pass) with a one-pixel bob, plus carrying a
//  tray of cookies, a cheer and a wave.
// =====================================================================================
function paintElf(pose, f = 0) {
  const p = new Pix(15, 25), cx = 7, carry = pose === 'carry', cheer = pose === 'cheer', wave = pose === 'wave';
  const bob = (pose === 'walk' || carry) && f % 2 === 1 ? -1 : 0, by = 24 + bob;
  // legs: (forward foot, back foot) x offsets per walk frame
  const stride = (pose === 'walk' || carry) ? [[2, -2], [0, 0], [-2, 2], [0, 0]][f % 4] : [1, -1];
  const leg = (dx, front) => {
    const x = cx + dx; for (let y = by - 5; y < by - 1; y++) p.px(x, y, (y % 2) ? C.icing : C.red);
    p.rect(x - 1, by - 1, 3, 1, front ? C.woodD : C.woodDD); p.px(x + 2, by - 2, front ? C.woodD : C.woodDD);
  };
  leg(stride[1] - 1, false); leg(stride[0] + 1, true);
  // tunic: a little bell shape with a scalloped hem and a gold belt
  for (let y = by - 11; y <= by - 5; y++) { const w = 2.5 + (y - (by - 11)) * 0.45; for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) p.px(x, y, x > cx + 1 ? C.greenD : C.green); }
  for (let x = cx - 5; x <= cx + 5; x++) if (x % 2 === 0) p.over(x, by - 5, C.greenDD);
  p.rect(cx - 3, by - 8, 7, 1, C.goldD); p.px(cx, by - 8, C.gold);
  // arms
  const arm = (x0, y0, x1, y1) => { p.line(x0, y0, x1, y1, C.green, 1.6); p.px(x1, y1, C.skin); };
  if (carry) { arm(cx - 2, by - 10, cx - 3, by - 15); arm(cx + 2, by - 10, cx + 4, by - 15); }
  else if (cheer) { arm(cx - 2, by - 10, cx - 5, by - 15); arm(cx + 2, by - 10, cx + 5, by - 15); }
  else if (wave) { arm(cx - 2, by - 10, cx - 3, by - 6); arm(cx + 2, by - 10, cx + 5, by - 15 + (f % 2)); }
  else { const s = [1, 0, -1, 0][f % 4]; arm(cx - 2, by - 10, cx - 3 - s, by - 6); arm(cx + 2, by - 10, cx + 3 + s, by - 6); }
  // collar, head, ear, face
  p.rect(cx - 2, by - 12, 5, 1, C.red);
  const hy = by - 14 - (carry ? 0 : 0);
  p.ell(cx + 0.5, hy, 2.6, 2.4, C.skin); p.px(cx - 2, hy, C.skin); p.px(cx - 3, hy - 1, C.skin); p.px(cx - 3, hy, C.skinS);
  p.px(cx + 2, hy - 0, C.ink); p.px(cx + 1, hy + 1, C.cheek); if (cheer || wave) p.px(cx + 2, hy + 1, C.redD);
  // the hat: red, pointy, flopping back, white trim and bobble
  p.rect(cx - 2, hy - 3, 6, 1, C.icing);
  p.poly([[cx - 2.5, hy - 3], [cx + 3.5, hy - 3], [cx - 2, hy - 8], [cx - 5, hy - 7]], C.red);
  p.px(cx - 1, hy - 5, C.redL); p.ell(cx - 5.2, hy - 6.6, 1.4, 1.4, C.icing);
  // a tray of cookies held overhead
  if (carry) {
    p.rect(cx - 5, by - 17, 11, 1, C.iron); p.rect(cx - 5, by - 17, 11, 1, col('#c8ccd8'));
    for (const x of [cx - 4, cx - 1, cx + 2]) { p.rect(x, by - 19, 3, 2, C.dough); p.px(x + 1, by - 19, C.doughL); }
  }
  return addSpr(p.outline(C.ink), cx, 24);
}

// =====================================================================================
//  Santa's sleigh (facing right): a red sleigh with gold scrolls on curling runners, Santa in red
//  with a white beard, a sack of cookies behind him. Four reindeer pull it, two frames of a
//  flying gallop; a gold bell on each harness.
// =====================================================================================
function paintSleigh(wave) {
  const p = new Pix(46, 30);
  // the sack (behind Santa)
  p.ell(10, 11, 7, 7, C.sack); for (let y = 4; y < 18; y++) for (let x = 3; x < 17; x++) if (p.get(x, y) === C.sack && x + y > 20) p.px(x, y, C.sackD);
  p.px(8, 5, C.doughL); p.px(9, 4, C.dough); p.px(12, 5, C.icing); p.rect(10, 3, 3, 2, C.dough); p.px(11, 3, C.doughL);
  // Santa: body, belt, arms holding the reins (or waving), head, beard, hat
  p.ell(25, 13, 6, 6, C.red); p.rect(19, 14, 12, 2, C.ink2); p.rect(24, 14, 2, 2, C.gold);
  p.px(21, 9, C.redL); p.px(20, 10, C.redL);
  if (wave) { p.line(29, 11, 33, 4, C.red, 2.2); p.ell(33.5, 3.5, 1.4, 1.4, C.icing); }
  else { p.line(29, 12, 34, 14, C.red, 2.2); p.ell(34.5, 14, 1.4, 1.4, C.icing); }
  p.ell(26, 5.5, 3.4, 3.2, C.skin); p.px(27, 5, C.ink); p.px(28, 6, C.cheek);
  p.ell(26.5, 8.5, 3.6, 2.6, C.icing); p.px(24, 9, C.icingS); p.px(28, 10, C.icingS); p.rect(26, 7, 3, 1, C.icing);
  p.poly([[22, 4], [30, 4], [25, 0], [20, 1.5]], C.red); p.rect(22, 3, 8, 2, C.icing); p.ell(19.5, 1.5, 1.6, 1.6, C.icing);
  // the sleigh body: a curved red tub with a gold trim and a scroll at the front
  p.poly([[2, 14], [38, 14], [41, 9], [44, 9], [42, 18], [36, 24], [6, 24], [2, 19]], C.red);
  for (let y = 14; y < 25; y++) for (let x = 2; x < 45; x++) if (p.get(x, y) === C.red && (y > 20 || x > 39)) p.px(x, y, C.redD);
  for (let x = 3; x < 38; x++) p.px(x, 14, C.gold);
  p.line(4, 19, 34, 19, C.goldD); for (let x = 8; x < 34; x += 6) { p.px(x, 18, C.gold); p.px(x + 1, 20, C.gold); }
  p.ell(42, 11, 2, 2, C.gold); p.px(42, 11, C.goldD);
  // runners: gold, curling up at the front
  p.line(6, 25, 9, 27, C.goldD); p.line(32, 25, 30, 27, C.goldD);
  p.line(2, 28, 40, 28, C.gold); p.line(40, 28, 44, 25, C.gold); p.px(44, 24, C.gold); p.px(43, 23, C.gold);
  return addSpr(p.outline(C.ink), 23, 28);
}
function paintDeer(f) {
  const p = new Pix(24, 19);
  // legs: frame 0 stretched (front forward, back back), frame 1 tucked under
  const legs = f ? [[7, 12, 6, 16], [9, 12, 10, 16], [16, 12, 15, 16], [18, 12, 19, 16]] : [[6, 12, 2, 15], [8, 12, 4, 16], [17, 12, 21, 15], [19, 12, 23, 14]];
  for (const [x0, y0, x1, y1] of legs) { p.line(x0, y0, x1, y1, C.fur, 1.6); p.px(x1, y1, C.woodDD); }
  // body, belly, tail
  p.ell(12, 10, 8, 3.6, C.furL); for (let x = 5; x < 20; x++) { p.over(x, 13, C.furLL); p.over(x, 12, C.furLL); }
  p.px(3, 8, C.furLL); p.px(4, 8, C.icing);
  // neck and head (facing right)
  p.line(18, 9, 20, 5, C.furL, 3); p.ell(21, 5, 2.6, 2.2, C.furL); p.line(22, 6, 24, 7, C.furL, 2); p.px(23, 7, C.ink);
  p.px(21, 4, C.ink); p.px(19, 3, C.fur); p.px(18, 3, C.fur);
  // antlers
  p.line(20, 3, 18, 0, C.antler); p.line(19, 1, 17, 1, C.antler); p.line(21, 3, 22, 0, C.antler); p.px(23, 0, C.antlerD);
  // harness with a gold bell
  p.line(17, 7, 17, 13, C.red); p.line(8, 8, 17, 8, C.red); p.px(17, 13, C.gold); p.px(16, 14, C.goldD);
  return addSpr(p.outline(C.ink), 12, 18);
}

// =====================================================================================
//  Snowman bakers: three snowballs, a chef's toque, coal eyes, a carrot nose, a red scarf and
//  stick arms. Frame 0 holds a rolling pin; frame 1 tosses a cookie up (arms high).
//  The Reindeer Express: a cookie sack the flying reindeer carry on their backs.
// =====================================================================================
const CARROT = col('#f08a2a'), CARROTD = col('#c0561a');
function paintSnowman(f) {
  const p = new Pix(21, 30), cx = 10, by = 29;
  // stick arms behind the body: down and out holding a tray, or up tossing a cookie
  if (f) { p.line(cx - 4, by - 13, cx - 8, by - 19, C.woodD); p.line(cx + 4, by - 13, cx + 8, by - 19, C.woodD); p.px(cx - 9, by - 20, C.woodD); p.px(cx + 9, by - 21, C.woodD); p.px(cx + 9, by - 20, C.woodD); }
  else { p.line(cx - 4, by - 13, cx - 7, by - 10, C.woodD); p.line(cx + 4, by - 13, cx + 7, by - 10, C.woodD); }
  // three snowballs, shaded on the lower right
  const ball = (x, y, rx, ry) => { p.ell(x, y, rx, ry, C.snow); for (let j = -ry - 1; j <= ry + 1; j++) for (let i = -rx - 1; i <= rx + 1; i++) if (p.get(Math.round(x + i), Math.round(y + j)) === C.snow && i * 0.5 + j > ry * 0.45) p.px(x + i, y + j, C.snowS); };
  ball(cx, by - 5, 6.2, 4.8); ball(cx, by - 12.5, 4.7, 3.9); ball(cx, by - 19, 3.8, 3.4);
  p.px(cx - 3, by - 7, WHITE); p.px(cx - 2, by - 14, WHITE);
  // face: coal eyes, a carrot nose pointing right, a coal smile
  p.px(cx - 1, by - 20, C.ink); p.px(cx + 2, by - 20, C.ink);
  p.px(cx + 1, by - 19, CARROT); p.px(cx + 2, by - 19, CARROT); p.px(cx + 3, by - 19, CARROT); p.px(cx + 4, by - 19, CARROTD);
  p.px(cx - 1, by - 17, C.ink2); p.px(cx, by - 16.6, C.ink2); p.px(cx + 1, by - 17, C.ink2);
  // coal buttons, a red scarf with a tail
  p.px(cx, by - 12, C.ink); p.px(cx, by - 9, C.ink); p.px(cx, by - 5, C.ink);
  p.rect(cx - 4, by - 15, 9, 2, C.red); p.rect(cx - 3, by - 15, 3, 1, C.redL); p.rect(cx - 4, by - 13, 2, 3, C.red); p.px(cx - 4, by - 11, C.redD); p.px(cx + 4, by - 14, C.redD);
  // the chef's toque: a shaded band and a puffy top, wider than the band
  p.rect(cx - 3, by - 23, 7, 2, C.icing); p.rect(cx - 3, by - 22, 7, 1, C.icingS);
  p.ell(cx - 2.6, by - 25.2, 2.9, 2.4, C.icing); p.ell(cx + 2.6, by - 25.2, 2.9, 2.4, C.icing); p.ell(cx, by - 26.4, 2.8, 2.2, C.icing);
  p.px(cx - 1, by - 24, C.icingS); p.px(cx + 1, by - 25, C.icingS); p.px(cx + 4, by - 24, C.icingS); p.px(cx + 5, by - 25, C.icingS); p.px(cx - 3, by - 27, WHITE);
  // a tray of two cookies held in front, or a cookie tossed up high
  if (f) { p.ell(cx + 9, by - 25, 1.8, 1.8, C.dough); p.px(cx + 8, by - 26, C.doughL); }
  else { p.rect(cx - 6, by - 10, 13, 1, col('#c8ccd8')); p.rect(cx - 6, by - 9, 13, 1, C.stone); for (const x of [cx - 4, cx + 1]) { p.rect(x, by - 12, 4, 2, C.dough); p.px(x + 1, by - 12, C.doughL); p.px(x + 2, by - 11, C.doughD); } }
  return addSpr(p.outline(C.ink), cx, by);
}
function paintSack() {
  const p = new Pix(9, 9);
  p.ell(4.5, 5.5, 3.6, 3.2, C.sack); p.px(6, 7, C.sackD); p.px(5, 8, C.sackD); p.px(7, 6, C.sackD);
  p.rect(3, 1, 3, 2, C.dough); p.px(4, 1, C.doughL); p.rect(3, 3, 3, 1, C.red);
  return addSpr(p.outline(C.ink), 4, 8);
}

// ---- a 3x5 pixel font with a baked outline (pops over the scene)
const FONT = {
  '0': '###/#.#/#.#/#.#/###', '1': '.#./##./.#./.#./###', '2': '###/..#/###/#../###', '3': '###/..#/.##/..#/###', '4': '#.#/#.#/###/..#/..#', '5': '###/#../###/..#/###',
  '6': '###/#../###/#.#/###', '7': '###/..#/.#./.#./.#.', '8': '###/#.#/###/#.#/###', '9': '###/#.#/###/..#/###', '+': '.../.#./###/.#./...', '-': '.../.../###/.../...', '!': '.#./.#./.#./.../.#.',
  '.': '.../.../.../.../.#.', ',': '.../.../.../.#./#..', "'": '.#./.#./.../.../...', '?': '###/..#/.##/.../.#.', ':': '.../.#./.../.#./...', '/': '..#/..#/.#./#../#..', '%': '#.#/..#/.#./#../#.#',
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
  // a ring (the pulse of a click and a golden cookie)
  p = new Pix(32, 32); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16); if (d > 13.5 && d < 15.5) p.px(x, y, col('#ffffff', d > 14 && d < 15 ? 1 : 0.5)); }
  SPR.ring = addSpr(p, 16, 16);
}

// ---- the card icons (24x24, drawn on small canvases for the HTML cards)
function iconCane() {
  const p = new Pix(24, 24);
  const pts = []; for (let k = 0; k <= 10; k++) { const a = PI + k / 10 * PI; pts.push([12 + Math.cos(a) * 5, 8 + Math.sin(a) * 5]); }
  for (let y = 8; y <= 21; y++) pts.push([17, y]);
  pts.forEach(([x, y], i) => p.ell(x, y, 2.2, 2.2, (i >> 1) % 2 ? C.icing : C.red));
  p.px(9, 5, WHITE); p.px(16, 12, C.redL);
  p.line(2, 14, 5, 12, C.gold); p.line(3, 18, 6, 18, C.gold); p.px(4, 9, C.goldL);
  return p.outline(C.ink);
}
function iconOven() {
  const p = new Pix(24, 24);
  p.rect(16, 2, 4, 8, C.brick); p.rect(15, 1, 6, 2, C.snow);
  p.ell(12, 15, 10, 8, C.brick);
  for (let y = 7; y < 24; y++) for (let x = 1; x < 23; x++) if (p.get(x, y) === C.brick && (y % 3 === 2 || (x + ((y / 3) | 0) * 2) % 5 === 4)) p.px(x, y, C.mortar);
  p.rect(2, 21, 20, 2, C.stoneD);
  for (let y = 14; y < 21; y++) for (let x = 7; x < 17; x++) if (y > 15 || Math.hypot(x + 0.5 - 12, (y - 16) * 1.3) < 5) p.px(x, y, y < 17 ? C.fire : (x + y) % 3 ? C.fireL : C.warmL);
  p.rect(9, 19, 6, 1, C.dough); p.px(10, 18, C.doughL); p.px(13, 18, C.doughL);
  return p.outline(C.ink);
}
function iconElf() {
  const p = new Pix(24, 24);
  p.ell(12, 15, 6, 5.5, C.skin); p.px(5, 13, C.skin); p.px(4, 12, C.skin); p.px(3, 11, C.skin); p.px(19, 13, C.skin); p.px(20, 12, C.skin); p.px(21, 11, C.skin);
  p.px(10, 15, C.ink); p.px(14, 15, C.ink); p.px(9, 17, C.cheek); p.px(15, 17, C.cheek); p.rect(11, 18, 3, 1, C.redD);
  p.poly([[5, 11], [19, 11], [14, 2], [9, 3]], C.red); p.rect(5, 10, 14, 2, C.icing); p.ell(15.5, 2.5, 2, 2, C.icing); p.px(10, 6, C.redL);
  p.rect(8, 21, 8, 3, C.green); p.rect(11, 21, 2, 2, C.gold);
  return p.outline(C.ink);
}
function iconSnowman() {
  const p = new Pix(24, 24);
  p.line(6, 16, 2, 13, C.woodD); p.line(18, 16, 22, 13, C.woodD);
  p.ell(12, 19.5, 6.5, 4, C.snow); p.ell(12, 12.5, 4.6, 3.8, C.snow);
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (p.get(x, y) === C.snow && (x - 12) * 0.5 + (y - 19) > 1.6 && y > 16) p.px(x, y, C.snowS);
  p.px(10, 12, C.ink); p.px(14, 12, C.ink); p.rect(12, 13, 3, 1, CARROT); p.px(15, 13, CARROTD); p.px(11, 15, C.ink2); p.px(13, 15, C.ink2);
  p.rect(7, 16, 10, 2, C.red); p.rect(8, 18, 2, 3, C.red); p.px(9, 16, C.redL);
  p.px(12, 20, C.ink);
  p.rect(9, 5, 7, 4, C.icing); p.rect(9, 8, 7, 1, C.icingS); p.ell(9.5, 4.5, 3, 2.4, C.icing); p.ell(15.5, 4.5, 3, 2.4, C.icing); p.ell(12.5, 3.2, 2.8, 2.2, C.icing); p.px(11, 6, C.icingS); p.px(14, 5, C.icingS); p.px(17, 5, C.icingS);
  return p.outline(C.ink);
}
function iconDeer() {
  const p = new Pix(24, 24);
  // antlers
  p.line(8, 8, 4, 1, C.antler, 1.4); p.line(6, 4, 2, 4, C.antler); p.line(16, 8, 20, 1, C.antler, 1.4); p.line(18, 4, 22, 4, C.antler);
  // ears, head, muzzle
  p.ell(5, 10, 2.5, 1.5, C.fur); p.ell(19, 10, 2.5, 1.5, C.fur);
  p.ell(12, 13, 6, 5.5, C.furL); p.ell(12, 18.5, 4.2, 3.3, C.furLL);
  p.px(9, 12, C.ink); p.px(15, 12, C.ink); p.px(9, 11, WHITE); p.px(15, 11, WHITE);
  // the red nose, shining
  p.ell(12, 17, 2.2, 1.8, C.red); p.px(11, 16, C.redL); p.px(12, 16, WHITE);
  p.rect(10, 20, 4, 1, C.woodD);
  // a gold bell collar
  p.rect(7, 22, 10, 2, C.red); p.ell(12, 22.5, 1.5, 1.3, C.gold);
  return p.outline(C.ink);
}
// a silhouette of an icon, for cards not yet discovered
function silhouette(p) { const o = new Pix(p.w, p.h); for (let i = 0; i < p.d.length; i++) if (p.d[i]) o.d[i] = p.d[i] === C.ink ? col('#140c24') : col('#4a3a5a'); return o; }
function toCanvas(p) {
  const cv = document.createElement('canvas'); cv.width = p.w; cv.height = p.h;
  cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.d.buffer.slice(0)), p.w, p.h), 0, 0);
  return cv;
}

function buildArt() {
  ATL.pix = new Pix(ATL.W, ATL.H);
  paintProps(); paintFont();
  SPR.cookie = addSpr(paintCookie(44, DOUGH)); SPR.cookie.ax = SPR.cookie.w / 2; SPR.cookie.ay = SPR.cookie.h / 2;
  SPR.gold = addSpr(paintCookie(13, GOLDEN)); SPR.gold.ax = SPR.gold.w / 2; SPR.gold.ay = SPR.gold.h / 2;
  for (let k = 0; k < 3; k++) SPR.mini.push(paintMini(k));
  SPR.ginger = paintGinger();
  paintHut(false); paintHut(true); paintOven(); paintShop(); paintFactory(); paintLamp();
  for (let f = 0; f < 4; f++) { SPR.elf['walk' + f] = paintElf('walk', f); SPR.elf['carry' + f] = paintElf('carry', f); }
  SPR.elf.cheer = paintElf('cheer'); SPR.elf.wave0 = paintElf('wave', 0); SPR.elf.wave1 = paintElf('wave', 1); SPR.elf.idle = paintElf('idle');
  SPR.sleigh = paintSleigh(false); SPR.sleighWave = paintSleigh(true);
  SPR.deer = [paintDeer(0), paintDeer(1)];
  SPR.snowman = [paintSnowman(0), paintSnowman(1)]; SPR.sack = paintSack();
  ICON.cane = iconCane(); ICON.oven = iconOven(); ICON.elf = iconElf(); ICON.snowman = iconSnowman(); ICON.deer = iconDeer();
}
