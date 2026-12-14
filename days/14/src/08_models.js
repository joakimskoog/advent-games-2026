// =====================================================================================
//  Models, all from boxes, cones, cylinders and low-poly balls: the plinth and the snowy
//  ground, pines, rocks, bushes, fences, the cabin (back walls and room, front walls, roof,
//  door), the shed and woodpile, the sled, the bell post, the feeder, the lamp post, the
//  traveler, the robin, the rabbit, the snowman, the tree's baubles, the fire.
//  Props are authored facing north (-z).
// =====================================================================================
const PAL = {
  snow: '#e6edfb', snowSide: '#dfe7f8', path: '#b3aecb', pathEdge: '#c6c6e0', ice: '#a6d2ea', iceHi: '#d6f0fb',
  pine: '#2f6b57', pineD: '#285e50', trunk: '#6b4a3a', logs: '#a65d3e', logsD: '#93503a', logEnd: '#e0b07a', stone: '#8f93a8', stoneD: '#777b93',
  roof: '#5a3530', door: '#a8333a', wood: '#8a5a3c', woodL: '#b8834f', woodD: '#5e3b2a', plank: '#c08a58', plankD: '#a87648', cream: '#f4ead2',
  win: '#ffc86e', red: '#d04a3c', mustard: '#eab040', green: '#3f8f5e', skin: '#f4cba4', cheek: '#ee9a8a', boot: '#5a3a2e', dark: '#2a2433',
  soil: '#6a4a3a', soilD: '#4e3529', plinth: '#3e2a22', plinthL: '#5c3d2c', gold: '#f2c14e', brass: '#d9a441', iron: '#3a3a4a',
  robin: '#8a6a52', robinBreast: '#ec6a3c', beak: '#f0b43c', base: '#6a3426', baseL: '#8a4a32', baseD: '#4a2219', rabbit: '#ece6dd', rabbitIn: '#f2b8b0', carrot: '#f08a2c', leaf: '#5aa04a', coal: '#2a2a33',
  copper: '#c8743a', copperD: '#9a5228', cocoa: '#6a3a22', tin: '#4a7ad0', glass: '#5a8ae0', tit: '#5a8aa8', titHead: '#2a4a8a', titBelly: '#f2d14a', sparrow: '#8a6a4a', sparrowBelly: '#dccab0', fabric: '#4f7a6a', fabricD: '#3f6858', rug: '#b2453f', rugB: '#e8c070', book1: '#3f6f9a', book2: '#c0533f', book3: '#e3b14a', pot: '#b4583c',
};
const GRP = { on: 0, ground: 1, win: 2, fire: 3, porch: 4, starIn: 5, starOut: 6, bandIn: 7, bandOut: 12, eaves: 17, nEaves: 24, lant: 41 };
const BULB_COLS = ['#ff5a4a', '#ffd24a', '#5fe08a', '#6ab4ff', '#ff9ad2'];
const P = k => hex(PAL[k]);

// ---- the plinth and the ground: a square grid squeezed into the disc, one colour per triangle
function buildGround(b, W) {
  const N = 136, R = DISC_R + .02, V = [];
  const colAt = (x, z) => {
    const s = surfaceAt(W, x, z);
    if (s === 'ice') return pondE(x, z) < .72 && (vnoise(x * 1.3, z * 1.3, 3) > .62) ? P('iceHi') : P('ice');
    const pd = pathDistAt(W, x, z), td = trailDistAt(W, x, z);
    if (pd < 1.0) return pd > .78 ? P('pathEdge') : P('path');
    if (td < .62) return td > .45 ? P('pathEdge') : mix3(P('path'), P('snow'), .35);
    const n = vnoise(x * .35, z * .35, 5); return n > .7 ? mix3(P('snow'), [1, 1, 1], .4) : P('snow');
  };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const u = i / N * 2 - 1, v = j / N * 2 - 1, x = u * Math.sqrt(1 - v * v / 2) * R, z = v * Math.sqrt(1 - u * u / 2) * R;
    V.push([x, groundAt(W, x, z), z]);
  }
  const VC = V.map(([x, , z]) => colAt(x, z));
  const at = (i, j) => V[j * (N + 1) + i], ac = (i, j) => VC[j * (N + 1) + i];
  b.set({ mat: GRP.ground, ol: false });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = at(i, j), c = at(i + 1, j), d = at(i + 1, j + 1), e = at(i, j + 1), A = ac(i, j), Cc = ac(i + 1, j), D = ac(i + 1, j + 1), E = ac(i, j + 1);
    if ((i + j) & 1) { b.triC(a, e, d, A, E, D); b.triC(a, d, c, A, D, Cc); } else { b.triC(a, e, c, A, E, Cc); b.triC(c, e, d, Cc, E, D); }
  }
  // the snow globe: the snow slopes down to the glass, which sits in a turned wooden base with a brass rim
  b.set({ mat: 0, ol: true });
  const seg = 120, ring = (r, y) => k => { const a = k / seg * TAU; return [Math.cos(a) * r, typeof y === 'function' ? y(a) : y, Math.sin(a) * r]; };
  const top = a => groundAt(W, Math.cos(a) * R, Math.sin(a) * R);
  const band = (r0, y0, r1, y1, col) => { b.o.col = col; for (let k = 0; k < seg; k++) { const A0 = ring(r0, y0)(k), A1 = ring(r0, y0)(k + 1), B0 = ring(r1, y1)(k), B1 = ring(r1, y1)(k + 1); b.quad(A0, A1, B1, B0); } };
  const G0 = GLOBE.r0, Y0 = GLOBE.y0;
  b.set({ ol: false });
  band(R, top, R + .8, a => top(a) * .4 - .7, P('snowSide'));
  band(R + .8, a => top(a) * .4 - .7, G0, Y0 + .02, mix3(P('snowSide'), P('ice'), .25));
  b.set({ ol: true });
  band(G0, Y0, G0 + .45, Y0, P('brass'));
  band(G0 + .45, Y0, G0 + .5, Y0 - .5, P('brass'));
  band(G0 + .5, Y0 - .5, G0 + .55, Y0 - .62, P('gold'));
  band(G0 + .55, Y0 - .62, G0 + .9, Y0 - 1.9, P('baseL'));
  band(G0 + .9, Y0 - 1.9, G0 + 1.7, Y0 - 3.7, P('base'));
  band(G0 + 1.7, Y0 - 3.7, G0 + 2.0, Y0 - 4.1, P('gold'));
  band(G0 + 2.0, Y0 - 4.1, G0 + 1.8, Y0 - 4.5, P('baseD'));
  b.o.col = P('baseD'); for (let k = 0; k < seg; k++) b.tri(ring(G0 + 1.8, Y0 - 4.5)(k + 1), ring(G0 + 1.8, Y0 - 4.5)(k), [0, Y0 - 4.5, 0]);
}
// the globe's glass: a sphere from its top down to the base (pos3 nrm3), drawn last and see-through
function buildGlass() {
  const out = [], nU = 64, nV = 28, c = GLOBE.cy, r = GLOBE.r, vMax = Math.acos((GLOBE.y0 - c) / r);
  const P3 = (u, v) => { const a = u / nU * TAU, t = v / nV * vMax, n = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)]; return [n[0] * r, c + n[1] * r, n[2] * r, ...n]; };
  for (let v = 0; v < nV; v++) for (let u = 0; u < nU; u++) { const a = P3(u, v), b2 = P3(u + 1, v), d = P3(u + 1, v + 1), e = P3(u, v + 1); out.push(...a, ...b2, ...d, ...a, ...d, ...e); }
  return new Float32Array(out);
}
function buildPathStones(b, W) {
  const rng = new RNG(77); b.set({ mat: 0, ol: true });
  for (let k = 2; k < W.path.length - 3; k += 3) {
    const [x0, z0] = W.path[k], [x1, z1] = W.path[k + 1], tx = x1 - x0, tz = z1 - z0, l = Math.hypot(tx, tz) || 1;
    for (const side of [-1, 1]) {
      if (rng.next() < .35) continue;
      const x = x0 - tz / l * side * (1.05 + rng.next() * .2), z = z0 + tx / l * side * (1.05 + rng.next() * .2), s = .1 + rng.next() * .08;
      if (inRoom(x, z, -1) || onPorch(W, x, z)) continue;
      b.c(rng.next() < .5 ? PAL.stone : PAL.stoneD).lathe(x, groundAt(W, x, z) - .03, z, [[0, 0], [s, .01], [s * .9, s * .5], [0, s * .7]], 5, 1, 1, rng.next());
      b.c(PAL.snow).lathe(x, groundAt(W, x, z) + s * .45, z, [[s * .8, 0], [s * .5, s * .3], [0, s * .36]], 5);
    }
  }
}
function buildPine(b, x, y, z, h, seed, snowy = true) {
  const rng = new RNG(seed + 1), r = h * .21, tiers = h > 3.4 ? 4 : 3, a0 = rng.next();
  b.c(PAL.trunk).cyl(x, y - .1, z, r * .22, r * .18, h * .22, 6);
  for (let k = 0; k < tiers; k++) {
    const f = k / tiers, rr = r * (1 - f * .62), y0 = y + h * (.14 + f * .64), th = h * (.5 - f * .12), a = a0 + k * .7;
    b.c(k & 1 ? PAL.pineD : PAL.pine).cyl(x, y0, z, rr, 0, th, 7, 'b', a);
    if (snowy) b.c(PAL.snow).cyl(x, y0 + th * .46, z, rr * .6, 0, th * .58, 7, 'b', a + .2);
  }
}
function buildRock(b, r) { b.c(PAL.stone).lathe(r.x, r.y - .1, r.z, [[0, 0], [r.s, .05], [r.s * .95, r.s * .45], [r.s * .5, r.s * .75], [0, r.s * .8]], 6, 1.1, .9, r.rot); b.c(PAL.snow).lathe(r.x, r.y + r.s * .55, r.z, [[r.s * .7, 0], [r.s * .45, r.s * .2], [0, r.s * .3]], 6, 1.1, .9, r.rot); }
function buildBush(b, o) { b.c(PAL.pineD).ball(o.x, o.y + o.s * .5, o.z, o.s, 7, 4, .85); b.c(PAL.snow).lathe(o.x, o.y + o.s * .75, o.z, [[o.s * .78, 0], [o.s * .5, o.s * .28], [0, o.s * .36]], 7); }
function buildFence(b, W, f) {
  const L = Math.hypot(f.bx - f.ax, f.bz - f.az), a = Math.atan2(f.bz - f.az, f.bx - f.ax), n = Math.max(1, Math.round(L / 1.6));
  for (let k = 0; k <= n; k++) { const x = lerp(f.ax, f.bx, k / n), z = lerp(f.az, f.bz, k / n), y = groundAt(W, x, z); b.c(PAL.wood).cbox(x, y + .4, z, .14, .9, .14); b.c(PAL.snow).cbox(x, y + .88, z, .18, .07, .18); }
  const mx = (f.ax + f.bx) / 2, mz = (f.az + f.bz) / 2, y = groundAt(W, mx, mz);
  b.at(mx, y, mz, a, () => { b.c(PAL.woodL).cbox(0, .62, 0, L, .1, .06).cbox(0, .32, 0, L, .1, .06); b.c(PAL.snow).cbox(0, .7, 0, L, .05, .09); });
}
function buildLampPost(b, x, y, z) {
  b.c(PAL.iron).cyl(x, y, z, .12, .09, .2, 6).cyl(x, y, z, .05, .05, 2.0, 6);
  b.c(PAL.iron).cbox(x, y + 2.02, z, .34, .06, .34).cbox(x, y + 2.42, z, .3, .05, .3).cyl(x, y + 2.45, z, .22, 0, .2, 4, 'b', PI / 4);
  b.set({ col: P('win'), mat: GRP.on }).cbox(x, y + 2.23, z, .24, .34, .24).set({ mat: 0 });
  b.c(PAL.snow).cyl(x, y + 2.5, z, .12, 0, .12, 4, 'b', PI / 4);
}
function buildSign(b, x, y, z, rot) {
  b.at(x, y, z, rot, () => {
    b.c(PAL.wood).cbox(0, .65, 0, .12, 1.3, .12);
    b.c(PAL.plank).cbox(-.05, 1.08, 0, .95, .26, .07).cbox(.08, .76, 0, .8, .22, .07);
    b.c(PAL.snow).cbox(-.05, 1.23, 0, .97, .05, .1).cbox(0, 1.32, 0, .16, .05, .16);
    b.c(PAL.woodD).cbox(-.05, 1.08, -.04, .6, .05, .01).cbox(.08, .76, -.04, .5, .05, .01);
  });
}
function buildBellPost(b, x, y, z) {
  b.c(PAL.wood).cbox(x - .55, y + 1.1, z, .16, 2.2, .16).cbox(x + .55, y + 1.1, z, .16, 2.2, .16).c(PAL.woodL).cbox(x, y + 2.12, z, 1.5, .14, .18);
  b.at(x, y + 2.2, z, 0, () => { b.c(PAL.roof).roof(-.85, .85, -.4, .4, 0, .42, .07); b.c(PAL.snow).roof(-.8, .8, -.34, .34, .07, .38, .07); });
}
function buildBell(b) {   // pivot at the top
  b.c(PAL.brass).lathe(0, -.42, 0, [[0, 0], [.21, 0], [.2, .05], [.15, .15], [.12, .3], [.07, .38], [0, .4]], 8);
  b.c(PAL.iron).ball(0, -.45, 0, .05, 5, 3).cbox(0, -.02, 0, .04, .06, .04);
}
function buildFeeder(b, x, y, z) {
  b.c(PAL.wood).cbox(x, y + .7, z, .1, 1.4, .1).c(PAL.woodL).cbox(x, y + 1.38, z, .62, .06, .46);
  b.c(PAL.woodD).cbox(x, y + 1.44, z, .55, .04, .38);
  b.c(PAL.wood).cbox(x - .25, y + 1.6, z, .04, .4, .04).cbox(x + .25, y + 1.6, z, .04, .4, .04);
  b.at(x, y + 1.8, z, 0, () => { b.c(PAL.roof).roof(-.42, .42, -.33, .33, 0, .22, .05); b.c(PAL.snow).roof(-.38, .38, -.28, .28, .05, .2, .05); });
  b.c(PAL.gold).cbox(x - .1, y + 1.47, z + .05, .1, .03, .08).cbox(x + .12, y + 1.47, z - .06, .08, .03, .08);
}
function buildRobin(b) {   // origin at its feet, facing -z
  b.c(PAL.robin).ball(0, .1, .01, .085, 7, 4, 1.0).ball(0, .19, -.035, .062, 7, 4);
  b.c(PAL.robinBreast).ball(0, .1, -.035, .068, 7, 4, .95).ball(0, .17, -.06, .042, 6, 3);
  b.c(PAL.beak).spike(0, .18, -.085, 0, .175, -.14, .02, 4);
  b.c(PAL.dark).cbox(-.04, .205, -.075, .02, .02, .02).cbox(.04, .205, -.075, .02, .02, .02);
  b.c(PAL.robin).at(0, .13, .09, 0, () => b.cbox(0, 0, 0, .06, .025, .12));
  b.c(PAL.dark).cbox(-.03, .02, 0, .015, .05, .015).cbox(.03, .02, 0, .015, .05, .015);
}
function buildRobinWings(b) { b.c(PAL.robin).cbox(-.09, .12, .01, .03, .07, .12).cbox(.09, .12, .01, .03, .07, .12); }
function buildRabbit(b) {  // origin at its feet, facing -z
  b.c(PAL.rabbit).ball(0, .14, .03, .15, 8, 4, .85).ball(0, .27, -.1, .1, 7, 4);
  b.c(PAL.rabbit).cbox(-.045, .42, -.08, .045, .2, .03).cbox(.045, .42, -.08, .045, .2, .03);
  b.c(PAL.rabbitIn).cbox(-.045, .43, -.096, .025, .14, .005).cbox(.045, .43, -.096, .025, .14, .005);
  b.c('#ffffff').ball(0, .17, .18, .05, 6, 3);
  b.c(PAL.dark).cbox(-.055, .3, -.18, .02, .025, .02).cbox(.055, .3, -.18, .02, .025, .02);
  b.c(PAL.rabbitIn).cbox(0, .26, -.2, .025, .02, .02);
}
function buildCarrot(b) { b.c(PAL.carrot).spike(-.1, .045, 0, .14, .04, 0, .045, 5); b.c(PAL.leaf).spike(-.1, .045, 0, -.2, .08, -.03, .025, 4).spike(-.1, .045, 0, -.19, .09, .04, .025, 4); }
function buildBurrow(b, W) {
  const x = W.burrow.x - .9, z = W.burrow.z - .9, y = groundAt(W, x, z);
  b.c(PAL.snow).lathe(x, y - .1, z, [[0, 0], [.85, 0], [.7, .3], [.4, .5], [0, .55]], 9, 1.1, 1);
  // the hole faces the camera (south-east)
  b.set({ ol: false }).at(x, y, z, PI * .75, () => { b.c(PAL.dark).face(-.2, .02, .2, .3, -.78, -1); }).set({ ol: true });
}
function buildSnowBall(b, r, withFace) {
  b.c(PAL.snow).ball(0, r, 0, r, 9, 5);
  if (withFace === 'mid') { b.c(PAL.coal).cbox(0, r * 1.15, -r * .96, .05, .05, .04).cbox(0, r * .8, -r * .99, .05, .05, .04); b.c(PAL.woodD).at(0, r * 1.2, 0, 0, () => { b.rbox(r + .18, .06, 0, .42, .04, .04, 0); b.rbox(-r - .18, .06, 0, .42, .04, .04, 0); }); }
  if (withFace === 'head') {
    b.c(PAL.coal).cbox(-.08, r * 1.15, -r * .93, .05, .05, .04).cbox(.08, r * 1.15, -r * .93, .05, .05, .04);
    b.c(PAL.carrot).spike(0, r * .98, -r * .85, 0, r * .95, -r - .2, .04, 5);
    b.c(PAL.red).cyl(0, r * 1.85, 0, r * .75, r * .7, .08, 7).c(PAL.dark).cyl(0, r * 1.9, 0, r * .55, r * .5, .25, 7);
  }
}
function buildSled(b, x, y, z, rot) {
  b.at(x, y, z, rot, () => {
    b.c(PAL.red).cbox(-.32, .06, 0, .06, .06, 1.3).cbox(.32, .06, 0, .06, .06, 1.3).cbox(-.32, .16, -.7, .06, .26, .06).cbox(.32, .16, -.7, .06, .26, .06);
    b.c(PAL.woodL).cbox(0, .24, 0, .78, .06, 1.2);
    b.c(PAL.woodD).cbox(-.25, .14, -.3, .05, .18, .05).cbox(.25, .14, -.3, .05, .18, .05).cbox(-.25, .14, .4, .05, .18, .05).cbox(.25, .14, .4, .05, .18, .05);
    b.c(PAL.snow).cbox(0, .28, .45, .72, .04, .3);
  });
}
function buildBox(b, s = 1) {   // the box of decorations: origin at its bottom
  b.c(PAL.red).cbox(0, .17 * s, 0, .5 * s, .34 * s, .4 * s);
  b.c(PAL.gold).cbox(0, .17 * s, 0, .08 * s, .355 * s, .41 * s).cbox(0, .17 * s, 0, .51 * s, .355 * s, .08 * s);
  b.c(PAL.gold).ball(-.06 * s, .38 * s, 0, .06 * s, 5, 3).ball(.06 * s, .38 * s, 0, .06 * s, 5, 3);
}
function buildLogBundle(b) {   // carried firewood: three logs across the pack
  for (const [y, z] of [[0, -.07], [0, .07], [.11, 0]]) b.c(PAL.logs).xcyl(0, y, z, .065, .26, 6);
  b.c(PAL.logEnd).cbox(-.262, 0, -.07, .01, .09, .09).cbox(.262, .11, 0, .01, .09, .09);
  b.c(PAL.woodD).cbox(0, .04, 0, .05, .22, .22);
}
function buildWoodpile(b, W) {
  const s = W.spots.woodpile, y = groundAt(W, s.x, s.z);
  b.at(s.x, y, s.z, PI * .75, () => {
    for (let row = 0; row < 3; row++) for (let k = 0; k < 5 - row; k++) b.c((k + row) & 1 ? PAL.logs : PAL.logsD).zcyl(-.52 + row * .13 + k * .26, .12 + row * .21, 0, .11, .45, 6);
    for (let row = 0; row < 3; row++) for (let k = 0; k < 5 - row; k++) b.c(PAL.logEnd).at(-.52 + row * .13 + k * .26, .12 + row * .21, -.455, 0, () => b.cbox(0, 0, 0, .16, .16, .01));
    b.c(PAL.snow).cbox(0, .72, 0, .55, .08, .8).cbox(-.2, .52, 0, .35, .06, .86).cbox(.3, .5, 0, .3, .06, .86);
    b.c(PAL.wood).cbox(-.75, .4, 0, .08, .8, .08).cbox(.75, .4, 0, .08, .8, .08);
  });
}
function buildShed(b, W) {
  const s = W.shed, y = groundAt(W, s.x, s.z);
  b.at(s.x, y, s.z, 0, () => {
    b.c(PAL.stoneD).cbox(0, -.05, 0, s.hx * 2 + .1, .3, s.hz * 2 + .1);
    for (let k = 0; k < 6; k++) b.c(k & 1 ? PAL.logsD : PAL.logs).box(-s.hx, .1 + k * .3, -s.hz, s.hx, .4 + k * .3, s.hz);
    b.c(PAL.woodD).box(.2, .1, s.hz, .95, 1.5, s.hz + .05).c(PAL.woodL).box(.25, .7, s.hz + .04, .9, .78, s.hz + .07);
    b.c(PAL.logsD).gable(s.hx, -s.hz, s.hz, 1.9, .8, 1).gable(-s.hx, -s.hz, s.hz, 1.9, .8, -1);
    b.c(PAL.roof).roof(-s.hx - .25, s.hx + .25, -s.hz - .35, s.hz + .35, 1.85, .85, .1);
    b.c(PAL.snow).roof(-s.hx - .22, s.hx + .22, -s.hz - .32, s.hz + .32, 1.95, .82, .12);
  });
}
// ---- the cabin. Its frame is the world's axes, centred on CABIN
const LOG_H = .34;
function logCourses(fn) { for (let k = 0, y = CABIN.floor; y < CABIN.eave - .01; k++, y += LOG_H) fn(k, y, Math.min(y + LOG_H, CABIN.eave)); }
function buildWindow(b, x, y, z, w, h, axis, dir) {
  // a pane with a cream frame and muntins; axis 'z' = on a wall facing ±z, 'x' = facing ±x
  const at = (fn) => b.at(x, y, z, axis === 'z' ? (dir > 0 ? PI : 0) : (dir > 0 ? -PI / 2 : PI / 2), fn);
  at(() => {
    b.set({ col: P('win'), mat: GRP.win, ol: false }).face(-w / 2, 0, w / 2, h, -.005, -1).set({ mat: 0, ol: true });
    b.c(PAL.cream).cbox(0, -.04, -.04, w + .16, .08, .12).cbox(0, h + .04, -.03, w + .16, .08, .1).cbox(-w / 2 - .04, h / 2, -.03, .08, h, .1).cbox(w / 2 + .04, h / 2, -.03, .08, h, .1);
    b.c(PAL.cream).cbox(0, h / 2, -.03, .05, h, .06).cbox(0, h / 2, -.03, w, .05, .06);
    b.c(PAL.snow).cbox(0, .02, -.1, w + .1, .06, .1);
  });
}
function buildCabinBack(b, W) {   // floor, the two back walls, the room
  const C = CABIN, cx = C.x, cz = C.z, hx = C.hx, hz = C.hz, t = C.wall / 2;
  b.at(cx, 0, cz, 0, () => {
    for (let k = 0; k < 13; k++) { const x0 = -hx + k * (2 * hx / 13); b.c(k & 1 ? PAL.plank : PAL.plankD).box(x0, C.floor - .06, -hz, x0 + 2 * hx / 13, C.floor, hz); }
    logCourses((k, y0, y1) => {
      const ext = k & 1 ? .0 : .32;
      b.c(k & 1 ? PAL.logs : PAL.logsD).box(-hx - t - ext, y0, -hz - t, hx + t + ext, y1, -hz + t);           // north
      b.c(k & 1 ? PAL.logsD : PAL.logs).box(-hx - t, y0, -hz + t, -hx + t, y1, hz + t + (k & 1 ? .32 : 0));    // west
      if (!(k & 1)) b.c(PAL.logEnd).box(-hx - t - .32, y0 + .03, -hz - t - .005, -hx - t - .02, y1 - .03, -hz + t + .005);
    });
    buildWindow(b, -1.6, 1.15, -hz + t + .02, 1.1, .85, 'z', 1);       // north wall, seen from inside
    buildWindow(b, -hx + t + .02, 1.15, .8, 1.0, .85, 'x', 1);         // west wall, from inside
  });
  // the fireplace
  const f = W.room.fire, fy = C.floor;
  b.at(f.x, fy, f.z - .2, 0, () => {
    b.c(PAL.stone).cbox(0, .75, 0, 2.0, 1.5, .8).c(PAL.stoneD).cbox(0, 1.95, -.1, 1.3, .9, .6).cbox(0, 2.6, -.1, 1.0, .5, .5);
    b.c(PAL.dark).cbox(0, .42, .2, .95, .7, .45);
    b.c(PAL.stoneD).cbox(0, .03, .55, 2.2, .06, .5);
    b.c(PAL.woodD).cbox(0, 1.55, .08, 2.3, .12, .7);
    b.c(PAL.logs).xcyl(-.12, .17, .38, .09, .32, 6).xcyl(.14, .17, .3, .09, .3, 6).c(PAL.logsD).at(0, .3, .34, .5, () => b.xcyl(0, 0, 0, .08, .3, 6));
    b.c(PAL.red).cbox(-.55, 1.25, .44, .18, .32, .1).cbox(-.5, 1.1, .44, .26, .12, .1).c(PAL.green).cbox(.55, 1.25, .44, .18, .32, .1).cbox(.6, 1.1, .44, .26, .12, .1);
    b.c(PAL.cream).cbox(-.55, 1.42, .44, .2, .06, .11).cbox(.55, 1.42, .44, .2, .06, .11);
    b.c(PAL.green).cbox(0, 1.66, .2, 1.6, .1, .14);
    for (let k = -3; k <= 3; k++) b.c(k & 1 ? PAL.red : PAL.gold).ball(k * .22, 1.66, .28, .045, 5, 3);
  });
  // rug, armchair, table, shelf, the little tree in its pot
  b.set({ ol: false }); const r = W.room.rug;
  b.c(PAL.rug).at(r.x, fy + .005, r.z, 0, () => b.flat(-1.3, -.85, 1.3, .85, 0)).c(PAL.rugB).at(r.x, fy + .01, r.z, 0, () => b.flat(-1.05, -.6, 1.05, .6, 0)).c(PAL.rug).at(r.x, fy + .015, r.z, 0, () => b.flat(-.85, -.42, .85, .42, 0));
  b.set({ ol: true });
  const ch = W.room.chair;
  b.at(ch.x, fy, ch.z, ch.face, () => {
    b.c(PAL.fabric).cbox(0, .3, 0, .8, .26, .7).c(PAL.fabricD).cbox(0, .7, .3, .8, .6, .16).cbox(-.36, .5, 0, .14, .3, .7).cbox(.36, .5, 0, .14, .3, .7);
    b.c(PAL.woodD).cbox(-.32, .08, -.28, .08, .16, .08).cbox(.32, .08, -.28, .08, .16, .08).cbox(-.32, .08, .28, .08, .16, .08).cbox(.32, .08, .28, .08, .16, .08);
    b.c(PAL.red).cbox(0, .5, .18, .4, .3, .1);
  });
  const tb = W.room.table;
  b.c(PAL.wood).cyl(tb.x, fy + .55, tb.z, .38, .38, .06, 8).cyl(tb.x, fy, tb.z, .06, .06, .56, 6).cyl(tb.x, fy, tb.z, .22, .1, .05, 6);
  b.c(PAL.cream).cyl(tb.x + .1, fy + .61, tb.z - .05, .06, .06, .11, 6).c(PAL.red).cyl(tb.x - .12, fy + .61, tb.z + .08, .05, .05, .16, 6);
  const sh = W.room.shelf;
  b.at(sh.x, fy, sh.z, 0, () => {
    b.c(PAL.woodD).box(0, 0, -.6, .35, 1.6, .6);
    for (const y of [.5, 1.05]) { b.c(PAL.woodL).box(.02, y, -.58, .38, y + .05, .58); let z = -.55; for (let k = 0; k < 6; k++) { const w = .08 + (k * 37 % 5) * .015, h = .3 + (k * 13 % 4) * .04; b.c([PAL.book1, PAL.book2, PAL.book3][k % 3]).box(.08, y + .05, z, .33, y + .05 + h, z + w); z += w + .02; } }
  });
  const tr = W.room.tree;
  b.c(PAL.pot).cyl(tr.x, fy, tr.z, .26, .32, .36, 7).c(PAL.woodD).cyl(tr.x, fy + .33, tr.z, .28, .28, .04, 7);
  b.c(PAL.trunk).cyl(tr.x, fy + .3, tr.z, .07, .06, .4, 5);
  for (let k = 0; k < 4; k++) { const f2 = k / 4, rr = .72 * (1 - f2 * .6); b.c(k & 1 ? PAL.pineD : PAL.pine).cyl(tr.x, fy + .55 + f2 * 1.35, tr.z, rr, 0, .85 - f2 * .15, 8, 'b', k * .6); }
}
// the baubles, garland bulbs and the star on the little tree: sorted bottom to top so they can appear in order
function buildTreeDeco(W) {
  const tr = W.room.tree, fy = CABIN.floor, items = [], rng = new RNG(9);
  for (let k = 0; k < 26; k++) {
    const f = rng.next() * .92, y = fy + .62 + f * 1.75, rr = .72 * (1 - f * .78) * .92 + .03, a = rng.next() * TAU;
    items.push({ y, x: tr.x + Math.sin(a) * rr, z: tr.z - Math.cos(a) * rr, kind: k % 3 === 0 ? 'bulb' : 'ball', col: k % 3 === 0 ? BULB_COLS[k % 5] : [PAL.red, PAL.gold, '#4a8ad8', PAL.cream][k % 4], band: Math.min(4, Math.floor(f * 5)) });
  }
  items.sort((a, b) => a.y - b.y);
  const b = new Builder(), marks = [];
  for (const it of items) {
    if (it.kind === 'ball') b.c(it.col).ball(it.x, it.y - .05, it.z, .065, 6, 3);
    else b.set({ col: hex(it.col), mat: GRP.bandIn + it.band }).ball(it.x, it.y - .04, it.z, .045, 5, 3).set({ mat: 0 });
    marks.push(b.count);
  }
  const top = fy + .55 + 1.35 + .7;
  b.set({ col: P('gold'), mat: GRP.starIn }); buildStar(b, tr.x, top + .12, tr.z, .2); b.set({ mat: 0 });
  marks.push(b.count);
  return { data: b.out(), marks, items, star: [tr.x, top + .12, tr.z] };
}
function buildStar(b, x, y, z, r) {
  // a chunky five-pointed star facing the camera (south-east), a little thick
  b.at(x, y, z, PI * .75, () => {
    const pts = []; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, rr = k & 1 ? r * .45 : r; pts.push([Math.sin(a) * rr, Math.cos(a) * rr]); }
    for (let k = 0; k < 10; k++) {
      const p = pts[k], q = pts[(k + 1) % 10];
      b.lquad([p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], 0], [p[0], p[1], 0]);
      b.tri(b.xf(q[0], q[1], -.05), b.xf(p[0], p[1], -.05), b.xf(0, 0, -.07));
      b.tri(b.xf(p[0], p[1], .05), b.xf(q[0], q[1], .05), b.xf(0, 0, .07));
      b.quad(b.xf(p[0], p[1], -.05), b.xf(q[0], q[1], -.05), b.xf(q[0], q[1], .05), b.xf(p[0], p[1], .05));
    }
  });
}
function buildFlames(b) {   // origin at the logs; drawn only when the fire burns
  b.set({ col: hex('#ff8a2a'), mat: GRP.fire, ol: false }).cyl(0, 0, 0, .3, 0, .62, 6, 'b').set({ col: hex('#ffd04a') }).cyl(-.12, 0, .06, .18, 0, .42, 5, 'b').cyl(.14, 0, .04, .16, 0, .36, 5, 'b').set({ mat: 0, ol: true });
}
function buildCabinFront(b, W) {   // the south and east walls: these lower when you are inside
  const C = CABIN, hx = C.hx, hz = C.hz, t = C.wall / 2, dl = C.doorX - C.doorW / 2, dr = C.doorX + C.doorW / 2, dTop = C.floor + C.doorH;
  b.at(C.x, 0, C.z, 0, () => {
    logCourses((k, y0, y1) => {
      const col = k & 1 ? PAL.logs : PAL.logsD, ext = k & 1 ? 0 : .32;
      if (y0 < dTop - .01) { b.c(col).box(-hx - t - ext, y0, hz - t, dl, y1, hz + t).box(dr, y0, hz - t, hx + t + ext, y1, hz + t); }
      else b.c(col).box(-hx - t - ext, y0, hz - t, hx + t + ext, y1, hz + t);                             // south
      b.c(k & 1 ? PAL.logsD : PAL.logs).box(hx - t, y0, -hz - t - (k & 1 ? .32 : 0), hx + t, y1, hz - t);    // east
      if (!(k & 1)) { b.c(PAL.logEnd).box(hx + t + .02, y0 + .03, hz - t - .005, hx + t + .32, y1 - .03, hz + t + .005).box(-hx - t - .32, y0 + .03, hz - t - .005, -hx - t - .02, y1 - .03, hz + t + .005); }
      else b.c(PAL.logEnd).box(hx - t - .005, y0 + .03, -hz - t - .32, hx + t + .005, y1 - .03, -hz - t - .02);
    });
    b.c(PAL.woodD).box(dl - .1, C.floor, hz + t, dl, dTop + .1, hz + t + .06).box(dr, C.floor, hz + t, dr + .1, dTop + .1, hz + t + .06).box(dl - .1, dTop, hz + t, dr + .1, dTop + .12, hz + t + .06);
    buildWindow(b, -1.65, 1.15, hz + t + .02, 1.1, .85, 'z', 1);
    buildWindow(b, hx + t + .02, 1.15, -.4, 1.1, .85, 'x', -1);
    // inside faces of the same windows
    buildWindow(b, -1.65, 1.15, hz - t - .02, 1.1, .85, 'z', -1);
    buildWindow(b, hx - t - .02, 1.15, -.4, 1.1, .85, 'x', 1);
  });
}
// the roof (and gables, icicles, the bulbs along the eaves): it dissolves when you are inside
function buildRoof(b, W, bulbs) {
  const C = CABIN, hx = C.hx, hz = C.hz, t = C.wall / 2, ov = .75, h = C.ridge - C.eave;
  b.at(C.x, 0, C.z, 0, () => {
    b.c(PAL.logsD).gable(hx + t, -hz - t, hz + t, C.eave, h * (hz + t) / (hz + ov) + .02, 1).gable(-hx - t, -hz - t, hz + t, C.eave, h * (hz + t) / (hz + ov) + .02, -1);
    b.c(PAL.roof).roof(-hx - .55, hx + .55, -hz - ov, hz + ov, C.eave - .05, h, .2);
    b.c(PAL.snow).roof(-hx - .5, hx + .5, -hz - ov + .08, hz + ov - .08, C.eave + .1, h - .04, .18);
  });
  // bulbs along the south eave and up the east gable's edges
  const pts = [];
  for (let k = 0; k < 14; k++) pts.push([C.x - hx - .4 + k * (2 * hx + .8) / 13, C.eave - .2, C.z + hz + ov + .02]);
  for (let k = 1; k <= 5; k++) { const f = k / 6; pts.push([C.x + hx + .56, C.eave - .1 + h * f, C.z + hz + ov - (hz + ov) * f]); }
  for (let k = 1; k <= 5; k++) { const f = 1 - k / 6; pts.push([C.x + hx + .56, C.eave - .1 + h * f, C.z - hz - ov + (hz + ov) * f]); }
  pts.forEach((p, i) => { b.set({ col: hex(BULB_COLS[i % 5]), mat: GRP.eaves + i }).ball(p[0], p[1], p[2], .07, 5, 3); bulbs.push({ p, col: BULB_COLS[i % 5], g: GRP.eaves + i }); });
  b.set({ mat: 0 });
  buildCabinIcicles(b);
}
function buildDoor(b) {   // hinge at the origin, door spans +x, facing +z (south)
  const C = CABIN, w = C.doorW - .04, h = C.doorH - .04;
  b.c(PAL.door).box(0, 0, -.04, w, h, .04);
  b.c('#8a2a30').box(.08, .15, .04, w - .08, .25, .06).box(.08, h - .3, .04, w - .08, h - .2, .06).box(.08, .25, .04, .18, h - .3, .06);
  b.c(PAL.gold).ball(w - .16, h * .48, .08, .05, 5, 3);
  // a wreath
  b.c(PAL.green).at(w / 2, h * .72, .08, 0, () => { for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; b.ball(Math.cos(a) * .2, Math.sin(a) * .2, 0, .08, 5, 3); } });
  b.c(PAL.red).ball(w / 2, h * .72 - .2, .14, .06, 5, 3);
}
function buildPorch(b, W) {
  const p = W.porch, C = CABIN;
  for (let k = 0; k < 9; k++) { const x0 = p.x0 + k * (p.x1 - p.x0) / 9; b.c(k & 1 ? PAL.plank : PAL.plankD).box(x0, p.y - .1, p.z0, x0 + (p.x1 - p.x0) / 9 - .02, p.y, p.z1); }
  b.c(PAL.woodD).box(p.x0, -.3, p.z0, p.x1, p.y - .1, p.z1);
  b.c(PAL.plankD).box(W.door.x - .8, -.2, p.z1 - .02, W.door.x + .8, .19, p.z1 + .42);   // the step, well clear of the drifted snow
  // the foundation all round
  b.c(PAL.stoneD).box(C.x - C.hx - .25, -.3, C.z - C.hz - .25, C.x + C.hx + .25, C.floor - .06, C.z + C.hz + .2);
  for (const x of [p.x0 + .15, p.x1 - .15]) {
    b.c(PAL.wood).cbox(x, p.y + .55, p.z1 - .15, .14, 1.1, .14);
    b.c(PAL.iron).cbox(x, p.y + 1.15, p.z1 - .15, .22, .05, .22).cbox(x, p.y + 1.47, p.z1 - .15, .2, .05, .2);
    b.set({ col: P('win'), mat: GRP.porch }).cbox(x, p.y + 1.31, p.z1 - .15, .16, .26, .16).set({ mat: 0 });
    b.c(PAL.snow).cbox(x, p.y + 1.52, p.z1 - .15, .22, .05, .22);
  }
}
function buildChimney(b) {
  const C = CABIN, x = C.x + .8, z = C.z - C.hz - .55;
  b.c(PAL.stone).cbox(x, C.ridge / 2 + .3, z, 1.1, C.ridge + .6, .8).c(PAL.stoneD).cbox(x, C.ridge + .65, z, 1.25, .2, .95);
  b.c(PAL.snow).cbox(x, C.ridge + .79, z, 1.15, .08, .85);
  return [x, C.ridge + .9, z];
}
function buildCabinIcicles(b) {
  const C = CABIN, rng = new RNG(5), ov = .75;
  for (let k = 0; k < 18; k++) { const x = C.x - C.hx - .35 + (k + .5) * (2 * C.hx + .7) / 18, l = .12 + rng.next() * .25, y = C.eave - .22; b.c('#dcefff').lathe(x, y - l, C.z + C.hz + ov - .05, [[0, 0], [.05, l]], 4); }
  for (let k = 0; k < 6; k++) { const z = C.z - C.hz + (k + .5) * (2 * C.hz) / 6, l = .1 + rng.next() * .2; b.c('#dcefff').lathe(C.x + C.hx + .56, C.eave - .2 - l + 0, z, [[0, 0], [.04, l]], 4); }
}
// ---- the traveler: parts drawn with their own matrices
function buildHeroBody(b) {
  b.c(PAL.red).lathe(0, 0, 0, [[0, .12], [.25, .12], [.29, .2], [.28, .36], [.24, .52], [.17, .62], [0, .64]], 8, 1, .92);
  b.c(PAL.cream).lathe(0, 0, 0, [[.255, .11], [.295, .19], [.25, .21]], 8, 1, .92);
  b.c(PAL.dark).cbox(0, .44, -.265, .05, .05, .03).cbox(0, .32, -.28, .05, .05, .03);
  b.c(PAL.green).lathe(0, 0, 0, [[0, .57], [.2, .57], [.215, .63], [.19, .69], [0, .69]], 8);
  b.c(PAL.wood).box(-.17, .2, .14, .17, .56, .34).c(PAL.woodD).box(-.18, .44, .2, .18, .58, .36).c(PAL.woodL).box(-.05, .3, .33, .05, .4, .36);
}
function buildHeroHead(b) {   // origin at the neck
  b.c(PAL.skin).ball(0, .19, 0, .2, 9, 5);
  b.c(PAL.dark).cbox(-.075, .21, -.185, .04, .055, .03).cbox(.075, .21, -.185, .04, .055, .03);
  b.c(PAL.cheek).cbox(-.12, .15, -.165, .06, .03, .03).cbox(.12, .15, -.165, .06, .03, .03);
  b.c(PAL.mustard).lathe(0, 0, 0, [[.215, .2], [.22, .27], [.19, .35], [.12, .4], [0, .42]], 9);
  b.c(PAL.cream).lathe(0, 0, 0, [[.21, .17], [.225, .19], [.225, .25], [.21, .26], [0, .26]], 9);
}
function buildHeroPom(b) { b.c(PAL.cream).ball(0, 0, 0, .075, 6, 4); }
function buildBoot(b) { b.c(PAL.boot).lathe(0, 0, -.02, [[0, 0], [.08, 0], [.085, .06], [.06, .11], [0, .12]], 6, 1, 1.35); }
function buildMitten(b) { b.c(PAL.mustard).ball(0, 0, 0, .065, 6, 3); }
function buildScarfTail(b) { b.c(PAL.green).box(-.05, -.26, -.02, .05, 0, .02).c(PAL.cream).box(-.052, -.2, -.022, .052, -.16, .022).c(PAL.green).box(-.06, -.3, -.025, .06, -.25, .025); }

// ---- the evening's extras: lanterns along the path, the bench, the snow drift, the seed crate, and the things you carry
function buildLantern(b, l, i) {
  const { x, y, z } = l;
  b.c(PAL.wood).cbox(x, y + .36, z, .09, .76, .09);
  b.c(PAL.iron).cbox(x, y + .74, z, .27, .04, .27).cbox(x, y + 1.0, z, .25, .04, .25).cyl(x, y + 1.02, z, .18, 0, .14, 4, 'b', PI / 4);
  b.set({ col: P('win'), mat: GRP.lant + i }).cbox(x, y + .87, z, .19, .23, .19).set({ mat: 0 });
  b.c(PAL.snow).cyl(x, y + 1.07, z, .11, 0, .08, 4, 'b', PI / 4);
}
function buildBench(b, B) {   // seat at local (0, .45, 0), facing local -z
  b.at(B.x, B.y, B.z, B.heading, () => {
    for (const x of [-.62, .62]) b.c(PAL.iron).cbox(x, .22, 0, .07, .44, .4).cbox(x, .62, .2, .07, .4, .07);
    for (let k = 0; k < 3; k++) b.c(k & 1 ? PAL.woodL : PAL.plank).cbox(0, .47, -.14 + k * .14, 1.55, .05, .12);
    b.c(PAL.wood).cbox(0, .66, .21, 1.55, .1, .05).cbox(0, .82, .21, 1.55, .1, .05);
    b.c(PAL.snow).cbox(0, .9, .21, 1.57, .05, .09).cbox(.45, .51, .05, .5, .04, .3);
  });
}
function buildDrift(b, d) {
  b.c(PAL.snow).lathe(d.x, d.y - .1, d.z, [[0, 0], [.75, 0], [.62, .26], [.32, .5], [0, .56]], 8);
  b.c(PAL.woodL).spike(d.x + .15, d.y + .35, d.z - .1, d.x + .32, d.y + 1.15, d.z - .28, .03, 4);
  b.c(PAL.red).at(d.x + .12, d.y + .32, d.z - .08, PI * .75, () => b.cbox(0, 0, 0, .24, .26, .04));
}
function buildCrate(b, c) {
  b.c(PAL.wood).cbox(c.x, c.y + .22, c.z, .5, .44, .44);
  b.c(PAL.woodD).cbox(c.x, c.y + .22, c.z, .52, .06, .46).cbox(c.x, c.y + .4, c.z, .52, .05, .46);
  b.c(PAL.snow).cbox(c.x - .08, c.y + .45, c.z + .05, .3, .03, .3);
}
function buildKettle(b) {   // origin at its base
  b.c(PAL.copper).lathe(0, 0, 0, [[0, 0], [.15, 0], [.17, .08], [.15, .18], [.09, .22], [0, .23]], 8);
  b.c(PAL.copperD).cyl(0, .22, 0, .07, .05, .03, 6).ball(0, .27, 0, .03, 5, 3);
  b.c(PAL.copper).spike(.12, .07, 0, .27, .17, 0, .03, 5);
  b.c(PAL.dark).cbox(-.1, .3, 0, .03, .1, .03).cbox(.1, .3, 0, .03, .1, .03).cbox(0, .35, 0, .23, .03, .03);
}
function buildMug(b) { b.c(PAL.red).cyl(0, 0, 0, .055, .05, .11, 7).c(PAL.cocoa).cyl(0, .1, 0, .045, .045, .012, 7).c(PAL.red).cbox(.07, .055, 0, .03, .06, .02); }
function buildTin(b) { b.c(PAL.tin).cyl(0, 0, 0, .075, .075, .12, 7).c(PAL.gold).cyl(0, .12, 0, .08, .08, .025, 7); }
// the hand-made ornaments: origin at their middle, about 0.25 m tall
function buildOrnament(b, k) {
  if (k === 'cone') { b.c(PAL.trunk).lathe(0, -.11, 0, [[0, 0], [.06, .03], [.075, .09], [.06, .16], [.03, .2], [0, .21]], 7); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.c('#d8dcec').ball(Math.sin(a) * .07, -.02 + (i % 3) * .05, Math.cos(a) * .07, .018, 4, 2); } b.c(PAL.red).cbox(0, .12, 0, .02, .05, .02); }
  if (k === 'cane') {   // a chunky one, so you can spot it from across the snow
    for (let i = 0; i < 5; i++) b.c(i & 1 ? PAL.red : '#f6f2ea').cyl(0, -.16 + i * .05, 0, .034, .034, .05, 6, i ? '' : 'b');
    const hk = [[0, .09], [.015, .13], [.05, .155], [.09, .145], [.11, .11], [.11, .08]]; for (let i = 0; i + 1 < hk.length; i++) b.c(i & 1 ? '#f6f2ea' : PAL.red).ball(hk[i][0], hk[i][1], 0, .036, 6, 3);
    b.c(PAL.red).ball(.11, .075, 0, .036, 6, 3); }
  if (k === 'bow') { b.c(PAL.red).ball(-.07, .03, 0, .06, 6, 3, .6).ball(.07, .03, 0, .06, 6, 3, .6).ball(0, .03, 0, .035, 5, 3).spike(-.01, .01, 0, -.06, -.1, .01, .018, 4).spike(.01, .01, 0, .06, -.1, .01, .018, 4); }
  if (k === 'holly') { for (const [a, l] of [[-.6, .13], [.6, .13], [PI, .11]]) b.c(PAL.leaf).at(0, 0, 0, 0, () => b.spike(0, 0, 0, Math.sin(a) * l, -Math.cos(a) * l * .3 - .02, Math.cos(a) * .04, .035, 4)); b.c(PAL.red).ball(-.03, .03, 0, .028, 5, 3).ball(.03, .03, .01, .028, 5, 3).ball(0, .06, -.01, .028, 5, 3); }
  if (k === 'bauble') { b.c(PAL.glass).ball(0, 0, 0, .1, 8, 5); b.c(PAL.gold).cyl(0, .085, 0, .03, .03, .04, 6); b.c('#dfeaff').ball(-.04, .04, -.06, .022, 4, 2); }
}
// a little bird (blue tit or sparrow): origin at its feet, facing -z
function buildBird(b, body, head, belly) {
  b.c(body).ball(0, .08, .01, .065, 6, 4).c(head).ball(0, .15, -.03, .048, 6, 3);
  b.c(belly).ball(0, .075, -.03, .05, 6, 3, .9);
  if (head === PAL.titHead) b.c('#ffffff').cbox(0, .14, -.05, .085, .03, .03);
  b.c(PAL.beak).spike(0, .145, -.07, 0, .14, -.11, .014, 4);
  b.c(PAL.dark).cbox(-.03, .16, -.06, .015, .015, .015).cbox(.03, .16, -.06, .015, .015, .015);
  b.c(body).cbox(0, .1, .08, .04, .02, .09);
}
// the snow angel's imprint, as ground decals (pos3 birth1 alpha1) round where you lay: feet at (x, z), head along heading + PI
function angelDecal(W, x, z, h, t) {
  const out = [], c = Math.cos(h), s = Math.sin(h);
  const P = (u, v) => { const wx = x + c * u - s * v, wz = z + s * u + c * v; return [wx, groundAt(W, wx, wz) + .02, wz]; };   // u across, v back along the body
  const tri = (a, b2, d, al) => { for (const q of [a, d, b2]) out.push(q[0], q[1], q[2], t, al); };
  const fan = (cu, cv, r0, r1, a0, a1, n, al, sx = 1) => { for (let k = 0; k < n; k++) { const A = a0 + (a1 - a0) * k / n, B = a0 + (a1 - a0) * (k + 1) / n; tri(P(cu, cv), P(cu + Math.cos(A) * r1 * sx, cv + Math.sin(A) * r1), P(cu + Math.cos(B) * r1 * sx, cv + Math.sin(B) * r1), al); } };
  fan(0, .62, 0, .2, 0, TAU, 10, .75);                        // the head
  fan(0, .32, 0, .3, 0, TAU, 12, .7, .8);                     // the body
  fan(0, .45, 0, .75, -.5, 1.4, 8, .5); fan(0, .45, 0, .75, PI - 1.4, PI + .5, 8, .5);   // the wings, swept
  fan(0, .05, 0, .42, -2.3, -.85, 6, .5);                    // the legs' skirt
  return out;
}
