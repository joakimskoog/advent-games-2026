// =====================================================================================
//  The scene: the static layer (sky band, hills, snow, road, square) built once per resize,
//  and the frame: pads, shadows, everything that stands up sorted by its feet, the effects,
//  the falling snow and the build ring. Effects that only decorate live here (VFX).
// =====================================================================================
const VFX = { stars: [], puffs: [], notes: [], canes: [], snow: [] };
(() => { const r = new RNG(5); for (let i = 0; i < 90; i++) VFX.snow.push({ x: r.next(), y: r.next(), s: r.range(.6, 1.4), p: r.next() * TAU }); })();
function vfxStars(x, y, z, n, spd = 120, big = 1) {
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = spd * (.5 + Math.random() * .7);
    VFX.stars.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .5, vz: 60 + Math.random() * 120 * big, t: 0, T: .45 + Math.random() * .3, r: (5 + Math.random() * 4) * big, rot: Math.random() * TAU, vr: (Math.random() - .5) * 14, c: Math.random() < .7 ? C.goldLight : C.cream }); }
}
function vfxPuff(x, y, z, n, r = 12) {
  for (let i = 0; i < n; i++) { const a = i / n * TAU + Math.random(); VFX.puffs.push({ x: x + Math.cos(a) * r * .6, y: y + Math.sin(a) * r * .3, z: z + Math.random() * 8, vx: Math.cos(a) * 40, vy: Math.sin(a) * 20, t: 0, T: .45 + Math.random() * .25, r: r * (.7 + Math.random() * .5), seed: (Math.random() * 1e6) | 0 }); }
}
function vfxNotes(x, y, z, n) { for (let i = 0; i < n; i++) VFX.notes.push({ x: x + (Math.random() - .5) * 40, y, z: z + Math.random() * 10, t: 0, T: 1 + Math.random() * .4, ph: Math.random() * TAU, c: i % 2 ? C.ink : C.redDark }); }
function vfxStep(dt) {
  for (const p of VFX.stars) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 420 * dt; if (p.z < 0) { p.z = 0; p.vz *= -.4; } p.rot += p.vr * dt; }
  for (const p of VFX.puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += 30 * dt; p.vx *= .92; p.vy *= .92; }
  for (const p of VFX.notes) { p.t += dt; p.z += 42 * dt; }
  for (const p of VFX.canes) p.t += dt;
  VFX.stars = VFX.stars.filter(p => p.t < p.T); VFX.puffs = VFX.puffs.filter(p => p.t < p.T); VFX.notes = VFX.notes.filter(p => p.t < p.T); VFX.canes = VFX.canes.filter(p => p.t < p.T);
  for (const f of VFX.snow) { f.y += dt * .035 * f.s; f.x += Math.sin(ANIM.t * .7 + f.p) * dt * .008; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); } }
}

// ---- the static layer, in screen pixels
function buildStatic() {
  R.b = R.stat; R.stat.reset(); gident(); R.seed = 1; R.boil = 0;
  const W = LAY.W, H = LAY.H, s = LAY.s, hz = LAY.horizon, ink = R.ink * s;
  // sky, moon and the far hills with rooftops
  if (hz > 2) {
    vgrad(0, 0, W, hz + 4, C.sky, C.skyLow);
    const r = new RNG(3); for (let i = 0; i < 40; i++) { const x = r.next() * W, y = r.next() * hz * .9, k = r.range(.8, 2); star(x, y, k * 1.6, k * .6, 4, 0, col(PAL.moon, r.range(.4, .9))); }
    const mr = clamp(hz * .34, 8, 46), mx = W * (LAY.portrait ? .5 : .82), my = Math.min(hz * .45, hz - mr - 4);
    if (my > mr * .6) { ellipse(mx, my, mr * 2.2, mr * 2.2, glow(PAL.moon, .12), 0); inkEllipse(mx, my, mr, mr, C.moon, ink); ellipse(mx - mr * .3, my - mr * .2, mr * .2, mr * .16, col(PAL.snowShade, .8)); ellipse(mx + mr * .25, my + mr * .3, mr * .14, mr * .12, col(PAL.snowShade, .8)); }
    for (let i = 0; i < 9; i++) { const x = (i + .5) / 9 * W + r.range(-30, 30), w = r.range(.09, .16) * W; lumpy(x, hz + 6, w, clamp(hz * .35, 8, 40), C.hill, 60 + i, .06, 0); }
    for (let i = 0; i < 26; i++) { const x = r.next() * W, w = r.range(10, 22) * s * 1.6, h = r.range(10, 20) * s * 1.6, y = hz + 2 - r.range(0, 6) * s;
      rect(x - w / 2, y - h, w, h, col('#2a1f22')); P[0] = x - w * .62; P[1] = y - h; P[2] = x + w * .62; P[3] = y - h; P[4] = x; P[5] = y - h - w * .55; poly(P, 3, col('#2a1f22'));
      if (r.next() < .7) rect(x - w * .18, y - h * .7, w * .2, h * .25, col(PAL.window, .8)); }
    rect(0, hz, W, H - hz, C.snow);
    rect(0, hz, W, 3 * s + 1, C.ink);
  }
  // snow drifts and hatching on the ground
  const r = new RNG(11);
  for (let i = 0; i < 70; i++) {
    const u = r.range(-300, MAP.W + 300), v = r.range(-40, MAP.H + 220); if (roadDist(u, v) < MAP.ROAD / 2 + 26) continue;
    toScr(u, v); if (SY < hz + 4) continue; const w = r.range(30, 70) * s;
    lumpy(SX, SY, w, w * .3, C.snowShade, i, .2, 0); lumpy(SX - w * .1, SY - w * .08, w * .8, w * .2, C.snow, i + 100, .2, 0);
    for (let k = 0; k < 3; k++) { const x = SX + (k - 1) * w * .35; bez(x - w * .12, SY + w * .22, x - w * .04, SY + w * .26, x + w * .04, SY + w * .26, x + w * .12, SY + w * .2, 5); stroke(P, 5, Math.max(1, .9 * s), col(PAL.ink, .22)); }
  }
  // lamp light pools
  for (const p of PROPS) if (p.kind === 'lamp') { toScr(p.x, p.y); ellipse(SX, SY, 70 * s, 34 * s, glow(PAL.window, .22), 0); }
  // the road: snowbank, ink, packed snow, ruts and cobbles
  const pts = PATH.pts, n = pts.length, Q = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { toScr(pts[i][0], pts[i][1]); Q[i * 2] = SX; Q[i * 2 + 1] = SY; }
  stroke(Q, n, (MAP.ROAD + 30) * s, C.snowShade);
  stroke(Q, n, MAP.ROAD * s + ink * 2.4, C.ink);
  stroke(Q, n, MAP.ROAD * s, C.roadEdge);
  stroke(Q, n, (MAP.ROAD - 14) * s, C.road);
  const o = [0, 0, 0, 0];
  for (const off of [-14, 14]) { const R2 = new Float32Array(n * 2); let m = 0; for (let k = 0; k < PATH.total; k += 12) { pathAt(k, o); toScr(o[0] - o[3] * off, o[1] + o[2] * off); R2[m * 2] = SX; R2[m * 2 + 1] = SY; m++; if (m * 2 >= R2.length) break; } stroke(R2, m, Math.max(1.2, 3.2 * s), C.rut); }
  for (let k = 20; k < PATH.total; k += 26) { pathAt(k, o); const off = r.range(-24, 24); toScr(o[0] - o[3] * off, o[1] + o[2] * off); ellipse(SX, SY, 4.5 * s, 2.6 * s, C.cobble); }
  // the town square
  toScr(MAP.tree[0], MAP.tree[1] + 10); const tx = SX, ty = SY, pr = MAP.plazaR * s;
  inkEllipse(tx, ty, pr, pr * .78, C.roadEdge, ink * 1.2); ellipse(tx, ty, pr - 8 * s, pr * .78 - 7 * s, C.road);
  for (let ringI = 1; ringI <= 4; ringI++) { const rr = ringI / 4.4 * (pr - 10 * s), cnt = 8 + ringI * 7;
    for (let k = 0; k < cnt; k++) { const a = k / cnt * TAU + ringI; ellipse(tx + Math.cos(a) * rr, ty + Math.sin(a) * rr * .78, 5.5 * s, 3.4 * s, C.cobble); } }
  upload(R.stat, R.gl.STATIC_DRAW);
  R.b = R.dyn;
}

// ---- one frame into the dynamic batch
const DRAWQ = []; for (let i = 0; i < 400; i++) DRAWQ.push({ y: 0, k: 0, o: null });
let drawN = 0;
const pushQ = (y, k, o) => { if (drawN >= DRAWQ.length) DRAWQ.push({}); const d = DRAWQ[drawN++]; d.y = y; d.k = k; d.o = o; };
const byY = (a, b) => a.y - b.y;
function drawScene(G, U) {
  if (PAY.shot) return drawPayoffShot();
  R.b = R.dyn; R.dyn.reset(); gident(); R.boil = Math.floor(ANIM.t * 12);
  const s = LAY.s;
  // ground: splats, shockwaves, pads, range circles, shadows
  for (const p of G.fx.splats) {
    toScr(p.x, p.y); const a = 1 - sstep(1.6, 2.6, p.t), g = Math.min(1, p.t * 12), rr = p.r * s * (.5 + .5 * g);
    R.seed = p.seed; const sc = p.kind === 'mint' ? PAL.red : p.kind === 'snow' ? PAL.cream : PAL.ink; lumpy(SX, SY, rr, rr * .5, col(sc, (p.kind === 'snow' ? .9 : .5) * a), p.seed, .35, 0);
    if (p.kind === 'mint') lumpy(SX, SY, rr * .5, rr * .25, col(PAL.cream, .7 * a), p.seed + 1, .3, 0);
    for (let i = 0; i < 5; i++) { const an = hash2(i, p.seed) * TAU, d = rr * (1.1 + hash2(i, p.seed, 2) * .6); ellipse(SX + Math.cos(an) * d, SY + Math.sin(an) * d * .5, rr * .12, rr * .07, col(sc, .5 * a)); }
  }
  for (const pad of G.pads) {
    toScr(pad.x, pad.y); gsave(); gtrans(SX, SY); gscale(s);
    drawPad(U.hover === pad.i && !pad.tower, !pad.tower, U.ring.open && U.ring.pad === pad.i);
    grestore();
  }
  // range circle: the selected tower, or the option under the pointer
  if (U.ring.open) {
    const pad = G.pads[U.ring.pad]; let r = 0;
    if (U.ring.hoverType) r = TOWERS[U.ring.hoverType].lv[0].range; else if (pad.tower) r = towerStats(pad.tower).range;
    if (U.ring.hoverUp && pad.tower) r = TOWERS[pad.tower.type].lv[1].range;
    if (r) { toScr(pad.x, pad.y); ellipse(SX, SY, r * s, r * s, col(PAL.gold, .12)); ring(SX, SY, r * s, Math.max(1.5, 3 * s), col(PAL.gold, .85)); }
  }
  for (const w of G.fx.rings) { toScr(w.x, w.y); const k = w.t / .6, e = 1 - (1 - k) * (1 - k); ring(SX, SY, w.r * e * s, (7 - 5 * k) * s, col(PAL.gold, 1 - k)); ring(SX, SY, w.r * e * s * .82, 2.4 * s, col(PAL.ink, .5 * (1 - k))); }
  for (const e of G.enemies) { toScr(e.x, e.y); const r = ENEMY[e.kind].r; ellipse(SX, SY, r * .95 * s, r * .32 * s, C.shadow); }
  for (const pad of G.pads) if (pad.tower) { toScr(pad.x, pad.y); ellipse(SX + 4 * s, SY + 2 * s, 30 * s, 9 * s, C.shadow); }
  for (const p of PROPS) { toScr(p.x, p.y); if (SY > LAY.horizon - 200 * s && SX > -150 * s && SX < LAY.W + 150 * s && SY < LAY.H + 160 * s) ellipse(SX + 6 * s, SY + 2 * s, (p.kind === 'house' ? 58 : p.kind === 'pine' ? 26 * p.s : 9) * s, (p.kind === 'house' ? 10 : 6) * s, C.shadow); }
  for (const sh of G.shots) if (sh.kind === 'mint') { toScr(sh.x, sh.y); const k = 1 - Math.min(1, sh.z / 220); ellipse(SX, SY, 9 * s * k + 2, 3.5 * s * k + 1, C.shadow); }
  // everything that stands up, sorted by its feet
  drawN = 0;
  for (const p of PROPS) { toScr(p.x, p.y); if (SY < LAY.horizon - 10 * s || SX < -140 * s || SX > LAY.W + 140 * s || SY > LAY.H + 150 * s) continue; pushQ(SY, 0, p); }
  toScr(MAP.tree[0], MAP.tree[1]); pushQ(SY, 1, null);
  toScr(MAP.clock[0], MAP.clock[1]); pushQ(SY, 2, null);
  for (const pad of G.pads) if (pad.tower) { toScr(pad.x, pad.y); pushQ(SY + .5, 3, pad); }
  for (const e of G.enemies) { toScr(e.x, e.y); pushQ(SY + (ENEMY[e.kind].boss ? 60 * s : 0), 4, e); }   // the boss stands out in front
  for (const sh of G.shots) { toScr(sh.x, sh.y); pushQ(SY + 1, 5, sh); }
  const q = DRAWQ.slice(0, drawN).sort(byY);
  for (const d of q) {
    const o = d.o;
    if (d.k === 0) { toScr(o.x, o.y); gsave(); gtrans(SX, SY); gscale(s); (o.kind === 'house' ? drawHouse : o.kind === 'pine' ? drawPine : drawLamp)(o); grestore(); }
    else if (d.k === 1) { toScr(MAP.tree[0], MAP.tree[1]); gsave(); gtrans(SX, SY); gscale(s); R.seed = 900; drawTree(U.treeLit || 0); gtrans(0, 8); drawPresents(G.presents); grestore(); }
    else if (d.k === 2) { toScr(MAP.clock[0], MAP.clock[1]); gsave(); gtrans(SX, SY); gscale(s); R.seed = 901; const bq = (U.bong || 0) * .12; gscale(1 + bq * .6, 1 - bq); drawClock(U.hour ?? 11, U.min ?? 0); grestore(); }
    else if (d.k === 3) {
      const t = o.tower; toScr(o.x, o.y); gsave(); gtrans(SX, SY - (1 - easeOutBack(t.built)) * 40 * s); gscale(s);
      R.seed = t.id; const face = t.face || 1;
      // the aim in the tower's own (flipped) frame
      const ax = scrDX(Math.cos(t.aim), Math.sin(t.aim)), ay = scrDY(Math.cos(t.aim), Math.sin(t.aim)), aimL = clamp(Math.atan2(ay, Math.abs(ax) || 1e-3), -1.0, .7);
      gscale(face, 1); DRAW_TOWER[t.type](t, aimL); grestore();
    }
    else if (d.k === 4) { toScr(o.x, o.y); gsave(); gtrans(SX, SY - Math.sin(o.turn * PI) * 22 * s); gscale(s); const f = scrDX(o.dx, o.dy) < -.05 ? -1 : 1; gscale(f * (o.turn > 0 ? Math.cos(o.turn * PI) : 1), 1); DRAW_ENEMY[o.kind](o); grestore(); }
    else { toScr(o.x, o.y); gsave(); gtrans(SX, SY - o.z * s); gscale(s); R.seed = 3; drawShot(o); grestore(); }
  }
  // presents flying home: an arc from where the thief popped back to their place in the pile
  for (const f of G.flying) {
    const k = sstep(0, 1, f.t / f.T), bx = BOXES[f.idx]; toScr(f.x0, f.y0); const x0 = SX, y0 = SY; toScr(MAP.tree[0], MAP.tree[1]);
    const x1 = SX + bx[0] * s, y1 = SY + (bx[1] + 8) * s, x = lerp(x0, x1, k), y = lerp(y0, y1, k) - Math.sin(k * PI) * 140 * s;
    gsave(); gtrans(x, y); gscale(s); grot(Math.sin(k * PI) * .5); R.seed = 60 + f.idx; presentBox(f.idx, 0, 0, 1 + Math.sin(k * PI) * .4); grestore();
    if (f.t < f.T * .9) { gsave(); gtrans(x, y - 30 * s); gscale(s); inkStar(Math.cos(f.t * 12) * 16, Math.sin(f.t * 12) * 8, 5, 2.2, 5, f.t * 6, C.goldLight, R.ink * .6); grestore(); }
  }
  // effects over everything
  for (const p of VFX.puffs) { const k = p.t / p.T, g = (k < .55 ? .6 + k : 1.15 * (1 - (k - .55) / .45)) * p.r * s; toScr(p.x, p.y); R.seed = p.seed; if (g > .5) lumpy(SX, SY - p.z * s, g, g, C.cream, p.seed, .2, R.ink * s * .9); }
  for (const p of VFX.stars) { const k = p.t / p.T; toScr(p.x, p.y); R.seed = 7; inkStar(SX, SY - p.z * s, p.r * s * (1 - k * .6), p.r * s * .45 * (1 - k * .6), 5, p.rot, p.c, R.ink * s * .8); }
  for (const p of VFX.notes) { const k = p.t / p.T; toScr(p.x, p.y); note(SX + Math.sin(p.t * 5 + p.ph) * 8 * s, SY - p.z * s, 1.4 * s * (1 - k * .3), p.c); }
  // falling snow, in screen space
  const W = LAY.W, H = LAY.H;
  for (const f of VFX.snow) ellipse(f.x * W, f.y * H, 2.2 * f.s * Math.max(.7, s), 2.2 * f.s * Math.max(.7, s), col(PAL.cream, .85), col(PAL.cream, .85), 8);
  // the build ring
  if (U.ring.open) drawRing(G, U);
  // candy canes flying to the counter
  for (const c of VFX.canes) { const k = sstep(0, 1, c.t / c.T), x = lerp(c.x, c.tx, k), y = lerp(c.y, c.ty, k) - Math.sin(k * PI) * 60;
    gsave(); gtrans(x, y); grot(k * 5); R.seed = 5; candyCane(1.1 * (1 - k * .3)); grestore(); }
}
// the radial build ring, in screen pixels: discs with the towers themselves as icons
function drawRing(G, U) {
  const g = U.ring, ink = R.ink, pad = G.pads[g.pad];
  R.seed = 44;
  ring(g.cx, g.cy, g.R, 4, col(PAL.ink, .55)); ring(g.cx, g.cy, g.R, 2, col(PAL.cream, .7));
  for (const o of g.opts) {
    const pop = easeOutBack(Math.min(1, U.ringT * 5)), r = 31 * pop, x = lerp(g.cx, o.x, pop), y = lerp(g.cy, o.y, pop), hot = U.ring.hoverKey === o.key;
    inkEllipse(x, y, r + (hot ? 3 : 0), r + (hot ? 3 : 0), o.enabled ? (hot ? C.goldLight : C.cream) : col('#b7a993'), ink * 1.2);
    gsave(); gtrans(x, y + r * .62); gscale(r / 31 * .44);
    if (o.kind === 'build') { const t = { type: o.type, lv: 0, fire: 0, swing: 0, twin: 0 }; DRAW_TOWER[o.type](t, -.2); }
    else if (o.kind === 'up') { const t = { type: pad.tower.type, lv: 1, fire: 0, swing: 0, twin: 0 }; DRAW_TOWER[pad.tower.type](t, -.2); }
    else if (o.kind === 'sell') { gtrans(0, -40); gscale(2.4); candyCane(1); }
    grestore();
    if (o.kind === 'up' && o.enabled) { gsave(); gtrans(x + r * .62, y - r * .62); P[0] = -7; P[1] = 2; P[2] = 0; P[3] = -7; P[4] = 7; P[5] = 2; inkPoly(P, 3, C.green, ink); rect(-3, 1, 6, 7, C.green); grestore(); }
  }
}
