// =====================================================================================
//  Models, all from boxes, cylinders and cones. Each builder writes into a Builder at the
//  current local frame (facing north, -z). Emissive groups (GRP) are lit by uniforms.
// =====================================================================================
const GRP = { none: 0, always: 1, windows: 2, head: 3, tail: 4, reverse: 5, lamps: 6, workshop: 7, band0: 8, star: 16, twinkle: 17, door: 18, dim: 19, beacon: 20 };
const BANDS = 8;
const C = {
  red: hex('#c8262b'), cream: hex('#f2e6c8'), dark: hex('#2a2a30'), black: hex('#18181c'), gold: hex('#e8b84a'), pine: hex('#d8f0e0'),
  snow: hex('#ffffff'), wood: hex('#8a5a3a'), santa: hex('#d42a2a'), green: hex('#2f7a4a'), white: [1, 1, 1],
};
// ---- the van: origin on the ground between the axles; 4.6 m long, 2 m wide
const WHEELS = [[-.98, .42, -1.45], [.98, .42, -1.45], [-.98, .42, 1.45], [.98, .42, 1.45]];   // FL FR RL RR
function buildVan(b) {
  b.set({ tile: T.paint, col: C.red, emis: 0 });
  b.box(-1, .5, -2.3, 1, 1.25, 2.3);                                    // lower body
  b.with({ col: C.cream }, () => b.box(-.98, 1.25, -.62, .98, 2.32, 2.28));   // cargo box
  b.with({ col: C.red }, () => b.box(-.99, 1.55, -.6, .99, 1.72, 2.29, 'py ny'));   // a red band round the box
  b.box(-.97, 1.25, -1.38, .97, 1.5, -.62, 'pz');                        // cab sides below the glass
  b.box(-.98, 1.25, -2.3, .98, 1.42, -1.38, 'pz ny');                    // bonnet
  // cab glass: sides, sloped windscreen and roof
  b.with({ tile: T.glass, col: C.white }, () => {
    b.lquad([-.96, 1.5, -1.3], [-.96, 1.5, -.62], [-.96, 2.14, -.62], [-.96, 2.14, -1.0]);
    b.lquad([.96, 1.5, -.62], [.96, 1.5, -1.3], [.96, 2.14, -1.0], [.96, 2.14, -.62]);
    b.lquad([.96, 1.42, -1.38], [-.96, 1.42, -1.38], [-.92, 2.14, -1.0], [.92, 2.14, -1.0]);
  });
  b.with({ col: C.red }, () => b.lquad([-.92, 2.14, -1.0], [-.92, 2.14, -.62], [.92, 2.14, -.62], [.92, 2.14, -1.0]));   // cab roof
  b.with({ col: C.cream }, () => b.lquad([.97, 2.14, -.62], [-.97, 2.14, -.62], [-.97, 2.32, -.62], [.97, 2.32, -.62]));
  // front: grille, headlamps, bumper
  b.with({ tile: T.grille, col: C.white }, () => b.face(-.55, .62, .55, 1.15, -2.31));
  b.with({ tile: T.head, col: C.white, emis: GRP.head }, () => { b.face(-.95, .8, -.62, 1.12, -2.31); b.face(.62, .8, .95, 1.12, -2.31); });
  b.with({ tile: T.metal, col: [.5, .5, .55] }, () => { b.box(-1.05, .42, -2.45, 1.05, .66, -2.25); b.box(-1.05, .42, 2.25, 1.05, .66, 2.45); });
  // back: doors seam, tail and reversing lights
  b.with({ tile: T.flat, col: C.dark }, () => b.face(-.02, 1.3, .02, 2.2, 2.29, 1));
  b.at(0, 0, 0, PI, () => {
    b.with({ tile: T.tail, col: C.white, emis: GRP.tail }, () => { b.face(-.95, .78, -.7, 1.18, -2.31); b.face(.7, .78, .95, 1.18, -2.31); });
    b.with({ tile: T.lamp, col: C.white, emis: GRP.reverse }, () => { b.face(-.66, .82, -.5, .98, -2.31); });
    b.with({ tile: T.glass, col: C.white }, () => { b.face(-.85, 1.75, -.1, 2.15, -2.29); b.face(.1, 1.75, .85, 2.15, -2.29); });
  });
  // a gold star on each side of the box
  b.with({ tile: T.star, col: C.white }, () => {
    const star = (x, s) => { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, a1 = a + TAU / 10, a2 = a - TAU / 10, P = (ang, r) => [x, 1.92 + Math.cos(ang) * r, .9 + Math.sin(ang) * r * s];
      const p0 = P(a, .32), p1 = P(a1, .13), p2 = P(a2, .13), c = [x, 1.92, .9];
      if (s > 0) { b.tri(b.xf(...c), b.xf(...p0), b.xf(...p1), [0, 0], [1, 0], [1, 1]); b.tri(b.xf(...c), b.xf(...p2), b.xf(...p0), [0, 0], [1, 0], [1, 1]); }
      else { b.tri(b.xf(...c), b.xf(...p1), b.xf(...p0), [0, 0], [1, 0], [1, 1]); b.tri(b.xf(...c), b.xf(...p0), b.xf(...p2), [0, 0], [1, 0], [1, 1]); } } };
    star(.995, -1); star(-.995, 1);
  });
  // wheel arches, mirrors with a bell, the roof rack, a candy-cane aerial
  b.with({ tile: T.flat, col: C.black }, () => { for (const [x, , z] of WHEELS) b.box(x - .17 * Math.sign(x), .78, z - .55, x + .06 * Math.sign(x), .92, z + .55, 'ny'); });
  b.with({ tile: T.metal, col: [.35, .35, .4] }, () => { b.box(-1.18, 1.55, -1.25, -.98, 1.8, -1.12); b.box(.98, 1.55, -1.25, 1.18, 1.8, -1.12);
    b.box(-.9, 2.32, -.4, -.8, 2.46, 2.1); b.box(.8, 2.32, -.4, .9, 2.46, 2.1); b.box(-.9, 2.32, -.42, .9, 2.48, -.32); b.box(-.9, 2.32, 2.0, .9, 2.48, 2.1); });
  b.with({ tile: T.star, col: C.white }, () => { b.cyl(-1.08, 1.36, -1.18, .09, .03, .18, 5); b.cyl(1.08, 1.36, -1.18, .09, .03, .18, 5); });
  b.with({ tile: T.candy, col: C.white, uv: 4 }, () => b.cyl(.8, 2.32, 2.0, .035, .035, .9, 4));
  return b;
}
function buildWheel(b) {
  b.set({ tile: T.tire, col: C.white, emis: 0 });
  b.xcyl(0, 0, 0, .42, .15, 10, T.hub);
  return b;
}
// eight bundles of letters tied with ribbon, in the order they fill the rack (two by four); returns vertex ranges
const BUNDLE_SLOTS = [[-.42, 1.7], [.42, 1.7], [-.42, 1.12], [.42, 1.12], [-.42, .54], [.42, .54], [-.42, -.04], [.42, -.04]];
function buildBundles(b) {
  const ranges = [];
  for (const [x, z] of BUNDLE_SLOTS) {
    const s = b.count;
    b.with({ tile: T.envelope, col: C.white }, () => { b.box(x - .32, 2.4, z - .28, x + .32, 2.62, z + .28, 'ny', true); b.box(x - .27, 2.62, z - .24, x + .25, 2.74, z + .22, 'ny', true); });
    b.with({ tile: T.ribbon, col: C.white }, () => { b.box(x - .335, 2.4, z - .05, x + .335, 2.765, z + .05, 'ny'); b.box(x - .05, 2.4, z - .295, x + .05, 2.765, z + .295, 'ny'); b.cyl(x, 2.76, z, .1, .02, .1, 4); });
    ranges.push([s, b.count - s]);
  }
  return ranges;
}
function buildEnvelope(b) { b.set({ tile: T.envelope, col: C.white, emis: GRP.dim }); b.box(-.3, -.04, -.2, .3, .04, .2, '', true); return b; }
// ---- houses: painted planks, a snowy gable roof, chimney, lit windows, a door with a porch light
function buildHouse(b, h) {
  const r = new RNG(h.seed), w = h.w, d = h.d, wall = h.wall, col = hex(h.col), rh = 2 + d * .2, lit = h.pickup || h.lights;
  b.at(h.x, h.y, h.z, h.ang, () => {
    b.set({ tile: T.stone, col: [.8, .82, .9], emis: 0 }); b.box(-w / 2 - .1, -2.5, -d / 2 - .1, w / 2 + .1, .4, d / 2 + .1, 'py ny');
    b.set({ tile: T.plank, col }); b.box(-w / 2, .4, -d / 2, w / 2, wall, d / 2, 'py ny');
    // gable ends painted, roof snowy with a dark fascia
    b.with({ tile: T.plank, col }, () => { const a = [-w / 2, wall, -d / 2], c = [-w / 2, wall + rh, 0], e = [-w / 2, wall, d / 2]; b.tri(b.xf(...a), b.xf(...e), b.xf(...c), [0, 1], [d, 1], [d / 2, 0]); const a2 = [w / 2, wall, d / 2], e2 = [w / 2, wall, -d / 2], c2 = [w / 2, wall + rh, 0]; b.tri(b.xf(...a2), b.xf(...e2), b.xf(...c2), [0, 1], [d, 1], [d / 2, 0]); });
    b.with({ tile: T.cap, col: C.snow }, () => b.roof(-w / 2 - .45, w / 2 + .45, -d / 2 - .6, d / 2 + .6, wall - .25, rh + .25));
    b.with({ tile: T.flat, col: hex(h.roof) }, () => { b.box(-w / 2 - .45, wall - .45, -d / 2 - .62, w / 2 + .45, wall - .25, -d / 2 - .5); b.box(-w / 2 - .45, wall - .45, d / 2 + .5, w / 2 + .45, wall - .25, d / 2 + .62); });
    // chimney
    const cx = (r.next() - .5) * w * .5;
    b.with({ tile: T.brick, col: C.white }, () => b.box(cx - .4, wall + rh * .4, .6, cx + .4, wall + rh + 1, 1.4, 'ny'));
    b.with({ tile: T.cap, col: C.snow }, () => b.box(cx - .48, wall + rh + 1, .52, cx + .48, wall + rh + 1.2, 1.48));
    // windows: front two and the door between, sides one, back two
    const win = (x, y, z, ry, on) => b.at(x, y, z, ry, () => {
      b.with({ tile: on ? T.window : T.glass, col: C.white, emis: on ? GRP.windows : 0 }, () => b.face(-.55, -.6, .55, .6, -.03));
      b.with({ tile: T.cap, col: C.snow }, () => b.box(-.7, -.78, -.28, .7, -.62, 0));
      b.with({ tile: T.flat, col: hex('#3a2a24') }, () => b.box(-.68, -.66, -.18, .68, -.6, 0));
    });
    const wy = wall * .52 + .3;
    win(-w / 2 + 1.4, wy, -d / 2, 0, lit || r.next() < .5); win(w / 2 - 1.4, wy, -d / 2, 0, lit || r.next() < .5);
    win(-w / 2, wy, 0, -PI / 2, r.next() < .6); win(w / 2, wy, 0, PI / 2, r.next() < .6);
    win(-w / 2 + 1.4, wy, d / 2, PI, r.next() < .4); win(w / 2 - 1.4, wy, d / 2, PI, r.next() < .4);
    b.with({ tile: T.door, col: C.white }, () => b.face(-.55, .4, .55, 2.4, -d / 2 - .03));
    b.with({ tile: T.lamp, col: C.white, emis: GRP.lamps }, () => b.box(-.12, 2.55, -d / 2 - .3, .12, 2.85, -d / 2));
    // a wreath on the door
    b.with({ tile: T.needles, col: [1.2, 1.4, 1.2] }, () => b.at(0, 1.85, -d / 2 - .06, 0, () => { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; b.cbox(Math.sin(a) * .22, Math.cos(a) * .22, 0, .14, .14, .08); } }));
    b.with({ tile: T.ribbon, col: C.white }, () => b.cbox(0, 1.6, -d / 2 - .08, .1, .12, .06));
    // a step and a little snowdrift at the door
    b.with({ tile: T.cap, col: C.snow }, () => b.box(-.9, -.2, -d / 2 - 1, .9, .42, -d / 2));
  });
  return { porch: [h.x + Math.sin(h.ang) * (d / 2 + .6), h.y + 2.7, h.z - Math.cos(h.ang) * (d / 2 + .6)], lit };
}
// ---- a snowy pine: a trunk and three tiers, each with a thick white cap
function buildPine(b, x, y, z, s, seed) {
  const seg = 6, a0 = seed * TAU;
  b.set({ tile: T.bark, col: C.white, emis: 0 }); b.cyl(x, y - .3, z, .24 * s, .18 * s, 1.4 * s, 5, '', a0);
  const tiers = [[1.0, 2.0, 2.5], [2.2, 1.55, 2.3], [3.4, 1.05, 2.2]];
  for (const [ty, r, h] of tiers) {
    b.with({ tile: T.needles, col: [1, 1, 1] }, () => b.cyl(x, y + ty * s, z, r * s, 0, h * s, seg, 'b', a0));
    b.with({ tile: T.cap, col: C.snow }, () => b.cyl(x, y + (ty + h * .42) * s, z, r * .62 * s, 0, h * .6 * s, seg, '', a0 + .1));
  }
}
function buildLamp(b, x, y, z, face) {
  b.at(x, y, z, face, () => {
    b.set({ tile: T.metal, col: [.3, .3, .36], emis: 0 }); b.cyl(0, -.3, 0, .12, .08, 4.6, 5, '');
    b.box(-.05, 4.2, -.05, .05, 4.3, .9);
    b.with({ tile: T.lamp, col: C.white, emis: GRP.lamps }, () => b.box(-.22, 3.75, .7, .22, 4.15, 1.1));
    b.with({ tile: T.cap, col: C.snow }, () => b.box(-.28, 4.15, .64, .28, 4.3, 1.16));
    b.with({ tile: T.ribbon, col: C.white }, () => b.box(-.15, 3.2, -.15, .15, 3.45, .15));   // a red bow on the post
  });
  return [x - Math.sin(face) * .9, y + 3.9, z + Math.cos(face) * .9];   // the head hangs over the road (local +z)
}
// low-poly sphere (as stacked frustums)
function lsphere(b, x, y, z, r, seg = 6) {
  const rings = [-.95, -.6, 0, .6, .95];
  for (let i = 0; i < rings.length - 1; i++) { const y0 = rings[i], y1 = rings[i + 1], r0 = Math.sqrt(1 - y0 * y0), r1 = Math.sqrt(1 - y1 * y1); b.cyl(x, y + y0 * r, z, r0 * r, r1 * r, (y1 - y0) * r, seg, i === 0 ? 'b' : i === rings.length - 2 ? 't' : ''); }
}
function buildSnowman(b) {
  b.set({ tile: T.cap, col: C.snow, emis: 0 });
  lsphere(b, 0, .55, 0, .6); lsphere(b, 0, 1.38, 0, .43); lsphere(b, 0, 2.0, 0, .3);
  b.with({ tile: T.flat, col: hex('#ff8a2a') }, () => b.cbox(0, 2.02, -.4, .08, .08, .26));
  b.with({ tile: T.flat, col: C.black }, () => { b.cbox(-.1, 2.1, -.27, .06, .06, .04); b.cbox(.1, 2.1, -.27, .06, .06, .04); b.cyl(0, 2.22, 0, .3, .3, .06, 6); b.cyl(0, 2.26, 0, .2, .2, .35, 6); for (const yy of [1.25, 1.45]) b.cbox(0, yy, -.42, .07, .07, .05); });
  b.with({ tile: T.knit, col: C.santa }, () => { b.cyl(0, 1.72, 0, .34, .32, .14, 6); b.box(.12, 1.25, -.38, .3, 1.75, -.3); });
  b.with({ tile: T.bark, col: C.white }, () => { b.box(.35, 1.45, -.03, 1.0, 1.52, .03); b.box(-1.0, 1.45, -.03, -.35, 1.52, .03); });
  return b;
}
// ---- people: a child and Santa; arms are separate meshes so they can wave (pivot at the shoulder)
function buildKid(b, col) {
  const c = hex(col);
  b.set({ tile: T.flat, col: hex('#2a3048'), emis: 0 }); b.box(-.17, 0, -.1, -.03, .42, .1); b.box(.03, 0, -.1, .17, .42, .1);
  b.with({ tile: T.felt, col: c }, () => b.box(-.24, .4, -.14, .24, .92, .14));
  b.with({ tile: T.skin, col: C.white }, () => b.box(-.15, .94, -.14, .15, 1.22, .14));
  b.with({ tile: T.flat, col: C.black }, () => { b.cbox(-.06, 1.1, -.145, .04, .05, .01); b.cbox(.06, 1.1, -.145, .04, .05, .01); });
  b.with({ tile: T.knit, col: [1, 1, 1] }, () => { b.cyl(0, 1.16, 0, .19, .03, .34, 6); lsphere(b, 0, 1.52, 0, .08, 5); });
  b.with({ tile: T.knit, col: c }, () => b.box(-.2, .88, -.16, .2, .98, .16));
  b.with({ tile: T.felt, col: c }, () => b.box(-.33, .58, -.07, -.24, .9, .07));   // the still arm
  return b;
}
function buildKidArm(b, col) { b.set({ tile: T.felt, col: hex(col), emis: 0 }); b.box(-.05, -.36, -.07, .05, 0, .07); b.with({ tile: T.knit, col: C.santa }, () => b.box(-.06, -.46, -.07, .06, -.35, .07)); return b; }
function buildSanta(b) {
  b.set({ tile: T.flat, col: C.black, emis: 0 }); b.box(-.32, 0, -.22, -.06, .25, .2); b.box(.06, 0, -.22, .32, .25, .2);
  b.with({ tile: T.felt, col: C.santa }, () => { b.box(-.28, .25, -.18, -.04, .7, .16); b.box(.04, .25, -.18, .28, .7, .16); b.cyl(0, .68, 0, .48, .4, .82, 8, 'b'); b.cyl(0, 1.5, 0, .4, .28, .22, 8, 't'); });
  b.with({ tile: T.fur, col: C.white }, () => { b.cyl(0, .64, 0, .5, .5, .12, 8, 'b'); b.box(-.06, .74, -.49, .06, 1.5, -.38); });
  b.with({ tile: T.flat, col: C.black }, () => b.cyl(0, 1.0, 0, .47, .45, .13, 8, ''));
  b.with({ tile: T.star, col: C.white }, () => b.cbox(0, 1.065, -.47, .16, .12, .04));
  b.with({ tile: T.skin, col: C.white }, () => b.box(-.2, 1.7, -.2, .2, 2.08, .2));
  b.with({ tile: T.fur, col: C.white }, () => { b.box(-.22, 1.42, -.26, .22, 1.84, -.12); b.box(-.23, 1.75, -.21, .23, 2.0, .12, 'pz'); b.box(-.16, 1.86, -.25, .16, 1.92, -.2); });
  b.with({ tile: T.flat, col: C.black }, () => { b.cbox(-.08, 1.97, -.205, .05, .05, .01); b.cbox(.08, 1.97, -.205, .05, .05, .01); });
  b.with({ tile: T.skin, col: [1, .8, .8] }, () => b.cbox(0, 1.9, -.23, .08, .07, .06));
  b.with({ tile: T.felt, col: C.santa }, () => b.at(0, 2.12, 0, 0, () => { b.cyl(0, 0, 0, .25, .02, .55, 6, 'b'); }));
  b.with({ tile: T.fur, col: C.white }, () => { b.cyl(0, 2.04, 0, .27, .27, .12, 8); lsphere(b, .02, 2.68, .05, .09, 5); });
  return b;
}
function buildSantaArm(b) { b.set({ tile: T.felt, col: C.santa, emis: 0 }); b.box(-.1, -.6, -.1, .1, 0, .1); b.with({ tile: T.fur, col: C.white }, () => b.box(-.12, -.68, -.12, .12, -.56, .12)); b.with({ tile: T.flat, col: C.black }, () => b.box(-.09, -.82, -.09, .09, -.68, .09)); return b; }
// ---- the workshop: a long log hall with a steep snowy roof, rows of arched windows, a big door
function buildWorkshop(b, ws) {
  const y = ws.y, z0 = ws.door, w = 17;
  b.at(ws.x, y, z0, PI, () => {   // turned round: the hall runs north from its door, which faces the yard
    b.set({ tile: T.stone, col: [.8, .82, .9], emis: 0 }); b.box(-w - .2, -3, 0, w + .2, .8, 24.4, 'py ny');
    b.set({ tile: T.logs, col: C.white }); b.box(-w, .8, .2, w, 9, 24, 'py ny');
    b.with({ tile: T.logs, col: C.white }, () => { const tri = (x, flip) => { const a = [x, 9, flip ? 24 : .2], c = [x, 17, 12.1], e = [x, 9, flip ? .2 : 24]; b.tri(b.xf(...a), b.xf(...e), b.xf(...c), [0, 8], [24, 8], [12, 0]); }; tri(-w, false); tri(w, true); });
    b.with({ tile: T.cap, col: C.snow }, () => b.roof(-w - 1, w + 1, -1.2, 25.4, 8.4, 8.8));
    b.with({ tile: T.flat, col: hex('#4a2a22') }, () => { b.box(-w - 1, 7.95, -1.3, w + 1, 8.45, -1.1); b.box(-w - 1, 7.95, 25.3, w + 1, 8.45, 25.5); });
    // chimneys
    for (const cx of [-9, 10]) { b.with({ tile: T.stone, col: [.85, .85, .9] }, () => b.box(cx - .9, 12, 6, cx + .9, 19, 8, 'ny')); b.with({ tile: T.cap, col: C.snow }, () => b.box(cx - 1.05, 19, 5.85, cx + 1.05, 19.35, 8.15)); }
    // the big door, its frame and a lamp over it
    b.with({ tile: T.door, col: [1.1, .9, .8], emis: GRP.door }, () => b.face(-2.4, .8, 2.4, 6, -.03, -1, 2, 1));
    b.with({ tile: T.candy, col: C.white, uv: 2 }, () => { b.box(-2.9, .8, -.4, -2.4, 6.4, .2); b.box(2.4, .8, -.4, 2.9, 6.4, .2); b.box(-2.9, 6, -.4, 2.9, 6.6, .2); });
    b.with({ tile: T.flat, col: hex('#6a3a24') }, () => b.box(-5.5, 6.9, -.5, 5.5, 8.2, .2));        // the sign board
    b.with({ tile: T.star, col: C.white, emis: GRP.workshop }, () => { for (let k = -4; k <= 4; k++) b.cbox(k * 1.15, 7.55, -.55, .5, .5, .08); });
    // rows of arched windows
    for (const row of [3.2, 6.9]) for (let k = 0; k < 12; k++) {
      const x = -w + 1.6 + k * 2.85; if (Math.abs(x) < 3.8 && row < 5) continue; if (Math.abs(x) < 6 && row > 5) continue;
      b.with({ tile: T.bigWindow, col: C.white, emis: GRP.workshop }, () => b.face(x - .8, row - 1.4, x + .8, row + 1.1, -.03));
      b.with({ tile: T.cap, col: C.snow }, () => b.box(x - .95, row - 1.6, -.3, x + .95, row - 1.4, 0));
    }
    for (const side of [-1, 1]) for (let k = 0; k < 5; k++) { const z = 3 + k * 4.4; b.at(side * w, 5, z, side * PI / 2, () => b.with({ tile: T.bigWindow, col: C.white, emis: GRP.workshop }, () => b.face(-.8, -1.4, .8, 1.1, -.03))); }
    // garlands of lights along the eaves
    b.with({ tile: T.lights, col: C.white, emis: GRP.workshop }, () => { for (let k = 0; k <= 40; k++) { const x = -w + k * w / 20, sag = Math.sin((k % 4) / 4 * PI) * .35; b.cbox(x, 8.1 - sag, -1.15, .18, .18, .18); } });
    // gift piles by the door
    for (const [gx, gz, s, col] of [[-4.2, -1.6, 1, '#3a8a4a'], [-3.4, -2.6, .7, '#2a5aa8'], [4, -1.8, .9, '#c8a030'], [4.8, -2.8, .6, '#a82a8a']]) b.with({ tile: T.wrap, col: hex(col) }, () => b.cbox(gx, s / 2, gz, s, s, s, '', true));
  });
  // candy-cane posts marking the drop-off
  const [zx, zz] = ws.zone;
  for (const a of [-1, 1]) for (const dz of [-6, 2]) b.with({ tile: T.candy, col: C.white, uv: 3 }, () => { b.cyl(zx + a * 8.5, y, zz + dz, .18, .18, 2.6, 6); b.at(zx + a * 8.5, y + 2.6, zz + dz, 0, () => b.box(-.18 * a, 0, -.18, .5 * a + .18 * a, .3, .18)); });
}
// the giant tree: seven tiers, light bulbs by band (lit from the bottom up), a star
function buildBigTree(b, x, y, z) {
  const bulbs = [], tiers = 7, rng = new RNG(77);
  b.set({ tile: T.bark, col: C.white, emis: 0 }); b.cyl(x, y - .5, z, .9, .6, 4, 6);
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), ty = 2.2 + i * 2.75, r = lerp(7.2, 1.4, t), h = 4.6;
    b.with({ tile: T.needles, col: [1, 1, 1] }, () => b.cyl(x, y + ty, z, r, 0, h, 8, 'b', i * .4));
    b.with({ tile: T.cap, col: C.snow }, () => b.cyl(x, y + ty + h * .45, z, r * .58, 0, h * .58, 8, '', i * .4 + .2));
    // bulbs round the rim of this tier
    const n = Math.round(8 + r * 3);
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU + i * .3, rr = r * (.82 + .12 * rng.next()), yy = y + ty + .4 + rng.next() * 1.2 - (rr - r * .82) * .5;
      const by = yy - .2, bx = x + Math.sin(a) * rr * (1 - (by - y - ty) / h), bz = z - Math.cos(a) * rr * (1 - (by - y - ty) / h);
      const col = [hex('#ff3a3a'), hex('#ffd24a'), hex('#4aff7a'), hex('#4a9aff'), hex('#ff8af0')][(k + i) % 5];
      const band = Math.min(BANDS - 1, Math.floor(((by - y) / 21) * BANDS));
      bulbs.push({ x: bx, y: by, z: bz, col, band });
      b.with({ tile: T.lights, col, emis: GRP.band0 + band }, () => b.cbox(bx, by, bz, .32, .32, .32));
    }
  }
  // the star
  const sy = y + 2.2 + 6 * 2.75 + 4.6 + .6;
  b.with({ tile: T.star, col: C.white, emis: GRP.star }, () => b.at(x, sy, z, 0, () => {
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, P = (ang, r, d) => [Math.sin(ang) * r, Math.cos(ang) * r, d];
      for (const d of [-.25, .25]) { const p0 = P(a, 1.3, 0), p1 = P(a + TAU / 10, .5, 0), p2 = P(a - TAU / 10, .5, 0), c = [0, 0, d];
        if (d < 0) { b.tri(b.xf(...c), b.xf(...p1), b.xf(...p0), [0, 0], [1, 0], [1, 1]); b.tri(b.xf(...c), b.xf(...p0), b.xf(...p2), [0, 0], [1, 0], [1, 1]); }
        else { b.tri(b.xf(...c), b.xf(...p0), b.xf(...p1), [0, 0], [1, 0], [1, 1]); b.tri(b.xf(...c), b.xf(...p2), b.xf(...p0), [0, 0], [1, 0], [1, 1]); } } }
  }));
  return { bulbs, star: [x, sy, z] };
}
// a ring of far peaks, only ever seen as silhouettes through the fog
function buildPeaks(b) {
  const rng = new RNG(5);
  b.set({ tile: T.cap, col: [.75, .8, .95], emis: 0 });
  for (let k = 0; k < 46; k++) {
    const a = k / 46 * TAU + rng.next() * .1, R = 470 + rng.next() * 90, x = 20 + Math.sin(a) * R, z = -160 - Math.cos(a) * R * .95, h = 90 + rng.next() * 120 + (Math.cos(a) > .5 ? 60 : 0);
    b.cyl(x, -10, z, 80 + rng.next() * 50, 0, h, 5, '', rng.next());
  }
}
