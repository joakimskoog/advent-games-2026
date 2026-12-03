// =====================================================================================
//  Page 2, the frozen lake: skaters going round, a bandy game on a swept rink, ice fishing,
//  the sauna and its ice hole, a bonfire on the near shore, the boathouse and its jetty.
//  The afternoon is later here: the sun sits lower and warmer, over on the right.
// =====================================================================================
// the ice: one wide oval, its ends running off the sides of the page
const ICE = [[800, 660, 900, 230]];
const onIce = (x, y) => ICE.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1);
const LOOP = { x: 760, y: 620, rx: 300, ry: 92, w: .24 };
const loopAt = (a0, t) => { const a = a0 - t * LOOP.w; return [LOOP.x + Math.cos(a) * LOOP.rx, LOOP.y + Math.sin(a) * LOOP.ry, Math.sin(a) > 0 ? 1 : -1]; };
function buildLakeBackdrop(b) {
  const W = WORLD.w, H = WORLD.h, hz = WORLD.horizon, rng = new RNG(5);
  b.clear(); b.reset();
  paintSky(b, rng, { sun: [1240, 268], warm: .3, clouds: [[260, 84, 170], [700, 120, 210], [1150, 70, 160], [1500, 132, 120]],
    far: [[160, 240, 60], [560, 230, 72], [960, 260, 52], [1380, 260, 78]], near: [[60, 200, 34], [420, 240, 30], [800, 200, 40], [1180, 220, 28], [1560, 200, 38]] });
  // the far shore: a few red cottages and a jetty under the hills
  for (const [x, w] of [[880, 9], [930, 7], [1010, 8], [1046, 6]]) { const y = hz + 16; b.box(x, y - 3, w, 3, .2, P.falu, .5); b.trap(x, y - 7.4, w + 2, w * .4, 1.6, P.roof, .5); b.trap(x, y - 7.9, w + 2.2, w * .4, 1.2, P.snow, 0); }
  // snow all round, then the ice
  b.box(W / 2, (hz + 18 + H + 60) / 2, W / 2 + 120, (H + 60 - hz - 18) / 2, 0, P.snow, 0);
  b.wash(SHAPE.box, W / 2, hz + 24, W / 2 + 120, 7, withA(P.snowSh, .22), 18);
  for (const [x, y, rx, ry] of ICE) b.wash(SHAPE.ell, x, y, rx + 8, ry + 8, withA(P.snowSh, .55), 10);
  for (const [x, y, rx, ry] of ICE) b.ell(x, y, rx, ry, P.ice, 0);
  // the ice reflects the low sun: long pale streaks, a darker clear patch, blue under the far bank
  b.wash(SHAPE.ell, 800, 452, 760, 26, withA(P.iceDk, .5), 22);
  for (let i = 0; i < 9; i++) { const x = rng.range(120, 1480), y = rng.range(470, 840); if (onIce(x - 60, y) && onIce(x + 60, y)) b.wash(SHAPE.ell, x, y, rng.range(50, 120), rng.range(1.5, 3), withA(P.white, .55), 4); }
  b.wash(SHAPE.ell, 470, 760, 120, 36, withA(P.iceDk, .5), 18); b.wash(SHAPE.ell, 1500, 610, 90, 30, withA(P.iceDk, .4), 16);
  // skate marks: worn rings round the skating loop, scratches everywhere else
  for (let i = 0; i < 7; i++) b.ring(LOOP.x + rng.range(-8, 8), LOOP.y + rng.range(-3, 3), LOOP.rx + rng.range(-16, 16), LOOP.ry + rng.range(-6, 6), .35, withA(P.iceDk, .5), 0);
  for (let i = 0; i < 46; i++) {
    const x = rng.range(80, 1520), y = rng.range(470, 860), a = rng.range(-.3, .3), L = rng.range(20, 70);
    if (onIce(x - L, y) && onIce(x + L, y)) b.wash(SHAPE.cap, x, y, L, .3, withA(P.iceDk, .45), .2, a, 1);
  }
  // drifted snow lying on the ice
  for (let i = 0; i < 16; i++) { const x = rng.range(100, 1500), y = rng.range(480, 850); if (onIce(x, y) && Math.abs(x - LOOP.x) > 80) b.wash(SHAPE.ell, x, y, rng.range(18, 50), rng.range(2.5, 5), withA(P.snow, .8), 4); }
  // the bandy rink, swept clear and banked with snow
  b.wash(SHAPE.box, 1240, 696, 140, 54, withA(P.white, .35), 8);
  for (let x = 1100; x <= 1380; x += 14) for (const y of [640, 752]) b.dome(x + rng.range(-2, 2), y, 8, 2.6, P.snow, .3);
  for (let y = 650; y <= 742; y += 13) for (const x of [1096, 1384]) b.dome(x, y, 6, 2.4, P.snow, .3);
  // shore rims: the bank's shadow on the ice
  b.wash(SHAPE.ell, 800, 433, 700, 6, withA(P.snowSh, .45), 8);
  b.wash(SHAPE.ell, 800, 872, 760, 7, withA(P.snowSh, .5), 8);
  // the road along the far shore, and the near shore path
  for (let x = -40; x < W + 60; x += 60) b.wash(SHAPE.ell, x, 356 + Math.sin(x * .005) * 3, 54, 9, withA(P.trodden, .5), 6);
  for (let x = 0; x < W; x += 40) for (const dy of [350, 352.5, 360, 362.5]) b.seg(x, dy + Math.sin(x * .005) * 3, x + 42, dy + Math.sin((x + 42) * .005) * 3, .3, .3, withA(P.snowSh, .6), 0);
  for (let x = -40; x < W + 60; x += 60) b.wash(SHAPE.ell, x, 912 + Math.sin(x * .008) * 8, 50, 14, withA(P.trodden, .45), 8);
  // footprints from the sauna to the ice hole, and round the bonfire
  for (let i = 0; i < 14; i++) b.ell(lerp(270, 340, i / 13) + (i % 2) * 2.4, lerp(450, 512, i / 13), 1, .55, withA(P.snowSh, .5), 0);
  for (let i = 0; i < 60; i++) { const a = rng.range(0, TAU), r = rng.range(20, 60); b.ell(660 + Math.cos(a) * r, 930 + Math.sin(a) * r * .35, 1, .55, withA(P.snowSh, .45), 0); }
  return b.bake();
}
// ---- lake folk: each look-alike shares one or two of Santa's tells
LOOK.bather = { coat: P.skin, beard: P.white, belly: 1, hat: 'hair', hair: P.greyLt };
LOOK.fishBoss = { coat: P.greyDk, belly: 1.1, beard: P.white, hat: 'fur', hatC: P.black, legs: P.black, boots: P.black, mitt: P.red };
LOOK.skateSack = { coat: P.red, trim: P.white, long: true, sack: true, sackC: P.woodLt, hat: 'bonnet', hatC: P.cream, hatTrim: P.red, hair: P.brown, mitt: P.white, boots: P.black };
const LAKE_FOLK = {
  sauna: { coat: P.white, long: true, hat: 'hair', hair: P.ochre, mitt: P.skin, boots: P.skinDk },
  towel: { coat: P.teal, long: true, hat: 'kerchief', hatC: P.red, mitt: P.cream, boots: P.black },
  speed: { coat: P.blueDk, hat: 'cap', hatC: P.red, legs: P.blueDk, boots: P.black, mitt: P.blueDk, scarf: P.red },
  grandpa: { coat: P.brown, hat: 'fur', hatC: P.greyDk, legs: P.greyDk, boots: P.black, mitt: P.ochre, beard: P.greyLt },
  skaterA: { coat: P.green, long: true, hat: 'bonnet', hatC: P.red, hatTrim: P.cream, mitt: P.red, boots: P.brown, hair: P.ochre },
  skaterB: { coat: P.mustard, hat: 'stocking', hatC: P.blueDk, hatTrim: P.white, legs: P.blueDk, boots: P.black, scarf: P.blue },
  skaterC: { coat: P.plum, long: true, hat: 'kerchief', hatC: P.mustard, mitt: P.ochre, boots: P.black },
  fisher: { coat: P.moss, hat: 'fur', hatC: P.brown, legs: P.brown, boots: P.black, mitt: P.red, scarf: P.ochre },
  boatman: { coat: P.blue, hat: 'cap', hatC: P.greyDk, legs: P.greyDk, boots: P.black, mitt: P.ochre, beard: P.wood },
  fire1: { coat: P.teal, hat: 'stocking', hatC: P.red, hatTrim: P.white, legs: P.greyDk, boots: P.brown, mitt: P.mustard },
  fire2: { coat: P.rose, long: true, hat: 'bonnet', hatC: P.greyDk, hatTrim: P.cream, mitt: P.green, boots: P.black, hair: P.brown },
  walker: { coat: P.greyLt, hat: 'cap', hatC: P.green, legs: P.greyDk, boots: P.black, scarf: P.red, mitt: P.green },
};
// skating: long glides, one foot lifted behind
const SKATE = [{ lf: 3, rf: -1.6, rl: 1.6, la: .9, ra: -.5, lean: .9 }, { lf: -1.6, rf: 3, ll: 1.6, la: -.5, ra: .9, lean: .9 }];
const SKATE_T = [{ lf: 1.4, rf: -.8, la: .7, ra: -.4 }, { lf: -.8, rf: 1.4, la: -.4, ra: .7 }];
function skateBlades(b, q, f, tomte) {
  if (tomte) { for (const s of [-1, 1]) { const fx = s * 1.3 + (s < 0 ? q.lf || 0 : q.rf || 0); b.box(fx + .6, .5, 2.2, .22, .1, P.greyDk, 0); } return; }
  for (const s of [-1, 1]) {
    const fx = (f.long ? s * 2.6 : s * 2.2) + (s < 0 ? q.lf || 0 : q.rf || 0), fy = f.long ? -1 : -1.2 - (s < 0 ? q.ll || 0 : q.rl || 0);
    b.box(fx + 1, fy + 1.75, 3.3, .28, .15, P.greyDk, 0); b.dot(fx + 4.3, fy + 1.4, .45, P.greyDk);
  }
}
// ---- lake props
function drawIceHole(b, t, o) {
  const { x, y, w } = o, k = reactK(o, t);
  b.ell(x, y, w + 1.8, w * .38 + 1.1, P.snow, .55);
  b.ell(x, y, w, w * .36, P.water, .7);
  b.wash(SHAPE.ell, x - w * .3, y - w * .1, w * .4, w * .07, withA(P.blueLt, .6), 1);
  if (k >= 0) {
    b.ring(x, y, w * .4 * (1 + k), w * .14 * (1 + k), .35, withA(P.blueLt, 1 - k), 0);
    if (k < .6) { const f = k / .6, fx = x - 3 + f * 8, fy = y - Math.sin(f * PI) * 11; b.flags = FIG_FLAGS; b.ell(fx, fy, 2.4, 1, P.blueLt, .5, f * 2 - 1); b.tri(fx - 2.6, fy, .9, 1, .1, P.blueLt, .4, PI / 2); b.flags = 0; }
  }
}
function drawTent(b, t, o) {
  const { x, y } = o, k = reactK(o, t), w = wiggle(k, 3, .05);
  b.shadow(x + 10, y + 1, 18, 3.2, .45);
  b.tri(x, y - 13, 13, 13, .8, P.cream, 1, w);
  for (const dx of [-7, 0, 7]) b.seg(x + w * 13, y - 26, x + dx * 1.3, y - 1, .25, .9, withA(P.red, .75), 0);
  b.tri(x + 4, y - 5, 4, 5, .4, P.woodDk, .6);
  b.seg(x + w * 13, y - 25, x + w * 13 - 1, y - 30, .4, .4, P.woodDk, .4); b.seg(x + w * 13, y - 25, x + w * 13 + 2, y - 29, .4, .4, P.woodDk, .4);
  b.dome(x - 3, y - 18, 4.6, 1.4, P.snow, .4, -.45);
}
function drawBoathouse(b, t, o) {
  const { x, y, w, h } = o, hw = w / 2, base = y - 3, top = base - h, k = reactK(o, t), open = o.part === 'door' && k >= 0 ? Math.sin(Math.min(1, k * 1.4) * PI) : 0;
  b.shadow(x + hw * .5 + 8, y + 3, hw + 14, 7, .5);
  b.box(x, y - 1.6, hw + 1.5, 2, .8, P.stone, .7);
  b.box(x, base - h / 2, hw, h / 2, .5, P.falu);
  for (let px = x - hw + 5; px < x + hw - 2; px += 5.5) b.box(px, base - h / 2, .3, h / 2 - .6, 0, P.faluDk, 0);
  b.box(x - hw + 1.6, base - h / 2, 1.6, h / 2, .3, P.white, .6); b.box(x + hw - 1.6, base - h / 2, 1.6, h / 2, .3, P.white, .6);
  // the big doors to the water, one swinging open on a poke
  b.box(x, base - h * .38, hw * .5, h * .38, .3, P.white);
  b.box(x, base - h * .38 + .5, hw * .44, h * .38 - .5, .3, P.woodDk, .5);
  if (open > .1) { b.wash(SHAPE.box, x - hw * .1, base - h * .3, hw * .3, h * .24, withA(P.wood, .6), 2); b.ell(x - hw * .12, base - 6, hw * .3, 3, P.woodLt, .6); }
  for (const s of [-1, 1]) {
    const lw = hw * .22 * (s < 0 ? 1 - open * .8 : 1), lx = x + s * (hw * .44 - lw);
    b.box(lx, base - h * .38 + .5, lw, h * .38 - .5, .3, P.faluDk, .7);
    if (lw > 4) { b.seg(lx - lw + 1, base - 1.5, lx + lw - 1, base - h * .74, .45, .45, P.white, 0); }
  }
  // gable roof under snow, a round window, oars on the wall
  b.tri(x, top - h * .36, hw + 6, h * .36, .6, P.roof);
  b.tri(x, top - h * .36 - 1.4, hw + 4, h * .34, .6, P.snow, .7);
  b.box(x, top + .2, hw + 1, 1.2, .3, P.white, .5);
  b.ring(x, top + h * .22 - h * .36, 3.4, 3.4, 1, P.white, .5); b.ell(x, top + h * .22 - h * .36, 2.4, 2.4, P.glass, .4);
  b.seg(x + hw * .72, base - 2, x + hw * .62, top + 5, .6, .5, P.woodLt, .5); b.ell(x + hw * .73, base - 6, 1.6, 4, P.woodLt, .5);
  b.seg(x + hw * .84, base - 2, x + hw * .8, top + 6, .6, .5, P.woodLt, .5); b.ell(x + hw * .85, base - 6, 1.6, 4, P.woodLt, .5);
  for (let i = 0, n = Math.round(w / 9); i < n; i++) { const ix = x - hw - 3 + (i + .5) * (w + 6) / n; b.tri(ix, top + 2.6, .7, 1.6 + hash1(i, 7) * 1.4, .1, withA(P.snowMid, .95), .4, PI); }
}
function drawJetty(b, t, o) {
  const { x, y0, y1, w } = o, k = reactK(o, t);
  b.wash(SHAPE.box, x + 7, (y0 + y1) / 2 + 2, w + 2, (y1 - y0) / 2, withA(P.shadow, .35), 3);
  for (let yy = y0 + 4; yy <= y1; yy += 14) for (const s of [-1, 1]) { b.box(x + s * (w - 1), yy + 3, 1.3, 3.4, .3, P.woodDk, .5); b.dome(x + s * (w - 1), yy - .6, 1.6, .7, P.snow, .3); }
  for (let yy = y0, i = 0; yy <= y1; yy += 3.4, i++) { const j = k >= 0 ? Math.sin(k * 20 + i) * (1 - k) * .4 : 0; b.box(x + j, yy, w, 1.35, .3, i % 3 ? P.woodLt : P.wood, .4); }
  b.wash(SHAPE.box, x - 2, (y0 + y1) / 2, w * .6, (y1 - y0) / 2 - 2, withA(P.snow, .75), 2);
}
function drawReeds(b, t, o) {
  const { x, y, w } = o, k = reactK(o, t), sw = wiggle(k, 3, 2.2);
  b.shadow(x + 5, y + 1, w + 4, 2.4, .35);
  for (let i = 0; i < 11; i++) {
    const f = i / 10, sx = x + (f - .5) * w * 2, h = 15 + hash1(i, x | 0) * 11, lean = (hash1(i + 3, x | 0) - .5) * 5 + sw * (.4 + f * .6);
    b.seg(sx, y, sx + lean, y - h, .55, .28, i % 3 ? P.strawDk : P.straw, .5);
    if (i % 3 === 1) b.seg(sx + lean * .3, y - h * .3, sx + lean * .5 + 4 * (i % 2 ? 1 : -1), y - h * .7, .5, .1, P.straw, .4);
    if (i % 2 === 0) { b.ell(sx + lean * .92, y - h + 1.6, .9, 2.6, P.brown, .5, lean * .04); if (i % 4 === 0) b.dot(sx + lean * .92, y - h - .8, .8, P.snow); }
  }
  b.dome(x, y - .4, w + 3, 1.6, P.snow, .4);
}
const FLAME = hex('#f2d27a');
function drawBonfire(b, t, o) {
  const { x, y } = o, k = reactK(o, t), fl = poseAt(t, 7, 3), big = k >= 0 ? (1 - k) * 3 : 0;
  b.glow(x, y - 8, 40, P.sun, .75); b.glow(x, y - 8, 16, P.ochre, .5);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; b.ell(x + Math.cos(a) * 9, y + Math.sin(a) * 2.6, 2.2, 1.5, P.stone, .5); }
  b.seg(x - 8, y - 1, x + 7, y - 4, 1.4, 1.3, P.woodDk, .5); b.seg(x + 8, y - 1, x - 6, y - 4.5, 1.4, 1.3, P.bark, .5);
  b.flags = FIG_FLAGS;
  b.tri(x - 2, y - 8 - big, 5 + big * .4, 7 + (fl === 1 ? 1.4 : 0) + big, .9, P.red, .5, fl === 2 ? .1 : -.08);
  b.tri(x + 2.5, y - 7 - big * .6, 3.6, 5.6 + (fl === 0 ? 1.2 : 0) + big * .6, .7, P.ochre, .4, fl === 1 ? -.12 : .1);
  b.tri(x, y - 6 - big * .4, 2.4, 4 + (fl === 2 ? .9 : 0) + big * .4, .5, FLAME, 0);
  b.flags = 0;
  for (let i = 0; i < 4; i++) { const ph = (t * .7 + i / 4) % 1; b.dot(x + Math.sin(t * 2 + i * 4) * 4 + ph * 3, y - 14 - ph * 26, .5 * (1 - ph) + .2, P.ochre); }
  for (let i = 0; i < 4; i++) { const ph = (t * .18 + i / 4) % 1, r = 3 + ph * 9; b.wash(SHAPE.ell, x + ph * ph * 26 + Math.sin(t + i * 2) * 2, y - 22 - ph * 60, r * 1.2, r, withA(P.smoke, .4 * (1 - ph) * Math.min(1, ph * 6)), r * .7); }
  // the kettle of glögg on the stones
  b.ell(x + 12, y - 3, 3.6, 3, P.black, .6); b.box(x + 12, y - 6, 2.4, .6, .3, P.black, .4); b.seg(x + 15, y - 4, x + 17, y - 6, .45, .35, P.black, 0);
}
function drawRowboat(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 4, .6);
  b.shadow(x + 8, y + 1.5, 26, 4, .5);
  b.at(x + j, y, 1, 1);
  b.dome(0, -5.5, 24, 5.5, P.wood);
  for (let i = 1; i < 4; i++) b.seg(-23 + i * 1.2, -i * 1.5, 23 - i * 1.2, -i * 1.5, .3, .3, P.woodDk, 0);
  b.seg(-23, -.6, 23, -.6, .5, .5, P.woodDk, 0);
  b.dome(-2, -10.6, 18, 2.6, P.snow, .5); b.wash(SHAPE.dome, 6, -10, 9, 1.6, withA(P.snowSh, .45), 2);
  b.reset();
}
function drawBandyGoal(b, t, o) {
  const { x, y } = o, f = o.flip || 1;
  b.shadow(x + 3, y + 1, 7, 2.4, .35);
  b.at(x, y, 1, f);
  for (let i = 0; i < 5; i++) b.seg(-6 + i * 3, -9, -4 + i * 2.6, -.5, .15, .15, withA(P.greyDk, .5), 0);
  b.seg(-6, 0, -6, -9.5, .45, .45, P.white, .5); b.seg(6, 0, 6, -9.5, .45, .45, P.white, .5); b.seg(-6, -9.5, 6, -9.5, .45, .45, P.white, .5);
  b.seg(-6, -9.5, -3, -7, .3, .3, P.white, 0); b.seg(6, -9.5, 3, -7, .3, .3, P.white, 0);
  b.reset();
}
function drawSnowLantern(b, t, o) {
  const { x, y } = o, fl = .8 + Math.sin(t * 9 + x) * .12 + Math.sin(t * 13.7) * .08, k = reactK(o, t);
  b.glow(x, y - 7, 18, P.sun, .85 * fl);
  b.shadow(x + 4, y + 1, 9, 2.2, .35);
  const rows = [[4, 0], [3, 1], [2, 2], [1, 3]];
  for (const [n, r] of rows) for (let i = 0; i < n; i++) {
    const bx = x + (i - (n - 1) / 2) * 4.2, by = y - 2 - r * 3.7;
    b.ell(bx, by, 2.2, 2, P.snow, .5);
    if (i < n - 1 && r < 3) b.dot(bx + 2.1, by + .4, .55 + .2 * fl, withA(P.ochre, fl));
  }
  if (k >= 0 && k < .5) b.ell(x, y - 17 - k * 8, 1.6, 1.6, P.snow, .5);
}
function drawFishBucket(b, t, o) {
  const { x, y } = o;
  b.shadow(x + 3, y + 1, 5, 1.8, .35);
  b.tri(x - 1.5, y - 8, .9, 2, .1, P.blueLt, .4, -.5); b.tri(x + 1.6, y - 8.6, .9, 2, .1, P.blueLt, .4, .4);
  b.trap(x, y - 3.4, 3.2, 4, 3.4, P.blueDk); b.box(x, y - 6.6, 4.2, .6, .3, P.greyDk, .4);
}
function drawWarnSign(b, t, o) {
  const { x, y } = o, k = reactK(o, t), sw = wiggle(k, 3, .2);
  b.shadow(x + 3, y + 1, 4, 1.6, .35);
  b.seg(x, y, x + sw * 8, y - 16, .55, .5, P.woodDk, .4);
  b.at(x + sw * 10, y - 18, 1, 1);
  b.tri(0, 0, 5, 4.4, .6, P.red, .7, sw); b.tri(0, .6, 3.4, 3, .3, P.white, 0, sw);
  b.box(0, .4, .35, 1.4, .2, P.black, 0); b.dot(0, 2.6, .35, P.black);
  b.reset();
}
function drawCrow(b, q = {}) {
  const fl = b.flags; b.flags = FIG_FLAGS; const by = -(q.bob || 0), peck = q.peck ? 1 : 0;
  b.seg(-2.6, -3 + by, -5.6, -4 + by, .9, .5, P.crow, .5);
  b.ell(0, -3.4 + by, 3.4, 2.4, P.crow, .6);
  b.ell(-.6, -3.8 + by, 2.4, 1.2, shade(P.crow, 1.25), 0, -.2);
  const hx = 2.8 + peck * .8, hy = -5.2 + by + peck * 2.2;
  b.ell(hx, hy, 1.7, 1.5, P.crow, .6);
  b.tri(hx + 2, hy + .3, .55, 1.1, .05, P.greyDk, 0, PI / 2);
  b.dot(hx + .6, hy - .4, .35, P.greyLt);
  b.seg(-.4, -1.2 + by, -.6, 0, .25, .25, P.ink, 0); b.seg(.8, -1.2 + by, 1, 0, .25, .25, P.ink, 0);
  b.flags = fl;
}
function drawFox(b, q = {}) {
  const fl = b.flags; b.flags = FIG_FLAGS; const p = q.pose || 0, by = -(q.bob || 0), c = P.fox;
  const lg = (x, a) => { b.seg(x, -4 + by, x + Math.sin(a) * 3, -.5, .8, .6, P.woodDk, .6); };
  lg(-3.6, p ? .5 : -.4); lg(3.4, p ? -.4 : .5);
  b.ell(-9, -6 + by, 5.4, 2.4, c, .8, .35); b.ell(-12.6, -4.4 + by, 1.8, 1.4, P.white, .5, .3);
  b.ell(0, -6 + by, 5.8, 2.8, c);
  lg(-2, p ? -.4 : .5); lg(4.8, p ? .5 : -.4);
  b.ell(5.8, -8.4 + by, 2.6, 2.3, c); b.ell(8.6, -7.6 + by, 2, 1, c, .7, .15); b.ell(6.4, -7 + by, 1.6, 1.2, P.white, 0);
  b.tri(4.8, -11 + by, .9, 1.4, .1, c, .6, -.2); b.tri(6.8, -11.2 + by, .9, 1.4, .1, c, .6, .2);
  b.dot(10.4, -7.8 + by, .45, P.black); b.dot(7, -8.8 + by, .35, P.ink);
  b.flags = fl;
}
// the bather in the ice hole: head and shoulders above the water, splashing, steaming
function drawBather(b, t, o) {
  const q = figPose(o, t), up = poseAt(t, 1.6, 4), f = o.spec;
  b.flags = FIG_FLAGS; b.at(o.x, o.y + 1, 1, o.flip);
  const ay = up === 1 ? -7 : -3;
  b.seg(-4, -4, -7, ay, 1.4, 1.2, P.skin); b.seg(4, -4, 7, ay - (up === 3 ? 3 : 0), 1.4, 1.2, P.skin);
  b.box(0, -3.4, 5.4, 3, 2.6, P.skin);
  drawHead(b, f, (q.tilt || 0), -10.6 - (q.bob || 0) * .5, 4.3, q);
  b.ell(0, -.6, 9, 2.2, withA(P.water, .9), .5);
  b.ring(0, -.6, 7 + up, 1.8 + up * .2, .3, withA(P.blueLt, .7), 0);
  b.reset();
  for (let i = 0; i < 3; i++) { const ph = (t * .3 + i / 3) % 1; b.wash(SHAPE.ell, o.x + Math.sin(t + i * 2) * 3, o.y - 10 - ph * 30, 2 + ph * 6, 2 + ph * 6, withA(P.white, .45 * (1 - ph)), 2); }
  if (up === 1) for (let i = 0; i < 3; i++) b.dot(o.x - 8 - i * 1.6, o.y - 8 - i * 1.4, .6, P.blueLt);
}
// an ice yacht: a plank cross on three runners, a mast and a big sail, its sailor sitting low
function drawIceYacht(b, t, o) {
  const q = figPose(o, t), f = o.flip;
  b.shadow(o.x, o.y + .5, 20, 2.4, .4);
  b.at(o.x, o.y, 1, f);
  b.box(0, -2.2, 18, .9, .3, P.wood, .5); b.seg(-16, 0, 18, 0, .35, .35, P.greyDk, 0); b.seg(17, -2.2, 20, -.4, .5, .4, P.wood, .4);
  b.dot(-14, -.2, .9, P.greyDk); b.dot(2, -.2, .9, P.greyDk); b.dot(17, -.2, .9, P.greyDk);
  b.seg(4, -2.5, 4, -46, .55, .45, P.woodDk, .5);
  b.tri(-6, -24, 9.5, 21, .4, P.cream, 1, .06); b.box(-6, -16, 9, 1.4, .2, P.red, 0, .06);
  b.seg(4, -9, -16, -4, .35, .35, P.woodDk, .3);
  b.at(o.x - 9 * f, o.y - 2, .9, f); drawPerson(b, o.spec, Object.assign({ bob: 3, lf: 3.5, rf: 4.5, ll: 2, rl: 2, ra: 2.2, la: 1.6, lean: -.6 }, q));
  b.reset();
}
function drawSaunaSteam(b, t, o) {
  for (let i = 0; i < 3; i++) { const ph = (t * .25 + i / 3 + o.x * .01) % 1; b.wash(SHAPE.ell, o.x + Math.sin(t * .8 + i) * 2, o.y - 22 - ph * 26, 2 + ph * 5, 2 + ph * 5, withA(P.white, .5 * (1 - ph)), 2); }
}
// ---- the page
const LAKE_LINES = {
  skate: ['Wheee, round we go!', 'Look, no hands!', 'The ice sings today!', 'Mind the crack!'],
  bandy: ['Pass it here!', 'Goal! Goal!', 'My ball!', 'Bandy is the best!'],
};
function horseSleigh(id, y, x0, x1, speed, kid) {
  return fig({ id, kind: 'horse', x: x0, y, update: pacer(x0, x1, y, speed), fps: 4, poses: [{ pose: 0 }, { pose: 1, bob: .5 }], lines: ['Neigh!'], sound: 'neigh',
    pre: (b, t, o, q) => { b.at(o.x - 24 * o.flip, o.y, 1, o.flip); drawFamilySleigh(b); drawPerson(b, FOLK.driver, { bob: 6, ra: 1.7, la: 1.5, mouth: poseAt(t, .7, 3) === 0 ? 1 : 0 }); b.at(o.x - 34 * o.flip, o.y, .72, o.flip); drawPerson(b, kid, { bob: 8, ra: 2.8, la: .5, mouth: 1 }); b.at(o.x, o.y, 1, o.flip); } });
}
function skater(id, spec, a0, extra = {}) {
  const tomte = extra.kind === 'tomte', [x0, y0, f0] = loopAt(a0, 0);
  return fig(Object.assign({ id, spec, kind: 'person', x: x0, y: y0, flip: f0, fps: tomte ? 2 : 1.4, phase: a0 * 3, poses: tomte ? SKATE_T : SKATE, lines: LAKE_LINES.skate, sound: 'swish',
    update: (o, dt, t) => { const [x, y, f] = loopAt(a0, t); o.x = x; o.y = y; o.z = y; o.flip = f; },
    pre: (b, t, o, q) => skateBlades(b, q, o.spec, tomte) }, extra));
}
function buildLake() {
  sceneReset(23);
  // the far shore: trees, the sauna, the boathouse and its jetty, the road
  for (const [x, y, h] of [[40, 366, 70], [140, 360, 56], [420, 362, 58], [540, 368, 66], [700, 362, 50], [1120, 364, 60], [1200, 360, 48], [1460, 366, 64], [1560, 372, 76]]) tree(x, y, h, { noShadow: true });
  birch(600, 420, 60, .04); birch(1040, 418, 66, -.03); birch(1500, 424, 70, .02);
  for (const [x, y, h] of [[60, 430, 96], [176, 424, 70], [470, 418, 78], [1210, 426, 84], [1580, 440, 112]]) tree(x, y, h);
  cottage('sauna', 250, 434, 84, 30, P.woodDk, { windows: [-22], deco: [0], door: 16, chimney: -20, doorC: P.wood, wreath: false, doorLine: 'Close the door, it\'s hot in here!', winLine: 'So steamy!' });
  addObj({ id: 'saunaSteam', x: 266, y: 434, z: 434.2, anim: true, draw: drawSaunaSteam });
  addObj({ id: 'boathouse', x: 1330, y: 438, w: 104, h: 40, draw: drawBoathouse, dur: 2,
    shape: (o, wx, wy, tol) => { const top = o.y - 3 - o.h; return houseHit(wx, wy, tol, o.x, o.w / 2 + 1.5, top, o.y + 1, top - o.h * .72, top + 3, o.w / 2 + 6, 0); },
    poke: (o, wx, wy, t) => {
      if (wy < o.y - 3 - o.h + 2) { puff(o.x, o.y - o.h - 10, 20, { spread: o.w * .4, r: 3.5, vy: 10, g: 60, speed: 16, life: 1.2 }); o.part = 'roof'; return 'slide'; }
      o.part = 'door'; say(o.x, o.y - o.h - 6, 'The boats sleep here till spring.'); return 'door';
    } });
  addObj({ id: 'jetty', x: 1330, y: 528, y0: 442, y1: 528, w: 13, z: 441, draw: drawJetty, poke: () => 'clack', dur: .8 });
  addObj({ id: 'bench1', x: 330, y: 446, draw: drawBench, poke: () => 'clack', dur: .5 });
  bush(110, 446, 10); bush(520, 440, 11); bush(1110, 444, 10); bush(1440, 450, 12);
  fence(700, 900, 412); fence(940, 1080, 412);
  // on the ice: the ice hole by the sauna, the fishing camp, the skating loop, the bandy rink
  addObj({ id: 'vak', x: 352, y: 520, w: 13, draw: drawIceHole, poke: () => 'splash', dur: 1 });
  addObj({ id: 'ladderVak', x: 344, y: 514, z: 514, draw: (b, t, o) => { b.seg(o.x - 3, o.y + 3, o.x - 3, o.y - 10, .45, .45, P.greyLt, .5); b.seg(o.x + 3, o.y + 3, o.x + 3, o.y - 10, .45, .45, P.greyLt, .5); for (let i = 0; i < 3; i++) b.seg(o.x - 3, o.y - i * 4, o.x + 3, o.y - i * 4, .3, .3, P.greyLt, 0); }, poke: () => 'clack', dur: .4 });
  addObj({ id: 'warn', x: 392, y: 502, draw: drawWarnSign, poke: (o) => { say(o.x, o.y - 26, 'Thin ice! Take care!'); return 'clack'; }, dur: 1 });
  for (const [i, x, y, w] of [[0, 150, 640, 7], [1, 205, 600, 6], [2, 262, 668, 7], [3, 420, 690, 6], [4, 120, 712, 6], [5, 470, 618, 6], [6, 600, 806, 6]]) addObj({ id: 'hole' + i, x, y, w, draw: drawIceHole, poke: () => 'plop', dur: 1.1 });
  addObj({ id: 'tent', x: 300, y: 604, draw: drawTent, poke: (o) => { say(o.x, o.y - 30, 'Shh! The fish are listening!'); return 'hum'; }, dur: 1 });
  addObj({ id: 'bucket', x: 240, y: 676, draw: drawFishBucket, poke: () => 'plop', dur: .6 });
  addObj({ id: 'goalL', x: 1112, y: 700, flip: 1, draw: drawBandyGoal, poke: () => 'clack', dur: .4 });
  addObj({ id: 'goalR', x: 1368, y: 700, flip: -1, draw: drawBandyGoal, poke: () => 'clack', dur: .4 });
  addObj({ id: 'iceSled', x: 560, y: 808, draw: (b, t, o) => { b.shadow(o.x + 4, o.y + 1, 12, 2.4, .4); b.at(o.x, o.y, 1, 1); drawSled(b); b.reset(); b.box(o.x - 2, o.y - 6, 2, 2.6, .8, P.red, .6); b.box(o.x + 3, o.y - 5.4, 2.6, 2, .5, P.woodLt, .6); }, poke: () => 'clack', dur: .4 });
  // the near shore: reeds, the bonfire, the upturned boat, snow lanterns, lamps, trees
  for (const [x, y, w] of [[190, 878, 11], [262, 884, 8], [470, 880, 10], [906, 884, 14], [1046, 880, 10], [1470, 878, 12], [1548, 870, 9], [80, 860, 10]]) addObj({ x, y, w, draw: drawReeds, poke: (o) => { puff(o.x, o.y - 18, 6, { spread: o.w, r: 1.8, speed: 8 }); return 'rustle'; }, dur: 1, kind: 'reeds' });
  addObj({ id: 'bonfire', x: 660, y: 930, anim: true, draw: drawBonfire, poke: (o) => { puff(o.x, o.y - 14, 12, { c: P.ochre, r: .9, speed: 40, vy: -40, g: -10, life: 1, grow: 0 }); return 'crackle'; }, dur: 1.2 });
  addObj({ id: 'rowboat', x: 1180, y: 932, draw: drawRowboat, poke: (o) => { say(o.x, o.y - 18, 'Knock knock!'); return 'knock'; }, dur: .8 });
  for (const [x, y] of [[420, 944], [1340, 952], [860, 966]]) addObj({ x, y, anim: true, draw: drawSnowLantern, poke: () => 'jingle', dur: .8, kind: 'lantern' });
  for (const [x, y] of [[300, 906], [1000, 906], [1430, 912]]) addObj({ x, y, draw: drawLantern, poke: () => 'jingle', dur: 1.2 });
  addObj({ id: 'bench2', x: 800, y: 922, draw: drawBench, poke: () => 'clack', dur: .5 });
  addObj({ id: 'skatePair', x: 812, y: 917, z: 917.2, draw: (b, t, o) => { for (const dx of [0, 5]) { b.ell(o.x + dx, o.y - 1.6, 2.6, 1.5, P.black, .6); b.box(o.x + dx, o.y, 3.2, .3, .1, P.greyDk, 0); } }, poke: () => 'clack', dur: .4 });
  for (const [x, y, h] of [[30, 990, 150], [1572, 994, 140], [118, 940, 96], [1490, 962, 100]]) tree(x, y, h);
  birch(360, 996, 116, .03); birch(1100, 998, 104, -.03);
  bush(560, 960, 12); bush(980, 950, 11); bush(1260, 966, 12); bush(220, 952, 12);
  addObj({ id: 'snowman2', x: 1520, y: 908, draw: drawSnowman, poke: () => 'boing', dur: 1 });
  buildLakeFolk();
  // the busy crowd: on the shores and out on the ice, kept off the skating loop, the rink, the lanes and Santa's spots
  crowd({ seed: 202, spots: LAKE_SPOTS,
    zones: [[40, 400, 1560, 442], [40, 895, 1580, 992]], ice: [[120, 470, 1480, 856]],
    reserved: [[430, 512, 1090, 728], [1088, 628, 1398, 762], [220, 478, 1380, 502], [250, 820, 1312, 844], [1060, 534, 1522, 568], [536, 760, 744, 788], [290, 706, 482, 726],
      [416, 394, 672, 416], [748, 392, 1072, 412], [848, 938, 1092, 960], [458, 690, 572, 710], [330, 500, 400, 530], [1318, 440, 1345, 535]],
    groups: { costume: 2, look: 5, chat: 7, walker: 5, dogWalk: 2, kids: 5, snowballs: 1, sing: 1, sledPull: 2, wave: 3, tomte: 5, birds: 2, cat: 1, snowman: 1 },
    iceGroups: { costume: 3, look: 7, pair: 9, chat: 7, glide: 10, fish: 4 },
    props: 10, propKinds: ['tree', 'bush', 'birch', 'snowlantern', 'sled', 'bush'] });
}
function buildLakeFolk() {
  const K = KIDS, F = LAKE_FOLK;
  // the far shore
  fig({ id: 'saunaMan', x: 314, y: 448, spec: F.sauna, fps: 1.2, poses: [{ ra: .3, la: .3 }, { ra: 2.6, la: .3, mouth: 1 }, { ra: .3, la: .3, blink: 1 }], lines: ['Ahh, sauna!', 'Now for the ice hole!', 'Hot, then cold. Lovely!'],
    post: (b, t, o, q, r) => { for (let i = 0; i < 2; i++) { const ph = (t * .4 + i / 2) % 1; b.wash(SHAPE.ell, -1 + ph * 4, -30 - ph * 16, 1.5 + ph * 3, 1.5 + ph * 3, withA(P.white, .5 * (1 - ph)), 1.5); } } });
  fig({ id: 'bather', x: 352, y: 520, z: 520.5, spec: LOOK.bather, look: 'bather', fps: 2, poses: [{ mouth: 1 }, {}, { blink: 1 }], lines: ['Only my beard is white. The rest is blue!', 'Brrr! Lovely!'], shadow: false, draw: drawBather, sound: 'splash', hit: [-9, -18, 9, 2] });
  fig({ id: 'towelWife', x: 378, y: 512, flip: -1, spec: F.towel, fps: 1, poses: [{ ra: 1.9, la: 1.9 }, { ra: 2.1, la: 1.7, mouth: 1 }], lines: ['Out you come, dear!', 'Your towel is warm!'],
    post: (b, t, o, q, r) => { b.box((r.hb[0] + r.hf[0]) / 2, (r.hb[1] + r.hf[1]) / 2 + 4, Math.abs(r.hf[0] - r.hb[0]) / 2 + 1.5, 5, .8, P.white, .6); for (let i = 0; i < 3; i++) b.box((r.hb[0] + r.hf[0]) / 2, (r.hb[1] + r.hf[1]) / 2 + 1.6 + i * 2.6, Math.abs(r.hf[0] - r.hb[0]) / 2 + 1.2, .35, 0, P.red, 0); } });
  horseSleigh('horse2', 358, 60, 1540, 26, K[1]);
  fig({ id: 'fox', kind: 'fox', x: 900, y: 402, update: pacer(760, 1060, 402, 14), fps: 4, poses: [{ pose: 0 }, { pose: 1 }], lines: ['Yip!'], sound: 'yip' });
  fig({ id: 'walker', x: 500, y: 404, spec: F.walker, update: pacer(420, 640, 404, 9), fps: 3, poses: WALK, lines: ['What a view!', 'Lovely skating weather!'] });
  fig({ id: 'walkDog', kind: 'dog', x: 520, y: 406, col: P.greyLt, update: pacer(436, 656, 408, 9), fps: 5, poses: [{ pose: 0, wag: 0 }, { pose: 1, wag: 2, mouth: 1 }], lines: ['Woof!'], sound: 'bark', s: .85 });
  fig({ id: 'boatman', x: 1398, y: 452, spec: F.boatman, fps: 1.6, poses: [{ ra: 1.4, la: 1.2, lean: .5 }, { ra: 1.8, la: 1.6, lean: .5 }], lines: ['Mending oars for spring.', 'Not long now, little boat!'],
    post: (b, t, o, q, r) => { b.seg(r.hb[0] - 2, r.hb[1] + 2, r.hf[0] + 6, r.hf[1] - 3, .55, .5, P.woodLt, .5); b.ell(r.hf[0] + 7.5, r.hf[1] - 3.6, 1.4, 3.6, P.woodLt, .5, -1.1); } });
  fig({ id: 'jettyTomte', kind: 'tomte', x: 1334, y: 530, z: 531, spec: TOMTE, fps: 1, poses: [{ lf: 1, rf: 1 }, { lf: 1, rf: 1, blink: 1 }, { lf: 1, rf: 1, look: 1 }], lines: ['Waiting for the spring boats!', 'I\'m a tomte, not Santa!'], shadow: false });
  fig({ id: 'roofTomte2', kind: 'tomte', x: 1360, y: 384, z: 438.4, spec: TOMTE, fps: 1.4, poses: [{ ra: 2.4 }, { ra: 1.2, mouth: 1 }], shadow: false, lines: ['Snow off the roof!', 'I\'m a tomte, not Santa!'] });
  // the fishing camp
  fig({ id: 'fisher1', x: 146, y: 636, spec: F.fisher, fps: 1, poses: [{ ra: 1.2, lean: .8 }, { ra: 1.4, lean: .8, blink: 1 }, { ra: 1.2, lean: .8 }], lines: ['Not a nibble all day!', 'Shh!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 5, r.hf[1] - 1, .3, .3, P.woodDk, 0); b.seg(r.hf[0] + 5, r.hf[1] - 1, 6, 4, .12, .12, P.inkSoft, 0); } });
  fig({ id: 'fishBoss', x: 258, y: 664, spec: LOOK.fishBoss, look: 'fishBoss', fps: 1.2, poses: [{ ra: 1.2, lean: .6 }, { ra: 2, lean: .4, mouth: 1 }], lines: ['Grey coat, see? Not Santa!', 'Biggest catch on the lake!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 4, r.hf[1] - 2, .3, .3, P.woodDk, 0); b.seg(r.hf[0] + 4, r.hf[1] - 2, 5, 4, .12, .12, P.inkSoft, 0); if (q.ra > 1.6) b.ell(r.hf[0] + 4.6, r.hf[1] + 1, 1, 2.2, P.blueLt, .4); } });
  fig({ id: 'fishKid', kind: 'kid', x: 200, y: 597, spec: K[0], fps: 1.6, poses: [{ ra: 1.4 }, { ra: 1.6, bob: 1, mouth: 1 }, { ra: 1.4 }], lines: ['I caught one! A tiny one!', 'Fishy fishy!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 3, r.hf[1] - 1, .25, .25, P.woodDk, 0); b.seg(r.hf[0] + 3, r.hf[1] - 1, 4.5, 3, .1, .1, P.inkSoft, 0); } });
  fig({ id: 'fishTomte', kind: 'tomte', x: 414, y: 688, spec: TOMTE, fps: 1, poses: [{ ra: 1.2 }, { ra: 1.4, blink: 1 }], lines: ['A fish for the barn cat!', 'I\'m a tomte, not Santa!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 3, r.hf[1] - 1, .2, .2, P.woodDk, 0); b.seg(r.hf[0] + 3, r.hf[1] - 1, 5, 2, .1, .1, P.inkSoft, 0); } });
  for (const [i, x, y, f] of [[0, 226, 690, 1], [1, 286, 694, -1], [2, 196, 680, 1]]) fig({ id: 'crow' + i, kind: 'crow', x, y, flip: f, fps: 2.2, phase: i * 1.4, poses: [{}, { peck: 1 }, { bob: 1.2 }, {}], lines: ['Caw!'], sound: 'caw', shadow: false });
  fig({ id: 'fishCat', kind: 'cat', x: 330, y: 716, col: P.black, update: pacer(300, 470, 716, 10), fps: 4, poses: [{ pose: 0 }, { pose: 1 }], lines: ['Mrrp! (mouth full)'], sound: 'meow',
    post: (b, t, o, q, r) => { b.ell(6.6, -5.6, 2.4, .9, P.blueLt, .4, .2); b.tri(9, -5.2, .7, .9, .1, P.blueLt, .3, PI / 2); } });
  // the skating loop: eleven skaters going round (Santa may be skating with them)
  const ring = [['skate0', F.skaterA], ['skate1', K[1], { kind: 'kid', s: .72 }], ['skate2', FOLK.fiddler], ['skate3', LOOK.skateSack, { look: 'skateSack', lines: ['My sack is full of skates!', 'Red coat, but no beard!'] }],
    ['skate4', F.skaterB], ['skate5', TOMTE, { kind: 'tomte', s: 1 }], ['skate6', F.skaterC], ['skate7', K[4], { kind: 'kid', s: .72 }], ['skate8', FOLK.buyer], ['skate9', FOLK.driver], ['skate10', F.grandpa, { poses: [{ lf: 2, rf: -1, la: -.8, ra: -.8, lean: .6 }, { lf: -1, rf: 2, la: -.8, ra: -.8, lean: .6 }], fps: 1, lines: ['Hands behind, like in my day!'] }]];
  ring.forEach(([id, spec, extra], i) => skater(id, spec, i / ring.length * TAU + (i > 8 ? -.12 : 0), extra || {}));
  // a speed skater, a learner with a chair, grandpa's kicksled, the bandy game
  fig({ id: 'speedSkater', x: 300, y: 490, spec: F.speed, update: pacer(230, 1370, 490, 110), fps: 2.2, poses: [{ lf: 4, rf: -2, rl: 2, la: -1.5, ra: .6, lean: 1.4 }, { lf: -2, rf: 4, ll: 2, la: .6, ra: -1.5, lean: 1.4 }], lines: ['Out of the way!', 'Personal best!'], sound: 'swish',
    pre: (b, t, o, q) => skateBlades(b, q, o.spec) });
  fig({ id: 'chairKid', kind: 'kid', x: 640, y: 770, spec: K[3], update: pacer(560, 720, 772, 6), fps: 2, poses: [{ lf: 1.2, rf: -1, ra: 1.5, la: 1.4, lean: .5 }, { lf: -1, rf: 1.2, ra: 1.4, la: 1.5, lean: .5, tilt: .6 }], lines: ['I can skate! Almost!', 'Don\'t let go, chair!'],
    pre: (b, t, o, q) => { skateBlades(b, q, o.spec); b.box(11, -7, .5, 7, .2, P.wood, .5); b.box(16, -4.5, .5, 4.5, .2, P.wood, .5); b.box(13.5, -9, 4, .8, .3, P.woodLt, .5); b.box(11, -14, .5, 5, .2, P.wood, .5); b.box(11, -18.5, .9, 1.2, .3, P.wood, .5); } });
  fig({ id: 'chairMum', x: 620, y: 776, spec: FOLK.mum, update: pacer(540, 700, 777, 6), fps: 1.6, poses: [{ ra: 1.7, la: .5, mouth: 1 }, { ra: 1.5, la: .5 }], lines: ['Bend your knees!', 'Good, good!'], pre: (b, t, o, q) => skateBlades(b, q, o.spec) });
  fig({ id: 'kickGrandpa', x: 400, y: 830, spec: F.grandpa, update: pacer(260, 1300, 832, 22), fps: 3, poses: [{ rf: -3.5, rl: 2, la: 2, ra: 2, lean: .4 }, { rf: 2, la: 2, ra: 2, lean: .2 }], lines: ['Hold on tight, dear!', 'Just like when we were young!'],
    pre: (b, t, o, q) => { b.at(o.x + 7 * o.s * o.flip, o.y, o.s, o.flip); drawKicksled(b); drawPerson(b, FOLK.grandma, { bob: 9, ra: 2.2, la: 1.6, mouth: poseAt(t, 1, 2) }); b.at(o.x, o.y, o.s, o.flip); } });
  const bandy = [[1150, 668, K[0], 1], [1200, 722, K[2], 1], [1260, 676, K[5], -1], [1300, 730, K[1], -1], [1342, 694, K[4], -1], [1134, 712, K[3], 1]];
  bandy.forEach(([x, y, spec, f], i) => fig({ id: 'bandy' + i, kind: 'kid', x, y, flip: f, spec, fps: 2.4, phase: i, poses: [{ ra: .8, la: .9, lean: .6, lf: 1 }, { ra: 1.8, la: 1.6, lean: .2, rf: 1, mouth: i % 2 }], lines: LAKE_LINES.bandy,
    pre: (b, t, o, q) => skateBlades(b, q, o.spec),
    post: (b, t, o, q, r) => { const [hx, hy] = r.hf, ex = hx + 4, ey = -1; b.seg(hx, hy, ex, ey - 1.4, .3, .3, P.woodDk, 0); b.seg(ex, ey - 1.4, ex + 2.6, ey, .35, .35, P.woodDk, 0); } }));
  addObj({ id: 'ball', x: 1200, y: 700, anim: true, draw: (b, t, o) => { b.shadow(o.x + 1, o.y + .5, 1.6, .6, .35); b.ell(o.x, o.y - 1.2 - (o.hop || 0), 1.3, 1.3, P.red, .5); },
    update: (o, dt, t) => {
      const n = bandy.length, u = t * .9 + (o.kick || 0), i = ((Math.floor(u) % n) + n) % n, j = (i + 2) % n, f = u % 1, a = bandy[i], c = bandy[j];
      o.x = lerp(a[0] + 6 * a[3], c[0] + 6 * c[3], f); o.y = lerp(a[1], c[1], f); o.z = o.y; o.hop = Math.sin(f * PI) * (o.kick ? 3 : 0);
    }, poke: (o) => { o.kick = (o.kick || 0) + .5; return 'thock'; }, dur: .4, hit: [-4, -6, 4, 2] });
  fig({ id: 'bandyDog', kind: 'dog', x: 1240, y: 700, col: P.ochre, fps: 6, poses: [{ pose: 0, wag: 0, mouth: 1 }, { pose: 1, wag: 2 }], lines: ['Woof! My ball!'], sound: 'bark', s: .8,
    update: (o, dt, t) => { const ball = Scene.byId.ball; if (!ball) return; const dx = ball.x - 8 - o.x, dy = ball.y + 6 - o.y; o.x += dx * Math.min(1, dt * 2.2); o.y += dy * Math.min(1, dt * 2.2); o.z = o.y; if (Math.abs(dx) > .5) o.flip = dx > 0 ? 1 : -1; } });
  // the bonfire on the near shore
  fig({ id: 'fireA', x: 626, y: 924, spec: LAKE_FOLK.fire1, fps: 1.3, poses: [{ ra: 1.5, la: 1.4 }, { ra: 1.6, la: 1.5, mouth: 1 }], lines: ['Warm hands, happy heart!', 'Ooh, toasty!'] });
  fig({ id: 'fireB', x: 698, y: 920, flip: -1, spec: LAKE_FOLK.fire2, fps: 1.1, poses: [{ ra: 1.5, la: 1.3 }, { ra: 1.4, la: 1.5, blink: 1 }], lines: ['A cup of glögg?', 'Mind your mittens, they\'ll singe!'] });
  fig({ id: 'korvKid', kind: 'kid', x: 640, y: 950, spec: K[2], fps: 1.4, poses: [{ ra: 1.8 }, { ra: 2, mouth: 1 }], lines: ['My sausage is burnt!', 'Mmm!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 11, r.hf[1] - 4, .25, .25, P.woodDk, 0); b.seg(r.hf[0] + 9.4, r.hf[1] - 3.4, r.hf[0] + 11.6, r.hf[1] - 4.2, .7, .7, P.redDk, .4); } });
  fig({ id: 'fireTomte', kind: 'tomte', x: 676, y: 948, flip: -1, spec: TOMTE, fps: 1.2, poses: [{ ra: 1.6, la: 1.6 }, { ra: 1.6, la: 1.6, blink: 1 }], lines: ['Toasting my toes!', 'I\'m a tomte, not Santa!'] });
  fig({ id: 'gloggMan', x: 602, y: 942, spec: FOLK.lot, fps: 1.2, poses: [{ ra: 2.4, mouth: 1 }, { ra: 1.4 }], lines: ['Skål!', 'Hot glögg on a cold day!'], post: (b, t, o, q, r) => { b.trap(r.hf[0] + .5, r.hf[1] - 1, 1.2, 1.5, 1.6, P.cream, .5); } });
  // the near shore: a lost skate, snow-lantern builders, a mum and baby, a sledding dad
  fig({ id: 'lostSkate', x: 776, y: 924, spec: FOLK.chat2, fps: 1.3, poses: [{ ra: .6, la: .4, lean: .7, look: 1 }, { ra: 2.4, la: .3, mouth: 1 }], lines: ['Has anyone seen my other skate?', 'One skate is no skates!'], pre: (b, t, o, q) => { b.ell(-2, -1.4, 2.6, 1.5, P.black, .6); b.box(-2, .2, 3.2, .3, .1, P.greyDk, 0); } });
  fig({ id: 'lanternKid', kind: 'kid', x: 446, y: 948, flip: -1, spec: K[4], fps: 1, poses: [{ ra: 2.2, la: 2 }, { ra: 1.4, la: 1.2, mouth: 1 }], lines: ['One more snowball on top!', 'Our lantern is the prettiest!'],
    post: (b, t, o, q, r) => { if (q.ra > 2) b.ell(r.hf[0] + .6, r.hf[1] - 1.4, 2, 1.8, P.snow, .5); } });
  fig({ id: 'lanternKid2', kind: 'kid', x: 1318, y: 958, spec: K[1], fps: .9, poses: [{ ra: 1.2 }, { ra: 1.4, blink: 1 }, { ra: 2.4, mouth: 1 }], lines: ['Look, it glows!', 'A candle inside!'] });
  fig({ id: 'pullDad', x: 900, y: 948, spec: FOLK.chat1, update: pacer(860, 1080, 950, 10), fps: 3, poses: WALK, lines: ['Hold on, little one!', 'Off to the bonfire!'],
    pre: (b, t, o, q) => { b.seg(-3.2, -12.5, -15, -3.6, .2, .2, P.woodDk, 0); b.at(o.x - 22 * o.flip, o.y, .72, o.flip); drawSled(b); drawPerson(b, K[5], { bob: 3.5, ll: 3, rl: 3, lf: 3, rf: 4.5, ra: 2.6, la: 1.6, mouth: 1 }); b.at(o.x, o.y, 1, o.flip); } });
  fig({ id: 'shoreRobin', kind: 'bird', robin: true, x: 1480, y: 880, s: 1, fps: 2, poses: [{}, { bob: .5 }, {}, { peck: 1 }], lines: ['Tweet!'], sound: 'chirp', shadow: false });
  for (const [i, dx] of [[0, -6], [1, 4]]) fig({ id: 'reedBird' + i, kind: 'bird', x: 1046 + dx, y: 862 - i * 3, z: 880.1, s: .8, flip: i ? -1 : 1, fps: 3, phase: i, poses: [{}, { peck: 1 }, {}, { bob: 1 }], lines: ['Cheep!'], sound: 'chirp', shadow: false });
  // more life on the ice: an ice yacht, a spinning skater, a chain of children, a dog that can't stand up,
  // the man who measures the ice, bandy fans, the cocoa seller
  fig({ id: 'iceYacht', x: 1200, y: 556, spec: LAKE_FOLK.speed, update: pacer(1090, 1500, 556, 70), fps: 2, poses: [{}, { mouth: 1 }], lines: ['Fair wind today!', 'Ahoy, skaters!'], sound: 'swish', shadow: false, draw: drawIceYacht });
  fig({ id: 'spinner', x: 760, y: 612, spec: LAKE_FOLK.skaterA, fps: 2, poses: [{ ra: 2.9, la: 2.9, rf: -1, rl: 2 }, { ra: 2.6, la: 2.7, rf: -1, rl: 2, mouth: 1 }], lines: ['Look, a pirouette!', 'Round and round and round!'], sound: 'swish',
    update: (o, dt, t) => { o.flip = poseAt(t, 3.2, 2) ? 1 : -1; }, pre: (b, t, o, q) => skateBlades(b, q, o.spec) });
  [K[5], K[2], K[3]].forEach((spec, i) => fig({ id: 'train' + i, kind: 'kid', spec, x: 900, y: 650, fps: 1.6, phase: i, poses: [{ ra: 1.4, la: 1.4, lf: 1.5, rf: -1, lean: .5 }, { ra: 1.4, la: 1.4, lf: -1, rf: 1.5, lean: .5, mouth: 1 }], lines: ['Choo choo!', 'Hold on!', 'Faster, faster!'], sound: 'giggle',
    update: (o, dt, t) => { const a = -t * .5 - i * .32; o.x = 900 + Math.cos(a) * 64; o.y = 652 + Math.sin(a) * 22; o.z = o.y; o.flip = Math.sin(a) > 0 ? 1 : -1; }, pre: (b, t, o, q) => skateBlades(b, q, o.spec) }));
  fig({ id: 'slideDog', kind: 'dog', x: 520, y: 700, col: P.brown, update: pacer(470, 560, 700, 7), fps: 3, poses: [{ pose: 1, wag: 2 }, { pose: 0, wag: 0, mouth: 1 }, { pose: 1, bob: -.8 }], lines: ['Woof?! It\'s slippery!'], sound: 'bark', s: .8 });
  fig({ id: 'augerMan', x: 472, y: 594, spec: LOOK.oldBlue, look: 'oldBlue', fps: 2, poses: [{ ra: 1.5, la: 1.3, lean: .4 }, { ra: 1.3, la: 1.5, lean: .4 }], lines: ['Twelve centimetres. Safe as houses!', 'Blue coat, see? Not Santa.'],
    post: (b, t, o, q, r) => { const x = r.hf[0] + 1; b.seg(x, r.hf[1] - 3, x, 0, .45, .45, P.greyDk, 0); b.seg(x - 3.4 + q.ra, r.hf[1] - 3, x + 3.4 - q.ra, r.hf[1] - 3, .45, .45, P.wood, .4); } });
  fig({ id: 'fan1', x: 1210, y: 772, spec: FOLK.basket, fps: 2.2, poses: [{ ra: 2.9, la: 2.7, mouth: 1 }, { ra: 1, la: .8 }], lines: ['Go on, score!', 'Hurrah!'] });
  fig({ id: 'fan2', kind: 'kid', x: 1232, y: 776, spec: K[0], fps: 2.6, phase: 1, poses: [{ ra: 2.8, bob: 1.4, mouth: 1 }, { ra: 2.2 }], lines: ['Go, go, go!'] });
  fig({ id: 'cocoa', x: 1050, y: 520, spec: FOLK.korv, fps: 1.4, poses: [{ ra: 1.8, mouth: 1 }, { ra: 1.2 }], lines: ['Hot chocolate! Hot chocolate!', 'With cream on top!'],
    pre: (b, t, o, q) => { b.at(o.x + 13 * o.flip, o.y, 1, o.flip); drawKicksled(b); b.box(3.5, -12, 4, 3, .6, P.red, .6); b.box(3.5, -15.4, 1.6, .9, .3, P.greyDk, .4); b.at(o.x, o.y, 1, o.flip); } });
  addObj({ id: 'mitten', x: 420, y: 772, draw: (b, t, o) => { b.ell(o.x, o.y - 1.4, 2.2, 1.6, P.red, .5, .3); b.ell(o.x + 2, o.y - 2.6, .7, 1.1, P.red, .4, .6); b.box(o.x - 1.5, o.y - .4, 1.2, .6, .2, P.white, 0, .3); },
    poke: (o) => { say(o.x, o.y - 10, 'Somebody\'s lost a mitten!'); return 'crunch'; }, dur: .4, hit: [-5, -6, 5, 2] });
  fig({ id: 'hare2', kind: 'hare', x: 1500, y: 980, s: 1, fps: 1.8, poses: [{ pose: 0 }, { pose: 1 }], lines: ['Skiing on the lake? Never!'], sound: 'giggle' });
}
// where Santa hides on the lake
const LAKE_SKATE_A = 5.5 / 11 * TAU;
const LAKE_SPOTS = [
  { id: 'skaters', mode: 'full', diff: 2, hint: 'skating with the crowd', move: t => loopAt(LAKE_SKATE_A, t),
    pose: t => SKATE[poseAt(t, 1.4, 2, 1)], pre: (b, t, q) => skateBlades(b, q, SANTA_F) },
  { id: 'bonfire', mode: 'full', x: 716, y: 940, flip: -1, diff: 1, hint: 'warming his hands at the bonfire', reveal: [716, 950] },
  { id: 'tent', mode: 'head', x: 311, y: 594, z: 603.5, flip: 1, diff: 2, hint: 'behind the fishing tent', reveal: [324, 622] },
  { id: 'boathouse', mode: 'head', x: 1276, y: 420, z: 437.5, flip: -1, diff: 2, hint: 'round the boathouse', reveal: [1262, 452] },
  { id: 'sauna', mode: 'door', host: 'sauna', diff: 3, hint: 'in the sauna doorway', reveal: [280, 452] },
  { id: 'reeds', mode: 'cap', x: 903, y: 878, z: 883.9, flip: 1, diff: 3, hint: 'in the reeds', reveal: [900, 906] },
  { id: 'boat', mode: 'boots', x: 1168, y: 934, z: 932.1, flip: -1, diff: 3, hint: 'under the old rowboat', reveal: [1146, 952] },
];
