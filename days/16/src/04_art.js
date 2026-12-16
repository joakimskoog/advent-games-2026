// =====================================================================================
//  Pixel art, painted by code at boot into one atlas: a tiny pixel canvas (Pix) with rects,
//  ellipses, polygons, thick strokes and an automatic 1 px ink outline. The reindeer (stand,
//  stomp, trip and two gallop frames, plain and red-nosed), Santa's sleigh, the workshop and
//  cottages, runway lanterns and the bells are single sprites; hooks are kept as data.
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
const SPR = { deer: {}, rudolph: {}, sleigh: {}, bell: [], bellLit: [], win: {} };
const hash2 = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

// =====================================================================================
//  A reindeer, side view facing right, 34x32, anchored between its hooves. Poses: stand, stomp
//  (the front leg up), stomp2 (a hind leg up), trip (head down, legs splayed, sunk a little),
//  run1 / run2 (a flying gallop: stretched out, tucked in). A red leather harness with a gold
//  bell. The red-nosed one leads the front pair.
// =====================================================================================
const DEER_W = 34, DEER_H = 32, DEER_AX = 16, DEER_AY = 31;
function paintDeer(pose, red) {
  const p = new Pix(DEER_W, DEER_H), trip = pose === 'trip', g = 30;     // g: the ground row
  const by = trip ? 20 : 18, hy = trip ? 18 : 9;                       // body centre row, head row
  // legs first (the body covers their tops): [x at the body, x at the hoof, knee offset]; near legs lighter
  const leg = (x0, y0, x1, y1, near, kx = 0) => {
    const c = near ? C.deerD : C.deerDD, mx = (x0 + x1) / 2 + kx, my = (y0 + y1) / 2;
    p.line(x0, y0, mx, my, c, 2.2); p.line(mx, my, x1, y1, c, 2);
    p.rect(Math.round(x1) - 1, Math.round(y1), 3, 1, C.hoof);
  };
  const y0 = by + 3;
  if (pose === 'run1') { leg(11, y0, 2, g - 4, false); leg(13, y0, 4, g - 3, true); leg(21, y0, 31, g - 6, false); leg(23, y0, 32, g - 5, true); }
  else if (pose === 'run2') { leg(11, y0, 14, g - 3, false, -3); leg(13, y0, 16, g - 2, true, -3); leg(21, y0, 18, g - 3, false, 3); leg(23, y0, 20, g - 2, true, 3); }
  else if (trip) { leg(10, y0, 4, g, false); leg(12, y0, 7, g, true); leg(21, y0, 28, g, false); leg(23, y0, 31, g - 1, true); }
  else {
    leg(10, y0, 10, g, false); leg(21, y0, 21, g, false);
    if (pose === 'stomp2') leg(13, y0, 15, g - 5, true, -2); else leg(13, y0, 13, g, true);
    if (pose === 'stomp') leg(24, y0, 27, g - 6, true, 2); else leg(24, y0, 24, g, true);
  }
  // the body: a rounded barrel, light on top, a pale belly
  for (let y = by - 6; y <= by + 5; y++) for (let x = 5; x <= 27; x++) {
    const dx = (x + 0.5 - 16) / 11, dy = (y + 0.5 - by) / 5.6; if (dx * dx + dy * dy > 1) continue;
    p.px(x, y, dy < -0.45 ? C.deerL : dy > 0.4 ? C.belly : C.deer);
  }
  for (let x = 8; x < 25; x++) if (hash2(x, by, 4) > 0.75) p.over(x, by - 1, C.deerL);
  // the tail: a white tuft
  p.ell(5, by - 4, 2, 1.6, C.snow); p.px(4, by - 5, C.white);
  // the neck and head (lowered when tripping)
  const nx = 24, ny = by - 3, hx = trip ? 29 : 27;
  p.line(nx, ny, hx - 1, hy + 2, C.deer, 5); p.line(nx + 1, ny - 1, hx, hy + 1, C.deerL, 2);
  p.ell(hx, hy, 3.6, 2.9, C.deer); p.px(hx - 1, hy - 2, C.deerL); p.px(hx, hy - 2, C.deerL);
  p.ell(hx + 3.2, hy + 1, 2.2, 1.7, C.deerL); p.px(hx + 2, hy + 2, C.belly); p.px(hx + 3, hy + 2, C.belly);
  // the nose: a red glowing one for the leader
  if (red) { p.ell(hx + 5.2, hy + 0.6, 1.5, 1.4, C.nose); p.px(hx + 5, hy, C.white); } else p.px(hx + 5, hy + 1, C.ink);
  // the eye (shut tight when tripping), the ear
  if (trip) { p.px(hx - 1, hy - 1, C.ink); p.px(hx, hy - 1, C.ink); } else { p.px(hx, hy - 1, C.ink); p.px(hx, hy - 2, C.white); }
  p.line(hx - 3, hy - 1, hx - 6, hy - 3, C.deerD, 2); p.px(hx - 5, hy - 2, C.belly);
  // antlers: two branching beams
  const ay0 = hy - 3, aX = hx - 1;
  if (!trip) {
    p.line(aX, ay0, aX - 3, ay0 - 7, C.antler, 1); p.line(aX - 2, ay0 - 4, aX - 6, ay0 - 6, C.antler, 1); p.line(aX - 3, ay0 - 7, aX - 1, ay0 - 9, C.antler, 1); p.line(aX - 1, ay0 - 2, aX + 2, ay0 - 6, C.antlerD, 1);
    p.line(aX + 1, ay0, aX + 3, ay0 - 7, C.antlerD, 1); p.line(aX + 2, ay0 - 4, aX + 5, ay0 - 5, C.antlerD, 1);
  } else { p.line(aX + 1, ay0 + 1, aX + 6, ay0 - 4, C.antler, 1); p.line(aX + 3, ay0 - 1, aX + 5, ay0 + 2, C.antlerD, 1); }
  // the harness: a red strap round the chest with a gold bell, a collar
  for (let y = by - 5; y <= by + 5; y++) p.over(20, y, C.leather), p.over(21, y, C.leather);
  p.line(nx - 1, ny + 2, nx + 3, ny - 1, C.leather, 2);
  p.ell(21, by + 6, 1.6, 1.5, C.gold); p.px(20, by + 5, C.goldL); p.px(21, by + 7, C.goldD);
  if (red) { const s = addSpr(p.outline(C.ink), DEER_AX, DEER_AY); s.nose = [hx + 5 - DEER_AX, hy + 1 - DEER_AY]; return s; }
  return addSpr(p.outline(C.ink), DEER_AX, DEER_AY);
}

// =====================================================================================
//  Santa's sleigh, side view facing right, 56x40, anchored at the runner under its middle. A red
//  scrolled body with gold trim, curling gold runners, a sack of presents behind, and Santa: red coat,
//  white beard, a hat with a bobble, holding the reins (sit) or waving (wave).
// =====================================================================================
const SLEIGH_W = 56, SLEIGH_H = 40;
function paintSleigh(pose) {
  const p = new Pix(SLEIGH_W, SLEIGH_H), g = 37;
  // the sack, behind: a green-brown sack with two presents peeking out
  p.ell(14, 17, 9, 8, C.woodD); p.ell(13, 15, 7, 6, C.wood); p.rect(9, 7, 6, 5, C.red); p.rect(11, 7, 1, 5, C.gold); p.rect(9, 9, 6, 1, C.gold);
  p.rect(15, 5, 5, 6, C.green); p.rect(17, 5, 1, 6, C.white); p.rect(15, 7, 5, 1, C.white);
  // Santa: the coat, the beard, the face, the hat
  const sx = 32;
  p.ell(sx, 20, 7, 7, C.red); p.ell(sx - 2, 18, 4, 4, C.redL); p.rect(sx - 7, 22, 14, 2, C.white);
  p.ell(sx + 1, 12, 4.6, 4.4, C.skin); p.ell(sx + 2, 15, 4.2, 3.4, C.white); p.px(sx + 4, 11, C.ink); p.px(sx + 4, 13, C.cheek);
  p.ell(sx + 5, 13, 1.2, 1, C.skinS);
  p.poly([[sx - 4, 9], [sx + 5, 9], [sx - 1, 1], [sx - 6, 4]], C.red); p.rect(sx - 4, 8, 10, 2, C.white); p.ell(sx - 6, 4, 1.8, 1.8, C.white);
  if (pose === 'wave') { p.line(sx + 3, 18, sx + 8, 10, C.red, 3); p.ell(sx + 9, 8, 2, 2, C.white); }
  else { p.line(sx + 3, 19, sx + 9, 21, C.red, 3); p.ell(sx + 10, 21, 1.8, 1.8, C.white); }
  // the sleigh body: a high scrolled back, a low middle, a curled prow
  const body = [[4, 18], [9, 16], [11, 24], [40, 24], [46, 20], [50, 13], [53, 15], [52, 22], [46, 30], [8, 30], [4, 26]];
  p.poly(body, C.red);
  for (let y = 16; y < 31; y++) for (let x = 3; x < 54; x++) if (p.get(x, y) === C.red) { if (y > 27) p.px(x, y, C.redD); else if (y < 20 && x < 12) p.px(x, y, C.redL); }
  p.line(9, 25, 45, 25, C.gold, 1); p.line(45, 25, 50, 19, C.gold, 1); p.ell(52, 14, 1.8, 1.8, C.gold); p.ell(5, 18, 1.6, 1.6, C.gold);
  for (const x of [16, 26, 36]) { p.px(x, 27, C.goldL); p.px(x - 1, 28, C.gold); p.px(x + 1, 28, C.gold); }
  // the runners: two struts and a gold rail curling up at the front
  for (const x of [14, 38]) p.rect(x, 30, 2, g - 31, C.goldD);
  p.line(6, g, 48, g, C.gold, 1); p.line(48, g, 53, g - 3, C.gold, 1); p.line(53, g - 3, 53, g - 6, C.gold, 1); p.px(52, g - 7, C.gold); p.px(6, g - 1, C.goldD);
  const s = addSpr(p.outline(C.ink), 28, g + 1);
  s.reins = [sx + 10 - 28, 21 - g - 1];
  return s;
}

// =====================================================================================
//  The workshop and cottages: snowy gabled roofs, icicles, a chimney, a door with a wreath; windows
//  painted dark with separate emissive lit panes. The workshop is wide with a double door.
// =====================================================================================
const HOUSES = {};
function paintHouse(kind) {
  const H = { plaster: [44, 46], boards: [36, 50], workshop: [78, 54] }[kind];
  const [W, Ht] = H, p = new Pix(W + 8, Ht + 8), ox = 4, wins = [];
  const roofH = Math.round(Ht * (kind === 'workshop' ? 0.42 : 0.45)), wallY = 4 + roofH - 2, wallH = Ht - roofH + 2;
  const wall = kind === 'plaster' ? C.plaster : C.redWall, wallD = kind === 'plaster' ? C.plasterS : C.redWallD;
  p.rect(ox + 2, wallY, W - 4, wallH, wall);
  for (let y = wallY; y < wallY + wallH; y++) { p.px(ox + W - 3, y, wallD); p.px(ox + W - 4, y, wallD); }
  if (kind === 'plaster') {
    for (let y = wallY; y < wallY + wallH; y++) { p.px(ox + 2, y, C.timber); p.px(ox + W - 3, y, C.timberD); p.px(ox + (W >> 1), y, C.timber); }
    p.rect(ox + 2, wallY + Math.round(wallH * 0.45), W - 4, 1, C.timber);
  } else {
    for (let y = wallY; y < wallY + wallH; y++) for (let x = ox + 2; x < ox + W - 2; x++) if ((x - ox) % 4 === 0) p.px(x, y, wallD);
    for (let y = wallY; y < wallY + wallH; y++) { p.px(ox + 2, y, C.trim); p.px(ox + W - 3, y, C.trim); }
  }
  // the door(s) with a wreath
  const door = (dx, dw, dh) => {
    const dy = wallY + wallH - dh;
    p.rect(dx, dy, dw, dh, C.woodD); p.rect(dx, dy, dw, 1, C.woodDD); p.rect(dx + 1, dy + 1, 1, dh - 1, C.wood);
    if (dw > 10) { p.rect(dx + (dw >> 1), dy, 1, dh, C.woodDD); p.line(dx + 1, dy + 2, dx + (dw >> 1) - 1, dy + dh - 2, C.wood); p.line(dx + dw - 2, dy + 2, dx + (dw >> 1) + 1, dy + dh - 2, C.wood); }
    const wx = dx + dw / 2; p.ell(wx, dy - 3, 2.6, 2.6, C.green); p.px(Math.round(wx), dy - 3, C.woodD); p.px(Math.round(wx), dy - 1, C.red);
  };
  if (kind === 'workshop') door(ox + (W >> 1) - 8, 16, 18); else door(ox + (W >> 1) - (kind === 'plaster' ? 12 : 4), 8, Math.min(13, wallH - 4));
  const win = (x, y, w, h) => {
    p.rect(x - 1, y - 1, w + 2, h + 2, C.trim); p.rect(x, y, w, h, C.glass); p.rect(x, y, w, 1, C.glassD);
    p.rect(x + (w >> 1), y, 1, h, C.trim); p.rect(x, y + (h >> 1), w, 1, C.trim);
    p.rect(x - 2, y + h + 1, w + 4, 1, C.snow);
    wins.push([x, y, w, h]);
  };
  if (kind === 'plaster') { win(ox + W - 17, wallY + 6, 9, 8); win(ox + 7, wallY + wallH - 13, 7, 7); }
  else if (kind === 'boards') { win(ox + 8, wallY + 4, 7, 7); win(ox + W - 15, wallY + 4, 7, 7); win(ox + W - 15, wallY + wallH - 12, 7, 7); }
  else { for (const x of [8, 20, W - 29, W - 17]) win(ox + x, wallY + 8, 9, 10); win(ox + (W >> 1) - 5, wallY - 14, 10, 9); }
  // the roof: a gable heavy with snow, a dark eave, icicles
  const rx0 = ox - 2, rx1 = ox + W + 1, peak = 4, eave = wallY + 1, mid = (rx0 + rx1) / 2;
  p.poly([[rx0, eave + 1], [mid, peak], [rx1 + 1, eave + 1]], C.roof);
  for (let y = peak; y <= eave + 1; y++) for (let x = rx0; x <= rx1; x++) if (p.get(x, y) === C.roof) { const r = hash2(x, y, 7); if (x > mid + 1) p.px(x, y, r > 0.8 ? C.roof : C.roofS); else if (r > 0.92) p.px(x, y, C.roofS); }
  if (kind === 'workshop') { const gx = ox + (W >> 1) - 5, gy = wallY - 14; p.rect(gx - 1, gy - 1, 12, 11, C.trim); p.rect(gx, gy, 10, 9, C.glass); p.rect(gx + 5, gy, 1, 9, C.trim); p.rect(gx, gy + 4, 10, 1, C.trim); }
  p.rect(rx0 + 1, eave + 1, rx1 - rx0 - 1, 2, C.tile); p.rect(rx0 + 1, eave + 2, rx1 - rx0 - 1, 1, C.tileD);
  for (let x = rx0 + 2; x < rx1 - 1; x += 3) { const n = 1 + Math.floor(hash2(x, 3, 2) * 3); for (let k = 0; k < n; k++) p.px(x, eave + 3 + k, k === n - 1 ? C.snowS : C.snow); }
  const chx = Math.round(mid + (rx1 - mid) * 0.45), chy = Math.round(peak + (eave - peak) * 0.45) - 6;
  p.rect(chx, chy, 6, 10, C.stoneD); p.rect(chx, chy, 2, 10, C.stone); p.rect(chx - 1, chy - 1, 8, 2, C.snow);
  p.outline(C.ink);
  const s = addSpr(p, (W + 8) >> 1, Ht + 7);
  return { s, wins: wins.map(([x, y, w, h]) => [x - s.ax, y - s.ay, w, h]), chim: [chx + 3 - s.ax, chy - 2 - s.ay], kind };
}
function paintWinLit(w, h) {
  const key = w + 'x' + h; if (SPR.win[key]) return SPR.win[key];
  const p = new Pix(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (x === (w >> 1) || y === (h >> 1)) continue; p.px(x, y, (x + y) % 5 === 0 ? C.warmL : y > h - 3 ? C.warmD : C.warm); }
  return (SPR.win[key] = addSpr(p, 0, 0));
}
// a runway lantern on a short post, and a candy-cane pole
function paintLantern() {
  const p = new Pix(9, 20);
  p.rect(3, 9, 3, 10, C.iron); p.rect(3, 9, 1, 10, C.ironL); p.rect(1, 18, 7, 2, C.iron);
  p.poly([[0, 3], [4, 0], [8, 3]], C.iron); p.rect(1, 3, 7, 5, C.glass); p.rect(4, 3, 1, 5, C.iron); p.rect(1, 8, 7, 1, C.iron); p.rect(0, 2, 9, 1, C.snow);
  SPR.lantern = addSpr(p.outline(C.ink), 4, 19);
  const q = new Pix(7, 5); for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) if (x !== 3) q.px(x, y, y < 2 ? C.warmL : C.warm);
  SPR.lanternLit = addSpr(q, 0, 0);
}
function paintCane() {
  const p = new Pix(10, 40);
  for (let y = 6; y < 40; y++) for (let x = 3; x < 6; x++) p.px(x, y, ((y + x) >> 1) % 3 === 0 ? C.red : C.white);
  for (let a = 0; a <= PI; a += 0.05) { const x = 6.5 + Math.cos(a) * 2.5, y = 6 - Math.sin(a) * 4; p.ell(x, y, 1.4, 1.4, Math.round(a * 4) % 2 ? C.red : C.white); }
  p.rect(2, 38, 6, 2, C.snow);
  SPR.cane = addSpr(p.outline(C.ink), 4, 39);
}
// =====================================================================================
//  The bells you ring: round sleigh bells, 15x15, red (left), ice blue (middle), green (right), gold (a double); a lit
//  (white-hot) version for the hit flash. Anchored at the centre.
// =====================================================================================
const BELLC = ['bL', 'bM', 'bR', 'bD'].map(k => { const c = C[k]; return { c, hi: shade(c, 1.35), mid: shade(c, 0.8), dark: shade(c, 0.55), rgb: rgbOf(PAL[k]), hex: PAL[k] }; });
function paintBell(k, lit) {
  const B = BELLC[k], p = new Pix(15, 15), cx = 7.5, cy = 8;
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, r = Math.hypot(dx, dy); if (r > 6.2) continue;
    const hl = Math.hypot(dx + 2, dy + 2);
    p.px(x, y, lit ? (hl < 2 ? WHITE : hl < 4.5 ? shade(B.c, 1.6) : B.hi) : hl < 1.6 ? shade(B.c, 1.7) : hl < 3.6 ? B.hi : r > 4.8 && dx + dy > 1 ? B.dark : B.c);
  }
  // the slit and the sound holes, the loop on top
  for (let x = 3; x <= 11; x++) p.over(x, 10, lit ? B.hi : B.dark);
  p.over(5, 11, lit ? B.hi : B.dark); p.over(10, 11, lit ? B.hi : B.dark); p.over(7, 12, C.ink); p.over(8, 12, C.ink);
  p.rect(6, 0, 3, 2, C.goldD); p.px(7, 0, 0);
  return addSpr(p.outline(C.ink), 7, 8);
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
  // a big soft ring (the hit target) and a filled disc (the pressed pad)
  p = new Pix(28, 28); for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) { const d = Math.hypot(x + 0.5 - 14, y + 0.5 - 14); if (d > 10.5 && d < 13.5) p.px(x, y, col('#ffffff', d > 11.2 && d < 12.8 ? 1 : 0.45)); }
  SPR.target = addSpr(p, 14, 14);
  p = new Pix(28, 28); for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) { const d = Math.hypot(x + 0.5 - 14, y + 0.5 - 14); if (d < 11) p.px(x, y, col('#ffffff', d < 8 ? 0.5 : 0.3)); }
  SPR.disc = addSpr(p, 14, 14);
}

function buildArt() {
  ATL.pix = new Pix(ATL.W, ATL.H);
  paintProps(); paintFont();
  for (const pose of ['stand', 'stomp', 'stomp2', 'trip', 'run1', 'run2']) { SPR.deer[pose] = paintDeer(pose, false); SPR.rudolph[pose] = paintDeer(pose, true); }
  for (const pose of ['sit', 'wave']) SPR.sleigh[pose] = paintSleigh(pose);
  for (const k of ['plaster', 'boards', 'workshop']) HOUSES[k] = paintHouse(k);
  for (const k in HOUSES) for (const [, , w, h] of HOUSES[k].wins) paintWinLit(w, h);
  paintLantern(); paintCane();
  for (let k = 0; k < 4; k++) { SPR.bell.push(paintBell(k, false)); SPR.bellLit.push(paintBell(k, true)); }
}
