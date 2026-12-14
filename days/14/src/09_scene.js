// =====================================================================================
//  Scene assembly: the merged static mesh (ground, plinth, trees, props, porch, chimney), the
//  cabin's cutaway parts, the baked moon-shadow mask, and the glow sprites (lamp, porch
//  lanterns, windows, bulbs, stars, fire). Runs once at boot.
// =====================================================================================
// the moon shines from the upper left of the screen: light travels right and away, so the sides you see facing
// left are lit, the ones facing right are in shade, and shadows fall up and to the right
const MOON_DIR = (() => { const hx = .8 * SCR_R[0] + .6 * SCR_U[0], hz = .8 * SCR_R[1] + .6 * SCR_U[1], hl = Math.hypot(hx, hz), el = 50 * PI / 180;
  return [hx / hl * Math.cos(el), -Math.sin(el), hz / hl * Math.cos(el)]; })();
const SH = { n: 512, x0: -28, size: 56 };
function bakeShadows(W) {
  const n = SH.n, m = new Float32Array(n * n), k = SH.n / SH.size, L = MOON_DIR;
  const toPx = (x, z, y) => { const t = y / -L[1]; return [(x + L[0] * t - SH.x0) * k, (z + L[2] * t - SH.x0) * k]; };
  const fillDisc = (cx, cy, r) => {
    const x0 = Math.max(0, Math.floor(cx - r - 1)), x1 = Math.min(n - 1, Math.ceil(cx + r + 1)), y0 = Math.max(0, Math.floor(cy - r - 1)), y1 = Math.min(n - 1, Math.ceil(cy + r + 1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const d = Math.hypot(x + .5 - cx, y + .5 - cy); if (d < r + .5) m[y * n + x] = Math.max(m[y * n + x], clamp(r + .5 - d, 0, 1)); }
  };
  const fillPoly = pts => {   // convex polygon, pixel coverage by centre test
    let ya = 1e9, yb = -1e9; for (const p of pts) { ya = Math.min(ya, p[1]); yb = Math.max(yb, p[1]); }
    for (let y = Math.max(0, Math.floor(ya)); y <= Math.min(n - 1, Math.ceil(yb)); y++) {
      const yc = y + .5; let xa = 1e9, xb = -1e9;
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) { const x = a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]); xa = Math.min(xa, x); xb = Math.max(xb, x); } }
      for (let x = Math.max(0, Math.floor(xa)); x <= Math.min(n - 1, Math.ceil(xb)); x++) { const c = clamp(Math.min(x + 1 - xa, xb - x), 0, 1); m[y * n + x] = Math.max(m[y * n + x], c); }
    }
  };
  for (const c of W.casters) {
    if (c.d) { const [px, py] = toPx(c.d[0], c.d[1], c.y); fillDisc(px, py, c.d[2] * k); }
    else fillPoly(c.p.map(([x, z]) => toPx(x, z, c.y)));
  }
  // a light blur for soft edges
  const out = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let s = 0, w = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; s += m[yy * n + xx]; w++; }
    out[y * n + x] = Math.round(s / w * 255);
  }
  return out;
}
function buildScene(W) {
  const S = {};
  const b = new Builder();
  buildGround(b, W);
  for (const t of W.trees) buildPine(b, t.x, t.y, t.z, t.h, t.seed, t !== W.gardenPine || true);
  for (const r of W.rocks) buildRock(b, r);
  for (const o of W.bushes) buildBush(b, o);
  for (const f of W.fences) buildFence(b, W, f);
  const sp = W.spots, gy = (k) => groundAt(W, sp[k].x, sp[k].z);
  buildLampPost(b, sp.lamp.x, gy('lamp'), sp.lamp.z);
  buildSign(b, sp.sign.x, gy('sign'), sp.sign.z, PI * .75 + .2);
  buildBellPost(b, sp.bell.x, gy('bell'), sp.bell.z);
  buildFeeder(b, sp.robin.x, gy('robin'), sp.robin.z);
  buildSled(b, sp.sled.x, gy('sled'), sp.sled.z, PI * .75 + .5);
  buildBurrow(b, W); buildWoodpile(b, W); buildShed(b, W); buildPorch(b, W);
  W.lanterns.forEach((l, i) => buildLantern(b, l, i)); buildBench(b, W.bench); buildDrift(b, W.drift); buildCrate(b, W.crate);
  S.smoke = buildChimney(b);
  // a mound of fresh snow where the snowman goes
  { const s = W.snowmanAt, y = groundAt(W, s.x + .9, s.z - .6); b.c(PAL.snow).lathe(s.x + .9, y - .08, s.z - .6, [[0, 0], [.5, 0], [.38, .2], [0, .28]], 7); b.c(PAL.snow).ball(s.x + 1.25, y + .1, s.z - .15, .12, 6, 3); }
  S.world = b.out();
  // the garden pine's bulbs and star (lit at the payoff)
  { const t = W.gardenPine, g = new Builder(), rng = new RNG(31); S.gardenBulbs = [];
    for (let k = 0; k < 18; k++) { const f = .08 + k / 18 * .8, y = t.y + t.h * (.18 + f * .78), rr = t.h * .21 * (1 - f * .85) + .04, a = k * 2.4 + rng.next() * .3, band = Math.min(4, Math.floor(f * 5.2));
      const p = [t.x + Math.sin(a) * rr, y - .08, t.z - Math.cos(a) * rr]; g.set({ col: hex(BULB_COLS[k % 5]), mat: GRP.bandOut + band }).ball(p[0], p[1], p[2], .06, 5, 3); S.gardenBulbs.push({ p, col: BULB_COLS[k % 5], g: GRP.bandOut + band }); }
    g.set({ col: P('gold'), mat: GRP.starOut }); buildStar(g, t.x, t.y + t.h + .2, t.z, .22); S.gardenStar = [t.x, t.y + t.h + .2, t.z];
    S.gardenDeco = g.out(); }
  { const c = new Builder(); buildCabinBack(c, W); S.back = c.out(); }
  { const c = new Builder(); buildCabinFront(c, W); S.front = c.out(); }
  { const c = new Builder(); S.eaveBulbs = []; buildRoof(c, W, S.eaveBulbs); S.roof = c.out(); }
  S.deco = buildTreeDeco(W);
  S.shadow = bakeShadows(W);
  // glows: x y z, r g b a, size (m), group
  const g = [], add = (p, col, a, size, grp) => { const c = typeof col === 'string' ? hex(col) : col; g.push(p[0], p[1], p[2], c[0], c[1], c[2], a, size, grp); };
  add([sp.lamp.x, gy('lamp') + 2.23, sp.lamp.z], [1, .78, .45], .75, 2.6, GRP.on);
  for (const x of [W.porch.x0 + .15, W.porch.x1 - .15]) add([x, W.porch.y + 1.31, W.porch.z1 - .15], [1, .78, .45], .8, 2.2, GRP.porch);
  const C = CABIN, t = C.wall / 2;
  for (const p of [[C.x - 1.65, 1.6, C.z + C.hz + t + .1], [C.x + C.hx + t + .1, 1.6, C.z - .4]]) add(p, [1, .72, .38], .55, 3.4, GRP.win);
  for (const e of S.eaveBulbs) add(e.p, e.col, .9, .55, e.g);
  for (const e of S.gardenBulbs) add(e.p, e.col, .9, .5, e.g);
  add(S.gardenStar, [1, .9, .5], 1, 1.8, GRP.starOut);
  for (const it of S.deco.items) if (it.kind === 'bulb') add([it.x, it.y - .04, it.z], it.col, .9, .45, GRP.bandIn + it.band);
  add(S.deco.star, [1, .9, .5], 1, 1.4, GRP.starIn);
  add([W.room.fire.x, CABIN.floor + .5, W.room.fire.z + .1], [1, .55, .2], .8, 2.6, GRP.fire);
  W.lanterns.forEach((l, i) => add([l.x, l.y + .87, l.z], [1, .76, .42], .8, 1.5, GRP.lant + i));
  S.glow = new Float32Array(g);
  return S;
}
