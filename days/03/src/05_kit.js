// =====================================================================================
//  Scenery kit: cottages, trees, stalls, the Christmas tree, the Yule goat, well, woodpile,
//  snowman, sheaf, lanterns, fences, Santa's sleigh. All drawn at world coordinates.
//  k is the poke reaction progress (0..1) or -1 when idle.
// =====================================================================================
const wiggle = (k, n = 3, a = 1) => k < 0 ? 0 : Math.sin(k * n * TAU) * (1 - k) * a;
// ---- cottages: wall, windows, door, snowy roof. Chimneys are separate objects drawn on top.
function drawWindow(b, x, y, o, i, t) {
  const deco = o.deco ? o.deco[i] : 0;
  b.box(x, y, 7, 7.6, .6, P.white);
  b.box(x, y, 5.4, 6, .3, P.glass, .6);
  // a warm hint of the room behind the glass
  b.wash(SHAPE.box, x, y + 2.5, 4.6, 3, withA(P.glassWarm, .35), 2);
  if (o.face === i && o.faceK >= 0) {
    const fy = y + 1 + (1 - Math.sin(Math.min(1, o.faceK * 4) * PI / 2)) * 4;
    b.ell(x, fy, 3.4, 3.4, P.skin, .8); b.ell(x, fy - 2.4, 3.6, 1.8, o.faceHair || P.brown, .8);
    b.dot(x - 1.2, fy - .3, .45, P.ink); b.dot(x + 1.2, fy - .3, .45, P.ink); b.ell(x - 2, fy + .9, .9, .6, withA(P.cheek, .8), 0); b.ell(x + 2, fy + .9, .9, .6, withA(P.cheek, .8), 0);
  }
  if (deco === 1) { // the electric Advent candlestick, a seven-light triangle
    b.trap(x, y + 4.6, 4.4, 1, .9, P.woodDk, .5);
    for (let j = -3; j <= 3; j++) { const cx = x + j * 1.25, cy = y + 3.4 - (3 - Math.abs(j)) * .85; b.box(cx, cy, .28, .9, 0, P.cream, 0); b.dot(cx, cy - 1.2, .4, P.glassWarm); }
  } else if (deco === 2) { // a paper star on a string
    b.box(x, y - 4.5, .12, 1.6, 0, P.ink, 0);
    b.tri(x, y - 1.3, 2.2, 2.2, .1, P.red, .5); b.tri(x, y - .2, 2.2, 2.2, .1, P.red, .5, PI);
  }
  b.box(x, y, .55, 6, 0, P.white, 0); b.box(x, y, 5.4, .55, 0, P.white, 0);
  b.box(x, y + 8.2, 7.8, 1.2, .6, P.snow, .7);
}
function drawDoor(b, x, y, o, t) {
  const open = Math.max(o.ajar || 0, o.doorK >= 0 ? Math.sin(Math.min(1, o.doorK * 1.4) * PI) : 0);
  b.box(x, y - 14.5, 8, 15.5, .4, P.white);
  b.box(x, y - 13.5, 6.4, 13.5, .3, P.woodDk, .6);
  b.wash(SHAPE.box, x, y - 8, 5.6, 7, withA(P.glassWarm, .45 * Math.max(open, o.ajar ? 1 : 0)), 4);
  if (o.doorIn && open > .3) o.doorIn(b, x, y, open, t, o);
  const lw = 6.4 * (1 - open * .82), lx = x - 6.4 + lw;
  b.box(lx, y - 13.5, lw, 13.5, .4, o.doorC || P.green);
  if (lw > 3) {
    b.box(lx, y - 19.5, lw * .62, 4, .4, shade(o.doorC || P.green, .88), .5); b.box(lx, y - 8.5, lw * .62, 4.5, .4, shade(o.doorC || P.green, .88), .5);
    b.dot(lx + lw * .7, y - 13, .7, P.ochre);
    if (o.wreath) { b.ring(lx, y - 20, 3.2, 3.2, 1.1, P.spruce, .6); b.dot(lx - 1.5, y - 22.4, .7, P.red); b.dot(lx + 1.5, y - 17.6, .7, P.red); b.box(lx, y - 16.8, 1, .8, .2, P.red, .4); }
  }
  b.dome(x, y + .3, 10, 1.8, P.snow, .6);
}
function drawCottage(b, t, o) {
  const { x, y, w, h } = o, hw = w / 2, base = y - 4, top = base - h, rh = h * .82;
  const kSlide = o.slideK ?? -1;
  b.shadow(x + hw * .4 + 10, y + 3, hw + 14, 8, .5);
  b.box(x, y - 2.4, hw + 1.5, 2.8, 1, P.stone, .8);
  b.box(x, base - h / 2, hw, h / 2, .5, o.col);
  for (let px = x - hw + 6; px < x + hw - 3; px += 6.5) b.box(px, base - h / 2, .3, h / 2 - .6, 0, shade(o.col, .84), 0);
  b.box(x - hw + 1.8, base - h / 2, 1.9, h / 2, .3, P.white, .6); b.box(x + hw - 1.8, base - h / 2, 1.9, h / 2, .3, P.white, .6);
  b.wash(SHAPE.box, x, top + 2.5, hw - 1, 2.2, withA(shade(o.col, .6), .6), 1.5);
  for (let i = 0; i < o.windows.length; i++) drawWindow(b, x + o.windows[i], base - h * .55, o, i, t);
  drawDoor(b, x + o.door, base, o, t);
  // roof: dark boards under a thick quilt of snow that slides off when poked
  b.trap(x, top - rh / 2, hw + 7, hw - rh * .5, rh / 2, P.roof);
  b.box(x, top - .4, hw + 7.5, 1.4, .6, P.woodDk, .6);
  let off = 0, sa = 1;
  if (kSlide >= 0) { const s = Math.min(1, kSlide / .35); off = s * s * rh * .9; sa = kSlide < .35 ? 1 - s * .7 : sstep(.75, 1, kSlide) * 1; }
  if (sa > .02) {
    b.alpha = sa;
    b.trap(x, top - rh / 2 - 1.2 + off, hw + 8.4, hw - rh * .5 + 1.2, rh / 2 + 1.5, P.snow);
    for (let i = 0, n = Math.round(w / 13); i <= n; i++) b.ell(x - hw - 6 + i * (w + 12) / n, top + .6 + off + (i % 2) * .6, 4.6, 2.1, P.snow, .7);
    b.wash(SHAPE.trap, x + hw * .35, top - rh * .55 + off, hw * .5, rh * .3, withA(P.snowSh, .35), 4);
    b.alpha = 1;
  }
  if (kSlide < 0 || kSlide > .85) for (let i = 0, n = Math.round(w / 9); i < n; i++) { const ix = x - hw - 3 + (i + .5) * (w + 6) / n; b.tri(ix, top + 3.4, .7, 1.8 + hash1(i, o.x | 0) * 1.6, .1, withA(P.snowMid, .95), .4, PI); }
}
function drawChimney(b, t, o) {
  const { x, y } = o;
  b.box(x, y - 8, 4.6, 9, .5, P.stone);
  b.box(x, y - 4, 4.6, .4, 0, P.stoneDk, 0); b.box(x, y - 10, 4.6, .4, 0, P.stoneDk, 0);
  b.box(x, y - 17.5, 5.6, 1.6, .5, P.stoneDk);
  b.dome(x, y - 20.2, 5.4, 1.8, P.snow, .7);
}
function drawSmoke(b, t, o) {
  for (let i = 0; i < 5; i++) {
    const ph = (t * .16 + i / 5 + o.x * .013) % 1, y = o.y - 22 - ph * 70, x = o.x + ph * ph * 34 + Math.sin(t * .9 + i * 2) * 2.5;
    const r = 2.6 + ph * 10, a = .42 * (1 - ph) * Math.min(1, ph * 6);
    b.wash(SHAPE.ell, x, y, r * 1.2, r, withA(P.smoke, a), r * .7);
  }
}
// ---- trees and bushes
function drawSpruce(b, t, o) {
  const { x, y, h } = o, k = reactK(o, t), sway = wiggle(k, 3, h * .03);
  if (!o.noShadow) b.shadow(x + h * .2, y + 1, h * .3, h * .06, .45);
  b.box(x, y - h * .05, h * .03 + .8, h * .07, .3, P.woodDk, .7);
  const tiers = o.tiers || 4, c1 = o.col || P.spruce;
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers, th = h * (.34 - f * .06), tw = h * (.34 - f * .2) * (o.wide || 1), ty = y - h * .1 - f * h * .78 - th / 2, sx = x + sway * (f + .2);
    b.tri(sx, ty, tw, th / 2, .8, i % 2 ? c1 : shade(c1, .9));
    // branch tips along the base
    for (let j = -2; j <= 2; j++) b.tri(sx + j * tw * .42, ty + th / 2 - 1.4, tw * .2, 2.4, .3, shade(c1, .86), .7);
    // snow lying on the branches, more on the lit left side
    b.seg(sx - tw * .2, ty - th * .2, sx - tw * .82, ty + th * .38, th * .06 + .5, th * .09 + .6, P.snow, .6);
    b.seg(sx + tw * .25, ty - th * .12, sx + tw * .72, ty + th * .35, th * .04 + .4, th * .06 + .5, P.snow, .6);
  }
  b.dome(x + sway * 1.2, y - h * .96, h * .05 + 1, h * .045 + .6, P.snow, .6);
}
function drawBirch(b, t, o) {
  const { x, y, h } = o, k = reactK(o, t), lean = o.lean || 0, sway = wiggle(k, 2.5, 2), tx = x + lean * h + sway;
  b.shadow(x + h * .12, y + 1, h * .16, 3, .4);
  for (let i = 0; i < 7; i++) {
    const f = .35 + i * .09, bx = lerp(x, tx, f), by = y - h * f, side = i % 2 ? 1 : -1, L = h * (.32 - i * .03);
    const ex = bx + side * L * .8, ey = by - L * .6;
    b.seg(bx, by, ex, ey, 1.1 - i * .08, .35, P.bark, .5);
    b.seg(lerp(bx, ex, .6), lerp(by, ey, .6), lerp(bx, ex, .6) + side * L * .3, lerp(by, ey, .6) - L * .45, .45, .2, P.bark, .4);
    if (i % 2 === 0) b.ell(lerp(bx, ex, .5), lerp(by, ey, .5) - 1, 2.2, .9, P.snow, .5, side * -.6);
  }
  b.seg(x, y, tx, y - h, 3.3, 1.1, P.birch);
  for (let i = 0; i < 9; i++) { const f = .06 + i * .1 + hash1(i, x | 0) * .04, mx = lerp(x, tx, f) + (hash1(i + 9, x | 0) - .5) * 2; b.box(mx, y - h * f, 1.4 + hash1(i, 3) * 1.2, .45, .2, P.bark, 0, (hash1(i, 7) - .5) * .3); }
  b.dome(x, y - 1.5, 6, 2, P.snow, .6);
}
function drawBush(b, t, o) {
  const { x, y, w } = o, k = reactK(o, t), s = wiggle(k, 4, 1.4), c = o.col || P.spruceDk;
  b.shadow(x + w * .35, y + 1, w * .9, 3.2, .4);
  b.ell(x - w * .45 + s * .6, y - w * .3, w * .52, w * .34, c); b.ell(x + w * .45 + s * .6, y - w * .28, w * .5, w * .3, shade(c, .95));
  b.ell(x + s, y - w * .5, w * .6, w * .45, shade(c, 1.1));
  b.ell(x - w * .42 + s, y - w * .58, w * .3, w * .1, P.snow, .5, -.2); b.ell(x + s * 1.2, y - w * .9, w * .4, w * .13, P.snow, .5); b.ell(x + w * .5 + s, y - w * .52, w * .24, w * .09, P.snow, .5, .25);
  b.dome(x, y - .6, w * 1.05, 1.2, P.snow, .4);
}
// ---- the market
function drawStallBack(b, t, o) {
  const { x, y, w } = o, hw = w / 2, k = reactK(o, t), swing = wiggle(k, 2.5, .5);
  b.shadow(x + hw * .5, y + 2, hw + 6, 6, .4);
  b.box(x, y - 22, hw - 2, 15, .3, P.woodLt);
  for (let px = x - hw + 6; px < x + hw - 2; px += 5) b.box(px, y - 22, .25, 14.5, 0, shade(P.woodLt, .82), 0);
  // goods on the back shelf
  b.box(x, y - 27, hw - 3, .8, .2, P.woodDk, .5);
  o.goods && o.goods(b, x, y - 28, hw - 5, t, true);
  b.box(x - hw + 1.5, y - 22, 1.6, 22, .3, P.woodDk); b.box(x + hw - 1.5, y - 22, 1.6, 22, .3, P.woodDk);
  // roof with snow, garland and a lantern
  b.box(x, y - 46, hw + 5, 4, .8, P.wood, 1, .02);
  b.box(x, y - 49.5, hw + 5.5, 2.3, 1.2, P.snow, .7, .02);
  for (let i = 0; i <= 8; i++) { const gx = x - hw - 3 + i * (w + 6) / 8, gy = y - 41.5 + Math.sin(i / 8 * PI) * 3; b.ell(gx, gy, 3.6, 2.1, i % 2 ? P.spruce : P.spruceDk, .5); if (i % 2) b.dot(gx, gy + 1.2, .8, P.red); }
  const lx = x + hw - 7, ly = y - 39;
  b.seg(lx, ly, lx + swing * 4, ly + 6, .2, .2, P.ink, 0);
  b.box(lx + swing * 6, ly + 8.5, 2, 2.8, .6, P.ochre, .6, swing * .5); b.box(lx + swing * 6, ly + 5.5, 2.4, .5, .2, P.black, .4, swing * .5);
  if (o.sign) { b.box(x, y - 43, hw * .5, 3, .6, P.cream, .6); b.box(x, y - 43, hw * .4, .5, 0, o.sign, 0); }
}
function drawStallFront(b, t, o) {
  const { x, y, w } = o, hw = w / 2;
  b.box(x - hw + 2, y - 2, 1.3, 2.4, .3, P.woodDk, .5); b.box(x + hw - 2, y - 2, 1.3, 2.4, .3, P.woodDk, .5);
  b.box(x, y - 11, hw, 7, .4, o.col || P.wood);
  for (let px = x - hw + 5; px < x + hw - 1; px += 5) b.box(px, y - 11, .25, 6.6, 0, shade(o.col || P.wood, .82), 0);
  b.box(x, y - 18.4, hw + 2, 1.2, .4, P.woodDk);
  if (o.cloth) { b.trap(x, y - 15, hw, hw, 2.6, o.cloth, .5); for (let i = 0; i < 5; i++) b.tri(x - hw + (i + .5) * w / 5, y - 11.6, w / 10, 1.4, .1, o.cloth, .5, PI); }
  o.goods && o.goods(b, x, y - 19.6, hw - 3, t, false);
  b.dome(x, y + .2, hw + 4, 1.4, P.snow, .5);
}
function goodsGinger(b, x, y, hw, t, back) {
  for (let i = 0, n = Math.floor(hw / 3.4); i < n * 2; i++) {
    const gx = x - hw + (i + .5) * hw / n, gy = y - (back ? 2.8 : 1.6) - (i % 2) * .6;
    if (i % 3 === 0) { b.dot(gx - .8, gy - .5, 1.15, P.wood); b.dot(gx + .8, gy - .5, 1.15, P.wood); b.tri(gx, gy + .3, 1.9, 1.4, .2, P.wood, 0, PI); }
    else b.ell(gx, gy, 1.6, 1.6, P.wood, .5);
    if (i % 2 === 0) b.box(gx, gy - .3, .9, .14, 0, P.white, 0);
  }
}
function goodsCandles(b, x, y, hw, t, back) {
  for (let i = 0, n = Math.floor(hw / 2.2); i < n * 2; i++) { const gx = x - hw + (i + .5) * hw / n, ch = 2.5 + (i * 7 % 5) * .7; b.box(gx, y - ch, .8, ch, .3, i % 3 ? P.cream : P.red, .45); b.box(gx, y - ch * 2 - .5, .15, .6, 0, P.ink, 0); }
}
function goodsToys(b, x, y, hw, t, back) {
  for (let i = 0, n = Math.floor(hw / 5); i < n * 2; i++) {
    const gx = x - hw + (i + .5) * hw / n;
    if (i % 2 === 0) { // a little red wooden horse
      b.ell(gx, y - 3.2, 2.1, 1.3, P.red, .5); b.seg(gx + 1.6, y - 3.8, gx + 2.4, y - 6, .8, .7, P.red, .5); b.ell(gx + 2.9, y - 6, 1.2, .8, P.red, .5);
      b.box(gx - 1.3, y - 1, .5, 1.3, 0, P.red, .4); b.box(gx + 1.3, y - 1, .5, 1.3, 0, P.red, .4); b.box(gx, y - 3.6, 1.2, .25, 0, P.mustard, 0);
    } else { // a tiny straw goat
      b.ell(gx, y - 3, 1.8, 1, P.straw, .45); b.seg(gx + 1.3, y - 3.5, gx + 2, y - 5.2, .5, .5, P.straw, .4); b.seg(gx + 1.9, y - 5.5, gx + .8, y - 6.6, .35, .2, P.strawDk, 0);
      b.box(gx - 1, y - 1, .35, 1.4, 0, P.straw, .4); b.box(gx + 1, y - 1, .35, 1.4, 0, P.straw, .4); b.box(gx, y - 3, .25, 1.05, 0, P.red, 0);
    }
  }
}
function goodsGlogg(b, x, y, hw, t, back) {
  if (back) { for (let i = 0; i < 6; i++) b.box(x - hw + 3 + i * hw / 3, y - 2.6, 1, 2.6, .4, i % 2 ? P.plum : P.cream, .45); return; }
  b.trap(x - hw * .35, y - 4, 4.4, 5, 4, P.black); b.box(x - hw * .35, y - 8.2, 5.4, .6, .3, P.greyDk, .5);
  for (let i = 0; i < 3; i++) { const ph = (t * .4 + i / 3) % 1; b.wash(SHAPE.ell, x - hw * .35 + Math.sin(t * 2 + i) * 1.5, y - 10 - ph * 12, 1.5 + ph * 3, 1.5 + ph * 3, withA(P.smoke, .5 * (1 - ph)), 1.2); }
  for (let i = 0; i < 4; i++) b.trap(x + hw * .1 + i * 3.4, y - 1.5, 1, 1.25, 1.5, i % 2 ? P.cream : P.blueLt, .45);
}
// ---- the market's Christmas tree, dressed in apples, straw stars and white candles
function drawXmasTree(b, t, o) {
  const k = reactK(o, t), { x, y, h } = o;
  drawSpruce(b, t, o);
  const sway = wiggle(k, 3, h * .03);
  for (let i = 0; i < 26; i++) {
    const f = .08 + hash1(i, 5) * .76, ty = y - h * .12 - f * h * .8, half = h * (.34 - f * .23) * .82, tx = x + (hash1(i, 9) * 2 - 1) * half * .85 + sway * (f + .2);
    const jig = k >= 0 ? Math.sin(k * 20 + i) * (1 - k) * 1.2 : 0, kind = i % 3;
    if (kind === 0) { b.ell(tx, ty + jig, 2, 2, P.red, .6); b.dot(tx - .6, ty - .6 + jig, .5, withA(P.white, .6)); }
    else if (kind === 1) { b.tri(tx, ty - .6 + jig, 1.9, 1.9, .1, P.straw, .45); b.tri(tx, ty + .6 + jig, 1.9, 1.9, .1, P.straw, .45, PI); }
    else b.box(tx, ty - 1.5, .75, 2, .2, P.cream, .45);
  }
  // garland swags
  for (let r = 0; r < 3; r++) { const gy = y - h * (.28 + r * .22), half = h * (.3 - r * .06); for (let i = 0; i < 9; i++) { const gx = x - half + i * half * 2 / 8 + sway * (.4 + r * .2); b.dot(gx, gy + Math.sin(i / 8 * PI) * 3.5 - (i / 8) * 4, .75, P.ochre); } }
  // straw star on top
  const sy = y - h * 1.02, sx = x + sway * 1.2;
  b.tri(sx, sy - 1.6, 5, 5, .3, P.straw, .7); b.tri(sx, sy + 1.6, 5, 5, .3, P.straw, .7, PI); b.dot(sx, sy, 1.6, P.ochre);
}
// ---- the straw Yule goat with red ribbons
function drawJulbock(b, t, o) {
  const k = reactK(o, t), { x, y } = o, s = o.s || 1, rock = wiggle(k, 3, .06);
  b.shadow(x + 10 * s, y + 1, 30 * s, 6 * s, .5);
  b.at(x, y, s, o.flip || 1);
  const R = (px, py) => [px * Math.cos(rock) - py * Math.sin(rock), px * Math.sin(rock) + py * Math.cos(rock)];
  const leg = (lx) => { const [ax, ay] = R(lx, -22); b.seg(ax, ay, lx * 1.02, -1, 3.4, 2.6, P.straw); b.box(lx * 1.02, -12, 3, 1.1, .4, P.red, .5); };
  leg(-13); leg(11);
  const [bx, by] = R(0, -27);
  b.ell(bx, by, 20, 9.5, P.straw, 1, rock);
  for (let i = 0; i < 6; i++) { const [sx, sy] = R(-16 + i * 6, -27 + (i % 2 ? 3 : -3)); b.seg(sx - 2, sy, sx + 3.5, sy + .5, .35, .35, P.strawDk, 0); }
  const [nx, ny] = R(14, -31), [hx, hy] = R(21, -45);
  b.seg(nx, ny, hx - 1, hy + 3, 5.5, 4.2, P.straw);
  b.ell(hx + 2, hy, 6.5, 4.4, P.straw, 1, .35 + rock);
  b.path([hx - 1, hy - 3, hx - 6, hy - 10, hx - 13, hy - 11, hx - 16, hy - 7], 2.2, 1.1, P.strawDk);
  b.path([hx + 1, hy - 3.5, hx - 2, hy - 11, hx - 8, hy - 13.5, hx - 11, hy - 10], 2.2, 1.1, P.straw);
  b.seg(...R(-19, -30), ...R(-23, -38), 2, 1, P.straw);
  for (const rx of [-8, 0, 8]) { const [qx, qy] = R(rx, -27); b.box(qx, qy, 1.4, 9.2, .5, P.red, .6, rock); }
  const [cx, cy] = R(17, -36); b.box(cx, cy, 1.4, 5, .5, P.red, .6, .7 + rock);
  b.dot(hx + 4.5, hy - 1, .7, P.ink);
  b.reset();
}
// ---- well, woodpile, snowman, sheaf, lantern, fence, bench
function drawWell(b, t, o) {
  const k = reactK(o, t), { x, y } = o, drop = k < 0 ? 0 : Math.sin(Math.min(1, k * 1.2) * PI) * 9;
  b.shadow(x + 10, y + 2, 20, 5, .45);
  b.box(x - 11, y - 20, 1.4, 20, .3, P.woodDk); b.box(x + 11, y - 20, 1.4, 20, .3, P.woodDk);
  b.seg(x, y - 33, x, y - 18 + drop, .2, .2, P.ink, 0);
  b.box(x, y - 9, 13, 8, 2.5, P.stone);
  for (let i = 0; i < 7; i++) b.ell(x - 10 + i * 3.4, y - 9 + (i % 2) * 3 - 1.5, 1.6, 1.1, P.stoneDk, 0);
  b.ell(x, y - 17, 13.2, 2.4, P.greyDk, .6); b.dome(x, y - 18.6, 12.4, 1.4, P.snow, .6);
  b.trap(x, y - 15 + drop, 2.4, 3, 2.6, P.wood, .6);
  b.box(x, y - 33, 13.5, .9, .3, P.wood, .6); b.dot(x + 14, y - 33, 1.2, P.woodDk);
  b.tri(x, y - 41, 17, 7, .8, P.wood); b.tri(x, y - 42.5, 16, 6, 1, P.snow, .6);
}
function drawWoodpile(b, t, o) {
  const k = reactK(o, t), { x, y, w } = o, hw = w / 2, rows = 4;
  b.shadow(x + 10, y + 2, hw + 8, 5, .45);
  b.box(x, y - rows * 2.4, hw, rows * 2.4, 1, P.woodDk);
  for (let r = 0; r < rows; r++) for (let i = 0, n = Math.floor(w / 5); i < n; i++) {
    const lx = x - hw + 2.5 + i * (w - 5) / (n - 1) + (r % 2) * 1.2, ly = y - 2.4 - r * 4.6, jig = k >= 0 && (i + r) % 3 === 0 ? Math.sin(k * 30 + i) * (1 - k) * .8 : 0;
    if (lx > x + hw - 1.5) continue;
    b.ell(lx, ly + jig, 2.4, 2.3, P.woodLt, .45); b.dot(lx, ly + jig, .8, P.ochre);
  }
  b.box(x, y - rows * 4.6 - 1, hw + 1.5, 1.8, 1.5, P.snow, .6);
  b.ell(x - hw * .4, y - rows * 4.6 - 1.5, hw * .4, 2, P.snow, .5);
}
function drawSnowman(b, t, o) {
  const k = reactK(o, t), { x, y } = o, hop = k < 0 ? 0 : Math.sin(Math.min(1, k * 1.6) * PI) * 6, tip = wiggle(k, 2, .4);
  b.shadow(x + 9, y + 1, 15, 4, .45);
  b.ell(x, y - 9.5, 12, 10, P.snow); b.ell(x, y - 25, 8.6, 7.6, P.snow); b.ell(x, y - 37, 6.2, 5.8, P.snow);
  b.wash(SHAPE.ell, x + 4, y - 7, 6, 6, withA(P.snowSh, .4), 4); b.wash(SHAPE.ell, x + 3, y - 23, 4, 4, withA(P.snowSh, .35), 3);
  b.seg(x - 7, y - 27, x - 17, y - 35, .8, .45, P.woodDk, .5); b.seg(x - 14, y - 32, x - 16, y - 37, .4, .3, P.woodDk, .4);
  b.seg(x + 7, y - 27, x + 16, y - 31, .8, .45, P.woodDk, .5);
  for (let i = 0; i < 3; i++) b.dot(x + .5, y - 29 + i * 3.6, .8, P.black);
  b.box(x, y - 31.5, 6.4, 1.3, .6, P.red, .6); b.box(x - 4, y - 28, 1.2, 3.6, .5, P.red, .5, .2);
  b.dot(x - 2.2, y - 38.5, .75, P.black); b.dot(x + 2.2, y - 38.5, .75, P.black);
  b.tri(x + 3.2, y - 36.5, .9, 3.4, .1, P.carrot, .5, PI / 2);
  for (let i = 0; i < 5; i++) b.dot(x - 2.4 + i * 1.2, y - 34.3 + Math.abs(i - 2) * -.35, .35, P.black);
  b.at(x + 1, y - 42.5 - hop, 1, 1);
  b.trap(0, 0, 5, 4, 3, P.greyDk, 1, tip); b.box(0, 3, 6, .8, .4, P.greyDk, .7, tip);
  b.reset();
}
function drawSheaf(b, t, o) {
  const { x, y } = o, k = reactK(o, t), sw = wiggle(k, 3, 1.5);
  b.shadow(x + 6, y + 1, 7, 2.5, .4);
  b.seg(x, y, x + sw * .3, y - 46, 1.3, 1, P.woodDk);
  for (let i = -5; i <= 5; i++) b.seg(x + sw, y - 48, x + sw + i * 1.6, y - 58 - (5 - Math.abs(i)) * .8, .6, .35, i % 2 ? P.straw : P.strawDk, .35);
  b.trap(x + sw, y - 46, 3.4, 2, 3.4, P.straw, .6);
  b.box(x + sw, y - 48, 2.4, .7, .3, P.red, .4);
  b.dome(x, y - .5, 4, 1.3, P.snow, .5);
}
function drawLantern(b, t, o) {
  const { x, y } = o, k = reactK(o, t), sw = wiggle(k, 3, .15);
  b.shadow(x + 5, y + 1, 5, 2, .4);
  b.seg(x, y, x, y - 36, 1, .8, P.black);
  b.at(x, y - 36, 1, 1);
  b.trap(0, -4, 2.6, 3.4, 4, P.ochre, 1, sw); b.box(0, -8.8, 3.8, 1, .4, P.black, .7, sw); b.tri(0, -10.8, 3.4, 1.4, .2, P.black, .6, sw);
  b.dome(0, -11.6, 3.2, .9, P.snow, .5);
  b.reset();
}
function drawFence(b, t, o) {
  const { x, y, x2 } = o, k = reactK(o, t);
  for (let px = x; px <= x2; px += 9) {
    const j = k >= 0 ? Math.sin(k * 25 + px) * (1 - k) * .6 : 0;
    b.box(px, y - 6.5 + j, 1, 6.5, .3, P.woodLt, .55); b.dome(px, y - 13.6 + j, 1.4, .8, P.snow, .4);
  }
  b.box((x + x2) / 2, y - 9, (x2 - x) / 2 + 2, .8, .3, P.wood, .5); b.box((x + x2) / 2, y - 4, (x2 - x) / 2 + 2, .8, .3, P.wood, .5);
  b.box((x + x2) / 2, y - 10.2, (x2 - x) / 2 + 2, .7, .7, P.snow, .4);
}
function drawBench(b, t, o) {
  const { x, y } = o;
  b.shadow(x + 6, y + 1, 14, 3, .4);
  b.box(x - 9, y - 2.5, .9, 2.6, .2, P.woodDk, .5); b.box(x + 9, y - 2.5, .9, 2.6, .2, P.woodDk, .5);
  b.box(x, y - 5.4, 12, 1.1, .4, P.wood, .6); b.box(x, y - 11, 12, 1, .4, P.wood, .6); b.box(x - 10, y - 8, .7, 3.5, .2, P.woodDk, .4); b.box(x + 10, y - 8, .7, 3.5, .2, P.woodDk, .4);
  b.box(x, y - 12.2, 11, .7, .6, P.snow, .4);
}
// ---- Santa's sleigh, waiting at the edge of the village
function drawSleigh(b, t, o) {
  const { x, y } = o, f = o.flip || 1;
  if (!o.fly) b.shadow(x + 6, y + 2, 30, 5, .5);
  b.at(x, y, o.s || 1, f);
  b.path([-26, -2, 18, -2, 24, -5, 25, -10, 22, -12], 1.1, 1, P.ochre);
  b.seg(-16, -2, -16, -7, .8, .8, P.ochre, .6); b.seg(10, -2, 10, -7, .8, .8, P.ochre, .6);
  b.box(-6, -14, 21, 7.5, 3.5, P.red); b.trap(-24, -18, 6, 3.4, 9, P.red, 1, -.25);
  b.box(-6, -12, 18, .9, .3, P.ochre, 0); b.ring(16, -15, 3.4, 3.4, .8, P.ochre, 0);
  b.box(-20, -20, 7, 2, 1, P.redDk, .7);
  // presents peeking out
  const gifts = [[-14, -24, 4.5, 4, P.green, P.red], [-6, -25, 5, 5, P.blue, P.ochre], [3, -23, 4, 3.4, P.mustard, P.red], [-1, -29, 3, 2.6, P.cream, P.green]];
  for (const [gx, gy, hw, hh, c, r] of gifts) { b.box(gx, gy, hw, hh, .5, c, .7); b.box(gx, gy, .8, hh, 0, r, 0); b.box(gx, gy, hw, .8, 0, r, 0); }
  b.reset();
}
function drawReindeer(b, t, o) {
  const { x, y } = o, k = reactK(o, t), pose = o.pose != null ? o.pose : poseAt(t, 1.6, 4, o.phase || 0), f = o.flip || 1;
  const graze = pose === 2 ? 1 : 0, stamp = pose === 1 || k >= 0 ? 1 : 0, hop = k < 0 ? 0 : Math.sin(Math.min(1, k * 2) * PI) * 2.5;
  if (!o.fly) b.shadow(x + 6 * f, y + 1, 15, 3, .45);
  b.at(x, y - hop, o.s || 1, f);
  b.flags = FLAG.boil | FLAG.fine;
  const leg = (lx, lift) => { b.seg(lx, -15, lx + lift * 1.5, -1.5 - lift * 3, 1.5, .9, P.brown, .8); b.dot(lx + lift * 1.5, -1 - lift * 3, 1.1, P.black); };
  leg(-8, 0); leg(7, 0);
  b.ell(0, -18, 12.5, 6.4, P.brown);
  b.ell(1, -14.6, 9, 2.4, P.cream, 0); b.ell(-12, -20, 2.2, 1.8, P.cream, .6);
  leg(-5, stamp); leg(10, 0);
  b.box(4, -18, 1.2, 6.4, .5, P.red, .6, -.15);
  for (let i = 0; i < 3; i++) b.dot(4.6 + i * .3, -13.5 + i * -3.5, 1, P.ochre);
  const hx = graze ? 17 : 15.5, hy = graze ? -17 : -31;
  b.seg(9, -21, hx - 1.5, hy + 1.5, 4, 3.2, P.brown);
  b.ell(14, -25, 2.8, 4, P.cream, 0, .5);
  b.ell(hx, hy, 4.3, 3, P.brown, 1, graze ? 1 : .25);
  b.ell(hx + (graze ? 1.5 : 3.4), hy + (graze ? 3.2 : 1.2), 2.4, 2, shade(P.brown, .85), .6);
  b.dot(hx + (graze ? 2 : 4.8), hy + (graze ? 4.6 : .8), .9, P.black);
  b.dot(hx + .5, hy - .8, .5, P.ink);
  b.ell(hx - 2.6, hy - 1.4, 2, .9, P.brown, .6, -.5);
  const ax = hx - 1, ay = hy - 2.5;
  b.path([ax, ay, ax - 3, ay - 6, ax - 1, ay - 12, ax + 2, ay - 15], .9, .5, P.woodLt, .6);
  b.path([ax - 1.4, ay - 5, ax - 6, ay - 8, ax - 7, ay - 12], .6, .35, P.woodLt, .5);
  b.path([ax - .8, ay - 10.5, ax + 3.5, ay - 11, ax + 5, ay - 9], .5, .3, P.woodLt, .5);
  b.reset();
}
// ---- more market goods
function goodsKorv(b, x, y, hw, t, back) {
  if (back) { for (let i = 0; i < 5; i++) b.seg(x - hw + 4 + i * hw * .45, y - 6, x - hw + 4 + i * hw * .45, y - 1, .6, .6, P.redDk, .4); return; }
  b.box(x - hw * .3, y - 1.4, hw * .5, 1.4, .3, P.black, .6);
  for (let i = 0; i < 5; i++) b.seg(x - hw * .7 + i * hw * .2, y - 3.4, x - hw * .62 + i * hw * .2, y - 3.6, .8, .8, P.redDk, .5);
  for (let i = 0; i < 3; i++) { const ph = (t * .5 + i / 3) % 1; b.wash(SHAPE.ell, x - hw * .3 + Math.sin(t + i * 2) * 3, y - 6 - ph * 16, 1.6 + ph * 4, 1.6 + ph * 4, withA(P.smoke, .5 * (1 - ph)), 1.4); }
  b.box(x + hw * .5, y - 2.2, 2.4, 2.2, .5, P.cream, .5); b.box(x + hw * .5, y - 2.4, 1.6, .5, 0, P.ochre, 0);
}
function goodsWreaths(b, x, y, hw, t, back) {
  if (back) { for (let i = 0; i < 3; i++) { const wx = x - hw + 4 + i * hw * .8; b.ring(wx, y - 6, 3.2, 3.2, 1.1, P.spruce, .5); b.dot(wx, y - 2.6, .9, P.red); } return; }
  for (let i = 0; i < 4; i++) { const wx = x - hw + 3 + i * hw * .55; b.ring(wx, y - 2, 2.6, 1.3, .9, P.spruceDk, .5); b.dot(wx + 1, y - 2.8, .6, P.red); }
}
// ---- the horse and family sleigh that trots up and down the lane
function drawHorse(b, q) {
  const p = q.pose || 0, by = -(q.bob || 0), body = q.col || P.woodLt, dk = P.woodDk;
  const leg = (lx, a, c) => { b.seg(lx, -13 + by, lx + Math.sin(a) * 5, -1.5, 1.6, 1.1, c, .8); b.ell(lx + Math.sin(a) * 5 + .4, -.9, 1.4, .9, P.black, .5); };
  leg(-8, p ? .45 : -.3, shade(body, .85)); leg(8, p ? -.35 : .4, shade(body, .85));
  b.seg(-12, -18 + by, -15, -8 + by, 1.8, 1.2, dk, .7);
  b.ell(0, -17 + by, 12.5, 6, body);
  leg(-6, p ? -.3 : .45, body); leg(10, p ? .4 : -.35, body);
  b.seg(8, -20 + by, 14, -29 + by, 4.6, 3.4, body);
  b.seg(7, -23.5 + by, 12.5, -31 + by, 1.4, 1.1, dk, .6);
  b.ell(17.5, -29.5 + by, 5.2, 2.8, body, 1, .45);
  b.ell(14, -33 + by, .9, 1.8, body, .6, -.3); b.dot(16.6, -31 + by, .5, P.ink); b.dot(21, -27.4 + by, .55, P.ink);
  b.ring(10.5, -24 + by, 3.4, 4.2, .9, P.red, .5);
  for (let i = 0; i < 3; i++) b.dot(8 + i * 1.8, -20.5 + by + i * 1.3, .8, P.ochre);
  b.box(2, -18 + by, 1, 6.4, .4, P.redDk, .4);
}
function drawFamilySleigh(b) {
  b.path([-20, 0, 6, 0, 10, -2.5, 10.5, -6], .6, .6, P.black, .5);
  b.seg(-14, 0, -14, -5, .5, .5, P.black, .4); b.seg(2, 0, 2, -5, .5, .5, P.black, .4);
  b.box(-6, -9, 12, 5, 2.5, P.blue); b.trap(-18, -13, 4, 2.4, 7, P.blue, 1, -.2); b.box(-6, -8, 10, .6, .2, P.ochre, 0);
  b.seg(4, -9, 22, -16, .4, .4, P.woodDk, .4);
}
// ---- the escaped Christmas pig
function drawPig(b, q) {
  const p = q.pose || 0;
  const lg = (x, a) => b.seg(x, -3.5, x + Math.sin(a) * 2.4, -.5, 1, .8, P.rose, .6);
  lg(-3.5, p ? .5 : -.4); lg(3, p ? -.4 : .5);
  b.ring(-6.6, -6.2, 1.2, 1.2, .3, P.rose, 0);
  b.ell(0, -5.4, 6.4, 3.8, hex('#e7b3a8'));
  lg(-2, p ? -.4 : .5); lg(4.4, p ? .5 : -.4);
  b.ell(5.6, -6.8, 2.8, 2.6, hex('#e7b3a8')); b.ell(8, -6.2, 1.4, 1.3, P.rose, .6);
  b.dot(7.7, -6.5, .3, P.ink); b.dot(8.4, -6, .3, P.ink); b.dot(6.2, -7.8, .4, P.ink);
  b.tri(4.4, -9.5, 1.2, 1.4, .1, P.rose, .5, -.4);
}
// ---- a moose peeking out of the forest
function drawMoose(b, t, o) {
  const k = reactK(o, t), duck = k >= 0 ? Math.sin(Math.min(1, k * 1.3) * PI) * 12 : 0, chew = poseAt(t, 1.4, 3) === 1 ? .6 : 0;
  b.flags = FIG_FLAGS; b.at(o.x, o.y + duck, 1, o.flip || 1);
  b.seg(0, 0, 5, -16, 6, 4.5, P.brown);
  b.ell(5, -22, 5.6, 4.4, P.brown); b.ell(12, -18.6 + chew, 5.4, 3.4, P.brown, 1, .35); b.ell(15.5, -16.4 + chew, 2.6, 2.2, shade(P.brown, .85), .6);
  b.dot(16.6, -16.8 + chew, .5, P.ink); b.dot(6.6, -23.6, .6, P.ink);
  b.seg(7, -13, 6.4, -8, 1.3, .7, shade(P.brown, .85), .6);
  b.ell(1, -26, 1.4, 2.6, P.brown, .6, -.4);
  for (const [sx, a] of [[2, -1], [7, 1]]) { b.ell(sx + a * 5, -30, 6, 2.6, P.woodLt, .8, a * .25); for (let i = 0; i < 4; i++) b.seg(sx + a * (1.5 + i * 2.6), -31, sx + a * (1 + i * 2.8), -35.5 + Math.abs(i - 1.5) * .6, .55, .35, P.woodLt, .5); }
  b.reset();
}
function drawLadder(b, t, o) {
  const { x, y } = o;
  b.seg(x - 3, y, x + 4, y - 40, .6, .6, P.wood, .5); b.seg(x + 3, y, x + 10, y - 40, .6, .6, P.wood, .5);
  for (let i = 1; i < 8; i++) { const f = i / 8; b.seg(x - 3 + 7 * f, y - 40 * f, x + 3 + 7 * f, y - 40 * f, .35, .35, P.wood, .4); }
}
function drawTreeLot(b, t, o) {
  const { x, y } = o, k = reactK(o, t);
  b.shadow(x + 10, y + 2, 30, 5, .4);
  b.seg(x - 24, y - 16, x + 24, y - 16, .8, .8, P.wood, .5);
  for (const sx of [-24, 24]) { b.seg(x + sx, y - 17, x + sx - 3, y, .7, .7, P.woodDk, .5); b.seg(x + sx, y - 17, x + sx + 3, y, .7, .7, P.woodDk, .5); }
  for (let i = 0; i < 6; i++) {
    const tx = x - 20 + i * 8, lean = (i % 2 ? .12 : -.1) + wiggle(k, 3, .05), h = 26 + (i * 7 % 5) * 2;
    b.seg(tx + 4, y - 1, tx + 4 + Math.sin(lean) * 3, y - 4, .6, .6, P.woodDk, .4);
    for (let j = 0; j < 3; j++) b.tri(tx + 4 + Math.sin(lean) * (8 + j * 7), y - 6 - j * 7 - h * .12, 5.4 - j * 1.4, 5 - j * .6, .3, j % 2 ? P.spruce : P.spruceDk, .6, lean);
    b.dome(tx + 4 + Math.sin(lean) * 26, y - 28 - h * .12, 1.6, .8, P.snow, .4);
  }
  b.box(x + 30, y - 10, 6, 4, .6, P.cream, .6); b.box(x + 30, y - 10, 4.4, .5, 0, P.red, 0); b.seg(x + 30, y - 6, x + 30, y, .5, .5, P.woodDk, .4);
}
function drawSnowWall(b, t, o) { const { x, y, w } = o; b.shadow(x + 4, y + 1, w + 3, 2.4, .35); b.dome(x, y - 4, w, 4, P.snow, .7); b.wash(SHAPE.dome, x + w * .3, y - 2.5, w * .5, 2.4, withA(P.snowSh, .45), 2); for (let i = 0; i < 3; i++) b.ell(x - w * .5 + i * w * .5, y - 1.6 - (i % 2), 1.8, 1.4, P.snow, .4); }
// ---- small props that fill the page
function drawBarrel(b, t, o) { const { x, y } = o; b.shadow(x + 4, y + 1, 6, 2, .4); b.box(x, y - 5, 4.2, 5, 2, P.wood); b.box(x, y - 7.5, 4.3, .5, 0, P.greyDk, 0); b.box(x, y - 2.5, 4.3, .5, 0, P.greyDk, 0); b.ell(x, y - 10.2, 4, 1.3, P.snow, .5); }
function drawPresents(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 3, 1.2);
  b.shadow(x + 6, y + 1, 14, 3, .4);
  for (const [dx, dy, hw, hh, c, r] of [[-7, -4, 5, 4, P.red, P.white], [3, -5, 6, 5, P.green, P.red], [-2, -12 + j, 4, 3.4, P.blue, P.ochre], [10, -3, 3.4, 3, P.mustard, P.red]]) {
    b.box(x + dx, y + dy, hw, hh, .5, c, .7); b.box(x + dx, y + dy, .8, hh, 0, r, 0); b.box(x + dx, y + dy, hw, .8, 0, r, 0); b.ell(x + dx - 1, y + dy - hh - .6, 1.2, .7, r, .4); b.ell(x + dx + 1, y + dy - hh - .6, 1.2, .7, r, .4);
  }
}
function drawHay(b, t, o) { const { x, y } = o; b.shadow(x + 6, y + 1, 12, 3, .4); b.dome(x, y - 6, 11, 6, P.straw); for (let i = 0; i < 7; i++) b.seg(x - 8 + i * 2.6, y - 3 - (i % 3), x - 6 + i * 2.6, y - 7 - (i % 2) * 2, .25, .25, P.strawDk, 0); b.dome(x - 1, y - 10.4, 7, 1.6, P.snow, .5); }
function drawSignpost(b, t, o) {
  const { x, y } = o, k = reactK(o, t), sw = wiggle(k, 3, .12);
  b.shadow(x + 4, y + 1, 5, 2, .4); b.seg(x, y, x, y - 30, 1, .9, P.woodDk);
  b.at(x, y - 26, 1, 1); b.box(5, 0, 8, 2.2, .4, P.woodLt, .7, sw); b.tri(13.5, 0, 2.2, 1.6, .2, P.woodLt, .7, PI / 2 + sw); b.box(-6, 5.5, 7, 2, .4, P.woodLt, .7, -sw); b.tri(-13.5, 5.5, 2, 1.5, .2, P.woodLt, .7, -PI / 2 - sw);
  b.reset(); b.dome(x, y - 31, 1.6, .7, P.snow, .4);
}
function drawMound(b, t, o) { const { x, y, w } = o; b.dome(x, y - w * .2, w, w * .2, P.snow, .6); b.wash(SHAPE.dome, x + w * .35, y - w * .12, w * .45, w * .12, withA(P.snowSh, .45), 4); }
