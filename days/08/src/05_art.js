// =====================================================================================
//  Pixel art, painted by code at boot into one atlas: a tiny pixel canvas (Pix) with rects,
//  ellipses, lines and an automatic 1 px outline. Every unit faces right and is mirrored for
//  Jack Frost's side. Frames: walk 4, attack 3 (wind-up, strike, follow-through). Code adds
//  bob, hop, squash and hit flash on top when drawing (draw.js).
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
  // a lit ball: shade colour underneath, body colour up and right, one highlight pixel
  ball(cx, cy, rx, ry, body, shade, hi) { this.ell(cx, cy, rx, ry, shade); this.ell(cx + 0.6, cy - 0.7, rx - 0.9, ry - 0.9, body); if (hi) this.px(cx + rx * 0.35, cy - ry * 0.5, hi); }
  line(x0, y0, x1, y1, c, w = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; this.px(x, y, c); if (w > 1) { this.px(x + 1, y, c); if (w > 2) this.px(x, y + 1, c); } }
  }
  outline(c) {
    const o = new Uint32Array(this.d), w = this.w, h = this.h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (this.d[y * w + x]) continue;
      if ((x > 0 && this.d[y * w + x - 1]) || (x < w - 1 && this.d[y * w + x + 1]) || (y > 0 && this.d[(y - 1) * w + x]) || (y < h - 1 && this.d[(y + 1) * w + x])) o[y * w + x] = c;
    }
    this.d = o; return this;
  }
  // only where already painted (cracks, shading)
  over(x, y, c) { if (this.get(Math.round(x), Math.round(y))) this.px(x, y, c); }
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

// ---- team colour sets
const SKINS = [
  { // Santa's army: warm
    hat: C.red, hatS: C.redD, band: C.snow, bandS: C.snowS, skin: C.skin, skinS: C.skinS, eye: C.ink, cheek: C.cheek,
    tunic: C.green, tunicS: C.greenD, tunicL: C.greenL, belt: C.woodD, buckle: C.gold, leg: C.red, legS: C.snow, boot: C.woodD,
    wpn: C.red, wpn2: C.snow,
    snow: C.snow, snowS: C.snowS, snowHi: C.white, scarf: C.red, scarfS: C.redD, hat2: C.coal, hatBand: C.red, coal: C.coal, nose: C.carrot, arm: C.wood,
    deer: C.wood, deerL: C.woodL, deerS: C.woodD, belly: C.tan, antler: C.tan, antlerS: C.tanD, dnose: C.red, harness: C.red, bell: C.gold,
  },
  { // Jack Frost's army: icy
    hat: C.ice, hatS: C.ice2, band: C.ice, bandS: C.ice2, skin: C.frost, skinS: C.frostS, eye: C.navyD, cheek: C.purpleL,
    tunic: C.navy, tunicS: C.navyD, tunicL: C.purple, belt: C.purple, buckle: C.cyan, leg: C.purple, legS: C.navy, boot: C.navyD,
    wpn: C.ice2, wpn2: C.white,
    snow: col('#d4ecff'), snowS: col('#8fb4e8'), snowHi: C.white, scarf: C.purple, scarfS: col('#4a2490'), hat2: C.ice2, hatBand: C.cyan, coal: C.navyD, nose: C.ice2, arm: C.ice3,
    deer: col('#e4f4ff'), deerL: C.white, deerS: col('#8fb8e6'), belly: col('#c4e2ff'), antler: C.cyan, antlerS: C.ice3, dnose: C.navyD, harness: C.navy, bell: C.cyan,
  },
];

// ---- Elf and Frost Imp: 22x22, feet on row 20
function paintHumanoid(team, pose, f) {
  const p = new Pix(24, 23), S = SKINS[team], cx = 10;
  const walk = pose === 'walk';
  const bob = walk ? (f % 2 ? -1 : 0) : 0, lunge = pose === 'atk' && f === 1 ? 1 : 0;
  const X = cx + lunge, b = bob;
  // legs: [back foot dx, front foot dx]
  const L = walk ? [[-2, 2], [0, 0], [2, -2], [0, 0]][f] : [[-2, 2], [-3, 3], [-2, 2]][f];
  const leg = (hx, dx, c, cs) => {
    const fx = X + dx;
    for (let y = 15 + b; y <= 18; y++) { const t = (y - 15 - b) / (18 - 15 - b || 1), x = Math.round(lerp(hx, fx, t)); p.px(x, y, c); p.px(x + 1, y, (y + (team ? 0 : 1)) % 2 && !team ? cs : c); }
    p.rect(fx - 1, 19, 3, 2, S.boot); if (!team) p.px(fx + 2, 19, S.boot); else p.px(fx + 2, 20, S.boot);
  };
  leg(X - 2, L[0], S.tunicS, S.tunicS);       // back leg in shadow
  leg(X, L[1], S.leg, S.legS);
  // back arm
  const ba = walk ? [1, 0, -1, 0][f] : -1;
  p.line(X - 2, 11 + b, X - 3 - ba, 13 + b, S.tunicS); p.px(X - 3 - ba, 14 + b, S.skinS);
  // torso and hem
  p.rect(X - 3, 10 + b, 6, 5, S.tunic); p.rect(X - 3, 10 + b, 1, 5, S.tunicS);
  p.rect(X - 4, 14 + b, 8, 1, S.tunic);
  for (let i = 0; i < 8; i += 2) p.px(X - 4 + i, 14 + b, S.tunicL);
  p.rect(X - 3, 12 + b, 6, 1, S.belt); p.px(X, 12 + b, S.buckle);
  // head
  p.rect(X - 2, 5 + b, 5, 5, S.skin); p.px(X - 2, 5 + b, 0); p.px(X + 2, 9 + b, 0);
  p.rect(X - 2, 9 + b, 4, 1, S.skinS);
  p.px(X + 3, 7 + b, S.skin);                  // nose
  p.px(X + 1, 7 + b, S.eye); p.px(X + 2, 8 + b, S.cheek);
  p.px(X - 3, 7 + b, S.skin); p.px(X - 4, 6 + b, S.skin); p.px(X - 3, 6 + b, S.skinS);   // pointy ear
  if (!team) {
    // floppy elf hat with a pompom that bounces
    p.rect(X - 3, 4 + b, 7, 1, S.band); p.px(X - 3, 4 + b, S.bandS);
    p.rect(X - 2, 3 + b, 5, 1, S.hat); p.rect(X - 2, 2 + b, 4, 1, S.hat); p.rect(X - 3, 1 + b, 3, 1, S.hat); p.px(X - 2, 2 + b, S.hatS); p.px(X - 3, 1 + b, S.hatS);
    const pb = walk ? [0, 1, 0, 1][f] : 0;
    p.rect(X - 5, 1 + b + pb, 2, 2, S.band); p.px(X - 5, 2 + b + pb, S.bandS);
  } else {
    // spiky frost hair and two little horns
    p.rect(X - 3, 4 + b, 7, 1, S.hat); p.px(X - 3, 3 + b, S.hat); p.px(X - 1, 3 + b, S.hat); p.px(X - 1, 2 + b, C.white); p.px(X + 1, 3 + b, S.hat); p.px(X + 3, 3 + b, S.hatS);
    p.px(X - 4, 4 + b, S.hatS); p.px(X - 5, 3 + b, S.hat); p.px(X + 2, 2 + b, C.purpleL); p.px(X - 2, 2 + b, C.purpleL);
  }
  // front arm and weapon
  let hand, ang;
  if (walk) { hand = [[X + 3, 12], [X + 2, 13], [X + 1, 13], [X + 2, 13]][f]; ang = [-1.0, -1.1, -1.2, -1.1][f]; }
  else { hand = [[X, 8], [X + 4, 11], [X + 3, 13]][f]; ang = [-2.3, -0.15, 0.75][f]; }
  hand = [hand[0], hand[1] + b];
  p.line(X + 1, 11 + b, hand[0], hand[1], S.tunic);
  const len = team ? 5 : 6, dx = Math.cos(ang), dy = Math.sin(ang);
  for (let i = 1; i <= len; i++) {
    const x = hand[0] + dx * i, y = hand[1] + dy * i;
    if (!team) p.px(x, y, i % 2 ? S.wpn : S.wpn2);
    else p.px(x, y, i < 2 ? C.navy : i < len ? S.wpn : S.wpn2);
  }
  if (!team) { // candy-cane hook
    const ex = hand[0] + dx * len, ey = hand[1] + dy * len, nx = -dy, ny = dx;
    p.px(ex + dx * 0.9 - nx * 0.9, ey + dy * 0.9 - ny * 0.9, S.wpn2); p.px(ex - nx * 1.8 + dx * 0.4, ey - ny * 1.8 + dy * 0.4, S.wpn);
  } else p.px(hand[0] - dy * 1, hand[1] + dx * 1, C.purpleL);   // hilt guard
  p.px(hand[0], hand[1], S.skin);
  return addSpr(p.outline(C.ink), cx, 21);
}

// ---- Snowman and Ice Snowman: 24x28, base on row 25. sq: 0 rest, 1 squashed, -1 stretched. arm: 'rest', 0..2 throw
function paintSnowman(team, sq, arm, flap) {
  const p = new Pix(24, 28), S = SKINS[team], cx = 10;
  const o = sq;              // squash pushes the upper balls down
  p.ball(cx, 21 + sq * 0.4, 6.2 + sq * 0.7, 4.6 - sq * 0.5, S.snow, S.snowS, S.snowHi);
  // back stick arm
  p.line(cx - 4, 14 + o, cx - 7, 11 + o, S.arm); p.px(cx - 8, 11 + o, S.arm); p.px(cx - 7, 10 + o, S.arm);
  p.ball(cx, 14.5 + o, 4.4, 3.7, S.snow, S.snowS, S.snowHi);
  p.ball(cx + 0.5, 9 + o, 3.4, 3.2, S.snow, S.snowS, S.snowHi);
  // face
  p.px(cx + 1, 8 + o, S.coal); p.px(cx + 3, 8 + o, S.coal);
  if (team) { p.px(cx + 1, 8 + o, C.cyan); p.px(cx + 3, 8 + o, C.cyan); }
  p.px(cx + 4, 9 + o, S.nose); p.px(cx + 5, 9 + o, S.nose); p.px(cx + 6, 10 + o, S.nose);
  p.px(cx + 2, 11 + o, S.coal); p.px(cx + 3, 11 + o, S.coal);
  // buttons
  p.px(cx + 2, 13 + o, S.coal); p.px(cx + 2, 15 + o, S.coal); p.px(cx + 3, 20 + sq, S.coal);
  // scarf with a flapping tail
  p.rect(cx - 3, 11 + o, 7, 2, S.scarf); p.rect(cx - 3, 12 + o, 7, 1, S.scarfS); p.px(cx + 2, 11 + o, S.scarfS);
  p.px(cx - 4, 12 + o, S.scarf); p.px(cx - 5 - flap, 13 + o, S.scarf); p.px(cx - 5 - flap, 14 + o, S.scarfS); p.px(cx - 6 - flap, 15 + o, S.scarf);
  // hat
  if (!team) {
    p.rect(cx - 3, 5 + o, 8, 1, S.hat2); p.rect(cx - 2, 1 + o, 6, 4, S.hat2); p.rect(cx - 2, 4 + o, 6, 1, S.hatBand); p.px(cx - 1, 2 + o, C.ink2);
    p.px(cx + 2, 4 + o, C.greenL); p.px(cx + 3, 3 + o, C.green);   // holly sprig
  } else {
    p.rect(cx - 2, 5 + o, 6, 1, S.hat2);
    for (const [x, hgt] of [[-2, 2], [0, 4], [2, 3], [3, 1]]) for (let i = 1; i <= hgt; i++) p.px(cx + x, 5 + o - i, i === hgt ? C.white : C.cyan);
  }
  // throwing arm with a snowball
  const ball = team ? C.ice : C.white;
  if (arm === 'rest') { p.line(cx + 4, 14 + o, cx + 7, 12 + o, S.arm); p.px(cx + 8, 11 + o, S.arm); }
  else if (arm === 0) { p.line(cx + 2, 13 + o, cx + 0, 6 + o, S.arm); p.rect(cx - 1, 3 + o, 2, 2, ball); }
  else if (arm === 1) { p.line(cx + 4, 13 + o, cx + 9, 11 + o, S.arm); p.px(cx + 10, 11 + o, S.arm); }
  else { p.line(cx + 4, 14 + o, cx + 8, 16 + o, S.arm); }
  return addSpr(p.outline(C.ink), cx, 26);
}

// ---- Reindeer and Frost Elk: 32x27, hooves on row 25. f: gallop frame, head: 0 up, 1 lowered (charge)
function paintDeer(team, f, head, lunge = 0) {
  const p = new Pix(33, 28), S = SKINS[team], X = lunge;
  const FOOT = [[-4, -2, 3, 5], [1, 2, -1, 0], [-1, 1, 1, 3], [0, 2, -2, 0], [-3, -1, 4, 6]][f], bob = [0, -1, 0, -1, 0][f];
  const B = bob;
  // far legs (shaded), drawn first
  const leg = (hx, dx, c) => { const fx = hx + dx; p.line(hx, 18 + B, fx, 24, c, 2); p.rect(fx, 25, 2, 1, C.ink2); };
  leg(9 + X, FOOT[0], S.deerS); leg(18 + X, FOOT[2], S.deerS);
  // tail, body, belly
  p.px(4 + X, 13 + B, C.white); p.px(4 + X, 12 + B, C.white); p.px(5 + X, 12 + B, C.white);
  p.ell(13 + X, 15 + B, 8, 4.2, S.deerS); p.ell(13.4 + X, 14.4 + B, 7.4, 3.6, S.deer);
  p.rect(8 + X, 11 + B, 10, 1, S.deerL);
  p.ell(14 + X, 17.4 + B, 5.5, 1.5, S.belly);
  // near legs
  leg(10 + X, FOOT[1], S.deer); leg(19 + X, FOOT[3], S.deer);
  // neck and head
  const hx = head ? 24 + X : 23 + X, hy = head ? 13 + B : 8 + B;
  p.line(18 + X, 13 + B, hx - 2, hy + 1, S.deer, 3); p.line(19 + X, 15 + B, hx - 1, hy + 2, S.deer, 2);
  p.ell(hx, hy, 3.1, 2.4, S.deer); p.ell(hx + 3, hy + 1, 2.2, 1.6, S.belly);
  p.rect(hx + 5, hy, 2, 2, S.dnose); if (!team) p.px(hx + 5, hy, C.redL);
  p.px(hx + 1, hy - 1, C.ink); p.px(hx - 2, hy - 2, S.belly); p.px(hx - 3, hy - 3, S.belly);
  // antlers: points relative to the head, turned forward when charging
  const rot = head ? 1.05 : 0, cr = Math.cos(rot), sr = Math.sin(rot);
  const A = (x, y) => [hx + x * cr - y * sr, hy + x * sr + y * cr];
  const tines = team ? [[[-1, -2], [-2, -6], [-1, -8]], [[-2, -4], [-4, -6]], [[1, -2], [2, -6], [3, -8]], [[2, -4], [4, -5]], [[-1, -6], [0, -7]]]
                     : [[[-1, -2], [-2, -5], [-3, -7]], [[-2, -4], [-4, -5]], [[1, -2], [2, -5], [2, -7]], [[2, -4], [4, -5]]];
  for (const t of tines) for (let i = 0; i < t.length - 1; i++) { const a = A(...t[i]), b = A(...t[i + 1]); p.line(a[0], a[1], b[0], b[1], i ? S.antler : S.antlerS); }
  if (team) { const a = A(-1, -8), b = A(3, -8); p.px(a[0], a[1], C.white); p.px(b[0], b[1], C.white); }
  // harness and bell / frost saddle
  if (!team) { p.line(19 + X, 11 + B, 18 + X, 17 + B, S.harness); p.rect(18 + X, 17 + B, 2, 2, S.bell); p.px(18 + X, 18 + B, C.goldD); p.rect(10 + X, 11 + B, 7, 1, S.harness); p.px(12 + X, 11 + B, C.gold); p.px(15 + X, 11 + B, C.gold); }
  else { p.rect(9 + X, 11 + B, 8, 3, S.harness); p.rect(9 + X, 14 + B, 8, 1, C.purple); p.px(13 + X, 12 + B, C.cyan); }
  return addSpr(p.outline(C.ink), 14, 26);
}

// ---- the workshops: 76x92, ground at row 91. Returns lamp positions for the glow pass.
function paintWorkshop() {
  const p = new Pix(76, 92), G0 = 91;
  // candy-cane posts
  for (const x of [1, 72]) for (let y = 58; y < G0; y++) { p.px(x, y, ((y >> 1) % 2) ? C.red : C.snow); p.px(x + 1, y, ((y + 1 >> 1) % 2) ? C.red : C.snow); }
  p.px(1, 57, C.snow); p.px(2, 56, C.red); p.px(3, 56, C.snow); p.px(4, 57, C.red); p.px(73, 57, C.red); p.px(72, 56, C.snow); p.px(71, 56, C.red); p.px(70, 57, C.snow);
  // stone foundation
  p.rect(7, 84, 62, 8, C.stone); for (let x = 7; x < 69; x += 6) p.rect(x, 84 + ((x / 6) % 2) * 4, 1, 4, C.stoneD); p.rect(7, 88, 62, 1, C.stoneD);
  // red plank walls with white trim
  p.rect(9, 46, 58, 38, C.red);
  for (let y = 49; y < 84; y += 4) p.rect(9, y, 58, 1, C.redD);
  p.rect(9, 46, 2, 38, C.snow); p.rect(65, 46, 2, 38, C.snow); p.rect(9, 46, 2, 38, C.snow);
  p.rect(11, 46, 1, 38, C.snowS);
  // windows with warm light
  for (const wx of [15, 50]) {
    p.rect(wx - 1, 55, 13, 13, C.snow); p.rect(wx, 56, 11, 11, C.warm); p.rect(wx, 61, 11, 1, C.woodD); p.rect(wx + 5, 56, 1, 11, C.woodD);
    p.px(wx + 1, 57, C.warmL); p.px(wx + 2, 57, C.warmL); p.px(wx + 1, 58, C.warmL);
    p.rect(wx - 2, 68, 15, 2, C.snow); p.rect(wx - 2, 69, 15, 1, C.snowS);
  }
  // door, open, warm inside, with a wreath above
  p.rect(30, 62, 16, 22, C.woodD); p.ell(38, 63, 8, 5, C.woodD); p.rect(32, 64, 12, 20, C.warm); p.ell(38, 64, 6, 3.6, C.warm);
  p.rect(32, 64, 3, 20, C.woodL); p.rect(32, 64, 1, 20, C.wood);
  p.ell(38, 53, 4.6, 4.6, C.green); p.ell(38, 53, 2.2, 2.2, 0); p.px(36, 51, C.greenL); p.px(40, 54, C.greenL); p.px(35, 54, C.red); p.px(41, 51, C.red);
  p.rect(37, 57, 3, 2, C.red); p.px(36, 59, C.red); p.px(40, 59, C.red);
  // chimney
  p.rect(51, 14, 9, 22, C.brick); for (let y = 16; y < 36; y += 3) p.rect(51 + ((y / 3) % 2) * 4, y, 4, 1, C.brickD); p.rect(50, 12, 11, 3, C.snow); p.rect(50, 14, 11, 1, C.snowS);
  // roof: dark green shingles under a thick snow cap that drips at the eaves
  for (let y = 18; y <= 47; y++) { const half = 5 + (y - 18) * 1.2; p.rect(Math.round(38 - half), y, Math.round(half * 2), 1, (y % 3) ? C.greenD : col('#174a2c')); }
  for (let y = 16; y <= 44; y++) { const half = 3 + (y - 16) * 1.22, th = y < 40; if (th) p.rect(Math.round(38 - half), y, Math.round(half * 2), 1, y > 36 ? C.snowS : C.snow); }
  for (let x = 4; x < 72; x += 1) { const d = 41 + ((x * 7) % 5 === 0 ? 3 : (x * 3) % 4 === 0 ? 2 : 0); for (let y = 40; y <= d; y++) p.px(x, y, y === d ? C.snowS : C.snow); }
  // attic window and gold star on the peak
  p.ell(38, 30, 4, 4, C.snow); p.ell(38, 30, 3, 3, C.warm); p.rect(38, 27, 1, 7, C.woodD); p.rect(35, 30, 7, 1, C.woodD);
  const star = [[0, -4], [-1, -3], [0, -3], [1, -3], [-4, -2], [-3, -2], [-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [3, -2], [4, -2], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [-2, 0], [-1, 0], [1, 0], [2, 0], [-3, 1], [3, 1]];
  for (const [x, y] of star) p.px(38 + x, 12 + y, C.gold); p.px(38, 10, col('#fff2b0'));
  p.outline(C.ink);
  const lamps = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12, x = lerp(6, 70, t), y = 43 + Math.sin(t * PI * 6) * 1.5 + 1; lamps.push([Math.round(x), Math.round(y)]); }
  return { s: addSpr(p, 38, G0), lamps, windows: [[20, 61, 10], [55, 61, 10], [38, 72, 12], [38, 30, 6]], smoke: [55, 10] };
}
function paintFortress() {
  const p = new Pix(76, 92), G0 = 91, I = C.ice, I2 = C.ice2, I3 = C.ice3, I4 = C.ice4;
  // ice-block wall
  p.rect(8, 44, 60, 47, I2);
  for (let r = 0; r < 10; r++) { const y = 44 + r * 5; p.rect(8, y, 60, 1, I3); for (let x = 8 + (r % 2) * 5; x < 68; x += 10) { p.rect(x, y, 1, 5, I3); p.px(x + 2, y + 2, I); p.px(x + 3, y + 2, I); p.px(x + 2, y + 3, I); } }
  // towers with spires
  for (const tx of [3, 59]) {
    p.rect(tx, 28, 14, 63, I); p.rect(tx, 28, 3, 63, I2); p.rect(tx + 12, 28, 2, 63, I3);
    for (let y = 30; y < 90; y += 6) p.rect(tx, y, 14, 1, I2);
    for (let y = 4; y < 28; y++) { const half = (y - 4) * 0.32 + 0.5; p.rect(Math.round(tx + 7 - half), y, Math.max(1, Math.round(half * 2)), 1, y < 10 ? C.white : I); }
    p.rect(tx + 4, 40, 5, 9, C.purple); p.ell(tx + 6.5, 40, 2.5, 2.5, C.purple); p.rect(tx + 5, 41, 3, 7, C.purpleL); p.px(tx + 6, 39, C.purpleL);
    p.rect(tx + 4, 62, 5, 8, C.purple); p.rect(tx + 5, 63, 3, 6, C.purpleL);
    p.rect(tx - 1, 26, 16, 3, C.white);
  }
  // jagged crystal roof
  for (const [cx, top, w] of [[38, 12, 9], [28, 22, 6], [48, 22, 6], [22, 32, 5], [54, 32, 5]]) for (let y = top; y <= 46; y++) { const half = Math.min(w, (y - top) * 0.55 + 0.5); p.rect(Math.round(cx - half), y, Math.round(half * 2), 1, (y - top) < 3 ? C.white : (cx - half + y) % 7 < 2 ? I2 : I); }
  // gate: dark arch with cyan glow inside
  p.rect(29, 62, 18, 29, I4); p.ell(38, 63, 9, 6, I4); p.rect(32, 65, 12, 26, C.navyD); p.ell(38, 65, 6, 4, C.navyD);
  p.rect(33, 72, 10, 19, col('#1d3a8a')); p.rect(35, 78, 6, 13, col('#2f5fc0'));
  // snowflake crest
  for (let a = 0; a < 6; a++) { const ca = Math.cos(a * PI / 3), sa = Math.sin(a * PI / 3); for (let r = 1; r <= 5; r++) p.px(38 + ca * r, 51 + sa * r, r === 5 ? C.cyan : C.white); p.px(38 + ca * 3 - sa * 1.4, 51 + sa * 3 + ca * 1.4, C.cyan); }
  // icicles along the wall top
  for (let x = 17; x < 60; x += 3) { const l = 2 + ((x * 5) % 4); for (let i = 0; i < l; i++) p.px(x, 47 + i, i === l - 1 ? C.white : I); }
  p.outline(C.ink);
  const lamps = [[10, 40], [66, 40], [10, 62], [66, 62], [38, 12], [10, 6], [66, 6]];
  return { s: addSpr(p, 38, G0), lamps, windows: [[10, 44, 9], [66, 44, 9], [38, 80, 12], [38, 51, 8]] };
}
// cracks: the same sprite with dark jagged lines on it
function crackOf(src, seed, n) {
  const p = new Pix(src.w, src.h); p.d.set(src.d);
  const r = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    let x = 12 + r() * (src.w - 24), y = 30 + r() * (src.h - 40);
    for (let j = 0; j < 9; j++) { const nx = x + (r() - 0.5) * 6, ny = y + 1 + r() * 4; const m = Math.max(Math.abs(nx - x), Math.abs(ny - y)); for (let k = 0; k <= m; k++) p.over(lerp(x, nx, k / m), lerp(y, ny, k / m), C.ink); x = nx; y = ny; }
  }
  return addSpr(p, src.ax, src.ay);
}

// ---- props, projectiles, particles, icons
function paintProps() {
  let p;
  // pine tree
  p = new Pix(15, 24);
  for (let t = 0; t < 4; t++) { const top = 1 + t * 4, w = 2 + t * 1.6; for (let y = 0; y < 7; y++) { const h = (y / 6) * w + 0.5; p.rect(Math.round(7 - h), top + y, Math.round(h * 2) + 1, 1, y > 4 ? C.pineD : C.pine); } for (let x = -w; x <= w; x += 3) p.px(7 + x, top + 6, C.snow); p.rect(7 - Math.round(w * 0.5), top + 1, Math.round(w), 1, C.snow); }
  p.rect(6, 21, 3, 3, C.woodD);
  SPR.pine = addSpr(p.outline(C.ink), 7, 23);
  // lamp post
  p = new Pix(7, 27); p.rect(3, 6, 1, 20, C.ink2); p.rect(2, 25, 3, 2, C.ink2); p.rect(1, 2, 5, 5, C.ink2); p.rect(2, 3, 3, 3, C.warm); p.px(3, 1, C.ink2); p.rect(1, 1, 5, 1, C.snow);
  for (let y = 9; y < 25; y++) if ((y >> 1) % 2) p.px(3, y, C.red);
  SPR.lamp = addSpr(p.outline(C.ink), 3, 26);
  // snow drift
  p = new Pix(30, 8); p.ell(15, 8, 15, 6, C.snowS); p.ell(14, 8.5, 13, 5, C.snow); p.px(10, 4, C.white); p.px(18, 5, C.white);
  SPR.drift = addSpr(p, 15, 7);
  // candy cane stuck in the snow
  p = new Pix(7, 16); for (let y = 3; y < 16; y++) { p.px(3, y, (y >> 1) % 2 ? C.red : C.snow); p.px(4, y, (y >> 1) % 2 ? C.redD : C.snowS); } p.px(3, 2, C.red); p.px(2, 1, C.snow); p.px(1, 1, C.red); p.px(0, 2, C.snow); p.px(0, 3, C.red); p.px(4, 2, C.snow);
  SPR.cane = addSpr(p.outline(C.ink), 3, 15);
  // presents in five wraps
  SPR.gifts = [[C.red, C.gold], [C.green, C.red], [C.ice2, C.white], [C.purpleL, C.gold], [C.gold, C.red]].map(([a, b], i) => {
    const w = i % 2 ? 7 : 6, h = i % 3 ? 6 : 7; p = new Pix(w + 2, h + 4);
    p.rect(1, 3, w, h, a); p.rect(1, 3, w, 1, b); p.rect(1 + (w >> 1), 3, 1, h, b); p.px(w >> 1, 2, b); p.px((w >> 1) + 2, 2, b); p.px(w >> 1, 1, b); p.px((w >> 1) + 2, 1, b);
    return addSpr(p.outline(C.ink), (w + 2) >> 1, h + 3);
  });
  // projectiles
  p = new Pix(5, 5); p.ell(2.5, 2.5, 1.8, 1.8, C.snowS); p.px(2, 2, C.white); p.px(3, 1, C.white); p.px(2, 1, C.white); SPR.snowball = addSpr(p.outline(C.ink), 2, 2);
  p = new Pix(8, 5); p.rect(1, 2, 5, 1, C.ice2); p.rect(2, 1, 3, 3, C.ice); p.px(6, 2, C.white); p.px(5, 2, C.white); SPR.shard = addSpr(p.outline(C.ink), 4, 2);
  p = new Pix(7, 7); p.ell(3.5, 3.5, 2.6, 2.6, C.snowS); p.ell(3.9, 3.1, 1.9, 1.9, C.white); SPR.cannon = addSpr(p.outline(C.ink), 3, 3);
  p = new Pix(7, 7); p.ell(3.5, 3.5, 2.6, 2.6, C.ice3); p.ell(3.9, 3.1, 1.9, 1.9, C.ice); p.px(4, 2, C.white); SPR.icecannon = addSpr(p.outline(C.ink), 3, 3);
  // shadow, pixel, spark, puff, star
  p = new Pix(16, 4); p.ell(8, 2, 8, 2, WHITE); SPR.shadow = addSpr(p, 8, 2);
  p = new Pix(1, 1); p.d[0] = WHITE; SPR.dot = addSpr(p, 0, 0); ATL.white = [SPR.dot.x, SPR.dot.y];
  p = new Pix(3, 3); p.px(1, 0, WHITE); p.px(0, 1, WHITE); p.px(1, 1, WHITE); p.px(2, 1, WHITE); p.px(1, 2, WHITE); SPR.plus = addSpr(p, 1, 1);
  for (const r of [2, 3, 4]) { p = new Pix(r * 2 + 2, r * 2 + 2); p.ell(r + 1, r + 1, r + 0.2, r + 0.2, WHITE); SPR['puff' + r] = addSpr(p, r + 1, r + 1); }
  p = new Pix(5, 5); for (const [x, y] of [[2, 0], [2, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [2, 3], [2, 4], [1, 1], [3, 1], [1, 3], [3, 3]]) p.px(x, y, (x === 2 || y === 2) ? WHITE : col('#ffffff', 0.55)); SPR.star = addSpr(p, 2, 2);
  // glows: banded radial falloff so light also reads as pixel art
  for (const [name, r] of [['glow8', 8], ['glow16', 16], ['glow32', 32]]) {
    p = new Pix(r * 2, r * 2);
    for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) { const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r; if (d < 1) { const a = Math.round(Math.pow(1 - d, 1.8) * 5) / 5; if (a > 0) p.px(x, y, col('#ffffff', a)); } }
    SPR[name] = addSpr(p, r, r);
  }
  // candy cane icon (HUD and pops) and snowflake icon
  p = new Pix(7, 9); for (let y = 3; y < 9; y++) { p.px(3, y, (y % 2) ? C.red : C.snow); p.px(4, y, (y % 2) ? C.redD : C.snowS); } p.px(3, 2, C.red); p.px(2, 1, C.snow); p.px(1, 1, C.red); p.px(1, 2, C.snow); p.px(4, 2, C.snow); p.px(3, 1, C.red);
  SPR.candy = addSpr(p.outline(C.ink), 3, 4);
  p = new Pix(9, 9); for (let a = 0; a < 6; a++) { const ca = Math.cos(a * PI / 3 + PI / 2), sa = Math.sin(a * PI / 3 + PI / 2); for (let r = 0; r <= 3.6; r += 0.5) p.px(4 + ca * r, 4 + sa * r, r > 3 ? C.cyan : C.white); } SPR.flake = addSpr(p, 4, 4);
}

// ---- the far world: mountain ridges and a pine forest, seamless every 320 px
function paintBackdrop() {
  const W = 320, wave = (x, k, ph) => Math.sin(TAU * k * x / W + ph);
  let p = new Pix(W, 64);
  for (let x = 0; x < W; x++) {
    const h = 26 + 11 * wave(x, 2, 0.4) + 7 * wave(x, 5, 1.7) + 3 * wave(x, 11, 0.2) + 1.5 * wave(x, 23, 2.1);
    for (let y = Math.round(h); y < 64; y++) p.px(x, y, (y - h) < 4 + 2 * wave(x, 7, 0) && h < 26 ? (y - h < 1.5 ? C.snow : C.snowD) : col('#25306a'));
  }
  SPR.mtnFar = addSpr(p, 0, 63);
  p = new Pix(W, 48);
  for (let x = 0; x < W; x++) {
    const h = 22 + 9 * wave(x, 3, 2.2) + 5 * wave(x, 7, 0.3) + 2 * wave(x, 17, 1.1);
    for (let y = Math.round(h); y < 48; y++) p.px(x, y, (y - h) < 2.5 && h < 20 ? col('#9aaee0') : ((x + y) % 9 === 0 && y - h > 4 ? col('#1f2a5c') : col('#1b2452')));
  }
  SPR.mtnNear = addSpr(p, 0, 47);
  p = new Pix(W, 34); const fr = mulberry32(5);
  for (let i = 0; i < 70; i++) {
    const x0 = Math.floor(fr() * W), h = 12 + fr() * 18, w = h * 0.32;
    for (let y = 0; y < h; y++) { const half = (y / h) * w + 0.4; for (let dx = -Math.round(half); dx <= Math.round(half); dx++) p.px((x0 + dx + W) % W, 34 - h + y, (y % 5 === 0 && dx === -Math.round(half)) ? col('#2a4a6a') : col('#132a3e')); }
    p.px(x0, 34 - h, col('#3a5a7a'));
  }
  SPR.forest = addSpr(p, 0, 33);
}

// ---- a 3x5 pixel font with a baked outline (pops: +11, SUPER!, CHARGE!)
const FONT = {
  '0': '###/#.#/#.#/#.#/###', '1': '.#./##./.#./.#./###', '2': '###/..#/###/#../###', '3': '###/..#/.##/..#/###', '4': '#.#/#.#/###/..#/..#', '5': '###/#../###/..#/###',
  '6': '###/#../###/#.#/###', '7': '###/..#/.#./.#./.#.', '8': '###/#.#/###/#.#/###', '9': '###/#.#/###/..#/###', '+': '.../.#./###/.#./...', '-': '.../.../###/.../...', '!': '.#./.#./.#./.../.#.',
  A: '.#./#.#/###/#.#/#.#', C: '.##/#../#../#../.##', E: '###/#../##./#../###', G: '.##/#../#.#/#.#/.##', H: '#.#/#.#/###/#.#/#.#', I: '###/.#./.#./.#./###', K: '#.#/##./#../##./#.#',
  L: '#../#../#../#../###', M: '#.#/###/###/#.#/#.#', N: '##./#.#/#.#/#.#/#.#', O: '.#./#.#/#.#/#.#/.#.', P: '##./#.#/##./#../#..', R: '##./#.#/##./#.#/#.#', S: '.##/#../.#./..#/##.',
  T: '###/.#./.#./.#./.#.', U: '#.#/#.#/#.#/#.#/###', W: '#.#/#.#/###/###/#.#', X: '#.#/#.#/.#./#.#/#.#', Y: '#.#/#.#/.#./.#./.#.', F: '###/#../##./#../#..', D: '##./#.#/#.#/#.#/##.', B: '##./#.#/##./#.#/##.', V: '#.#/#.#/#.#/#.#/.#.', ' ': '.../.../.../.../...',
};
const GLYPH = {};
function paintFont() {
  for (const ch in FONT) {
    const rows = FONT[ch].split('/'), p = new Pix(5, 7);
    rows.forEach((r, y) => { for (let x = 0; x < 3; x++) if (r[x] === '#') p.px(x + 1, y + 1, WHITE); });
    GLYPH[ch] = addSpr(p.outline(C.ink), 0, 0);
  }
}

// ---- workshop cannons, facing right: a candy-striped snowball cannon on a wooden mount / an ice crystal launcher
function paintCannon(team) {
  const p = new Pix(16, 12);
  if (!team) {
    p.rect(2, 7, 9, 3, C.woodD); p.rect(2, 7, 9, 1, C.wood);                      // mount
    p.ell(4.5, 10, 2.2, 2.2, C.ink2); p.px(4, 9, C.woodL); p.ell(9.5, 10, 2.2, 2.2, C.ink2); p.px(9, 9, C.woodL);  // wheels
    for (let x = 3; x < 14; x++) for (let y = 3; y < 7; y++) p.px(x, y, ((x + y) >> 1) % 2 ? C.red : C.snow);   // striped barrel
    p.rect(3, 6, 11, 1, C.redD); p.rect(13, 2, 2, 6, C.gold); p.px(14, 2, col('#fff2b0')); p.rect(1, 4, 2, 2, C.gold);
  } else {
    p.rect(2, 8, 10, 3, C.navy); p.rect(2, 8, 10, 1, C.purple);
    p.rect(3, 3, 10, 4, C.ice2); p.rect(3, 3, 10, 1, C.ice); p.rect(4, 6, 9, 1, C.ice3);
    p.px(13, 3, C.white); p.px(13, 4, C.cyan); p.px(13, 5, C.cyan); p.px(14, 4, C.white);
    for (const [x, h] of [[4, 2], [7, 3], [10, 2]]) for (let i = 1; i <= h; i++) p.px(x, 3 - i, i === h ? C.white : C.cyan);
    p.px(6, 9, C.cyan); p.px(9, 9, C.cyan);
  }
  return addSpr(p.outline(C.ink), 8, 5);
}
// ---- Santa: 32x34, boots on rows 31-32. A round red coat, a big beard, a drooping hat, and a sack he swings.
// walk: sack slung over his back. atk: 0 sack raised overhead, 1 slammed forward, 2 thumped on the ground.
function paintSanta(pose, f) {
  const p = new Pix(32, 34), walk = pose === 'walk', o = 3;
  const b = (walk ? (f % 2 ? -1 : 0) : 0) + o, X = 12 + (pose === 'atk' && f === 1 ? 1 : 0);
  const fur = C.snow, furS = C.snowS, mitt = C.coal;
  const sack = (cx, cy, rx, ry) => { p.ball(cx, cy, rx, ry, C.tan, C.tanD, col('#f2dcb0')); p.rect(cx - 1, cy - ry - 1, 3, 2, C.tanD); p.px(cx, cy - ry - 2, C.red); };
  if (walk) sack(X - 6, 13 + b, 4.6, 5.2);
  if (pose === 'atk' && f === 0) sack(X - 3, 1 + b, 4.4, 4);
  // legs and boots
  const L = walk ? [[-3, 3], [0, 0], [3, -3], [0, 0]][f] : [[-3, 3], [-4, 4], [-3, 3]][f];
  const leg = (hx, dx, c) => { const fx = X + dx; p.line(hx, 24 + b, fx, 27 + o, c, 2); p.rect(fx - 1, 28 + o, 4, 2, mitt); p.px(fx + 3, 29 + o, mitt); p.px(fx, 28 + o, C.ink2); };
  leg(X - 2, L[0], C.redD); leg(X + 1, L[1], C.red);
  // back arm
  if (walk) { p.line(X - 2, 15 + b, X - 5, 11 + b, C.redD, 2); p.rect(X - 6, 9 + b, 2, 2, mitt); }
  else if (f === 0) { p.line(X - 2, 15 + b, X - 3, 7 + b, C.redD, 2); }
  else { p.line(X - 2, 15 + b, X + 2, 19 + b, C.redD, 2); }
  // the round coat, belt and fur trim
  p.ell(X, 19 + b, 7.2, 6.6, C.redD); p.ell(X + 0.8, 18.4 + b, 6.4, 5.8, C.red); p.px(X + 4, 15 + b, C.redL); p.px(X + 5, 16 + b, C.redL);
  p.rect(X - 6, 24 + b, 13, 2, fur); p.rect(X - 6, 25 + b, 13, 1, furS);
  p.rect(X + 2, 14 + b, 2, 10, fur); p.rect(X + 2, 14 + b, 1, 10, furS);
  p.rect(X - 7, 20 + b, 15, 2, C.coal); p.rect(X + 1, 20 + b, 4, 2, C.gold); p.px(X + 2, 20 + b, C.coal); p.px(X + 3, 21 + b, C.goldD);
  // face, beard and moustache
  p.rect(X - 1, 8 + b, 6, 5, C.skin); p.rect(X - 1, 12 + b, 1, 1, C.skinS);
  p.px(X + 3, 9 + b, C.ink); p.px(X + 3, 10 + b, C.cheek); p.px(X + 5, 10 + b, C.cheek); p.px(X + 5, 9 + b, C.skin);
  p.rect(X - 2, 9 + b, 2, 4, fur);
  p.ell(X + 2, 14.2 + b, 4.4, 3.8, furS); p.ell(X + 2.5, 13.6 + b, 3.8, 3.1, fur);
  p.rect(X + 2, 11 + b, 5, 1, fur); p.px(X + 6, 12 + b, fur); p.px(X + 4, 12 + b, C.ink2);
  // the hat, drooping back, and a pompom that bounces
  p.rect(X - 2, 6 + b, 8, 2, fur); p.rect(X - 2, 7 + b, 8, 1, furS);
  p.rect(X - 1, 5 + b, 6, 1, C.red); p.rect(X - 2, 4 + b, 5, 1, C.red); p.rect(X - 4, 3 + b, 5, 1, C.red); p.rect(X - 5, 4 + b, 2, 1, C.redD);
  p.px(X + 3, 5 + b, C.redL); p.px(X - 1, 3 + b, C.redD);
  const pb = walk ? [0, 1, 0, 1][f] : 0; p.ball(X - 6, 5 + b + pb, 1.6, 1.6, fur, furS);
  // front arm (and the sack when he swings it)
  let hand;
  if (walk) hand = [[X + 5, 20], [X + 4, 21], [X + 3, 21], [X + 4, 21]][f];
  else hand = [[X + 1, 5], [X + 8, 15], [X + 7, 20]][f];
  hand = [hand[0], hand[1] + b];
  p.line(X + 1, 15 + b, hand[0], hand[1], C.red, 2);
  if (pose === 'atk' && f === 1) sack(X + 12, 17 + b, 4.8, 5);
  if (pose === 'atk' && f === 2) sack(X + 11, 25 + b, 5.6, 3.8);
  p.rect(hand[0] - 1, hand[1] - 1, 2, 1, fur); p.rect(hand[0], hand[1], 2, 2, mitt);
  return addSpr(p.outline(C.ink), 13, 33);
}
// ---- the sleigh that brings him: red sleigh piled with presents, gold runners, two reindeer at a flying gallop
function paintSleigh(f) {
  const p = new Pix(62, 22);
  // reindeer (drawn first so the reins sit on top)
  for (const [cx, lead] of [[36, false], [50, true]]) {
    const up = (f + (lead ? 1 : 0)) % 2;
    p.line(cx - 3, 12, cx - 6 - up * 2, 15 - up, C.woodD, 2); p.line(cx + 3, 12, cx + 6 + up, 15 - up * 2, C.woodD, 2);   // legs stretched out
    p.ell(cx, 10, 5.2, 2.6, C.woodD); p.ell(cx + 0.4, 9.6, 4.6, 2.1, C.wood); p.rect(cx - 2, 11, 4, 1, C.tan);
    p.rect(cx + 4, 6, 3, 3, C.wood); p.px(cx + 7, 7, lead ? C.red : C.woodD); p.px(cx + 5, 6, C.ink);
    p.line(cx + 4, 5, cx + 2, 2, C.tan); p.line(cx + 5, 5, cx + 6, 2, C.tan); p.px(cx + 1, 3, C.tan); p.px(cx + 7, 3, C.tan);
    p.px(cx - 5, 9, C.white); p.rect(cx - 1, 8, 1, 4, C.red); p.px(cx - 1, 10, C.gold);
  }
  p.line(21, 10, 49, 9, C.gold);
  // presents and a sack
  p.rect(7, 3, 5, 5, C.green); p.rect(9, 3, 1, 5, C.gold); p.rect(13, 4, 4, 4, C.ice2); p.rect(13, 5, 4, 1, C.white);
  p.ball(17.5, 5, 2.6, 3, C.tan, C.tanD);
  // the sleigh body, a curl at the front and gold runners
  p.rect(3, 4, 4, 10, C.red); p.rect(3, 4, 4, 1, C.gold);
  p.rect(4, 8, 17, 6, C.red); p.rect(4, 13, 17, 1, C.redD); p.rect(4, 8, 17, 1, C.gold);
  p.rect(20, 9, 3, 3, C.red); p.px(22, 9, C.gold); p.px(5, 10, C.redL); p.px(12, 10, C.gold); p.px(15, 10, C.gold);
  p.px(7, 15, C.goldD); p.px(17, 15, C.goldD); p.line(2, 16, 22, 16, C.gold); p.px(23, 15, C.gold); p.px(24, 14, C.gold); p.px(24, 13, C.goldD);
  return addSpr(p.outline(C.ink), 12, 11);
}
// the little shelf a cannon stands on, braced back toward the wall (drawn mirrored for Jack's fortress)
function paintLedge(team) {
  const p = new Pix(20, 9), top = team ? C.ice : C.snow, body = team ? C.ice2 : C.wood, dark = team ? C.ice3 : C.woodD;
  p.rect(1, 2, 18, 2, body); p.rect(1, 3, 18, 1, dark); p.rect(1, 1, 18, 1, top);
  for (let r = 0; r < 4; r++) p.rect(2, 4 + r, 8 - r * 2, 1, r === 3 ? dark : body);   // corbel tucked against the wall
  return addSpr(p.outline(C.ink), 10, 1);
}

function buildArt() {
  ATL.pix = new Pix(ATL.W, ATL.H);
  paintProps(); paintFont(); paintBackdrop();
  for (const team of [0, 1]) {
    SPR['elf' + team] = { walk: [0, 1, 2, 3].map(f => paintHumanoid(team, 'walk', f)), atk: [0, 1, 2].map(f => paintHumanoid(team, 'atk', f)) };
    const sn = { walk: [paintSnowman(team, 0, 'rest', 0), paintSnowman(team, 1, 'rest', 1), paintSnowman(team, -1, 'rest', 0), paintSnowman(team, 0, 'rest', 1)],
      atk: [paintSnowman(team, 0, 0, 0), paintSnowman(team, 1, 1, 1), paintSnowman(team, 0, 2, 0)] };
    SPR['snowman' + team] = sn;
    SPR['reindeer' + team] = { walk: [0, 1, 2, 3].map(f => paintDeer(team, f, 0)), atk: [paintDeer(team, 4, 1, -1), paintDeer(team, 0, 1, 2), paintDeer(team, 1, 0, 1)] };
  }
  SPR.santa0 = { walk: [0, 1, 2, 3].map(f => paintSanta('walk', f)), atk: [0, 1, 2].map(f => paintSanta('atk', f)) };
  SPR.sleigh = [paintSleigh(0), paintSleigh(1)];
  SPR.cannon0 = paintCannon(0); SPR.cannon1 = paintCannon(1); SPR.ledge0 = paintLedge(0); SPR.ledge1 = paintLedge(1);
  const ws = paintWorkshop(), fo = paintFortress();
  SPR.workshop = ws; ws.cracks = [crackOf(ws.s.pix, 3, 3), crackOf(ws.s.pix, 4, 7)];
  SPR.fortress = fo; fo.cracks = [crackOf(fo.s.pix, 5, 3), crackOf(fo.s.pix, 6, 7)];
}
// paint a sprite into a 2D canvas (the HUD buttons use the real unit art)
function sprToCanvas(s, cv, flip = false) {
  cv.width = s.w; cv.height = s.h;
  const g = cv.getContext('2d'), img = g.createImageData(s.w, s.h), u = new Uint32Array(img.data.buffer);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) u[y * s.w + x] = s.pix.d[y * s.w + (flip ? s.w - 1 - x : x)];
  g.putImageData(img, 0, 0);
}
