// =====================================================================================
//  Page 3, the forest: tall spruces and birches, the woodcutters sawing and splitting, a horse
//  pulling a log sledge down the forest road, the charcoal burner's croft, a tomte home in the
//  roots of an old spruce, a frozen stream, a moose, skiers and a family fetching their tree.
//  The afternoon is passing: the sun hangs low and warm between the trunks.
// =====================================================================================
// the frozen stream: from the forest at the back, down and away off the right edge
const FOREST_STREAM_PTS = [[860, 372], [890, 410], [950, 450], [1000, 500], [1040, 550], [1070, 600], [1120, 650], [1200, 700], [1290, 750], [1400, 790], [1520, 815], [1640, 830]];
const forestStream = (() => {
  const out = [], P0 = FOREST_STREAM_PTS; let L = 0;
  const segs = []; for (let i = 1; i < P0.length; i++) { const l = Math.hypot(P0[i][0] - P0[i - 1][0], P0[i][1] - P0[i - 1][1]); segs.push(l); L += l; }
  let acc = 0;
  for (let i = 1; i < P0.length; i++) {
    const [x0, y0] = P0[i - 1], [x1, y1] = P0[i], l = segs[i - 1], n = Math.ceil(l / 9);
    for (let j = 0; j < n; j++) { const f = j / n, d = acc + f * l; out.push([lerp(x0, x1, f), lerp(y0, y1, f), lerp(5, 30, d / L)]); }
    acc += l;
  }
  out.push([P0[P0.length - 1][0], P0[P0.length - 1][1], 30]);
  return out;
})();
const forestRoadY = x => 586 + Math.sin(x * .004) * 8;
// the ski track the skiing family follow, front right
const FOREST_SKI = [1150, 975, 1540, 905];
function buildForestBackdrop(b) {
  const W = WORLD.w, H = WORLD.h, hz = WORLD.horizon, rng = new RNG(7);
  b.clear(); b.reset();
  paintSky(b, rng, { sun: [1300, 285], warm: .55, clouds: [[220, 96, 160], [640, 70, 200], [1060, 120, 150], [1460, 90, 130]],
    far: [[200, 260, 46], [640, 240, 60], [1080, 260, 40], [1460, 240, 56]], near: [[80, 200, 26], [480, 230, 22], [900, 200, 30], [1320, 220, 20]] });
  b.box(W / 2, (hz + 18 + H + 60) / 2, W / 2 + 120, (H + 60 - hz - 18) / 2, 0, P.snow, 0);
  // the deep forest along the back: three rows of spruce, paler and smaller the further they stand
  const rows = [[334, 13, 22, .25, 0], [350, 17, 32, .5, 0], [370, 21, 44, .78, .25]];
  rows.forEach(([base, step, hh, dk, ink], r) => {
    const c = mixc(P.spruceFar, P.spruceDk, dk);
    for (let x = -30 + r * 5; x < W + 40; x += step * rng.range(.7, 1.2)) {
      const h = hh * rng.range(.7, 1.3), y = base + rng.range(-4, 6), w = h * rng.range(.22, .3);
      b.tri(x, y - h * .3, w, h * .3, .4, c, ink);
      b.tri(x, y - h * .62, w * .72, h * .26, .3, shade(c, 1.05), ink);
      b.tri(x, y - h * .88, w * .42, h * .16, .2, c, ink);
      if (r === 2) { b.seg(x - w * .1, y - h * .7, x - w * .6, y - h * .5, .8, 1, P.snow, 0); b.seg(x - w * .2, y - h * .4, x - w * .9, y - h * .1, .9, 1.1, P.snow, 0); }
    }
  });
  b.wash(SHAPE.box, W / 2, hz + 70, W / 2 + 120, 12, withA(P.snowSh, .4), 18);
  // a pale low shaft of sun between the trunks
  b.wash(SHAPE.ell, 1240, 420, 220, 60, withA(P.sun, .35), 60);
  // the frozen stream: snowy banks, the ice, a dark run of open water
  const fs = forestStream, rib = (r, c, dy = 0, step = 1, bl = 1.5) => { for (let i = step; i < fs.length; i += step) { const [x0, y0, w0] = fs[i - step], [x1, y1, w1] = fs[i], L = Math.hypot(x1 - x0, y1 - y0) / 2 + r((w0 + w1) / 2) * .3; b.wash(SHAPE.cap, (x0 + x1) / 2, (y0 + y1) / 2 + dy, L, r((w0 + w1) / 2), c, bl, Math.atan2(y1 - y0, x1 - x0), 1); } };
  for (let i = 0; i < fs.length; i += 2) { const [x, y, w] = fs[i]; b.wash(SHAPE.ell, x + 2, y + 2, w * 1.3 + 8, w * .5 + 5, withA(P.snowSh, .45), 6); }
  rib(w => w * .5 + 2.2, shade(P.ice, .86), 1, 2);
  rib(w => w * .5 + .8, P.ice, 0, 2);
  rib(w => w * .14 + .3, withA(P.white, .55), -1.5, 3);
  forestStream.forEach(([x, y, w], i) => { if (i > 40 && i < 70 && i % 3 === 0) b.wash(SHAPE.ell, x + w * .15, y + w * .06, w * .3, w * .09 + .6, withA(P.water, .45), 1.5, .5); });
  for (let i = 1; i < fs.length; i += 5) { const [x, y, w] = fs[i]; b.wash(SHAPE.ell, x - w * .55 - 3, y - w * .2 - 1, w * .4 + 3, 1.8, withA(P.white, .8), 2); }
  // the forest road, rutted by runners and hooves
  for (let x = -40; x < W + 60; x += 34) b.wash(SHAPE.ell, x, forestRoadY(x), 40, 10, withA(P.trodden, .85), 6);
  for (let x = -20; x < W + 60; x += 70) b.wash(SHAPE.ell, x, forestRoadY(x) + 9, 60, 3, withA(P.snowSh, .5), 4);
  for (let x = -20; x < W + 20; x += 40) for (const dy of [-4, -2, 4, 6]) b.seg(x, forestRoadY(x) + dy, x + 42, forestRoadY(x + 42) + dy, .3, .3, withA(P.snowSh, .65), 0);
  for (let x = 0; x < W; x += 9) b.ell(x + rng.range(-2, 2), forestRoadY(x) + 1, 1.1, .6, withA(P.snowSh, .5), 0);
  // the path from the croft down to the road, and the track to the woodcutters
  for (let i = 0; i < 18; i++) { const f = i / 17; b.wash(SHAPE.ell, lerp(266, 300, f), lerp(484, 580, f), 14, 7, withA(P.trodden, .45), 5); }
  for (let i = 0; i < 20; i++) { const f = i / 19; b.wash(SHAPE.ell, lerp(300, 330, f), lerp(596, 730, f), 16, 8, withA(P.trodden, .45), 5); }
  b.wash(SHAPE.ell, 300, 716, 150, 40, withA(P.trodden, .35), 20);
  // sawdust and wood chips round the woodcutters
  for (let i = 0; i < 70; i++) { const a = rng.range(0, TAU), r = rng.range(4, 70); b.dot(300 + Math.cos(a) * r * 1.6, 712 + Math.sin(a) * r * .4, rng.range(.4, .9), withA(rng.pick([P.woodLt, P.ochre, P.wood]), .7)); }
  // ski tracks, hare tracks, footprints, blue tree shadows thrown left by the low sun
  const [sx0, sy0, sx1, sy1] = FOREST_SKI;
  for (const d of [-1.6, 1.6]) for (let i = 0; i < 12; i++) { const f0 = i / 12, f1 = (i + 1) / 12; b.seg(lerp(sx0 - 160, sx1, f0), lerp(sy0 + 14, sy1, f0) + d, lerp(sx0 - 160, sx1, f1), lerp(sy0 + 14, sy1, f1) + d, .3, .3, withA(P.snowSh, .8), 0); }
  for (let i = 0; i < 30; i++) { const x = 660 + i * 22, y = 940 - Math.sin(i * .4) * 18; b.ell(x, y, .9, 1.4, withA(P.snowSh, .6), 0); b.ell(x + 3, y + .5, .9, 1.4, withA(P.snowSh, .6), 0); b.ell(x - 4, y + 3, .7, .7, withA(P.snowSh, .6), 0); }
  for (let i = 0; i < 26; i++) b.ell(lerp(560, 760, i / 25) + (i % 2) * 2.2, lerp(530, 470, i / 25), 1, .55, withA(P.snowSh, .5), 0);
  for (let i = 0; i < 24; i++) b.ell(lerp(1250, 1450, i / 23) + (i % 2) * 2.4, lerp(548, 500, i / 23) + Math.sin(i) * 3, 1.3, .7, withA(P.snowSh, .5), 0);
  for (const [x, y, w] of [[560, 900, 120], [780, 760, 90], [28, 994, 90], [1570, 996, 90], [140, 500, 50], [1100, 470, 50], [420, 860, 50], [1360, 960, 60]]) b.wash(SHAPE.ell, x - w * .5, y + 4, w, w * .12 + 3, withA(P.shadow, .35), 10);
  // drifts and soft hollows
  for (let i = 0; i < 40; i++) { const x = rng.range(20, 1580), y = rng.range(400, 990); b.wash(SHAPE.ell, x, y, rng.range(20, 60), rng.range(2.5, 6), withA(i % 3 ? P.snowSh : P.white, i % 3 ? .28 : .7), 6); }
  return b.bake();
}
// ---- forest folk: each look-alike shares one or two of Santa's tells
LOOK.forestWoodcutter = { coat: P.green, beard: P.white, hair: P.greyLt, belly: .95, hat: 'fur', hatC: P.brown, legs: P.brown, boots: P.black, mitt: P.red };
LOOK.forestCones = { coat: P.brown, beard: P.white, hair: P.greyLt, sack: true, sackC: P.woodLt, hat: 'stocking', hatC: P.red, hatTrim: P.white, legs: P.greyDk, boots: P.black, mitt: P.ochre };
LOOK.forestBasket = { coat: P.red, trim: P.white, long: true, hat: 'kerchief', hatC: P.cream, hair: P.brown, mitt: P.green, boots: P.black };
LOOK.forestCollier = { coat: P.black, belly: 1.1, sack: true, sackC: P.greyDk, hat: 'cap', hatC: P.greyDk, legs: P.black, boots: P.black, mitt: P.greyLt, beard: P.greyDk };
LOOK.forestSkier = { coat: P.red, trim: P.white, belly: .9, hat: 'stocking', hatC: P.blue, hatTrim: P.white, legs: P.blueDk, boots: P.black, mitt: P.blue };
const FOREST_FOLK = {
  sawyer1: { coat: P.blue, hat: 'fur', hatC: P.brown, legs: P.greyDk, boots: P.black, mitt: P.ochre, beard: P.wood },
  sawyer2: { coat: P.mustard, hat: 'cap', hatC: P.greyDk, legs: P.brown, boots: P.black, mitt: P.green, scarf: P.blue },
  splitter: { coat: P.redDk, hat: 'stocking', hatC: P.greyDk, hatTrim: P.cream, legs: P.greyDk, boots: P.black, mitt: P.ochre, beard: P.brown },
  driver: { coat: P.moss, hat: 'fur', hatC: P.black, legs: P.brown, boots: P.black, mitt: P.red, beard: P.greyLt },
  crofter: { coat: P.plum, long: true, hat: 'kerchief', hatC: P.red, mitt: P.cream, boots: P.black, apron: P.cream, hair: P.ochre },
  treeDad: { coat: P.teal, hat: 'stocking', hatC: P.red, hatTrim: P.white, legs: P.greyDk, boots: P.brown, mitt: P.mustard, scarf: P.red },
  treeMum: { coat: P.red, long: true, hat: 'bonnet', hatC: P.cream, hatTrim: P.red, mitt: P.white, boots: P.black, hair: P.ochre },
  skiDad: { coat: P.blueDk, hat: 'stocking', hatC: P.mustard, hatTrim: P.white, legs: P.blueDk, boots: P.black, mitt: P.red, scarf: P.mustard },
  skiMum: { coat: P.red, long: true, hat: 'kerchief', hatC: P.blue, mitt: P.blue, boots: P.black, hair: P.brown },
  kick1: { coat: P.greyLt, long: true, hat: 'fur', hatC: P.greyDk, mitt: P.red, boots: P.black },
  kick2: { coat: P.redDk, hat: 'cap', hatC: P.blue, legs: P.blueDk, boots: P.black, mitt: P.cream, scarf: P.cream },
  water: { coat: P.green, long: true, hat: 'bonnet', hatC: P.red, hatTrim: P.white, mitt: P.ochre, boots: P.brown, hair: P.woodDk },
  fire1: { coat: P.brown, hat: 'cap', hatC: P.red, legs: P.greyDk, boots: P.black, mitt: P.ochre, beard: P.white, hair: P.greyLt },
  fire2: { coat: P.ochre, hat: 'fur', hatC: P.brown, legs: P.brown, boots: P.black, mitt: P.green, belly: .5 },
  carrier1: { coat: P.redDk, hat: 'stocking', hatC: P.green, hatTrim: P.white, legs: P.blueDk, boots: P.black, mitt: P.mustard },
  carrier2: { coat: P.mustard, long: true, hat: 'kerchief', hatC: P.red, mitt: P.red, boots: P.black },
  watcher: { coat: P.green, hat: 'cap', hatC: P.ochre, legs: P.brown, boots: P.brown, mitt: P.ochre, scarf: P.red, beard: P.greyLt },
  berry: { coat: P.rose, long: true, hat: 'bonnet', hatC: P.green, hatTrim: P.cream, mitt: P.red, boots: P.black, hair: P.brown },
};
// ---- forest props
// a tall spruce with its trunk showing below the branches (you can stand behind it)
function forestDrawSpruce(b, t, o) {
  const { x, y, h } = o, tr = o.trunk || h * .16, tw0 = o.tw || h * .035 + 1.5, k = reactK(o, t), sway = wiggle(k, 3, h * .02), n = o.tiers || 7, c1 = o.col || P.spruceDk;
  if (!o.noShadow) b.shadow(x - h * .12, y + 1.5, h * .26, h * .04 + 1, .45);
  b.ell(x - tw0 * 1.1, y - .8, tw0 * .7, 2, P.bark, .5, -.2); b.ell(x + tw0 * 1.1, y - .8, tw0 * .7, 2, P.bark, .5, .2);
  b.trap(x, y - tr / 2 - 5, tw0, tw0 * .75, tr / 2 + 5, P.bark, .7);
  for (let i = 0; i < 4; i++) b.seg(x - tw0 * .55 + i * tw0 * .36, y - 2, x - tw0 * .5 + i * tw0 * .33, y - tr * (.45 + hash1(i, x | 0) * .45), .25, .2, shade(P.bark, .7), 0);
  b.wash(SHAPE.box, x - tw0 * .45, y - tr * .5, tw0 * .3, tr * .45, withA(P.snowMid, .3), 1);
  const top = y - h, base = y - tr;
  for (let i = 0; i < n; i++) {
    const f = i / n, ty = lerp(base, top + h * .1, f), th = (base - top) / n * 1.8, tw = lerp(h * .27 * (o.wide || 1), h * .06, f), sx = x + sway * f;
    b.tri(sx, ty - th / 2, tw, th / 2, .8, i % 2 ? c1 : shade(c1, 1.12));
    for (let j = -2; j <= 2; j++) b.tri(sx + j * tw * .42, ty - 1.2, tw * .2, 2.6, .3, shade(c1, .85), .6);
    b.seg(sx - tw * .2, ty - th * .66, sx - tw * .84, ty - th * .1, th * .05 + .5, th * .07 + .7, P.snow, .6);
    b.seg(sx + tw * .25, ty - th * .56, sx + tw * .7, ty - th * .12, th * .035 + .4, th * .05 + .5, P.snow, .6);
  }
  b.dome(x + sway, top + 2, h * .02 + 1, h * .02 + .6, P.snow, .5);
  b.dome(x, y - .2, tw0 * 2.3, 1.8, P.snow, .5);
}
function forestTree(id, x, y, h, opts) {
  return addObj(Object.assign({ id, x, y, h, draw: forestDrawSpruce, kind: 'tree', dur: 1.2,
    poke: (o) => { puff(o.x, o.y - o.h * .6, 16, { spread: o.h * .2, r: 2.6, g: 50, vy: 5, speed: 10, life: 1.4 }); return 'rustle'; } }, opts));
}
// the old spruce the tomtar live under: a door in its roots, a round window, a stovepipe
function forestDrawRootTree(b, t, o) {
  const { x, y, h } = o, tw = 22, tr = 66, dx = x + o.door, k = reactK(o, t), sway = o.part === 'tree' ? wiggle(k, 3, 3) : 0;
  o.doorK = o.part === 'door' ? k : -1;
  b.shadow(x - 34, y + 2, 76, 8, .45);
  for (const [rx, ry, w, a] of [[-30, -2.5, 15, -.3], [-17, -1.5, 10, -.1], [29, -2.5, 16, .3], [15, -1, 10, .1]]) b.ell(x + rx, y + ry, w, 4.6, P.bark, .7, a);
  b.trap(x, y - tr / 2 - 2, tw, tw * .66, tr / 2 + 2, P.bark);
  for (let i = 0; i < 6; i++) b.seg(x - 18 + i * 7, y - 3, x - 14 + i * 5.4, y - tr + 4, .3, .25, shade(P.bark, .72), 0);
  b.wash(SHAPE.box, x - 13, y - 34, 4, 26, withA(P.moss, .35), 3);
  const top = y - h, base = y - tr + 6, n = 8;
  for (let i = 0; i < n; i++) {
    const f = i / n, ty = lerp(base, top + h * .1, f), th = (base - top) / n * 1.8, tw2 = lerp(66, 10, f), sx = x + sway * f;
    b.tri(sx, ty - th / 2, tw2, th / 2, .8, i % 2 ? P.spruceDk : P.spruce);
    for (let j = -2; j <= 2; j++) b.tri(sx + j * tw2 * .42, ty - 1.2, tw2 * .2, 2.8, .3, shade(P.spruceDk, .85), .6);
    b.seg(sx - tw2 * .2, ty - th * .66, sx - tw2 * .84, ty - th * .1, th * .05 + .6, th * .07 + .8, P.snow, .6);
    b.seg(sx + tw2 * .25, ty - th * .56, sx + tw2 * .7, ty - th * .12, th * .035 + .5, th * .05 + .6, P.snow, .6);
  }
  b.dome(x + sway, top + 2, 4, 2.6, P.snow, .5);
  // the stovepipe, the round window, the door and its step
  b.seg(x + 16, y - 50, x + 23, y - 56, 1.1, 1.1, P.greyDk, .5); b.box(x + 23.4, y - 58, 1.6, 1.4, .3, P.greyDk, .4);
  b.ring(x + 11, y - 42, 4.2, 4.2, 1.1, P.woodLt, .5); b.ell(x + 11, y - 42, 3.1, 3.1, P.glassWarm, .3); b.seg(x + 11, y - 45, x + 11, y - 39, .3, .3, P.woodLt, 0); b.seg(x + 8, y - 42, x + 14, y - 42, .3, .3, P.woodLt, 0);
  b.dome(x + 11, y - 46.4, 4, 1.3, P.snow, .4);
  drawDoor(b, dx, y - 4, o, t);
  b.box(dx, y - 1.5, 10, 1.6, .6, P.stone, .5);
  b.tri(dx, y - 37, 10, 3, .5, P.woodDk, .5); b.tri(dx, y - 38.4, 10.5, 2.4, .5, P.snow, .3);
  b.glow(dx + 14, y - 22, 8, P.sun, .6); b.box(dx + 14, y - 22, 1.6, 2.2, .5, P.glassWarm, .5); b.tri(dx + 14, y - 25.2, 2, 1.2, .1, P.black, .3);
  for (const [rx, w] of [[-30, 12], [29, 13], [-17, 7]]) b.dome(x + rx, y - 5.6, w, 1.6, P.snow, .4);
}
// a timber stack, cut ends facing us, stakes at either end
function forestDrawStack(b, t, o) {
  const { x, y, w } = o, hw = w / 2, k = reactK(o, t), rows = 5;
  b.shadow(x - 14, y + 2, hw + 12, 5, .45);
  for (const s of [-1, 1]) b.seg(x + s * (hw + 1.5), y + .5, x + s * (hw + 2.2), y - 40, .9, .8, P.woodDk, .5);
  b.box(x, y - rows * 3.6, hw, rows * 3.6, .8, P.woodDk);
  for (let r = 0; r < rows; r++) for (let i = 0, n = Math.floor(w / 7); i < n; i++) {
    const lx = x - hw + 3.6 + i * (w - 7.2) / (n - 1) + (r % 2 ? 1.6 : 0), ly = y - 3.6 - r * 7, jig = k >= 0 && (i + r) % 3 === 1 ? Math.sin(k * 30 + i) * (1 - k) * .9 : 0;
    if (lx > x + hw - 2) continue;
    b.ell(lx, ly + jig, 3.5, 3.4, (i + r) % 3 ? P.woodLt : P.ochre, .45); b.ring(lx, ly + jig, 1.8, 1.7, .25, withA(P.wood, .8), 0); b.dot(lx, ly + jig, .5, P.wood);
  }
  b.box(x, y - 36.6, hw + 2, 2, 1.6, P.snow, .6);
  for (let i = 0; i < 4; i++) b.ell(x - hw * .7 + i * hw * .48, y - 37.4 - (i % 2) * .6, hw * .22, 1.6, P.snow, 0);
}
// a fallen spruce: the root plate on its edge at the left, the trunk resting clear of the snow
function forestDrawFallen(b, t, o) {
  const { x, y, w } = o, hw = w / 2, k = reactK(o, t), j = wiggle(k, 4, .5), ty = y - 12 + j;
  b.wash(SHAPE.ell, x - hw - 18, y + 1, 24, 4, withA(P.shadow, .45), 3);
  b.wash(SHAPE.ell, x + hw * .7, y + 1, 18, 2.6, withA(P.shadow, .35), 2);
  // the root plate, earth and stones caught in it
  b.ell(x - hw - 4, y - 15, 9, 17, P.woodDk, .7);
  for (let i = 0; i < 7; i++) { const a = -PI / 2 + (i - 3) * .45; b.seg(x - hw - 4, y - 15, x - hw - 4 + Math.cos(a) * 3 - 6, y - 15 + Math.sin(a) * 19, 1, .3, P.bark, .4); }
  b.ell(x - hw - 6, y - 10, 3, 2.4, P.stone, .4); b.ell(x - hw - 2, y - 22, 2.2, 1.8, P.stoneDk, .4);
  b.dome(x - hw - 4, y - 31.5, 7, 2.4, P.snow, .5);
  // the trunk
  b.seg(x - hw, ty, x + hw, ty + 1, 6.2, 5.2, P.bark);
  for (let i = 0; i < 7; i++) b.seg(x - hw + 10 + i * 18, ty - 3 + (i % 2), x - hw + 22 + i * 18, ty - 2.6 + (i % 2), .3, .3, shade(P.bark, .7), 0);
  b.ell(x + hw, ty + 1, 2.6, 5.2, P.woodLt, .6); b.ring(x + hw, ty + 1, 1.4, 3, .25, P.wood, 0);
  for (const [bx, a] of [[-hw * .3, -1], [hw * .2, -.6], [hw * .55, -1.2]]) b.seg(x + bx, ty - 4, x + bx + Math.cos(a) * 9, ty - 4 + Math.sin(a) * 9, 1, .4, P.bark, .5);
  b.seg(x - hw + 2, ty - 5, x + hw - 4, ty - 4.4, 1.8, 1.4, P.snow, .5);
  for (let i = 0; i < 5; i++) b.ell(x - hw + 14 + i * 26, ty - 6.6, 6, 1.6, P.snow, 0);
  // the far end props it on a stub of branch
  b.seg(x + hw * .82, ty + 5, x + hw * .9, y, 1.1, .9, P.bark, .5);
  b.dome(x + hw * .86, y - .2, 4, 1.2, P.snow, .3);
}
// the charcoal kiln: a smoking mound of earth and turf under the snow
function forestDrawKiln(b, t, o) {
  const { x, y } = o, k = reactK(o, t), big = k >= 0 ? (1 - k) : 0;
  b.shadow(x - 10, y + 2, 42, 6, .45);
  b.dome(x, y - 14, 34, 14, P.woodDk);
  b.dome(x, y - 14.6, 30, 12.6, P.bark, .3);
  b.dome(x - 4, y - 19, 22, 8.6, P.snow, .4); b.wash(SHAPE.dome, x + 12, y - 14, 14, 6, withA(P.snowSh, .4), 3);
  for (const [vx, vy] of [[-18, 6], [8, 5], [22, 8]]) { b.glow(x + vx, y - vy, 6, P.ochre, .5 + Math.sin(t * 3 + vx) * .2); b.ell(x + vx, y - vy, 1.4, 1, P.red, 0); }
  for (let i = 0; i < 5; i++) { const ph = (t * .16 + i / 5) % 1, r = 3 + ph * 10; b.wash(SHAPE.ell, x - 2 + ph * ph * 30 + Math.sin(t + i * 2) * 3, y - 28 - ph * 80 - big * 10, r * 1.3, r, withA(P.smoke, .45 * (1 - ph) * Math.min(1, ph * 6)), r * .7); }
  b.seg(x + 30, y, x + 38, y - 30, .5, .5, P.woodDk, .3); b.seg(x + 34, y, x + 37, y - 28, .4, .4, P.woodDk, .3);
  for (let i = 0; i < 6; i++) b.seg(x + 30 + i * .6, y - 3 - i * 4.6, x + 34 + i * .5, y - 3 - i * 4.6, .3, .3, P.woodDk, 0);
}
// the sawhorse with a log on it and the two-man saw going to and fro (the sawyers follow its beat)
const forestSawK = t => Math.sin(t * TAU * .8);
function forestDrawSaw(b, t, o) {
  const { x, y } = o, s = forestSawK(t);
  b.shadow(x - 6, y + 1.5, 24, 3, .4);
  for (const sx of [-12, 12]) { b.seg(x + sx - 4, y, x + sx + 4, y - 13, .8, .7, P.wood, .5); b.seg(x + sx + 4, y, x + sx - 4, y - 13, .8, .7, P.woodDk, .5); }
  b.seg(x - 24, y - 12.5, x + 24, y - 11.5, 4, 3.6, P.bark);
  b.seg(x - 23, y - 16, x + 23, y - 15.2, 1.2, 1, P.snow, .3);
  b.ell(x + 24, y - 11.5, 1.6, 3.6, P.woodLt, .5); b.ell(x - 24, y - 12.5, 1.8, 4, P.woodLt, .5);
  // the blade, its handles held by the sawyers either side
  const bx = x + 1 + s * 6;
  b.box(bx, y - 13, 18, 1.4, .3, P.greyLt, .4); for (let i = 0; i < 12; i++) b.tri(bx - 16 + i * 2.9, y - 11.4, .9, .8, .05, P.greyDk, 0, PI);
  b.seg(bx - 18, y - 13, bx - 19, y - 18, .7, .7, P.woodDk, .3); b.seg(bx + 18, y - 13, bx + 19, y - 18, .7, .7, P.woodDk, .3);
  b.wash(SHAPE.box, x + 1, y - 13, .9, 4, withA(P.woodDk, .5), 0);
  for (let i = 0; i < 5; i++) { const ph = (t * 1.3 + i / 5) % 1; b.dot(x + 1 + (hash1(i, 3) - .5) * 4, y - 10 + ph * 10, .5, withA(P.woodLt, 1 - ph)); }
  b.dome(x + 1, y - .2, 6, 1.4, P.woodLt, 0);
}
function forestDrawBlock(b, t, o) {
  const { x, y } = o, k = reactK(o, t), hop = k >= 0 ? Math.sin(Math.min(1, k * 2) * PI) * 1.4 : 0;
  b.shadow(x - 4, y + 1, 9, 2.4, .4);
  b.box(x, y - 4, 6, 4, 1, P.wood); b.ell(x, y - 8, 6, 1.9, P.woodLt, .5); b.ring(x, y - 8, 3, .9, .3, P.wood, 0);
  b.box(x, y - 12.5 - hop, 2.4, 3.6, .6, P.woodLt, .5); b.ell(x, y - 16 - hop, 2.4, .8, P.ochre, .3);
  // split billets about the block
  for (const [dx, a] of [[-10, .3], [-7, -.2], [9, .5], [12, -.1]]) b.box(x + dx, y - 1.4, 2.6, 1.3, .5, (dx & 1) ? P.woodLt : P.ochre, .4, a);
}
function forestDrawRock(b, t, o) {
  const { x, y, w } = o;
  b.shadow(x - w * .3, y + 1, w * 1.1, w * .22 + 1, .45);
  b.dome(x, y - w * .4, w, w * .4 + .5, P.stoneDk); b.ell(x + w * .3, y - w * .3, w * .45, w * .25, P.stone, 0);
  b.dome(x - w * .1, y - w * .75, w * .82, w * .26 + 1, P.snow, .5); b.ell(x - w * .5, y - w * .55, w * .3, w * .12 + .5, P.snow, .3);
}
// fly agarics poking up through the snow
function forestDrawShrooms(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 4, .8);
  b.shadow(x - 2, y + .5, 7, 1.6, .35);
  for (const [dx, h, r] of [[-4, 4, 2.6], [1, 6, 3.4], [5, 3, 2]]) {
    b.box(x + dx, y - h / 2, .8, h / 2, .3, P.cream, .4);
    b.dome(x + dx + j, y - h - r * .3, r, r * .6, P.red, .5); b.dot(x + dx + j - r * .4, y - h - r * .55, .45, P.white); b.dot(x + dx + j + r * .35, y - h - r * .45, .4, P.white);
    b.dome(x + dx + j, y - h - r * .8, r * .7, .6, P.snow, 0);
  }
  b.dome(x, y - .2, 8, 1.4, P.snow, .3);
}
// a stump with a tiny tomte door in it
function forestDrawStump(b, t, o) {
  const { x, y, w } = o, k = reactK(o, t), open = k >= 0 ? Math.sin(Math.min(1, k * 1.5) * PI) : 0;
  b.shadow(x - w * .4, y + 1.5, w * 1.2, 2.6, .45);
  b.ell(x - w * .9, y - 1, w * .4, 1.6, P.bark, .5); b.ell(x + w * .9, y - 1, w * .4, 1.6, P.bark, .5);
  b.box(x, y - w * .6, w * .8, w * .6, .6, P.bark);
  for (let i = 0; i < 3; i++) b.seg(x - w * .5 + i * w * .5, y - 1, x - w * .45 + i * w * .48, y - w * 1.1, .25, .2, shade(P.bark, .7), 0);
  b.ell(x, y - w * 1.2, w * .8, w * .25, P.snow, .5); b.dome(x, y - w * 1.25, w * .7, w * .2, P.snow, 0);
  if (o.door) {
    b.dome(x - w * .1, y - 3, 2.6, 3, P.woodDk, .4);
    if (open > .1) b.dome(x - w * .1, y - 3, 2.2, 2.6, P.glassWarm, 0);
    b.dome(x - w * .1 - open * 1.6, y - 3, 2.2 * (1 - open * .7), 2.6, P.red, .3);
    b.dot(x - w * .1 + 1.2 - open * 2.2, y - 3, .35, P.ochre);
  }
}
// a footbridge where the road crosses the stream
function forestDrawBridge(b, t, o) {
  const { x, y } = o, k = reactK(o, t);
  b.wash(SHAPE.ell, x + 4, y + 4, 28, 4, withA(P.shadow, .45), 3);
  for (let i = 0; i < 9; i++) { const j = k >= 0 ? Math.sin(k * 20 + i) * (1 - k) * .5 : 0; b.box(x - 20 + i * 5, y - 1 + j, 2.4, 6, .3, i % 2 ? P.woodLt : P.wood, .4); }
  for (const s of [-1, 1]) {
    b.seg(x - 22, y - 2 + s * 6, x + 22, y - 2 + s * 6, .5, .5, P.woodDk, .3);
    for (const px of [-20, 0, 20]) b.seg(x + px, y - 2 + s * 6, x + px, y - 11 + s * 6, .7, .6, P.woodDk, .4);
    b.seg(x - 21, y - 10 + s * 6, x + 21, y - 10 + s * 6, .6, .6, P.wood, .4); b.seg(x - 21, y - 11.2 + s * 6, x + 21, y - 11.2 + s * 6, .6, .7, P.snow, .2);
  }
  b.wash(SHAPE.box, x, y - 1, 18, 4, withA(P.snow, .7), 2);
}
// the hay rack where the croft feeds the moose and the deer
function forestDrawRack(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 3, 1);
  b.shadow(x - 8, y + 1.5, 22, 3.6, .45);
  for (const s of [-1, 1]) b.seg(x + s * 14, y, x + s * 14, y - 26, .9, .8, P.woodDk, .5);
  b.trap(x, y - 13, 12, 14, 9, P.straw, .5); for (let i = 0; i < 9; i++) b.seg(x - 11 + i * 2.7, y - 4, x - 12 + i * 2.9 + j, y - 21, .3, .3, P.strawDk, 0);
  for (let i = 0; i < 6; i++) b.seg(x - 12 + i * 4.8, y - 4, x - 13.5 + i * 5.4, y - 21, .3, .3, P.woodDk, 0);
  b.tri(x, y - 30, 19, 5.4, .5, P.woodDk, .6); b.tri(x, y - 31.4, 19.5, 4.6, .5, P.snow, .3);
  for (let i = 0; i < 6; i++) b.ell(x - 16 + i * 6 + (i % 2) * 2, y - 2, 2.4, 1.2, P.straw, .3);
}
// the croft's bird table
function forestDrawFeeder(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 3, .8);
  b.shadow(x - 3, y + 1, 5, 1.6, .35);
  b.seg(x, y, x + j, y - 20, .7, .6, P.woodDk, .4);
  b.box(x + j, y - 20.5, 6, .7, .2, P.wood, .4); for (let i = 0; i < 5; i++) b.dot(x + j - 4 + i * 2, y - 21.4, .5, P.strawDk);
  b.seg(x + j - 5, y - 21, x + j - 5, y - 26, .35, .35, P.woodDk, 0); b.seg(x + j + 5, y - 21, x + j + 5, y - 26, .35, .35, P.woodDk, 0);
  b.tri(x + j, y - 28.4, 7.5, 2.6, .3, P.falu, .5); b.tri(x + j, y - 29.6, 7.6, 2, .3, P.snow, .2);
  b.seg(x + j + 5, y - 21, x + j + 6, y - 16, .15, .15, P.inkSoft, 0); b.ell(x + j + 6, y - 15, 1.4, 1, P.ochre, .3);
}
// animals with a body of their own: drawn in the fig's frame (facing +x), q from figPose
function forestAnimal(fn, shadow = 7) {
  return (b, t, o) => {
    const q = figPose(o, t);
    if (shadow) b.shadow(o.x + 3 * o.flip, o.y + .5, shadow * o.s, 2 * o.s, .45);
    b.flags = FIG_FLAGS; b.at(o.x, o.y - (q.bob || 0), o.s, o.flip);
    fn(b, q, t, o); b.flags = 0; b.reset();
  };
}
function forestMoose(b, q) {
  const graze = q.graze ? 1 : 0, c = P.brown, dk = shade(P.brown, .72);
  const leg = (lx, a) => { b.seg(lx, -18, lx + Math.sin(a) * 3, -1.2, 1.9, 1.1, dk, .8); b.ell(lx + Math.sin(a) * 3 + .4, -.8, 1.3, .8, P.black, .5); };
  leg(-11, 0); leg(9, q.step ? .3 : 0);
  b.ell(0, -24, 17, 8.4, c); b.ell(8, -28, 9, 6, shade(c, .95)); b.ell(-14, -23, 2.4, 1.8, dk, .5);
  b.ell(-1, -18.6, 12, 2.4, shade(c, 1.12), 0);
  leg(-7, q.step ? -.3 : 0); leg(13, 0);
  const hx = graze ? 23 : 22, hy = graze ? -14 : -32;
  b.seg(12, -27, hx - 3, hy + 2, 4.6, 3.4, c);
  b.ell(hx, hy, 4.4, 3.6, c, 1, graze ? 1.2 : .1); b.ell(hx + (graze ? 1.4 : 5), hy + (graze ? 4.6 : 1.2), 3.6, 2.6, shade(c, .85), .6, graze ? 1.3 : .2);
  b.dot(hx + 1, hy - 1, .55, P.ink); b.seg(hx - 1, hy + 3, hx - 1.4, hy + 8, 1.1, .5, dk, .4);
  b.ell(hx - 3, hy - 3.6, 1.4, 2.4, c, .6, -.5);
  if (!q.calf) for (const s of [-1, 1]) { const ax = hx - 2 + s * 2, ay = hy - 5; b.ell(ax + s * 6, ay - 2, 6.4, 2.6, P.woodLt, .8, s * .3); for (let i = 0; i < 4; i++) b.seg(ax + s * (2 + i * 2.6), ay - 3, ax + s * (1.6 + i * 3), ay - 7.6 + Math.abs(i - 1.5) * .6, .55, .35, P.woodLt, .5); }
  b.ell(-6, -32, 8, 1.6, P.snow, .4, -.05);
}
function forestDeer(b, q) {
  const c = P.wood, graze = q.graze ? 1 : 0;
  const leg = (lx, a) => b.seg(lx, -10, lx + Math.sin(a) * 2, -.6, .9, .5, shade(c, .8), .6);
  leg(-6, 0); leg(5, 0);
  b.ell(0, -12.5, 8.4, 4, c); b.ell(-7.6, -13, 2.4, 2.4, P.cream, .4); b.ell(0, -10.6, 6, 1.4, shade(c, 1.15), 0);
  leg(-4, q.step ? .4 : 0); leg(7, 0);
  const hx = graze ? 12 : 10.5, hy = graze ? -5 : -21;
  b.seg(6, -14.5, hx - 1, hy + 1.6, 2.2, 1.4, c);
  b.ell(hx, hy, 2.6, 2, c, 1, graze ? 1 : .3); b.ell(hx + (graze ? 1 : 2.6), hy + (graze ? 2.6 : 1), 1.6, 1.2, shade(c, .85), .4);
  b.dot(hx + .3, hy - .5, .4, P.ink); b.ell(hx - 2, hy - 2.6, 1, 1.8, c, .5, -.5); b.ell(hx - .5, hy - 3, .9, 1.7, c, .5, .3);
}
function forestSquirrel(b, q) {
  const c = P.fox, up = q.eat ? 1 : 0;
  b.ell(-4, -7 - up, 3, 5.6, c, .7, -.3); b.ell(-4.6, -12 - up, 2.4, 2, c, .5);
  b.ell(0, -4.4, 3, 3.6, c); b.ell(1, -3.6, 1.6, 2.4, P.cream, 0);
  b.ell(1.6, -8.6, 2.2, 2, c); b.tri(.8, -11.2, .5, 1.1, .05, c, .4); b.dot(2.4, -9, .35, P.ink);
  if (up) b.ell(3.4, -6.6, 1.1, 1.4, P.woodDk, .4);
  b.ell(-1, -.6, 2, .8, c, .4);
}
function forestOwl(b, q) {
  const c = P.greyLt, blink = q.blink ? 1 : 0, turn = q.look || 0;
  b.ell(0, -7, 4.6, 6.4, c); b.ell(-2.4, -7, 2, 5, shade(c, .85), .4, .1); b.ell(.6, -5, 2.6, 3.4, P.cream, 0);
  for (let i = 0; i < 3; i++) b.seg(-1 + i * 1.2, -6 + i * 1.4, i * 1.2, -5.4 + i * 1.4, .25, .25, P.inkSoft, 0);
  b.ell(turn, -12.6, 4, 3.4, c); b.tri(turn - 2.8, -15.8, .8, 1.2, .05, c, .4); b.tri(turn + 2.8, -15.8, .8, 1.2, .05, c, .4);
  for (const s of [-1, 1]) { b.ell(turn + s * 1.6, -12.8, 1.3, blink ? .3 : 1.3, P.ochre, .3); if (!blink) b.dot(turn + s * 1.6, -12.8, .55, P.black); }
  b.tri(turn, -11, .5, .9, .05, P.ochre, .2, PI);
  b.seg(-1, -.6, -1, .3, .3, .3, P.ochre, 0); b.seg(1, -.6, 1, .3, .3, .3, P.ochre, 0);
}
function forestWoodpecker(b, q) {
  const peck = q.peck ? 1 : 0;
  b.seg(-.5, 0, -1.4, 4.4, .9, .3, P.black, .3);
  b.ell(0, -3, 2, 4, P.black, .6, .15); b.ell(.6, -2, 1.2, 2.4, P.white, 0);
  b.ell(1 + peck, -7.2, 1.9, 1.7, P.black, .5); b.ell(.6 + peck, -8.4, 1.2, .8, P.red, 0); b.ell(1.6 + peck, -6.8, 1, .7, P.white, 0);
  b.tri(3.6 + peck * 1.6, -7, .4, 1.4, .05, P.greyDk, 0, PI / 2);
}
// ---- the page
function forestPokeRoot(o, wx, wy) {
  const dx = wx - (o.x + o.door);
  if (Math.abs(dx) < 9 && wy > o.y - 34) { o.part = 'door'; o.dur = 2.6; say(o.x + o.door, o.y - 40, 'Shh! The little ones are napping!'); return 'door'; }
  if (wy < o.y - 60) { o.part = 'tree'; o.dur = 1.2; puff(o.x, o.y - o.h * .55, 16, { spread: 40, r: 2.6, g: 50, vy: 5, speed: 10, life: 1.4 }); return 'rustle'; }
  o.part = 'trunk'; o.dur = .5; return 'knock';
}
function buildForest() {
  sceneReset(31);
  // the charcoal burner's croft comes first (its roof is hit by its outline)
  cottage('fHut', 250, 470, 92, 32, P.falu, { windows: [-24], deco: [0], door: 16, chimney: -26, doorC: P.green, doorLine: 'Wipe the soot off your boots!', winLine: 'Come in and warm up!' });
  addObj({ id: 'fRoot', x: 780, y: 760, h: 150, door: -6, doorC: P.red, wreath: true, draw: forestDrawRootTree, poke: forestPokeRoot, dur: 1.2, kind: 'cottage',
    shape: (o, wx, wy, tol) => houseHit(wx, wy, tol, o.x, 24, o.y - 66, o.y + 2, o.y - o.h - 6, o.y - 58, 68, 4) });
  addObj({ id: 'fRoot-smoke', x: 803, y: 702, z: 760.6, anim: true, draw: drawSmoke });
  // the back of the forest: a row of spruces, the croft yard, the kiln, the hay rack
  for (const [x, y, h] of [[20, 380, 70], [110, 372, 60], [330, 378, 64], [420, 386, 72], [540, 376, 58], [690, 384, 66], [780, 374, 60], [990, 380, 62], [1080, 392, 56], [1190, 376, 70], [1290, 382, 58], [1420, 374, 66], [1510, 388, 74]]) tree(x, y, h, { noShadow: true });
  forestTree('fBigL', 86, 446, 150); forestTree('fBigC', 1140, 452, 120); forestTree('fBigR', 1570, 436, 160);
  forestTree('fBack1', 610, 410, 96, { noShadow: true }); forestTree('fBack2', 960, 420, 104);
  birch(400, 442, 70, .03); birch(730, 436, 64, -.02); birch(1330, 444, 72, .02); birch(1040, 430, 60, -.03);
  addObj({ id: 'fWoodpile', x: 350, y: 478, w: 50, draw: drawWoodpile, poke: () => 'thock', dur: .8 });
  addObj({ id: 'fKiln', x: 470, y: 470, anim: true, draw: forestDrawKiln, dur: 1.4,
    poke: (o) => { puff(o.x, o.y - 30, 14, { c: P.smoke, r: 3, speed: 14, vy: -20, g: -10, life: 1.4 }); say(o.x, o.y - 50, 'The charcoal is nearly done!'); return 'crackle'; } });
  addObj({ id: 'fFeeder', x: 160, y: 492, draw: forestDrawFeeder, poke: () => 'chirp', dur: 1 });
  tree(640, 476, 40, { id: 'fXmasTree' });
  addObj({ id: 'fRack', x: 1400, y: 470, draw: forestDrawRack, poke: () => 'straw', dur: 1 });
  bush(40, 476, 11); bush(560, 462, 10); bush(1480, 464, 12); bush(1080, 478, 10); bush(870, 470, 9);
  // the forest road and the bridge over the stream
  addObj({ id: 'fBridge', x: 1062, y: 584, draw: forestDrawBridge, poke: () => 'clack', dur: .8 });
  addObj({ id: 'fLamp', x: 720, y: 606, draw: drawLantern, poke: () => 'jingle', dur: 1.2 });
  // the woodcutters' clearing: the saw, the chopping block, the timber stack, the campfire
  addObj({ id: 'fSaw', x: 231, y: 690, anim: true, draw: forestDrawSaw, poke: (o) => { puff(o.x, o.y - 10, 8, { c: P.woodLt, r: 1, speed: 20 }); return 'swish'; }, dur: .6 });
  addObj({ id: 'fBlock', x: 372, y: 704, draw: forestDrawBlock, poke: () => 'thock', dur: .6 });
  addObj({ id: 'fStack', x: 480, y: 690, w: 70, draw: forestDrawStack, poke: (o) => { puff(o.x, o.y - 40, 12, { spread: 30, r: 2.4, g: 60, vy: 8, speed: 10 }); return 'thock'; }, dur: 1 });
  addObj({ id: 'fFire', x: 140, y: 770, anim: true, draw: drawBonfire, poke: (o) => { puff(o.x, o.y - 14, 12, { c: P.ochre, r: .9, speed: 40, vy: -40, g: -10, life: 1, grow: 0 }); return 'crackle'; }, dur: 1.2 });
  addObj({ id: 'fHole', x: 1150, y: 670, w: 7, draw: drawIceHole, poke: () => 'splash', dur: 1 });
  addObj({ id: 'fBucket', x: 1164, y: 680, draw: (b, t, o) => { b.shadow(o.x + 1, o.y + .5, 3, 1, .35); b.trap(o.x, o.y - 2.6, 2.2, 2.8, 2.6, P.greyLt, .5); b.ell(o.x, o.y - 5.2, 2.8, .8, P.water, .3); b.ring(o.x, o.y - 6, 2.6, 2, .25, P.greyDk, 0); }, poke: () => 'bucket', dur: .5, hit: [-5, -9, 5, 2] });
  // stumps (two with tomte doors), rocks, fly agarics, lanterns
  for (const [i, x, y, w, door] of [[0, 640, 722, 8, 1], [1, 900, 706, 7, 0], [2, 1420, 704, 8, 1], [3, 60, 870, 9, 0], [4, 1250, 900, 7, 1]]) addObj({ id: 'fStump' + i, x, y, w, door, draw: forestDrawStump, poke: (o) => { if (o.door) say(o.x, o.y - 20, 'Who\'s knocking?'); return 'knock'; }, dur: 1 });
  for (const [i, x, y, w] of [[0, 56, 640, 14], [1, 700, 650, 10], [2, 1520, 664, 16], [3, 440, 936, 12], [4, 1300, 860, 13], [5, 860, 640, 9], [6, 20, 760, 12]]) addObj({ id: 'fRock' + i, x, y, w, draw: forestDrawRock, poke: () => 'crunch', dur: .4 });
  for (const [i, x, y] of [[0, 620, 790], [1, 880, 800], [2, 250, 934], [3, 1350, 840], [4, 720, 964], [5, 1480, 740], [6, 40, 690]]) addObj({ id: 'fShroom' + i, x, y, draw: forestDrawShrooms, poke: () => 'plop', dur: .8 });
  for (const [x, y] of [[420, 962], [1310, 944], [860, 740]]) addObj({ x, y, anim: true, draw: drawSnowLantern, poke: () => 'jingle', dur: .8, kind: 'lantern' });
  // the front: the great pine, the fallen spruce, birches, framing trees
  forestTree('fPine', 560, 900, 230, { trunk: 48 });
  addObj({ id: 'fFallen', x: 980, y: 860, w: 140, draw: forestDrawFallen, poke: (o) => { puff(o.x, o.y - 18, 14, { spread: 60, r: 2.2, g: 60, vy: 6, speed: 10 }); return 'thock'; }, dur: 1 });
  forestTree('fFrameL', 24, 996, 230); forestTree('fFrameR', 1576, 998, 250);
  forestTree('fFront1', 186, 980, 130); forestTree('fFront2', 1440, 1000, 120);
  birch(360, 990, 120, .03); birch(1100, 996, 110, -.03); birch(1380, 960, 110, .02); birch(780, 994, 90, -.02);
  bush(660, 984, 12); bush(990, 980, 11); bush(250, 840, 10); bush(1200, 810, 11); bush(470, 790, 10);
  // the wood itself: spruces of every size all through the picture
  for (const [i, x, y, h, c] of [[0, 30, 730, 150, 0], [1, 600, 640, 110, 1], [2, 690, 690, 104, 0], [3, 960, 760, 150, 1], [4, 1350, 680, 130, 0], [5, 1530, 740, 140, 1],
    [6, 1080, 720, 110, 0], [7, 450, 870, 110, 1], [8, 240, 880, 120, 0], [9, 90, 960, 150, 1], [11, 720, 880, 140, 1], [12, 1180, 862, 150, 0],
    [13, 1480, 880, 150, 1], [14, 1024, 1000, 100, 0], [15, 870, 530, 110, 1], [16, 410, 556, 90, 0], [17, 40, 540, 110, 1], [18, 1470, 640, 100, 0]])
    forestTree('fWood' + i, x, y, h, { tiers: 6, col: c ? P.spruce : P.spruceDk });
  forestFolk();
  // the busy crowd, kept off the stream, the road, the ski track and Santa's spots
  const reserved = [];
  forestStream.forEach(([x, y, w], i) => { if (i % 4 === 0) reserved.push([x - w - 12, y - w * .45 - 10, x + w + 12, y + w * .45 + 6]); });
  crowd({ seed: 303, spots: FOREST_SPOTS,
    zones: [[40, 404, 1560, 552], [40, 612, 1560, 986]],
    reserved: reserved.concat([[1000, 890, 1560, 992], [530, 500, 790, 540], [640, 920, 960, 956], [370, 720, 450, 744], [1190, 690, 1300, 760], [630, 860, 710, 882]]),
    groups: { costume: 4, look: 10, chat: 10, walker: 10, dogWalk: 3, kids: 5, snowballs: 1, sing: 1, sledPull: 3, wave: 3, shovel: 1, snowman: 1, tomte: 8, birds: 4, cat: 1 },
    props: 10, propKinds: ['tree', 'bush', 'birch', 'snowlantern', 'sled', 'tree'] });
}
// carried, drawn and dragged things for the folk
function forestLogSledge(b) {
  b.seg(-20, -1, 16, -1, .6, .6, P.woodDk, .3); b.seg(16, -1, 19, -4, .6, .6, P.woodDk, .3);
  for (const bx of [-12, 8]) b.box(bx, -3, 1.2, 2, .3, P.wood, .3);
  for (const [dy, dx, c] of [[-6, 0, P.bark], [-6, -2, P.bark], [-11, -1, P.bark]]) b.seg(-26 + dx, dy, 22 + dx, dy, 2.8, 2.6, c, .8);
  for (const [ex, ey] of [[22, -6], [20, -6.4], [21, -11]]) { b.ell(ex, ey, 1.2, 2.6, P.woodLt, .4); b.dot(ex, ey, .4, P.wood); }
  b.seg(-24, -14.2, 20, -14, 1, 1, P.snow, .3);
}
function forestSkis(b, q) { b.seg(-9, -.3, 11, -.3, .45, .45, P.wood, .3); b.seg(11, -.3, 13, -2, .45, .3, P.wood, .3); }
function forestPoles(b, r) { for (const h of [r.hb, r.hf]) { b.seg(h[0], h[1] - 1, h[0] - 4, 0, .3, .3, P.woodDk, 0); b.ring(h[0] - 3.6, -1, 1, .4, .2, P.woodDk, 0); } }
function forestFolk() {
  const K = KIDS, F = FOREST_FOLK;
  // the croft: the crofter feeding the birds, the collier by his kiln, a cat at the door
  fig({ id: 'fCrofter', x: 184, y: 490, flip: -1, spec: F.crofter, fps: 1.2, poses: [{ ra: 1.5, la: .8 }, { ra: 2.3, la: .8, mouth: 1 }, { ra: 1.5, la: .8, blink: 1 }], lines: ['Breakfast, little birds!', 'A cold one tonight, I think.'],
    post: (b, t, o, q, r) => { b.ell(r.hb[0] + 1, r.hb[1] + 1, 2.6, 1.8, P.wood, .4); if (q.ra > 2) for (let i = 0; i < 3; i++) b.dot(r.hf[0] + 2 + i * 1.6, r.hf[1] - 1 + i * 1.2, .4, P.strawDk); } });
  for (const [i, x, y, z, f] of [[0, 150, 496, 0, 1], [1, 172, 500, 0, -1], [2, 158, 471, 492.2, 1]]) fig({ id: 'fFeedBird' + i, kind: 'bird', x, y, z: z || y, flip: f, s: .8, fps: 3, phase: i, poses: [{}, { peck: 1 }, {}, { bob: 1 }], lines: ['Cheep!'], sound: 'chirp', shadow: false });
  fig({ id: 'fCollier', x: 516, y: 480, flip: -1, spec: LOOK.forestCollier, look: 'forestCollier', fps: 1, poses: [{ ra: 1.2, la: .4 }, { ra: 2, la: .4, mouth: 1 }], lines: ['Sooty sack, sooty face. Not Santa!', 'Charcoal for the smithy!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 3, r.hf[1] - 12, .4, .4, P.woodDk, 0); } });
  fig({ id: 'fHutCat', kind: 'cat', x: 284, y: 476, col: P.ochre, fps: 1, poses: [{ pose: 0 }, { pose: 0, blink: 1 }], lines: ['Mrrow. The fire is that way.'], sound: 'meow', s: .9 });
  fig({ id: 'fCones', x: 312, y: 506, flip: -1, spec: LOOK.forestCones, look: 'forestCones', fps: 1.2, poses: [{ ra: .4 }, { ra: 1.8, mouth: 1 }], lines: ['A sack of pine cones for the fire!', 'Cones, not presents!'] });
  // the family choosing their Christmas tree
  fig({ id: 'fTreeDad', x: 620, y: 482, spec: F.treeDad, fps: 1.6, poses: [{ ra: 2.8, la: 2.6, lean: -.2 }, { ra: .9, la: .8, lean: .7 }], lines: ['This one! It\'s perfect!', 'Chop, chop!'], sound: 'thock',
    post: (b, t, o, q, r) => { const up = q.ra > 2, [x, y] = r.hf; b.seg(r.hb[0], r.hb[1], x + (up ? -1 : 5), y + (up ? -7 : 2), .4, .4, P.wood, .3); b.box(x + (up ? -1 : 5.5), y + (up ? -8 : 3), 1.8, 1.2, .2, P.greyDk, .4, up ? .6 : 1.4); } });
  fig({ id: 'fTreeMum', x: 668, y: 484, flip: -1, spec: F.treeMum, fps: 1, poses: [{ ra: 2.4, mouth: 1 }, { ra: .6 }, { ra: .6, blink: 1 }], lines: ['Isn\'t it a bit crooked?', 'Mind your toes, dear!'] });
  fig({ id: 'fTreeKid', kind: 'kid', x: 652, y: 496, spec: K[2], fps: 2.4, poses: [{ ra: 2.8, la: 2.8, bob: 1.4, mouth: 1 }, { ra: 1, la: 1 }], lines: ['Our very own tree!', 'Can I put the star on?'] });
  // two carrying a cut tree home along the edge of the wood
  fig({ id: 'fCarry', x: 600, y: 524, spec: F.carrier1, update: pacer(580, 770, 522, 9, 516), fps: 2.6, poses: [{ lf: 2, rf: -2, ra: 2.6, la: .3 }, { lf: -2, rf: 2, ra: 2.6, la: -.3 }], lines: ['Heave!', 'Nearly home!'],
    pre: (b, t, o, q) => { b.at(o.x - 34 * o.flip, o.y, 1, o.flip); drawPerson(b, F.carrier2, { lf: q.rf, rf: q.lf, ra: 2.6, la: .2, mouth: poseAt(t, .6, 3) === 0 ? 1 : 0 }); b.at(o.x, o.y, 1, o.flip);
      b.seg(-30, -33, 6, -33, .8, .7, P.bark, .3);
      for (let i = 0; i < 5; i++) { const x = -40 + i * 7, r = 2 + i * 1.3; b.ell(x, -33, 4.2, r, i % 2 ? P.spruce : P.spruceDk, .6); b.ell(x - 1, -33 - r * .7, 3, .9, P.snow, 0); }
      b.tri(-45, -33, 1.2, 2, .1, P.spruceDk, .4, -PI / 2); } });
  // the meadow at the back right: the moose and her calf, two deer at the hay rack, a hare, a lost reindeer
  fig({ id: 'fMoose', kind: 'moose', x: 1250, y: 512, s: 1, fps: .5, poses: [{ graze: 1 }, { graze: 1, step: 1 }, {}, { graze: 1 }], lines: ['Mmmrrph.', 'Moose don\'t hide Santas. Probably.'], sound: 'moose', draw: forestAnimal(forestMoose, 18) });
  fig({ id: 'fCalf', kind: 'moose', x: 1306, y: 526, s: .62, fps: .9, poses: [{ calf: 1 }, { calf: 1, graze: 1 }, { calf: 1, step: 1 }], lines: ['Mmmeh!'], sound: 'moose', draw: forestAnimal(forestMoose, 16) });
  fig({ id: 'fDeer0', kind: 'reindeer', x: 1374, y: 490, s: 1, fps: .8, poses: [{ graze: 1 }, {}, { graze: 1, step: 1 }], lines: ['Mmm, hay!'], sound: 'snort', draw: forestAnimal(forestDeer, 9) });
  fig({ id: 'fDeer1', kind: 'reindeer', x: 1438, y: 496, flip: -1, s: .9, fps: .7, phase: 1, poses: [{}, { graze: 1 }, { graze: 1 }], lines: ['*sniff sniff*'], sound: 'snort', draw: forestAnimal(forestDeer, 9) });
  fig({ id: 'fHare', kind: 'hare', x: 1484, y: 512, s: 1, fps: 1.6, poses: [{ pose: 0 }, { pose: 1 }], lines: ['Hop!'], sound: 'giggle' });
  fig({ id: 'fReindeer', kind: 'reindeer', x: 1526, y: 546, flip: -1, fps: 1.6, lines: ['Has anyone seen Santa?', 'He was just here a moment ago!'], sound: 'snort', draw: drawReindeer, poses: [{}] });
  // the road: a horse hauling a log sledge, kicksleds
  fig({ id: 'fHorse', kind: 'horse', x: 300, y: forestRoadY(300) - 3, fps: 3, poses: [{ pose: 0 }, { pose: 1, bob: .5 }], lines: ['Neigh!', 'Heavy logs today!'], sound: 'neigh',
    update: (o, dt, t) => { forestPace(o, dt, 80, 960, 22); o.y = forestRoadY(o.x) - 3; o.z = o.y; },
    pre: (b, t, o, q) => { b.at(o.x - 34 * o.flip, o.y, 1, o.flip); forestLogSledge(b); b.at(o.x - 40 * o.flip, o.y - 8, 1, o.flip); drawPerson(b, F.driver, { bob: 6, ra: 1.7, la: 1.5, ll: 3, rl: 3, lf: 3, rf: 4, mouth: poseAt(t, .7, 3) === 0 ? 1 : 0 }); b.at(o.x, o.y, 1, o.flip);
      b.seg(-30, -22, -4, -14, .15, .15, P.inkSoft, 0); } });
  fig({ id: 'fKick1', x: 200, y: forestRoadY(200) + 6, spec: F.kick1, fps: 2.4, poses: [{ rf: -3.5, rl: 2, la: 2, ra: 2, lean: .4 }, { rf: 2, la: 2, ra: 2, lean: .2 }], lines: ['Wheee, downhill!', 'Hold on, little one!'],
    update: (o, dt, t) => { forestPace(o, dt, 100, 700, 26, .3); o.y = forestRoadY(o.x) + 6; o.z = o.y; },
    pre: (b, t, o, q) => { b.at(o.x + 7 * o.flip, o.y, 1, o.flip); drawKicksled(b); b.at(o.x + 7 * o.flip, o.y, .72, o.flip); drawPerson(b, K[3], { bob: 9, ra: 2.4, la: 1.6, mouth: 1 }); b.at(o.x, o.y, 1, o.flip); } });
  fig({ id: 'fKick2', x: 1300, y: forestRoadY(1300) + 6, spec: F.kick2, fps: 2.4, poses: [{ rf: -3.5, rl: 2, la: 2, ra: 2, lean: .4 }, { rf: 2, la: 2, ra: 2, lean: .2 }], lines: ['Off to Grandma\'s!', 'Mind the bridge!'],
    update: (o, dt, t) => { forestPace(o, dt, 1140, 1560, 24, .7); o.y = forestRoadY(o.x) + 6; o.z = o.y; },
    pre: (b, t, o, q) => { b.at(o.x + 7 * o.flip, o.y, 1, o.flip); drawKicksled(b); b.box(3.5, -12, 4, 3, .6, P.wood, .6); b.ell(3.5, -15.4, 3.4, 1, P.red, .3); b.at(o.x, o.y, 1, o.flip); } });
  // the woodcutters: two at the saw, one splitting, a boy carrying billets, the campfire
  const sawPose = side => t => { const s = forestSawK(t) * side; return { ra: 1.5 - s * .25, la: 1.3 - s * .25, lean: .5 + s * .25, rf: s > 0 ? 1 : 0 }; };
  const sawHands = (hx0) => (b, t, o, q, r) => { const lx = (hx0 + forestSawK(t) * 6 - o.x) * o.flip; b.seg(r.hf[0], r.hf[1], lx, -18, .9, .9, o.spec.coat, .3); b.dot(lx, -18, 1.4, o.spec.mitt); };
  fig({ id: 'fSawyer1', x: 202, y: 692, spec: F.sawyer1, poses: sawPose(1), post: sawHands(214), lines: ['To you!', 'To me!', 'Nearly through!'] });
  fig({ id: 'fSawyer2', x: 260, y: 692, flip: -1, spec: F.sawyer2, poses: sawPose(-1), post: sawHands(250), lines: ['To me!', 'Steady now!', 'Timber! Well, sort of.'] });
  fig({ id: 'fSplitter', x: 356, y: 706, spec: F.splitter, fps: 1.2, poses: [{ ra: 3, la: 2.8, lean: -.3 }, { ra: .8, la: .7, lean: .8 }], lines: ['One more for the pile!', 'Crack!'], sound: 'thock',
    post: (b, t, o, q, r) => { const up = q.ra > 2, [x, y] = r.hf; b.seg(r.hb[0], r.hb[1], x + (up ? -2 : 6), y + (up ? -8 : 2), .45, .45, P.wood, .3); b.box(x + (up ? -2 : 6.5), y + (up ? -9 : 3), 2.2, 1.4, .3, P.greyDk, .4, up ? .6 : 1.4); } });
  fig({ id: 'fWoodcutter', x: 420, y: 742, flip: -1, spec: LOOK.forestWoodcutter, look: 'forestWoodcutter', fps: 1, poses: [{ ra: .5, la: 2.4, mouth: 1 }, { ra: .5, la: 1.4 }], lines: ['White beard, big belly, green coat!', 'I fell trees, not chimneys!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1] - 2, r.hf[0] + 1, 0, .45, .45, P.wood, .3); b.box(r.hf[0] + 1.4, -1.2, 1.4, 2, .3, P.greyDk, .4); } });
  fig({ id: 'fLogBoy', kind: 'kid', x: 400, y: 734, spec: K[1], update: pacer(380, 446, 734, 8), fps: 3, poses: [{ lf: 2, rf: -2, ra: 1.6, la: 1.6 }, { lf: -2, rf: 2, ra: 1.6, la: 1.6 }], lines: ['Three logs! I\'m strong!', 'Where do these go?'],
    post: (b, t, o, q, r) => { for (let i = 0; i < 3; i++) b.box(r.hf[0] - 1, r.hf[1] - 2 - i * 2.4, 4, 1.1, .3, i % 2 ? P.ochre : P.woodLt, .4); } });
  fig({ id: 'fFire1', x: 114, y: 766, spec: F.fire1, fps: 1.3, poses: [{ ra: 1.5, la: 1.4 }, { ra: 1.6, la: 1.5, mouth: 1 }], lines: ['Coffee\'s on!', 'Warm your hands, lads!'],
    post: (b, t, o, q, r) => { b.box(r.hf[0] + 3, r.hf[1] + 2, 2, 2.4, .4, P.black, .5); b.seg(r.hf[0], r.hf[1], r.hf[0] + 3, r.hf[1] - .4, .2, .2, P.black, 0); } });
  fig({ id: 'fFire2', x: 168, y: 762, flip: -1, spec: F.fire2, fps: 1.1, poses: [{ ra: 1.5, la: 1.3 }, { ra: 1.4, la: 1.5, blink: 1 }], lines: ['Lunch break!', 'My sandwich is frozen!'] });
  fig({ id: 'fFireKid', kind: 'kid', x: 132, y: 792, spec: K[4], fps: 1.4, poses: [{ ra: 1.8 }, { ra: 2, mouth: 1 }], lines: ['My sausage is on fire!', 'Mmm, smoky!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 9, r.hf[1] - 8, .25, .25, P.woodDk, 0); b.seg(r.hf[0] + 7.4, r.hf[1] - 6.8, r.hf[0] + 9.6, r.hf[1] - 8.6, .7, .7, P.redDk, .4); } });
  fig({ id: 'fFireDog', kind: 'dog', x: 94, y: 788, col: P.woodDk, fps: 1, poses: [{ pose: 0, wag: 0 }, { pose: 0, wag: 2, mouth: 1 }], lines: ['Woof! Sausage?'], sound: 'bark', s: .85 });
  // the tomtar at home in the roots
  fig({ id: 'fRootTomte0', kind: 'tomte', x: 812, y: 766, flip: -1, spec: TOMTE, fps: 1.6, poses: [{ ra: 1, la: .8, lean: .4 }, { ra: .4, la: 1.4, lean: .4 }], lines: ['Sweep, sweep, sweep!', 'I\'m a tomte, not Santa!'],
    post: (b, t, o, q, r) => { b.seg(r.hb[0], r.hb[1], r.hf[0] + 3, 0, .3, .3, P.wood, 0); b.tri(r.hf[0] + 3, -.8, 2, 1, .1, P.straw, .3); } });
  fig({ id: 'fRootTomte1', kind: 'tomte', x: 744, y: 772, spec: TOMTE, fps: 1, poses: [{ ra: 1.6 }, { ra: 1.8, blink: 1 }], lines: ['Our door is the reddest in the wood!', 'I\'m a tomte, not Santa!'],
    post: (b, t, o, q, r) => { b.glow(r.hf[0], r.hf[1] + 3, 5, P.sun, .5); b.box(r.hf[0], r.hf[1] + 3, 1, 1.4, .3, P.glassWarm, .4); } });
  fig({ id: 'fRootTomte2', kind: 'tomte', x: 820, y: 792, spec: TOMTE, update: pacer(820, 880, 794, 6), fps: 3, poses: [{ lf: 1.5, rf: -1.5, ra: 2.4 }, { lf: -1.5, rf: 1.5, ra: 2.4 }], lines: ['A pine cone for the stove!', 'I\'m a tomte, not Santa!'],
    post: (b, t, o, q, r) => { b.ell(r.hf[0], r.hf[1] - 2, 1.6, 2.4, P.woodDk, .4); } });
  fig({ id: 'fRootTomte3', kind: 'tomte', x: 640, y: 708, z: 722.2, spec: TOMTE, fps: .8, poses: [{}, { blink: 1 }, { look: 1 }], lines: ['This stump is my lookout!', 'I\'m a tomte, not Santa!'], shadow: false });
  // squirrels, the owl on the root plate, the woodpecker, the fox after the hare
  fig({ id: 'fSquirrel0', kind: 'hare', x: 1024, y: 846, z: 860.2, s: .9, fps: 2, poses: [{ eat: 1 }, {}, { eat: 1 }], lines: ['Chk-chk! My cone!'], sound: 'chirp', draw: forestAnimal(forestSquirrel, 0) });
  fig({ id: 'fSquirrel1', kind: 'hare', x: 1422, y: 694, z: 704.2, flip: -1, s: .9, fps: 1.6, poses: [{}, { eat: 1 }], lines: ['Chk-chk!'], sound: 'chirp', draw: forestAnimal(forestSquirrel, 0) });
  fig({ id: 'fSquirrel2', kind: 'hare', x: 700, y: 820, s: 1, update: pacer(640, 700, 872, 26), fps: 4, poses: [{}, { eat: 1 }], lines: ['Chk-chk-chk!'], sound: 'chirp', draw: forestAnimal(forestSquirrel, 4) });
  fig({ id: 'fOwl', kind: 'bird', x: 906, y: 830, z: 860.3, s: 1, fps: .6, poses: [{}, { blink: 1 }, { look: 1 }, { look: -1 }], lines: ['Hoo! Hoo-hoo!', 'Too early. Go away.'], sound: 'hum', shadow: false, draw: forestAnimal(forestOwl, 0) });
  fig({ id: 'fPecker', kind: 'bird', x: 1386, y: 920, z: 960.2, s: 1, fps: 4, poses: [{ peck: 1 }, {}, { peck: 1 }, {}, {}, {}], lines: ['Rat-a-tat-tat!'], sound: 'knock', shadow: false, draw: forestAnimal(forestWoodpecker, 0) });
  fig({ id: 'fFox', kind: 'fox', x: 680, y: 944, update: pacer(660, 900, 944, 18), fps: 4, poses: [{ pose: 0 }, { pose: 1 }], lines: ['Yip! Come back, hare!'], sound: 'yip' });
  fig({ id: 'fFoxHare', kind: 'hare', x: 720, y: 940, update: pacer(696, 936, 940, 18 * 240 / 240), fps: 4, poses: [{ pose: 1 }, { pose: 0 }], lines: ['Can\'t catch me!'], sound: 'giggle' });
  // the stream: a girl fetching water at the ice hole, children sliding down the ice
  fig({ id: 'fWater', x: 1180, y: 678, flip: -1, spec: F.water, fps: 1, poses: [{ ra: 1, lean: .6 }, { ra: 1.3, lean: .5, mouth: 1 }], lines: ['Water for the coffee!', 'Brr, cold fingers!'] });
  for (const [i, spec] of [[0, K[0]], [1, K[5]]]) fig({ id: 'fSlide' + i, kind: 'kid', x: 1210, y: 706, spec, update: pacer(1200 + i * 30, 1290 + i * 30, 700 + i * 16, 22, 750 + i * 12), fps: 1, phase: i, poses: [{ lf: 3, rf: -1.6, rl: 1.6, la: 2.4, ra: 2.2, lean: .7, mouth: 1 }, { lf: 3, rf: -1.6, rl: 1.6, la: 2.2, ra: 2.5, lean: .7 }], lines: ['Wheee!', 'The stream is a slide!'] });
  // the skiing family along the track at the front
  [[F.skiDad, 'person'], [F.skiMum, 'person'], [K[3], 'kid']].forEach(([spec, kind], i) => fig({ id: 'fSki' + i, kind, spec, x: 1300 - i * 24, y: 950, u: .2 - i * .06, fps: 1.4, phase: i * .4,
    update: pacer(1150, 1540, 975, 14, 905), poses: [{ lf: 3, rf: -2, la: -.4, ra: 1.2, lean: .5 }, { lf: -2, rf: 3, la: 1.2, ra: -.4, lean: .5 }], lines: i === 2 ? ['Wait for me!', 'My skis are too long!'] : ['Lovely snow today!', 'Keep up, little one!'],
    pre: (b, t, o, q) => forestSkis(b, q), post: (b, t, o, q, r) => forestPoles(b, r) }));
  // a few look-alikes about the wood
  fig({ id: 'fBasketLady', x: 612, y: 918, spec: LOOK.forestBasket, look: 'forestBasket', fps: 1, poses: [{ ra: .7, la: 1.4 }, { ra: .7, la: 1.6, mouth: 1 }], lines: ['Red and white, but I\'m a lady!', 'Lingonberries under the snow!'],
    post: (b, t, o, q, r) => { b.trap(r.hb[0], r.hb[1] + 3, 3.4, 2.6, 2.4, P.woodLt, .5); b.ring(r.hb[0], r.hb[1], 2.8, 2.6, .3, P.wood, 0); b.dot(r.hb[0] - 1, r.hb[1] + 1, .6, P.red); b.dot(r.hb[0] + 1, r.hb[1] + .8, .6, P.red); } });
  fig({ id: 'fSkier', x: 1080, y: 876, flip: -1, spec: LOOK.forestSkier, look: 'forestSkier', fps: 1, poses: [{ ra: .6, la: 2.6, mouth: 1 }, { ra: .6, la: .6 }], lines: ['Red coat, round belly, no beard!', 'I\'m resting my legs.'],
    pre: (b, t, o, q) => { b.seg(-14, -18, -12, 0, .6, .5, P.wood, .3); b.seg(-11, -19, -10, 0, .6, .5, P.wood, .3); } });
  fig({ id: 'fWatcher', x: 1200, y: 540, flip: -1, spec: F.watcher, fps: .8, poses: [{ ra: 2.4, la: .3, look: 1 }, { ra: 2.4, la: .3 }], lines: ['Shh! Don\'t scare the moose!', 'What a big one!'] });
  fig({ id: 'fBerry', x: 340, y: 860, spec: F.berry, fps: 1.2, poses: [{ ra: .8, la: .6, lean: 1 }, { ra: 1, la: .6, lean: 1, mouth: 1 }], lines: ['Lingonberries under the snow!', 'Just a few more!'],
    post: (b, t, o, q, r) => { b.trap(r.hb[0], r.hb[1] + 3, 3, 2.4, 2.2, P.woodLt, .5); b.dot(r.hb[0], r.hb[1] + 1, .7, P.red); } });
}
// a pacer that can start anywhere along its way
function forestPace(o, dt, x0, x1, speed, u0 = 0) {
  o.u = (o.u ?? u0) + dt * speed / Math.abs(x1 - x0);
  const p = o.u % 2, f = p < 1 ? p : 2 - p, e = sstep(0, 1, f) * .1 + f * .9;
  o.x = lerp(x0, x1, e); o.flip = (p < 1) === (x1 > x0) ? 1 : -1;
}
// where Santa hides in the forest
const FOREST_SPOTS = [
  { id: 'pine', mode: 'head', x: 551, y: 873, z: 899.5, flip: -1, diff: 2, hint: 'behind the great pine', reveal: [536, 906] },
  { id: 'root', mode: 'door', host: 'fRoot', diff: 3, hint: 'in the tomte door in the roots', reveal: [764, 774] },
  { id: 'logs', mode: 'cap', x: 500, y: 657, z: 689.9, flip: 1, diff: 3, hint: 'behind the timber stack', reveal: [524, 706] },
  { id: 'fallen', mode: 'boots', x: 990, y: 858, z: 860.1, flip: -1, diff: 3, hint: 'under the fallen spruce', reveal: [1000, 880] },
  { id: 'woodcutters', mode: 'full', x: 300, y: 718, flip: -1, diff: 1, hint: 'among the woodcutters', reveal: [300, 720] },
  { id: 'hut', mode: 'head', x: 202, y: 451, z: 469.5, flip: -1, diff: 2, hint: 'round the corner of the croft', reveal: [188, 488] },
  { id: 'moose', mode: 'head', x: 1244, y: 476, z: 511.5, flip: 1, diff: 2, hint: 'behind the moose', reveal: [1226, 532] },
];
const FOREST_PAGE = { id: 'forest', name: 'The Forest', intro: 'Off he tramped into the deep, snowy forest, where the woodcutters saw and the tomtar live in the roots of the old spruce. Can you find him there?',
  build: () => buildForest(), backdrop: b => buildForestBackdrop(b), spots: FOREST_SPOTS, santa: 'woodcutters', cam: [800, 650], ask: 'Where is Santa hiding in the forest?' };
