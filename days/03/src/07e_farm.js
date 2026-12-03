// =====================================================================================
//  Page 4, the farm: the big red barn with its hayloft, the farmhouse, the stable, the hen house,
//  the pig pen and the paddock full of cows and sheep, the barn tomte's Christmas porridge,
//  haystacks, the pump, frozen laundry, the woodshed and the sheaf of oats for the birds.
//  The afternoon is getting on: the sun is low and warm over the fields on the right.
// =====================================================================================
function buildFarmBackdrop(b) {
  const W = WORLD.w, H = WORLD.h, hz = WORLD.horizon, rng = new RNG(41);
  b.clear(); b.reset();
  paintSky(b, rng, { sun: [1330, 300], warm: .75, clouds: [[220, 96, 180], [640, 74, 200], [1060, 120, 170], [1450, 92, 140], [880, 168, 110]],
    far: [[140, 230, 64], [520, 250, 58], [900, 240, 76], [1280, 260, 60], [1580, 200, 70]], near: [[20, 190, 36], [360, 230, 30], [700, 180, 42], [1040, 250, 28], [1380, 200, 40], [1640, 160, 34]] });
  // the neighbours' farms on the far hills
  for (const [x, s] of [[470, 1], [1120, .8], [1490, .7]]) {
    const y = hz + 14;
    b.box(x, y - 4 * s, 11 * s, 4 * s, .2, P.falu, .5); b.trap(x, y - 10 * s, 13 * s, 6 * s, 2.4 * s, P.roof, .5); b.trap(x, y - 10.6 * s, 13.4 * s, 6 * s, 1.8 * s, P.snow, 0);
    b.box(x + 30 * s, y - 3.5 * s, 6 * s, 3.5 * s, .2, YELLOW, .5); b.trap(x + 30 * s, y - 8.6 * s, 7.5 * s, 3 * s, 1.7 * s, P.roof, .5); b.trap(x + 30 * s, y - 9 * s, 7.6 * s, 3 * s, 1.3 * s, P.snow, 0);
  }
  // the snowfield, the fields' fence lines and the far road
  b.box(W / 2, (hz + 18 + H + 60) / 2, W / 2 + 120, (H + 60 - hz - 18) / 2, 0, P.snow, 0);
  b.wash(SHAPE.box, W / 2, hz + 24, W / 2 + 120, 7, withA(P.snowSh, .22), 18);
  for (const [x0, x1, y0, y1] of [[0, 640, 338, 346], [700, 1600, 344, 336], [80, 560, 396, 404], [1040, 1600, 400, 392]]) {
    for (let x = x0; x <= x1; x += 13) { const y = lerp(y0, y1, (x - x0) / (x1 - x0)); b.seg(x, y, x, y - 5, .45, .4, withA(P.woodDk, .55), 0); }
    b.seg(x0, y0 - 3.4, x1, y1 - 3.4, .3, .3, withA(P.woodDk, .45), 0);
  }
  for (let x = -40; x < W + 60; x += 60) b.wash(SHAPE.ell, x, 362 + Math.sin(x * .006) * 3, 54, 8, withA(P.trodden, .5), 6);
  for (let x = 0; x < W; x += 40) for (const dy of [357, 359.5, 365, 367.5]) b.seg(x, dy + Math.sin(x * .006) * 3, x + 42, dy + Math.sin((x + 42) * .006) * 3, .3, .3, withA(P.snowSh, .6), 0);
  // drift shadows away from the yard
  for (let i = 0; i < 40; i++) {
    const x = rng.range(-40, W + 40), y = rng.range(hz + 60, H + 10);
    if (Math.abs(x - 800) < 470 && Math.abs(y - 600) < 110) continue;
    b.wash(SHAPE.ell, x, y, rng.range(30, 90), rng.range(3.5, 7), withA(P.snowSh, rng.range(.16, .3)), 8);
  }
  // the trodden farmyard, the paths between the buildings and the lane along the front
  b.wash(SHAPE.ell, 800, 590, 470, 110, withA(P.trodden, .45), 40);
  for (const [x1, y1, x2, y2] of [[254, 470, 360, 560], [1250, 478, 1150, 600], [1480, 532, 1380, 600], [190, 790, 400, 640], [920, 508, 960, 600], [640, 700, 640, 860], [1130, 760, 1100, 860], [820, 380, 820, 500]])
    for (let i = 0; i <= 8; i++) b.wash(SHAPE.ell, lerp(x1, x2, i / 8), lerp(y1, y2, i / 8), 15, 7, withA(P.trodden, .45), 6);
  for (let x = -40; x < W + 60; x += 60) b.wash(SHAPE.ell, x, 874 + Math.sin(x * .007) * 5, 52, 13, withA(P.trodden, .5), 8);
  // sledge tracks from the road down to the barn port, and round the yard
  for (const dx of [-9, 9]) for (let i = 0; i < 12; i++) { const f0 = i / 12, f1 = (i + 1) / 12; b.seg(820 + dx * lerp(.4, 1, f0), lerp(370, 512, f0), 820 + dx * lerp(.4, 1, f1), lerp(370, 512, f1), .3, .3, withA(P.snowSh, .6), 0); }
  for (const r of [0, 6]) for (let i = 0; i < 40; i++) { const a0 = -.2 + i / 40 * 2.7, a1 = a0 + 2.7 / 40; b.seg(800 + Math.cos(a0) * (130 + r), 600 + Math.sin(a0) * (40 + r * .3), 800 + Math.cos(a1) * (130 + r), 600 + Math.sin(a1) * (40 + r * .3), .3, .3, withA(P.snowSh, .55), 0); }
  // footprints across the yard, hen tracks by the hen house, a hare's hops across the field
  for (let i = 0; i < 150; i++) { const a = rng.range(0, TAU), r = Math.sqrt(rng.next()); b.ell(800 + Math.cos(a) * r * 440, 600 + Math.sin(a) * r * 100, 1, .55, withA(P.snowSh, .45), 0); }
  for (let i = 0; i < 36; i++) {
    const x = rng.range(1380, 1580), y = rng.range(540, 600), a = rng.range(-.5, .5);
    for (const da of [-.5, 0, .5]) b.seg(x, y, x + Math.cos(a + da - PI / 2) * 2, y + Math.sin(a + da - PI / 2) * 1.2, .2, .2, withA(P.snowSh, .7), 0);
  }
  for (let i = 0; i < 16; i++) { const x = 60 + i * 26, y = 760 - i * 4 + (i % 2) * 3; b.ell(x, y, 1.2, .6, withA(P.snowSh, .5), 0); b.ell(x + 4, y + 1, 1.4, .7, withA(P.snowSh, .5), 0); }
  // snow banked against the paddock and the pig pen
  b.wash(SHAPE.ell, 1180, 660, 190, 80, withA(P.trodden, .35), 30);
  b.wash(SHAPE.ell, 1475, 656, 80, 40, withA(hex('#d9cbb5'), .45), 16);
  return b.bake();
}
// ---- farm folk: each look-alike shares one or two of Santa's tells
LOOK.farmWife = { coat: P.red, trim: P.white, long: true, apron: P.white, belly: 1, hat: 'kerchief', hatC: P.cream, mitt: P.cream, boots: P.black };
LOOK.farmHand = { coat: P.blue, sack: true, sackC: P.cream, belly: .9, hat: 'cap', hatC: P.greyDk, legs: P.brown, boots: P.black, mitt: P.ochre, beard: P.wood };
LOOK.farmOld = { coat: P.brown, beard: P.white, hair: P.greyLt, belly: 1, hat: 'fur', hatC: P.greyDk, legs: P.greyDk, boots: P.black, mitt: P.red };
LOOK.farmMilker = { coat: P.greyLt, beard: P.white, hair: P.greyLt, hat: 'stocking', hatC: P.red, hatTrim: P.white, legs: P.blueDk, boots: P.black, mitt: P.red, apron: P.cream };
LOOK.farmBoy = { coat: P.red, trim: P.white, beard: P.white, hat: 'tomte', hatC: P.red, legs: P.greyDk, boots: P.black, mitt: P.red, head: 1.18 };
LOOK.farmWood = { coat: P.red, belly: 1, hat: 'fur', hatC: P.black, legs: P.greyDk, boots: P.black, mitt: P.ochre, beard: P.brown };
const FARM_FOLK = {
  laundry: { coat: P.blue, long: true, apron: P.white, hat: 'kerchief', hatC: P.red, mitt: P.cream, boots: P.black },
  fork: { coat: P.red, hat: 'cap', hatC: P.greyDk, legs: P.blueDk, boots: P.black, mitt: P.ochre, beard: P.wood },
  chaser: { coat: P.moss, hat: 'stocking', hatC: P.red, hatTrim: P.white, legs: P.brown, boots: P.black, mitt: P.red, scarf: P.mustard, belly: .5 },
  loader: { coat: P.greyDk, hat: 'fur', hatC: P.brown, legs: P.black, boots: P.black, mitt: P.red, scarf: P.red },
  hamDad: { coat: P.redDk, hat: 'fur', hatC: P.black, legs: P.greyDk, boots: P.black, mitt: P.ochre, beard: P.brown },
  hamMum: { coat: P.plum, long: true, hat: 'bonnet', hatC: P.red, hatTrim: P.white, mitt: P.cream, boots: P.black, hair: P.ochre },
  stableBoy: { coat: P.mustard, hat: 'cap', hatC: P.red, legs: P.blueDk, boots: P.brown, mitt: P.red, hair: P.ochre },
  pigMan: { coat: P.brown, hat: 'cap', hatC: P.greyDk, legs: P.blueDk, boots: P.black, apron: P.cream, mitt: P.ochre, belly: .6 },
  grandpa: { coat: P.greyLt, hat: 'fur', hatC: P.brown, legs: P.greyDk, boots: P.black, mitt: P.red, beard: P.greyLt, belly: .4 },
  maid: { coat: P.red, long: true, apron: P.cream, hat: 'kerchief', hatC: P.blue, mitt: P.ochre, boots: P.brown },
  tomteMum: { coat: P.blueDk, hatC: P.red, beard: P.skin, legs: P.greyDk, boots: P.black, mitt: P.red, belt: true },
  tomteKid: { coat: P.moss, hatC: P.red, beard: P.skin, legs: P.greyDk, boots: P.brown, mitt: P.red },
};
// ---- farm animals, drawn facing +x at their feet like the folk
function farmDrawCow(b, q, col = P.white, spot = P.black) {
  const fl = b.flags; b.flags = FIG_FLAGS; const p = q.pose || 0, by = -(q.bob || 0), g = q.graze ? 1 : 0, dk = shade(col, .86);
  const leg = (x, a, c) => { const fx = x + Math.sin(a) * 3; b.seg(x, -10 + by, fx, -1.6, 1.7, 1.4, c, .7); b.ell(fx + .3, -.9, 1.5, .9, P.black, .5); };
  leg(-8, p ? .3 : -.2, dk); leg(7, p ? -.2 : .3, dk);
  b.path([-12, -17 + by, -14, -11 + by, -14.4, -5.5 + by], .7, .5, col, .5); b.ell(-14.4, -4.8 + by, 1, 1.5, spot, .4);
  b.ell(0, -14 + by, 13, 6.6, col);
  b.ell(-5, -16 + by, 4.2, 3, spot, 0, .3); b.ell(4.4, -12.4 + by, 3, 2.2, spot, 0, -.2); b.ell(-10, -12 + by, 2, 2.6, spot, 0);
  b.ell(1, -7.8 + by, 2.4, 1.4, P.rose, .4);
  leg(-5, p ? -.2 : .3, col); leg(9, p ? .3 : -.2, col);
  const hx = g ? 15.5 : 14.5, hy = (g ? -7.5 : -19) + by;
  b.seg(9, -16 + by, hx - 2, hy + 1, 4, 3, col);
  b.ell(hx - 2.8, hy - 1.2, 1.9, .8, col, .5, -.4);
  b.ell(hx, hy, 3.6, 3.2, col, 1, g ? 1 : .3);
  b.ell(hx - .6, hy - .6, 1.8, 1.4, spot, 0);
  b.ell(hx + 2.5, hy + (g ? 2.6 : 1.8), 2.2, 1.8, P.rose, .6, g ? 1 : .3);
  b.dot(hx + 3.2, hy + (g ? 3.2 : 1.9), .35, P.ink); b.dot(hx + .8, hy - .4, .45, P.ink);
  b.seg(hx - 1, hy - 2.6, hx - 2.8, hy - 5, .55, .3, P.cream, .3); b.seg(hx + .8, hy - 2.8, hx + 1.4, hy - 5.4, .55, .3, P.cream, .3);
  if (q.mouth) b.ell(hx + 2.8, hy + (g ? 4 : 3.2), .8, .5, P.redDk, 0);
  if (q.bell) { b.seg(hx - 3, hy + 2, hx - 1, hy + 4, .4, .4, P.redDk, 0); b.dot(hx - 1, hy + 5, 1, P.ochre); }
  b.flags = fl;
}
function farmDrawSheep(b, q) {
  const fl = b.flags; b.flags = FIG_FLAGS; const p = q.pose || 0, by = -(q.bob || 0), g = q.graze ? 1 : 0;
  const leg = (x, a) => b.seg(x, -4 + by, x + Math.sin(a) * 1.6, -.4, .7, .6, P.black, .4);
  leg(-4, p ? .3 : -.2); leg(3, p ? -.2 : .3);
  b.ell(0, -7 + by, 7, 4.4, P.cream);
  for (let i = 0; i < 6; i++) b.ell(-5.2 + i * 2.1, -10.2 + by + (i % 2) * .7, 2.2, 1.8, P.cream, .45);
  b.ell(-6.6, -7 + by, 1.8, 2.6, P.cream, .4);
  b.wash(SHAPE.ell, 1.5, -5 + by, 4.6, 1.8, withA(P.strawDk, .25), 1.5);
  leg(-2.4, p ? -.2 : .3); leg(4.6, p ? .3 : -.2);
  const hx = g ? 8 : 7.4, hy = (g ? -3.6 : -9.6) + by;
  b.ell(hx - 2.2, hy - .8, 1.5, .6, P.greyDk, .4, -.5);
  b.ell(hx, hy, 2.1, 2.5, P.greyDk, .7, g ? 1 : .4);
  b.ell(hx - .9, hy - 2.1, 1.6, 1.1, P.cream, .4);
  b.dot(hx + .6, hy - .5, .35, P.white); b.dot(hx + .7, hy - .5, .18, P.ink);
  if (q.mouth) b.ell(hx + 1.4, hy + 1.6, .5, .35, P.redDk, 0);
  b.flags = fl;
}
function farmDrawGoat(b, q, col = P.woodLt) {
  const fl = b.flags; b.flags = FIG_FLAGS; const p = q.pose || 0, by = -(q.bob || 0), g = q.graze ? 1 : 0, dk = shade(col, .85);
  const leg = (x, a, c) => { b.seg(x, -6 + by, x + Math.sin(a) * 2, -.6, .8, .6, c, .5); b.dot(x + Math.sin(a) * 2, -.4, .7, P.black); };
  leg(-4, p ? .3 : -.2, dk); leg(3.4, p ? -.2 : .3, dk);
  b.tri(-6.4, -10.4 + by, .8, 1.6, .1, col, .4, -.6);
  b.ell(0, -8.4 + by, 6.2, 3.4, col);
  b.ell(-1, -9.6 + by, 3, 1.6, P.white, 0);
  leg(-2.2, p ? -.2 : .3, col); leg(5, p ? .3 : -.2, col);
  const hx = g ? 9 : 7.8, hy = (g ? -5 : -14.6) + by;
  b.seg(4, -9.6 + by, hx - 1, hy + 1, 1.9, 1.4, col);
  b.path([hx - .6, hy - 1.6, hx - 2.6, hy - 4.4, hx - 4.6, hy - 4], .5, .3, P.greyDk, .3);
  b.ell(hx - 2.2, hy - .2, 1.5, .6, col, .4, -.3);
  b.ell(hx, hy, 2.2, 1.8, col, .8, .5);
  b.ell(hx + 1.8, hy + 1.3, 1.3, 1, col, .5, .5);
  b.tri(hx + .9, hy + 3.2, .6, 1.3, .1, P.white, .3, PI);
  b.dot(hx + .4, hy - .6, .35, P.ink);
  if (q.mouth) b.ell(hx + 2.4, hy + 1.8, .5, .35, P.redDk, 0);
  b.flags = fl;
}
function farmDrawHen(b, q, col = P.woodLt, rooster = false) {
  const fl = b.flags; b.flags = FIG_FLAGS; const by = -(q.bob || 0), peck = q.peck ? 1 : 0;
  b.seg(-.4, -1.4 + by, -.6, 0, .22, .22, P.ochre, 0); b.seg(.8, -1.4 + by, 1, 0, .22, .22, P.ochre, 0);
  if (rooster) { b.path([-2.4, -4 + by, -4.6, -7.4 + by, -5.6, -5 + by, -4.4, -2.6 + by], .9, .5, P.spruceDk, .4); b.path([-2.4, -3.6 + by, -4, -6 + by, -4.4, -3.4 + by], .6, .4, P.redDk, .3); }
  else b.tri(-2.8, -4.6 + by, 1.2, 1.6, .2, col, .4, -.4);
  b.ell(0, -3.2 + by, 3.1, 2.5, col, .6);
  b.ell(-.5, -3.4 + by, 1.9, 1.1, shade(col, .82), 0, -.2);
  const hx = 2.3 + peck * 1, hy = (rooster ? -6.6 : -5.8) + by + peck * 2.4;
  b.ell(hx, hy, 1.35, 1.35, col, .5);
  b.ell(hx - .2, hy - 1.4, rooster ? 1.4 : .8, rooster ? 1 : .55, P.red, 0);
  b.dot(hx + .9, hy + 1.1, rooster ? .55 : .35, P.red);
  b.tri(hx + 1.6, hy + .2, .4, .7, .05, P.ochre, 0, PI / 2);
  b.dot(hx + .45, hy - .25, .28, P.ink);
  b.flags = fl;
}
function farmDrawGoose(b, q) {
  const fl = b.flags; b.flags = FIG_FLAGS; const p = q.pose || 0, by = -(q.bob || 0), flap = q.flap ? Math.sin(p * PI + .6) : 0;
  b.seg(-.6, -3 + by, -.6 - p, 0, .35, .35, P.carrot, 0); b.seg(1, -3 + by, 1 + p, 0, .35, .35, P.carrot, 0);
  b.ell(-.6 - p, .1, 1, .35, P.carrot, 0); b.ell(1.4 + p, .1, 1, .35, P.carrot, 0);
  b.tri(-5.6, -7 + by, 1.6, 1.4, .2, P.white, .5, -.9);
  b.ell(0, -6 + by, 5.6, 3.2, P.white);
  if (q.flap) { b.ell(-1, -10 + by - flap * 2, 5, 1.6, P.white, .6, -.5 - flap * .4); b.ell(-.4, -9 + by, 4.2, 1.4, P.snowMid, .5, -.2 + flap * .3); }
  else b.ell(-.8, -6.4 + by, 3.6, 1.8, P.snowMid, .4, -.15);
  const st = q.stretch ? 1 : 0, hx = 5.4 + st * 4, hy = (st ? -8.4 : -13.4) + by;
  b.seg(3.4, -7 + by, hx - .4, hy + 1, 1.5, 1.1, P.white, .7);
  b.ell(hx, hy, 1.7, 1.5, P.white, .7);
  b.tri(hx + 2.2, hy + .4, .6, 1.2, .1, P.carrot, .3, PI / 2);
  if (q.mouth) b.tri(hx + 2.2, hy + 1.2, .4, .9, .1, P.redDk, 0, PI / 2 + .4);
  b.dot(hx + .5, hy - .4, .35, P.ink);
  b.flags = fl;
}
const FARM_SHADOW = { cow: [15, 3], sheep: [8, 1.8], goat: [7, 1.6], hen: [3, .9], goose: [5.5, 1.4] };
function farmDrawFig(b, t, o) {
  const sh = FARM_SHADOW[o.kind]; if (!sh) return drawFigObj(b, t, o);
  const q = figPose(o, t), s = o.s;
  if (o.shadow !== false) b.shadow(o.x + 3 * s * o.flip, o.y + .5, sh[0] * s, sh[1] * s, .45);
  b.at(o.x, o.y, s, o.flip);
  if (o.pre) o.pre(b, t, o, q);
  if (o.kind === 'cow') farmDrawCow(b, q, o.col, o.spot);
  else if (o.kind === 'sheep') farmDrawSheep(b, q);
  else if (o.kind === 'goat') farmDrawGoat(b, q, o.col);
  else if (o.kind === 'hen') farmDrawHen(b, q, o.col, o.rooster);
  else farmDrawGoose(b, q);
  if (o.post) o.post(b, t, o, q);
  b.reset();
}
const farmFig = o => fig(Object.assign({ draw: farmDrawFig }, o));
// ---- the big red barn: a long falu wall, a cross gable over the port with the hayloft, a person door
function farmDrawBarn(b, t, o) {
  const { x, y, w, h, gw } = o, hw = w / 2, base = y - 4, top = base - h, rh = h * .8, k = reactK(o, t);
  o.doorK = o.part === 'door' ? k : -1;
  const slide = o.part === 'roof' ? k : -1, port = o.part === 'port' && k >= 0 ? Math.sin(Math.min(1, k * 1.3) * PI) : 0;
  b.shadow(x + hw * .4 + 12, y + 3, hw + 18, 9, .5);
  b.box(x, y - 2.4, hw + 1.5, 2.8, 1, P.stone, .8);
  for (let i = 0; i < Math.floor(w / 12); i++) b.ell(x - hw + 6 + i * 12, y - 2.4 + (i % 2) * .5, 2.6, 1.2, P.stoneDk, 0);
  b.box(x, base - h / 2, hw, h / 2, .5, P.falu);
  for (let px = x - hw + 5; px < x + hw - 2; px += 5) b.box(px, base - h / 2, .3, h / 2 - .6, 0, P.faluDk, 0);
  b.box(x - hw + 1.8, base - h / 2, 1.9, h / 2, .3, P.white, .6); b.box(x + hw - 1.8, base - h / 2, 1.9, h / 2, .3, P.white, .6);
  b.wash(SHAPE.box, x, top + 2.5, hw - 1, 2.2, withA(P.faluDk, .7), 1.5);
  for (const wx of o.windows) {
    const cx = x + wx, wy = base - h * .62;
    b.box(cx, wy, 6, 4.6, .3, P.white, .5); b.box(cx, wy, 4.6, 3.2, .2, P.glass, 0); b.box(cx, wy, .4, 3.2, 0, P.white, 0); b.box(cx, wy, 4.6, .4, 0, P.white, 0);
    b.dome(cx, wy - 5.2, 6.6, 1.2, P.snow, .4);
  }
  b.seg(x - 70, base - 30, x - 70, base - 22, .3, .3, P.ink, 0); b.ring(x - 70, base - 20, 3.4, 3.4, 1.1, P.spruce, .5); b.dot(x - 70, base - 23.6, .8, P.red);
  drawDoor(b, x + o.door, base, o, t);
  // the big port: two leaves with white X braces; one swings open on a poke and a cow looks out
  const ph = 46, pw = 28;
  b.box(x, base - ph / 2 - 1, pw + 2.4, ph / 2 + 1, .4, P.white);
  b.box(x, base - ph / 2, pw, ph / 2, .3, shade(P.woodDk, .75), .6);
  if (port > .1) {
    b.wash(SHAPE.box, x - 8, base - ph * .45, 12, ph * .4, withA(P.wood, .5), 3);
    b.at(x - 22, base - 4, 1, 1); farmDrawCow(b, { mouth: 1 }, P.white, P.redDk); b.reset();
  }
  for (const s of [-1, 1]) {
    const lw = pw / 2 * (s < 0 ? 1 - port * .85 : 1), lx = x + s * (pw - lw);
    b.box(lx, base - ph / 2, lw, ph / 2, .3, P.faluDk, .7);
    if (lw > 5) {
      for (let px = lx - lw + 3; px < lx + lw - 1; px += 4) b.box(px, base - ph / 2, .25, ph / 2 - 1, 0, shade(P.faluDk, .85), 0);
      b.seg(lx - lw + 1.4, base - 1.4, lx + lw - 1.4, base - ph + 1.4, .7, .7, P.white, 0); b.seg(lx - lw + 1.4, base - ph + 1.4, lx + lw - 1.4, base - 1.4, .7, .7, P.white, 0);
      b.box(lx, base - ph / 2, lw - 1, .6, 0, P.white, 0);
    }
  }
  b.dome(x, base + .3, pw + 5, 2, P.snow, .6);
  // the long roof under snow (it slides off when poked)
  b.trap(x, top - rh / 2, hw + 9, hw - rh * .55, rh / 2, P.roof);
  b.box(x, top - .4, hw + 9.5, 1.4, .6, P.woodDk, .6);
  let off = 0, sa = 1;
  if (slide >= 0) { const s = Math.min(1, slide / .35); off = s * s * rh * .9; sa = slide < .35 ? 1 - s * .7 : sstep(.75, 1, slide); }
  if (sa > .02) {
    b.alpha = sa;
    b.trap(x, top - rh / 2 - 1.2 + off, hw + 10.4, hw - rh * .55 + 1.2, rh / 2 + 1.5, P.snow);
    for (let i = 0, n = Math.round(w / 13); i <= n; i++) b.ell(x - hw - 8 + i * (w + 16) / n, top + .6 + off + (i % 2) * .6, 4.6, 2.1, P.snow, .7);
    b.wash(SHAPE.trap, x + hw * .4, top - rh * .55 + off, hw * .45, rh * .3, withA(P.snowSh, .35), 4);
    b.alpha = 1;
  }
  if (slide < 0 || slide > .85) for (let i = 0, n = Math.round(w / 9); i < n; i++) { const ix = x - hw - 4 + (i + .5) * (w + 8) / n; if (Math.abs(ix - x) > gw + 6) b.tri(ix, top + 3.4, .7, 1.8 + hash1(i, 77) * 1.8, .1, withA(P.snowMid, .95), .4, PI); }
  // the cross gable: wall, the hayloft opening and its hatch, a straw star, the beam and rope, its own roof
  const gt = top - 26, ga = top - 52;
  b.box(x, (gt + top) / 2 + 1, gw, (top - gt) / 2 + 1, .4, P.falu);
  b.tri(x, gt - 11, gw, 11, .4, P.falu);
  for (let px = x - gw + 4; px < x + gw - 1; px += 5) { const hh = (top - gt) + 11 * (1 - Math.abs(px - x) / gw) * 2; b.box(px, top - hh / 2 + 1, .3, hh / 2 - .6, 0, P.faluDk, 0); }
  b.box(x, top - 12, 11, 10.5, .3, P.white);
  b.box(x, top - 12, 9.6, 9.4, .2, shade(P.woodDk, .7), .5);
  b.wash(SHAPE.box, x + 3, top - 9, 5, 5, withA(P.wood, .4), 3);
  b.box(x - 17.5, top - 12, 5.6, 9.4, .3, P.faluDk, .6); b.seg(x - 22, top - 4, x - 13, top - 20, .5, .5, P.white, 0); b.seg(x - 22, top - 20, x - 13, top - 4, .5, .5, P.white, 0);
  b.box(x, gt - 2, 1.6, 2, .3, P.woodDk, .5); b.seg(x, gt - 2, x + 8, gt - 3, .8, .8, P.woodDk, .5); b.seg(x + 7, gt - 2.6, x + 7, top - 18, .15, .15, P.ink, 0); b.dot(x + 7, top - 18, .7, P.greyDk);
  { const sx = x, sy = top - 36; b.tri(sx, sy - 1.6, 4.4, 4.4, .2, P.straw, .5); b.tri(sx, sy + 1.6, 4.4, 4.4, .2, P.straw, .5, PI); b.box(sx, sy, 1.2, 1.2, .3, P.red, 0, .78); }
  for (const s of [-1, 1]) {
    b.seg(x, ga + 1, x + s * (gw + 7), gt + 3, 2.6, 2.6, P.roof, .8);
    b.seg(x, ga + 4, x + s * (gw + 4), gt + 5.4, .6, .6, P.white, 0);
    b.seg(x, ga - .8, x + s * (gw + 8), gt + .8, 1.8, 2.2, P.snow, .6);
  }
  for (let i = 0; i < 5; i++) b.tri(x - gw - 4 + i * 1.8, gt + 5 + i * .3, .5, 1.4, .1, withA(P.snowMid, .95), .3, PI);
  // the weathervane cockerel on the ridge
  const vx = x - 80, vy = top - rh;
  b.seg(vx, vy, vx, vy - 15, .45, .4, P.black, 0); b.seg(vx - 4, vy - 9, vx + 4, vy - 9, .3, .3, P.black, 0);
  b.ell(vx, vy - 18, 3.2, 2, P.black, 0); b.ell(vx + 2.6, vy - 20.6, 1.3, 1.3, P.black, 0); b.tri(vx + 4.2, vy - 20.4, .5, .9, .05, P.black, 0, PI / 2);
  b.path([vx - 2.4, vy - 18.6, vx - 4.4, vy - 22.4, vx - 5, vy - 19.4], .8, .5, P.black, 0); b.tri(vx + 2.4, vy - 22.4, .7, .8, .05, P.black, 0);
}
function farmBarnShape(c, wx, wy, tol) {
  const top = c.y - 4 - c.h, rh = c.h * .8, hw = c.w / 2;
  if (houseHit(wx, wy, tol, c.x, hw + 1.5, top, c.y + 1, top - rh - 2.7, top + 3, hw + 9, hw - rh * .55 + 1)) return true;
  const ga = top - 54; if (wy < ga - tol || wy > top + tol) return false;
  return Math.abs(wx - c.x) <= (c.gw + 8) * clamp((wy - ga) / 28, 0, 1) + tol;
}
function farmPokeBarn(c, wx, wy, t) {
  const base = c.y - 4, top = base - c.h;
  if (Math.abs(wx - c.x - c.door) < 9 && wy > base - 31) { c.part = 'door'; c.dur = 2.6; say(c.x + c.door, base - 36, 'Shut the door, the cows feel the draught!'); return 'door'; }
  if (Math.abs(wx - c.x) < 12 && wy > top - 23 && wy < top) { c.part = 'loft'; c.dur = 1; puff(c.x, top - 6, 12, { c: P.straw, r: 1.5, spread: 10, speed: 16, g: 40, vy: -4 }); say(c.x, top - 30, 'The hayloft is full to the roof!'); return 'straw'; }
  if (Math.abs(wx - c.x) < 29 && wy > base - 46) { c.part = 'port'; c.dur = 2.4; say(c.x, base - 52, 'Mooo!'); return 'moo'; }
  if (wy < top + 3) {
    if (c.part === 'roof' && t - c.rt < 6) return 'knock';
    c.part = 'roof'; c.dur = 6; Scene.later.push({ at: t + .35, fn: () => puff(c.x, top + 2, 30, { spread: c.w * .45, r: 4, vy: 10, g: 60, speed: 18, life: 1.3 }) }); return 'slide';
  }
  c.part = 'wall'; c.dur = .4; return 'knock';
}
function farmDrawLoftHay(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 3, .8);
  b.dome(x, y - 2.6, 10.4, 2.6, P.straw, .5);
  for (let i = 0; i < 9; i++) b.seg(x - 9 + i * 2.2, y - 1 - (i % 3) * .6, x - 9.6 + i * 2.3 + j, y - 4.6 - (i % 2) * 1.4, .25, .2, i % 2 ? P.strawDk : P.straw, 0);
  for (let i = 0; i < 5; i++) b.seg(x - 7 + i * 3.4, y - .4, x - 7.4 + i * 3.6, y + 2.4 + (i % 2) * 1.6, .25, .2, P.straw, 0);
}
// ---- straw, hay and the things of the yard
function farmDrawStack(b, t, o) {
  const { x, y, w, h } = o, k = reactK(o, t), j = wiggle(k, 3, 1.2);
  b.shadow(x + w * .5, y + 2, w + 10, 5, .45);
  b.dome(x, y - 3, w + 2, 3.4, P.strawDk, .6);
  b.ell(x + j * .3, y - h * .5, w, h * .5, P.straw);
  for (let i = 0; i < 14; i++) { const a = -2.6 + i * .37, sx = x + Math.cos(a) * w * .8, sy = y - h * .5 - Math.sin(-a) * h * .38; b.seg(sx, sy, sx + Math.cos(a) * 3, sy + 3.4, .25, .2, P.strawDk, 0); }
  for (let i = 0; i < 6; i++) b.seg(x - w * .7 + i * w * .28, y - h * .14 - (i % 2) * 2, x - w * .6 + i * w * .28, y - h * .3, .25, .2, P.strawDk, 0);
  b.wash(SHAPE.ell, x + w * .45, y - h * .42, w * .4, h * .3, withA(P.strawDk, .35), 5);
  b.dome(x + j * .5, y - h * .86, w * .62, h * .14 + 1, P.snow, .6);
  b.seg(x + j * .6, y - h * .94, x + 1 + j, y - h - 7, .7, .5, P.woodDk, .4);
  b.dome(x + 1 + j, y - h - 7.4, 1.2, .6, P.snow, .3);
}
function farmDrawSacks(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 3, .6);
  b.shadow(x + 6, y + 1, 18, 3, .4);
  const sack = (sx, sy, c, a) => { b.ell(sx, sy - 5, 6, 5, c, 1, a); b.box(sx - .4, sy - 10.4, 2.4, 1.2, .6, shade(c, .9), .6, a); b.box(sx - .4, sy - 9.4, 1.6, .5, 0, P.woodDk, 0, a); b.box(sx + 1, sy - 4.6, 2, 1.4, .3, withA(P.woodDk, .5), 0, a); };
  sack(x - 7.5, y, P.cream, -.08); sack(x + 5.4, y, P.woodLt, .06); sack(x + 6.6, y, P.cream, .1);
  sack(x - .8 + j, y - 9.4, P.cream, .12);
  b.dome(x - .5 + j, y - 19.4, 4, 1, P.snow, .3);
}
function farmDrawPorridge(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = k >= 0 ? Math.sin(k * 40) * (1 - k) * .5 : 0;
  b.shadow(x + 4, y + 1, 9, 2.2, .4);
  b.box(x, y - 4.4, 7, 4.4, .4, P.wood, .6); b.box(x, y - 4.4, 7, .3, 0, P.woodDk, 0); b.box(x - 4, y - 2.4, 1.2, .9, .3, P.woodDk, 0);
  b.trap(x + j, y - 10.2, 3.2, 4.8, 1.6, P.blue, .6); b.ell(x + j, y - 11.8, 4.8, 1.2, P.blueDk, .5); b.ell(x + j, y - 11.9, 4.2, .9, P.cream, 0);
  b.dot(x + .6 + j, y - 12, .9, P.ochre); b.seg(x + 2 + j, y - 12, x + 6 + j, y - 15.5, .4, .3, P.woodLt, .3);
  b.box(x + 5, y - 9.6, 1.4, 1.2, .3, P.white, .4); b.box(x + 5, y - 11, 1.6, .4, .2, P.red, 0);
}
function farmDrawSteam(b, t, o) {
  for (let i = 0; i < 3; i++) { const ph = (t * .35 + i / 3) % 1; b.wash(SHAPE.ell, o.x + Math.sin(t * 1.3 + i * 2) * 1.6, o.y - ph * 14, 1 + ph * 2.6, 1 + ph * 2.6, withA(P.white, .55 * (1 - ph)), 1.2); }
}
function farmDrawHaySledge(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 3, 1.2);
  b.shadow(x + 10, y + 2, 40, 5, .45);
  b.path([x - 36, y, x + 24, y, x + 30, y - 2.6, x + 31, y - 6.5], .8, .8, P.woodDk, .5);
  for (const ux of [-28, -4, 22]) b.seg(x + ux, y, x + ux, y - 9, .8, .8, P.woodDk, .4);
  b.seg(x + 28, y - 7.5, x + 58, y - 15, .6, .5, P.wood, .4); b.seg(x + 26, y - 8.5, x + 56, y - 18, .6, .5, P.wood, .4);
  b.box(x - 4, y - 10.4, 33, 1.6, .5, P.wood, .6);
  b.dome(x - 4 + j * .4, y - 28, 34, 17, P.straw);
  b.ell(x - 4 + j, y - 40, 26, 10, P.straw, .8);
  for (let i = 0; i < 16; i++) { const sx = x - 30 + i * 3.6, sy = y - 14 - (i % 4) * 5 - Math.sin(i / 15 * PI) * 16; b.seg(sx + j, sy, sx + 2.2 + j, sy - 3.4, .3, .2, P.strawDk, 0); }
  for (let i = 0; i < 8; i++) b.seg(x - 34 + i * 8, y - 11.4, x - 35.5 + i * 8.2, y - 6.6 - (i % 2) * 1.4, .3, .2, P.straw, 0);
  b.wash(SHAPE.dome, x + 12, y - 24, 16, 12, withA(P.strawDk, .3), 6);
  b.dome(x - 6 + j, y - 48.6, 18, 2.4, P.snow, .6);
  b.seg(x + 28, y - 30, x - 30, y - 34, .3, .3, P.woodDk, 0);
}
function farmDrawPump(b, t, o) {
  const { x, y } = o, k = reactK(o, t), pump = k >= 0 ? Math.sin(k * 3 * TAU) * .5 : 0;
  b.shadow(x + 6, y + 1, 12, 3, .45);
  b.ell(x, y - 2, 9, 3, P.stone, .6); b.ell(x - 3, y - 2.6, 2.4, 1, P.stoneDk, 0); b.ell(x + 4, y - 1.6, 2, .9, P.stoneDk, 0);
  b.box(x, y - 15, 3.4, 13, .5, P.blueDk);
  b.box(x, y - 28.4, 4.4, 1.2, .6, P.blueDk, .6); b.dome(x, y - 30.2, 4.2, 1.2, P.snow, .4);
  b.seg(x + 3, y - 21, x + 9, y - 19.6, 1, .8, P.blueDk, .5);
  b.tri(x + 9, y - 16.6, .5, 2.6, .05, withA(P.blueLt, .9), .3, PI);
  b.seg(x - 3, y - 25, x - 13, y - 25 - (pump + .4) * 8, .6, .5, P.woodDk, .4);
  b.trap(x + 9, y - 3.6, 3.4, 4, 3.6, P.wood, .6); b.box(x + 9, y - 5, 4.1, .4, 0, P.greyDk, 0); b.ell(x + 9, y - 7.2, 3.4, .8, k >= 0 ? P.water : P.ice, .3);
  if (k >= 0 && k < .8) for (let i = 0; i < 4; i++) b.dot(x + 9, y - 16 + ((k * 6 + i * .25) % 1) * 9, .6, P.blueLt);
}
function farmDrawLaundry(b, t, o) {
  const { x, x1, y } = o, k = reactK(o, t), j = k >= 0 ? Math.sin(k * 30) * (1 - k) * .5 : 0, ly = y - 31, sag = x1 - x;
  b.shadow((x + x1) / 2 + 8, y + 1, sag / 2 + 8, 3, .3);
  for (const px of [x, x1]) { b.seg(px, y, px, y - 33, .8, .7, P.woodDk, .4); b.dome(px, y - 33.6, 1.2, .6, P.snow, .3); }
  const lineY = f => ly + Math.sin(f * PI) * 3.4;
  b.path([x, ly, x + sag * .25, lineY(.25), x + sag * .5, lineY(.5), x + sag * .75, lineY(.75), x1, ly], .2, .2, P.inkSoft, 0);
  const at = f => [x + sag * f, lineY(f)];
  { const [cx, cy] = at(.14); b.trap(cx + j, cy + 6, 5.4, 6.4, 6, P.white, .6); b.seg(cx - 5.4 + j, cy + 1, cx - 8.4 + j, cy + 8, 1.4, 1.2, P.white, .6); b.seg(cx + 5.4 + j, cy + 1, cx + 8.4 + j, cy + 8, 1.4, 1.2, P.white, .6); b.box(cx + j, cy + 1.4, 1.6, .5, .2, P.blueLt, 0); }
  { const [cx, cy] = at(.36); b.box(cx, cy + 4, 5, 4, .6, P.red, .6); b.seg(cx - 2.6, cy + 7, cx - 3, cy + 16, 1.7, 1.4, P.red, .6); b.seg(cx + 2.6, cy + 7, cx + 3, cy + 16, 1.7, 1.4, P.red, .6); for (let i = 0; i < 3; i++) b.dot(cx, cy + 2 + i * 2, .4, P.white); }
  { const [cx, cy] = at(.58); b.box(cx + j * .5, cy + 8, 8, 8, .4, P.cream, .6); b.box(cx + j * .5, cy + 14, 8, .5, 0, P.red, 0); b.box(cx + j * .5, cy + 2, 8, .5, 0, P.red, 0); }
  { const [cx, cy] = at(.78); b.trap(cx, cy + 5, 3.6, 5, 5, P.blue, .6); b.box(cx, cy + 1, 3.6, 1, .3, P.blue, .4); }
  for (const f of [.9, .95]) { const [cx, cy] = at(f); b.seg(cx, cy, cx, cy + 4.6, .9, .9, P.mustard, .4); b.ell(cx + 1, cy + 5.2, 1.6, .9, P.mustard, .4); }
  for (const f of [.14, .36, .36, .58, .58, .78, .9, .95]) { const [cx, cy] = at(f); b.box(cx + (f === .36 ? 3 : f === .58 ? 6 : 0), cy, .35, .9, .1, P.woodLt, 0); }
  for (const f of [.14, .58]) { const [cx, cy] = at(f); b.box(cx, cy + .6, f === .58 ? 8 : 5.4, .5, .3, P.snow, 0); }
}
function farmDrawHenHouse(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 3, .04), base = y - 3;
  b.shadow(x + 14, y + 2, 34, 5, .45);
  b.box(x - 18, y - 1.5, 1.2, 2, .2, P.woodDk, .4); b.box(x + 18, y - 1.5, 1.2, 2, .2, P.woodDk, .4);
  b.box(x, base - 13, 22, 11, .4, P.falu);
  for (let px = x - 19; px < x + 21; px += 4.5) b.box(px, base - 13, .25, 10.4, 0, P.faluDk, 0);
  b.box(x - 20.6, base - 13, 1.4, 11, .2, P.white, .5); b.box(x + 20.6, base - 13, 1.4, 11, .2, P.white, .5);
  b.box(x + 8, base - 6.5, 3, 4.4, .6, shade(P.woodDk, .7), .5);
  b.box(x - 8, base - 15, 4, 3, .3, P.white, .4); b.box(x - 8, base - 15, 3, 2, .2, P.glass, 0);
  b.seg(x + 8, base - 2, x + 22, y + 1, 1.2, 1.2, P.wood, .5); for (let i = 1; i < 5; i++) b.seg(x + 8 + i * 2.8, base - 2 + i * .9 - .8, x + 8 + i * 2.8, base - 2 + i * .9 + .8, .3, .3, P.woodDk, 0);
  b.box(x + 25, base - 10, 3.4, 4, .4, P.wood, .6); b.dome(x + 25, base - 14.6, 4, 1.4, P.roof, .5); b.ell(x + 25, base - 9.4, 1.8, 1.2, P.straw, 0);
  b.at(x, base - 24, 1, 1);
  b.tri(0, 0, 27, 9, .5, P.roof, 1, j); b.tri(0, -1.2, 26, 8, .5, P.snow, .6, j);
  b.reset();
  b.ring(x, base - 26, 2, 2, .6, P.white, 0); b.box(x, base - 18.4, 23, .9, .3, P.white, .4);
  for (let i = 0; i < 9; i++) b.tri(x - 22 + i * 5.4, base - 15.2, .5, 1.2 + (i % 3) * .5, .1, withA(P.snowMid, .95), .3, PI);
}
function farmDrawShed(b, t, o) {
  const { x, y, w, h } = o, hw = w / 2, k = reactK(o, t), base = y - 2;
  b.shadow(x + 10, y + 3, hw + 12, 6, .45);
  b.box(x, base - h / 2, hw, h / 2, .4, P.wood);
  for (let px = x - hw + 5; px < x + hw - 2; px += 5) b.box(px, base - h / 2, .3, h / 2 - .6, 0, P.woodDk, 0);
  b.wash(SHAPE.box, x, base - h * .4, hw - 4, h * .42, withA(P.woodDk, .55), 6);
  for (let r = 0; r < 6; r++) for (let i = 0; i < Math.floor(w / 5.4); i++) {
    const lx = x - hw + 4 + i * 5.2 + (r % 2) * 2.4, ly = base - 3 - r * 4.6, jig = k >= 0 && (i + r) % 4 === 0 ? Math.sin(k * 30 + i) * (1 - k) * .6 : 0;
    if (lx > x + hw - 3 || (lx > x - 6 && lx < x + 50 && r > 1)) continue;
    b.ell(lx, ly + jig, 2.4, 2.2, P.woodLt, .45); b.dot(lx, ly + jig, .7, P.ochre);
  }
  b.seg(x + 20, base - h + 12, x + 26, base - h + 24, .5, .5, P.woodLt, .3); b.trap(x + 27, base - h + 26, 1.6, 2.6, 1.6, P.greyDk, .4, .6);
  b.path([x - 30, base - h + 12, x - 18, base - h + 13, x - 18, base - h + 17], .3, .3, P.greyDk, 0); b.box(x - 24, base - h + 14.4, 6, 1.4, .3, P.greyLt, .4);
  for (const s of [-1, 1]) b.box(x + s * (hw - 1.5), base - h / 2, 2, h / 2 + 1, .3, P.woodDk, .6);
  b.at(x, base - h, 1, 1);
  b.box(0, -3, hw + 8, 4, .5, P.roof, 1, -.04); b.box(0, -6.6, hw + 8.5, 2.6, 1.4, P.snow, .6, -.04);
  b.reset();
  for (let i = 0; i < Math.round(w / 9); i++) b.tri(x - hw - 4 + (i + .5) * (w + 8) / Math.round(w / 9), base - h + 2.4 + (i * .5 - w / 18) * .05 * 9, .6, 1.4 + hash1(i, 91) * 1.4, .1, withA(P.snowMid, .95), .3, PI);
}
function farmDrawChopBlock(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 3, .3);
  b.shadow(x + 4, y + 1, 7, 2, .4);
  b.box(x, y - 3.6, 4.6, 3.6, 1.2, P.woodLt, .6); b.ell(x, y - 7.2, 4.6, 1.3, P.ochre, .5); b.ring(x, y - 7.2, 2.4, .7, .25, P.wood, 0);
  b.seg(x + 1, y - 7.4, x + 6 + j * 3, y - 15, .5, .45, P.woodDk, .3); b.trap(x + 1.5, y - 7.8, 1.4, 2.4, 1.4, P.greyDk, .4, -.6);
  for (let i = 0; i < 4; i++) b.ell(x - 7 - i * 2.6, y - 1 - (i % 2), 2, 1, P.woodLt, .4, .3);
}
function farmDrawSty(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 3, .05);
  b.shadow(x + 8, y + 2, 22, 4, .45);
  b.box(x, y - 8, 17, 8, .4, P.wood); for (let px = x - 14; px < x + 16; px += 4.5) b.box(px, y - 8, .25, 7.4, 0, P.woodDk, 0);
  b.box(x - 6, y - 5, 4, 5, .6, shade(P.woodDk, .7), .5); b.ell(x - 6, y - 1, 3.6, 1, P.straw, 0);
  b.at(x, y - 16, 1, 1); b.tri(0, 0, 21, 7, .5, P.roof, 1, j); b.tri(0, -1, 20, 6, .5, P.snow, .6, j); b.reset();
}
function farmDrawTrough(b, t, o) {
  const { x, y, w } = o; b.shadow(x + 4, y + 1, w + 3, 2, .4);
  b.trap(x, y - 2.6, w, w + 1.8, 2.6, P.wood, .6); b.ell(x, y - 5, w + 1.2, .9, P.woodDk, .4); b.ell(x - w * .3, y - 5.2, w * .4, .6, P.ochre, 0);
  b.box(x - w + 1, y - .6, .6, .8, 0, P.woodDk, 0); b.box(x + w - 1, y - .6, .6, .8, 0, P.woodDk, 0);
}
function farmDrawRack(b, t, o) {
  const { x, y, w } = o, k = reactK(o, t), j = wiggle(k, 3, .6);
  b.shadow(x + 6, y + 1, w + 8, 3, .45);
  for (const s of [-1, 1]) { b.seg(x + s * w, y, x + s * (w - 2), y - 14, .7, .6, P.woodDk, .4); b.seg(x + s * (w - 6), y, x + s * (w - 4), y - 14, .6, .5, P.woodDk, .3); }
  b.dome(x + j, y - 20, w - 1, 8, P.straw, .6);
  for (let i = 0; i < 9; i++) b.seg(x - w + 2 + i * (w * 2 - 4) / 8, y - 12, x - w + 4 + i * (w * 2 - 4) / 8 + j, y - 24, .35, .3, P.wood, .2);
  b.box(x, y - 12, w + 1, .7, .3, P.wood, .5); b.box(x, y - 24, w + 2, .7, .3, P.wood, .5);
  b.dome(x + j, y - 27, w - 3, 2, P.snow, .5);
}
function farmDrawRail(b, t, o) {
  const { x, y, x0, y0 } = o, k = reactK(o, t), j = k >= 0 ? Math.sin(k * 25) * (1 - k) * .6 : 0;
  b.seg(x0, y0 - 9, x, y - 9 + j, .7, .7, P.wood, .45); b.seg(x0, y0 - 4, x, y - 4 + j, .7, .7, P.wood, .45);
  b.seg(x0, y0 - 10.1, x, y - 10.1 + j, .55, .55, P.snow, .3);
  b.box(x, y - 6.5 + j, 1, 6.5, .3, P.woodLt, .55); b.dome(x, y - 13.6 + j, 1.4, .8, P.snow, .4);
}
// a fence running into the picture, one short span at a time so things in front and behind sort right
function farmSideFence(id, xa, ya, xb, yb, n) {
  for (let i = 1; i <= n; i++) addObj({ id: id + i, x: lerp(xa, xb, i / n), y: lerp(ya, yb, i / n), x0: lerp(xa, xb, (i - 1) / n), y0: lerp(ya, yb, (i - 1) / n), draw: farmDrawRail,
    poke: (o) => { puff(o.x, o.y - 11, 5, { r: 1.8, speed: 10 }); return 'clack'; }, dur: .8 });
}
function farmDrawGate(b, t, o) {
  const { x, y } = o, k = reactK(o, t), sw = k >= 0 ? Math.sin(k * 3 * TAU) * (1 - k) * 4 : 0;
  b.box(x, y - 7, 1.2, 7, .3, P.woodDk, .5); b.dome(x, y - 14.6, 1.6, .8, P.snow, .4);
  const ex = x - 16, ey = y + 16 + sw;
  for (const dy of [-10, -6, -2]) b.seg(x, y + dy, ex, ey + dy, .6, .6, P.woodLt, .4);
  b.seg(x, y - 1, ex, ey - 10, .5, .5, P.woodLt, .3); b.seg(ex, ey, ex, ey - 11, .7, .7, P.woodLt, .4);
  b.seg(x, y - 10.9, ex, ey - 10.9, .5, .5, P.snow, .3);
}
function farmDrawJulbock(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 3, .12);
  b.shadow(x + 6, y + 1, 14, 3, .4);
  for (const [lx, a] of [[-7, .1], [-3, -.1], [5, .1], [8, -.1]]) b.seg(x + lx, y - 12, x + lx + a * 8, y, 1.3, 1.1, P.straw, .5);
  b.ell(x, y - 15, 10, 4.2, P.straw);
  for (const bx of [-5, 4]) b.box(x + bx, y - 15, .9, 4.2, .3, P.red, 0);
  b.at(x + 9, y - 18, 1, 1);
  b.seg(0, 0, 3, -9, 2.2, 1.8, P.straw, .6, j);
  b.ell(5.4, -11, 3.4, 2.2, P.straw, .8, .4 + j); b.box(1.6, -4, 2.6, .9, .3, P.red, 0, -1.2);
  b.path([3, -12.4, 0, -17, -4, -16, -4, -12.6, -1.4, -12], .8, .5, P.strawDk, .4);
  b.dot(6, -12, .4, P.ink); b.tri(-11, 0, .9, 2, .1, P.straw, .4, -.8);
  b.reset();
  b.dome(x, y - 19, 7, 1.2, P.snow, .4);
}
function farmDrawSleigh(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 3, .6);
  b.shadow(x + 2, y + 1.5, 24, 3.4, .45);
  b.at(x, y, 1, 1); drawFamilySleigh(b); b.reset();
  b.box(x - 13 + j, y - 15, 3.4, 3, .4, P.green, .5); b.box(x - 13 + j, y - 15, .5, 3, 0, P.red, 0);
  b.box(x - 8, y - 15.6, 3, 3.4, .4, P.red, .5); b.box(x - 8, y - 15.6, 3, .5, 0, P.ochre, 0);
  b.trap(x - 2, y - 14.4, 3, 3.8, 2.2, P.woodLt, .5); b.seg(x - 4.4, y - 15.6, x - 2, y - 19, .3, .3, P.woodDk, 0); b.seg(x + .4, y - 15.6, x - 2, y - 19, .3, .3, P.woodDk, 0);
  b.box(x + 2, y - 9, 6, 1.6, .5, P.plum, .4);
}
function farmDrawChurns(b, t, o) {
  const { x, y } = o; b.shadow(x + 4, y + 1, 9, 2, .4);
  for (const dx of [-3, 3.4]) { b.trap(x + dx, y - 5, 2.6, 2.8, 5, P.greyLt, .6); b.trap(x + dx, y - 11.2, 1.6, 2.6, 1.4, P.greyLt, .5); b.box(x + dx, y - 13, 1.8, .6, .2, P.greyDk, .4); b.box(x + dx, y - 6, 2.7, .3, 0, P.grey, 0); b.dome(x + dx, y - 13.8, 1.8, .6, P.snow, .3); }
}
// ---- the page
const FARM_LINES = {
  hens: ['Bok bok!', 'An egg! I laid an egg!', 'Bok bok bagawk!', 'Seeds, seeds!'],
  sheep: ['Baa!', 'Baa-aa!', 'Mind my wool!', 'Baa! Not Santa!'],
  cow: ['Moo!', 'Mooo...', 'Hay, please!', 'Moo! Merry Christmas!'],
};
function buildFarm() {
  sceneReset(47);
  // trees behind the farm, and the far road with its sleigh
  for (const [x, y, h] of [[30, 382, 64], [110, 376, 52], [560, 380, 50], [640, 376, 58], [1010, 382, 56], [1090, 378, 48], [1360, 384, 60], [1450, 378, 52], [1560, 386, 70]]) tree(x, y, h, { noShadow: true });
  for (const [x, y, h] of [[44, 440, 90], [120, 430, 74], [400, 438, 70], [612, 450, 84], [1020, 452, 92], [1094, 444, 70], [1384, 452, 78], [1556, 460, 104]]) tree(x, y, h);
  birch(470, 432, 64, .03); birch(1150, 440, 70, -.03); birch(1330, 432, 58, .02);
  horseSleigh('roadSleigh', 362, 60, 1540, 24, KIDS[4]);
  // the farmhouse, the barn, the stable and the hen house
  cottage('farmhouse', 250, 470, 160, 37, YELLOW, { windows: [-56, -28, 34, 60], deco: [1, 2, 1, 2], door: 4, chimney: 40, doorC: P.blueDk, doorLine: 'The ham is nearly ready!', winLine: 'God jul from the farm!' });
  addObj({ id: 'barn', x: 820, y: 512, w: 280, h: 56, gw: 34, door: 100, windows: [-108, -48, 52], kind: 'cottage', live: false, draw: farmDrawBarn, poke: farmPokeBarn, shape: farmBarnShape, dur: 1 });
  addObj({ id: 'loftHay', x: 820, y: 451, z: 512.2, draw: farmDrawLoftHay, poke: (o) => { puff(o.x, o.y - 4, 8, { c: P.straw, r: 1.4, spread: 8, speed: 12, g: 40 }); return 'straw'; }, dur: 1 });
  cottage('stable', 1250, 478, 130, 36, P.falu, { windows: [-40, 38], deco: [0, 0], door: 0, chimney: null, doorC: P.woodDk, wreath: true, doorLine: 'Shh, the horses are resting!', winLine: 'Neigh!' });
  addObj({ id: 'henhouse', x: 1478, y: 532, draw: farmDrawHenHouse, poke: (o) => { puff(o.x + 8, o.y - 12, 8, { c: P.white, r: 1.2, speed: 16, g: 10 }); say(o.x, o.y - 40, 'Bok bok! Who\'s there?'); return 'cluck'; }, dur: 1 });
  addObj({ id: 'churns', x: 1330, y: 488, draw: farmDrawChurns, poke: () => 'clack', dur: .4 });
  for (const [x, y] of [[340, 478], [680, 516], [1176, 486]]) addObj({ x, y, draw: drawLantern, poke: () => 'jingle', dur: 1.2 });
  // the porridge corner by the barn: grain sacks, the tomte's bowl on a crate, a bench
  addObj({ id: 'sacks', x: 706, y: 524, draw: farmDrawSacks, poke: (o) => { say(o.x, o.y - 26, 'Oats for the horses!'); return 'thock'; }, dur: .6 });
  addObj({ id: 'porridge', x: 656, y: 530, draw: farmDrawPorridge, poke: (o) => { say(o.x, o.y - 22, 'That porridge is for the tomte!'); return 'bucket'; }, dur: .8 });
  addObj({ id: 'porridgeSteam', x: 656, y: 516, z: 530.1, anim: true, draw: farmDrawSteam });
  addObj({ id: 'bench', x: 612, y: 506, draw: drawBench, poke: () => 'clack', dur: .5 });
  // the yard: hay sledge, pump, laundry, the loaded sleigh, the straw goat, the julkärve
  addObj({ id: 'haySledge', x: 800, y: 598, draw: farmDrawHaySledge, poke: (o) => { puff(o.x - 4, o.y - 46, 12, { c: P.straw, r: 1.5, spread: 20, speed: 14, g: 40 }); return 'straw'; }, dur: 1 });
  addObj({ id: 'pump', x: 556, y: 596, draw: farmDrawPump, poke: (o) => { say(o.x, o.y - 38, 'Squeak, squeak... splash!'); return 'bucket'; }, dur: 1.4 });
  addObj({ id: 'laundry', x: 440, x1: 566, y: 504, draw: farmDrawLaundry, poke: (o) => { say(o.x + 60, o.y - 40, 'Frozen stiff as boards!'); return 'clack'; }, dur: 1 });
  addObj({ id: 'loadSleigh', x: 366, y: 548, draw: farmDrawSleigh, poke: () => 'jingle', dur: .8 });
  addObj({ id: 'julbock', x: 966, y: 612, draw: farmDrawJulbock, poke: (o) => { say(o.x, o.y - 34, 'The Christmas goat says meh!'); return 'straw'; }, dur: 1 });
  addObj({ id: 'sheaf', x: 640, y: 712, draw: drawSheaf, poke: (o) => { puff(o.x, o.y - 56, 8, { c: P.straw, r: 1.2, speed: 10, g: 40 }); return 'straw'; }, dur: 1 });
  addObj({ id: 'yardBarrel', x: 690, y: 562, draw: drawBarrel, poke: () => 'clack', dur: .4 });
  // haystacks
  addObj({ id: 'stack', x: 430, y: 660, w: 26, h: 44, draw: farmDrawStack, poke: (o) => { puff(o.x, o.y - o.h, 10, { c: P.straw, r: 1.5, spread: 14, speed: 12, g: 40 }); return 'straw'; }, dur: 1 });
  for (const [i, x, y, w, h] of [[1, 90, 690, 22, 38], [2, 1500, 840, 24, 40], [3, 340, 962, 20, 34], [4, 960, 790, 22, 36]]) addObj({ id: 'stack' + i, x, y, w, h, draw: farmDrawStack, poke: (o) => { puff(o.x, o.y - o.h, 10, { c: P.straw, r: 1.5, spread: 14, speed: 12, g: 40 }); return 'straw'; }, dur: 1 });
  addObj({ id: 'hay1', x: 520, y: 760, draw: drawHay, poke: () => 'straw', dur: .6 });
  addObj({ id: 'hay2', x: 1400, y: 760, draw: drawHay, poke: () => 'straw', dur: .6 });
  // the paddock: fences, the gate, the hay rack
  fence(1010, 1350, 584); fence(1010, 1110, 742); fence(1172, 1350, 742);
  farmSideFence('padL', 1010, 584, 1004, 742, 6); farmSideFence('padR', 1350, 584, 1356, 742, 6);
  addObj({ id: 'gate', x: 1112, y: 742, draw: farmDrawGate, poke: (o) => { say(o.x, o.y - 20, 'Creeeak!'); return 'clack'; }, dur: 1 });
  addObj({ id: 'rack', x: 1180, y: 606, w: 24, draw: farmDrawRack, poke: () => 'straw', dur: .8 });
  addObj({ id: 'milkStool', x: 1080, y: 724, draw: farmDrawTrough, w: 14, poke: () => 'clack', dur: .4 });
  // the pig pen
  fence(1400, 1550, 612); fence(1400, 1550, 702);
  farmSideFence('penL', 1400, 612, 1396, 702, 3); farmSideFence('penR', 1550, 612, 1554, 702, 3);
  addObj({ id: 'sty', x: 1514, y: 640, draw: farmDrawSty, poke: (o) => { say(o.x, o.y - 26, 'Oink! Home sweet home!'); return 'oink'; }, dur: 1 });
  addObj({ id: 'trough', x: 1450, y: 688, w: 16, draw: farmDrawTrough, poke: () => 'clack', dur: .4 });
  // the woodshed and the chopping block
  addObj({ id: 'woodshed', x: 170, y: 790, z: 760, w: 130, h: 54, draw: farmDrawShed, poke: (o) => { say(o.x, o.y - 64, 'Wood for all the twelve days!'); return 'thock'; }, dur: 1 });
  addObj({ id: 'shedPile', x: 206, y: 794, w: 34, draw: drawWoodpile, poke: () => 'thock', dur: 1 });
  addObj({ id: 'chop', x: 290, y: 804, draw: farmDrawChopBlock, poke: () => 'thock', dur: .8 });
  // the near side: trees, birches, bushes, a fence, lanterns
  for (const [x, y, h] of [[30, 990, 150], [1570, 994, 140], [116, 948, 92], [1484, 966, 96], [700, 990, 70]]) tree(x, y, h);
  birch(400, 996, 112, .03); birch(1180, 998, 102, -.03); birch(940, 990, 90, .02);
  for (const [x, y, w] of [[240, 940, 12], [560, 966, 11], [860, 960, 12], [1060, 950, 11], [1320, 962, 12], [1600, 600, 12], [24, 560, 12], [360, 640, 10]]) bush(x, y, w);
  fence(260, 470, 908); fence(1000, 1240, 916);
  for (const [x, y] of [[480, 916], [1250, 924]]) addObj({ x, y, draw: drawLantern, poke: () => 'jingle', dur: 1.2 });
  farmBuildFolk();
  // the busy crowd: in the yard and the fields, kept off the paddock, the pens, the lane, the stories and Santa's spots
  crowd({ seed: 404, spots: FARM_SPOTS,
    zones: [[40, 486, 1570, 990], [340, 470, 660, 486]],
    reserved: [[995, 560, 1365, 760], [1390, 596, 1560, 716], [1395, 520, 1585, 600], [0, 856, 1600, 892], [560, 680, 730, 742], [720, 560, 910, 625],
      [780, 505, 960, 560], [420, 486, 580, 525], [260, 476, 430, 565], [590, 500, 730, 548], [530, 570, 610, 615], [100, 760, 320, 830], [1150, 480, 1400, 525], [940, 590, 990, 620]],
    groups: { costume: 6, look: 10, chat: 10, walker: 7, dogWalk: 3, kids: 7, snowballs: 2, sing: 1, shovel: 2, wave: 4, snowman: 2, tomte: 7, birds: 4, cat: 2 },
    props: 14, propKinds: ['tree', 'bush', 'barrel', 'lantern', 'bush', 'sled'] });
}
function farmBuildFolk() {
  const K = KIDS, F = FARM_FOLK;
  // the farmhouse: grandma waving from the step, the sleigh being loaded for church
  fig({ id: 'grandma', x: 236, y: 482, spec: FOLK.grandma, fps: 1.6, poses: WAVE, lines: ['Don\'t forget the presents!', 'Wrap up warm, children!'] });
  fig({ id: 'loader', x: 270, y: 490, spec: F.loader, update: pacer(264, 340, 488, 9, 540), fps: 3, poses: CARRY, lines: ['One more parcel!', 'Off to Grandma\'s soon!'], post: (b, t, o, q, r) => CARRY_ITEM[0](b, r.hf[0], r.hf[1]) });
  fig({ id: 'sleighKid', kind: 'kid', x: 360, y: 546, z: 548.5, spec: K[3], fps: 1.4, shadow: false, poses: [{ bob: 5, ll: 3, rl: 3, lf: 3, rf: 4, ra: 2.6, la: 1.6, mouth: 1 }, { bob: 5, ll: 3, rl: 3, lf: 3, rf: 4, ra: 1.2, la: 1.2 }], lines: ['Hurry up, Papa!', 'Can we go now?'] });
  fig({ id: 'sleighHorse', kind: 'horse', x: 392, y: 549, fps: 1.2, poses: [{ pose: 0, col: P.greyLt }, { pose: 0, col: P.greyLt, bob: .3 }, { pose: 1, col: P.greyLt }], lines: ['Neigh!', 'Jingle, jingle!'], sound: 'neigh' });
  // the laundry: a maid takes in the frozen washing, a boy knocks on a stiff shirt
  fig({ id: 'laundryMaid', x: 474, y: 514, spec: F.laundry, fps: 1, poses: [{ ra: 2.8, la: 2.6 }, { ra: 2.6, la: 2.8, mouth: 1 }], lines: ['Frozen stiff! I\'ll thaw them by the stove.', 'Who wants a frozen shirt?'] });
  fig({ id: 'laundryKid', kind: 'kid', x: 530, y: 517, flip: -1, spec: K[0], fps: 2, poses: [{ ra: 2.2 }, { ra: 1.6, mouth: 1 }], lines: ['Knock knock! It\'s hard as wood!', 'Hihi! Papa\'s long johns!'] });
  // the barn tomte's porridge corner: the tomte family, the cat that wants the porridge
  fig({ id: 'barnTomte', kind: 'tomte', x: 636, y: 534, flip: 1, spec: Object.assign({}, TOMTE, { belt: true }), fps: 1.2, poses: [{ ra: 1.6, la: .4 }, { ra: 1.8, la: .4, mouth: 1 }, { ra: 1.6, blink: 1 }], lines: ['My Christmas porridge, with butter!', 'Shoo, cat!', 'I\'m a tomte, not Santa!'] });
  fig({ id: 'tomteMum', kind: 'tomte', x: 618, y: 532, spec: F.tomteMum, fps: 1, poses: [{ ra: 1.2 }, { ra: 1.4, mouth: 1 }], lines: ['Don\'t eat it all at once, dear!', 'We keep the farm lucky!'] });
  fig({ id: 'tomteKid', kind: 'tomte', x: 604, y: 538, s: .75, spec: F.tomteKid, fps: 2, poses: [{ bob: 1.2, ra: 2.4, la: 2.4 }, { ra: .6, la: .6 }], lines: ['Porridge! Porridge!', 'Is there a spoon for me?'] });
  fig({ id: 'porridgeCat', kind: 'cat', x: 676, y: 536, flip: -1, col: P.ochre, update: pacer(690, 668, 537, 3), fps: 1, poses: [{ pose: 1, bob: -.8 }, { pose: 0, bob: -.8, mouth: 1 }], lines: ['Mrrow... just one lick?', 'Purr...'], sound: 'meow' });
  fig({ id: 'benchGrandpa', x: 612, y: 507, spec: F.grandpa, fps: .9, poses: [{ bob: 5, ll: 3, rl: 3, lf: 3, rf: 4, ra: 1.6, la: .8 }, { bob: 5, ll: 3, rl: 3, lf: 3, rf: 4, ra: 1.8, la: .8, blink: 1 }], lines: ['I saw the tomte once, when I was a boy!', 'Leave the porridge be!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 3, r.hf[1] - 2, .35, .35, P.woodDk, 0); const ph = (t * .4) % 1; b.wash(SHAPE.ell, r.hf[0] + 4, r.hf[1] - 4 - ph * 10, 1 + ph * 2, 1 + ph * 2, withA(P.smoke, .5 * (1 - ph)), 1); } });
  fig({ id: 'sackHand', x: 732, y: 546, spec: LOOK.farmHand, look: 'farmHand', update: pacer(732, 790, 546, 7), fps: 2.6, poses: WALK, lines: ['A sack of oats, not presents!', 'Round tummy, but no red coat!'] });
  // the barn: the wife at the port with the milk pail, the roof tomte, sparrows on the ridge
  fig({ id: 'barnWife', x: 868, y: 548, flip: -1, spec: LOOK.farmWife, look: 'farmWife', fps: 1.2, poses: [{ ra: 1.2, mouth: 1 }, { ra: .9 }, { ra: 1.2, blink: 1 }], lines: ['Red and round, but no beard!', 'Milking time, my dears!'],
    post: (b, t, o, q, r) => { b.trap(r.hf[0] + .6, r.hf[1] + 3, 2.2, 2.8, 2.6, P.greyLt, .5); b.ell(r.hf[0] + .6, r.hf[1] + .4, 2.8, .7, P.white, .3); } });
  fig({ id: 'roofTomte', kind: 'tomte', x: 900, y: 410, z: 512.5, spec: TOMTE, fps: 1.4, shadow: false, poses: [{ ra: 2.4 }, { ra: 1.2, mouth: 1 }], lines: ['Snow off the barn roof!', 'I\'m a tomte, not Santa!'],
    post: (b, t, o, q, r) => { const up = q.ra > 2; b.seg(r.hf[0], r.hf[1], r.hf[0] + (up ? 2 : 3), r.hf[1] + (up ? -4 : 4), .3, .3, P.woodDk, 0); b.box(r.hf[0] + (up ? 2.6 : 3.6), r.hf[1] + (up ? -5 : 5), 1.6, 1, .3, P.greyDk, .4); } });
  for (const [i, x] of [[0, 760], [1, 772], [2, 860]]) fig({ id: 'ridgeBird' + i, kind: 'bird', x, y: 408, z: 512.4, s: .8, flip: i % 2 ? -1 : 1, fps: 2.4, phase: i, poses: [{}, { bob: .6 }, {}, { peck: 1 }], lines: ['Cheep!'], sound: 'chirp', shadow: false });
  // the hay sledge: the horse, the farmhand with the pitchfork, a tomte asleep on top
  fig({ id: 'sledgeHorse', kind: 'horse', x: 866, y: 600, fps: 1, poses: [{ pose: 0, col: P.brown }, { pose: 0, col: P.brown, bob: .3 }, { pose: 1, col: P.brown }], lines: ['Neigh! Heavy load!', 'Hay for the winter!'], sound: 'neigh' });
  fig({ id: 'forkMan', x: 752, y: 606, spec: F.fork, fps: 1.4, poses: [{ ra: .4, la: .6, lean: .8 }, { ra: 2.6, la: 2.4, lean: -.3, mouth: 1 }], lines: ['Up she goes!', 'One more forkful!'],
    post: (b, t, o, q, r) => { const up = q.ra > 2, [hx, hy] = r.hf, ex = hx + (up ? 6 : 9), ey = hy + (up ? -10 : 6); b.seg(r.hb[0], r.hb[1], ex, ey, .35, .35, P.woodLt, 0); b.seg(ex, ey, ex + 2.4, ey - (up ? 2 : -1), .25, .25, P.greyDk, 0); if (up) b.ell(ex + 2, ey - 2, 3, 1.6, P.straw, .3); } });
  fig({ id: 'hayTomte', kind: 'tomte', x: 812, y: 551, z: 598.3, spec: TOMTE, fps: .6, shadow: false, poses: [{ bob: 1.5, lf: 2, rf: 2.5, la: 2.8, ra: 2.8, blink: 1 }, { bob: 1.5, lf: 2, rf: 2.5, la: 2.8, ra: 2.8, blink: 1, mouth: 1 }], lines: ['Zzz... five more minutes...', 'I\'m a tomte, not Santa!'] });
  // the pump: one pumps, one carries the bucket
  fig({ id: 'pumpKid', kind: 'kid', x: 538, y: 598, spec: K[5], fps: 2, poses: [{ ra: 2.4, la: 2.2 }, { ra: 1.2, la: 1, mouth: 1 }], lines: ['Pump, pump, pump!', 'The water\'s icy!'] });
  fig({ id: 'bucketKid', kind: 'kid', x: 590, y: 604, flip: -1, spec: K[2], fps: 1.4, poses: [{ ra: .2, lean: .4 }, { ra: .3, lean: .5, mouth: 1 }], lines: ['Heavy!', 'Water for the horses!'],
    post: (b, t, o, q, r) => { b.trap(r.hf[0] + .4, r.hf[1] + 3, 1.8, 2.3, 2.2, P.wood, .5); b.seg(r.hf[0] - 1.4, r.hf[1] + 1, r.hf[0] + 2.2, r.hf[1] + 1, .2, .2, P.greyDk, 0); } });
  // the goose chase round the julkärve; sparrows on the sheaf
  const chase = lag => (o, dt, t) => { const a = t * .8 + lag; o.x = 640 + Math.cos(a) * 70; o.y = 712 + Math.sin(a) * 18; o.z = o.y; o.flip = Math.sin(a) < 0 ? 1 : -1; };
  farmFig({ id: 'goose', kind: 'goose', x: 710, y: 712, update: chase(0), fps: 5, poses: [{ pose: 0, flap: 1, mouth: 1, stretch: 1 }, { pose: 1, flap: 1, stretch: 1 }], lines: ['Honk! Honk!', 'Catch me if you can!'], sound: 'caw' });
  fig({ id: 'gooseChaser', x: 689, y: 699, spec: F.chaser, update: chase(-.8), fps: 4, poses: [{ lf: 3, rf: -3, la: 2, ra: 2.2, lean: 1, mouth: 1 }, { lf: -3, rf: 3, la: 2.2, ra: 2, lean: 1 }], lines: ['Come back, you silly goose!', 'Not the Christmas goose, the other one!'] });
  for (const [i, dx, dy] of [[0, -5, 0], [1, 4, -1], [2, 0, -4]]) fig({ id: 'sheafBird' + i, kind: 'bird', x: 640 + dx, y: 655 + dy, z: 712.2, s: .8, flip: i % 2 ? -1 : 1, fps: 3, phase: i, poses: [{}, { peck: 1 }, {}, { bob: .6 }], lines: ['Cheep! Oats!'], sound: 'chirp', shadow: false });
  for (const [i, dx] of [[3, -10], [4, 12]]) fig({ id: 'sheafBird' + i, kind: 'bird', x: 640 + dx, y: 716, s: .8, flip: dx < 0 ? 1 : -1, fps: 3, phase: i, poses: [{}, { peck: 1 }, {}, { peck: 1 }], lines: ['Cheep!'], sound: 'chirp', shadow: false });
  // the hens: the farmer's wife throwing grain, the egg girl, the rooster on the roof
  fig({ id: 'henWife', x: 1440, y: 594, spec: LOOK.farmWife, look: 'farmWife', fps: 1.4, poses: [{ ra: 2.2, la: .9, mouth: 1 }, { ra: .9, la: .9 }], lines: ['Chick chick chick!', 'A red coat and an apron. Not Santa!'],
    post: (b, t, o, q, r) => { b.ell(r.hb[0] + 1, r.hb[1] + 1, 3, 1.6, P.woodLt, .5); if (q.ra > 2) for (let i = 0; i < 5; i++) b.dot(r.hf[0] + 2 + i * 1.8, r.hf[1] + 2 + i * 2.4, .4, P.ochre); } });
  fig({ id: 'eggGirl', kind: 'kid', x: 1532, y: 590, flip: -1, spec: K[1], fps: 1.2, poses: [{ ra: 1.2 }, { ra: 1.4, mouth: 1 }], lines: ['Six eggs for the Christmas cake!', 'Thank you, hens!'],
    post: (b, t, o, q, r) => { b.trap(r.hf[0] + .6, r.hf[1] + 2.4, 2.4, 3, 1.8, P.woodLt, .5); b.dot(r.hf[0], r.hf[1] + .4, .8, P.cream); b.dot(r.hf[0] + 1.4, r.hf[1] + .2, .8, P.white); } });
  farmFig({ id: 'rooster', kind: 'hen', rooster: true, x: 1482, y: 502, z: 532.5, col: P.ochre, s: 1.2, fps: .8, shadow: false, poses: [{}, { mouth: 1, bob: .4 }, {}], lines: ['Cock-a-doodle-doo!'], sound: 'cluck' });
  const hens = [[1410, 560, P.white], [1424, 576, P.woodLt], [1452, 566, P.brown], [1500, 574, P.white], [1520, 556, P.woodLt], [1548, 572, P.black], [1470, 584, P.ochre], [1404, 590, P.brown]];
  hens.forEach(([x, y, col], i) => farmFig({ id: 'hen' + i, kind: 'hen', x, y, col, flip: i % 2 ? -1 : 1, fps: 2.6, phase: i * .7, poses: [{}, { peck: 1 }, {}, { peck: 1, bob: .3 }], lines: FARM_LINES.hens, sound: 'cluck' }));
  fig({ id: 'henCat', kind: 'cat', x: 1574, y: 548, flip: -1, col: P.black, fps: .7, poses: [{}, { mouth: 1 }, {}], lines: ['I\'m only watching...', 'Mrrp.'], sound: 'meow' });
  // the pig pen: pigs and piglets, a girl scratching a pig's back over the fence
  for (const [i, x, y, s, f] of [[0, 1440, 650, 1.2, 1], [1, 1482, 676, 1.1, -1], [2, 1430, 684, 1, 1], [3, 1470, 640, .6, 1], [4, 1490, 650, .6, -1], [5, 1508, 690, .6, 1]])
    fig({ id: 'pig' + i, kind: 'pig', x, y, s, flip: f, fps: s < 1 ? 3 : 1.4, phase: i, poses: [{ pose: 0 }, { pose: 1 }], update: s < 1 ? pacer(x - 16, x + 16, y, 7) : null, lines: ['Oink!', 'Oink oink! Christmas? Uh-oh!'], sound: 'oink' });
  fig({ id: 'pigKid', kind: 'kid', x: 1432, y: 716, flip: 1, spec: K[4], fps: 1.6, poses: [{ ra: 2, mouth: 1 }, { ra: 2.3 }], lines: ['Scratchy scratch, Mister Pig!', 'He likes it!'] });
  fig({ id: 'pigMan', x: 1528, y: 720, flip: -1, spec: F.pigMan, fps: 1.2, poses: [{ ra: 1.4, la: .4 }, { ra: 1.2, la: .4, mouth: 1 }], lines: ['Extra turnips for Christmas!', 'Here, piggies!'],
    post: (b, t, o, q, r) => { b.trap(r.hf[0] + .4, r.hf[1] + 3, 2, 2.6, 2.4, P.wood, .5); } });
  // the paddock: cows at the hay rack, the milker, sheep, goats, children feeding through the gate
  for (const [i, x, y, f, col, spot, extra] of [[0, 1150, 618, 1, P.white, P.black, { graze: 1 }], [1, 1224, 624, -1, P.white, P.redDk, { graze: 1 }], [2, 1300, 650, 1, P.white, P.redDk, {}], [3, 1060, 690, 1, P.brown, P.white, {}]])
    farmFig({ id: 'cow' + i, kind: 'cow', x, y, flip: f, col, spot, fps: .8, phase: i, poses: [Object.assign({ pose: 0 }, extra), Object.assign({ pose: 0, mouth: 1 }, extra), Object.assign({ pose: 1, bell: 1 }, extra)], lines: FARM_LINES.cow, sound: 'moo' });
  fig({ id: 'milker', x: 1304, y: 664, flip: -1, spec: LOOK.farmMilker, look: 'farmMilker', fps: 2, poses: [{ bob: 6, ll: 3, rl: 3, lf: 4, rf: 5, ra: 1.2, la: 1.6, lean: .8 }, { bob: 6, ll: 3, rl: 3, lf: 4, rf: 5, ra: 1.6, la: 1.2, lean: .8, mouth: 1 }], lines: ['White beard, grey coat. Not him!', 'Squirt, squirt, warm milk!'],
    pre: (b, t, o, q) => { b.box(0, -3, 3.4, .8, .3, P.wood, .4); b.seg(-2, -3, -2.6, 0, .4, .4, P.woodDk, 0); b.seg(2, -3, 2.6, 0, .4, .4, P.woodDk, 0); },
    post: (b, t, o, q, r) => { b.trap(9, -3, 2.4, 3, 3, P.greyLt, .5); b.ell(9, -6, 3, .7, P.white, .3); if (q.mouth) b.seg(9, -10, 9, -6.4, .3, .3, P.white, 0); } });
  const sheep = [[1150, 664], [1164, 681], [1182, 683], [1196, 664], [1124, 700], [1210, 704], [1240, 680], [1096, 660], [1268, 712], [1140, 724], [1186, 726], [1230, 650]];
  sheep.forEach(([x, y], i) => farmFig({ id: 'sheep' + i, kind: 'sheep', x, y, flip: (i * 7) % 3 ? -1 : 1, fps: 1.2, phase: i * .6, poses: [{ graze: 1 }, { graze: 1, pose: 1 }, {}, { mouth: 1 }], lines: FARM_LINES.sheep, sound: 'baa' }));
  for (const [i, x, y, col, f, extra] of [[0, 1316, 712, P.woodLt, -1, {}], [1, 1330, 610, P.white, -1, {}], [2, 1048, 628, P.brown, 1, {}]])
    farmFig(Object.assign({ id: 'goat' + i, kind: 'goat', x, y, col, flip: f, fps: 1.4, phase: i, poses: [{}, { mouth: 1 }, { graze: 1 }], lines: ['Meh-eh-eh!', 'I eat everything! Even mittens!'], sound: 'baa' }, extra));
  farmFig({ id: 'rackGoat', kind: 'goat', x: 1186, y: 579, z: 606.2, col: P.white, flip: -1, fps: 1, shadow: false, poses: [{ graze: 1 }, { mouth: 1 }], lines: ['King of the hay rack! Meh!'], sound: 'baa' });
  fig({ id: 'paddockHand', x: 1240, y: 700, flip: -1, spec: LOOK.farmHand, look: 'farmHand', fps: 1.2, poses: [{ ra: 1.6 }, { ra: 1.2, mouth: 1 }], lines: ['A sack of feed, not toys!', 'Baa yourself!'] });
  // the shepherd and his wife counting the flock: two more red herrings round Santa's spot among the sheep
  fig({ id: 'shepherd', x: 1106, y: 690, spec: LOOK.farmOld, look: 'farmOld', fps: 1.4, poses: [{ ra: 2.2 }, { ra: 2.2, mouth: 1 }, { ra: 1.4, blink: 1 }], lines: ['Beard and tummy, but a brown coat!', 'Eleven, twelve... thirteen? Who is that?'] });
  fig({ id: 'sheepWife', x: 1126, y: 646, flip: 1, spec: LOOK.farmWife, look: 'farmWife', fps: 1.2, poses: [{ ra: 1.8, la: .9 }, { ra: 1.2, la: .9, mouth: 1 }], lines: ['Red coat, but where\'s my beard?', 'Shoo, sheep, shoo!'] });
  for (const [i, x, y, spec] of [[0, 1128, 754, K[5]], [1, 1146, 760, K[3]], [2, 1166, 756, K[2]]])
    fig({ id: 'feedKid' + i, kind: 'kid', x, y, flip: -1, spec, fps: 1.6, phase: i, poses: [{ ra: 1.9, mouth: 1 }, { ra: 1.6 }, { ra: 2.1, bob: .6 }], lines: ['Here, sheepie!', 'It tickles!', 'Moo to you too!'],
      post: (b, t, o, q, r) => { b.ell(r.hf[0] + 1.5, r.hf[1] - .5, 2.2, 1.2, P.straw, .4); } });
  // the stable: the old man grooming a horse, the stable boy with the water bucket, the dog
  fig({ id: 'stableHorse', kind: 'horse', x: 1206, y: 514, fps: 1, poses: [{ pose: 0, col: P.woodLt }, { pose: 0, col: P.woodLt, bob: .3 }], lines: ['Neigh! A little to the left!'], sound: 'neigh' });
  fig({ id: 'groomer', x: 1188, y: 520, spec: LOOK.farmOld, look: 'farmOld', fps: 2, poses: [{ ra: 2, la: .4 }, { ra: 2.4, la: .4 }, { ra: 2, la: .4, mouth: 1 }], lines: ['White beard and a big tummy. Wrong coat!', 'Brush, brush, shiny for Christmas!'],
    post: (b, t, o, q, r) => b.box(r.hf[0] + 1, r.hf[1], 1.8, 1, .4, P.woodDk, .4) });
  fig({ id: 'stableBoy', x: 1300, y: 494, spec: F.stableBoy, update: pacer(1296, 1384, 494, 8), fps: 3, poses: CARRY, lines: ['Water for the horses!', 'Don\'t spill, don\'t spill!'],
    post: (b, t, o, q, r) => { b.trap(r.hf[0] + .4, r.hf[1] + 3, 1.8, 2.3, 2.2, P.wood, .5); } });
  fig({ id: 'farmDog', kind: 'dog', x: 1370, y: 520, col: P.black, fps: 1.6, poses: [{ pose: 0, wag: 0 }, { pose: 0, wag: 2, mouth: 1 }], lines: ['Woof! I guard the farm!'], sound: 'bark' });
  // the woodshed: the woodcutter, a boy carrying logs in
  fig({ id: 'woodcutter', x: 272, y: 804, spec: LOOK.farmWood, look: 'farmWood', fps: 1.3, poses: [{ ra: 3, la: 2.8, lean: -.3 }, { ra: 1, la: .9, lean: .8, mouth: 1 }], lines: ['Red coat, big tummy, but no white beard!', 'Chop! Chop!'], sound: 'thock',
    post: (b, t, o, q, r) => { const up = q.ra > 2, [hx, hy] = r.hf, ex = hx + (up ? -2 : 5), ey = hy + (up ? -8 : 5); b.seg(hx, hy, ex, ey, .45, .4, P.woodLt, 0); b.trap(ex, ey, 1.4, 2.4, 1.4, P.greyDk, .4, up ? -.2 : 1.2); } });
  fig({ id: 'logKid', kind: 'kid', x: 230, y: 824, spec: K[2], update: pacer(232, 320, 824, 6), fps: 2.6, poses: CARRY, lines: ['Logs for the stove!', 'Heavy!'], post: (b, t, o, q, r) => CARRY_ITEM[4](b, r.hf[0], r.hf[1]) });
  // the costume boy by the haystack, the ham family along the lane
  fig({ id: 'tomteBoy', kind: 'kid', x: 512, y: 652, flip: -1, spec: LOOK.farmBoy, look: 'farmBoy', fps: 1.6, poses: [{ ra: 2.4, mouth: 1 }, { ra: .6 }, { ra: 2.4, bob: 1 }], lines: ['I\'m the tomte tonight! Ho ho!', 'Cotton-wool beard!'] });
  const ham = off => (o, dt, t) => { o.x = -60 + ((t * 11 + off) % 1720); o.y = 872; o.z = 872; o.flip = 1; };
  fig({ id: 'hamDad', x: 640, y: 872, spec: F.hamDad, update: ham(700), fps: 2.4, poses: [{ lf: 2, rf: -2, ra: 1.6, la: 1.4, bob: .4 }, { lf: -2, rf: 2, ra: 1.6, la: 1.4 }], lines: ['The Christmas ham! Mind out!', 'Mmm, mustard and breadcrumbs!'],
    post: (b, t, o, q, r) => { const x = (r.hf[0] + r.hb[0]) / 2 + 2, y = r.hf[1] - 1; b.ell(x, y, 5, 1.2, P.white, .5); b.ell(x, y - 2.6, 4, 2.6, hex('#c9805a'), .6); b.ell(x - .8, y - 3.4, 2, 1, hex('#e0a070'), 0); b.box(x + 4, y - 3, 1, .8, .3, P.white, .3); } });
  fig({ id: 'hamMum', x: 616, y: 872, spec: F.hamMum, update: ham(676), fps: 2.4, poses: CARRY, lines: ['Careful with the ham, dear!', 'And the rice pudding!'], post: (b, t, o, q, r) => CARRY_ITEM[2](b, r.hf[0], r.hf[1]) });
  fig({ id: 'hamKid', kind: 'kid', x: 660, y: 874, spec: K[0], update: ham(720), fps: 3, poses: HOP, lines: ['Is it Christmas Eve yet?', 'Can I have the first slice?'] });
  fig({ id: 'hamDog', kind: 'dog', x: 596, y: 874, col: P.ochre, s: .8, update: ham(656), fps: 5, poses: [{ pose: 0, wag: 0 }, { pose: 1, wag: 2, mouth: 1 }], lines: ['Sniff sniff... HAM!'], sound: 'bark' });
  // two brothers drag the Christmas tree home along the lane the other way
  const treeWay = off => (o, dt, t) => { o.x = 1660 - ((t * 9 + off) % 1720); o.y = 884; o.z = 884; o.flip = -1; };
  fig({ id: 'treeKid0', kind: 'kid', x: 1200, y: 884, spec: K[4], update: treeWay(460), fps: 3, poses: WALK, lines: ['The best tree in the forest!', 'Pull, pull!'],
    pre: (b, t, o, q) => { b.seg(-3.2, -12.5, -19, -3.4, .2, .2, P.woodDk, 0); b.at(o.x - 28 * o.flip, o.y, 1, o.flip); drawSled(b); b.tri(-1, -7, 4.4, 11, .4, P.spruce, .7, PI / 2); b.tri(2, -7, 3.4, 7, .4, P.spruceDk, .5, PI / 2); b.seg(-12, -7, -9, -7, .5, .5, P.wood, 0); b.at(o.x, o.y, o.s, o.flip); } });
  fig({ id: 'treeKid1', kind: 'kid', x: 1255, y: 884, spec: K[1], update: treeWay(405), fps: 3, poses: WAVE, lines: ['Wait for me!', 'I chose it!'] });
  // a maid with a lantern on the way to the barn, a cat on the woodpile, a hare in the field
  fig({ id: 'lanternMaid', x: 980, y: 560, spec: F.maid, update: pacer(964, 1000, 556, 6, 590), fps: 2.6, poses: WALK, lines: ['Light for the milking!', 'God jul, cows!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0], r.hf[1] + 2, .15, .15, P.ink, 0); b.box(r.hf[0], r.hf[1] + 3.6, 1.2, 1.6, .4, P.ochre, .5); } });
  fig({ id: 'shedCat', kind: 'cat', x: 214, y: 772, z: 794.2, col: P.greyDk, fps: .6, shadow: false, poses: [{}, { mouth: 1 }, {}], lines: ['Warm logs, warm cat.'], sound: 'meow' });
  fig({ id: 'hare', kind: 'hare', x: 70, y: 760, s: .9, fps: 1.6, poses: [{ pose: 0 }, { pose: 1 }], lines: ['Just passing through!'], sound: 'giggle' });
  fig({ id: 'farmRobin', kind: 'bird', robin: true, x: 1240, y: 904, z: 916.2, s: 1, fps: 2, poses: [{}, { bob: .5 }, {}, { peck: 1 }], lines: ['Tweet!'], sound: 'chirp', shadow: false });
  // geese by the pump
  for (const [i, x, y, f] of [[1, 616, 630, -1], [2, 632, 640, -1]]) farmFig({ id: 'goose' + i, kind: 'goose', x, y, flip: f, fps: 1.6, phase: i, poses: [{}, { stretch: 1, mouth: 1 }, {}], lines: ['Honk!', 'Hiss! Honk!'], sound: 'caw' });
}
// where Santa hides on the farm
const FARM_SPOTS = [
  { id: 'haystack', mode: 'head', x: 458, y: 634, z: 659.9, flip: 1, diff: 2, hint: 'behind a haystack', reveal: [478, 672] },
  { id: 'barnDoor', mode: 'door', host: 'barn', diff: 3, hint: 'in the barn doorway', reveal: [930, 545] },
  { id: 'hayloft', mode: 'cap', x: 824, y: 448, z: 512.1, flip: 1, diff: 3, hint: 'up in the hayloft', reveal: [880, 560] },
  { id: 'wagon', mode: 'boots', x: 806, y: 596, z: 598.1, flip: 1, diff: 3, hint: 'behind the hay sledge', reveal: [790, 626] },
  { id: 'sheep', mode: 'full', x: 1170, y: 676, flip: -1, diff: 1, hint: 'among the sheep', reveal: [1170, 676] },
  { id: 'porridge', mode: 'head', x: 708, y: 502, z: 523.9, flip: -1, diff: 2, hint: 'behind the grain sacks', reveal: [700, 550] },
  { id: 'woodshed', mode: 'full', x: 205, y: 782, z: 781, flip: 1, diff: 2, hint: 'in the woodshed', reveal: [240, 818] },
];
const FARM_PAGE = { id: 'farm', name: 'The Farm', intro: 'Ho ho! Out of the forest he came, to the old red farm. Can you find him there?', build: () => buildFarm(), backdrop: b => buildFarmBackdrop(b),
  spots: FARM_SPOTS, santa: 'sheep', cam: [800, 640], ask: 'Where is Santa hiding on the farm?' };
