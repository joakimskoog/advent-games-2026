// =====================================================================================
//  Scene: the static world baked into 64 m chunks (terrain, roads, snowbanks, houses, trees,
//  lamps), each one draw, culled by distance and view. Plus the glows (lamps, windows, tree
//  bulbs), the light list, tyre tracks (a ring buffer) and particles (a CPU pool).
// =====================================================================================
const CHUNK = 64, ROAD_LIFT = .07;
function shadeGrid(W) {
  // baked darkening at the feet of trees and houses (2 m grid, like the terrain)
  const g = W.grid, N = g.nx + 1, S = new Float32Array(N * (g.nz + 1)).fill(1);
  const stamp = (x, z, r, k) => {
    const i0 = Math.max(0, Math.floor((x - r - g.x0) / g.cell)), i1 = Math.min(g.nx, Math.ceil((x + r - g.x0) / g.cell)), j0 = Math.max(0, Math.floor((z - r - g.z0) / g.cell)), j1 = Math.min(g.nz, Math.ceil((z + r - g.z0) / g.cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(g.x0 + i * g.cell - x, g.z0 + j * g.cell - z); if (d < r) S[j * N + i] = Math.min(S[j * N + i], 1 - k * (1 - d / r)); }
  };
  for (const t of W.trees) stamp(t.x + .8, t.z - .6, 2.6 * t.s, .45);
  for (const h of W.houses) stamp(h.x, h.z, Math.hypot(h.w, h.d) * .5 + 2, .4);
  stamp(WORKSHOP.x, WORKSHOP.hall, 26, .3); stamp(WORKSHOP.tree[0], WORKSHOP.tree[1], 9, .45);
  return S;
}
function buildScene(W) {
  const g = W.grid, N = g.nx + 1, shade = shadeGrid(W);
  const cx0 = Math.floor(g.x0 / CHUNK), cz0 = Math.floor(g.z0 / CHUNK), cx1 = Math.floor((g.x0 + g.nx * g.cell - .01) / CHUNK), cz1 = Math.floor((g.z0 + g.nz * g.cell - .01) / CHUNK);
  const chunks = new Map(), key = (i, j) => i * 1000 + j;
  const chunkAt = (x, z) => { const i = clamp(Math.floor(x / CHUNK), cx0, cx1), j = clamp(Math.floor(z / CHUNK), cz0, cz1), k = key(i, j); let c = chunks.get(k); if (!c) chunks.set(k, c = { i, j, b: new Builder(), y0: 1e9, y1: -1e9 }); return c; };
  const H = W.H;
  // ---- terrain: two triangles a cell, split on the same diagonal the physics uses
  const snowCol = (i, j) => { const k = j * N + i, x = g.x0 + i * g.cell, z = g.z0 + j * g.cell, n = .9 + .1 * vnoise(x / 9, z / 9, 61); const s = shade[k]; return [.9 * n * s, .94 * n * s, 1 * n * s]; };
  const hR = (i, j) => { const k = j * N + i; return H[k] - (W.edge[k] < -.5 ? .14 : 0); };   // drawn a touch lower under the roads
  for (let j = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++) {
    const x = g.x0 + i * g.cell, z = g.z0 + j * g.cell, c = chunkAt(x + 1, z + 1), b = c.b;
    const pa = [x, hR(i, j), z], pb = [x + g.cell, hR(i + 1, j), z], pc = [x, hR(i, j + 1), z + g.cell], pd = [x + g.cell, hR(i + 1, j + 1), z + g.cell];
    const ice = inPondAt(x + 1, z + 1) || inCreekAt(x + 1, z + 1);
    b.o.tile = ice ? T.ice : T.snow; b.o.emis = 0;
    const ca = snowCol(i, j), cb = snowCol(i + 1, j), cc = snowCol(i, j + 1), cd = snowCol(i + 1, j + 1);
    const u = (p) => [p[0] * .5, p[2] * .5];
    const tri = (p, q, r, cp, cq, cr) => { const n = b.normal(p, q, r); b.o.col = cp; b.vert(p, n, u(p)); b.o.col = cq; b.vert(q, n, u(q)); b.o.col = cr; b.vert(r, n, u(r)); };
    // a c / b d: triangles (a, c, b) and (d, b, c) — counter-clockwise seen from above (y up, z south)
    tri(pa, pc, pb, ca, cc, cb); tri(pd, pb, pc, cd, cb, cc);
    c.y0 = Math.min(c.y0, pa[1], pd[1]); c.y1 = Math.max(c.y1, pa[1], pd[1]);
  }
  // ---- road ribbons (world-planar texture, so overlaps at junctions match) and snowbanks along the edges
  W.list.forEach((r, ri) => {
    const S = r.samples, n = S.length, segs = r.closed ? n : n - 1, lift = ROAD_LIFT + ri * .012, hw = r.hw + .35;
    const tile = r.trail ? T.trail : T.road;
    for (let k = 0; k < segs; k++) {
      const a = S[k], e = S[(k + 1) % n]; if (a.cut || e.cut) continue;
      const c = chunkAt((a.x + e.x) / 2, (a.z + e.z) / 2), b = c.b;
      const L = (p, s) => { const x = p.x - p.tz * s, z = p.z + p.tx * s; return [x, heightAt(W, x, z) + lift, z]; };   // s > 0: right of the direction of travel
      const cols = (p, s) => { const sh = gridAt(W, shade, p[0], p[2]); return ramp ? [1.15 * sh, .95 * sh, .75 * sh] : [.95 * sh, .95 * sh, 1 * sh]; };
      const ramp = onRampFace(ri, (a.s + e.s) / 2);       // ramps are planked, so you see them coming
      b.set({ tile: ramp ? T.plank : tile, emis: 0 });
      for (const [s0, s1] of [[-hw, 0], [0, hw]]) {
        const p0 = L(a, s0), p1 = L(a, s1), p2 = L(e, s1), p3 = L(e, s0), up = [0, 1, 0], uv = p => [p[0] * .5, p[2] * .5];
        for (const [p, q, rr] of [[p0, p1, p2], [p0, p2, p3]]) { b.o.col = cols(p); b.vert(p, up, uv(p)); b.o.col = cols(q); b.vert(q, up, uv(q)); b.o.col = cols(rr); b.vert(rr, up, uv(rr)); }
        c.y1 = Math.max(c.y1, p0[1] + 1);
      }
      // snowbanks: a low ridge just outside each edge, unless that ground belongs to another road or the yard
      if (r.ring) continue;
      for (const side of [-1, 1]) {
        const i0 = r.hw + .35, i1 = r.hw + 1.1, i2 = r.hw + 2.1;
        const ok = p => { const x = p.x - p.tz * side * (r.hw + 1.1), z = p.z + p.tx * side * (r.hw + 1.1); return edgeAt(W, x, z) > .2 && Math.hypot(x - WORKSHOP.x, z - WORKSHOP.z) > WORKSHOP.pad + 2 && !inPondAt(x, z); };
        if (!ok(a) || !ok(e)) continue;
        const P = (p, s, hgt) => { const x = p.x - p.tz * side * s, z = p.z + p.tx * side * s; return [x, heightAt(W, x, z) + hgt, z]; };
        const hgt = r.trail ? .3 : .5 + .15 * Math.sin(a.s * .37 + side);
        const A0 = P(a, i0, lift - .02), A1 = P(a, i1, hgt), A2 = P(a, i2, -.05), E0 = P(e, i0, lift - .02), E1 = P(e, i1, hgt), E2 = P(e, i2, -.05);
        b.set({ tile: T.cap, col: [.97, .98, 1] });
        if (side > 0) { b.quad(A0, A1, E1, E0, [0, 0], [1, 0], [1, 1], [0, 1]); b.quad(A1, A2, E2, E1, [0, 0], [1, 0], [1, 1], [0, 1]); }
        else { b.quad(E0, E1, A1, A0, [0, 0], [1, 0], [1, 1], [0, 1]); b.quad(E1, E2, A2, A1, [0, 0], [1, 0], [1, 1], [0, 1]); }
      }
    }
  });
  // the workshop yard: a packed disc
  { const c = chunkAt(WORKSHOP.x, WORKSHOP.z), b = c.b, R = WORKSHOP.pad, rings = 9, segs = 32;
    b.set({ tile: T.road, emis: 0, col: [.95, .95, 1] });
    const P = (ri, si) => { const r = R * ri / rings, a = si / segs * TAU, x = WORKSHOP.x + Math.sin(a) * r, z = WORKSHOP.z - Math.cos(a) * r; return [x, heightAt(W, x, z) + ROAD_LIFT + .1, z]; };
    for (let ri = 0; ri < rings; ri++) for (let si = 0; si < segs; si++) {
      const p0 = P(ri, si), p1 = P(ri + 1, si), p2 = P(ri + 1, si + 1), p3 = P(ri, si + 1), up = [0, 1, 0], uv = p => [p[0] * .5, p[2] * .5];
      for (const [p, q, rr] of [[p0, p1, p2], [p0, p2, p3]]) { b.vert(p, up, uv(p)); b.vert(rr, up, uv(rr)); b.vert(q, up, uv(q)); }
    } }
  // ---- props
  const glow = [];     // static glows: x y z r g b a size
  const lights = [];   // static point lights
  for (const h of W.houses) {
    const c = chunkAt(h.x, h.z), r = buildHouse(c.b, h);
    c.y1 = Math.max(c.y1, h.y + h.wall + 5);
    glow.push(...r.porch, 1, .75, .4, .9, 1.4);
    lights.push({ p: r.porch, c: [1, .72, .4], r: 9, k: 1, base: .9, kind: 'porch' });
    if (r.lit || h.pickup) { // a soft halo in front of the lit front windows
      for (const sx of [-1, 1]) { const lx = h.x + Math.cos(h.ang) * sx * (h.w / 2 - 1.4) + Math.sin(h.ang) * (h.d / 2 + .4), lz = h.z + Math.sin(h.ang) * sx * (h.w / 2 - 1.4) - Math.cos(h.ang) * (h.d / 2 + .4); glow.push(lx, h.y + h.wall * .52 + .3, lz, 1, .7, .35, .55, 2.4); }
    }
  }
  // trees and lamps can be knocked over, so each remembers its chunk, its vertices there, its glows and its light
  const prop = (o, c, fn) => { c.b.o = Builder.fresh(); c.b.fr = [0, 0, 0, 0]; o.chunk = c; o.v0 = c.b.count; fn(); o.vn = c.b.count - o.v0; o.g0 = glow.length / 8; };
  for (const t of W.trees) {
    const c = chunkAt(t.x, t.z); prop(t, c, () => buildPine(c.b, t.x, t.y, t.z, t.s, t.k)); c.y1 = Math.max(c.y1, t.y + 6 * t.s);
    if (t.lights) { const rng = new RNG(Math.floor(t.k * 1e6)); for (let k = 0; k < 9; k++) { const a = rng.next() * TAU, hy = .9 + rng.next() * 3.4, r = (2.1 - hy * .42) * t.s; const col = [[1, .25, .2], [1, .8, .3], [.3, 1, .45], [.35, .6, 1]][k % 4]; glow.push(t.x + Math.sin(a) * r, t.y + hy * t.s, t.z - Math.cos(a) * r, ...col, .95, .55); } }
    t.gn = glow.length / 8 - t.g0;
  }
  for (const l of W.lamps) {
    // the arm reaches over the nearest road
    let best = null, bd = 1e9; for (const r of W.list) { const q = nearestOn(r, l.x, l.z); if (q.d < bd) { bd = q.d; best = q.p; } }
    const tx = l.yard ? WORKSHOP.x : best.x, tz = l.yard ? l.z : best.z, face = Math.atan2(-(tx - l.x), tz - l.z), c = chunkAt(l.x, l.z);
    let head; prop(l, c, () => { head = buildLamp(c.b, l.x, l.y, l.z, face); }); l.face = face; c.y1 = Math.max(c.y1, l.y + 5);
    glow.push(...head, 1, .72, .38, 1, 2.6); l.gn = 1;
    lights.push(l.light = { p: [head[0], head[1] - .3, head[2]], c: [1.15, .78, .42], r: 16, k: 1, base: 1, kind: 'lamp' });
  }
  // jump posts: a candy-cane pole each side of every ramp's lip, a warm flare on top
  for (const R of W.ramps) for (const [px, pz] of R.posts) {
    const c = chunkAt(px, pz), b = c.b, y = heightAt(W, px, pz);
    b.with({ tile: T.candy, col: C.white, uv: 3, emis: 0 }, () => b.cyl(px, y, pz, .16, .16, 2.3, 6));
    b.with({ tile: T.flat, col: hex('#ffcf6a'), emis: GRP.always }, () => b.box(px - .2, y + 2.3, pz - .2, px + .2, y + 2.7, pz + .2));
    glow.push(px, y + 2.5, pz, 1, .7, .3, .95, 2.2);
    lights.push({ p: [px, y + 2.4, pz], c: [1.1, .7, .35], r: 9, k: 1, base: .8, kind: 'ramp' });
    c.y1 = Math.max(c.y1, y + 3);
  }
  // mailboxes at the pickups
  for (const p of W.pickups) {
    const c = chunkAt(p.mail.x, p.mail.z), b = c.b, y = heightAt(W, p.mail.x, p.mail.z), face = Math.atan2(p.t[0], -p.t[1]);
    b.at(p.mail.x, y, p.mail.z, face, () => { b.set({ tile: T.wood, col: hex('#6a4a30'), emis: 0 }); b.box(-.07, -.3, -.07, .07, 1.0, .07); b.with({ tile: T.paint, col: hex('#c8262b') }, () => b.box(-.22, 1.0, -.32, .22, 1.35, .32)); b.with({ tile: T.cap, col: C.snow }, () => b.box(-.26, 1.35, -.36, .26, 1.47, .36)); });
  }
  // the roundabout: a decorated spruce on its island, with a ring of lights
  { const c = chunkAt(ROUND.x, ROUND.z), y = heightAt(W, ROUND.x, ROUND.z); buildPine(c.b, ROUND.x, y, ROUND.z, 1.9, .3); c.y1 = Math.max(c.y1, y + 13);
    const rng = new RNG(9); for (let k = 0; k < 40; k++) { const hy = .8 + (k / 40) * 7.2, a = k * 2.4, r = (2.2 - hy * .26) * 1.9 * .95; glow.push(ROUND.x + Math.sin(a) * r, y + hy * 1.0 + .5, ROUND.z - Math.cos(a) * r, ...[[1, .25, .2], [1, .8, .3], [.3, 1, .45], [.35, .6, 1]][k % 4], 1, .6); }
    glow.push(ROUND.x, y + 12.4, ROUND.z, 1, .85, .4, 1, 2.2);
    lights.push({ p: [ROUND.x, y + 5, ROUND.z], c: [.9, .7, .5], r: 18, k: 1, base: 1, kind: 'tree' }); }
  // ---- finish the chunks
  const list = [];
  for (const c of chunks.values()) {
    const m = c.mesh = G.gl ? G.mesh(c.b.out()) : { count: c.b.count, stride: VSTRIDE };
    m.box = [c.i * CHUNK, c.y0 - 2, c.j * CHUNK, (c.i + 1) * CHUNK, c.y1 + 2, (c.j + 1) * CHUNK]; m.cx = (c.i + .5) * CHUNK; m.cz = (c.j + .5) * CHUNK;
    list.push(m); c.b = null;    // the vertices live on the GPU now
  }
  // the workshop, its tree, the far peaks: separate, so they can be seen through the fog
  const wb = new Builder(); buildWorkshop(wb, W.workshop);
  const tb = new Builder(), tree = buildBigTree(tb, WORKSHOP.tree[0], W.workshop.y, WORKSHOP.tree[1]);
  const pb = new Builder(); buildPeaks(pb);
  return { chunks: list, workshop: wb.out(), tree: tb.out(), treeInfo: tree, peaks: pb.out(), glow: new Float32Array(glow), lights };
}
// ---- tyre tracks: a ring buffer of quads (pos3 birth1 alpha1)
const TRACKS = { max: 1600, life: 45 };
function makeTracks() { return { data: new Float32Array(TRACKS.max * 6 * 5), n: 0, head: 0, last: [null, null], dirty: true }; }
function trackAdd(tr, wi, x, y, z, a, t, w = .16) {
  const l = tr.last[wi];
  if (!l || a <= 0) { tr.last[wi] = a > 0 ? [x, y, z] : null; return; }
  const dx = x - l[0], dz = z - l[2], d = Math.hypot(dx, dz);
  if (d < .5) return;
  if (d > 3) { tr.last[wi] = [x, y, z]; return; }
  const nx = -dz / d * w, nz = dx / d * w, o = tr.head * 30, D = tr.data;
  const P = [[l[0] - nx, l[1], l[2] - nz], [l[0] + nx, l[1], l[2] + nz], [x + nx, y, z + nz], [x - nx, y, z - nz]];
  const order = [0, 2, 1, 0, 3, 2];
  for (let k = 0; k < 6; k++) { const p = P[order[k]]; D.set([p[0], p[1] + .03, p[2], t, a], o + k * 5); }
  tr.head = (tr.head + 1) % TRACKS.max; tr.n = Math.min(TRACKS.max, tr.n + 1); tr.dirty = true; tr.last[wi] = [x, y, z];
}
// ---- particles: snow spray, puffs, sparkles (pos3 col4 size1 out)
const PMAX = 700;
function makeParts() { return { p: [], out: new Float32Array(PMAX * 8) }; }
function partAdd(P, o) { if (P.p.length >= PMAX) P.p.shift(); P.p.push(Object.assign({ vx: 0, vy: 0, vz: 0, g: 4, drag: 1.5, life: 1, t: 0, size: .4, grow: 1, col: [1, 1, 1, .8] }, o)); }
function partStep(P, dt, W) {
  let n = 0;
  for (let i = P.p.length - 1; i >= 0; i--) {
    const q = P.p[i]; q.t += dt; if (q.t >= q.life) { P.p.splice(i, 1); continue; }
    q.vy -= q.g * dt; const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy *= k; q.vz *= k;
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    if (q.ground && W) { const h = heightAt(W, q.x, q.z) + .05; if (q.y < h) { q.y = h; q.vy = 0; q.vx *= .8; q.vz *= .8; } }
  }
  for (const q of P.p) {
    const f = q.t / q.life, a = q.col[3] * (f < .15 ? f / .15 : 1 - (f - .15) / .85);
    P.out.set([q.x, q.y, q.z, q.col[0], q.col[1], q.col[2], a, q.size * (1 + (q.grow - 1) * f)], n * 8); n++;
  }
  return n;
}
// ---- the light list: the nearest point lights to the camera's focus, faded in by distance so none pops
function pickLights(all, fx, fz, extra, out) {
  out.length = 0;
  for (const l of extra) if (l.k > .001) out.push(l);
  const cand = [];
  for (const l of all) { if (l.off) continue; const d = Math.hypot(l.p[0] - fx, l.p[2] - fz); if (d < 95) cand.push([d, l]); }
  cand.sort((a, b) => a[0] - b[0]);
  for (const [d, l] of cand) { if (out.length >= MAXL) break; l.k = l.base * (1 - sstep(70, 95, d)); out.push(l); }
  return out;
}
