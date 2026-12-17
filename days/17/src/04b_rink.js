// =====================================================================================
//  The rink's art, 16x16 game pixels a cell, seen from above and a little in front: ice (four
//  variants with faint grid lines, glints and old skate scratches), snow patches, the gold stars, the
//  rink boards (wood with a snow cap, painted for each of the 16 ways its neighbours can be boards),
//  presents in four papers, a snowman, and the elf in three facings and six poses.
// =====================================================================================
const TS = 16;

function paintIce(v) {
  const p = new Pix(TS, TS);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const sheen = Math.sin((x - y) * 0.35 + v * 1.7) > 0.86;
    p.px(x, y, x === 0 || y === 0 ? C.iceG : sheen ? C.iceL : C.ice);
  }
  // a skate scratch: a soft arc in a lighter blue
  const a0 = hash2(v, 1) * TAU, r = 5 + hash2(v, 2) * 4, cx = 3 + hash2(v, 3) * 10, cy = 3 + hash2(v, 4) * 10;
  for (let t = 0; t < 1.1; t += 0.06) { const x = cx + Math.cos(a0 + t) * r, y = cy + Math.sin(a0 + t) * r * 0.6; if (x > 1 && y > 1 && x < 15 && y < 15) p.px(x, y, C.iceL); }
  for (let k = 0; k < 2; k++) p.px(2 + Math.floor(hash2(v, 7 + k) * 12), 2 + Math.floor(hash2(v, 9 + k) * 12), C.white);
  return addSpr(p, 0, 0);
}
// a snow patch on the ice: a soft lumpy drift, shaded below, a few sparkles; no outline (it's flat)
function paintSnowPatch() {
  const p = new Pix(TS, TS);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const dx = (x + 0.5 - 8) / 7.4, dy = (y + 0.5 - 8.3) / 6.9, wob = 0.13 * Math.sin(Math.atan2(dy, dx) * 5 + 1.3);
    const r = Math.hypot(dx, dy);
    if (r > 1 + wob) continue;
    p.px(x, y, r > 0.86 + wob ? C.iceDD : dy > 0.5 && r > 0.7 ? C.snowS : C.snow);
  }
  for (const [x, y] of [[5, 5], [10, 7], [7, 10], [11, 4]]) p.over(x, y, C.white);
  for (const [x, y] of [[4, 8], [9, 5]]) p.over(x, y, C.snowS);
  return addSpr(p, 0, 0);
}
// a gold star painted on the ice, 13x13, centred
function paintStar() {
  const p = new Pix(13, 13), pts = [];
  for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 2.6 : 6.2; pts.push([6.5 + Math.cos(a) * r, 6.9 + Math.sin(a) * r]); }
  p.poly(pts, C.star);
  for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) if (p.get(x, y) === C.star && (y > 8 || x > 8)) p.px(x, y, C.starD);
  p.over(5, 4, C.starL); p.over(6, 3, C.starL); p.over(4, 6, C.starL); p.over(6, 5, C.starL);
  SPR.star = addSpr(p, 6, 6);
  // the outline only, for a star that already has its present
  const q = new Pix(13, 13); q.poly(pts, WHITE); SPR.starMask = addSpr(q, 6, 6);
}
// a rink board, for neighbour mask m (bits: 1 up, 2 right, 4 down, 8 left are boards too). The top is wood planks under a
// snow cap; where the cell below isn't a board, the bottom 6 rows are the board's front face.
const WALL_FACE = 6;
function paintWall(m) {
  const p = new Pix(TS, TS), U = m & 1, Rt = m & 2, D = m & 4, Lf = m & 8, top = D ? TS : TS - WALL_FACE;
  for (let y = 0; y < top; y++) for (let x = 0; x < TS; x++) {
    // planks run left to right, a seam every 4 rows; a dusting of snow, thicker toward open edges
    const seam = (y + 1) % 4 === 0, edge = Math.min(U ? 9 : y, Lf ? 9 : x, Rt ? 9 : 15 - x);
    let c = seam ? C.boardD : (y % 4 === 0 ? C.boardL : C.board);
    const dust = hash2(x, y, m * 3.1);
    if (edge < 1 || (edge < 2 && dust > 0.35) || dust > 0.965) c = edge < 1 || dust > 0.6 ? C.snow : C.snowS;
    p.px(x, y, c);
  }
  if (!D) {
    for (let y = top; y < TS; y++) for (let x = 0; x < TS; x++) {
      const k = y - top; let c = k === 0 ? C.boardL : k === WALL_FACE - 1 ? C.boardDD : C.boardD;
      if (k > 0 && k < WALL_FACE - 1 && (x + (Lf ? 0 : 1)) % 5 === 0) c = C.boardDD;
      p.px(x, y, c);
    }
    // snow spilling over the front edge
    for (let x = 0; x < TS; x++) if (hash2(x, 3, m) > 0.62) { p.px(x, top, C.snow); if (hash2(x, 5, m) > 0.6) p.px(x, top + 1, C.snowS); }
  }
  // ink on the open edges, corners rounded
  const ink = (x, y) => p.px(x, y, C.ink);
  for (let i = 0; i < TS; i++) { if (!U) ink(i, 0); if (!D) ink(i, TS - 1); if (!Lf) ink(0, i); if (!Rt) ink(TS - 1, i); }
  if (!U && !Lf) { p.px(0, 0, 0); ink(1, 1); } if (!U && !Rt) { p.px(TS - 1, 0, 0); ink(TS - 2, 1); }
  if (!D && !Lf) { p.px(0, TS - 1, 0); ink(1, TS - 2); } if (!D && !Rt) { p.px(TS - 1, TS - 1, 0); ink(TS - 2, TS - 2); }
  return addSpr(p, 0, 0);
}
// a present, 14x15, anchored at the middle of its bottom edge: a lighter lid seen from above, the front below, a ribbon
// both ways and a bow on top. k: 0 red, 1 green, 2 blue, 3 violet. lit: a brighter, warmer one (delivered, on its star).
const GIFT = [['pR', 'rR'], ['pG', 'rG'], ['pB', 'rB'], ['pV', 'rV']];
function paintGift(k, lit) {
  const p = new Pix(14, 15), base = C[GIFT[k][0]], rib = C[GIFT[k][1]];
  const b = lit ? shade(base, 1.18) : base, top = shade(b, 1.28), dark = shade(b, 0.72), ribD = shade(rib, 0.78);
  // the box: lid rows 4..7, front rows 8..14
  p.rect(1, 4, 12, 4, top); p.rect(1, 8, 12, 6, b); p.rect(1, 13, 12, 1, dark); p.rect(12, 8, 1, 6, dark);
  p.rect(1, 7, 12, 1, shade(b, 1.1));
  // the ribbon: down the middle of lid and front, across the lid
  p.rect(6, 4, 2, 10, rib); p.rect(7, 8, 1, 6, ribD); p.rect(1, 5, 12, 2, rib); p.rect(1, 6, 12, 1, ribD);
  // the bow: two loops and two tails
  p.ell(4.6, 2.6, 2.3, 1.7, rib); p.ell(9.4, 2.6, 2.3, 1.7, rib); p.px(4, 2, ribD); p.px(9, 2, ribD);
  p.rect(6, 2, 2, 3, ribD); p.px(6, 2, rib);
  if (lit) { p.over(2, 4, WHITE); p.over(3, 4, WHITE); p.over(2, 8, shade(b, 1.5)); }
  return addSpr(p.outline(C.ink), 7, 14);
}
// a snowman, 16x23: two snowballs, coal eyes and buttons, a carrot nose, a teal scarf, a top hat, stick arms
function paintSnowman() {
  const p = new Pix(16, 23);
  p.line(3, 13, 0, 10, C.woodD, 1); p.px(0, 9, C.woodD); p.line(12, 13, 15, 10, C.woodD, 1); p.px(15, 9, C.woodD);
  const ball = (cx, cy, r) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy); if (d > r) continue;
      p.px(x, y, dx + dy > r * 0.55 ? C.snowS : dx + dy < -r * 0.7 ? WHITE : C.snow);
    }
  };
  ball(8, 16.5, 6); ball(8, 8.5, 4.4);
  p.px(8, 14, C.ink); p.px(8, 17, C.ink);
  p.px(6, 8, C.ink); p.px(9, 8, C.ink); p.px(10, 9, C.carrot); p.px(11, 9, C.carrot); p.px(12, 10, C.carrot); p.px(7, 10, C.snowD); p.px(8, 11, C.snowD);
  p.rect(4, 12, 8, 2, C.scarf); p.rect(4, 13, 8, 1, C.scarfD); p.rect(9, 13, 2, 4, C.scarf); p.px(10, 16, C.scarfD);
  p.rect(5, 3, 6, 1, C.iron); p.rect(6, 0, 4, 3, C.iron); p.rect(6, 2, 4, 1, C.red); p.px(6, 0, C.ironL);
  return addSpr(p.outline(C.ink), 8, 22);
}
// =====================================================================================
//  The elf, 15x20, anchored between its feet. dir: 'down' (facing us), 'up' (its back), 'side' (facing right; drawn
//  mirrored for left). pose: stand, blink, slide (arms out for balance), push (arms forward), think (a hand to the chin),
//  cheer (arms up). squash() makes the bump frame from any of them.
// =====================================================================================
function paintElf(dir, pose) {
  const p = new Pix(15, 20), side = dir === 'side', back = dir === 'up', cx = 7;
  const skin = C.skin, sk2 = C.skinS;
  // legs and shoes: striped stockings, curled toes
  const legs = side && pose === 'slide' ? [[5, 1], [9, 1]] : side ? [[6, 0], [8, 0]] : [[5, -1], [9, 1]];
  for (const [lx, toe] of legs) {
    p.rect(lx, 15, 2, 3, C.white); p.rect(lx, 16, 2, 1, C.red);
    p.rect(lx - (toe < 0 ? 1 : 0), 18, 3, 2, C.shoe);
    if (!back) { const tx = toe < 0 ? lx - 2 : lx + 2 + (side ? 1 : 0); p.px(tx, 18, C.shoe); p.px(tx + (toe < 0 ? 0 : 0), 17, C.shoe); }
  }
  // the tunic: a little bell-shaped coat with a zigzag hem and a belt
  for (let y = 10; y <= 16; y++) { const hw = 2.5 + (y - 10) * 0.55; for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) p.px(x, y, x < cx - 1 ? C.tunicL : x > cx + 1 ? C.tunicD : C.tunic); }
  for (let x = 3; x <= 11; x += 2) p.px(x, 16, 0);
  p.rect(4, 13, 7, 1, C.shoe); if (!back) p.px(7, 13, C.gold);
  // arms (by pose); hands are skin
  const arm = (x0, y0, x1, y1) => { p.line(x0, y0, x1, y1, C.tunic, 2); p.px(x1, y1, skin); };
  if (pose === 'slide') { if (side) { arm(6, 11, 1, 9); arm(9, 11, 13, 10); } else { arm(4, 11, 1, 10); arm(10, 11, 13, 10); } }
  else if (pose === 'push') { if (side) { arm(8, 11, 13, 11); arm(9, 12, 13, 13); } else { arm(4, 11, 3, 14); arm(10, 11, 11, 14); } }
  else if (pose === 'cheer') { arm(4, 11, 1, 6); arm(10, 11, 13, 6); }
  else if (pose === 'think') { if (side) { arm(8, 11, 10, 9); } else { arm(4, 11, 3, 14); arm(10, 11, 9, 9); } }
  else { if (side) arm(7, 11, 7, 14); else { arm(4, 11, 3, 14); arm(10, 11, 11, 14); } }
  // the head: round, pointy ears, rosy cheeks
  const hy = 7.5;
  p.ell(cx, hy, 3.7, 3.3, skin);
  if (side) { p.line(4, 7, 2, 5, skin, 1); p.px(3, 6, sk2); p.px(11, 8, skin); p.px(11, 7, skin); }
  else { p.line(3, 8, 1, 6, skin, 1); p.line(11, 8, 13, 6, skin, 1); p.px(2, 7, sk2); p.px(12, 7, sk2); }
  if (back) { p.ell(cx, hy + 0.4, 3.4, 2.7, C.hair); }
  else {
    const blink = pose === 'blink';
    const eyes = side ? [9] : [5, 9];
    for (const ex of eyes) { if (blink) p.px(ex, 8, C.skinS); else { p.px(ex, 7, C.ink); p.px(ex, 8, C.ink); } }
    if (side) { p.px(10, 9, C.cheek); p.px(5, 5, C.hair); p.px(6, 5, C.hair); }
    else { p.px(4, 9, C.cheek); p.px(10, 9, C.cheek); p.px(7, 10, pose === 'think' ? sk2 : C.redD); p.px(5, 5, C.hair); p.px(9, 5, C.hair); }
  }
  // the hat: a white fur band and a red cone that flops over, a white pompom
  p.rect(3, 4, 9, 2, WHITE); p.px(3, 5, C.snowS); p.px(11, 5, C.snowS);
  const tip = side ? -1 : 1;
  const cone = side ? [[3, 4], [11, 4], [6, 0], [2, 1]] : [[4, 4], [11, 4], [10, 1], [12, 0]];
  p.poly(cone, C.hat); p.rect(4, 3, 7, 1, C.hat);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 15; x++) if (p.get(x, y) === C.hat && x > 8 - (side ? 3 : 0)) p.px(x, y, C.hatD);
  if (side) p.ell(1.5, 1.5, 1.4, 1.4, WHITE); else p.ell(12.8, 1.2, 1.4, 1.4, WHITE);
  void tip;
  return p.outline(C.ink);
}
// the bump frame: shorter and wider (resampled), anchored at the same feet
function squashPix(src) {
  const w = src.w + 2, h = src.h - 3, p = new Pix(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.px(x, y, src.get(Math.floor(x * src.w / w), Math.floor(y * src.h / h)));
  return p;
}
function paintElves() {
  for (const dir of ['down', 'up', 'side']) {
    const set = SPR.elf[dir] = {};
    for (const pose of ['stand', 'blink', 'slide', 'push', 'think', 'cheer']) {
      const px = paintElf(dir, pose);
      set[pose] = addSpr(px, 7, 19);
      if (pose === 'stand') { const q = squashPix(px); set.squash = addSpr(q, 8, q.h - 1); }
    }
  }
}
// the hint arrow, 11x11, pointing up/right/down/left (index = direction)
function paintArrows() {
  const base = new Pix(11, 11);
  base.poly([[5.5, 0.5], [10.5, 5.5], [7.5, 5.5], [7.5, 10.5], [3.5, 10.5], [3.5, 5.5], [0.5, 5.5]], WHITE);
  for (let d = 0; d < 4; d++) {
    const p = new Pix(11, 11);
    for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) {
      // rotate the up arrow d quarter turns clockwise
      let sx = x, sy = y; for (let k = 0; k < d; k++) { const t = sx; sx = sy; sy = 10 - t; }
      p.px(x, y, base.get(sx, sy));
    }
    SPR.arrow.push(addSpr(p.outline(C.ink), 5, 5));
  }
}

function buildArt() {
  ATL.pix = new Pix(ATL.W, ATL.H);
  paintProps(); paintFont();
  paintLantern();
  for (let v = 0; v < 4; v++) SPR.ice.push(paintIce(v));
  SPR.snowPatch = paintSnowPatch(); paintStar();
  for (let m = 0; m < 16; m++) SPR.wall.push(paintWall(m));
  for (let k = 0; k < 4; k++) { SPR.gift.push(paintGift(k, false)); SPR.giftLit.push(paintGift(k, true)); }
  SPR.snowman = paintSnowman();
  paintElves(); paintArrows();
}
