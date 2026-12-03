// =====================================================================================
//  Folk: round-faced villagers, tomtar, children and animals, drawn facing +x at their feet.
//  Poses are a handful of numbers; figures switch between 2 or 3 of them like a picture book.
//  Pose q: lf rf (foot shift) la ra (arm angle from hanging, + is forward/up) bob look blink mouth tilt
// =====================================================================================
const FIG_FLAGS = FLAG.boil | FLAG.fine;
function armEnd(sx, sy, a, L) { return [sx + Math.sin(a) * L, sy + Math.cos(a) * L]; }
function drawHat(b, f, hx, hy, hr, q) {
  const hc = f.hatC || P.red, tilt = (q.tilt || 0) * .04;
  switch (f.hat) {
    case 'santa': {
      b.tri(hx - 1.4, hy - hr * 1.35, hr * 1.05, hr * 1.05, .6, hc, 1, -.55 + tilt);
      b.seg(hx - hr * 1.1, hy - hr * 1.9, hx - hr * 1.9, hy - hr * 1.1, hr * .3, hr * .22, hc, 1);
      b.ell(hx - hr * 2, hy - hr * .95, hr * .38, hr * .38, P.white);
      b.box(hx, hy - hr * .72, hr * 1.08, hr * .32, hr * .3, P.white, 1, tilt);
      break;
    }
    case 'tomte': b.tri(hx - .8, hy - hr * 1.55, hr * 1.05, hr * 1.25, .5, hc, 1, -.32 + tilt); b.box(hx, hy - hr * .7, hr * 1.04, hr * .26, hr * .2, shade(hc, .85), 1, tilt); break;
    case 'stocking': {
      b.tri(hx - .5, hy - hr * 1.25, hr * .95, hr * .95, .6, hc, 1, -.4 + tilt);
      b.dot(hx - hr * 1.15, hy - hr * 1.95, hr * .3, f.hatTrim || P.white);
      b.box(hx, hy - hr * .68, hr * 1.02, hr * .3, hr * .25, f.hatTrim || P.white, 1, tilt);
      break;
    }
    case 'kerchief': b.dome(hx - .3, hy - hr * .35, hr * 1.12, hr * .72, hc); b.tri(hx - hr * .2, hy + hr * 1.05, hr * .45, hr * .3, .2, hc, .8, PI); b.box(hx - hr * .7, hy - hr * .1, hr * .25, hr * .6, .5, hc, .6); break;
    case 'bonnet': b.dome(hx - .4, hy - hr * .4, hr * 1.12, hr * .75, hc); b.box(hx - .4, hy - hr * .02, hr * 1.1, hr * .14, .3, f.hatTrim || P.white, .6); break;
    case 'cap': b.dome(hx - .2, hy - hr * .78, hr * 1.02, hr * .42, hc); b.box(hx + hr * .9, hy - hr * .5, hr * .55, hr * .13, .3, shade(hc, .8), .7); break;
    case 'fur': b.box(hx - .2, hy - hr * .95, hr * 1.02, hr * .55, hr * .5, hc); b.box(hx - .2, hy - hr * .5, hr * 1.05, hr * .18, .4, shade(hc, .8), .6); break;
    case 'hair': b.dome(hx - .4, hy - hr * .45, hr * 1.04, hr * .62, f.hair || P.brown); if (f.braids) { b.seg(hx - hr * .9, hy, hx - hr * 1.1, hy + hr * 1.3, hr * .25, hr * .2, f.hair || P.brown, .7); b.dot(hx - hr * 1.1, hy + hr * 1.45, hr * .2, P.red); } break;
    default: break;
  }
}
function drawHead(b, f, hx, hy, hr, q) {
  if (f.hair && f.hat !== 'hair') b.ell(hx - hr * .25, hy - hr * .1, hr * 1.02, hr * .98, f.hair, .8);
  b.ell(hx, hy, hr, hr, f.skin || P.skin);
  const look = (q.look || 0) * hr * .12, ex = hx + hr * .3 + look, ey = hy - hr * .14;
  b.ell(hx + hr * .62, hy + hr * .25, hr * .26, hr * .2, withA(P.cheek, .75), 0); b.ell(hx - hr * .22, hy + hr * .25, hr * .22, hr * .18, withA(P.cheek, .7), 0);
  if (q.blink) { b.box(ex - hr * .32, ey, hr * .13, hr * .04, 0, P.ink, 0); b.box(ex + hr * .32, ey, hr * .13, hr * .04, 0, P.ink, 0); }
  else if (q.wink) { b.box(ex - hr * .32, ey, hr * .13, hr * .04, 0, P.ink, 0); b.ell(ex + hr * .32, ey, hr * .1, hr * .13, P.ink, 0); }
  else { b.ell(ex - hr * .32, ey, hr * .1, hr * .13, P.ink, 0); b.ell(ex + hr * .32, ey, hr * .1, hr * .13, P.ink, 0); }
  if (q.up) { b.ell(ex - hr * .32, ey - hr * .12, hr * .1, hr * .13, P.ink, 0); }
  b.ell(hx + hr * .5 + look * .5, hy + hr * .06, hr * .18, hr * .15, f.skinDk || P.skinDk, 0);
  if (f.beard) {
    b.ell(hx + hr * .22, hy + hr * .68, hr * .88, hr * .8, f.beard, 1);
    b.ell(hx + hr * .05, hy + hr * .32, hr * .42, hr * .2, f.beard, .7, .15); b.ell(hx + hr * .72, hy + hr * .32, hr * .4, hr * .2, f.beard, .7, -.15);
    if (q.mouth) b.ell(hx + hr * .42, hy + hr * .55, hr * .18, hr * .13, P.redDk, 0);
  } else if (q.mouth) b.ell(hx + hr * .48, hy + hr * .52, hr * .16, hr * .13, P.redDk, 0);
  else b.box(hx + hr * .5, hy + hr * .5, hr * .12, hr * .03, 0, P.inkSoft, 0);
  drawHat(b, f, hx, hy, hr, q);
}
function drawPerson(b, f, q = {}) {
  const fl = b.flags; b.flags = FIG_FLAGS;
  const by = -(q.bob || 0), cw = f.coatW || 7, bel = f.belly || 0, hr = 4.3 * (f.head || 1), lean = q.lean || 0;
  const coatTop = -20 + by, hy = coatTop - hr * .64, hx = (q.tilt || 0) + lean * 2.5;
  const sb = [-2.4 + lean, coatTop + 1.6], sf = [2.6 + lean, coatTop + 1.6], L = 7.4;
  const hb = armEnd(sb[0], sb[1], q.la || 0, L), hf = armEnd(sf[0], sf[1], q.ra || 0, L);
  if (f.sack) { b.ell(-6 + lean, coatTop + 3, 5.6, 7, f.sackC || P.woodLt, 1, .25); b.box(-4.4 + lean, coatTop - 3.6, 1.6, 1, .5, P.woodDk, .6, .4); }
  // back arm, legs and boots
  b.seg(sb[0], sb[1], hb[0], hb[1], 1.7, 1.4, shade(f.coat, .86)); b.dot(hb[0], hb[1], 1.55, f.mitt || P.red);
  if (!f.long) for (const s of [-1, 1]) {
    const fx = s * 2.2 + (s < 0 ? q.lf || 0 : q.rf || 0), fy = -1.2 - (s < 0 ? q.ll || 0 : q.rl || 0);
    b.seg(s * 2, -6 + by, fx, fy, 1.7, 1.45, f.legs || P.greyDk);
    b.ell(fx + .9, fy + .2, 2.6, 1.5, f.boots || P.black);
    if (f.bootTrim) b.box(fx + .2, fy - 1.6, 2, .7, .4, f.bootTrim, .6);
  } else for (const s of [-1, 1]) { const fx = s * 2.6 + (s < 0 ? q.lf || 0 : q.rf || 0); b.ell(fx + .9, -1, 2.5, 1.4, f.boots || P.black); }
  // coat (a bell), belly, trim, belt, apron
  const cy = f.long ? -11 + by : -12.5 + by, ch = f.long ? 9 : 7.5;
  b.trap(lean * .5, cy, cw + bel, 4.2 + bel * .4, ch, f.coat);
  if (bel) b.ell(1.4 + lean * .6, -12.5 + by, 5.4 + bel * 1.6, 6 + bel * .6, f.coat);
  if (f.trim) { b.box(lean * .2, cy + ch - 1, cw + bel + .3, 1.25, 1, f.trim); b.box(1.6 + lean * .6 + bel, cy, .95, ch - .5, .8, f.trim, .8); }
  if (f.belt) { b.box(.8 + lean * .6, -12.4 + by, 5.2 + bel * 1.7, 1.15, .4, P.black); b.box(2 + bel * 1.2 + lean * .6, -12.4 + by, 1.3, 1.3, .2, P.ochre, .6); }
  if (f.apron) b.trap(1.4 + lean * .6, cy + 1.5, cw * .65 + bel * .5, 3.4, ch - 1.4, f.apron, .8);
  if (f.bag) { b.seg(-2.5 + lean, coatTop + 1, 4 + lean, cy + 4, .35, .35, P.woodDk, 0); b.box(4.8 + lean, cy + 4.8, 3, 2.4, .8, f.bag, .8); }
  if (f.scarf) { b.box(hx * .4, coatTop + .3, 4.6, 1.3, 1, f.scarf); b.seg(-1.2 + lean, coatTop + 1, -2.6 + lean + Math.sin((q.bob || 0) * 3) * .5, coatTop + 6, 1, .8, f.scarf, .8); }
  // front arm
  b.seg(sf[0], sf[1], hf[0], hf[1], 1.7, 1.4, f.coat);
  if (f.trim) b.ring(lerp(sf[0], hf[0], .82), lerp(sf[1], hf[1], .82), 1.4, 1.4, .55, f.trim, 0);
  b.dot(hf[0], hf[1], 1.55, f.mitt || P.red);
  drawHead(b, f, hx, hy, hr, q);
  b.flags = fl;
  return { hb, hf, head: [hx, hy], hr };
}
// tomte: small, stout, grey, a long red cap and a white beard
function drawTomte(b, f, q = {}) {
  const fl = b.flags; b.flags = FIG_FLAGS;
  const by = -(q.bob || 0);
  const sb = [-1.6, -8.6 + by], sf = [1.6, -8.6 + by], hb = armEnd(sb[0], sb[1], q.la || 0, 4), hf = armEnd(sf[0], sf[1], q.ra || 0, 4);
  b.seg(sb[0], sb[1], hb[0], hb[1], 1, .9, shade(f.coat || P.grey, .85), .8); b.dot(hb[0], hb[1], 1, f.mitt || P.red);
  for (const s of [-1, 1]) { const fx = s * 1.3 + (s < 0 ? q.lf || 0 : q.rf || 0); b.seg(s * 1.2, -3.5 + by, fx, -1, 1, .9, f.legs || P.greyDk, .8); b.ell(fx + .6, -.6, 1.6, .9, f.boots || P.black, .8); }
  b.trap(0, -6 + by, 4.4, 2.6, 3.6, f.coat || P.grey);
  if (f.belt) b.box(.3, -5.6 + by, 3.9, .6, .2, P.woodDk, .5);
  b.seg(sf[0], sf[1], hf[0], hf[1], 1, .9, f.coat || P.grey, .8); b.dot(hf[0], hf[1], 1, f.mitt || P.red);
  const hx = (q.tilt || 0), hy = -11.6 + by;
  b.ell(hx, hy, 3, 3, f.skin || P.skin, .9);
  b.ell(hx + 1.5, hy + .2, .55, .45, withA(P.cheek, .8), 0);
  if (q.blink) b.box(hx + 1.1, hy - .5, .4, .1, 0, P.ink, 0); else { b.ell(hx + .5, hy - .5, .3, .38, P.ink, 0); b.ell(hx + 1.9, hy - .5, .3, .38, P.ink, 0); }
  b.tri(hx + .5, hy + 2.6, 2.6, 2.4, .5, f.beard || P.white, .9, PI);
  b.ell(hx + 1.6, hy + .3, .95, .8, f.skinDk || P.skinDk, .5);
  if (q.mouth) b.ell(hx + 1.2, hy + 1.6, .5, .4, P.redDk, 0);
  b.tri(hx - .9, hy - 4.8, 3.2, 3.9, .4, f.hatC || P.red, .9, -.3 + (q.tilt || 0) * .05);
  b.box(hx, hy - 2, 3.2, .8, .6, shade(f.hatC || P.red, .85), .8);
  b.flags = fl;
  return { hb, hf, head: [hx, hy], hr: 3 };
}
// ---- animals
function drawDog(b, q = {}, col = P.ochre) {
  const fl = b.flags; b.flags = FIG_FLAGS; const p = q.pose || 0, by = -(q.bob || 0);
  const lg = (x, a) => b.seg(x, -5 + by, x + Math.sin(a) * 4, -.6, .9, .75, shade(col, .85), .7);
  lg(-4, p ? .6 : -.4); lg(3.6, p ? -.5 : .5);
  b.seg(-6, -7.5 + by, -9.5, -11 - (q.wag || 0) + by, .9, .5, col, .8);
  b.ell(0, -7 + by, 6.4, 3.3, col);
  lg(-2.6, p ? -.5 : .5); lg(5, p ? .5 : -.4);
  b.ell(6.6, -10 + by, 3.1, 2.7, col); b.ell(9.2, -9 + by, 2, 1.4, col, .8);
  b.ell(5.4, -11 + by, 1.2, 2.4, P.brown, .7, .4);
  b.dot(11, -9.5 + by, .7, P.black); b.dot(7.4, -10.8 + by, .45, P.ink);
  if (q.mouth) b.ell(10, -7.8 + by, 1, .6, P.redDk, 0);
  b.flags = fl;
}
function drawCat(b, q = {}, col = P.greyDk) {
  const fl = b.flags; b.flags = FIG_FLAGS; const p = q.pose || 0, by = -(q.bob || 0);
  b.path([-4, -4 + by, -7, -6 + by, -7.5, -10 + by - p, -6, -12 + by - p], .8, .55, col, .7);
  const lg = (x, a) => b.seg(x, -3 + by, x + Math.sin(a) * 2.5, -.4, .7, .6, col, .6);
  lg(-3, p ? .6 : -.3); lg(2.5, p ? -.4 : .4);
  b.ell(0, -4.2 + by, 4.4, 2.5, col);
  b.ell(4.3, -6.8 + by, 2.4, 2.2, col);
  b.tri(3.3, -9 + by, .9, 1.1, .1, col, .6, -.3); b.tri(5.3, -9 + by, .9, 1.1, .1, col, .6, .3);
  b.dot(4.2, -7 + by, .35, P.ochre); b.dot(5.6, -7 + by, .35, P.ochre);
  b.ell(5.4, -6 + by, .6, .3, P.rose, 0);
  if (q.mouth) b.ell(5, -5.4 + by, .5, .4, P.redDk, 0);
  b.flags = fl;
}
function drawBird(b, q = {}, robin = false) {
  const fl = b.flags; b.flags = FIG_FLAGS; const by = -(q.bob || 0), peck = q.peck ? 1 : 0;
  const body = robin ? P.brown : P.woodLt;
  b.seg(-1.6, -2.4 + by, -3.6, -3.4 + by, .7, .35, shade(body, .8), .5);
  b.ell(0, -2.4 + by, 2.3, 1.8, body, .6);
  if (robin) b.ell(1, -2 + by, 1.3, 1.3, hex('#c8643c'), 0);
  const hx = 1.8 + peck * .6, hy = -3.8 + by + peck * 1.6;
  b.ell(hx, hy, 1.35, 1.25, robin ? P.brown : P.wood, .6);
  if (robin) b.ell(hx + .5, hy + .5, .8, .7, hex('#c8643c'), 0);
  b.tri(hx + 1.6, hy + .1, .4, .7, .05, P.ochre, 0, PI / 2);
  b.dot(hx + .5, hy - .3, .3, P.ink);
  if (!q.fly) { b.seg(-.2, -.8 + by, -.4, 0, .2, .2, P.ink, 0); b.seg(.6, -.8 + by, .8, 0, .2, .2, P.ink, 0); }
  else { b.ell(-.4, -4 + by, 2.4, .8, shade(body, .85), .5, -.6 + Math.sin(q.fly * 30) * .6); }
  b.flags = fl;
}
// the hare who skis (a nod to the snowy woods next door)
function drawHare(b, q = {}) {
  const fl = b.flags; b.flags = FIG_FLAGS; const p = q.pose || 0;
  b.box(1, -.4, 11, .5, .5, P.woodDk, .6, .02); b.ell(12, -.9, 1.2, .7, P.woodDk, .5);
  b.seg(-5 + p * 2, -13, -7 + p * 3, 0, .3, .3, P.ink, 0); b.ell(-7 + p * 3, -.6, 1, .4, P.ink, 0);
  b.seg(-1.5, -5, -2 - p, -1, 1.3, 1, P.greyLt, .7); b.seg(1.5, -5, 2 + p, -1, 1.3, 1, P.greyLt, .7);
  b.ell(0, -8.5, 4.2, 5.2, P.greyLt);
  b.ell(1, -7.5, 2.6, 3.6, P.white, 0);
  b.seg(-2.5, -10.5, -5 + p * 2, -12.5 + p, 1, .8, P.greyLt, .7);
  b.ell(1.6, -15.5, 3.2, 2.8, P.greyLt);
  b.seg(0, -17, -1.5 - p * .5, -24, 1, .7, P.greyLt, .7); b.seg(1.8, -17.5, 2.5, -24.5, 1, .7, P.greyLt, .7);
  b.seg(-.1, -18, -1.2, -22.6, .35, .3, P.rose, 0);
  b.dot(3, -16, .45, P.ink); b.dot(4.6, -15.2, .5, P.rose);
  b.box(.8, -12.6, 3, .9, .5, P.red, .5);
  b.flags = fl;
}
// ---- things people ride or carry
function drawKicksled(b, push = 0) {
  b.path([-16, 0, 8, 0, 11, -1.2, 12, -3.6], .5, .5, P.greyDk, .5);
  b.path([-16, 1.3, 8, 1.3, 11.5, 0, 12.5, -2.4], .45, .45, P.greyDk, .4);
  b.seg(5, 0, 5, -8, .6, .6, P.wood, .5); b.seg(-2, 0, -3, -18, .6, .6, P.wood, .5);
  b.box(3.5, -8.5, 5, 1, .4, P.wood, .6); b.box(.5, -12, .6, 3.4, .2, P.wood, .4);
  b.seg(-3, -18, -6, -18.6, .5, .5, P.wood, .5);
}
function drawSled(b) {
  b.path([-8, 0, 6, 0, 8.5, -2, 8, -4], .45, .45, P.woodDk, .5);
  b.box(-.5, -3.2, 8.4, 1, .4, P.wood, .6); b.box(-5, -1.5, .6, 1.6, 0, P.woodDk, .4); b.box(4, -1.5, .6, 1.6, 0, P.woodDk, .4);
}
// look-alike and folk specs: each look-alike shares one or two of Santa's tells
const SANTA_F = { coat: P.red, trim: P.white, belly: 1.15, coatW: 7.6, beard: P.white, hat: 'santa', hatC: P.red, boots: P.black, bootTrim: P.white, belt: true, sack: true, mitt: P.white, legs: P.redDk };
const LOOK = {
  baker: { coat: P.cream, apron: P.white, belly: 1, beard: P.white, hat: 'cap', hatC: P.white, legs: P.greyDk, mitt: P.skin, boots: P.brown },
  redLady: { coat: P.red, trim: P.white, long: true, hat: 'bonnet', hatC: P.red, hatTrim: P.white, hair: P.ochre, mitt: P.white, boots: P.black },
  miller: { coat: P.greyLt, sack: true, sackC: P.cream, hat: 'cap', hatC: P.grey, legs: P.woodDk, boots: P.brown, mitt: P.ochre, hair: P.greyLt },
  oldBlue: { coat: P.blue, beard: P.white, belly: .5, hat: 'fur', hatC: P.brown, legs: P.greyDk, boots: P.brown, mitt: P.ochre },
  santaBoy: { coat: P.red, trim: P.white, hat: 'stocking', hatC: P.red, legs: P.red, boots: P.black, mitt: P.white, head: 1.18 },
  birdMan: { coat: P.brown, beard: P.white, belly: .9, hat: 'fur', hatC: P.greyDk, legs: P.greyDk, boots: P.black, mitt: P.ochre },
  stick: { coat: P.greyDk, beard: P.white, sack: true, sackC: P.wood, hat: 'cap', hatC: P.brown, legs: P.black, boots: P.brown, mitt: P.ochre },
  postman: { coat: P.blueDk, bag: P.woodDk, hat: 'cap', hatC: P.blueDk, legs: P.greyDk, boots: P.black, mitt: P.ochre, beard: P.white },
};
const FOLK = {
  glogg: { coat: P.plum, long: true, apron: P.cream, hat: 'kerchief', hatC: P.ochre, mitt: P.ochre, boots: P.brown },
  candle: { coat: P.green, long: true, hat: 'kerchief', hatC: P.red, mitt: P.cream, boots: P.black },
  fiddler: { coat: P.mustard, hat: 'cap', hatC: P.blueDk, legs: P.blueDk, boots: P.black, scarf: P.red, hair: P.brown },
  treeMan: { coat: P.brown, hat: 'fur', hatC: P.greyDk, legs: P.greyDk, boots: P.black, mitt: P.red, beard: P.wood },
  shovel: { coat: P.teal, hat: 'stocking', hatC: P.mustard, hatTrim: P.cream, legs: P.greyDk, boots: P.black, scarf: P.mustard },
  grandma: { coat: P.blueDk, long: true, hat: 'kerchief', hatC: P.plum, mitt: P.cream, boots: P.black, apron: P.cream },
  basket: { coat: P.moss, long: true, hat: 'bonnet', hatC: P.cream, hatTrim: P.ochre, mitt: P.red, boots: P.brown, hair: P.ochre },
  chat1: { coat: P.greyDk, hat: 'fur', hatC: P.brown, legs: P.black, boots: P.black, scarf: P.ochre, mitt: P.red },
  chat2: { coat: P.rose, long: true, hat: 'kerchief', hatC: P.green, mitt: P.green, boots: P.brown },
  korv: { coat: P.greyLt, apron: P.white, belly: .8, hat: 'cap', hatC: P.redDk, legs: P.greyDk, boots: P.black, mitt: P.skin, hair: P.brown },
  eater: { coat: P.blueDk, hat: 'stocking', hatC: P.ochre, hatTrim: P.white, legs: P.greyDk, boots: P.brown, scarf: P.green, mitt: P.ochre },
  buyer: { coat: P.plum, long: true, hat: 'bonnet', hatC: P.green, hatTrim: P.cream, mitt: P.cream, boots: P.black, hair: P.brown },
  mum: { coat: P.teal, long: true, hat: 'kerchief', hatC: P.mustard, mitt: P.red, boots: P.brown },
  lot: { coat: P.moss, hat: 'fur', hatC: P.brown, legs: P.brown, boots: P.black, beard: P.wood, mitt: P.red, belly: .4 },
  driver: { coat: P.greyDk, hat: 'fur', hatC: P.black, legs: P.black, boots: P.black, scarf: P.red, mitt: P.ochre },
  ladder: { coat: P.ochre, hat: 'stocking', hatC: P.blue, hatTrim: P.white, legs: P.blueDk, boots: P.brown, mitt: P.red },
  farmer: { coat: P.brown, hat: 'cap', hatC: P.greyDk, legs: P.blueDk, boots: P.black, mitt: P.ochre, scarf: P.red },
  feeder: { coat: P.mustard, long: true, hat: 'stocking', hatC: P.green, hatTrim: P.white, mitt: P.red, boots: P.brown, head: 1.18 },
};
const KIDS = [
  { coat: P.blue, hat: 'stocking', hatC: P.red, hatTrim: P.white, legs: P.greyDk, boots: P.brown, scarf: P.red, head: 1.2 },
  { coat: P.red, long: true, hat: 'hair', hair: P.ochre, braids: true, mitt: P.blue, boots: P.brown, head: 1.2 },
  { coat: P.moss, hat: 'stocking', hatC: P.blue, hatTrim: P.cream, legs: P.brown, boots: P.black, head: 1.2 },
  { coat: P.mustard, long: true, hat: 'bonnet', hatC: P.blueDk, hatTrim: P.cream, mitt: P.red, boots: P.black, head: 1.2 },
  { coat: P.plum, hat: 'stocking', hatC: P.green, hatTrim: P.white, legs: P.greyDk, boots: P.brown, mitt: P.green, head: 1.2 },
  { coat: P.teal, long: true, hat: 'kerchief', hatC: P.red, mitt: P.cream, boots: P.brown, head: 1.2 },
];
const TOMTE = { coat: P.grey, hatC: P.red, beard: P.white, legs: P.greyDk, boots: P.black, mitt: P.red };
