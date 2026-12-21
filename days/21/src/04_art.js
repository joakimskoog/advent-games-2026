// =====================================================================================
//  Pixel art, painted by code at boot into one atlas: a tiny pixel canvas (Pix) with rects, ellipses, polygons,
//  thick strokes, rotation and an automatic 1 px ink outline; small sprites from text maps. You (three directions,
//  walking, chopping, fallen in the snow), the lantern and the axe, pines, dead trees (and the frames of one falling),
//  stumps and branches, the cabin from outside (snowy roof, chimney, log front with door, windows and a wreath) and
//  from inside (floor, walls, the stove, the wood box, bed, table with the Advent candles, rug, straw goat), the cat,
//  bullfinches, the pixel font, glows and sparkles.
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

// ---- you: a woolly blue hat with a pompom, a gold scarf, a red coat; three directions, standing and two steps
const HERO_MAP = () => ({ w: C.white, h: C.hat, H: C.hatL, s: C.skin, k: C.ink, c: C.cheek, n: C.woodD, y: C.scarf, Y: C.goldD, r: C.coat, R: C.coatL, d: C.coatD, b: C.boot, m: C.hatL });
const HERO = {
  0: { top: ['....www....', '...hhwhh...', '..hhhhhhh..', '..hhhhhhh..', '.HHHHHHHHH.', '..sssssss..', '..sksssks..', '..csssssc..', '...sssss...', '.yyyyyyyyy.', '.rRrrrYrrd.', 'mrRrrrYrrdm', '.rRrrrrrrd.', '.ddddddddd.'],
    feet: [['...bb.bb...', '...bb.bb...'], ['...bb.bb...', '......bb...'], ['...bb.bb...', '...bb......']] },
  2: { top: ['....www....', '...hhwhh...', '..hhhhhhh..', '..hhhhhhh..', '.HHHHHHHHH.', '..nnnnnnn..', '..nnnnnnn..', '..snnnnns..', '...nnnnn...', '.yyyyyyyyy.', '.rRrrrrrrd.', 'mrRrrYrrrdm', '.rRrrYrrrd.', '.ddddddddd.'],
    feet: [['...bb.bb...', '...bb.bb...'], ['...bb.bb...', '...bb......'], ['...bb.bb...', '......bb...']] },
  1: { top: ['...www.....', '..hhwhh....', '.hhhhhhh...', '.hhhhhhhh..', 'HHHHHHHHH..', '.nnsssssss.', '.nnssssks..', '.nnssscss..', '..nsssss...', 'Yyyyyyyyy..', 'YrRrrrrrd..', '.rRrrrmrd..', '.rRrrrrrd..', '.dddddddd..'],
    feet: [['..bbb.bbb..', '..bbb.bbb..'], ['.bbb...bbb.', '.bb.....bb.'], ['...bbbbb...', '...bbbbb...']] },
};
// winter clothes, from the workbench: white wool mittens, a knitted sweater (a white pattern across the chest) and
// a fur hat in place of the woolly one
function dress(rows, lv) {
  if (!lv) return rows;
  return rows.map((r, y) => r.split('').map((ch, x) => {
    if (ch === 'm') return 'M';
    if ((y === 11 || y === 12) && ch === 'r' && (x + y) % 2 === 0) return 'P';
    if (y <= 4) { if (ch === 'w' || ch === 'h') return (x * 3 + y * 5) % 4 ? 'f' : 'F'; if (ch === 'H') return 'G'; }
    return ch;
  }).join(''));
}
function paintHero() {
  const M = Object.assign(HERO_MAP(), { M: col('#f4eee8'), P: col('#f4eee8'), f: col('#8a5c38'), F: col('#5e3c24'), G: col('#d0ac80') });
  SPR.heroL = [0, 1].map(lv => [0, 1, 2].map(d => HERO[d].feet.map(f => addSpr(fromRows(dress(HERO[d].top.concat(f), lv), M), 6, 17))));
  SPR.hero = SPR.heroL[0];
  // fallen face down in the snow
  SPR.heroDown = addSpr(fromRows(['..........www...', '.bb.rrrrrryhhhw..', 'bbbdrRrrrryhhhhH.', '.bb.dddddyyssshH.', '..........sss....'], M), 8, 5);
  // the lantern you carry (its pane glows separately), and the axe, raised and striking
  SPR.lantern = addSpr(fromRows(['.k.', 'kkk', 'kgk', 'kgk', 'kkk'], { k: C.iron, g: C.glass }), 2, 0);
  SPR.lanternLit = addSpr(fromRows(['g', 'g'], { g: C.warmL }, false), 0, 0);
  const axe = (pts, head) => { const p = new Pix(12, 12); p.line(pts[0], pts[1], pts[2], pts[3], C.woodL); head(p); return addSpr(p.outline(C.ink), 2, 9); };
  SPR.axeUp = axe([2, 9, 6, 1], p => { p.rect(5, 0, 4, 3, C.stoneL); p.rect(5, 2, 4, 1, C.stoneD); });
  SPR.axeDown = axe([2, 9, 10, 8], p => { p.rect(9, 6, 2, 5, C.stoneL); p.rect(11, 6, 1, 5, C.stoneD); });
}
// ---- the forest
function paintPines() {
  SPR.pine = [];
  for (let v = 0; v < 3; v++) {
    const w = 21, h = 33, p = new Pix(w, h), cx = 10;
    p.rect(cx - 1, 27, 3, 5, C.woodD); p.rect(cx - 1, 27, 1, 5, C.wood);
    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const hw = 9 - i * 2 + (v === 1 ? 1 : 0) - (v === 2 && i % 2 ? 1 : 0), base = 29 - i * 6 - (v === 2 ? 1 : 0), apex = base - 11;
      p.poly([[cx + 0.5, apex], [cx - hw, base], [cx + hw + 1, base]], C.pine);
      p.poly([[cx + 0.5, apex], [cx + 1, base], [cx + hw + 1, base]], C.pineD);
      for (let y = apex + 3; y < base; y += 2) p.over(cx - Math.round((y - apex) / 11 * hw) + 1, y, C.pineL);
      // snow on the tier: its upper part and lumps along its lower edge
      for (let y = apex + 1; y < apex + 4 + (v === 0 ? 1 : 0); y++) for (let x = 0; x < w; x++) if (p.get(x, y) && x <= cx + 1) p.px(x, y, y === apex + 1 ? C.snow : (x < cx ? C.snow : C.snowS));
      for (let x = cx - hw; x <= cx + hw; x++) if ((x + i + v) % 3 !== 0) { p.over(x, base - 1, x > cx ? C.snowS : C.snow); if ((x + v) % 4 === 1) p.over(x, base - 2, C.snow); }
    }
    p.px(cx, 6 - (v === 2 ? 1 : 0), C.snow);
    SPR.pine.push(addSpr(p.outline(C.ink), cx, 31));
  }
  // a soft shadow under trees and things on the snow
  for (const [name, rx, ry] of [['shadow', 9, 3], ['shadowS', 5, 2], ['shadowL', 60, 6], ['shadowL0', 13, 4]]) {
    const p = new Pix(rx * 2 + 2, ry * 2 + 2); p.ell(rx + 1, ry + 1, rx, ry, col('#1c2448', 0.35)); SPR[name] = addSpr(p, rx + 1, ry + 1);
  }
}
// dead trees in three sizes (a snag of one log near home, a tree of two, an old giant of three deep in the forest),
// each in three shapes, and the four frames of one falling
function paintDeadTrees() {
  SPR.dead = []; SPR.fall = []; SPR.deadH = [];
  for (let z = 1; z <= 3; z++) {
    const k = [0, 0.72, 1, 1.4][z], tw = z === 3 ? 4 : 3;
    SPR.dead[z] = []; SPR.fall[z] = [];
    for (let v = 0; v < 3; v++) {
      const w = Math.ceil(19 * k) + 2, h = Math.ceil(30 * k) + 1, cx = Math.floor(w / 2), p = new Pix(w, h);
      // the size-2 tree's coordinates, scaled about the foot of the trunk
      const X = x => cx + (x - 9) * k, Y = y => Math.round(h - 3 - (28 - y) * k);
      p.rect(cx - 1, Y(6), tw, Y(29) - Y(6), C.bark); p.rect(cx - 1, Y(6), 1, Y(29) - Y(6), C.barkL); p.rect(cx - 2 + tw, Y(8), 1, Y(29) - Y(8), C.barkD);
      p.rect(cx - 2, Y(26), tw + 2, Y(29) - Y(26), C.bark); p.px(cx - 2, Y(26), C.barkL);
      const arms = [[[9, 18, 3, 11], [3, 11, 1, 6]], [[10, 14, 16, 7], [13, 10, 14, 4]], [[9, 9, 5, 3]], [[10, 21, 15, 17]]];
      arms.forEach((a, i) => { if (v === 2 && i === 3) return; for (const [x0, y0, x1, y1] of a) p.line(X(x0), Y(y0 - (v === 1 ? 1 : 0)), X(x1 + (v === 1 && i === 0 ? -1 : 0)), Y(y1), C.barkD, z === 3 ? 2 : 1); });
      p.line(X(9), Y(6), X(9 + (v === 1 ? 1 : -1)), Y(1), C.barkD, z === 3 ? 2 : 1);
      // snow lying on the arms and in the forks
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p.get(x, y) && !p.get(x, y - 1) && hash2(x, y, v + z * 3) > 0.35 && y < Y(24)) p.px(x, y, C.snow);
      // a few pale scars, so it reads as dead wood
      p.px(cx, Y(15), C.barkL); p.px(cx, Y(20), C.barkL); if (z === 3) { p.px(cx + 1, Y(11), C.barkL); p.px(cx, Y(24), C.barkL); }
      const o = p.outline(C.ink), ay = Y(28);
      SPR.dead[z].push(addSpr(o, cx, ay));
      SPR.fall[z].push([0.35, 0.8, 1.25, PI / 2].map(a => { const r = rotPix(o, a, cx + 0.5, ay + 0.5); return addSpr(r.p, r.ax, r.ay); }));
      SPR.deadH[z] = ay;
    }
  }
  let p = new Pix(11, 8);
  p.ell(5.5, 4.5, 4.5, 3, C.barkD); p.rect(1, 4, 9, 2, C.bark); p.ell(5.5, 3.2, 4, 2.2, C.ring); p.ell(5.5, 3.2, 2, 1, C.ringD); p.px(5, 3, C.ring);
  p.px(2, 2, C.snow); p.px(8, 2, C.snow); p.px(3, 1, C.snow);
  SPR.stump = addSpr(p.outline(C.ink), 5, 6);
  SPR.branch = [];
  for (const [x0, y0, x1, y1, tx, ty] of [[1, 4, 9, 1, 5, 0], [1, 1, 9, 4, 4, 0], [1, 3, 9, 3, 6, 0], [2, 1, 8, 5, 6, 5]]) {
    p = new Pix(11, 7); p.line(x0, y0 + 1, x1, y1 + 1, C.wood); p.line((x0 + x1) / 2, (y0 + y1) / 2 + 1, tx, ty + 1, C.woodL);
    p.px(x0 + 1, y0 + 1, C.woodL); p.over((x0 + x1) / 2 + 1, (y0 + y1) / 2, C.snow);
    SPR.branch.push(addSpr(p.outline(C.ink), 5, 4));
  }
  // what you carry: a log and a branch, small
  p = new Pix(9, 4); p.rect(0, 0, 8, 3, C.log); p.rect(0, 0, 8, 1, C.logL); p.rect(0, 2, 8, 1, C.logD); p.rect(8, 0, 1, 3, C.ring); p.px(8, 1, C.ringD);
  SPR.logS = addSpr(p.outline(C.ink), 4, 2);
  p = new Pix(8, 2); p.rect(0, 0, 8, 1, C.wood); p.rect(1, 1, 6, 1, C.woodD); SPR.stickS = addSpr(p.outline(C.ink), 4, 1);
  // a log left lying in the snow (a dusting of snow on top), both ways round
  SPR.logLie = [false, true].map(fl => {
    const q = new Pix(11, 5); q.rect(0, 0, 10, 4, C.log); q.rect(0, 0, 10, 1, C.logL); q.rect(0, 3, 10, 1, C.logD); q.rect(10, 0, 1, 4, C.ring); q.px(10, 1, C.ringD); q.px(10, 2, C.ringD);
    q.px(3, 0, C.snow); q.px(4, 0, C.snow); q.px(7, 0, C.snow);
    const r = fl ? (() => { const m = new Pix(11, 5); for (let y = 0; y < 5; y++) for (let x = 0; x < 11; x++) m.d[y * 11 + x] = q.d[y * 11 + 10 - x]; return m; })() : q;
    return addSpr(r.outline(C.ink), 5, 3);
  });
  // a fire pit: a ring of stones round crossed logs (the flames glow separately, in two frames)
  { const q = new Pix(15, 9);
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; q.rect(Math.round(7 + Math.cos(a) * 6), Math.round(4.5 + Math.sin(a) * 3.3), 2, 2, k % 2 ? C.stone : C.stoneL); }
    q.line(3, 6, 11, 3, C.log, 2); q.line(3, 3, 11, 6, C.logD, 2); q.px(7, 4, C.woodDD);
    SPR.firePit = addSpr(q.outline(C.ink), 7, 6);
    SPR.flames = [0, 1].map(f => { const r = new Pix(7, 9); r.ell(3.5, 6, 3, 3, C.fireD); r.poly([[1, 6], [3 + f, 0], [6, 6]], C.fire); r.poly([[2, 7], [3.5 - f * 0.5, 3], [5, 7]], C.fireL); return addSpr(r, 3, 8); });
    SPR.firePitOut = addSpr(q, 7, 6); }
  // the sled you pull: two runners curling up at the front, slats across, in 16 directions (it points at you)
  const sl = new Pix(17, 11);
  for (const y of [1, 8]) { sl.rect(0, y, 14, 1, C.ironL); sl.px(14, y + (y === 1 ? 1 : -1), C.ironL); sl.px(15, y + (y === 1 ? 2 : -2), C.ironL); }
  for (let x = 1; x < 13; x += 3) { sl.rect(x, 2, 2, 6, C.woodL); sl.rect(x + 1, 2, 1, 6, C.wood); }
  sl.rect(1, 4, 12, 1, C.woodD); sl.px(15, 4, C.ironL); sl.px(15, 5, C.ironL); sl.px(15, 6, C.ironL);
  const slo = sl.outline(C.ink);
  SPR.sled = [];
  for (let i = 0; i < 16; i++) { const r = rotPix(slo, i / 16 * TAU, 8.5, 5.5); SPR.sled.push(addSpr(r.p, r.ax, r.ay)); }
}

// ---- the cabin from outside: one sprite, the roof (snow on it, the chimney) and the log front (door, windows, wreath)
// The front's bottom row sits on the cabin's south wall (CAB.y1 - 1); the roof covers the footprint, set back.
const EXT = { w: 0, h: 0, roofH: 72, faceH: 16, ox: 5 };
function paintCabinOutside() {
  const fw = CAB.x1 - CAB.x0, W2 = fw + 2 * EXT.ox, H2 = EXT.roofH + EXT.faceH, p = new Pix(W2, H2), ox = EXT.ox, fy = EXT.roofH;
  EXT.w = W2; EXT.h = H2;
  // the front: four logs, round log ends at the corners
  for (let i = 0; i < 4; i++) {
    const y = fy + i * 4;
    p.rect(ox, y, fw, 4, C.log); p.rect(ox, y, fw, 1, C.logL); p.rect(ox, y + 3, fw, 1, C.logD);
    for (let x = ox + 3; x < ox + fw - 3; x++) if (hash2(x, i, 3) > 0.9) p.px(x, y + 1 + (x % 2), C.logD);
    for (const ex of [ox - 2, ox + fw - 2]) { p.ell(ex + 2, y + 2, 2.2, 2.2, C.ring); p.px(ex + 2, y + 2, C.ringD); }
  }
  // windows (panes dark; their glow is drawn over them) and the door (open, dark inside; its glow too)
  EXT.win = [[ox + 15, fy + 3], [ox + fw - 29, fy + 3]];
  for (const [x, y] of EXT.win) { p.rect(x - 1, y - 1, 16, 11, C.woodDD); p.rect(x, y, 14, 9, C.glass); p.rect(x + 6, y, 2, 9, C.woodD); p.rect(x, y + 4, 14, 1, C.woodD); p.rect(x - 2, y + 9, 18, 2, C.woodL); p.rect(x - 2, y + 9, 18, 1, C.snow); }
  EXT.door = [ox + CAB.door0 - CAB.x0, fy + 2];
  { const [x, y] = EXT.door; p.rect(x - 2, y - 2, 24, 16, C.woodDD); p.rect(x, y, 20, 14, col('#0c0a16')); p.rect(x - 2, y - 2, 24, 1, C.woodD); p.rect(x + 1, y + 12, 18, 2, col('#2a1a12')); }
  // the wreath beside the door, and the door lantern's bracket
  { const x = EXT.door[0] + 26, y = fy + 6; p.ell(x, y, 3.2, 3.2, C.pine); p.ell(x, y, 1.4, 1.4, 0); p.px(x - 2, y - 2, C.pineL); p.px(x + 2, y + 1, C.red); p.px(x - 1, y + 2, C.red); p.rect(x - 1, y + 3, 3, 1, C.red); p.px(x - 1, y + 4, C.red); p.px(x + 1, y + 4, C.red); }
  EXT.lamp = [EXT.door[0] - 6, fy + 3];
  { const [x, y] = EXT.lamp; p.rect(x - 1, y, 4, 1, C.iron); p.rect(x - 1, y + 1, 4, 5, C.iron); p.rect(x, y + 2, 2, 3, C.glass); }
  // snow drifted against the front
  for (let x = 0; x < W2; x++) { const hh = 1 + Math.floor(hash2(x, 1, 9) * 2.2) + (x < 6 || x > W2 - 7 ? 1 : 0); if (x >= EXT.door[0] - 1 && x <= EXT.door[0] + 20) continue; for (let k = 0; k < hh; k++) p.px(x, H2 - 1 - k, k === hh - 1 ? C.snow : C.snowS); }
  // the roof: the north slope (narrow, in shadow), the ridge cap, the south slope (wide, bright) with drifts in wavy
  // bands, fascia boards down the gable ends, boards under the front eave
  const ridge = 24;
  for (let y = 0; y < fy; y++) for (let x = 0; x < W2; x++) {
    const n = hash2(x >> 1, y >> 1, 4), wave = Math.round(Math.sin(x * 0.19 + y * 0.05) * 1.5 + Math.sin(x * 0.07) * 1.2);
    let c;
    if (y < ridge) c = (y + wave) % 7 === 0 ? C.snowD : n > 0.9 ? C.snowD : C.snowS;
    else if (y <= ridge + 2) c = y === ridge ? C.white : y === ridge + 1 ? C.snow : C.snowD;
    else c = (y - ridge + wave) % 9 === 0 ? C.snowS : n > 0.93 ? C.snowS : C.snow;
    if (y > fy - 4) c = y === fy - 1 ? C.woodD : y === fy - 2 ? C.woodDD : C.snow;
    if (x < 2 || x > W2 - 3) c = y < ridge ? C.woodDD : (x === 0 || x === W2 - 1 ? C.woodDD : C.woodD);
    p.px(x, y, c);
  }
  for (let x = 2; x < W2 - 2; x++) if (hash2(x, 7, 2) > 0.6) p.px(x, ridge - 1, C.snow);
  // lumps hanging over the eave, icicles below it
  for (let x = 0; x < W2; x += 1) { if (hash2(x, 2, 6) > 0.55) p.px(x, fy - 1, C.snow); if (hash2(x, 3, 6) > 0.86 && (x < EXT.door[0] - 3 || x > EXT.door[0] + 22)) { const n = 1 + Math.floor(hash2(x, 4, 6) * 3); for (let k = 0; k < n; k++) p.px(x, fy + k, k ? col('#bcd6ff') : C.white); } }
  // the chimney: stones, a snowy cap, its dark mouth
  const chx = W2 - 34; EXT.chim = [chx + 5, 7];
  p.rect(chx, 8, 11, 24, C.stone); for (let y = 8; y < 32; y += 3) for (let x = chx + ((y / 3) % 2 ? 0 : 2); x < chx + 11; x += 4) { p.rect(x, y, 3, 2, C.stoneL); p.px(x + 2, y + 1, C.stoneD); }
  p.rect(chx + 9, 8, 2, 24, C.stoneD); p.rect(chx - 1, 6, 13, 3, C.stoneD); p.rect(chx - 1, 5, 13, 1, C.snow); p.rect(chx + 2, 6, 7, 2, col('#141018'));
  p.rect(chx - 1, 31, 13, 2, C.snow);
  SPR.cabin = addSpr(p.outline(C.ink), Math.floor(W2 / 2), H2 - 1);
  // the glows over the panes and the doorway (emissive, faded by the fire), the door lantern's pane
  let g = new Pix(14, 9); for (let y = 0; y < 9; y++) for (let x = 0; x < 14; x++) if (x !== 6 && x !== 7 && y !== 4) g.px(x, y, y < 3 ? C.warmL : y < 6 ? C.warm : C.warmD);
  SPR.winGlow = addSpr(g, 0, 0);
  g = new Pix(20, 12); for (let y = 0; y < 12; y++) for (let x = 0; x < 20; x++) g.px(x, y, col(y < 4 ? '#5a3418' : y < 8 ? '#7a4a22' : '#9a6030', 1));
  SPR.doorGlow = addSpr(g, 0, 0);
  g = new Pix(2, 3); g.rect(0, 0, 2, 3, C.warmL); SPR.lampLit = addSpr(g, 0, 0);
}
// ---- the cabin from inside: the floor, the north wall's face, the side and south walls seen from above
function paintCabinInside() {
  const iw = CAB.x1 - CAB.x0 - 2 * CAB.side, ih = CAB.y1 - CAB.y0 - CAB.north - CAB.south;
  let p = new Pix(iw, ih);
  for (let y = 0; y < ih; y++) { const row = Math.floor(y / 5), off = (row * 13) % 23;
    for (let x = 0; x < iw; x++) { const seam = (x + off) % 23 === 0, edge = y % 5 === 4; p.px(x, y, edge ? C.floorD : seam ? C.floorD : (y % 5 === 0 ? C.floorL : (hash2(x >> 2, row, 2) > 0.8 ? C.floorD : C.floor))); } }
  SPR.floor = addSpr(p, 0, 0);
  const fw = CAB.x1 - CAB.x0;
  p = new Pix(fw, CAB.north);
  for (let i = 0; i < 4; i++) { const y = i * 4 - 2; p.rect(0, y, fw, 4, shade(C.log, 0.8)); p.rect(0, y, fw, 1, shade(C.logL, 0.8)); p.rect(0, y + 3, fw, 1, C.logD); }
  p.rect(0, CAB.north - 2, fw, 2, C.logDD);
  // a small frosted window and a shelf with jars
  p.rect(16, 3, 12, 7, C.woodDD); p.rect(17, 4, 10, 5, C.glass); p.rect(21, 4, 2, 5, C.woodD); for (const [x, y] of [[17, 4], [18, 4], [26, 4], [17, 5], [26, 8], [25, 8]]) p.px(x, y, C.snowS);
  p.rect(fw - 40, 6, 18, 1, C.woodL); p.rect(fw - 39, 3, 3, 3, C.gold); p.rect(fw - 34, 2, 3, 4, C.redD); p.rect(fw - 29, 4, 4, 2, C.cream);
  SPR.wallN = addSpr(p, 0, 0);
  p = new Pix(CAB.side, CAB.y1 - CAB.y0);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) p.px(x, y, x === 0 || x === p.w - 1 ? C.logDD : (y % 4 === 0 ? C.logD : x === 1 ? C.logL : C.log));
  SPR.wallV = addSpr(p, 0, 0);
  p = new Pix(fw, CAB.south);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < fw; x++) { if (x >= CAB.door0 - CAB.x0 && x < CAB.door1 - CAB.x0) continue; p.px(x, y, y === 0 || y === p.h - 1 ? C.logDD : (x % 4 === 0 ? C.logD : y === 1 ? C.logL : C.log)); }
  SPR.wallS = addSpr(p, 0, 0);
  // the stove: cast iron on legs, a door with a window (the fire in it glows separately), its pipe up into the wall;
  // the workbench makes it a tiled stove (white tiles with blue flowers, as in an old Swedish farmhouse, and a brass
  // door); the fire window stays where it is
  SPR.stoveL = [0, 1].map(lv => {
    const q = new Pix(18, 26);
    if (!lv) {
      q.rect(7, 0, 4, 11, C.iron); q.rect(7, 0, 1, 11, C.ironL); q.rect(6, 4, 6, 1, C.ironD);
      q.rect(1, 11, 16, 12, C.iron); q.rect(1, 11, 16, 2, C.ironL); q.rect(0, 10, 18, 2, C.ironD); q.rect(1, 13, 1, 10, C.ironL);
      q.rect(4, 15, 10, 6, C.ironD); q.rect(5, 16, 8, 4, col('#1a0c08')); q.rect(14, 17, 2, 2, C.gold);
      q.rect(2, 23, 2, 3, C.iron); q.rect(14, 23, 2, 3, C.iron);
    } else {
      const tile = col('#e8ecf4'), line = col('#a4b6d8'), blue = col('#3a5aa0'), blueL = col('#6a8ad0');
      q.rect(0, 0, 18, 3, tile); q.rect(0, 2, 18, 1, line); q.rect(1, 0, 16, 1, col('#ffffff'));
      q.rect(1, 3, 16, 20, tile);
      for (let y = 3; y < 23; y += 5) q.rect(1, y, 16, 1, line);
      for (let x = 1; x < 18; x += 4) q.rect(x, 3, 1, 20, line);
      for (let y = 5; y < 22; y += 5) for (let x = 3; x < 17; x += 4) { q.px(x, y, blue); q.px(x - 1, y, blueL); q.px(x + 1, y, blueL); q.px(x, y - 1, blueL); q.px(x, y + 1, blueL); }
      q.rect(3, 14, 12, 8, C.goldD); q.rect(4, 15, 10, 6, C.gold); q.rect(5, 16, 8, 4, col('#1a0c08')); q.rect(3, 14, 12, 1, C.goldL);
      q.rect(0, 23, 18, 3, col('#c8d0e0')); q.rect(0, 23, 18, 1, col('#ffffff'));
    }
    return addSpr(q.outline(C.ink), 9, 25);
  });
  SPR.stove = SPR.stoveL[0];
  p = new Pix(8, 4); for (let x = 0; x < 8; x++) for (let y = 0; y < 4; y++) p.px(x, y, y > 1 ? C.fire : (x + y) % 3 ? C.fireL : C.fire);
  SPR.stoveFire = addSpr(p, 0, 0);
  // the wood box: dark planks with iron bands; what's in it is drawn as log ends (pale rings) and stick ends
  p = new Pix(20, 13); p.rect(0, 3, 20, 10, C.woodD); p.rect(0, 3, 20, 1, C.wood); p.rect(1, 7, 18, 1, C.woodDD); p.rect(0, 12, 20, 1, C.woodDD); p.rect(1, 0, 18, 3, col('#1a1210'));
  p.rect(0, 3, 2, 10, C.iron); p.rect(18, 3, 2, 10, C.iron); p.px(0, 3, C.ironL); p.px(18, 3, C.ironL);
  SPR.woodbox = addSpr(p.outline(C.ink), 10, 12);
  p = new Pix(5, 5); p.ell(2.5, 2.5, 2.4, 2.4, C.ring); p.px(2, 2, C.ringD); p.px(1, 1, C.white); SPR.logEnd = addSpr(p.outline(C.ink), 2, 2);
  p = new Pix(3, 3); p.rect(0, 0, 3, 3, C.woodL); p.px(1, 1, C.ring); SPR.stickEnd = addSpr(p.outline(C.ink), 1, 1);
  // the bed: headboard, pillow, a patchwork quilt
  p = new Pix(18, 29); p.rect(0, 0, 18, 4, C.woodD); p.rect(0, 0, 18, 1, C.woodL); p.rect(1, 4, 16, 24, C.sheet); p.rect(3, 5, 12, 5, C.white); p.rect(3, 9, 12, 1, C.snowS);
  for (let y = 11; y < 28; y++) for (let x = 1; x < 17; x++) { const q = ((x >> 2) + (y >> 2)) % 3; p.px(x, y, q === 0 ? C.quilt : q === 1 ? C.quiltL : C.red); }
  p.rect(1, 11, 16, 1, C.quiltD); p.rect(0, 27, 18, 2, C.woodD);
  SPR.bed = addSpr(p.outline(C.ink), 0, 28);
  // the table with the Advent candlestick (four candles lit: it's the week before Christmas) and a mug
  p = new Pix(17, 14); p.rect(0, 4, 17, 7, C.woodL); p.rect(0, 4, 17, 1, C.cream); p.rect(0, 10, 17, 1, C.woodD); p.rect(1, 11, 2, 3, C.woodD); p.rect(14, 11, 2, 3, C.woodD);
  p.rect(2, 4, 13, 2, C.greenD); for (let i = 0; i < 4; i++) { p.rect(3 + i * 3, 1, 2, 4, C.cream); p.px(3 + i * 3, 1, C.white); }
  p.rect(12, 7, 3, 3, C.red); p.px(15, 8, C.red);
  SPR.table = addSpr(p.outline(C.ink), 0, 13);
  p = new Pix(1, 2); p.px(0, 0, C.fireL); p.px(0, 1, C.fire); SPR.flame = addSpr(p, 0, 1);
  // the workbench: a plank top on trestles, a saw, a hammer and wood shavings
  p = new Pix(22, 14); p.rect(0, 3, 22, 5, C.woodL); p.rect(0, 3, 22, 1, C.cream); p.rect(0, 7, 22, 1, C.woodD); p.rect(2, 8, 2, 6, C.woodD); p.rect(18, 8, 2, 6, C.woodD); p.rect(2, 11, 18, 1, C.woodD);
  p.rect(3, 1, 8, 2, C.stoneL); p.rect(3, 2, 8, 1, C.stoneD); p.rect(11, 1, 3, 2, C.wood);
  p.rect(15, 0, 1, 4, C.woodD); p.rect(14, 0, 3, 1, C.iron); p.px(7, 5, C.cream); p.px(9, 6, C.cream); p.px(19, 5, C.cream);
  SPR.bench = addSpr(p.outline(C.ink), 0, 13);
  // the rug and the straw goat (a julbock with red ribbons)
  p = new Pix(36, 16); p.ell(18, 8, 17.5, 7.5, C.rugD); p.ell(18, 8, 16, 6.5, C.rug); p.ell(18, 8, 12, 4.5, C.rugC); p.ell(18, 8, 9, 3, C.rugL); p.ell(18, 8, 5, 1.6, C.rugC);
  SPR.rug = addSpr(p, 18, 8);
  SPR.goat = addSpr(fromRows(['......gg', '.....ggk', 'gggggggg', 'grrgrrg.', 'gggggg..', 'g.g.g.g.', 'g.g.g.g.'], { g: C.gold, k: C.goldD, r: C.red }), 4, 8);
}
// ---- the cat (asleep by the stove, sitting up and calling when the fire is low), bullfinches for the morning
function paintAnimals() {
  const M = { o: C.cat, O: C.catL, d: C.catD, k: C.ink, n: C.catN, w: C.cream };
  SPR.catSleep = [addSpr(fromRows(['..dd......', '.oooodoo..', 'oOoooooodo', 'oOOoooooood', '.ooddoooood', '..wwoooodd.'], M), 5, 6),
    addSpr(fromRows(['..dd......', '.oooodoo..', 'oOoooooodo', 'oOOoooooood', 'oooddoooood', '.wwooooodd.'], M), 5, 6)];
  SPR.catSit = [addSpr(fromRows(['d...d.', 'oo.oo.', 'ookoko', 'ooonoo', '.oooo.', 'oOoood', 'oOooodd', 'oOoood.', 'wwoww..'], M), 3, 9),
    addSpr(fromRows(['d...d.', 'oo.oo.', 'ookoko', 'oookoo', '.oooo.', 'oOoood', 'oOooodd', 'oOoood.', 'wwoww..'], M), 3, 9)];
  const B = { k: C.ink, g: col('#7c7c94'), G: col('#a4a4bc'), r: col('#ff6a6a'), R: col('#d84a5a'), w: C.white };
  SPR.finch = [addSpr(fromRows(['.kk...', 'kkkk..', 'rrrGg.', 'Rrrggg', '.RRgg.', '..k.k.'], B), 3, 6), addSpr(fromRows(['.kk...', 'kkkkk.', 'rrrGGg', 'RrrggG', '.RRg..', '.k..k.'], B), 3, 6)];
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
  for (const r of [2, 3, 4, 5]) { p = new Pix(r * 2 + 2, r * 2 + 2); p.ell(r + 1, r + 1, r + 0.2, r + 0.2, WHITE); SPR['puff' + r] = addSpr(p, r + 1, r + 1); }
  p = new Pix(5, 5); for (const [x, y] of [[2, 0], [2, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [2, 3], [2, 4], [1, 1], [3, 1], [1, 3], [3, 3]]) p.px(x, y, (x === 2 || y === 2) ? WHITE : col('#ffffff', 0.5)); SPR.sparkle = addSpr(p, 2, 2);
  p = new Pix(9, 9); for (let i = 0; i < 9; i++) { const a = Math.abs(i - 4); const c = col('#ffffff', a === 0 ? 1 : a < 2 ? 0.8 : a < 3 ? 0.45 : 0.2); p.px(i, 4, c); p.px(4, i, c); } p.px(3, 3, col('#ffffff', 0.5)); p.px(5, 5, col('#ffffff', 0.5)); p.px(3, 5, col('#ffffff', 0.5)); p.px(5, 3, col('#ffffff', 0.5));
  SPR.twinkle = addSpr(p, 4, 4);
  for (const [name, r] of [['glow8', 8], ['glow16', 16], ['glow32', 32]]) {
    p = new Pix(r * 2, r * 2);
    for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) { const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r; if (d < 1) { const a = Math.round(Math.pow(1 - d, 1.8) * 6) / 6; if (a > 0) p.px(x, y, col('#ffffff', a)); } }
    SPR[name] = addSpr(p, r, r);
  }
  // the way home: an arrow in 16 directions
  SPR.arrow = [];
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU, q = new Pix(13, 13), c = Math.cos(a), s = Math.sin(a), P = (x, y) => [6.5 + x * c - y * s, 6.5 + x * s + y * c];
    q.poly([P(5, 0), P(-3, -4), P(-1, 0), P(-3, 4)], WHITE); SPR.arrow.push(addSpr(q.outline(C.ink), 6, 6));
  }
  // where you tapped: a small ring on the snow
  p = new Pix(9, 5); p.ell(4.5, 2.5, 4.4, 2.4, WHITE); p.ell(4.5, 2.5, 3, 1.3, 0); SPR.ring = addSpr(p, 4, 2);
}
// the workbench's pictures, for the HTML cards: a steel axe, the tiled stove, you in your winter clothes
const ICON = {};
function pixURL(p) {
  const c = document.createElement('canvas'); c.width = p.w; c.height = p.h;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.d.slice().buffer), p.w, p.h), 0, 0);
  return c.toDataURL();
}
function paintIcons() {
  const a = new Pix(16, 18); a.line(3, 16, 11, 3, C.woodL, 2); a.line(4, 16, 12, 3, C.woodD);
  a.poly([[8, 1], [13, 0], [15, 3], [15, 9], [12, 7], [10, 5]], C.stoneL); a.line(15, 3, 15, 9, C.white); a.rect(9, 2, 3, 2, C.stoneD);
  ICON.axe = pixURL(a.outline(C.ink));
  ICON.stove = pixURL(SPR.stoveL[1].pix);
  ICON.warm = pixURL(SPR.heroL[1][0][0].pix);
}
function buildArt() {
  ATL.pix = new Pix(ATL.W, ATL.H);
  paintProps(); paintFont(); paintHero(); paintPines(); paintDeadTrees(); paintCabinOutside(); paintCabinInside(); paintAnimals();
  if (typeof document !== 'undefined') paintIcons();
}
