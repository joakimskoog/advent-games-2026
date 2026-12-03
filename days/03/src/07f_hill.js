// =====================================================================================
//  Page 5, the sledding hill: sleds and a family toboggan whooshing down the big hill and
//  trudging back up, a ski jump and a slalom, a snow fort battle, the warming hut selling
//  hot chocolate, a bonfire, a waiting horse sleigh. The last and latest page of the book:
//  the sun sits on the far hills, everything glows pink and gold, and the sky above is left
//  open for what comes on Christmas Eve night.
// =====================================================================================
const HILL_BIG = { x: 1150, y: 1010, rx: 720, ry: 760 };
const HILL_SKI = { x: 150, y: 820, rx: 340, h: 540 };
const HILL_SUN = [600, 300];
const HILL_SKY = { sun: HILL_SUN, warm: 1, clouds: [[120, 74, 110], [1180, 92, 170], [1470, 150, 110], [1110, 196, 80], [180, 210, 70]],
  far: [[140, 220, 56], [520, 240, 50], [860, 220, 62], [1260, 260, 66]], near: [[360, 200, 28], [690, 230, 32], [990, 200, 26]] };
// the near ridge the sun sinks behind, and the far village and its church on it
function hillRidge(b, rng) {
  const hz = WORLD.horizon;
  b.dome(690, hz + 14 - 16, 230, 16, P.hill, 0);
  for (let i = 0; i < 26; i++) { const dx = rng.range(-.85, .85) * 230, ty = hz + 14 - 32 * Math.sqrt(Math.max(0, 1 - (dx / 230) ** 2)) + rng.range(1, 5), th = rng.range(5, 9) * 1.4; b.tri(690 + dx, ty - th / 2, th * .36, th / 2, .3, P.spruceFar, 0); }
}
function hillVillage(b) {
  const hz = WORLD.horizon;
  for (const [x, w] of [[652, 7], [690, 8], [760, 6], [792, 7]]) { const y = hz + 14; b.box(x, y - 3, w, 3, .2, P.falu, .5); b.trap(x, y - 7.4, w + 2, w * .4, 1.6, P.roof, .5); b.trap(x, y - 7.9, w + 2.2, w * .4, 1.2, P.snow, 0); b.dot(x - w * .4, y - 3, .8, P.glassWarm); }
  { const cx = 728, cy = hz + 6; b.box(cx, cy - 5, 9, 5, .3, P.white, .5); b.trap(cx, cy - 12, 10, 6, 2.4, P.roof, .5); b.box(cx - 11, cy - 11, 3, 11, .3, P.white, .5); b.tri(cx - 11, cy - 28, 3.4, 6.5, .2, P.roof, .5); }
}
const hillBigY = x => { const d = (x - HILL_BIG.x) / HILL_BIG.rx; return Math.abs(d) >= 1 ? 1e4 : HILL_BIG.y - HILL_BIG.ry * Math.sqrt(1 - d * d); };
const hillSkiY = x => { const d = (x - HILL_SKI.x) / HILL_SKI.rx; return Math.abs(d) >= 1 ? 1e4 : HILL_SKI.y - HILL_SKI.h * Math.sqrt(1 - d * d); };
const HILL_WARM = hex('#f3cdb0'), HILL_GOLD = hex('#f1c48a'), HILL_DUSK = hex('#b9b4cc');
// the sled runs: a curve down the hill (p0, bend, p2), which way the riders face going down, and
// the lane beside it where they trudge back up pulling their sleds
const HILL_TRACKS = {
  A: { p: [[930, 316], [820, 560], [700, 822]], f: -1, lane: 30 },
  B: { p: [[1072, 292], [1022, 560], [962, 836]], f: -1, lane: 36 },
  C: { p: [[1200, 296], [1254, 560], [1204, 842]], f: 1, lane: 30 },
  T: { p: [[1342, 346], [1348, 450], [1302, 566]], f: -1, lane: 20, per: 22, down: 4 },
};
const hillBez = (p, s) => { const [a, c, e] = p, v = 1 - s; return [v * v * a[0] + 2 * v * s * c[0] + s * s * e[0], v * v * a[1] + 2 * v * s * c[1] + s * s * e[1]]; };
// where a sledder is at time t: [x, y, flip, riding, sledX, sledY]
function hillSledAt(T, t) {
  const per = T.per || 28, dn = T.down || 5, rest = 2, top = 1.6, up = per - dn - rest - top, a = T.p[0], e = T.p[2], L = T.lane;
  let u = ((t % per) + per) % per;
  if (u < dn) { const s = u / dn, w = .5 * s * s + .25 * (1 - Math.cos(s * PI)), [x, y] = hillBez(T.p, w); return [x, y, T.f, 1, x, y]; }
  u -= dn;
  if (u < rest) { const k = sstep(.3, 1, u / rest); return [e[0] + L * k, e[1] - Math.sin(k * PI) * 3, L > 0 ? 1 : -1, 0, e[0] + L * k * .7, e[1] + 2]; }
  u -= rest;
  if (u < up) { const s = u / up, [x, y] = hillBez(T.p, 1 - s), [sx, sy] = hillBez(T.p, Math.min(1, 1 - s + .045)); return [x + L, y, -T.f, 0, sx + L, sy + 2]; }
  const k = sstep(0, 1, (u - up) / top), [bx, by] = hillBez(T.p, .045);
  return [a[0] + L * (1 - k), a[1], L > 0 ? -1 : 1, 0, lerp(bx + L, a[0], k), lerp(by + 2, a[1], k)];
}
// a walk along a polyline at even speed, u in 0..1: [x, y, dirX]
function hillPathAt(pts, u) {
  let total = 0; const seg = [];
  for (let i = 0; i < pts.length - 1; i++) { const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(d); total += d; }
  let r = clamp(u, 0, 1) * total;
  for (let i = 0; i < seg.length; i++) {
    if (r <= seg[i] || i === seg.length - 1) { const k = clamp(r / seg[i], 0, 1), [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; return [lerp(x0, x1, k), lerp(y0, y1, k), x1 - x0]; }
    r -= seg[i];
  }
  return [pts[0][0], pts[0][1], 1];
}
// the ski jump: in-run down the tower, the flight, the landing, a cheer, the walk back and the climb
const HILL_JUMP = { top: [78, 212], lip: [240, 294], land: [372, 432], stop: [424, 640], per: 30,
  back: [[424, 640], [300, 556], [196, 448], [104, 334], [84, 302], [80, 212]] };
function hillJumpAt(t) {
  const J = HILL_JUMP, u = ((t % J.per) + J.per) % J.per;
  if (u < 2.6) { const s = u / 2.6, w = s * s; return { x: lerp(J.top[0], J.lip[0], w), y: lerp(J.top[1], J.lip[1], w), f: 1, ph: 'run', a: Math.atan2(J.lip[1] - J.top[1], J.lip[0] - J.top[0]) }; }
  if (u < 4.2) { const s = (u - 2.6) / 1.6; return { x: lerp(J.lip[0], J.land[0], s), y: lerp(J.lip[1], J.land[1], s * s * .75 + s * .25) - Math.sin(s * PI) * 16, f: 1, ph: 'fly', a: lerp(.05, .5, s) }; }
  if (u < 6.4) { const s = (u - 4.2) / 2.2, e = 1 - (1 - s) * (1 - s); return { x: lerp(J.land[0], J.stop[0], e), y: lerp(J.land[1], J.stop[1], e), f: 1, ph: 'out', a: .3 * (1 - s) }; }
  if (u < 8) return { x: J.stop[0], y: J.stop[1], f: 1, ph: 'cheer', a: 0 };
  const s = (u - 8) / (J.per - 8), [x, y, dx] = hillPathAt(J.back, s);
  return { x, y, f: dx > 2 ? 1 : -1, ph: s > .86 ? 'climb' : 'walk', a: 0 };
}
// the slalom: weaving down between the flags, then side-stepping back up
const HILL_GATES = [[1440, 430], [1506, 486], [1438, 542], [1510, 598], [1444, 654], [1514, 712]];
function hillSlalomAt(t, ph = 0) {
  const per = 24, u = (((t + ph) % per) + per) % per, y0 = 404, y1 = 760;
  if (u < 7) { const s = u / 7, y = lerp(y0, y1, s), x = 1476 + Math.sin(s * PI * 5.2 + .4) * 50, dx = Math.cos(s * PI * 5.2 + .4); return [x, y, dx > 0 ? 1 : -1, 1]; }
  if (u < 8.5) return [1476 + Math.sin(PI * 5.2 + .4) * 50, y1, 1, 2];
  const s = (u - 8.5) / (per - 8.5), [x, y] = hillPathAt([[1476 + Math.sin(PI * 5.2 + .4) * 50, y1], [1570, 720], [1570, 430], [1476 + Math.sin(.4) * 50, y0]], s);
  return [x, y, s < .1 ? 1 : -1, 0];
}
function buildHillBackdrop(b) {
  const W = WORLD.w, H = WORLD.h, hz = WORLD.horizon, rng = new RNG(7), [sx, sy] = HILL_SUN;
  b.clear(); b.reset();
  paintSky(b, rng, HILL_SKY);
  // the low sun, half sunk behind the near ridge, warms the whole sky pink and gold
  b.wash(SHAPE.ell, sx, sy + 6, 420, 70, withA(hex('#f0b08a'), .35), 70);
  b.wash(SHAPE.box, W / 2, 40, W / 2 + 200, 40, withA(HILL_DUSK, .22), 50);
  b.glow(sx, sy + 2, 110, HILL_GOLD, .6);
  b.ell(sx, sy + 4, 28, 28, hex('#f5bd78'), 0); b.ell(sx, sy + 4, 22, 22, hex('#fcdca6'), 0);
  hillRidge(b, rng);
  b.wash(SHAPE.ell, sx, sy + 8, 150, 22, withA(HILL_GOLD, .4), 30);
  hillVillage(b);
  // the snowfield, blushing in the low light
  b.box(W / 2, (hz + 18 + H + 60) / 2, W / 2 + 120, (H + 60 - hz - 18) / 2, 0, P.snow, 0);
  b.wash(SHAPE.box, W / 2, hz + 24, W / 2 + 120, 7, withA(P.snowSh, .22), 18);
  b.wash(SHAPE.box, W / 2, hz + 70, W / 2 + 120, 50, withA(HILL_WARM, .4), 40);
  // the little ski-jump hill on the left, then the big sledding hill
  b.dome(HILL_SKI.x, HILL_SKI.y - HILL_SKI.h / 2, HILL_SKI.rx, HILL_SKI.h / 2, P.snow, 0);
  b.wash(SHAPE.ell, 0, 600, 140, 260, withA(P.snowSh, .3), 90);
  b.ell(HILL_BIG.x, HILL_BIG.y, HILL_BIG.rx, HILL_BIG.ry, P.snow, 0);
  // backlit by the low sun: warm rims along the crests, cool blue faces turned away from it
  b.wash(SHAPE.ell, 1460, 640, 240, 380, withA(P.snowSh, .32), 140);
  b.wash(SHAPE.ell, 1120, 760, 520, 260, withA(HILL_DUSK, .14), 160);
  b.wash(SHAPE.ell, 760, 600, 260, 220,   withA(HILL_WARM, .22), 160);
    b.wash(SHAPE.ell, 330, 470, 110, 200, withA(HILL_WARM, .25), 100);
  for (let x = 860; x <= 1440; x += 24) { const y = hillBigY(x); b.wash(SHAPE.ell, x, y + 9, 30, 6, withA(HILL_GOLD, .35), 7); }
  for (let x = 40; x <= 300; x += 24) { const y = hillSkiY(x); b.wash(SHAPE.ell, x, y + 8, 26, 5, withA(HILL_GOLD, .3), 6); }
  // the hills' outlines: a soft shade inside the contour and a faint pencil line
  const contour = (fy, x0, x1, step) => {
    const pts = [];
    for (let x = x0; x <= x1; x += step) { const y = fy(x); if (y < H + 20) pts.push(x, y); }
    for (let i = 0; i < pts.length - 2; i += 2) {
      const ang = Math.atan2(pts[i + 3] - pts[i + 1], pts[i + 2] - pts[i]);
      if (pts[i + 1] > hz + 10) b.wash(SHAPE.ell, (pts[i] + pts[i + 2]) / 2, (pts[i + 1] + pts[i + 3]) / 2 + 7, Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]) * .7, 5, withA(P.snowSh, .38), 6, ang);
    }
    b.path(pts, .45, .45, withA(P.inkSoft, .3), 0);
  };
  contour(hillSkiY, 10, 488, 12);
  contour(hillBigY, 432, 1600, 12);
  // long blue evening shadows reaching toward us from the hut, the jump and the far trees
  const longSh = (x, y, w, L, a = .3) => { const dx = x - sx, dy = (y - sy) * 1.6, d = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy / d, dx / d); b.wash(SHAPE.ell, x + dx / d * L * .5, y + dy / d * L * .5, L * .55, w, withA(P.snowSh, a), w * .8, ang); };
  longSh(200, 902, 40, 120); longSh(1450, 348, 26, 80); longSh(150, 300, 30, 140, .22); longSh(1500, 952, 24, 90);
  for (const [x, y, h] of [[872, 324, 54], [904, 318, 44], [1390, 318, 40], [1526, 352, 64], [1572, 384, 74], [16, 344, 60]]) longSh(x, y, 6, h * 1.4, .25);
  // the sled runs: packed snow, runner grooves, footprints up the lanes
  for (const T of Object.values(HILL_TRACKS)) {
    for (let i = 0; i <= 20; i++) { const [x, y] = hillBez(T.p, i / 20); b.wash(SHAPE.ell, x, y, 16, 6, withA(P.trodden, .4), 6); }
    for (const dx of [-3.4, 3.4, -9, -2.2]) {
      const pts = []; for (let i = 0; i <= 18; i++) { const [x, y] = hillBez(T.p, i / 18); pts.push(x + dx + Math.sin(i * 1.7 + dx) * .8, y + 1); }
      b.path(pts, .35, .35, withA(P.snowSh, .65), 0);
    }
    for (let i = 0; i < 40; i++) { const s = i / 40, [x, y] = hillBez(T.p, s); b.ell(x + T.lane + (i % 2 ? 2.2 : -2.2), y + 2, 1, .55, withA(P.snowSh, .55), 0); }
  }
  // the run-out fan at the bottom, where the sleds stop and the spectators stand
  b.wash(SHAPE.ell, 1000, 862, 300, 30, withA(P.trodden, .45), 24);
  b.wash(SHAPE.ell, 700, 836, 70, 14, withA(P.trodden, .4), 10);
  // the ski jump's landing slope, packed and grooved, and the slalom's swerving tracks
  for (let i = 0; i <= 12; i++) { const k = i / 12, x = lerp(HILL_JUMP.lip[0] + 30, HILL_JUMP.stop[0], k), y = lerp(HILL_JUMP.lip[1] + 46, HILL_JUMP.stop[1], k); b.wash(SHAPE.ell, x, y, 20 + k * 10, 8, withA(P.trodden, .4), 8); }
  for (const dx of [-2, 2]) { const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push(lerp(HILL_JUMP.land[0], HILL_JUMP.stop[0], k) + dx, lerp(HILL_JUMP.land[1], HILL_JUMP.stop[1], k)); } b.path(pts, .3, .3, withA(P.snowSh, .6), 0); }
  for (const off of [0, 7]) { const pts = []; for (let i = 0; i <= 40; i++) { const s = i / 40; pts.push(1476 + Math.sin(s * PI * 5.2 + .4) * 50 + off, lerp(404, 760, s)); } b.path(pts, .3, .3, withA(P.snowSh, .55), 0); }
  // footprints on the ski hill, trodden paths round the hut, the bonfire and along the front
  { const pts = HILL_JUMP.back; for (let i = 0; i < 60; i++) { const [x, y] = hillPathAt(pts, i / 60); b.ell(x + (i % 2 ? 2 : -2), y + 1, 1, .55, withA(P.snowSh, .5), 0); } }
  b.wash(SHAPE.ell, 250, 924, 150, 24, withA(P.trodden, .5), 18);
  b.wash(SHAPE.ell, 452, 954, 70, 20, withA(P.trodden, .45), 14);
  for (let x = -40; x < W + 60; x += 60) b.wash(SHAPE.ell, x, 984 + Math.sin(x * .008) * 4, 50, 11, withA(P.trodden, .45), 8);
  for (let x = 0; x < W; x += 40) for (const dy of [980, 983, 988, 991]) b.seg(x, dy + Math.sin(x * .008) * 4, x + 42, dy + Math.sin((x + 42) * .008) * 4, .3, .3, withA(P.snowSh, .55), 0);
  // drifts and dips across the slopes
  for (let i = 0; i < 26; i++) {
    const x = rng.range(20, W - 20), y = rng.range(hz + 60, H - 30);
    if (y < Math.min(hillBigY(x), hillSkiY(x)) + 20 && y < 700) continue;
    b.wash(SHAPE.ell, x, y, rng.range(26, 70), rng.range(3, 6), withA(P.snowSh, rng.range(.14, .26)), 8);
  }
  for (let i = 0; i < 18; i++) { const x = rng.range(560, 1500), y = rng.range(380, 820); if (y > hillBigY(x) + 20) b.wash(SHAPE.ell, x, y, rng.range(24, 60), rng.range(1.5, 3), withA(P.white, .7), 4); }
  for (let i = 0; i < 70; i++) { const a = rng.range(0, TAU), r = rng.range(20, 70); b.ell(452 + Math.cos(a) * r, 954 + Math.sin(a) * r * .3, 1, .55, withA(P.snowSh, .45), 0); }
  return b.bake();
}
// ---- hill folk: each look-alike shares one or two of Santa's tells
LOOK.hillGrandpa = { coat: P.blueDk, beard: P.white, hair: P.greyLt, sack: true, sackC: P.woodLt, hat: 'fur', hatC: P.brown, legs: P.greyDk, boots: P.black, mitt: P.ochre };
LOOK.hillCocoa = { coat: P.red, trim: P.white, long: true, belly: 1, hat: 'kerchief', hatC: P.cream, hair: P.brown, mitt: P.white, boots: P.black };
LOOK.hillJudge = { coat: P.green, beard: P.white, hair: P.greyLt, belly: 1, hat: 'fur', hatC: P.black, legs: P.black, boots: P.black, mitt: P.red };
LOOK.hillWood = { coat: P.brown, sack: true, sackC: P.wood, belly: .9, hat: 'stocking', hatC: P.red, hatTrim: P.white, legs: P.greyDk, boots: P.black, mitt: P.ochre, beard: P.wood };
LOOK.hillUncle = { coat: P.red, trim: P.white, beard: P.white, hair: P.greyLt, hat: 'cap', hatC: P.greyDk, legs: P.blueDk, boots: P.brown, mitt: P.ochre };
LOOK.hillCoach = { coat: P.red, trim: P.white, hat: 'stocking', hatC: P.blueDk, hatTrim: P.white, legs: P.blueDk, boots: P.black, mitt: P.white, scarf: P.white };
const HILL_FOLK = {
  dad: { coat: P.blue, hat: 'fur', hatC: P.brown, legs: P.greyDk, boots: P.black, mitt: P.red, scarf: P.mustard },
  mum: { coat: P.green, long: true, hat: 'bonnet', hatC: P.red, hatTrim: P.cream, hair: P.ochre, mitt: P.cream, boots: P.brown },
  sledA: { coat: P.red, hat: 'stocking', hatC: P.green, hatTrim: P.white, legs: P.greyDk, boots: P.black, scarf: P.cream, mitt: P.green },
  sledB: { coat: P.teal, hat: 'cap', hatC: P.red, legs: P.blueDk, boots: P.black, scarf: P.red, mitt: P.ochre },
  sledC: { coat: P.mustard, long: true, hat: 'kerchief', hatC: P.blue, mitt: P.red, boots: P.brown },
  skier: { coat: P.mustard, hat: 'stocking', hatC: P.blue, hatTrim: P.white, legs: P.blueDk, boots: P.black, mitt: P.red, scarf: P.red },
  jumper: { coat: P.blueDk, hat: 'cap', hatC: P.red, legs: P.blueDk, boots: P.black, mitt: P.ochre, scarf: P.white },
  fallen: { coat: P.plum, hat: 'hair', hair: P.ochre, legs: P.greyDk, boots: P.brown, mitt: P.green },
  driver: { coat: P.greyDk, hat: 'fur', hatC: P.black, legs: P.black, boots: P.black, mitt: P.ochre, beard: P.white, hair: P.greyLt, scarf: P.red },
  watchA: { coat: P.moss, hat: 'fur', hatC: P.greyDk, legs: P.brown, boots: P.black, mitt: P.red, scarf: P.red },
  watchB: { coat: P.rose, long: true, hat: 'kerchief', hatC: P.green, mitt: P.green, boots: P.brown },
  watchC: { coat: P.ochre, hat: 'stocking', hatC: P.red, hatTrim: P.cream, legs: P.greyDk, boots: P.black, mitt: P.blue, beard: P.brown },
  watchD: { coat: P.redDk, long: true, hat: 'bonnet', hatC: P.cream, hatTrim: P.red, hair: P.woodDk, mitt: P.cream, boots: P.black },
  cocoaBoy: { coat: P.greyLt, apron: P.white, hat: 'cap', hatC: P.red, legs: P.greyDk, boots: P.black, mitt: P.skin, hair: P.ochre },
};
const HILL_LINES = {
  sled: ['Wheeee!', 'Faster, faster!', 'Mind out below!', 'Again! Again!', 'My nose is frozen!'],
  walk: ['Up we go again!', 'Puff, puff, it\'s steep!', 'One more go!', 'Last one before dark!'],
  cheer: ['Go on, go on!', 'Hurrah!', 'Look at them fly!', 'Careful at the bottom!', 'Bravo!'],
  tomte: ['Tomtar can sled too!', 'I\'m a tomte, not Santa!', 'Wheee! Hihi!'],
};
// sitting on a sled; tomtar tuck their feet up
const HILL_SIT = [{ bob: 3.5, ll: 3, rl: 3, lf: 3, rf: 4.5, ra: 1.6, la: 1.6, mouth: 1 }, { bob: 3.5, ll: 3, rl: 3, lf: 3, rf: 4.5, ra: 2.7, la: 1.5, mouth: 1 }];
const HILL_SIT_T = [{ bob: 1.6, lf: 1.6, rf: 2.4, ra: 1.4, la: 1.4, mouth: 1 }, { bob: 1.6, lf: 1.6, rf: 2.4, ra: 2.6, la: 1.4 }];
const HILL_WALK_T = [{ lf: 1, rf: -1, ra: .4, la: 1.2 }, { lf: -1, rf: 1, ra: .4, la: 1.2, bob: .3 }];
const HILL_CHEER = [{ ra: 2.8, la: 2.6, mouth: 1, bob: .6 }, { ra: 1.2, la: .6 }];
// ---- hill props
function hillDrawToboggan(b, x, y, s = 1) {
  b.path([x - 26 * s, y, x + 18 * s, y, x + 23 * s, y - 3 * s, x + 23 * s, y - 8 * s, x + 19.5 * s, y - 9 * s], 1.1 * s, 1 * s, P.woodLt, .6);
  for (let i = 0; i < 6; i++) b.seg(x - 22 * s + i * 7.5 * s, y - .9 * s, x - 22 * s + i * 7.5 * s, y + .9 * s, .25, .25, P.woodDk, 0);
  b.seg(x - 24 * s, y - 2.6 * s, x + 17 * s, y - 2.6 * s, .3, .3, P.red, 0);
}
function hillDrawUpturned(b, t, o) {
  const { x, y } = o, k = reactK(o, t), j = wiggle(k, 4, .8);
  b.shadow(x + 10, y + 1.5, 36, 4, .5);
  b.at(x + j, y, 1, 1);
  b.box(0, -6.5, 30, 2.4, 1.2, P.woodLt, .7);
  for (let i = 0; i < 7; i++) b.seg(-26 + i * 8.6, -8.6, -26 + i * 8.6, -4.4, .3, .3, P.woodDk, 0);
  b.path([28, -6.5, 33, -9, 34, -14, 31, -16.4], 1.4, 1.2, P.woodLt, .6);
  b.seg(-29, -4.2, 28, -4.2, .35, .35, P.red, 0);
  b.box(-27, -2.2, 1.2, 2.4, .3, P.woodDk, .4); b.box(24, -2.2, 1.2, 2.4, .3, P.woodDk, .4);
  b.dome(-4, -9.6, 24, 2.4, P.snow, .5); b.wash(SHAPE.dome, 8, -9.4, 12, 1.4, withA(P.snowSh, .45), 2);
  b.dome(-31, -1.6, 6, 1.6, P.snow, .5);
  b.reset();
}
function hillDrawFort(b, t, o) {
  const { x, y, w } = o, k = reactK(o, t);
  b.shadow(x + 8, y + 1.5, w + 6, 3.6, .45);
  b.dome(x, y - 7, w, 7, P.snow, .7);
  for (let i = 0; i < Math.round(w / 6); i++) { const bx = x - w + 4 + i * 2 * w / Math.round(w / 6) * .96, by = y - 14.5 - (k >= 0 && i % 2 ? Math.sin(k * PI) * 1.5 : 0); if (i % 2 === 0) b.box(bx, by, 3.2, 2.6, 1.4, P.snow, .6); }
  b.wash(SHAPE.dome, x + w * .3, y - 5, w * .5, 4, withA(P.snowSh, .5), 4);
  for (let i = 0; i < 5; i++) b.ell(x - w * .6 + (i % 3) * 3.2 + (i > 2 ? 1.6 : 0), y + 1.2 - (i > 2 ? 2.6 : 0), 1.7, 1.6, P.snow, .45);
}
function hillDrawFlag(b, t, o) {
  const { x, y } = o, k = reactK(o, t), sw = wiggle(k, 3, .2) + Math.sin(t * 2 + x) * .03;
  b.shadow(x + 3, y + 1, 4, 1.4, .35);
  b.seg(x, y, x + sw * 18, y - 20, .45, .4, P.greyDk, .3);
  b.at(x + sw * 18, y - 19, 1, 1);
  b.tri(3.6, 0, 2.6, 3.6, .3, o.col, .5, PI / 2 + sw);
  b.reset();
}
function hillDrawTower(b, t, o) {
  const J = HILL_JUMP, [x0, y0] = J.top, [x1, y1] = J.lip, k = reactK(o, t), j = wiggle(k, 3, .6);
  // trestle legs from the deck down to the hillside
  for (let i = 0; i < 6; i++) {
    const s = .08 + i * .17, x = lerp(x0, x1, s), y = lerp(y0, y1, s) + 2, g = hillSkiY(x) + 3;
    if (g > y + 2) { b.seg(x - 1.4, y, x - 3, g, .7, .8, P.woodDk, .4); b.seg(x + 1.4, y, x + 3, g, .7, .8, P.woodDk, .4); if (g - y > 14) b.seg(x - 2.4, (y + g) / 2 + 4, x + 2.4, (y + g) / 2 - 4, .35, .35, P.woodDk, 0); }
  }
  // the ladder up the back
  const lg = hillSkiY(84) + 3;
  b.seg(80, J.top[1] + 2, 80, lg, .45, .45, P.wood, .3); b.seg(88, J.top[1] + 6, 88, lg, .45, .45, P.wood, .3);
  for (let yy = J.top[1] + 8; yy < lg - 2; yy += 7) b.seg(80, yy, 88, yy, .3, .3, P.wood, 0);
  // the deck under snow, its side rails, and the lip
  b.seg(x0 - 6, y0 + j, x1, y1, 2.4, 2.2, P.wood, .6);
  b.seg(x0 - 6, y0 - 2.2 + j, x1, y1 - 2.2, .9, .9, P.snow, .3);
  b.seg(x0 - 4, y0 - 5 + j, x1 - 8, y1 - 6, .35, .35, P.woodDk, 0);
  for (let i = 0; i <= 6; i++) { const s = i / 6; b.seg(lerp(x0 - 4, x1 - 8, s), lerp(y0 - 5, y1 - 6, s) + j * (1 - s), lerp(x0 - 4, x1 - 8, s), lerp(y0, y1, s) + j * (1 - s), .3, .3, P.woodDk, 0); }
  // the start hut and its pennant
  b.box(x0 - 14, y0 - 6, 8, 7, .4, P.falu, .6); b.trap(x0 - 14, y0 - 15, 10, 3, 2.6, P.roof, .6); b.trap(x0 - 14, y0 - 16, 10, 3, 1.6, P.snow, 0);
  b.box(x0 - 15, y0 - 6, 2, 3.4, .3, P.glassWarm, .3);
  b.seg(x0 - 8, y0 - 17, x0 - 8, y0 - 34, .35, .35, P.greyDk, 0);
  b.at(x0 - 8, y0 - 33, 1, 1); b.box(5, 2.2, 5, 2.2, .1, P.blue, .3, Math.sin(t * 2) * .05); b.box(3, 2.2, .9, 2.2, 0, P.mustard, 0); b.box(5, 2.2, 5, .7, 0, P.mustard, 0); b.reset();
}
function hillDrawBooth(b, t, o) {
  const { x, y } = o, k = reactK(o, t), q = poseAt(t, .6, 3);
  b.shadow(x + 10, y + 1, 20, 3.4, .45);
  for (const dx of [-11, 11]) b.seg(x + dx, y, x + dx, y - 9, .7, .7, P.woodDk, .4);
  b.box(x, y - 10, 14, 1.2, .3, P.wood, .5);
  b.box(x, y - 19, 13, 8, .4, P.falu, .7);
  b.box(x, y - 21, 10, 4.2, .4, P.glassWarm, .4);
  // a judge inside, holding up a score
  b.flags = FIG_FLAGS; b.ell(x - 3, y - 22, 2.6, 2.6, P.skin, .5); b.box(x - 3, y - 24.4, 2.6, 1.1, .5, P.greyDk, .4);
  if (q === 1 || k >= 0) { b.box(x + 4, y - 26, 3, 2.4, .3, P.white, .5); b.box(x + 4, y - 26, .4, 1.6, 0, P.ink, 0); b.box(x + 5.4, y - 26, .4, 1.6, 0, P.ink, 0); }
  b.flags = 0;
  b.box(x, y - 13, 13, 1.1, .3, P.white, .5);
  b.trap(x, y - 29.5, 16, 12, 2.6, P.roof, .6); b.trap(x, y - 31, 15.5, 11.5, 1.6, P.snow, .3);
}
function hillDrawStand(b, t, o) {
  const { x, y } = o, k = reactK(o, t), st = poseAt(t, 1.5, 3);
  b.shadow(x + 8, y + 1, 20, 3, .45);
  b.box(x, y - 6, 16, 6, .6, P.woodDk, .6); b.box(x, y - 12.4, 17, 1.2, .5, P.wood, .6);
  for (let i = 0; i < 4; i++) b.seg(x - 13 + i * 9, y - 1, x - 13 + i * 9, y - 11, .3, .3, P.wood, 0);
  // the great pot of cocoa, cups in a row, a sign with a steaming cup
  b.trap(x - 7, y - 17, 5, 5.6, 4.4, P.black, .6); b.box(x - 7, y - 21.6, 6, .8, .4, P.greyDk, .4);
  for (let i = 0; i < 4; i++) { const cx = x + 1 + i * 4; b.trap(cx, y - 15, 1.3, 1.6, 1.8, i % 2 ? P.red : P.white, .4); }
  for (let i = 0; i < 3; i++) { const ph = (t * .5 + i / 3) % 1; b.wash(SHAPE.ell, x - 7 + Math.sin(t * 1.4 + i * 2) * 1.6, y - 24 - ph * 18, 1.6 + ph * 3.4, 1.6 + ph * 3.4, withA(P.white, .55 * (1 - ph)), 1.5); }
  b.seg(x + 17, y, x + 17, y - 30, .5, .5, P.woodDk, .3);
  b.box(x + 17, y - 34, 8, 5, .6, P.cream, .6, wiggle(k, 3, .1));
  b.trap(x + 15, y - 33, 2.4, 3, 2.6, P.brown, .4); b.ring(x + 18.4, y - 33.4, 1.4, 1.6, .5, P.brown, 0);
  if (st === 1) b.wash(SHAPE.ell, x + 15, y - 39, 1.2, 1.6, withA(P.white, .7), 1);
  b.dome(x, y - 13.4, 17, 1.1, P.snow, .3);
}
function hillDrawLogs(b, t, o) {
  const { x, y } = o, k = reactK(o, t);
  b.shadow(x + 5, y + 1, 12, 2.4, .4);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const lx = x - 7.5 + i * 5 + r * 2.5, ly = y - 2.4 - r * 4.4 - (k >= 0 && i === 0 ? Math.sin(k * PI) * 2 : 0); b.ell(lx, ly, 2.4, 2.3, P.woodLt, .45); b.dot(lx, ly, .8, P.ochre); }
  b.dome(x, y - 14, 5, 1.2, P.snow, .3);
}
function hillDrawMitten(b, t, o) {
  const k = reactK(o, t), hop = k >= 0 ? Math.sin(Math.min(1, k * 2) * PI) * 4 : 0;
  b.shadow(o.x + 1, o.y + .5, 3, 1, .3);
  b.ell(o.x, o.y - 1.4 - hop, 2.2, 1.6, P.mustard, .5, .3); b.ell(o.x + 2, o.y - 2.6 - hop, .7, 1.1, P.mustard, .4, .6); b.box(o.x - 1.5, o.y - .4 - hop, 1.2, .6, .2, P.red, 0, .3);
  for (let i = 0; i < 3; i++) b.dot(o.x - .6 + i * .8, o.y - 1.6 - hop, .3, P.red);
}
// the snowball battle: snowballs looping between the two forts
function hillDrawVolley(b, t, o) {
  for (let i = 0; i < 3; i++) {
    const ph = (t * .55 + i / 3) % 1, left = i % 2 === 0, [ax, ay, bx, by] = left ? [o.x0, o.y0, o.x1, o.y1] : [o.x1, o.y1, o.x0, o.y0];
    if (ph > .8) continue;
    const s = ph / .8, x = lerp(ax, bx, s), y = lerp(ay, by, s) - Math.sin(s * PI) * 26;
    b.ell(x, y, 1.6, 1.6, P.white, .5);
  }
}
// someone upside-down in a drift: only the kicking legs show
function hillDrawDrift(b, t, o) {
  const q = figPose(o, t), k = reactK(o, t), f = o.spec, kick = poseAt(t, 2.6, 2), w = wiggle(k, 4, .5);
  b.shadow(o.x + 9, o.y + 1, 18, 3, .45);
  b.at(o.x, o.y, .9, 1); b.flags = FIG_FLAGS;
  b.box(0, -10, 4, 2, .8, f.coat, .6);
  for (const s of [-1, 1]) {
    const ang = s * .28 + (kick ? s * .2 : -s * .1) + w, bx = s * 2, ex = bx + Math.sin(ang) * 9, ey = -11 - Math.cos(ang) * 9;
    b.seg(bx, -10, ex, ey, 1.6, 1.4, f.legs || P.greyDk); b.ell(ex + s * .5, ey - 1.4, 1.5, 2.5, f.boots || P.black, 1, s * .3 + ang);
  }
  b.flags = 0;
  b.dome(0, -5, 14, 5, P.snow, .7); b.ell(-7, -7, 6, 4, P.snow, .5); b.ell(7, -6.4, 5, 3.4, P.snow, .5);
  b.wash(SHAPE.dome, 4, -4, 8, 3, withA(P.snowSh, .45), 3);
  if (q.mouth && k < 0) for (let i = 0; i < 3; i++) b.dot(-3 + i * 3, -14 - i % 2, .5, P.snow);
  b.reset();
}
// a snow angel: lying in the snow, sweeping arms and legs
function hillDrawAngel(b, t, o) {
  const f = o.spec, k = reactK(o, t), sw = (Math.sin(t * 2.6) + 1) / 2, sit = k >= 0 ? Math.sin(Math.min(1, k * 1.5) * PI) : 0;
  b.wash(SHAPE.ell, o.x, o.y - 2, 15, 6, withA(P.snowSh, .5), 3);
  for (const s of [-1, 1]) { b.wash(SHAPE.ell, o.x - 2, o.y - 2 + s * 5, 8, 3, withA(P.snowSh, .45), 2, s * .5); b.wash(SHAPE.ell, o.x + 9, o.y - 2 + s * 3, 6, 2.4, withA(P.snowSh, .4), 2, -s * .4); }
  b.at(o.x, o.y, .8, 1); b.flags = FIG_FLAGS;
  const aa = lerp(.2, 1.3, sw), la = lerp(.15, .55, sw);
  for (const s of [-1, 1]) {
    b.seg(-2, -2.5, -2 - Math.cos(aa) * 8, -2.5 + s * Math.sin(aa) * 7, 1.6, 1.4, f.coat); b.dot(-2 - Math.cos(aa) * 8, -2.5 + s * Math.sin(aa) * 7, 1.5, f.mitt || P.red);
    b.seg(6, -2.5, 6 + Math.cos(la) * 9, -2.5 + s * Math.sin(la) * 5, 1.7, 1.4, f.legs || P.greyDk); b.ell(7 + Math.cos(la) * 9, -2.5 + s * Math.sin(la) * 5, 2, 1.5, f.boots || P.black);
  }
  b.ell(2, -2.5, 7, 4, f.coat);
  drawHead(b, f, -9 - sit * 2, -3 - sit * 6, 4.3 * (f.head || 1), { mouth: 1, look: -1 });
  b.flags = 0; b.reset();
}
// skis under a skier's feet (angle a, in his own frame), poles in his hands
function hillSkis(b, a = 0, cross = 0) {
  const c = Math.cos(a), s = Math.sin(a);
  for (const [dx, dy] of [[-1.4, .2], [1.4, 1]]) {
    const ca = Math.cos(a + (dx < 0 ? cross : -cross)), sa = Math.sin(a + (dx < 0 ? cross : -cross));
    b.seg(dx - 10 * ca, dy - 10 * sa, dx + 12 * ca, dy + 12 * sa, .45, .45, dx < 0 ? P.red : P.redDk, 0);
    b.seg(dx + 12 * ca, dy + 12 * sa, dx + 12 * ca + 1.6 * c + .8 * s, dy + 12 * sa - 1.4 * c + 1.6 * s, .4, .35, P.red, 0);
  }
}
function hillPoles(b, r, back = 0) {
  for (const h of [r.hb, r.hf]) { b.seg(h[0], h[1], h[0] - 4 - back, 0, .25, .25, P.greyDk, 0); b.ring(h[0] - 3.4 - back, -1.4, 1, .4, .2, P.greyDk, 0); }
}
// ---- the page
function hillSledPre(b, t, o) {
  if (!o.ride) return;
  for (let i = 0; i < 3; i++) { const ph = (t * 3 + i / 3) % 1; b.wash(SHAPE.ell, -11 - ph * 10, -1 - ph * 3, 2 + ph * 3, 1.5 + ph * 2, withA(P.white, .8 * (1 - ph)), 1.5); }
  if (o.kind === 'tomte') { b.at(o.x, o.y, o.s * .8, o.flip); drawSled(b); b.at(o.x, o.y, o.s, o.flip); } else drawSled(b);
}
function hillSledPost(b, t, o, q, r) {
  if (o.ride) return;
  const s = o.s, f = o.flip, lx = (o.sx - o.x) * f / s, ly = (o.sy - o.y) / s, ss = o.kind === 'tomte' ? .8 : 1;
  if (Math.hypot(lx, ly) > 4) b.seg(r.hb[0], r.hb[1], lx + 8 * ss, ly - 3 * ss, .2, .2, P.woodDk, 0);
  b.at(o.sx, o.sy, s * ss, f); drawSled(b); b.at(o.x, o.y, s, f);
}
function hillSledder(id, k, ph, spec, extra = {}) {
  const T = HILL_TRACKS[k], tomte = extra.kind === 'tomte', kid = extra.kind === 'kid';
  const o = Object.assign({ id, spec, kind: 'person', fps: 3, phase: ph, lines: tomte ? HILL_LINES.tomte : HILL_LINES.sled,
    poses: (t, f) => f.ride ? (tomte ? HILL_SIT_T : HILL_SIT)[poseAt(t, 2, 2, ph)] : (tomte ? HILL_WALK_T : WALK)[poseAt(t, 3, 2, ph)],
    update: (f, dt, t) => { const r = hillSledAt(T, t + ph); f.x = r[0]; f.y = r[1]; f.z = r[1]; f.flip = r[2]; f.ride = r[3]; f.sx = r[4]; f.sy = r[5]; },
    pre: hillSledPre, post: hillSledPost, hit: tomte ? [-6, -17, 6, 2] : kid ? [-7, -24, 7, 2] : [-10, -32, 10, 2] }, extra);
  o.update(o, 0, 0);
  fig(o); o.rel = [-44, -50, 44, 40];
  return o;
}
// the family on their long toboggan: grandpa in front (a look-alike, with a sack of buns), mum and two children
function hillDrawFamily(b, t, o) {
  const q = figPose(o, t), f = o.flip, K = KIDS, wq = WALK[poseAt(t, 3, 2)], sq = HILL_SIT[poseAt(t, 2, 2)];
  if (o.ride) {
    b.shadow(o.x + 4 * f, o.y + .5, 30, 3, .45);
    b.at(o.x, o.y, 1, f);
    for (let i = 0; i < 4; i++) { const ph = (t * 3 + i / 4) % 1; b.wash(SHAPE.ell, -30 - ph * 12, -1 - ph * 3, 2.5 + ph * 4, 1.8 + ph * 2, withA(P.white, .8 * (1 - ph)), 1.5); }
    hillDrawToboggan(b, -2, -1.4, 1);
    b.at(o.x - 22 * f, o.y - 1.4, .72, f); drawPerson(b, K[2], sq);
    b.at(o.x - 12 * f, o.y - 1.4, 1, f); drawPerson(b, HILL_FOLK.mum, Object.assign({}, sq, { ra: 2.9, la: 2.8 }));
    b.at(o.x - 2 * f, o.y - 1.4, .72, f); drawPerson(b, K[3], sq);
    b.at(o.x + 9 * f, o.y - 1.4, 1, f); drawPerson(b, o.spec, Object.assign({}, HILL_SIT[0], { ra: 1.2, la: 1.2, mouth: 1 }, q));
    b.reset(); return;
  }
  // walking back up: grandpa pulls, the children ride, mum pushes from behind
  const lx = (o.sx - o.x) * f, ly = o.sy - o.y;
  b.shadow(o.x + 4 * f, o.y + .5, 7.5, 2, .45);
  b.at(o.x, o.y, 1, f); const r = drawPerson(b, o.spec, Object.assign({}, wq, q));
  b.seg(r.hb[0], r.hb[1], lx + 22, ly - 6, .25, .25, P.woodDk, 0);
  b.shadow(o.sx + 4 * f, o.sy + .5, 26, 2.6, .4);
  b.at(o.sx, o.sy, 1, f); hillDrawToboggan(b, 0, -1.2, .9);
  b.at(o.sx - 10 * f, o.sy - 1.2, .72, f); drawPerson(b, K[2], HILL_SIT[1]);
  b.at(o.sx + 4 * f, o.sy - 1.2, .72, f); drawPerson(b, K[3], HILL_SIT[0]);
  b.shadow(o.sx - 22 * f, o.sy + 3.5, 7, 2, .4);
  b.at(o.sx - 26 * f, o.sy + 3, 1, f); drawPerson(b, HILL_FOLK.mum, { lf: wq.lf, rf: wq.rf, ra: 1.6, la: 1.5, lean: .8, mouth: 1 });
  b.reset();
}
function buildHill() {
  sceneReset(55);
  // the warming hut at the foot of the hill (first, so it is the page's main house), and a hut on the crest
  cottage('hillHut', 200, 905, 140, 36, P.falu, { windows: [-46, 44], deco: [2, 1], door: 10, chimney: -36, doorC: P.green, doorLine: 'Come in and get warm! Hot chocolate!', winLine: 'Mmm, cocoa with cream!' });
  cottage('hillTopHut', 1452, 350, 86, 34, P.falu, { windows: [-22, 24], deco: [1, 2], door: 0, chimney: 22, doorC: P.blueDk, doorLine: 'Sleds to borrow, come in!', winLine: 'Lovely view from up here!' });
  addObj({ id: 'hillStand', x: 312, y: 912, draw: hillDrawStand, poke: (o) => { say(o.x, o.y - 40, 'Hot chocolate, two öre a cup!'); return 'bucket'; }, dur: 1 });
  // trees on the crests and round the edges
  for (const [x, y, h] of [[872, 326, 54], [904, 320, 44], [1390, 320, 40], [1526, 354, 64], [1572, 386, 74], [16, 346, 60], [44, 330, 44]]) tree(x, y, h, { noShadow: true });
  for (const [x, y, h] of [[1592, 470, 96], [1560, 520, 70], [26, 990, 150], [1576, 996, 140], [110, 944, 96], [372, 866, 64], [1588, 760, 90]]) tree(x, y, h);
  birch(486, 860, 84, .03); birch(1590, 880, 100, -.02); birch(1010, 998, 116, .03); birch(1150, 998, 108, -.03); birch(740, 994, 96, .02);
  bush(60, 870, 11); bush(540, 840, 10); bush(1420, 880, 12); bush(960, 990, 11); bush(640, 996, 12); bush(1300, 990, 11); bush(260, 960, 10);
  // the ski jump, its judges' booth, and the flags of the slalom
  addObj({ id: 'hillTower', x: 150, y: 300, z: 200, draw: hillDrawTower, poke: (o) => { say(150, 232, 'Whoosh! Who dares go next?'); return 'clack'; }, dur: .8 });
  addObj({ id: 'hillBooth', x: 520, y: 600, draw: hillDrawBooth, poke: (o) => { say(o.x, o.y - 40, 'Five and a half! Six!'); return 'knock'; }, dur: 1 });
  HILL_GATES.forEach(([x, y], i) => addObj({ id: 'hillFlag' + i, x, y, col: i % 2 ? P.blue : P.red, draw: hillDrawFlag, poke: () => 'swish', dur: 1 }));
  // the snow fort battle, the snowman, the drift, the lost mitten, the upturned toboggan
  addObj({ id: 'hillFort', x: 600, y: 886, w: 30, draw: hillDrawFort, poke: (o) => { puff(o.x, o.y - 12, 10, { spread: 16, r: 2, speed: 16 }); return 'crunch'; }, dur: .6 });
  addObj({ id: 'hillFort2', x: 716, y: 912, w: 22, draw: hillDrawFort, poke: (o) => { puff(o.x, o.y - 12, 10, { spread: 12, r: 2, speed: 16 }); return 'crunch'; }, dur: .6 });
  addObj({ id: 'hillVolley', x: 660, y: 900, z: 914, x0: 604, y0: 866, x1: 712, y1: 890, anim: true, draw: hillDrawVolley, poke: () => 'plop', dur: .3, hit: [-30, -40, 30, -10] });
  addObj({ id: 'hillSnowman', x: 850, y: 950, draw: drawSnowman, poke: (o) => { say(o.x, o.y - 52, 'I\'m the snow-Santa! Ha!'); return 'boing'; }, dur: 1 });
  addObj({ id: 'hillUpturned', x: 1340, y: 912, draw: hillDrawUpturned, poke: (o) => { say(o.x, o.y - 24, 'Knock knock! Anyone under there?'); return 'knock'; }, dur: .8 });
  addObj({ id: 'hillMitten', x: 908, y: 970, draw: hillDrawMitten, poke: (o) => { say(o.x, o.y - 10, 'A lost mitten! Whose is it?'); return 'crunch'; }, dur: .6, hit: [-5, -7, 5, 2] });
  addObj({ id: 'hillBonfire', x: 452, y: 950, anim: true, draw: drawBonfire, poke: (o) => { puff(o.x, o.y - 14, 12, { c: P.ochre, r: .9, speed: 40, vy: -40, g: -10, life: 1, grow: 0 }); return 'crackle'; }, dur: 1.2 });
  addObj({ id: 'hillLogs', x: 506, y: 966, draw: hillDrawLogs, poke: () => 'thock', dur: .6 });
  for (const [i, x, y] of [[0, 392, 940], [1, 530, 930]]) addObj({ id: 'hillBench' + i, x, y, draw: drawBench, poke: () => 'clack', dur: .5 });
  for (const [i, x, y] of [[0, 300, 950], [1, 1010, 896], [2, 1268, 900], [3, 640, 948]]) addObj({ id: 'hillLantern' + i, x, y, anim: true, draw: drawSnowLantern, poke: () => 'jingle', dur: .8, kind: 'lantern' });
  for (const [i, x, y] of [[0, 120, 912], [1, 1296, 966]]) addObj({ id: 'hillLamp' + i, x, y, draw: drawLantern, poke: () => 'jingle', dur: 1.2 });
  addObj({ id: 'hillSign', x: 1088, y: 300, draw: drawSignpost, poke: (o) => { say(o.x, o.y - 36, 'Sledding hill: mind the bottom!'); return 'clack'; }, dur: 1 });
  for (const [i, x, y, f] of [[0, 1100, 318, 1], [1, 1300, 360, -1], [2, 1206, 952, 1]]) addObj({ id: 'hillSled' + i, x, y, flip: f, draw: (b, t, q) => { b.shadow(q.x, q.y + 1, 12, 2.4, .4); b.at(q.x, q.y, 1, q.flip); drawSled(b); b.reset(); }, poke: () => 'clack', dur: .4 });
  buildHillFolk();
  // the busy crowd, kept off the sled runs, the ski jump, the slalom and Santa's spots
  const res = [[0, 974, 1600, 1000], [560, 596, 680, 662], [624, 722, 690, 760], [1404, 390, 1590, 806], [556, 856, 744, 918], [-20, 196, 260, 330]];
  for (const T of Object.values(HILL_TRACKS)) for (let i = 0; i <= 22; i++) { const [x, y] = hillBez(T.p, i / 22); res.push([x - 16, y - 8, x + 16 + Math.max(0, T.lane), y + 14]); }
  for (let i = 0; i <= 30; i++) { const J = hillJumpAt(i / 30 * HILL_JUMP.per); res.push([J.x - 16, J.y - 8, J.x + 16, J.y + 14]); }
  crowd({ seed: 505, spots: HILL_SPOTS,
    zones: [[20, 470, 320, 800], [40, 340, 240, 470], [250, 350, 470, 560], [440, 560, 740, 840], [760, 420, 1070, 830], [1070, 420, 1380, 830], [880, 336, 1340, 420], [20, 850, 540, 972], [540, 850, 1060, 972], [1060, 850, 1580, 972]],
    reserved: res,
    groups: { costume: 3, look: 8, chat: 14, walker: 10, dogWalk: 3, kids: 9, snowballs: 1, sing: 1, sledPull: 4, wave: 6, shovel: 1, snowman: 1, tomte: 7, birds: 4, cat: 1 },
    props: 12, propKinds: ['tree', 'bush', 'birch', 'snowlantern', 'sled', 'bush'] });
}
function buildHillFolk() {
  const K = KIDS, F = HILL_FOLK, L = HILL_LINES;
  // sledders on every run, staggered so the hill is never still (Santa sometimes sleds on run C)
  hillSledder('hillSledA0', 'A', 0, K[0], { kind: 'kid' });
  hillSledder('hillSledA1', 'A', 7, F.sledA);
  hillSledder('hillSledA2', 'A', 14, K[4], { kind: 'kid' });
  hillSledder('hillSledA3', 'A', 21, F.sledC);
  hillSledder('hillSledC0', 'C', 0, K[1], { kind: 'kid' });
  hillSledder('hillSledC1', 'C', 19, F.sledB);
  hillSledder('hillSledB1', 'B', 17, K[5], { kind: 'kid' });
  hillSledder('hillTomteSled0', 'T', 0, TOMTE, { kind: 'tomte' });
  hillSledder('hillTomteSled1', 'T', 11, TOMTE, { kind: 'tomte' });
  // the family toboggan on run B
  { const T = HILL_TRACKS.B, ph = 3, o = { id: 'hillFamily', spec: LOOK.hillGrandpa, look: 'hillGrandpa', fps: 2, poses: [{}], draw: hillDrawFamily, shadow: false, sound: 'nope',
      lines: ['My sack? Cinnamon buns for the top!', 'White beard, blue coat. Not him!', 'Hold on, everyone!'],
      update: (f, dt, t) => { const r = hillSledAt(T, t + ph); f.x = r[0]; f.y = r[1]; f.z = r[1]; f.flip = r[2]; f.ride = r[3]; f.sx = r[4]; f.sy = r[5]; f.hit = f.ride ? [f.flip > 0 ? -30 : -12, -30, f.flip > 0 ? 12 : 30, 3] : [-10, -32, 10, 2]; } };
    o.update(o, 0, 0); fig(o); o.rel = [-60, -50, 60, 60]; }
  // dogs chasing the sleds
  for (const [i, k, ph, lag, col, dx] of [[0, 'A', 0, .7, P.ochre, -14], [1, 'B', 3, 1, P.black, 22], [2, 'C', 19, .5, P.greyLt, -12]]) {
    const T = HILL_TRACKS[k];
    fig({ id: 'hillDog' + i, kind: 'dog', x: 0, y: 0, col, s: .8, fps: 6, poses: [{ pose: 0, wag: 0, mouth: 1 }, { pose: 1, wag: 2 }], lines: ['Woof! Wait for me!', 'Woof woof!'], sound: 'bark',
      update: (o, dt, t) => { const r = hillSledAt(T, t + ph - lag); o.x = r[0] + dx * (r[3] ? -r[2] : 1); o.y = r[1] + 6; o.z = o.y; o.flip = r[2]; } });
    const d = Scene.byId['hillDog' + i]; d.update(d, 0, 0); d.rel = [-24, -24, 24, 12];
  }
  // the ski jumper
  { const o = { id: 'hillJumper', spec: F.jumper, x: 0, y: 0, fps: 3, lines: ['Did you see? Forty metres!', 'Like a bird!', 'Up again!'], sound: 'swish',
      poses: (t, f) => f.ph === 'run' ? { lean: 1.4, bob: -1.4, la: -.9, ra: -.9 } : f.ph === 'fly' ? { lean: 1.8, la: -.5, ra: -.5, lf: 1.6, rf: 2.4, mouth: 1 } : f.ph === 'out' ? { lean: .5, la: .7, ra: .8, lf: -1, rf: 2 } : f.ph === 'cheer' ? HILL_CHEER[poseAt(t, 2.5, 2)] : f.ph === 'climb' ? [{ ra: 3, la: 2.4 }, { ra: 2.4, la: 3, bob: .6 }][poseAt(t, 2.5, 2)] : Object.assign({ ra: 2.9 }, WALK[poseAt(t, 3, 2)]),
      update: (f, dt, t) => { const J = hillJumpAt(t); f.x = J.x; f.y = J.y; f.z = J.y; f.flip = J.f; f.ph = J.ph; f.a = J.a; },
      pre: (b, t, f, q) => { if (f.ph !== 'walk' && f.ph !== 'climb') hillSkis(b, f.a, f.ph === 'fly' ? .22 : 0); },
      post: (b, t, f, q, r) => { if (f.ph === 'walk' || f.ph === 'climb') { b.seg(r.hf[0] - 6, r.hf[1] + 14, r.hf[0] + 5, r.hf[1] - 10, .45, .45, P.red, 0); b.seg(r.hf[0] - 4, r.hf[1] + 15, r.hf[0] + 7, r.hf[1] - 9, .45, .45, P.redDk, 0); } },
      hit: [-10, -32, 10, 2] };
    o.update(o, 0, 0); fig(o); o.rel = [-30, -50, 30, 26]; }
  fig({ id: 'hillJudge', x: 494, y: 606, spec: LOOK.hillJudge, look: 'hillJudge', fps: 1.2, poses: [{ ra: 2.6, la: .3, mouth: 1 }, { ra: 1.3, la: .3 }, { ra: 1.3, la: .3, blink: 1 }], lines: ['A fine jump! Six points!', 'A judge, not Santa! Green coat, see?'],
    post: (b, t, f, q, r) => { b.box(r.hf[0] + 1, r.hf[1] - 2.6, 3, 2.4, .3, P.white, .5); b.box(r.hf[0] + .4, r.hf[1] - 2.6, .4, 1.6, 0, P.ink, 0); } });
  for (const [i, x, y, spec, kid, f] of [[0, 440, 664, F.watchA, false, -1], [1, 462, 668, K[4], true, -1], [2, 380, 704, F.watchB, false, 1]]) fig({ id: 'hillJumpFan' + i, kind: kid ? 'kid' : 'person', x, y, flip: f, spec, fps: 2, phase: i, poses: HILL_CHEER, lines: L.cheer });
  // the slalom: two skiers weaving through the flags, the coach with his stopwatch, and a skier in a heap
  for (const [i, spec, ph, kid] of [[0, F.skier, 0, false], [1, K[3], 12, true]]) {
    const o = { id: 'hillSkier' + i, kind: kid ? 'kid' : 'person', spec, x: 0, y: 0, fps: 2.4, lines: ['Round the red flag, round the blue!', 'Swoosh!', 'Was that fast?'], sound: 'swish',
      poses: (t, f) => f.mode === 1 ? { lean: .8, la: .6, ra: .7, lf: f.flip > 0 ? 1.4 : -1, rf: f.flip > 0 ? -1 : 1.4 } : f.mode === 2 ? HILL_CHEER[poseAt(t, 2, 2)] : [{ lf: -1.4, rf: 1, la: .5, ra: .6 }, { lf: 1, rf: -1.4, la: .6, ra: .5, bob: .4 }][poseAt(t, 2, 2)],
      update: (f, dt, t) => { const r = hillSlalomAt(t, ph); f.x = r[0]; f.y = r[1]; f.z = r[1]; f.flip = r[2]; f.mode = r[3]; },
      pre: (b, t, f, q) => hillSkis(b, f.mode === 0 ? .9 : 0),
      post: (b, t, f, q, r) => hillPoles(b, r, f.mode === 1 ? 3 : 0), hit: kid ? [-8, -24, 8, 2] : [-10, -32, 10, 2] };
    o.update(o, 0, 0); fig(o); o.rel = [-30, -50, 30, 20];
  }
  fig({ id: 'hillCoach', x: 1430, y: 800, spec: LOOK.hillCoach, look: 'hillCoach', fps: 1.4, poses: [{ ra: 2.2, la: .3 }, { ra: 2.4, la: .3, mouth: 1 }, { ra: 1, la: 2.8, mouth: 1 }], lines: ['Red coat? I\'m the ski coach!', 'Twelve seconds! Faster!'],
    post: (b, t, f, q, r) => { b.ell(r.hf[0] + .8, r.hf[1] - 1, 1.4, 1.4, P.greyLt, .5); b.dot(r.hf[0] + .8, r.hf[1] - 1, .4, P.ink); } });
  fig({ id: 'hillFallen', x: 1530, y: 824, spec: F.fallen, fps: 1, poses: [{ bob: 4, lf: 3, rf: 6, ll: 1.5, rl: 4, la: 2.4, ra: 3, lean: -1.2, mouth: 1 }, { bob: 4, lf: 3, rf: 6, ll: 1.5, rl: 4, la: 2.4, ra: 2.2, lean: -1.2, blink: 1 }], lines: ['Oof! Which way is up?', 'I meant to do that!', 'My skis are in a knot!'], sound: 'crunch',
    pre: (b, t, f, q) => { b.wash(SHAPE.ell, 0, -1, 16, 4, withA(P.white, .8), 3); hillSkis(b, -.2, .5); },
    post: (b, t, f, q, r) => { b.seg(-12, 0, -9, -14, .25, .25, P.greyDk, 0); b.seg(12, 1, 16, -11, .25, .25, P.greyDk, 0); b.tri(-16, -2.6, 2.6, 2.6, .4, P.mustard, .5, -1.2); b.dot(-19, -3.4, .9, P.white); b.dome(4, -1.2, 9, 1.8, P.snow, .4); } });
  // the snow-angel maker and the child stuck upside-down in a drift (a friend pulls, a dog barks)
  fig({ id: 'hillAngel', kind: 'kid', x: 652, y: 742, spec: K[1], fps: 1, poses: [{ mouth: 1 }, {}], lines: ['Look, I\'m an angel!', 'Flap flap flap!', 'It\'s cold down here!'], draw: hillDrawAngel, hit: [-14, -12, 14, 3] });
  fig({ id: 'hillDrift', kind: 'kid', x: 598, y: 628, spec: K[0], fps: 1.4, poses: [{ mouth: 1 }, {}], lines: ['Help! I\'m stuck!', 'Is the world upside down, or me?', 'Pull my boots!'], draw: hillDrawDrift, hit: [-13, -24, 13, 2] });
  fig({ id: 'hillPuller', kind: 'kid', x: 620, y: 632, flip: -1, spec: K[5], fps: 2, poses: [{ ra: 1.8, la: 1.6, lean: -.8 }, { ra: 1.6, la: 1.8, lean: -.4, mouth: 1 }], lines: ['Heave! Heave!', 'Stop kicking!'] });
  fig({ id: 'hillDriftDog', kind: 'dog', x: 572, y: 640, col: P.brown, s: .8, fps: 4, poses: [{ pose: 0, wag: 2, mouth: 1 }, { pose: 1, wag: 0 }], lines: ['Woof! Woof!'], sound: 'bark' });
  // the snow fort battle
  for (const [i, x, y, f, spec] of [[0, 580, 878, 1, K[2]], [1, 622, 880, 1, K[4]], [2, 704, 904, -1, K[1]], [3, 734, 906, -1, K[0]]]) fig({ id: 'hillFortKid' + i, kind: 'kid', x, y, flip: f, spec, fps: 1.25, phase: i * 1.3, poses: [{ ra: 3, la: .5, lean: -.5 }, { ra: 1.3, la: -.3, lean: .7, mouth: 1 }, { ra: .4 }, { ra: .2, la: .2, blink: 1 }], lines: ['Take that!', 'Missed me!', 'Charge!', 'Our fort is the best!'] });
  // the snowman builder
  fig({ id: 'hillSnowKid', kind: 'kid', x: 874, y: 954, flip: -1, spec: K[3], fps: 1, poses: [{ ra: 2.4, la: .4 }, { ra: 1.6, la: .4, mouth: 1 }], lines: ['He needs a scarf!', 'Hello, Mr Snowman!'] });
  // the warming hut: the cocoa lady (a look-alike), her helper, the queue, a wood carrier
  fig({ id: 'hillCocoa', x: 312, y: 900, spec: LOOK.hillCocoa, look: 'hillCocoa', fps: 1.4, poses: [{ ra: 2, la: .6, mouth: 1 }, { ra: 1.4, la: .6 }, { ra: 1.4, la: .6, blink: 1 }], lines: ['Red coat and a round tummy, but no beard!', 'Cocoa! Hot cocoa!'],
    post: (b, t, f, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 3, r.hf[1] + 4, .3, .3, P.woodDk, 0); b.ell(r.hf[0] + 3.4, r.hf[1] + 4.8, 1.6, 1, P.brown, .4); } });
  fig({ id: 'hillCocoaBoy', kind: 'kid', x: 286, y: 904, spec: F.cocoaBoy, s: .8, fps: 1.6, poses: [{ ra: 1.6 }, { ra: 2.2, mouth: 1 }], lines: ['With cream on top?', 'Careful, it\'s hot!'] });
  [[0, 344, 920, F.watchC, false], [1, 360, 924, K[2], true], [2, 378, 920, FOLK.basket, false]].forEach(([i, x, y, spec, kid]) => fig({ id: 'hillQueue' + i, kind: kid ? 'kid' : 'person', x, y, flip: -1, spec, fps: 1.3, phase: i, poses: i === 0 ? [{ ra: 1.8, mouth: 1 }, { ra: 1.4 }] : [{ ra: .3 }, { ra: .4, blink: 1 }, { ra: .3, look: 1 }], lines: ['Two cups, please!', 'Is this the queue?', 'Mmm, I can smell it!'] }));
  fig({ id: 'hillWood', x: 480, y: 962, spec: LOOK.hillWood, look: 'hillWood', update: pacer(470, 560, 962, 6), fps: 3, poses: WALK, lines: ['Firewood in my sack, not presents!', 'Big tummy, wrong man!'] });
  // round the bonfire
  fig({ id: 'hillFire0', x: 424, y: 946, spec: F.watchB, fps: 1.2, poses: [{ ra: 1.5, la: 1.4 }, { ra: 1.6, la: 1.5, mouth: 1 }], lines: ['Warm toes at last!', 'What a day for sledding!'] });
  fig({ id: 'hillFire1', kind: 'kid', x: 476, y: 944, flip: -1, spec: K[5], fps: 1.4, poses: [{ ra: 1.8 }, { ra: 2, mouth: 1 }], lines: ['My marshmallow is on fire!', 'Mmm!'],
    post: (b, t, f, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 11, r.hf[1] - 4, .25, .25, P.woodDk, 0); b.ell(r.hf[0] + 11, r.hf[1] - 4, 1, 1, P.cream, .4); } });
  fig({ id: 'hillFireTomte', kind: 'tomte', x: 440, y: 962, spec: TOMTE, fps: 1, poses: [{ ra: 1.6, la: 1.6 }, { ra: 1.6, la: 1.6, blink: 1 }], lines: ['Warming my toes!', 'I\'m a tomte, not Santa!'] });
  // the spectators at the bottom of the runs
  for (const [i, x, y, spec, kid, poses, f] of [[0, 878, 874, F.dad, false, WAVE, 1], [1, 908, 878, F.mum, false, HILL_CHEER, 1], [2, 938, 872, K[0], true, HOP, 1], [3, 990, 880, FOLK.grandma, false, LISTEN, -1],
    [4, 1116, 872, F.watchA, false, HILL_CHEER, -1], [5, 1146, 880, K[4], true, HOP, -1], [6, 1236, 876, FOLK.chat2, false, WAVE, -1]])
    fig({ id: 'hillWatch' + i, kind: kid ? 'kid' : 'person', x, y, flip: f, spec, fps: 1.8, phase: i, poses, lines: L.cheer });
  fig({ id: 'hillUncle', x: 1068, y: 878, flip: -1, spec: LOOK.hillUncle, look: 'hillUncle', fps: 2, poses: HILL_CHEER, lines: ['Red coat, white beard... but no sack!', 'Go on, grandson!'] });
  fig({ id: 'hillMittenKid', kind: 'kid', x: 1180, y: 950, flip: -1, spec: K[3], fps: 1.2, poses: [{ ra: .4, la: .4, look: 1, lean: .6 }, { ra: 2.4, mouth: 1 }], lines: ['I\'ve lost my yellow mitten!', 'My hand is freezing!'] });
  fig({ id: 'hillWatchDog', kind: 'dog', x: 1180, y: 886, col: P.ochre, s: .85, fps: 3, poses: [{ pose: 0, wag: 2 }, { pose: 1, wag: 0, mouth: 1 }], lines: ['Woof!'], sound: 'bark' });
  // up on the crest: kids about to go, a lookout
  fig({ id: 'hillTopKid0', kind: 'kid', x: 1140, y: 316, spec: K[2], fps: 2, poses: HOP, lines: ['My turn next!', 'It\'s so high!'] });
  fig({ id: 'hillTopMan', x: 1000, y: 330, spec: F.watchC, fps: 1.2, poses: [{ ra: 2.8, la: .3 }, { ra: 2.6, la: .3, look: 1 }], lines: ['What a sunset!', 'You can see three villages from here!'] });
  // the horse sleigh, waiting to take a family home
  fig({ id: 'hillHorse', kind: 'horse', x: 1424, y: 950, flip: -1, fps: 1.2, poses: [{ pose: 0 }, { pose: 0, bob: .4 }, { pose: 1 }], lines: ['Neigh! Home for supper?'], sound: 'neigh',
    pre: (b, t, o, q) => { b.at(o.x - 24 * o.flip, o.y, 1, o.flip); drawFamilySleigh(b); drawPerson(b, F.driver, { bob: 6, ra: 1.7, la: 1.5, mouth: poseAt(t, .7, 3) === 0 ? 1 : 0 }); b.at(o.x - 36 * o.flip, o.y, 1, o.flip); drawPerson(b, FOLK.grandma, { bob: 7, ra: 1.5, la: 1.4, blink: poseAt(t, .5, 4) === 0 ? 1 : 0 }); b.at(o.x, o.y, 1, o.flip); } });
  fig({ id: 'hillHorseKid', kind: 'kid', x: 1386, y: 960, spec: K[5], fps: 1.4, poses: [{ ra: 1.8 }, { ra: 1.6, mouth: 1 }], lines: ['A carrot for you, horsey!', 'He tickles!'],
    post: (b, t, f, q, r) => { b.tri(r.hf[0] + 2, r.hf[1], .8, 3, .1, P.carrot, .4, PI / 2); } });
  // kicksleds along the front path
  fig({ id: 'hillKick0', x: 300, y: 984, spec: F.watchA, update: pacer(140, 1460, 984, 24), fps: 3, poses: [{ rf: -3.5, rl: 2, la: 2, ra: 2, lean: .4 }, { rf: 2, la: 2, ra: 2, lean: .2 }], lines: ['Home before dark!', 'Hold on, Granny!'],
    pre: (b, t, o, q) => { b.at(o.x + 7 * o.s * o.flip, o.y, o.s, o.flip); drawKicksled(b); drawPerson(b, FOLK.grandma, { bob: 9, ra: 2.2, la: 1.6, mouth: poseAt(t, 1, 2) }); b.at(o.x, o.y, o.s, o.flip); } });
  fig({ id: 'hillKick1', kind: 'kid', x: 1200, y: 990, spec: K[4], update: pacer(1300, 360, 990, 18), fps: 3, poses: [{ rf: -3.5, rl: 2, la: 2, ra: 2, lean: .4 }, { rf: 2, la: 2, ra: 2, lean: .2 }], lines: ['Kick, kick, glide!', 'Race you!'],
    pre: (b, t, o, q) => { b.at(o.x + 7 * o.s * o.flip, o.y, o.s, o.flip); drawKicksled(b); b.at(o.x, o.y, o.s, o.flip); } });
  // robins and crows
  fig({ id: 'hillRobin', kind: 'bird', robin: true, x: 1300, y: 902, z: 913, s: 1, fps: 2, poses: [{}, { bob: .5 }, {}, { peck: 1 }], lines: ['Tweet!'], sound: 'chirp', shadow: false });
  for (const [i, x, y, f] of [[0, 1108, 316, 1], [1, 1120, 320, -1]]) fig({ id: 'hillCrow' + i, kind: 'crow', x, y, flip: f, fps: 2.2, phase: i * 1.4, poses: [{}, { peck: 1 }, { bob: 1.2 }, {}], lines: ['Caw!'], sound: 'caw', shadow: false });
}
// where Santa hides on the hill
const HILL_SANTA_PH = 10;
const HILL_SPOTS = [
  { id: 'sledding', mode: 'full', diff: 2, hint: 'sledding with the crowd', move: t => { const r = hillSledAt(HILL_TRACKS.C, t + HILL_SANTA_PH); return [r[0], r[1], r[2]]; },
    pose: t => { const r = hillSledAt(HILL_TRACKS.C, t + HILL_SANTA_PH); return r[3] ? HILL_SIT[poseAt(t, 2, 2)] : WALK[poseAt(t, 3, 2)]; },
    pre: (b, t, q) => {
      const r = hillSledAt(HILL_TRACKS.C, t + HILL_SANTA_PH), [x, y, f, ride, sx, sy] = r;
      if (ride) { for (let i = 0; i < 3; i++) { const ph = (t * 3 + i / 3) % 1; b.wash(SHAPE.ell, -11 - ph * 10, -1 - ph * 3, 2 + ph * 3, 1.5 + ph * 2, withA(P.white, .8 * (1 - ph)), 1.5); } drawSled(b); return; }
      const lx = (sx - x) * f, ly = sy - y; if (Math.hypot(lx, ly) > 4) b.seg(-3, -11.5, lx + 8, ly - 3, .2, .2, P.woodDk, 0);
      b.at(sx, sy, 1, f); drawSled(b); b.at(x, y, SANTA_S, f);
    } },
  { id: 'spectators', mode: 'full', x: 1036, y: 874, flip: 1, diff: 1, hint: 'cheering with the spectators', reveal: [1036, 890] },
  { id: 'jump', mode: 'head', x: 534, y: 586, z: 599.5, flip: 1, diff: 2, hint: 'behind the judges\' booth', reveal: [556, 622] },
  { id: 'fort', mode: 'cap', x: 600, y: 875, z: 885.9, flip: 1, diff: 3, hint: 'behind the snow fort', reveal: [640, 902] },
  { id: 'snowman', mode: 'head', x: 840.5, y: 922, z: 949.9, flip: -1, diff: 2, hint: 'behind the snowman', reveal: [824, 966] },
  { id: 'hut', mode: 'door', host: 'hillHut', diff: 3, hint: 'in the warming hut doorway', reveal: [236, 932] },
  { id: 'toboggan', mode: 'boots', x: 1306, y: 912, z: 912.1, flip: -1, diff: 3, hint: 'under the upturned toboggan', reveal: [1290, 936] },
];
const HILL_PAGE = { id: 'hill', name: 'The Sledding Hill', intro: 'Whee! He has borrowed a sled and gone up the big hill. Find him before the sun goes down!',
  build: () => buildHill(), backdrop: b => buildHillBackdrop(b), spots: HILL_SPOTS, santa: 'spectators', cam: [800, 620], ask: 'Where is Santa hiding on the sledding hill?',
  moon: [330, 112], night: hillNight };
// at the payoff the sun sets behind the ridge and the far village lights its windows
function hillNight(b, k) {
  const hz = WORLD.horizon, rng = new RNG(7);
  b.alpha = k; paintHills(b, rng, HILL_SKY); hillRidge(b, rng); hillVillage(b);
  b.flags = FLAG.lit;
  for (const [x, w] of [[652, 7], [690, 8], [760, 6], [792, 7]]) { b.dot(x - w * .4, hz + 11, .9, LAMP); b.glow(x - w * .4, hz + 11, 6, LAMP, .5, 1); }
  b.dot(728, hz + 1, .9, LAMP); b.glow(728, hz + 1, 7, LAMP, .4, 1);
  b.flags = 0; b.alpha = 1;
}
