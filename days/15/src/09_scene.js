// =====================================================================================
//  Scene assembly: the merged static mesh (banks, the land and mountains round them, pines, floes in the fjord, rocks, bushes, lanterns, the footbridge, the pressure ridge and the boat frozen in by it, the lighthouse, the
//  village, the picnic, the island's tree, the fishermen's things, the goals), the ice, the
//  sea, the baked moon-shadow mask, the glow sprites and the warm lights. Runs once at boot.
// =====================================================================================
// the moon shines from the upper left of the screen: light travels right and away, so the sides you see facing
// left are lit, the ones facing right are in shade, and shadows fall up and to the right
const MOON_DIR = (() => { const hx = .8 * SCR_R[0] + .6 * SCR_U[0], hz = .8 * SCR_R[1] + .6 * SCR_U[1], hl = Math.hypot(hx, hz), el = 50 * PI / 180;
  return [hx / hl * Math.cos(el), -Math.sin(el), hz / hl * Math.cos(el)]; })();
const SH = { n: 768, x0: -34, size: 68 };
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
  const S = { lights: [], chimneys: [] }, b = new Builder(), land = new Builder();   // (the land past the edge: no outlines)
  buildGround(b, W, land);
  for (const t of W.trees) buildPine(b, t.x, t.y, t.z, t.h, t.seed);
  for (const t of W.farTrees) if (Math.hypot(t.x, t.z) < DISC_R + 6) buildPine(b, t.x, t.y, t.z, t.h, t.seed); else land.with({ ol: false }, () => buildFarPine(land, t));
  for (const f of W.floes) buildFloe(b, f);
  buildIceEdge(b);
  buildBridge(b, W.bridge); for (const o of W.slabs) buildSlab(b, o); buildWreck(b, W.wreck);
  const lamp = buildLighthouse(b, W.lighthouse);
  for (const r of W.rocks) buildRock(b, r);
  for (const o of W.bushes) buildBush(b, o);
  W.lanterns.forEach((l, i) => buildLantern(b, l, i));
  const homes = W.cottages.map(c => buildCottage(b, c));
  W.boats.forEach((o, i) => buildBoat(b, o, i ? PAL.boatB : PAL.boatA));
  for (const o of W.woodpiles) buildWoodpile(b, o);
  for (const t of W.tables) buildTable(b, t);
  const fire = buildFirePit(b, W.fire);
  for (const s of W.snowmen) buildSnowman(b, s);
  const tree = buildXmas(b, W.xmas);
  for (const p of W.presents) buildPresent(b, p);
  buildFishing(b, W);
  for (const g of W.goals) buildGoal(b, g);
  const wish = buildSnowLantern(b, W.wish); buildKennel(b, W.kennel);
  S.world = b.out(); S.land = land.out();
  { const c = new Builder(); buildIce(c); S.ice = c.out(); }
  { const c = new Builder(); buildSea(c); S.sea = c.out(); }
  S.shadow = bakeShadows(W);
  // glows: x y z, r g b a, size (m), group; and the same mirrored under the ice, fainter
  const g = [], gm = [], add = (p, col, a, size, grp) => { g.push(p[0], p[1], p[2], col[0], col[1], col[2], a, size, grp); gm.push(p[0], 2 * ICE.y - p[1], p[2], col[0], col[1], col[2], a * .45, size * .9, grp); };
  W.lanterns.forEach((l, i) => add([l.x, l.y + .87, l.z], [1, .76, .42], .8, 1.6, GRP.lant + i));
  for (const h of homes) { for (const p of h.lights) add(p, [1, .78, .45], .45, 1.3, GRP.win); S.chimneys.push(h.chimney); }
  for (const l of tree.lights) add(l.p, l.c, .9, .42, l.g);
  add(tree.star, [1, .85, .45], 1, 2.2, GRP.star);
  add(fire, [1, .6, .25], 1, 2.6, GRP.fire);
  add(wish, [1, .74, .4], .9, 1.5, GRP.wish);
  add(lamp, [1, .9, .62], 1, 3.2, GRP.beacon);
  S.glow = new Float32Array(g); S.glowMir = new Float32Array(gm);
  // the warm lights (the nearest few are used each frame)
  W.lanterns.forEach((l, i) => S.lights.push({ p: [l.x, l.y + 1.1, l.z], c: [.8, .5, .22], r: 4.4, g: GRP.lant + i, k: .75 }));
  for (const h of homes) S.lights.push({ p: h.porch, c: [.75, .5, .25], r: 4.6, g: GRP.win, k: .7 });
  S.lights.push({ p: [W.xmas.x, W.xmas.y + 2.2, W.xmas.z], c: [.85, .6, .45], r: 6.5, g: GRP.star, k: .8 });
  S.lights.push({ p: [W.fire.x, W.fire.y + .8, W.fire.z], c: [1, .5, .18], r: 6, g: GRP.fire, k: 1 });
  S.lights.push({ p: [wish[0], wish[1] + .5, wish[2]], c: [.85, .55, .25], r: 3.6, g: GRP.wish, k: .8 });
  // the lighthouse's two beams: where they fall is moved round each frame (beamUpdate in 12_main.js)
  S.beams = [0, 1].map(() => { const l = { p: [0, 0, 0], c: [.85, .8, .62], r: 6.5, g: GRP.beacon, k: .8, keep: true }; S.lights.push(l); return l; });
  S.lamp = lamp;
  S.tree = S.lights.find(l => l.g === GRP.star);
  S.fire = fire; S.star = tree.star;
  return S;
}
