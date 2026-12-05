// =====================================================================================
//  Art: every character and prop, drawn from inked shapes in local units (map units,
//  feet at 0,0, up is -y). The caller translates to the screen and scales; facing flips x.
//  Rubber-hose rules (DESIGN.md, Style): thick boiling ink, pie-cut eyes, noodle limbs
//  with no elbows or knees, white gloves, big shoes, and everything bounces on the beat.
// =====================================================================================
const ANIM = { t: 0, ph: 0, n: 0, hop: 0, sq: 0 };
function beatSet(t, ph, n) { ANIM.t = t; ANIM.ph = ph; ANIM.n = n; ANIM.hop = Math.sin(PI * ph); ANIM.sq = Math.exp(-ph * 9); }

function glove(x, y, r = 4.4) { inkEllipse(x, y, r, r * .92, C.glove, R.ink * .85); line(x - r * .4, y - r * .1, x + r * .2, y - r * .5, R.ink * .5, C.ink); }
function shoe(x, y, rx, ry, c) { inkEllipse(x, y, rx, ry, c); ellipse(x - rx * .35, y - ry * .4, rx * .3, ry * .22, col('#ffffff', .35)); }
function windKey(x, y, rot, s = 1) {
  const w = Math.abs(Math.cos(rot)) * 6 * s + .8, side = Math.cos(rot) > 0 ? 1 : -1;
  line(x, y, x - 9 * s, y, 3.2 * s + R.ink * 2, C.ink); line(x, y, x - 9 * s, y, 3.2 * s, C.gold);
  inkEllipse(x - 12 * s - (side > 0 ? 0 : 1), y - 5 * s, w, 4.6 * s, C.gold, R.ink * .8);
  inkEllipse(x - 12 * s, y + 5 * s, w, 4.6 * s, C.gold, R.ink * .8);
}
function note(x, y, s, c = C.ink) {
  ellipse(x, y, 3.2 * s, 2.4 * s, c); line(x + 2.8 * s, y, x + 2.8 * s, y - 11 * s, 1.4 * s, c);
  line(x + 2.8 * s, y - 11 * s, x + 6.5 * s, y - 7 * s, 1.6 * s, c);
}
function grin(x, y, rx, ry, open = 0) {
  wedge(x, y - 1, rx + R.ink * 1.2, ry + R.ink * 1.2 + open, -.12, PI + .12, C.ink);
  wedge(x, y, rx, ry + open, 0, PI, open > 1 ? C.redDark : C.cream);
  if (open > 1) wedge(x, y + (ry + open) * .55, rx * .45, (ry + open) * .35, PI, TAU, C.red);
  line(x - rx, y, x + rx, y, R.ink * 1.1, C.ink);
}
function healthBar(y, frac) {
  inkRRect(-14, y, 28, 5.5, 2.5, C.cream, R.ink * .7);
  rrect(-13, y + 1, 26 * frac, 3.5, 1.7, frac > .4 ? C.green : C.red);
}

// ---- the coal imp: a lump of coal on noodle legs, horns, a wide grin, white gloves
function drawImp(e) {
  R.seed = e.id;
  const die = e.die > 0 ? Math.min(1, e.die / .2) : 0, r = e.run;
  const hop = Math.abs(Math.sin(r * PI)) * 3.5 + ANIM.hop * 3 + e.hop * 12;
  const sq = ANIM.sq * .1 + e.hit * .18, infl = 1 + die * .9;
  const st = Math.sin(r * PI), lift = Math.max(0, Math.cos(r * PI));
  const by = -27 - hop;
  // back arm and back leg
  const sw = Math.sin(r * PI) * 7;
  const carry = e.loot && e.loot.length > 0;
  if (carry) { noodle(-8, by - 4, -16, by - 14, -14, by - 30, -9, by - 38, 3.6, C.ink, 0); glove(-9, by - 38, 4); }
  else { noodle(-8, by - 1, -14, by + 4, -18 + sw * .5, by + 8, -17 + sw, by + 12, 3.6, C.ink, 0); glove(-17 + sw, by + 12, 4); }
  const fl = (sgn, ph) => { const fx = sgn * 3 + ph * 8, fy = -Math.max(0, -Math.sin(r * PI) * sgn) * 5;
    noodle(sgn * 4, by + 10, sgn * 4 - 4, by + 16, fx - 5, fy - 7, fx, fy - 2.5, 4, C.ink, 0); shoe(fx + 3, fy - 2.5, 7, 4, C.red); };
  fl(-1, -st); fl(1, st);
  // body
  gsave(); gtrans(0, by); gscale(infl * (1 + sq * .9), infl * (1 - sq));
  lumpy(0, 0, 15.5, 14.5, e.hit > .55 ? C.cream : C.coal, e.id, .16);
  if (e.hit <= .55) lumpy(-5, -5, 6, 3.6, C.coalHi, e.id + 3, .2, 0);
  // horns
  P[0] = -10; P[1] = -9; P[2] = -14; P[3] = -21; P[4] = -4; P[5] = -12.5; inkPoly(P, 3, C.brick, R.ink * .8);
  P[0] = 4; P[1] = -12.5; P[2] = 13; P[3] = -22; P[4] = 10.5; P[5] = -8.5; inkPoly(P, 3, C.brick, R.ink * .8);
  if (die > 0) { line(-8, -6, -2, 0, 2.4, C.cream); line(-8, 0, -2, -6, 2.4, C.cream); line(3, -6, 9, 0, 2.4, C.cream); line(3, 0, 9, -6, 2.4, C.cream); }
  else {
    const blink = (ANIM.t * 1.3 + e.id * .37) % 4 < .09 ? 1 : 0;
    pieEye(-4.5, -3, 4.3, 5.6, 1, 0, blink); pieEye(5.5, -3, 4.3, 5.6, 1, 0, blink);
    if (e.hit > .3) { inkEllipse(2.5, 6.5, 3, 3.6, C.redDark, R.ink * .8); }
    else grin(2, 5, 8.5, 4.2, ANIM.sq * 1.2);
  }
  grestore();
  // front arm, swinging against the front leg
  if (carry) { carryLoot(e, 0, by - 38); noodle(9, by - 4, 17, by - 14, 15, by - 30, 10, by - 38, 3.6, C.ink, 0); glove(10, by - 38, 4.4); }
  else { noodle(9, by - 1, 15, by + 3, 18 - sw * .5, by + 8, 17 - sw, by + 13, 3.6, C.ink, 0); glove(17 - sw, by + 13, 4.4); }
  // dizzy notes when the bell has slowed it
  if (e.slow > 0 && !die) for (let i = 0; i < 3; i++) { const a = ANIM.t * 5 + i * TAU / 3, x = Math.cos(a) * 15, y = by - 24 + Math.sin(a) * 4; if (i % 2) inkStar(x, y, 4.5, 2, 5, a, C.goldLight, R.ink * .6); else note(x, y + 3, 1.05, C.ink); }
  if (e.hp < e.max && !die) healthBar(by - 32 - (carry ? 26 + e.loot.length * 24 : 0), Math.max(0, e.hp / e.max));
}

// ---- towers. t: the tower; tFace: +1 faces right on screen; aimL: aim angle in local (flipped) space
function towerSquash(t) { const f = t.fire, sq = ANIM.sq * .07 + f * f * .14; gscale(1 + sq * .7, 1 - sq); return f; }

function drawNut(t, aimL) {
  const f = towerSquash(t), up = t.lv;
  gshear(f * .16);
  windKey(-14, -50, ANIM.t * 2 + f * 6);
  inkRRect(-11, -15, 9, 15, 3, C.ink); inkRRect(2, -15, 9, 15, 3, C.ink);
  line(-8, -12, -8, -5, 1.4, col('#ffffff', .3)); line(5, -12, 5, -5, 1.4, col('#ffffff', .3));
  inkRRect(-10, -35, 20, 22, 4, C.cream);
  // back arm
  noodle(-12, -59, -20, -52, -22, -42, -17, -36, 7, C.red); glove(-17, -35, 5);
  inkRRect(-14, -65, 28, 33, 7, C.red);
  rect(-13.5, -40, 27, 5, C.cream); inkRRect(-3.5, -41, 7, 7, 1.5, C.gold, R.ink * .6);
  for (const y of [-59, -52, -46]) inkEllipse(0, y, 2.1, 2.1, C.gold, R.ink * .5);
  line(-1, -64, -1, -42, R.ink * .9, C.redDark);
  if (up) { inkEllipse(-14, -62, 6, 3.6, C.gold); inkEllipse(14, -62, 6, 3.6, C.gold); for (let i = -2; i <= 2; i++) { line(-14 + i * 2.2, -59, -14 + i * 2.6, -54, 1.3, C.gold); line(14 + i * 2.2, -59, 14 + i * 2.6, -54, 1.3, C.gold); } }
  // front arm: a salute when it fires
  const sal = sstep(.2, 1, f);
  noodle(12, -59, 21, -54, lerp(22, 20, sal), lerp(-44, -74, sal), lerp(17, 12, sal), lerp(-37, -86, sal), 7, C.red); glove(lerp(17, 12, sal), lerp(-37, -86, sal), 5);
  // head and the nutcracker jaw
  const open = f * 9;
  rect(-8.5, -71, 17, open + 3, C.redDark);
  inkRRect(-11, -90, 22, 22, 5, C.skin);
  inkRRect(-9.5, -71 + open, 19, 9, 3.5, C.skin);
  ellipse(-7, -76, 2.6, 1.8, col(PAL.red, .35)); ellipse(7, -76, 2.6, 1.8, col(PAL.red, .35));
  lumpy(0, -73.5, 9.5, 3.4, C.cream, 77, .18, R.ink * .8);
  inkEllipse(1.5, -77.5, 2.8, 2.6, C.skin, R.ink * .7);
  pieEye(-4.6, -83, 3.2, 4.1, 1, 0); pieEye(4.8, -83, 3.2, 4.1, 1, 0);
  line(-8, -89, -2, -88, 1.8, C.ink); line(2, -88, 8, -89, 1.8, C.ink);
  // the shako
  P[0] = -12.5; P[1] = -89; P[2] = 12.5; P[3] = -89; P[4] = 14.5; P[5] = -114; P[6] = -14.5; P[7] = -114; inkPoly(P, 4, C.ink);
  rect(-12.5, -94, 25, 4.5, up ? C.gold : C.redDark);
  inkStar(0, -103, 5.2, 2.4, 5, 0, C.gold, R.ink * .6);
  if (up) { rect(-14.3, -114, 28.6, 3.5, C.gold); lumpy(0, -124, 6.5, 11, C.cream, 31, .2); lumpy(0, -131, 4.5, 5, C.red, 32, .2); }
  else lumpy(0, -120, 6, 8, C.red, 31, .2);
}

function drawGram(t, aimL) {
  const f = towerSquash(t), up = t.lv;
  noodle(-10, -17, -14, -10, -16, -6, -15, -3, 4, C.ink, 0); noodle(10, -17, 14, -10, 16, -6, 15, -3, 4, C.ink, 0);
  shoe(-13, -3, 8, 4.4, C.woodDark); shoe(17, -3, 8, 4.4, C.woodDark);
  // crank (the wind-up key of a gramophone)
  const ca = ANIM.t * 3 + f * 4; line(-22, -30, -29, -30, 3 + R.ink * 2, C.ink); line(-22, -30, -29, -30, 3, C.gold);
  const hx = -29 + Math.cos(ca) * 2, hy = -30 + Math.sin(ca) * 7; line(-29, -30, hx, hy, 2.6 + R.ink * 2, C.ink); line(-29, -30, hx, hy, 2.6, C.gold); inkEllipse(hx, hy, 3, 3, C.red, R.ink * .7);
  inkRRect(-22, -42, 44, 27, 5, C.wood);
  inkRRect(-17, -37, 34, 17, 3, C.woodDark, R.ink * .6);
  line(-20, -24, 20, -24, 1.6, C.gold);
  // the record, spinning
  inkEllipse(0, -44, 20, 6.2, C.ink, R.ink * .6);
  ellipse(0, -44, 5, 1.6, up ? C.gold : C.red);
  const ra = ANIM.t * 7; line(Math.cos(ra) * 7, -44 + Math.sin(ra) * 2.2, Math.cos(ra) * 17, -44 + Math.sin(ra) * 5.4, 1.4, col('#ffffff', .45));
  // horns: one, or two when upgraded (the back one shoots on alternate shots)
  const horn = (px, py, a, s, fire) => {
    noodle(px, -45, px - 2, -52, px + 2, py + 6, px, py, 6 * s, C.brass, R.ink * .9);
    gsave(); gtrans(px, py); grot(a); gscale(s * (1 + fire * .28), s * (1 - fire * .12));
    P[0] = 0; P[1] = -3.5; P[2] = 30; P[3] = -18; P[4] = 30; P[5] = 18; P[6] = 0; P[7] = 3.5; inkPoly(P, 4, C.brass);
    line(4, -2, 28, -14, 1.6, C.goldLight);
    inkEllipse(31, 0, 6, 19, C.brassDark);
    ellipse(32, 0, 3.6, 14.5, C.ink);
    pieEye(15, -6.5, 3.4, 4.4, 1, 0); pieEye(15, 5, 3.4, 4.4, 1, 0);
    grestore();
  };
  if (up) horn(-6, -60, aimL - .25, .78, t.twin ? f : 0);
  horn(7, -64, aimL, 1, up && t.twin ? 0 : f);
}

function drawMint(t, aimL) {
  const f = towerSquash(t), up = t.lv;
  noodle(-10, -12, -12, -8, -13, -5, -12, -3, 4, C.ink, 0); noodle(10, -12, 12, -8, 13, -5, 12, -3, 4, C.ink, 0);
  shoe(-11, -3, 8, 4.4, C.red); shoe(15, -3, 8, 4.4, C.red);
  windKey(-27, -36, ANIM.t * 2.2 + f * 5);
  const br = up ? 30 : 27, cy = -br - 6;
  // the tube: up and forward, recoiling into the hands
  gsave(); gtrans(4, cy - br + 4); grot(-PI / 2 + .42); gtrans(-f * 9, 0);
  inkRRect(-4, -8.5 * (up ? 1.15 : 1), 42, 17 * (up ? 1.15 : 1), 4, up ? C.gold : C.green);
  line(10, -7, 10, 7, 2, up ? C.brassDark : C.greenDark); line(20, -7, 20, 7, 2, up ? C.brassDark : C.greenDark);
  inkRRect(36, -11 * (up ? 1.15 : 1), 8, 22 * (up ? 1.15 : 1), 3, up ? C.red : C.gold);
  grestore();
  // the peppermint body, turning slowly, a face on its middle
  inkEllipse(0, cy, br, br, C.cream);
  const sp = ANIM.t * .8;
  for (let i = 0; i < 6; i++) { const a = sp + i * TAU / 6; wedge(0, cy, br - .5, br - .5, a, a + TAU / 14, C.red); }
  if (up) ring(0, cy, br + 1, 3, C.gold);
  inkEllipse(0, cy, 13, 13, C.cream, R.ink * .7);
  pieEye(-4.6, cy - 3, 3.2, 4.2, 1, 0); pieEye(4.8, cy - 3, 3.2, 4.2, 1, 0);
  grin(1, cy + 4, 6, 3, f * 3);
  // arms up to the tube
  noodle(-br + 3, cy - 4, -br - 6, cy - 22, -12, cy - br - 6, -4, cy - br + 2, 5, C.red); glove(-4, cy - br + 2, 4.6);
  noodle(br - 3, cy - 4, br + 6, cy - 20, 18, cy - br - 2, 10, cy - br - 4, 5, C.red); glove(10, cy - br - 4, 4.6);
}

function drawBell(t, aimL) {
  const f = towerSquash(t), up = t.lv;
  shoe(-23, -3, 8, 4.4, C.woodDark); shoe(25, -3, 8, 4.4, C.woodDark);
  inkRRect(-26, -94, 8, 92, 2.5, C.wood); inkRRect(18, -94, 8, 92, 2.5, C.wood);
  inkRRect(-28, -98, 56, 8, 2, C.woodDark);
  windKey(-26, -50, ANIM.t * 2 + f * 5, .9);
  // the roof with its snow
  P[0] = -38; P[1] = -95; P[2] = 38; P[3] = -95; P[4] = 0; P[5] = -130; inkPoly(P, 3, C.red);
  P[0] = -24; P[1] = -108; P[2] = 0; P[3] = -130; P[4] = 24; P[5] = -108; P[6] = 10; P[7] = -104; P[8] = -10; P[9] = -104; inkPoly(P, 5, C.cream, R.ink * .8);
  if (up) { inkEllipse(-5, -126, 5, 3, C.green, R.ink * .6); inkEllipse(5, -126, 5, 3, C.green, R.ink * .6); inkEllipse(0, -129, 2.6, 2.6, C.red, R.ink * .6); }
  const sw = t.swing * Math.sin(ANIM.t * 15) * .55;
  const bell = (x, y, s, a) => {
    gsave(); gtrans(x, y); grot(a); gscale(s);
    line(0, -4, 0, 2, 3, C.ink);
    P[0] = -6; P[1] = 0; P[2] = 6; P[3] = 0; P[4] = 13; P[5] = 10; P[6] = 17; P[7] = 30; P[8] = 22; P[9] = 38; P[10] = -22; P[11] = 38; P[12] = -17; P[13] = 30; P[14] = -13; P[15] = 10;
    inkPoly(P, 8, C.gold);
    line(-10, 9, -14, 30, 2, C.goldLight);
    inkEllipse(0, 38, 23, 5.5, C.brassDark);
    ellipse(0, 38.6, 18, 3.6, C.ink);
    inkEllipse(Math.sin(a * 3) * 6, 42 + t.swing * 3, 4.6, 4.6, C.red, R.ink * .7);
    pieEye(-6.5, 19, 3.3, 4.3, 1, 0); pieEye(6.5, 19, 3.3, 4.3, 1, 0);
    ellipse(-11, 25, 2.6, 1.6, col(PAL.red, .4)); ellipse(11, 25, 2.6, 1.6, col(PAL.red, .4));
    grestore();
  };
  if (up) { bell(-15, -88, .5, -sw * 1.3); bell(15, -88, .5, sw * 1.3); }
  bell(0, -90, up ? 1.05 : 1, sw);
}

const DRAW_TOWER = { nut: drawNut, gram: drawGram, mint: drawMint, bell: drawBell };

// ---- the build pad: a toy drum top with a gold rim; an empty one shows a gold plus that bounces
function drawPad(hot, empty, sel) {
  inkEllipse(0, 7, 43, 22, C.woodDark);
  rect(-43, 0, 86, 7, C.woodDark);
  inkEllipse(0, 0, 43, 22, C.wood);
  gsave(); gscale(1, .52); ring(0, 0, 37.5, 4.5, C.gold); if (sel) ring(0, 0, 49, 6, C.goldLight); grestore();
  ellipse(0, -1, 33, 16, C.snowShade);
  ellipse(-8, -4, 16, 6, C.snow);
  if (empty) {
    const b = 1 + ANIM.sq * .2 + (hot ? .15 : 0);
    gsave(); gscale(b, b * .55);
    inkRRect(-3.5, -12, 7, 24, 2, hot || sel ? C.goldLight : C.gold, R.ink * .8); inkRRect(-12, -3.5, 24, 7, 2, hot || sel ? C.goldLight : C.gold, R.ink * .8);
    rect(-2.5, -11, 5, 22, hot || sel ? C.goldLight : C.gold);
    grestore();
  }
}

// ---- shots
function drawShot(s) {
  if (s.kind === 'walnut') { grot(s.rot); inkEllipse(0, 0, 6.5, 5.6, C.wood); line(-5, 0, 5, 0, 1.4, C.woodDark); }
  else if (s.kind === 'snow') { inkEllipse(0, 0, 5.4, 5.4, C.snow, R.ink * .8); ellipse(-1.5, -1.5, 2, 1.6, C.white); }
  else { grot(s.rot); inkEllipse(0, 0, 9, 9, C.cream); for (let i = 0; i < 4; i++) wedge(0, 0, 8.5, 8.5, i * PI / 2, i * PI / 2 + PI / 4, C.red); }
}

// ---- scenery props
const HOUSE = [
  { wall: col('#b5473a'), roof: col('#2f5a3a'), trim: C.cream },
  { wall: col('#3d6b50'), roof: col('#8e2c22'), trim: C.cream },
  { wall: col('#e5d2a8'), roof: col('#a5402f'), trim: col('#7a4a2a') },
];
function drawHouse(p) {
  R.seed = p.seed; const h = HOUSE[p.k], sq = ANIM.sq * .03;
  gscale(1 + sq, 1 - sq);
  inkRRect(-50, -66, 100, 66, 3, h.wall);
  // the chimney and its smoke puffs (they bob up, on the beat)
  inkRRect(18, -112, 16, 34, 2, C.brick);
  for (let i = 0; i < 3; i++) { const k = (ANIM.t * .35 + i / 3 + p.seed * .13) % 1; lumpy(26 + k * 10 + Math.sin(k * 6 + i) * 4, -118 - k * 50, 5 + k * 6, 4 + k * 5, col(PAL.cream, .85 * (1 - k)), p.seed + i, .2, 0); }
  P[0] = -60; P[1] = -62; P[2] = 60; P[3] = -62; P[4] = 0; P[5] = -122; inkPoly(P, 3, h.roof);
  lumpy(0, -96, 34, 13, C.snow, p.seed, .12, R.ink * .8);
  lumpy(-44, -64, 18, 6, C.snow, p.seed + 1, .2, R.ink * .7); lumpy(44, -64, 18, 6, C.snow, p.seed + 2, .2, R.ink * .7);
  // windows lit gold, a door with a wreath
  for (const wx of [-30, 24]) { inkRRect(wx - 10, -50, 20, 20, 2, C.window); line(wx, -50, wx, -30, 1.6, C.ink); line(wx - 10, -40, wx + 10, -40, 1.6, C.ink); }
  inkRRect(-8, -38, 16, 38, 7, C.woodDark); ring(0, -26, 4.5, 2.6, C.green); inkEllipse(0, -21.5, 1.8, 1.8, C.red, R.ink * .5);
  lumpy(0, 2, 52, 6, C.snow, p.seed + 4, .15, 0);
}
function drawPine(p) {
  R.seed = p.seed; const s = p.s, sw = Math.sin(ANIM.t * 1.3 + p.seed) * .03 + ANIM.sq * .05;
  gscale(s, s); gshear(sw);
  inkRRect(-5, -14, 10, 15, 2, C.woodDark);
  const tier = (y, w, h) => { P[0] = -w; P[1] = y; P[2] = w; P[3] = y; P[4] = 0; P[5] = y - h; inkPoly(P, 3, C.pine); P[0] = -w * .55; P[1] = y - h * .45; P[2] = 0; P[3] = y - h; P[4] = w * .55; P[5] = y - h * .45; poly(P, 3, C.snow); };
  tier(-10, 26, 30); tier(-28, 21, 28); tier(-45, 15, 25);
}
function drawLamp(p) {
  R.seed = p.seed;
  inkRRect(-2.5, -58, 5, 58, 2, C.ink); inkEllipse(0, -1, 7, 3, C.ink);
  inkRRect(-8, -76, 16, 18, 3, C.window); line(-8, -67, 8, -67, 1.4, C.ink);
  P[0] = -11; P[1] = -76; P[2] = 11; P[3] = -76; P[4] = 0; P[5] = -86; inkPoly(P, 3, C.ink);
  ellipse(0, -67, 26, 26, glow(PAL.window, .25), 0);
  // a little holly bow on the post
  inkEllipse(-3, -48, 3, 2.2, C.red, R.ink * .5); inkEllipse(3, -48, 3, 2.2, C.red, R.ink * .5);
}
// the town tree: four tiers, unlit garlands and bulbs, a dull star; presents beneath (stolen in milestone 2)
const TREE_BULBS = (() => { const r = new RNG(77), out = []; for (let i = 0; i < 30; i++) { const y = r.range(-235, -50), w = (y + 260) / 260 * 70; out.push([r.range(-w * .8, w * .8), y, i % 4]); } return out; })();
const BULB = ['#e0453a', '#3fa35c', '#e6b43a', '#4f79c9'];
function drawTree(lit = 0, twinkle = false) {
  const sq = ANIM.sq * .03; gscale(1 + sq, 1 - sq);
  inkRRect(-10, -40, 20, 40, 3, C.woodDark);
  const tier = (y, w, h, seed) => { P[0] = -w; P[1] = y; P[2] = -w * .5; P[3] = y + 7; P[4] = 0; P[5] = y + 3; P[6] = w * .5; P[7] = y + 7; P[8] = w; P[9] = y; P[10] = 0; P[11] = y - h; inkPoly(P, 6, C.pine); };
  tier(-30, 82, 80, 1); tier(-88, 68, 72, 2); tier(-142, 52, 66, 3); tier(-192, 38, 62, 4);
  // garlands
  for (let g = 0; g < 4; g++) { const y0 = -60 - g * 52, w = 70 - g * 14; bez(-w, y0, -w * .3, y0 + 18, w * .3, y0 - 6, w * .9, y0 - 26, 10); stroke(P, 10, 2.6, C.gold); }
  for (let i = 0; i < TREE_BULBS.length; i++) { const [x, y, c] = TREE_BULBS[i], on = lit > (-y - 40) / 200, tw = twinkle ? .55 + .45 * Math.sin(ANIM.t * 3 + i * 1.7) : 1;
    inkEllipse(x, y, 3.6, 3.6, on ? col(BULB[c]) : mixCol(BULB[c], PAL.ink, .6), R.ink * .6); if (on) ellipse(x, y, 13, 13, glow(BULB[c], .5 * tw), 0); }
  if (lit >= 1) { ellipse(0, -258, 46, 46, glow(PAL.goldLight, .35 + .1 * Math.sin(ANIM.t * 4)), 0); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + ANIM.t * .4; line(Math.cos(a) * 20, -258 + Math.sin(a) * 20, Math.cos(a) * 34, -258 + Math.sin(a) * 34, 2.4, glow(PAL.goldLight, .5)); } }
  inkStar(0, -258, 15, 6.5, 5, 0, lit >= 1 ? C.goldLight : mixCol(PAL.gold, PAL.ink, .35));
}
// the presents: a fixed pile of eight boxes; each has its own colours wherever it goes
const BOXES = [[-46, 6, 26, 20, '#c43a2c', '#e2a82f'], [-14, 12, 22, 18, '#2f7448', '#fbf2de'], [16, 8, 28, 24, '#e2a82f', '#c43a2c'], [46, 4, 20, 16, '#fbf2de', '#2f7448'],
  [-34, 26, 20, 16, '#4f79c9', '#fbf2de'], [0, 30, 24, 18, '#c43a2c', '#fbf2de'], [32, 26, 22, 18, '#2f7448', '#e2a82f'], [60, 22, 18, 14, '#e2a82f', '#2f7448']].map(b => [b[0], b[1], b[2], b[3], col(b[4]), col(b[5])]);
// one box with its bottom centre at x, y
function presentBox(i, x, y, s = 1) {
  const [, , w0, h0, c1, c2] = BOXES[i % BOXES.length], w = w0 * s, h = h0 * s;
  inkRRect(x - w / 2, y - h, w, h, 2, c1); rect(x - 2 * s, y - h, 4 * s, h, c2); rect(x - w / 2, y - h * .55, w, 3.5 * s, c2);
  inkEllipse(x - 4 * s, y - h - 2 * s, 4 * s, 2.6 * s, c2, R.ink * .6); inkEllipse(x + 4 * s, y - h - 2 * s, 4 * s, 2.6 * s, c2, R.ink * .6);
}
// the pile: home[i] says whether box i is under the tree
function drawPresents(home) {
  for (let i = 0; i < BOXES.length; i++) {
    if (Array.isArray(home) ? home[i] !== 'pile' && home[i] !== true : i >= home) continue;
    const b = Math.sin(ANIM.t * 6 + i) * .5; presentBox(i, BOXES[i][0], BOXES[i][1] + b);
  }
}
// what a thief holds over its head: its loot, stacked, wobbling
function carryLoot(e, x, y) {
  let yy = y - ANIM.hop * 3; for (let k = 0; k < e.loot.length; k++) { const i = e.loot[k], wob = Math.sin(ANIM.t * 9 + k) * 2, h = BOXES[i][3] * 1.15;
    ellipse(x + wob, yy - h * .5 + 4, h * 1.05, h * .95, glow(PAL.cream, .28), 0); presentBox(i, x + wob, yy + 4, 1.15); yy -= h + 2; }
}

// ---- the snowman brute: three snowballs, stick arms, a top hat, a scowl; tough and slow
function drawBrute(e) {
  R.seed = e.id;
  const die = e.die > 0 ? Math.min(1, e.die / .2) : 0, r = e.run, carry = e.loot.length > 0;
  const st = Math.sin(r * PI), hop = Math.abs(st) * 3 + ANIM.hop * 3 + e.hop * 8, sq = ANIM.sq * .08 + e.hit * .15, infl = 1 + die * .6;
  const body = e.hit > .55 ? C.white : C.snow;
  // feet, plodding
  for (const sg of [-1, 1]) { const ph = st * sg, fx = sg * 9 + ph * 7, fy = -Math.max(0, ph) * 5;
    noodle(sg * 7, -16 - hop * .3, sg * 8, -10, fx, fy - 6, fx, fy - 3, 5, C.ink, 0); shoe(fx + 2, fy - 2.5, 9, 5, C.ink); }
  gsave(); gtrans(0, -hop); gscale(infl * (1 + sq * .8), infl * (1 - sq));
  lumpy(0, -26, 26, 22, body, e.id, .08);
  const arm = (sg) => {
    if (carry) { const wb = Math.sin(ANIM.t * 7 + (sg > 0 ? 0 : 1.7)) * 2.5; noodle(sg * 18, -64, sg * 40, -84, sg * 36, -120 + wb, sg * 13, -130 + wb, 4, C.woodDark); glove(sg * 13, -130 + wb, 6); return; }
    const sw = Math.sin(r * PI + (sg > 0 ? 0 : PI)) * 6;
    noodle(sg * 18, -64, sg * 32, -70, sg * 40, -60 + sw, sg * 42, -48 + sw, 4, C.woodDark); glove(sg * 42, -48 + sw, 6);
  };
  arm(-1);
  lumpy(0, -60, 22, 18, body, e.id + 1, .08);
  for (const y of [-55, -45, -32]) inkEllipse(0, y, 2.6, 2.6, C.coal, R.ink * .5);
  lumpy(0, -88, 15, 13, body, e.id + 2, .08);
  if (die > 0) { line(-9, -94, -2, -87, 2.4, C.ink); line(-9, -87, -2, -94, 2.4, C.ink); line(3, -94, 10, -87, 2.4, C.ink); line(3, -87, 10, -94, 2.4, C.ink); }
  else {
    const blink = (ANIM.t * 1.1 + e.id * .41) % 4 < .09 ? 1 : 0;
    pieEye(-5, -91, 3.4, 4.2, 1, 0, blink); pieEye(6, -91, 3.4, 4.2, 1, 0, blink);
    line(-10, -98, -1, -95, 2.4, C.ink); line(2, -95, 11, -98, 2.4, C.ink);
    if (e.hit > .3) inkEllipse(2, -80, 3, 3.4, C.redDark, R.ink * .7);
    else { P[0] = -6; P[1] = -79; P[2] = 0; P[3] = -81; P[4] = 7; P[5] = -79; stroke(P, 3, 1.8, C.ink); }
  }
  P[0] = 0; P[1] = -88; P[2] = 14; P[3] = -85; P[4] = 0; P[5] = -84; inkPoly(P, 3, col('#e07a2a'), R.ink * .7);
  inkRRect(-12, -118, 24, 20, 2, C.ink); inkRRect(-17, -101, 34, 4, 2, C.ink); rect(-12, -106, 24, 4, C.red);
  arm(1);
  if (carry) carryLoot(e, 0, -130);
  grestore();
  if (e.hp < e.max && !die) { gsave(); gtrans(0, -hop); healthBar(carry ? -152 - e.loot.length * 24 : -132, Math.max(0, e.hp / e.max)); grestore(); }
  if (e.slow > 0 && !die) dizzy(-hop - 128);
}
// ---- the snowball: what a brute splits into; rolls along with a little face
function drawBall(e) {
  R.seed = e.id;
  const die = e.die > 0 ? Math.min(1, e.die / .2) : 0, infl = 1 + die * .8, rr = 13 * infl;
  const hop = Math.abs(Math.sin(e.run * 2.2)) * 1.5 + e.hop * 10, sq = ANIM.sq * .1 + e.hit * .2;
  gsave(); gtrans(0, -rr - hop); gscale(1 + sq * .6, 1 - sq);
  inkEllipse(0, 0, rr, rr, e.hit > .55 ? C.white : C.snow);
  const a = e.run * 1.6; for (let k = 0; k < 2; k++) { const aa = a + k * PI; line(Math.cos(aa) * rr * .2, Math.sin(aa) * rr * .2, Math.cos(aa + .5) * rr * .8, Math.sin(aa + .5) * rr * .8, 1.6, C.snowShade); }
  if (die > 0) { line(-6, -5, -1, 0, 2, C.ink); line(-6, 0, -1, -5, 2, C.ink); line(2, -5, 7, 0, 2, C.ink); line(2, 0, 7, -5, 2, C.ink); }
  else { pieEye(-1, -3, 3, 3.8, 1, 0); pieEye(6, -3, 3, 3.8, 1, 0); if (e.hit > .3) inkEllipse(3, 5, 2.2, 2.6, C.redDark, R.ink * .6); else grin(3, 4, 4.5, 2.4); }
  grestore();
  if (e.loot.length) carryLoot(e, 0, -rr * 2 - hop - 1);
  if (e.hp < e.max && !die) healthBar(-rr * 2 - hop - 14 - e.loot.length * 24, Math.max(0, e.hp / e.max));
  if (e.slow > 0 && !die) dizzy(-hop - 40);
}
// ---- the gift-bag goblin: small and green with a sack; grabs two presents and sprints off
function drawGoblin(e) {
  R.seed = e.id;
  const die = e.die > 0 ? Math.min(1, e.die / .2) : 0, r = e.run, carry = e.loot.length > 0;
  const st = Math.sin(r * PI), hop = Math.abs(st) * 4 + ANIM.hop * 3 + e.hop * 12, sq = ANIM.sq * .1 + e.hit * .18, infl = 1 + die * .8;
  const skin = e.hit > .55 ? C.cream : C.green;
  for (const sg of [-1, 1]) { const ph = st * sg, fx = sg * 3 + ph * 9, fy = -Math.max(0, ph) * 6;
    noodle(sg * 4, -16, sg * 4 - 3, -10, fx - 4, fy - 6, fx, fy - 2.5, 3.6, C.ink, 0); shoe(fx + 3, fy - 2.5, 7, 4, C.red); }
  gsave(); gtrans(0, -hop); gshear(carry ? -.18 : -.06); gscale(infl * (1 + sq * .8), infl * (1 - sq));
  // the sack on its back, fatter with loot in it
  const sk = carry ? 1.3 : 1;
  lumpy(-16, -34, 15 * sk, 17 * sk, col('#b89a6a'), e.id, .1);
  if (carry) { for (let k = 0; k < e.loot.length; k++) { ellipse(-20 + k * 12, -46 * sk - 6 - k * 4, 13, 12, glow(PAL.cream, .25), 0); presentBox(e.loot[k], -20 + k * 12, -46 * sk + 6 - k * 4, .95); } line(-28, -50 * sk + 2, -6, -50 * sk + 2, 2.2, C.ink); }
  else line(-20, -50, -12, -48, 2, C.ink);
  inkEllipse(2, -26, 11, 12, skin);
  P[0] = -6; P[1] = -44; P[2] = -20; P[3] = -52; P[4] = -7; P[5] = -38; inkPoly(P, 3, skin, R.ink * .8); P[0] = 10; P[1] = -44; P[2] = 24; P[3] = -52; P[4] = 11; P[5] = -38; inkPoly(P, 3, skin, R.ink * .8);
  inkEllipse(2, -42, 11, 10, skin);
  if (die > 0) { line(-5, -47, 0, -42, 2, C.ink); line(-5, -42, 0, -47, 2, C.ink); line(4, -47, 9, -42, 2, C.ink); line(4, -42, 9, -47, 2, C.ink); }
  else { const blink = (ANIM.t * 1.4 + e.id * .3) % 4 < .09 ? 1 : 0; pieEye(-2, -44, 3, 3.8, 1, 0, blink); pieEye(6, -44, 3, 3.8, 1, 0, blink);
    if (e.hit > .3) inkEllipse(3, -36, 2.4, 2.8, C.redDark, R.ink * .6); else grin(3, -37, 5, 2.5, carry ? 2 : ANIM.sq); }
  P[0] = -6; P[1] = -50; P[2] = 12; P[3] = -50; P[4] = 2; P[5] = -66; inkPoly(P, 3, C.red, R.ink * .8); inkEllipse(2 - Math.sin(ANIM.t * 6) * 2, -66, 3, 3, C.cream, R.ink * .6);
  const sw = st * 6;
  noodle(-6, -28, -12, -32, -14, -40, -14, -44, 3.4, skin); glove(-14, -44, 4);
  noodle(10, -28, 16, -26 + sw * .3, 18, -20 + sw, 16, -16 + sw, 3.4, skin); glove(16, -16 + sw, 4);
  grestore();
  if (e.hp < e.max && !die) healthBar(-hop - 80, Math.max(0, e.hp / e.max));
  if (e.slow > 0 && !die) dizzy(-hop - 76);
}
// ---- the Krampus parade float: a giant grinning coal head with horns on a wheeled float, bunting and gold
function drawFloat(e) {
  R.seed = e.id;
  const die = e.die > 0 ? Math.min(1, e.die / .2) : 0, infl = 1 + die * .5, r = e.run;
  const bob = ANIM.hop * 5 + e.hop * 6, sq = ANIM.sq * .06 + e.hit * .1, flash = e.hit > .6;
  gscale(.82);
  // wheels with turning spokes
  for (const x of [-66, 66]) {
    inkEllipse(x, -17, 17, 17, C.red);
    for (let k = 0; k < 3; k++) { const a = r * 1.3 + k * PI / 3; line(x - Math.cos(a) * 13, -17 - Math.sin(a) * 13, x + Math.cos(a) * 13, -17 + Math.sin(a) * 13, 2.2, C.redDark); }
    inkEllipse(x, -17, 5, 5, C.gold, R.ink * .6);
  }
  // the deck: green with gold scallops and red and cream bunting
  gsave(); gtrans(0, -bob * .3);
  inkRRect(-96, -50, 192, 30, 6, C.green);
  for (let i = 0; i < 8; i++) { const x = -84 + i * 24; P[0] = x - 10; P[1] = -22; P[2] = x + 10; P[3] = -22; P[4] = x; P[5] = -8; inkPoly(P, 3, i % 2 ? C.cream : C.red, R.ink * .6); }
  for (let i = 0; i < 8; i++) inkEllipse(-84 + i * 24, -50, 9, 6, C.gold, R.ink * .6);
  // loot rides on the deck either side of the head
  for (let k = 0; k < e.loot.length; k++) presentBox(e.loot[k], (k % 2 ? 1 : -1) * (70 - Math.floor(k / 2) * 2), -54 - Math.floor(k / 2) * 18, .9);
  grestore();
  // the head
  gsave(); gtrans(0, -112 - bob); gscale(infl * (1 + sq), infl * (1 - sq));
  P[0] = -40; P[1] = -38; P[2] = -80; P[3] = -96 + Math.sin(ANIM.t * 3) * 3; P[4] = -20; P[5] = -52; inkPoly(P, 3, C.woodDark);
  P[0] = 40; P[1] = -38; P[2] = 80; P[3] = -96 - Math.sin(ANIM.t * 3) * 3; P[4] = 20; P[5] = -52; inkPoly(P, 3, C.woodDark);
  // noodle arms with white gloves, waving on the beat (shaking fists when hit)
  for (const sg of [-1, 1]) { const w = Math.sin(ANIM.t * 6 + (sg > 0 ? 0 : 2)) * 8 - e.hit * 10; noodle(sg * 58, 10, sg * 86, 0, sg * 92, -30 + w, sg * 84, -46 + w, 6, C.coal); glove(sg * 84, -48 + w, 9); }
  lumpy(0, 0, 66, 60, flash ? mixCol(PAL.coal, PAL.cream, .6) : C.coal, e.id, .08);
  if (!flash) { lumpy(-24, -26, 20, 10, C.coalHi, e.id + 5, .2, 0); lumpy(30, 30, 10, 6, C.coalHi, e.id + 6, .2, 0); }
  if (die > 0) { for (const x of [-20, 20]) { line(x - 9, -21, x + 9, -5, 4, C.cream); line(x - 9, -5, x + 9, -21, 4, C.cream); } }
  else {
    const blink = (ANIM.t * .9 + .3) % 5 < .1 ? 1 : 0;
    pieEye(-20, -14, 10, 13, 1, .2, blink); pieEye(20, -14, 10, 13, 1, .2, blink);
    line(-34, -34, -10, -26, 4, C.ink); line(10, -26, 34, -34, 4, C.ink);
    const open = e.mouth * 16 + ANIM.sq * 3 + (e.hit > .3 ? 6 : 0);
    grin(0, 18, 38, 14, open);
    if (open < 8) { P[0] = -6; P[1] = 24; P[2] = 6; P[3] = 24; P[4] = 0; P[5] = 52; inkPoly(P, 3, C.red, R.ink); }
  }
  grestore();
  if (e.slow > 0 && !die) dizzy(-bob - 196);
}
// circling stars and notes over anything the bell has slowed
function dizzy(y) { for (let i = 0; i < 3; i++) { const a = ANIM.t * 5 + i * TAU / 3, x = Math.cos(a) * 15, yy = y + Math.sin(a) * 4; if (i % 2) inkStar(x, yy, 4.5, 2, 5, a, C.goldLight, R.ink * .6); else note(x, yy + 3, 1.05, C.ink); } }
const DRAW_ENEMY = { imp: drawImp, brute: drawBrute, ball: drawBall, goblin: drawGoblin, float: drawFloat };
// the clock tower: brick, a big cream face; hours ticks toward midnight (11 o'clock in the toy)
function drawClock(hour = 11, min = 0) {
  const sq = ANIM.sq * .025; gscale(1 + sq, 1 - sq);
  inkRRect(-30, -170, 60, 170, 3, C.brick);
  for (let y = -150; y < 0; y += 22) line(-30, y, 30, y, 1.2, col(PAL.ink, .25));
  inkRRect(-12, -40, 24, 40, 10, C.woodDark);
  P[0] = -40; P[1] = -168; P[2] = 40; P[3] = -168; P[4] = 0; P[5] = -232; inkPoly(P, 3, C.green);
  lumpy(0, -195, 22, 9, C.snow, 9, .15, R.ink * .8);
  inkEllipse(0, -118, 25, 25, C.cream);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; line(Math.sin(a) * 19, -118 - Math.cos(a) * 19, Math.sin(a) * 22, -118 - Math.cos(a) * 22, i % 3 ? 1.4 : 2.6, C.ink); }
  const ha = (hour % 12 + min / 60) / 12 * TAU, ma = min / 60 * TAU;
  line(0, -118, Math.sin(ha) * 12, -118 - Math.cos(ha) * 12, 3.2, C.ink); line(0, -118, Math.sin(ma) * 18, -118 - Math.cos(ma) * 18, 2, C.ink);
  inkEllipse(0, -118, 2.6, 2.6, C.gold, R.ink * .5);
}
// a candy cane (HUD flights, splats): a hook, red with cream stripes
const CANE_PTS = new Float32Array(20);
function candyCane(s) {
  bez(0, 14 * s, 0, -2 * s, 0, -10 * s, 6 * s, -10 * s, 8); P[16] = 11 * s; P[17] = -8 * s; P[18] = 11 * s; P[19] = -3 * s;
  stroke(P, 10, 5.4 * s + R.ink * 2, C.ink); stroke(P, 10, 5.4 * s, C.cream);
  const q = CANE_PTS; for (let i = 0; i < 20; i++) q[i] = P[i];
  for (let i = 0; i < 9; i += 2) line(q[i * 2] - 2.4 * s, q[i * 2 + 1] + 1.5 * s, q[i * 2] + 2.4 * s, q[i * 2 + 1] - 1.5 * s, 2.2 * s, C.red);
}
