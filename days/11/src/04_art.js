// =====================================================================================
//  Pixel art, painted by code at boot into one atlas: a tiny pixel canvas (Pix) with rects,
//  ellipses, polygons, thick strokes and an automatic 1 px ink outline. The tree, the six big
//  bulbs, the cottages, lamps and the helper are single sprites; their hooks (bulb sockets,
//  strand curves, ornaments, windows, chimneys) are kept as data for the scene to light.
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
const SPR = { bulb: [], bulbLit: [], house: [], win: {}, helper: {} };
const hash2 = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

// =====================================================================================
//  The big bulbs: 18x26 C9 glass bulbs hanging from a green socket, unlit (deep tinted glass, the colour
//  still reads at night) and lit (bright, white-hot core). The scene adds the halo.
// =====================================================================================
const BULB = PAL_BULBS();
function PAL_BULBS() {
  return [0, 1, 2, 3, 4, 5].map(i => {
    const h = PAL['b' + i], c = col(h);
    return { hex: h, rgb: rgbOf(h), c, lit: c, hi: shade(c, 1.22), core: shade(c, 1.5), mid: shade(c, 0.82), dark: shade(c, 0.6), deep: shade(c, 0.42) };
  });
}
const BULB_W = 18, BULB_H = 27, BULB_AY = 3;     // anchor: the socket's top centre (where it hangs)
function paintBulb(i, lit) {
  const B = BULB[i], p = new Pix(BULB_W, BULB_H), cx = 9;
  // the glass: a round shoulder tapering to a soft point (strawberry C9), body from y 8 to 25
  const glass = (x, y) => { const v = (y - 8) / 17; if (v < 0 || v > 1) return false; const hw = v < 0.42 ? 5.8 + Math.sin(v / 0.42 * PI / 2) * 1.9 : 7.7 * Math.pow(1 - (v - 0.42) / 0.58, 0.72); return Math.abs(x + 0.5 - cx) <= hw; };
  for (let y = 0; y < BULB_H; y++) for (let x = 0; x < BULB_W; x++) {
    if (!glass(x, y)) continue;
    const dx = x + 0.5 - cx, dy = y + 0.5 - 14.5, r = Math.hypot(dx * 1.1, dy * 0.8);
    let c;
    if (lit) c = r < 1.6 ? WHITE : r < 3.4 ? B.core : r < 5.4 ? B.hi : B.lit;
    else c = dx > 3.2 || dy > 6.5 ? B.deep : dx < -2.6 && dy < 3 ? B.mid : B.dark;
    p.px(x, y, c);
  }
  // a glint on the shoulder
  if (lit) { p.px(5, 11, WHITE); p.px(5, 12, WHITE); p.px(6, 10, WHITE); }
  else { p.px(5, 11, shade(B.c, 0.95)); p.px(5, 12, B.mid); p.px(6, 10, shade(B.c, 0.95)); p.px(12, 21, B.dark); }
  // the socket: a ribbed green cap with a brass rim, the wire loop on top
  p.rect(5, 2, 8, 6, C.greenD); for (let x = 5; x < 13; x++) { p.px(x, 2, C.green); if (x % 2) p.px(x, 4, C.pineDD); }
  p.rect(5, 6, 8, 1, C.green); p.rect(4, 7, 10, 1, C.brass); p.px(4, 7, C.goldD); p.px(13, 7, C.goldD);
  p.px(8, 1, C.wire); p.px(9, 1, C.wire); p.px(8, 0, C.wire); p.px(9, 0, C.wire);
  return addSpr(p.outline(C.ink), cx, BULB_AY);
}

// =====================================================================================
//  The tree: 150x186, anchored at the middle of its planter's foot. Five tiers of fir with snow on
//  the tips, a wooden planter with a red band, baubles, a strand wire per round to the goal (the strands' bulbs are
//  drawn by the scene so they can light), the places the golden balls hang past the goal, the star mount at the top.
//  All hooks are stored in TREE.
// =====================================================================================
const TREE = { W: 150, H: 162, ax: 75, ay: 161, tiers: [], strands: [], ornaments: [], balls: [], sockets: [], star: [0, -149] };
// the six big bulbs, relative to the tree's foot: a 1-2-3 triangle (socket top = where each hangs)
const SOCKETS = [[0, -114], [-23, -80], [23, -80], [-46, -46], [0, -46], [46, -46]];
// half the tree's width at height y (relative to the foot, negative is up): the outline of the tiers
function treeHalf(y) { const t = (-y - 20) / 130; return t < 0 || t > 1 ? 0 : 70 * (1 - t); }
function paintTree() {
  const T = TREE, p = new Pix(T.W, T.H), ax = T.ax, ay = T.ay;
  const X = x => ax + x, Y = y => ay + y;
  // five tiers: [bottom y, top y, half width at the bottom] relative to the foot
  T.tiers = [[-20, -80, 70], [-42, -100, 57], [-64, -118, 45], [-86, -136, 32], [-108, -152, 20]];
  T.tiers.forEach(([yb, yt, hw], ti) => {
    for (let y = yt; y <= yb + 4; y++) for (let x = -hw - 2; x <= hw + 2; x++) {
      const v = (y - yt) / (yb - yt);
      const w = hw * Math.pow(v, 0.92) + 1.5;
      // a scalloped hem: drooping branch tips
      const hem = yb - 2.5 * Math.abs(Math.sin((x + ti * 3) * 0.33)) + 2;
      if (Math.abs(x) > w || y > hem) continue;
      const r = hash2(x, y, ti);
      // left side catches the moon, right side in shadow, needle speckle, branch strokes
      const side = x / Math.max(4, w);
      let c = side < -0.45 ? C.pineL : side > 0.4 ? C.pineD : C.pine;
      if ((Math.round(x * 0.5 + y) % 5 === 0) && r > 0.35) c = side > 0.2 ? C.pineDD : C.pineD;
      if (r > 0.93) c = side < 0 ? C.pineLL : C.pineL;
      if (y > hem - 3 && r > 0.6) c = C.pineD;
      p.px(X(x), Y(y), c);
    }
  });
  // shade under each tier's hem (the tier below sits in its shadow)
  T.tiers.forEach(([yb, , hw], ti) => {
    if (ti === 0) return;
    for (let x = -hw; x <= hw; x++) for (let k = 1; k <= 3; k++) { const y = yb - 2.5 * Math.abs(Math.sin((x + ti * 3) * 0.33)) + 2 + k; p.overIf(X(x), Y(Math.round(y)), C.pineDD, C.pine); p.overIf(X(x), Y(Math.round(y)), C.pineDD, C.pineD); }
  });
  // trunk and planter: a wooden box with a red band and a bow
  p.rect(X(-5), Y(-22), 10, 6, C.woodD); p.rect(X(-5), Y(-22), 3, 6, C.wood);
  const bw = 22;
  p.rect(X(-bw), Y(-16), bw * 2, 16, C.wood);
  for (let y = -16; y < 0; y++) { p.px(X(-bw), Y(y), C.woodL); p.px(X(bw - 1), Y(y), C.woodD); }
  for (const x of [-12, -1, 10]) for (let y = -15; y < 0; y++) p.px(X(x), Y(y), C.woodD);
  p.rect(X(-bw - 1), Y(-17), bw * 2 + 2, 2, C.woodL); p.rect(X(-bw - 1), Y(-15), bw * 2 + 2, 1, C.woodD);
  p.rect(X(-bw), Y(-10), bw * 2, 3, C.red); p.rect(X(-bw), Y(-8), bw * 2, 1, C.redD);
  p.ell(X(-3.5), Y(-9), 3, 2, C.red); p.ell(X(3.5), Y(-9), 3, 2, C.red); p.rect(X(-1), Y(-10), 2, 3, C.redD); p.px(X(-4), Y(-10), C.redL); p.px(X(3), Y(-10), C.redL);
  p.line(X(-1), Y(-7), X(-3), Y(-3), C.red, 2); p.line(X(0), Y(-7), X(2), Y(-3), C.redD, 2);
  // snow resting on every tier's hem and a cap at the top
  T.tiers.forEach(([yb, , hw], ti) => {
    for (let x = -hw + 1; x < hw; x++) {
      const y = Math.round(yb - 2.5 * Math.abs(Math.sin((x + ti * 3) * 0.33)) + 2), r = hash2(x, ti, 21);
      if (r < 0.18) continue;
      const top = y - 1 - (r > 0.7 ? 1 : 0);
      for (let yy = top; yy <= y - 0 && yy <= y; yy++) if (p.get(X(x), Y(yy))) p.px(X(x), Y(yy), yy === top ? C.snow : C.snowS);
    }
    // a little snow along the left slope of each tier too
    for (let k = 0; k < 6; k++) { const v = 0.25 + k * 0.12, y = T.tiers[ti][1] + (yb - T.tiers[ti][1]) * v, x = -hw * Math.pow(v, 0.92) + 1; if (hash2(k, ti, 4) > 0.35) { p.over(X(Math.round(x)), Y(Math.round(y)), C.snow); p.over(X(Math.round(x) + 1), Y(Math.round(y)), C.snowS); } }
  });
  p.ell(X(0), Y(-150), 3, 2, C.snow);
  // the strands: one drooping swag of wire for each round up to the goal, bottom to top; their little bulbs are kept as data
  const ys = Array.from({ length: GOAL }, (_, i) => Math.round(-28 - i * 105 / (GOAL - 1)));
  T.strands = ys.map((y0, si) => {
    const hw = treeHalf(y0) - 4, dir = si % 2 ? -1 : 1, pts = [], bulbs = [];
    const sag = 3 + hw * 0.1;
    for (let k = 0; k <= 80; k++) {
      const u = k / 80, x = -hw + 2 * hw * u, y = y0 - 4 + sag * Math.sin(u * PI) + 4 * (dir > 0 ? u : 1 - u) * 0.6;
      pts.push([x, y]);
    }
    for (const [x, y] of pts) p.over(X(Math.round(x)), Y(Math.round(y)), C.wire);
    const n = Math.max(4, Math.round(hw * 2 / 7));
    for (let j = 0; j < n; j++) { const q = pts[Math.round((j + 0.5) / n * 80)]; bulbs.push({ x: Math.round(q[0]), y: Math.round(q[1]) + 1, c: (j + si * 2) % 5 }); }
    return { y: y0, bulbs };
  });
  // where the golden balls hang (one for each round past the goal): spread over the tree, clear of the big bulbs,
  // hung bottom to top. Painted by the scene, so they can drop in one at a time.
  const clearOfBulbs = (x, y, d) => !SOCKETS.some(([sx, sy]) => Math.abs(x - sx) < d && y > sy - 8 && y < sy + 30);
  T.balls = [];
  for (let tries = 0, gap = 19; T.balls.length < PERFECT - GOAL && gap > 8; tries++) {
    if (tries % 2000 === 1999) gap--;
    const y = -30 - hash2(tries, 5, 3) * 102, hw = treeHalf(y) - 7, x = (hash2(tries, 6, 3) * 2 - 1) * hw;
    if (hw < 3 || !clearOfBulbs(x, y, 16)) continue;
    if (T.balls.some(o => Math.hypot(o.x - x, o.y - y) < gap)) continue;
    T.balls.push({ x: Math.round(x), y: Math.round(y) });
  }
  T.balls.sort((a, b) => b.y - a.y || a.x - b.x);
  // baubles, kept clear of the big bulbs' places and the golden balls'
  const ORN = [col('#d83a3a'), col('#ffcc4d'), col('#c4d2ee'), col('#3f8cff'), col('#b06ae8')];
  T.ornaments = [];
  for (let k = 0, tries = 0; k < 12 && tries < 900; tries++) {
    const y = -26 - hash2(tries, 1, 9) * 116, hw = treeHalf(y) - 6, x = (hash2(tries, 2, 9) * 2 - 1) * hw;
    if (hw < 4) continue;
    if (SOCKETS.some(([sx, sy]) => Math.abs(x - sx) < 13 && y > sy - 6 && y < sy + 30)) continue;
    if (T.ornaments.some(o => Math.hypot(o.x - x, o.y - y) < 15) || T.balls.some(o => Math.hypot(o.x - x, o.y - y) < 11)) continue;
    if (T.strands.some(s => Math.abs(s.y - y) < 3)) continue;
    const c = ORN[k % ORN.length], r = 2.2;
    p.ell(X(x), Y(y), r, r, c); p.px(X(x) - 1, Y(y) - 1, shade(c, 1.6)); p.over(X(x) + 1, Y(y) + 1, shade(c, 0.6)); p.px(X(x), Y(y) - 3, C.goldD);
    T.ornaments.push({ x: Math.round(x), y: Math.round(y), c });
    k++;
  }
  // the six sockets: a short dark hook where each big bulb hangs
  T.sockets = SOCKETS.map(([x, y]) => { p.rect(X(x) - 1, Y(y) - 3, 2, 3, C.wire); return [x, y]; });
  return addSpr(p.outline(C.ink), ax, ay);
}
// ---- a golden ball (past the goal, one a round): a cap and hook, a shaded sphere, a hot highlight. Anchor: the hook.
function paintBall() {
  const p = new Pix(11, 13), cx = 5.5, cy = 7.6;
  p.ell(cx, cy, 4.6, 4.6, C.gold);
  for (let y = 0; y < 13; y++) for (let x = 0; x < 11; x++) if (p.get(x, y)) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, l = -dx * 0.6 - dy * 0.8;
    p.px(x, y, l > 2.6 ? col('#fff6c8') : l > 1.2 ? C.goldL : l > -1.6 ? C.gold : l > -3 ? C.goldD : col('#8a5a1a'));
  }
  p.px(3, 5, WHITE); p.px(4, 5, col('#fff6c8')); p.px(3, 6, col('#fff6c8'));
  p.rect(4, 2, 3, 2, col('#c8ccd8')); p.px(4, 3, col('#8a90a8')); p.px(5, 0, C.wire); p.px(5, 1, C.wire);
  return addSpr(p.outline(C.ink), 5, 0);
}
// a strand bulb's colours (the little lights): red, gold, green, blue, pink
const MINI = ['#ff5a50', '#ffd04a', '#5ae07a', '#5aa8ff', '#ff7ad8'].map(h => ({ c: col(h), off: shade(col(h), 0.32), dim: shade(col(h), 0.78), rgb: rgbOf(h) }));

// ---- the star: unlit (dull gold, waiting) and lit (white-hot)
function paintStar(lit) {
  const p = new Pix(21, 21), pts = [];
  for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 4.1 : 9.8; pts.push([10.5 + Math.cos(a) * r, 11 + Math.sin(a) * r]); }
  p.poly(pts, lit ? C.goldL : col('#9a7a3a'));
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) if (p.get(x, y)) {
    const dx = x + 0.5 - 10.5, dy = y + 0.5 - 11;
    if (lit) { const r = Math.hypot(dx, dy); p.px(x, y, r < 2.2 ? WHITE : r < 4.5 ? col('#fff8d0') : dx + dy > 2 ? C.gold : C.goldL); }
    else if (dx * 0.8 + dy > 2) p.px(x, y, col('#6e5428')); else if (dx + dy < -3) p.px(x, y, col('#b8984a'));
  }
  return addSpr(p.outline(C.ink), 10, 20);
}

// =====================================================================================
//  The cottages: plaster and timber, red boards, blue stone; snowy roofs with icicles, a chimney,
//  a door with a wreath. Windows are painted dark; their lit panes are separate emissive sprites.
// =====================================================================================
const HOUSES = {};
function paintHouse(kind) {
  const H = { plaster: [44, 46], boards: [36, 50], stone: [50, 40], tiny: [30, 34] }[kind];
  const [W, Ht] = H, p = new Pix(W + 8, Ht + 8), ox = 4, wins = [];
  const roofH = Math.round(Ht * 0.45), wallY = 4 + roofH - 2, wallH = Ht - roofH + 2;
  const wall = kind === 'plaster' ? C.plaster : kind === 'boards' ? C.redWall : kind === 'stone' ? C.blueWall : C.plaster;
  const wallD = kind === 'plaster' ? C.plasterS : kind === 'boards' ? C.redWallD : kind === 'stone' ? C.blueWallD : C.plasterS;
  // walls
  p.rect(ox + 2, wallY, W - 4, wallH, wall);
  for (let y = wallY; y < wallY + wallH; y++) { p.px(ox + W - 3, y, wallD); p.px(ox + W - 4, y, wallD); }
  if (kind === 'plaster' || kind === 'tiny') {
    // timber frame
    for (let y = wallY; y < wallY + wallH; y++) { p.px(ox + 2, y, C.timber); p.px(ox + W - 3, y, C.timberD); p.px(ox + (W >> 1), y, C.timber); }
    p.rect(ox + 2, wallY + Math.round(wallH * 0.45), W - 4, 1, C.timber);
    p.line(ox + 3, wallY + 1, ox + (W >> 1) - 1, wallY + Math.round(wallH * 0.45) - 1, C.timber);
    p.line(ox + W - 4, wallY + 1, ox + (W >> 1) + 1, wallY + Math.round(wallH * 0.45) - 1, C.timberD);
  } else if (kind === 'boards') {
    for (let y = wallY; y < wallY + wallH; y++) for (let x = ox + 2; x < ox + W - 2; x++) if ((x - ox) % 4 === 0) p.px(x, y, wallD);
    for (let y = wallY; y < wallY + wallH; y++) { p.px(ox + 2, y, C.trim); p.px(ox + W - 3, y, C.trim); }
  } else {
    for (let y = wallY; y < wallY + wallH; y++) for (let x = ox + 2; x < ox + W - 2; x++) {
      const row = Math.floor((y - wallY) / 4), bx = Math.floor((x - ox + (row % 2) * 3) / 6);
      if ((y - wallY) % 4 === 3 || (x - ox + (row % 2) * 3) % 6 === 5) p.px(x, y, C.blueWallD); else if (hash2(bx, row, 3) > 0.7) p.px(x, y, C.blueWallL);
    }
  }
  // door with a wreath
  const dw = 8, dh = Math.min(13, wallH - 4), dx = kind === 'stone' ? ox + W - 16 : ox + (W >> 1) - (kind === 'plaster' ? 12 : 4), dy = wallY + wallH - dh;
  p.rect(dx, dy, dw, dh, C.woodD); p.rect(dx, dy, dw, 1, C.woodDD); p.rect(dx + 1, dy + 1, 1, dh - 1, C.wood); p.px(dx + dw - 2, dy + (dh >> 1) + 1, C.gold);
  p.ell(dx + dw / 2, dy + 4, 2.6, 2.6, C.green); p.px(Math.round(dx + dw / 2) - 1, dy + 3, C.woodD); p.px(Math.round(dx + dw / 2), dy + 4, C.woodD); p.px(Math.round(dx + dw / 2), dy + 6, C.red);
  // windows (dark glass, a cream frame, a sill with snow); the lit panes are drawn over them
  const win = (x, y, w, h) => {
    p.rect(x - 1, y - 1, w + 2, h + 2, C.trim); p.rect(x, y, w, h, C.glass); p.rect(x, y, w, 1, C.glassD);
    p.rect(x + (w >> 1), y, 1, h, C.trim); p.rect(x, y + (h >> 1), w, 1, C.trim);
    p.rect(x - 2, y + h + 1, w + 4, 1, C.snow);
    wins.push([x, y, w, h]);
  };
  if (kind === 'plaster') { win(ox + W - 17, wallY + 6, 9, 8); win(ox + 7, wallY + wallH - 13, 7, 7); }
  else if (kind === 'boards') { win(ox + 8, wallY + 4, 7, 7); win(ox + W - 15, wallY + 4, 7, 7); win(ox + W - 15, wallY + wallH - 12, 7, 7); }
  else if (kind === 'stone') { win(ox + 6, wallY + 6, 9, 9); win(ox + 19, wallY + 6, 9, 9); }
  else win(ox + W - 13, wallY + 6, 7, 7);
  // the roof: a gable heavy with snow, a dark eave, icicles
  const rx0 = ox - 2, rx1 = ox + W + 1, peak = 4, eave = wallY + 1, mid = (rx0 + rx1) / 2;
  p.poly([[rx0, eave + 1], [mid, peak], [rx1 + 1, eave + 1]], C.roof);
  for (let y = peak; y <= eave + 1; y++) for (let x = rx0; x <= rx1; x++) if (p.get(x, y) === C.roof) {
    const r = hash2(x, y, 7);
    if (x > mid + 1) p.px(x, y, r > 0.8 ? C.roof : C.roofS); else if (r > 0.92) p.px(x, y, C.roofS);
  }
  p.rect(rx0 + 1, eave + 1, rx1 - rx0 - 1, 2, kind === 'boards' ? C.tileD : C.tile); p.rect(rx0 + 1, eave + 2, rx1 - rx0 - 1, 1, C.tileD);
  for (let x = rx0 + 2; x < rx1 - 1; x += 3) { const n = 1 + Math.floor(hash2(x, 3, 2) * 3); for (let k = 0; k < n; k++) p.px(x, eave + 3 + k, k === n - 1 ? C.snowS : C.snow); }
  // the chimney on the roof's right slope, capped with snow
  const chx = Math.round(mid + (rx1 - mid) * 0.45), chy = Math.round(peak + (eave - peak) * 0.45) - 6;
  p.rect(chx, chy, 6, 10, C.stoneD); p.rect(chx, chy, 2, 10, C.stone); p.rect(chx - 1, chy - 1, 8, 2, C.snow); p.px(chx + 6, chy - 1, C.snowS);
  p.outline(C.ink);
  const s = addSpr(p, (W + 8) >> 1, Ht + 7);
  return { s, wins: wins.map(([x, y, w, h]) => [x - s.ax, y - s.ay, w, h]), chim: [chx + 3 - s.ax, chy - 2 - s.ay], kind };
}
// a lit window: warm panes with the cross of the frame left dark
function paintWinLit(w, h) {
  const key = w + 'x' + h; if (SPR.win[key]) return SPR.win[key];
  const p = new Pix(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x === (w >> 1) || y === (h >> 1)) continue;
    p.px(x, y, (x + y) % 5 === 0 ? C.warmL : y > h - 3 ? C.warmD : C.warm);
  }
  return (SPR.win[key] = addSpr(p, 0, 0));
}

// ---- the lamp post: an iron post with a lantern; its flame glows when lit
function paintLamp() {
  const p = new Pix(14, 46);
  p.rect(5, 12, 4, 30, C.iron); p.rect(5, 12, 1, 30, C.ironL);
  p.rect(3, 40, 8, 4, C.iron); p.rect(2, 43, 10, 2, C.iron); p.rect(3, 40, 8, 1, C.ironL);
  p.rect(4, 22, 6, 1, C.ironL);
  // the lantern: a roof, four panes, a base
  p.poly([[1, 4], [7, 0], [13, 4]], C.iron); p.rect(2, 4, 10, 1, C.ironL);
  p.rect(3, 5, 8, 6, C.glass); p.rect(6, 5, 2, 6, C.iron); p.rect(2, 11, 10, 2, C.iron);
  p.rect(1, 2, 12, 1, C.snow); p.px(7, 0, C.snow);
  SPR.lamp = addSpr(p.outline(C.ink), 7, 45);
  const q = new Pix(8, 6); for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) if (x < 3 || x > 4) q.px(x, y, y < 2 ? C.warmL : C.warm);
  SPR.lampLit = addSpr(q, 0, 0);
}

// =====================================================================================
//  The helper: 24x32, facing you, a red coat with a white trim, a striped scarf, a green bobble hat.
//  Poses: idle, blink, look (up at the tree), cheer (arms up), oops (hands on cheeks), clap.
// =====================================================================================
function paintHelper(pose) {
  const p = new Pix(24, 32), cx = 12, up = pose === 'cheer', oops = pose === 'oops', clap = pose === 'clap', look = pose === 'look';
  // boots
  p.rect(cx - 5, 27, 4, 2, C.woodD); p.rect(cx + 1, 27, 4, 2, C.woodD); p.px(cx - 6, 28, C.woodD); p.px(cx + 5, 28, C.woodD);
  p.rect(cx - 5, 27, 4, 1, C.wood); p.rect(cx + 1, 27, 4, 1, C.wood);
  p.rect(cx - 4, 24, 3, 3, C.ink2); p.rect(cx + 1, 24, 3, 3, C.ink2);
  // the coat: a red bell shape with a white trim and buttons
  for (let y = 14; y <= 24; y++) { const w = 4 + (y - 14) * 0.42; for (let x = Math.round(cx - w); x < Math.round(cx + w); x++) p.px(x, y, x >= cx + 2 ? C.redD : x <= cx - 3 ? C.redL : C.red); }
  for (let x = cx - 8; x < cx + 8; x++) { p.over(x, 24, C.white); p.over(x, 23, C.snowS); }
  for (let y = 15; y < 23; y++) p.over(cx, y, C.white);
  p.px(cx + 1, 17, C.gold); p.px(cx + 1, 20, C.gold);
  // arms with mittens
  const arm = (x0, y0, x1, y1, m = C.green) => { p.line(x0, y0, x1, y1, C.red, 2.2); p.ell(x1, y1, 1.4, 1.4, m); };
  if (up) { arm(cx - 4, 16, cx - 8, 9); arm(cx + 3, 16, cx + 7, 9); }
  else if (clap) { arm(cx - 4, 16, cx - 1, 18); arm(cx + 3, 16, cx + 1, 18); }
  else if (oops) { arm(cx - 4, 16, cx - 5, 12); arm(cx + 3, 16, cx + 4, 12); }
  else { arm(cx - 4, 16, cx - 6, 21); arm(cx + 3, 16, cx + 5, 21); }
  // the striped scarf with a tail
  for (let x = cx - 4; x < cx + 4; x++) { p.px(x, 13, (x % 2) ? C.green : C.white); p.px(x, 14, (x % 2) ? C.white : C.green); }
  if (!up) for (let y = 15; y < 20; y++) { p.px(cx - 3, y, y % 2 ? C.green : C.white); p.px(cx - 2, y, y % 2 ? C.white : C.green); }
  // head
  const hy = look ? 8 : 9;
  p.ell(cx, hy, 4.3, 4.0, C.skin); for (let y = hy + 1; y < hy + 4; y++) p.overIf(cx + 3, y, C.skinS, C.skin);
  p.px(cx - 4, hy + 1, C.hair); p.px(cx + 3, hy + 1, C.hair);
  if (oops) { p.ell(cx - 5, 12, 1.4, 1.4, C.green); p.ell(cx + 4, 12, 1.4, 1.4, C.green); }
  // face
  const ey = look ? hy - 1 : hy;
  if (pose === 'blink') { p.px(cx - 2, ey, C.skinS); p.px(cx + 1, ey, C.skinS); }
  else if (up || clap) { p.px(cx - 3, ey, C.ink); p.px(cx - 2, ey - 1, C.ink); p.px(cx - 1, ey, C.ink); p.px(cx, ey, C.ink); p.px(cx + 1, ey - 1, C.ink); p.px(cx + 2, ey, C.ink); }
  else if (oops) { p.px(cx - 2, ey - 1, C.ink); p.px(cx - 2, ey, C.ink); p.px(cx + 1, ey - 1, C.ink); p.px(cx + 1, ey, C.ink); }
  else { p.px(cx - 2, ey, C.ink); p.px(cx + 1, ey, C.ink); }
  p.px(cx - 3, hy + 1, C.cheek); p.px(cx + 2, hy + 1, C.cheek);
  if (up || clap) { p.rect(cx - 1, hy + 2, 2, 1, C.ink); p.px(cx - 1, hy + 3, C.redD); p.px(cx, hy + 3, C.redD); }
  else if (oops) { p.rect(cx - 1, hy + 2, 2, 2, C.ink); }
  else if (!look) { p.px(cx - 1, hy + 2, C.ink); p.px(cx, hy + 2, C.ink); }
  // the bobble hat: green with a white band and a white pom-pom
  const ty = hy - 4;
  p.ell(cx, ty, 4.6, 3.4, C.green); p.rect(cx - 5, ty + 1, 10, 2, C.white); p.rect(cx - 5, ty + 2, 10, 1, C.snowS);
  for (let x = cx - 3; x < cx + 4; x += 2) p.over(x, ty - 1, C.greenD);
  p.px(cx - 2, ty - 2, C.greenL);
  p.ell(cx, ty - 4, 2, 2, C.white); p.px(cx + 1, ty - 3, C.snowS);
  return addSpr(p.outline(C.ink), cx, 29);
}

// ---- a 3x5 pixel font with a baked outline (pops over the scene)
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
    for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) { const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r; if (d < 1) { const a = Math.round(Math.pow(1 - d, 1.8) * 6) / 6; if (a > 0) p.px(x, y, col('#ffffff', a)); } }
    SPR[name] = addSpr(p, r, r);
  }
  // a ring (the pulse when a bulb is pressed)
  p = new Pix(32, 32); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16); if (d > 13.5 && d < 15.5) p.px(x, y, col('#ffffff', d > 14 && d < 15 ? 1 : 0.5)); }
  SPR.ring = addSpr(p, 16, 16);
}

function buildArt() {
  ATL.pix = new Pix(ATL.W, ATL.H);
  paintProps(); paintFont();
  for (let i = 0; i < NB; i++) { SPR.bulb.push(paintBulb(i, false)); SPR.bulbLit.push(paintBulb(i, true)); }
  SPR.tree = paintTree();
  SPR.star = paintStar(false); SPR.starLit = paintStar(true); SPR.ball = paintBall();
  for (const k of ['plaster', 'boards', 'stone', 'tiny']) HOUSES[k] = paintHouse(k);
  for (const k of ['plaster', 'boards', 'stone', 'tiny']) for (const [, , w, h] of HOUSES[k].wins) paintWinLit(w, h);
  paintLamp();
  for (const k of ['idle', 'blink', 'look', 'cheer', 'oops', 'clap']) SPR.helper[k] = paintHelper(k);
}
