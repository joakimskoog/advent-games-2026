// =====================================================================================
//  The village and Christmas market: the backdrop, every building, tree and prop, and the
//  villagers with their little looping stories. Pokes return a sound name for the game.
// =====================================================================================
const YELLOW = hex('#d3aa5c');
// sky, sun, clouds and two ranges of far hills fringed with forest. Later pages pass a lower, warmer sun.
function paintSky(b, rng, o = {}) {
  const W = WORLD.w, hz = WORLD.horizon, [sx, sy] = o.sun || [330, 228], warm = o.warm || 0;
  b.box(W / 2, hz / 2 - 40, W / 2 + 120, hz / 2 + 60, 0, mixc(P.sky1, P.sky3, warm * .3), 0);
  b.wash(SHAPE.box, W / 2, 175, W / 2 + 200, 70, mixc(P.sky2, P.sky3, warm * .5), 70);
  b.wash(SHAPE.box, W / 2, 275, W / 2 + 200, 55, mixc(P.sky3, hex('#e8b28c'), warm), 60);
  b.wash(SHAPE.ell, sx, sy, 70, 60, withA(mixc(P.sun, hex('#f2c48e'), warm), .55), 50);
  b.wash(SHAPE.ell, sx, sy, 19, 19, mixc(P.sun, hex('#f4c890'), warm), 4);
  for (const [x, y, w] of o.clouds || [[180, 92, 160], [620, 70, 220], [1080, 110, 190], [1420, 80, 150], [880, 150, 120]]) b.wash(SHAPE.ell, x, y, w, 9, withA(mixc(hex('#d8d4d6'), hex('#e3c3b6'), warm * .7), .7), 12);
  paintHills(b, rng, o);
}
// the far and near hills with their spruces (the same rng seed paints the very same hills again)
function paintHills(b, rng, o = {}) {
  const hz = WORLD.horizon;
  const hills = (base, list, col, tree) => {
    for (const [x, hw, hh] of list) {
      b.dome(x, base - hh / 2, hw, hh / 2, col, 0);
      b.wash(SHAPE.dome, x + hw * .3, base - hh * .3, hw * .5, hh * .3, withA(P.snowSh, .25), 10);
      for (let i = 0; i < hw / 7; i++) {
        const dx = rng.range(-.85, .85) * hw, ty = base - hh * Math.sqrt(Math.max(0, 1 - (dx / hw) * (dx / hw))) + rng.range(1, 5), th = rng.range(5, 9) * tree;
        b.tri(x + dx, ty - th / 2, th * .36, th / 2, .3, tree > 1 ? P.spruceFar : withA(P.spruceFar, .8), 0);
      }
    }
  };
  hills(hz + 6, o.far || [[120, 200, 70], [420, 260, 55], [760, 220, 80], [1100, 280, 62], [1450, 230, 74]], P.hillFar, 1);
  hills(hz + 14, o.near || [[0, 180, 40], [300, 220, 34], [620, 170, 44], [960, 240, 30], [1300, 200, 46], [1620, 160, 36]], P.hill, 1.4);
}
function buildBackdrop(b) {
  const W = WORLD.w, H = WORLD.h, hz = WORLD.horizon, rng = new RNG(3);
  b.clear(); b.reset();
  paintSky(b, rng);
  // the white church on the far hill
  { const cx = 1120, cy = hz - 18; b.box(cx, cy - 7, 13, 7, .3, P.white, .6); b.trap(cx, cy - 17, 15, 9, 3.4, P.roof, .6); b.box(cx - 16, cy - 15, 4, 15, .3, P.white, .6);
    b.tri(cx - 16, cy - 39, 4.6, 9, .2, P.roof, .6); b.box(cx - 16, cy - 22, 1, 1.6, .3, P.greyDk, 0); b.dot(cx - 16, cy - 49, .8, P.ochre);
    for (let i = 0; i < 3; i++) b.box(cx - 7 + i * 6, cy - 8, .9, 2, .4, P.greyDk, 0); }
  // the snowfield
  b.box(W / 2, (hz + 18 + H + 60) / 2, W / 2 + 120, (H + 60 - hz - 18) / 2, 0, P.snow, 0);
  b.wash(SHAPE.box, W / 2, hz + 24, W / 2 + 120, 7, withA(P.snowSh, .22), 18);
  // drift shadows: soft blue washes that read as dips and mounds
  for (let i = 0; i < 34; i++) {
    const x = rng.range(-40, W + 40), y = rng.range(hz + 40, H + 10);
    if (Math.abs(x - 800) < 330 && Math.abs(y - 680) < 110) continue;
    b.wash(SHAPE.ell, x, y, rng.range(30, 80), rng.range(3.5, 7), withA(P.snowSh, rng.range(.16, .3)), 8);
  }
  // the lane and the trodden market square
  for (let x = -40; x < W + 60; x += 60) b.wash(SHAPE.ell, x, 510 + Math.sin(x * .006) * 6, 54, 20, withA(P.trodden, .55), 10);
  b.wash(SHAPE.ell, 800, 680, 380, 105, withA(P.trodden, .42), 40);
  for (const [x1, y1, x2, y2] of [[208, 905, 400, 740], [560, 925, 610, 770], [1326, 930, 1200, 750], [1342, 440, 1250, 590], [170, 432, 360, 600], [1044, 430, 1000, 560], [740, 418, 750, 520]])
    for (let i = 0; i <= 6; i++) b.wash(SHAPE.ell, lerp(x1, x2, i / 6), lerp(y1, y2, i / 6), 14, 7, withA(P.trodden, .45), 6);
  // sled tracks along the lane
  for (let x = 0; x < W; x += 40) for (const dy of [494, 497, 526, 530]) b.seg(x, dy + Math.sin(x * .006) * 6, x + 42, dy + Math.sin((x + 42) * .006) * 6, .3, .3, withA(P.snowSh, .65), 0);
  // footprints dotted across the square
  for (let i = 0; i < 160; i++) { const a = rng.range(0, TAU), r = Math.sqrt(rng.next()); b.ell(800 + Math.cos(a) * r * 360, 680 + Math.sin(a) * r * 95, 1, .55, withA(P.snowSh, .45), 0); }
  return b.bake();
}
// ---- villagers: a figure is a spec, a list of poses (or a pose function) and a poke reaction
const LINES = {
  folk: ['God jul!', 'Merry Christmas!', 'Brr, it\'s cold!', 'Have you seen Santa?', 'Lovely snow!', 'Hej hej!'],
  kid: ['Hihi!', 'Wheee!', 'Is it Christmas yet?', 'Catch me!', 'Snow!'],
  tomte: ['I\'m a tomte, not Santa!', 'Too small for Santa!', 'Wrong red cap!', 'Shh, I\'m busy!'],
};
function fig(o) {
  o.anim = true; o.kind = o.kind || 'person'; o.s = o.s || (o.kind === 'kid' ? .72 : 1); o.flip = o.flip || 1;
  o.draw = o.draw || drawFigObj; o.poke = o.poke || pokeFig; o.dur = o.dur || 1;
  return addObj(o);
}
function figPose(o, t) {
  let q = typeof o.poses === 'function' ? o.poses(t, o) : o.poses[poseAt(t, o.fps || 3, o.poses.length, o.phase || 0)];
  const k = reactK(o, t);
  if (k >= 0) {
    q = Object.assign({}, q);
    if (o.react === 'nope') { q.tilt = Math.sin(k * 5 * TAU) * 1.4 * (1 - k); q.mouth = 0; q.look = 0; }
    else { q.bob = (q.bob || 0) + Math.sin(Math.min(1, k * 2.2) * PI) * 4; q.mouth = 1; if (o.react !== 'still') { q.la = 2.5; q.ra = 2.6; } }
  }
  // the payoff: everyone waves up at the sleigh, starting one after another
  if (Payoff.wave && (o.kind === 'person' || o.kind === 'kid' || o.kind === 'tomte')) {
    const ph = hash1(o.x | 0, o.y | 0);
    if (Payoff.p > PAY.wave + ph * 1.6) q = Object.assign({}, q, { ra: 2.55 + Math.sin(t * 9 + ph * 20) * .35, mouth: 1 });
  }
  return q;
}
function drawFigObj(b, t, o) {
  const q = figPose(o, t), s = o.s;
  if (o.shadow !== false) b.shadow(o.x + 4 * s * o.flip, o.y + .5, (o.kind === 'tomte' ? 5 : o.kind === 'crow' ? 3.5 : 7.5) * s, 2 * s, .45);
  b.at(o.x, o.y, s, o.flip);
  if (o.pre) o.pre(b, t, o, q);
  let r;
  if (o.kind === 'tomte') r = drawTomte(b, o.spec, q);
  else if (o.kind === 'dog') r = drawDog(b, q, o.col);
  else if (o.kind === 'cat') r = drawCat(b, q, o.col);
  else if (o.kind === 'bird') r = drawBird(b, q, o.robin);
  else if (o.kind === 'hare') r = drawHare(b, q);
  else if (o.kind === 'pig') r = drawPig(b, q);
  else if (o.kind === 'horse') r = drawHorse(b, q);
  else if (o.kind === 'crow') r = drawCrow(b, q);
  else if (o.kind === 'fox') r = drawFox(b, q);
  else r = drawPerson(b, o.spec, q);
  if (o.post) o.post(b, t, o, q, r);
  b.reset();
}
function pokeFig(o, wx, wy, t) {
  o.react = o.look ? 'nope' : (o.reactAs || 'hop');
  const lines = o.lines || (o.look ? null : LINES[o.kind === 'kid' ? 'kid' : o.kind === 'tomte' ? 'tomte' : 'folk']);
  if (lines) { o.li = ((o.li ?? Math.floor(hash1(o.x | 0, 2) * lines.length)) + 1) % lines.length; say(o.x, o.y - (o.kind === 'tomte' ? 20 : o.kind === 'person' ? 34 * o.s : 26 * o.s), lines[o.li]); }
  return o.sound || (o.look ? 'nope' : o.kind === 'kid' ? 'giggle' : o.kind === 'tomte' ? 'tomte' : 'hum');
}
// common pose loops
const STAND = [{}, { bob: .3 }, { blink: 1 }];
const WALK = [{ lf: 2, rf: -2, la: -.3, ra: .3, bob: .4 }, { lf: -2, rf: 2, la: .3, ra: -.3 }];
const SING = [{ mouth: 1, la: .3, ra: .4, bob: .3 }, { mouth: 0, la: .2, ra: .3 }];
// walk back and forth along a line
function pacer(x0, x1, y, speed, y1 = y) {
  return (o, dt) => {
    o.u = (o.u ?? hash1(x0 | 0, 4)) + dt * speed / Math.abs(x1 - x0);
    const p = o.u % 2, f = p < 1 ? p : 2 - p, e = sstep(0, 1, f) * .1 + f * .9;
    o.x = lerp(x0, x1, e); o.y = lerp(y, y1, e); o.z = o.y; o.flip = (p < 1) === (x1 > x0) ? 1 : -1;
  };
}
// ---- buildings
function cottage(id, x, y, w, h, col, opts) {
  const o = Object.assign({ id, x, y, w, h, col, door: 0, windows: [-w * .3, w * .3], deco: [1, 2], doorC: P.green, wreath: true, chimney: w * .25, kind: 'cottage', live: false }, opts);
  o.draw = (b, t, c) => {
    const k = reactK(c, t);
    c.slideK = c.part === 'roof' ? k : -1; c.doorK = c.part === 'door' ? k : -1; c.faceK = c.part === 'window' ? k : -1; c.face = c.part === 'window' ? c.faceIdx : -1;
    drawCottage(b, t, c);
  };
  o.poke = (c, wx, wy, t) => {
    const base = c.y - 4, top = base - c.h, dx = wx - (c.x + c.door);
    if (Math.abs(dx) < 9 && wy > base - 30) { c.part = 'door'; c.dur = 2.6; say(c.x + c.door, base - 34, c.doorLine || 'God jul!'); return 'door'; }
    for (let i = 0; i < c.windows.length; i++) if (Math.abs(wx - c.x - c.windows[i]) < 9 && Math.abs(wy - (base - c.h * .55)) < 10) { c.part = 'window'; c.faceIdx = i; c.dur = 2.4; say(c.x + c.windows[i], base - c.h * .55 - 10, c.winLine || 'Hej!'); return 'knock'; }
    if (wy < top + 4) { if (c.part === 'roof' && t - c.rt < 6) return false; c.part = 'roof'; c.dur = 6; Scene.later.push({ at: t + .35, fn: () => puff(c.x, top + 2, 26, { spread: c.w * .45, r: 4, vy: 10, g: 60, speed: 18, life: 1.3 }) }); return 'slide'; }
    c.part = 'wall'; c.dur = .4; return 'knock';
  };
  o.shape = (c, wx, wy, tol) => { const hw = c.w / 2, top = c.y - 4 - c.h, rh = c.h * .82; return houseHit(wx, wy, tol, c.x, hw + 1.5, top, c.y + 1, top - rh - 2.7, top + 3, hw + 8.4, hw - rh * .5 + 1.2); };
  addObj(o);
  if (o.chimney != null) {
    const cy = y - 4 - h - h * .82 * .42;
    o.chim = addObj({ id: id + '-chimney', x: x + o.chimney, y: cy, z: y + .5, draw: drawChimney, poke: () => 'knock' });
    addObj({ id: id + '-smoke', x: x + o.chimney, y: cy, z: y + .6, anim: true, draw: drawSmoke });
  }
  return o;
}
function stall(id, x, y, w, goods, opts = {}) {
  const back = addObj(Object.assign({ id: id + '-back', x, y, w, z: y - 18, goods, draw: drawStallBack, poke: () => 'jingle', dur: 1.4 }, opts));
  const front = addObj(Object.assign({ id, x, y, w, goods, draw: drawStallFront, poke: (o, wx, wy, t) => { puff(wx, wy, 5, { r: 2, speed: 14 }); return 'clack'; }, dur: .5 }, opts));
  return [back, front];
}
function tree(x, y, h, opts) { return addObj(Object.assign({ x, y, h, draw: drawSpruce, poke: (o, wx, wy, t) => { puff(x, y - h * .5, 14, { spread: h * .25, r: 2.5, g: 50, vy: 5, speed: 10, life: 1.4 }); return 'rustle'; }, dur: 1.2, kind: 'tree' }, opts)); }
function birch(x, y, h, lean = 0) { return addObj({ x, y, h, lean, draw: drawBirch, poke: (o) => { puff(x + lean * h, y - h * .7, 8, { spread: 14, r: 2, g: 40, speed: 8 }); return 'rustle'; }, dur: 1.2, kind: 'tree' }); }
function bush(x, y, w, col) { return addObj({ x, y, w, col, draw: drawBush, poke: () => { puff(x, y - w * .6, 10, { spread: w * .6, r: 2.2, speed: 16 }); return 'rustle'; }, dur: 1, kind: 'bush' }); }
function fence(x, x2, y) { return addObj({ x, x2, y, draw: drawFence, poke: (o, wx) => { puff(wx, y - 11, 5, { r: 1.8, speed: 10 }); return 'clack'; }, dur: .8 }); }
function buildVillage() {
  sceneReset(11);
  // far trees behind the back row
  for (const [x, y, h] of [[90, 372, 52], [255, 368, 46], [545, 366, 58], [640, 372, 44], [880, 374, 46], [1160, 372, 54], [1250, 368, 48], [1430, 374, 56], [1530, 380, 60]]) tree(x, y, h, { noShadow: true });
  // back row of cottages, and the village shop
  cottage('cA', 170, 428, 118, 36, P.falu, { windows: [-36, 34], deco: [2, 1], door: 0, chimney: 32 });
  cottage('cB', 430, 418, 100, 34, YELLOW, { windows: [-28, 28], deco: [1, 0], door: 0, chimney: -24, doorC: P.blueDk });
  cottage('cH', 740, 412, 100, 33, P.falu, { windows: [-28, 28], deco: [2, 2], door: 0, chimney: 24, doorC: P.blue, doorLine: 'The shop is open!' });
  cottage('cC', 1030, 424, 132, 38, P.falu, { windows: [-44, -16, 42], deco: [1, 2, 1], door: 14, chimney: 40, doorC: P.blueDk });
  cottage('cD', 1340, 432, 104, 34, P.falu, { windows: [-30, 30], deco: [2, 2], door: 2, chimney: -28, doorLine: 'A letter? Thank you!' });
  for (const [x, y, h] of [[40, 448, 118], [302, 418, 84], [566, 416, 92], [884, 410, 72], [1190, 420, 94], [1466, 440, 104], [1568, 452, 124]]) tree(x, y, h);
  birch(618, 448, 62, .05); birch(1255, 446, 72, -.04); birch(940, 438, 56, .03);
  bush(262, 452, 11); bush(660, 452, 10); bush(1130, 454, 12); bush(1410, 456, 10);
  fence(25, 135, 470); fence(215, 380, 470); fence(470, 700, 470); fence(782, 990, 470); fence(1066, 1300, 470); fence(1376, 1560, 472);
  addObj({ id: 'ladder', x: 966, y: 421, z: 424.3, draw: drawLadder, poke: () => 'clack', dur: .6 });
  // the market square
  addObj({ id: 'xmas', x: 800, y: 622, h: 136, tiers: 5, draw: drawXmasTree, poke: () => 'jingle', dur: 1.4, kind: 'tree' });
  stall('stall1', 604, 598, 66, goodsGinger, { cloth: P.red });
  stall('stall2', 996, 598, 66, goodsCandles, { cloth: P.green });
  stall('stall3', 566, 714, 62, goodsGlogg, { cloth: P.plum });
  stall('stall4', 1034, 718, 66, goodsToys, { cloth: P.blue });
  stall('stall5', 452, 648, 58, goodsKorv, { cloth: P.mustard });
  stall('stall6', 1152, 650, 58, goodsWreaths, { cloth: P.red });
  for (const [x, y] of [[690, 574], [910, 574], [508, 700], [1096, 702], [860, 812]]) addObj({ x, y, draw: drawLantern, poke: () => 'jingle', dur: 1.2 });
  addObj({ id: 'goat', x: 800, y: 772, draw: drawJulbock, poke: () => 'straw', dur: 1.2 });
  addObj({ id: 'well', x: 1262, y: 638, draw: drawWell, poke: () => 'bucket', dur: 1.4 });
  addObj({ id: 'sheaf', x: 330, y: 640, draw: drawSheaf, poke: () => 'rustle', dur: 1 });
  addObj({ id: 'treeLot', x: 1330, y: 738, draw: drawTreeLot, poke: () => 'rustle', dur: 1 });
  addObj({ id: 'sleigh', x: 1500, y: 606, flip: -1, draw: drawSleigh, poke: () => 'jingle', dur: 1 });
  for (const [x, y, ph] of [[1453, 610, 0], [1424, 600, 1.7]]) addObj({ x, y, flip: -1, phase: ph, anim: true, draw: drawReindeer, poke: (o) => { say(o.x - 14, o.y - 40, 'Snort!'); return 'snort'; }, dur: .8, kind: 'reindeer' });
  // front row
  cottage('cE', 200, 912, 140, 42, P.falu, { windows: [-46, 44], deco: [2, 1], door: 8, chimney: -36, doorC: P.green });
  cottage('cF', 560, 935, 112, 38, YELLOW, { windows: [-32, 32], deco: [1, 1], door: 0, chimney: 30, doorC: P.red, doorLine: 'Porridge for the tomte!' });
  cottage('cG', 1330, 940, 132, 40, P.falu, { windows: [-44, 42], deco: [1, 2], door: -4, chimney: 36 });
  addObj({ id: 'woodpile', x: 1495, y: 915, w: 58, draw: drawWoodpile, poke: () => 'clack', dur: .8 });
  addObj({ id: 'snowman', x: 1110, y: 880, draw: drawSnowman, poke: () => 'boing', dur: 1 });
  addObj({ id: 'bench', x: 722, y: 898, draw: drawBench, poke: () => 'clack', dur: .5 });
  for (const [x, y, w] of [[318, 806, 13], [418, 816, 12]]) addObj({ x, y, w, draw: drawSnowWall, poke: (o) => { puff(o.x, o.y - 6, 8, { r: 2, speed: 14 }); return 'crunch'; }, dur: .5 });
  // edges: the forest begins on the left, the farm fields on the right
  for (const [x, y, h] of [[28, 560, 122], [96, 610, 92], [20, 690, 136], [84, 770, 104], [30, 860, 118], [1586, 560, 126], [1556, 650, 96], [1592, 760, 130], [1560, 850, 100]]) tree(x, y, h);
  addObj({ id: 'moose', x: 82, y: 606, z: 609, draw: drawMoose, anim: true, poke: (o) => { say(o.x + 8, o.y - 40, 'Mmmooo?'); return 'moose'; }, dur: 1.6, kind: 'moose' });
  birch(60, 996, 150, .03); birch(1542, 998, 140, -.04); birch(430, 994, 112, .02);
  for (const [x, y, w] of [[150, 624, 11], [150, 760, 12], [640, 878, 13], [930, 966, 13], [1214, 848, 12], [380, 560, 11], [1124, 560, 12], [262, 556, 10], [1292, 594, 11], [776, 982, 15], [1446, 792, 12], [1210, 770, 10]]) bush(x, y, w);
  for (const [x, y] of [[640, 612], [528, 614], [1078, 610], [1190, 690], [420, 690]]) addObj({ x, y, draw: drawBarrel, poke: () => 'clack', dur: .4 });
  addObj({ id: 'presents', x: 1530, y: 648, draw: drawPresents, poke: () => 'jingle', dur: 1 });
  addObj({ id: 'hay', x: 1470, y: 650, draw: drawHay, poke: () => 'rustle', dur: .6 });
  addObj({ id: 'sign', x: 706, y: 482, draw: drawSignpost, poke: () => 'clack', dur: 1 });
  addObj({ id: 'mound', x: 1240, y: 966, w: 34, draw: drawMound, poke: (o, wx, wy) => { puff(wx, wy, 6, { r: 2 }); return 'crunch'; }, dur: .3 });
  for (const [x, y, f] of [[246, 604, 1], [1194, 566, -1]]) addObj({ x, y, flip: f, draw: (b, t, o) => { b.shadow(o.x, o.y + 1, 12, 2.4, .4); b.at(o.x, o.y, 1, o.flip); drawSled(b); b.reset(); }, poke: () => 'clack', dur: .4 });
  buildFolk();
  // the busy crowd: groups of villagers filling the free ground, kept off the traffic and Santa's spots
  crowd({ seed: 101, spots: VILLAGE_SPOTS,
    zones: [[40, 440, 1560, 466], [40, 540, 1560, 575], [110, 580, 1560, 900], [40, 880, 1580, 992]],
    reserved: [[30, 484, 1570, 538], [716, 600, 884, 672], [470, 790, 1160, 810], [620, 836, 1020, 856], [806, 852, 954, 896], [1160, 812, 1460, 832], [140, 582, 400, 602],
      [590, 442, 930, 460], [370, 856, 530, 874], [1212, 630, 1312, 678], [1220, 950, 1280, 972]],
    groups: { costume: 4, look: 12, chat: 15, walker: 14, dogWalk: 5, kids: 8, snowballs: 2, sing: 2, queue: 4, sledPull: 3, wave: 6, shovel: 3, snowman: 2, tomte: 9, birds: 4, cat: 2 },
    props: 16, propKinds: ['tree', 'bush', 'sled', 'barrel', 'lantern', 'bush'] });
}
function buildFolk() {
  const K = KIDS;
  // market stall keepers
  fig({ id: 'baker', x: 604, y: 589, spec: LOOK.baker, look: 'baker', lines: ['Only flour in this beard!', 'I\'m the baker, dear.'], fps: 2.5,
    poses: [{ ra: 1.6, la: 1.2 }, { ra: 1.2, la: 1.6, bob: .3 }], shadow: false });
  fig({ id: 'candleSeller', x: 996, y: 589, spec: FOLK.candle, fps: 1.5, poses: [{ ra: 1.4 }, { ra: 1.1, look: -1 }, { ra: 1.4, blink: 1 }], shadow: false,
    post: (b, t, o, q, r) => { b.box(r.hf[0], r.hf[1] - 3, .7, 2.6, .2, P.cream, .4); } });
  fig({ id: 'gloggWoman', x: 566, y: 705, spec: FOLK.glogg, fps: 2, poses: [{ ra: 1.9, mouth: 1 }, { ra: 1.3 }], shadow: false,
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] - 2, r.hf[1] + 5, .3, .3, P.greyDk, 0); b.ell(r.hf[0] - 2.2, r.hf[1] + 5.4, 1.4, .8, P.greyDk, .5); } });
  fig({ id: 'toyMan', x: 1034, y: 709, spec: LOOK.oldBlue, look: 'oldBlue', lines: ['Wrong coat, friend.', 'Just a toymaker\'s beard!'], fps: 2, poses: [{ ra: 2.3 }, { ra: 1.6, bob: .3 }], shadow: false,
    post: (b, t, o, q, r) => { const [x, y] = r.hf; b.ell(x + .5, y - 2.2, 2.1, 1.3, P.red, .5); b.seg(x + 2, y - 2.8, x + 2.8, y - 5, .8, .7, P.red, .5); b.ell(x + 3.3, y - 5, 1.2, .8, P.red, .5); } });
  fig({ id: 'korvMan', x: 452, y: 639, spec: FOLK.korv, fps: 2, poses: [{ ra: 1.7, mouth: 1 }, { ra: 1.2 }], shadow: false, lines: ['Hot sausages!', 'Warm your hands here!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 3, r.hf[1] + 2, .3, .3, P.greyDk, 0); } });
  fig({ id: 'wreathTomte', kind: 'tomte', x: 1152, y: 641, spec: TOMTE, fps: 1.6, poses: [{ ra: 1.6 }, { ra: 2.2, mouth: 1 }], shadow: false, lines: ['Wreaths! Fresh wreaths!', 'I\'m a tomte, not Santa!'],
    post: (b, t, o, q, r) => { b.ring(r.hf[0] + 1, r.hf[1] - 1.5, 2.2, 2.2, .8, P.spruce, .5); b.dot(r.hf[0] + 1, r.hf[1] + .6, .6, P.red); } });
  // the ring dance round the Christmas tree
  for (let i = 0; i < 6; i++) {
    const a0 = i / 6 * TAU;
    fig({ id: 'dance' + i, kind: 'kid', x: 800, y: 640, spec: K[i], fps: 2.6, phase: i, poses: [{ la: 1.4, ra: 1.4, lf: 1.5, rf: -1, bob: .5, mouth: 1 }, { la: 1.5, ra: 1.3, lf: -1, rf: 1.5 }],
      update: (o, dt, t) => { const a = a0 - t * .32; o.x = 800 + Math.cos(a) * 66; o.y = 640 + Math.sin(a) * 22; o.z = o.y; o.flip = Math.sin(a) > 0 ? 1 : -1; },
      lines: ['Round and round!', 'Dance with us!', 'Hihi!'] });
  }
  fig({ id: 'fiddler', x: 704, y: 702, spec: FOLK.fiddler, fps: 3, poses: [{ la: 2.2, ra: 1.5, tilt: .6 }, { la: 2.2, ra: 2.1, tilt: .6, bob: .3 }, { la: 2.2, ra: 1.5, tilt: .6, blink: 1 }],
    lines: ['A Christmas polska!', 'Dance, everyone!'],
    post: (b, t, o, q, r) => { const [x, y] = r.hb; b.ell(x + 1.6, y + .5, 3.2, 1.6, P.wood, .6, -.4); b.seg(r.hf[0], r.hf[1], r.hf[0] - 2, r.hf[1] - 7, .25, .25, P.woodDk, 0); } });
  // carollers: the girl with the star, the boy dressed as Santa, the girl with a lantern
  fig({ id: 'carol1', kind: 'kid', x: 884, y: 702, flip: -1, spec: K[1], fps: 2, poses: SING, phase: 0,
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 1, r.hf[1] - 16, .35, .35, P.woodDk, .4); const sx = r.hf[0] + 1, sy = r.hf[1] - 18; b.tri(sx, sy - 1.2, 3.6, 3.6, .2, P.straw, .5); b.tri(sx, sy + 1.2, 3.6, 3.6, .2, P.straw, .5, PI); } });
  fig({ id: 'santaBoy', kind: 'kid', x: 904, y: 706, flip: -1, spec: LOOK.santaBoy, look: 'santaBoy', lines: ['I\'m just dressed up!', 'No beard, see?'], fps: 2, poses: SING, phase: 1 });
  fig({ id: 'carol3', kind: 'kid', x: 924, y: 702, flip: -1, spec: K[3], fps: 2, poses: SING, phase: 0,
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0], r.hf[1] + 3, .2, .2, P.ink, 0); b.trap(r.hf[0], r.hf[1] + 5.5, 1.8, 2.2, 2.4, P.ochre, .5); } });
  fig({ id: 'peekTomte', kind: 'tomte', x: 762, y: 612, spec: TOMTE, fps: 1, poses: [{ look: 1 }, { look: 1, blink: 1 }, { look: 1 }], shadow: false });
  fig({ id: 'grandma', x: 936, y: 640, spec: FOLK.grandma, fps: 3, poses: [{ ra: 1.5, la: 1.3 }, { ra: 1.3, la: 1.5 }], lines: ['A stocking for Christmas morning!', 'Mind my yarn!'],
    post: (b, t, o, q, r) => { const [x, y] = r.hf; b.box(x - 1, y + 1, 2.8, 1.8, .6, P.red, .5); b.box(x - 1, y + 3.5, 2.8, .9, .4, P.white, .4); b.seg(x - 3, y - 2, x + 2, y + 3, .2, .2, P.woodDk, 0); b.seg(x + 1, y + 4, x + 3, y + 16, .25, .25, P.red, 0); b.ell(x + 4, y + 18, 1.6, 1.4, P.red, .4); } });
  fig({ id: 'redLady', x: 966, y: 628, spec: LOOK.redLady, look: 'redLady', lines: ['No beard here, dear!', 'Do I look like Santa?'], fps: 1.5, poses: [{ ra: 1.4 }, { ra: 1.6, look: 1 }, { ra: 1.4, blink: 1 }],
    post: (b, t, o, q, r) => { const [x, y] = r.hb; b.seg(x - 2.5, y, x, y - 3.5, .25, .25, P.woodDk, 0); b.seg(x + 2.5, y, x, y - 3.5, .25, .25, P.woodDk, 0); b.trap(x, y + 2, 3.2, 4, 2.2, P.woodLt, .6); b.dot(x - 1, y - .4, 1, P.red); b.dot(x + 1.2, y - .2, 1, P.ochre); } });
  fig({ id: 'candleTomte', kind: 'tomte', x: 1030, y: 626, spec: TOMTE, flip: -1, fps: 1.5, poses: [{ ra: 1.4, look: 0 }, { ra: 1.8 }], lines: ['Candles for the barn!', 'I\'m a tomte, not Santa!'],
    post: (b, t, o, q, r) => { b.box(r.hf[0], r.hf[1] - 2.5, .45, 2, .1, P.cream, .3); } });
  fig({ id: 'kidCup1', kind: 'kid', x: 538, y: 742, spec: K[0], fps: 1.2, poses: [{ ra: 2.4 }, { ra: 1.2 }, { ra: 1.2, blink: 1 }],
    post: (b, t, o, q, r) => { b.trap(r.hf[0] + .5, r.hf[1] - 1, 1.2, 1.5, 1.6, P.blueLt, .5); } });
  fig({ id: 'kidCup2', kind: 'kid', x: 604, y: 746, flip: -1, spec: K[4], fps: 1.2, phase: 1, poses: [{ ra: 2.4 }, { ra: 1.2, mouth: 1 }, { ra: 1.2 }],
    post: (b, t, o, q, r) => { b.trap(r.hf[0] + .5, r.hf[1] - 1, 1.2, 1.5, 1.6, P.cream, .5); } });
  fig({ id: 'chat1', x: 660, y: 752, spec: FOLK.chat1, fps: 1.6, poses: [{ ra: 1.3, mouth: 1 }, { ra: .4 }, { ra: .8, mouth: 1, bob: .3 }] });
  fig({ id: 'chat2', x: 683, y: 754, flip: -1, spec: FOLK.chat2, fps: 1.6, phase: 1, poses: [{ ra: .3 }, { ra: 1.2, mouth: 1 }, { ra: .3, blink: 1 }] });
  fig({ id: 'sausageEater', x: 488, y: 678, flip: -1, spec: FOLK.eater, fps: 1.4, poses: [{ ra: 2.5, mouth: 1 }, { ra: 1.4 }, { ra: 1.4, blink: 1 }], lines: ['Mmm, sausage!', 'Want a bite?'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1] - 1, r.hf[0] + 2.5, r.hf[1] - 3.5, .8, .8, P.redDk, .4); } });
  fig({ id: 'wreathBuyer', x: 1118, y: 680, spec: FOLK.buyer, fps: 1.2, poses: [{ ra: 1.5 }, { ra: 1.7, mouth: 1 }],
    post: (b, t, o, q, r) => { b.ring(r.hf[0] + 1, r.hf[1] + 1, 3, 3, 1, P.spruce, .5); b.box(r.hf[0] + 1, r.hf[1] + 4, .9, .7, .2, P.red, .3); } });
  fig({ id: 'toyMum', x: 1000, y: 750, spec: FOLK.mum, fps: 1.3, poses: [{ ra: .5 }, { ra: 1.2, look: 1 }] });
  fig({ id: 'toyKid', kind: 'kid', x: 1018, y: 756, spec: K[5], fps: 2.2, poses: [{ ra: 2.6, mouth: 1, bob: .6 }, { ra: 2.2 }], lines: ['That red horse, please!', 'Pleeease?'] });
  fig({ id: 'candyGirl', kind: 'kid', x: 740, y: 786, spec: K[3], fps: 1.2, poses: [{ ra: 2.4 }, { ra: 2.1, blink: 1 }], lines: ['Peppermint stick!', 'Mmm!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + .5, r.hf[1] - 6, .45, .45, P.white, .4); for (let i = 0; i < 3; i++) b.box(r.hf[0] + .2 + i * .15, r.hf[1] - 1.5 - i * 1.6, .45, .2, 0, P.red, 0, .5); } });
  // dog chases cat around the well, forever
  const circ = (cx, cy, rx, ry, w, ph) => (o, dt, t) => { const a = t * w + ph; o.x = cx + Math.cos(a) * rx; o.y = cy + Math.sin(a) * ry; o.z = o.y; o.flip = -Math.sin(a) * Math.sign(w) > 0 ? 1 : -1; };
  fig({ id: 'dog', kind: 'dog', x: 1262, y: 656, update: circ(1262, 654, 40, 16, .9, 0), fps: 6, poses: [{ pose: 0, wag: 0, mouth: 1 }, { pose: 1, wag: 2 }], lines: ['Woof!'], sound: 'bark' });
  fig({ id: 'cat', kind: 'cat', x: 1262, y: 656, update: circ(1262, 654, 40, 16, .9, 1.1), fps: 6, poses: [{ pose: 0 }, { pose: 1 }], lines: ['Mrrow!'], sound: 'meow' });
  fig({ id: 'basketWoman', x: 500, y: 800, spec: FOLK.basket, update: pacer(480, 1150, 800, 14), fps: 3.2, poses: WALK,
    post: (b, t, o, q, r) => { const [x, y] = r.hf; b.seg(x - 2, y + 1, x, y - 2, .25, .25, P.woodDk, 0); b.trap(x, y + 2.8, 3, 3.8, 2.2, P.woodLt, .6); b.dot(x - 1, y + .6, 1, P.wood); b.dot(x + 1.2, y + .7, 1, P.wood); } });
  // tree lot: the seller and a family choosing a tree
  fig({ id: 'lotSeller', x: 1374, y: 744, flip: -1, spec: FOLK.lot, fps: 1.4, poses: [{ ra: 2.2, mouth: 1 }, { ra: 1.3 }], lines: ['Finest spruce in the valley!', 'This one? Lovely!'] });
  fig({ id: 'lotDad', x: 1296, y: 764, spec: FOLK.chat1, fps: 1.2, poses: [{ ra: 2.4 }, { ra: 1.2, look: 1 }] });
  fig({ id: 'lotKid', kind: 'kid', x: 1312, y: 770, spec: K[2], fps: 2, poses: [{ ra: 2.8, mouth: 1 }, { ra: 2.5, bob: .8 }], lines: ['The tall one!', 'That one, that one!'] });
  // the lane: kicksled kids, the miller with his flour sack, a horse sleigh, the man carrying home a tree
  fig({ id: 'kicksled', kind: 'kid', x: 200, y: 494, spec: K[2], update: pacer(80, 1500, 494, 46), fps: 3, poses: [{ rf: -3.5, rl: 2, la: 2, ra: 2, lean: .4 }, { rf: 2, la: 2, ra: 2, lean: .2 }],
    pre: (b, t, o, q) => { b.at(o.x + 7 * o.s * o.flip, o.y, o.s, o.flip); drawKicksled(b); drawPerson(b, K[5], { bob: 9, ra: 2.2, la: 1.6, lf: 3, rf: 4, mouth: poseAt(t, 1, 2) }); b.at(o.x, o.y, o.s, o.flip); },
    lines: ['Wheee!', 'Faster!', 'Out of the way!'] });
  fig({ id: 'miller', x: 600, y: 508, spec: LOOK.miller, look: 'miller', lines: ['Just flour in this sack.', 'Not a present in sight!'], update: pacer(240, 1380, 508, 10), fps: 2.4, poses: [{ lf: 1.5, rf: -1.5, lean: .5, la: 2.6 }, { lf: -1.5, rf: 1.5, lean: .5, la: 2.6, bob: .3 }] });
  fig({ id: 'horse', kind: 'horse', x: 300, y: 528, update: pacer(60, 1540, 528, 30), fps: 4, poses: [{ pose: 0 }, { pose: 1, bob: .5 }], lines: ['Neigh!'], sound: 'neigh',
    pre: (b, t, o, q) => { b.at(o.x - 24 * o.flip, o.y, 1, o.flip); drawFamilySleigh(b); drawPerson(b, FOLK.driver, { bob: 6, ra: 1.7, la: 1.5, mouth: poseAt(t, .7, 3) === 0 ? 1 : 0 }); b.at(o.x - 34 * o.flip, o.y, .72, o.flip); drawPerson(b, K[3], { bob: 8, ra: 2.8, la: .5, mouth: 1 }); b.at(o.x, o.y, 1, o.flip); } });
  fig({ id: 'treeMan', x: 900, y: 552, spec: FOLK.treeMan, update: pacer(320, 1280, 552, 13), fps: 3, poses: [{ lf: 2, rf: -2, ra: 2.1, la: .3 }, { lf: -2, rf: 2, ra: 2.2, la: -.2, bob: .3 }], lines: ['Our Christmas tree!', 'Heavy, this one!'],
    pre: (b, t, o, q) => { b.flags = FIG_FLAGS; b.seg(4, -19, -22, -10, .8, .8, P.woodDk, .5); for (let i = 0; i < 4; i++) b.tri(-4 - i * 5, -17 + i * 1.8 + .5, 3.6 - i * .4, 4.6, .4, i % 2 ? P.spruce : P.spruceDk, .7, -PI / 2 - .33); b.flags = 0; } });
  fig({ id: 'shoveller', x: 330, y: 928, spec: FOLK.shovel, fps: 1.6, poses: [{ ra: .6, la: .9, lean: .6 }, { ra: 2.2, la: 2.5, lean: -.2 }],
    lines: ['So much snow!', 'Phew!'],
    post: (b, t, o, q, r) => { const [x, y] = r.hf, up = q.ra > 2; b.seg(r.hb[0], r.hb[1], x + (up ? 3 : 4), y + (up ? -4 : 6), .4, .4, P.woodDk, .4); b.box(x + (up ? 4 : 5.5), y + (up ? -5 : 7.5), 2.2, 1.4, .3, P.greyDk, .5, up ? -.5 : .3); if (up) b.ell(x + 5, y - 7, 2.4, 1.5, P.snow, .5); } });
  fig({ id: 'postman', x: 1346, y: 446, spec: LOOK.postman, look: 'postman', lines: ['Letters, not presents!', 'The post must go on!'], flip: -1, fps: 3, poses: [{ ra: 2.5, mouth: 1 }, { ra: 2.1 }, { ra: 2.5 }, { ra: 1 }],
    post: (b, t, o, q, r) => { b.box(r.hb[0] + 1, r.hb[1] - 1, 1.8, 1.2, .2, P.white, .5); } });
  fig({ id: 'ladderMan', x: 976, y: 400, z: 424.4, spec: FOLK.ladder, shadow: false, fps: 1.8, poses: [{ ra: 2.8, la: 2.4, lf: 1, rf: -1 }, { ra: 2.5, la: 2.7, lean: .3, lf: 1, rf: -1 }], lines: ['A wreath for the gable!', 'Don\'t wobble the ladder!'],
    post: (b, t, o, q, r) => { b.ring(r.hf[0] + 1.5, r.hf[1] - 2.5, 3.4, 3.4, 1.2, P.spruce, .6); b.box(r.hf[0] + 1.5, r.hf[1] + 1, 1, .8, .2, P.red, .4); } });
  fig({ id: 'robin', kind: 'bird', robin: true, x: 1100, y: 461, s: 1, fps: 2, poses: [{}, { bob: .5 }, {}, { peck: 1 }], lines: ['Tweet!'], sound: 'chirp', shadow: false });
  for (const [i, dx, dy] of [[0, -4, -50], [1, 3, -57], [2, -2, -60]]) fig({ id: 'sparrow' + i, kind: 'bird', x: 330 + dx, y: 640 + dy + 2, z: 640.1 + i * .01, flip: i % 2 ? -1 : 1, s: .8, fps: 3, phase: i, poses: [{}, { peck: 1 }, { peck: 1 }, {}], lines: ['Cheep!'], sound: 'chirp', shadow: false });
  fig({ id: 'feeder', kind: 'kid', x: 1402, y: 628, spec: FOLK.feeder, fps: 1.5, poses: [{ ra: 1.6 }, { ra: 1.9, mouth: 1 }], lines: ['Are you Santa\'s reindeer?', 'Hungry, aren\'t you!'],
    post: (b, t, o, q, r) => { b.ell(r.hf[0] + 1.5, r.hf[1] - .5, 2.2, 1.2, P.moss, .5); } });
  // front: snowball fight, the snowman builder, a sled ride, Olle on skis, the porridge tomte, the pig chase
  fig({ id: 'snowA', kind: 'kid', x: 306, y: 798, spec: K[0], fps: 1.25, poses: [{ ra: 3, la: .5, lean: -.5 }, { ra: 1.3, la: -.3, lean: .7, mouth: 1 }, { ra: .4, bob: 0 }, { ra: .2, la: .2, blink: 1 }] });
  fig({ id: 'snowB', kind: 'kid', x: 430, y: 808, flip: -1, spec: K[1], fps: 1.25, phase: 2, poses: [{ ra: 3, la: .5, lean: -.5 }, { ra: 1.3, la: -.3, lean: .7, mouth: 1 }, { ra: .4 }, { ra: .2, la: .2, blink: 1 }] });
  addObj({ id: 'snowballs', x: 368, y: 808, z: 830, anim: true, draw: drawSnowballs });
  fig({ id: 'builder', kind: 'kid', x: 1134, y: 886, flip: -1, spec: K[4], fps: 2, poses: [{ ra: 1.6, la: 1.4 }, { ra: 1.9, la: 1.2, bob: .3 }] });
  fig({ id: 'sledGirl', kind: 'kid', x: 700, y: 852, spec: K[5], update: pacer(660, 1010, 846, 12), fps: 3, poses: [{ lf: 2, rf: -2, ra: 1.2, lean: .5 }, { lf: -2, rf: 2, ra: 1.3, lean: .5 }],
    pre: (b, t, o, q) => { b.seg(-3.2, -12.5, -17.5, -3.6, .2, .2, P.woodDk, 0); b.at(o.x - 26 * o.s * o.flip, o.y, o.s, o.flip); drawSled(b); drawPerson(b, K[2], { bob: 3.5, ll: 3, rl: 3, lf: 3, rf: 4.5, ra: 1.6, la: 1.6, mouth: 1 }); b.at(o.x, o.y, o.s, o.flip); },
    lines: ['Pull faster!', 'Wheee!'] });
  fig({ id: 'olle', kind: 'kid', x: 1000, y: 952, spec: K[2], fps: 1.4, poses: [{ ra: 1, la: .6 }, { ra: 2.6, la: -1, lean: -.8, tilt: -1, mouth: 1 }, { ra: 2.9, la: 2.9, lean: .9, mouth: 1 }],
    lines: ['Whoa, whoa!', 'These skis are slippery!'],
    pre: (b, t, o, q) => { b.box(1, -.3, 14, .5, .5, P.woodLt, .6); b.ell(15.5, -1, 1.4, .7, P.woodLt, .5); },
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 2, r.hf[1] + 13, .25, .25, P.ink, 0); b.seg(r.hb[0], r.hb[1], r.hb[0] - 2, r.hb[1] + 13, .25, .25, P.ink, 0); } });
  fig({ id: 'porridgeTomte', kind: 'tomte', x: 420, y: 866, spec: Object.assign({}, TOMTE, { coat: P.greyDk }), update: pacer(380, 520, 866, 9), fps: 3, poses: [{ lf: 1, rf: -1, ra: 1.6 }, { lf: -1, rf: 1, ra: 1.6, bob: .3 }],
    lines: ['Porridge with butter!', 'For the cat? Never!'],
    post: (b, t, o, q, r) => { b.dome(r.hf[0] + 1, r.hf[1] - 1.2, 2.4, 1.2, P.blueLt, .5); b.dome(r.hf[0] + 1, r.hf[1] - 2.2, 1.9, .5, P.cream, .3); } });
  fig({ id: 'doorCat', kind: 'cat', x: 584, y: 938, col: P.ochre, fps: .8, poses: [{}, { mouth: 1 }, {}], lines: ['Mrrow?'], sound: 'meow' });
  fig({ id: 'pileTomte', kind: 'tomte', x: 1478, y: 896, z: 915.5, spec: TOMTE, fps: 1, poses: [{ ra: 1.4, la: 1.6 }, { ra: 1.4, la: 1.6, blink: 1 }, { ra: 1.6, la: 1.4, look: 1 }], shadow: false, lines: ['Just counting logs!', 'I\'m a tomte, not Santa!'] });
  fig({ id: 'hare', kind: 'hare', x: 140, y: 700, s: 1, fps: 1.8, poses: [{ pose: 0 }, { pose: 1 }], lines: ['Off to the forest!'], sound: 'giggle' });
  fig({ id: 'birdMan', x: 714, y: 897, spec: LOOK.birdMan, look: 'birdMan', fps: 1.2, poses: [{ ra: 1.6, la: .3 }, { ra: 2, la: .3, blink: 1 }, { ra: 1.6, la: .3 }], shadow: false,
    lines: ['White beard, blue coat. Not him!', 'Shh, the birds!'], post: (b, t, o, q, r) => { if (q.ra > 1.8) for (let i = 0; i < 3; i++) b.dot(r.hf[0] + 1.5 + i, r.hf[1] + 1 + i * 1.2, .35, P.ochre); } });
  for (const [i, x] of [[0, 732], [1, 744], [2, 754]]) fig({ id: 'benchBird' + i, kind: 'bird', x, y: 904, s: .8, flip: i === 1 ? -1 : 1, fps: 3, phase: i * 1.3, poses: [{}, { peck: 1 }, { bob: 1 }, { peck: 1 }], lines: ['Cheep!'], sound: 'chirp', shadow: false });
  const chase = (ph) => (o, dt, t) => { const a = t * .7 + ph; o.x = 880 + Math.cos(a) * 62; o.y = 876 + Math.sin(a) * 16; o.z = o.y; o.flip = -Math.sin(a) > 0 ? 1 : -1; };
  fig({ id: 'pig', kind: 'pig', x: 880, y: 876, update: chase(0), fps: 6, poses: [{ pose: 0 }, { pose: 1 }], lines: ['Oink oink!', 'Not the Christmas ham!'], sound: 'oink' });
  fig({ id: 'farmer', x: 880, y: 876, spec: FOLK.farmer, update: chase(-.75), fps: 4, poses: [{ lf: 2.5, rf: -2.5, la: 2.4, ra: 1.6, mouth: 1, lean: .6 }, { lf: -2.5, rf: 2.5, la: 1.6, ra: 2.4, lean: .6 }], lines: ['Come back, piggy!', 'Stop that pig!'] });
  fig({ id: 'rugWoman', x: 134, y: 410, z: 428.2, spec: FOLK.chat2, shadow: false, fps: 2.2, poses: [{ ra: 2, la: 1.9 }, { ra: 1.4, la: 1.3, bob: .2 }], lines: ['Shake, shake!', 'Spring cleaning at Christmas!'],
    draw: drawRugWoman });
  fig({ id: 'pramMum', x: 200, y: 596, spec: FOLK.buyer, update: pacer(150, 390, 592, 9), fps: 2.6, poses: WALK,
    pre: (b, t, o, q) => { b.at(o.x + 11 * o.flip, o.y, 1, o.flip); b.path([-6, 0, 6, 0, 8, -2], .4, .4, P.black, .4); b.box(0, -6, 6, 3.4, 2.5, P.blueDk); b.dome(-3, -10, 4, 3, P.blueDk); b.ell(1.5, -9.6, 1.8, 1.8, P.skin, .6); b.dome(1.5, -11.2, 2, 1, P.red, .5); b.seg(-6, -8, -9, -13, .35, .35, P.black, .4); b.at(o.x, o.y, 1, o.flip); } });
  fig({ id: 'stickMan', x: 1300, y: 820, spec: LOOK.stick, look: 'stick', update: pacer(1170, 1450, 822, 6), fps: 1.8, poses: [{ lf: 1, rf: -1, ra: 1, lean: .4 }, { lf: -1, rf: 1, ra: .7, lean: .5, bob: .2 }], lines: ['A sack of potatoes, young one.', 'Santa? I wish!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 2, -.5, .35, .35, P.woodDk, .4); } });
  fig({ id: 'lanternTomte', kind: 'tomte', x: 700, y: 452, spec: TOMTE, update: pacer(600, 920, 452, 8), fps: 3, poses: [{ lf: 1, rf: -1, ra: 1.4 }, { lf: -1, rf: 1, ra: 1.4, bob: .3 }], lines: ['Lighting the way!', 'I\'m a tomte, not Santa!'],
    post: (b, t, o, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + .5, r.hf[1] + 2, .15, .15, P.ink, 0); b.box(r.hf[0] + .5, r.hf[1] + 3.6, 1.2, 1.6, .4, P.ochre, .5); } });
  fig({ id: 'roofCat', kind: 'cat', x: 210, y: 366, z: 428.3, col: P.black, shadow: false, fps: .6, poses: [{}, { mouth: 1 }, {}, {}], lines: ['Mrrow!'], sound: 'meow' });
  fig({ id: 'moundKid', kind: 'kid', x: 1240, y: 958, spec: K[0], fps: 1, shadow: false, poses: (t, o) => { const ph = (t * .35) % 1; o.x = 1226 + ph * 34; o.y = 958 + Math.sin(ph * PI) * -3 + ph * 8; return { bob: 3, lf: 3, rf: 4, ll: 3, rl: 3, la: 2.6, ra: 2.6, mouth: 1 }; },
    pre: (b, t, o, q) => { drawSled(b); }, lines: ['Wheeee!', 'Again!'] });
  const ch = Scene.byId['cB-chimney'];
  fig({ id: 'chimneyTomte', kind: 'tomte', x: ch.x, y: ch.y - 19, z: 418.7, spec: TOMTE, shadow: false, fps: 4, poses: [0, 1], lines: ['Help! I\'m stuck!', 'Just a little push?'], sound: 'tomte',
    draw: drawChimneyTomte });
}
function drawSnowballs(b, t, o) {
  // a ball flies each way in turn, matching the throwers' pose loop (1.25 poses a second, 4 poses)
  for (const [from, to, ph] of [[[312, 788], [424, 796], 0], [[424, 800], [312, 786], 2]]) {
    const f = ((t * 1.25 + 4 - ph) % 4) / 4, k = (f - .25) / .3;
    if (k > 0 && k < 1) { const x = lerp(from[0], to[0], k), y = lerp(from[1], to[1], k) - Math.sin(k * PI) * 22; b.shadow(x, lerp(from[1], to[1], k) + 14, 2, .8, .3); b.ell(x, y, 1.6, 1.6, P.snow, .6); }
    else if (k >= 1 && k < 1.6) { const a = 1 - (k - 1) / .6; b.wash(SHAPE.ell, to[0], to[1] - 6, 3 + (k - 1) * 6, 2 + (k - 1) * 4, withA(P.snow, a), 2); }
  }
}
// the woman shaking out a rug from the cottage window: head and arms in the window, a flapping rug below
function drawRugWoman(b, t, o) {
  const q = figPose(o, t), up = q.ra > 1.7, f = o.spec;
  b.flags = FIG_FLAGS; b.at(o.x, o.y, 1, 1);
  b.box(0, -2, 4.6, 4, 1, f.coat, .8);
  const ay = up ? -4 : -2.5;
  b.seg(-3, -2, -1, ay + 6, 1.4, 1.2, f.coat); b.seg(3, -2, 1.5, ay + 6, 1.4, 1.2, f.coat);
  b.ell(-.5, -9, 3.9, 3.9, P.skin); b.dot(.6, -9.5, .4, P.ink); b.dot(2.2, -9.5, .4, P.ink); b.ell(2.5, -8.4, .9, .6, withA(P.cheek, .8), 0);
  if (q.mouth) b.ell(1.8, -7.4, .6, .45, P.redDk, 0);
  b.dome(-.8, -11, 4.3, 2.7, f.hatC);
  const fl = up ? -1 : 1;
  b.path([-2, ay + 6, -4, ay + 12 + fl, -2, ay + 18 - fl, -4, ay + 24], 3.5, 3.5, P.blue, .7);
  for (let i = 0; i < 4; i++) b.box(-3 + (i % 2) * .8, ay + 9 + i * 4.2, 3, .35, 0, P.ochre, 0);
  if (up) for (let i = 0; i < 3; i++) b.wash(SHAPE.ell, -7 - i * 3, ay + 14 + i * 4, 1.5 + i, 1.2 + i, withA(P.snow, .5), 1.5);
  b.reset();
}
// the tomte stuck upside down in a chimney: legs kicking out of the top
function drawChimneyTomte(b, t, o) {
  const k = reactK(o, t), p = poseAt(t, k >= 0 ? 10 : 3, 2), lift = k >= 0 ? Math.sin(Math.min(1, k * 1.5) * PI) * 5 : 0;
  b.flags = FIG_FLAGS; b.at(o.x, o.y - lift, 1, 1);
  b.box(0, -1.5, 3.2, 2.4, .8, TOMTE.coat, .8);
  b.seg(-1.2, -3, -2.8 - p * 1.5, -8.5 + p, 1, .9, P.greyDk, .8); b.ell(-3 - p * 1.5, -9.6 + p, .9, 1.6, P.black, .8, .3);
  b.seg(1.2, -3, 2.8 + (1 - p) * 1.5, -8.5 + (1 - p), 1, .9, P.greyDk, .8); b.ell(3 + (1 - p) * 1.5, -9.6 + (1 - p), .9, 1.6, P.black, .8, -.3);
  b.reset();
}
