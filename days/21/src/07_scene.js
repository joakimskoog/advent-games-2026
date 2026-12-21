// =====================================================================================
//  Drawing the night. The camera follows you (it settles on the cabin at dawn). Back to front: footprints, branches,
//  stumps and shadows flat on the snow; the cabin's inside (when you're in it, the roof fades away); then everything
//  standing, sorted by where it touches the ground (pines, dead trees, you, the cabin from outside, the furniture);
//  then the walls in front of you indoors, particles, the falling snow, and the way home.
//  The light: the ambient of the hour (dusk, a long blue night, a pink and gold dawn; grey in a storm), and the pools:
//  your lantern, the door lamp, the windows and the doorway (as bright as the fire), the stove and the candles indoors.
// =====================================================================================
const VIEW = { inA: 0, stormV: 0, gustV: 0, prints: [], falls: [], ring: null, finches: [], fin: null, shiver: 0, flashes: [], sled: null };
const sx = x => Math.round(x - CAM.x), sy = y => Math.round(y - CAM.y);
const fireK = () => sat(S.fuel / 45);
// the ambient light at an hour, and the warm haze of dawn
function ambientAt(h) {
  const key = [[15, [0.66, 0.62, 0.78]], [16.2, [0.32, 0.3, 0.48]], [17.4, [0.14, 0.16, 0.32]], [24, [0.13, 0.15, 0.31]], [30.6, [0.13, 0.15, 0.31]], [31.5, [0.46, 0.32, 0.42]], [32.5, [1.0, 0.8, 0.6]], [34, [1.05, 0.9, 0.72]], [40, [1.05, 0.95, 0.85]]];
  for (let i = 1; i < key.length; i++) if (h <= key[i][0]) { const [h0, a] = key[i - 1], [h1, b] = key[i], t = sstep(0, 1, (h - h0) / (h1 - h0)); return a.map((v, k) => lerp(v, b[k], t)); }
  return key[key.length - 1][1];
}
// the cabin sprite's top-left in world px, and where its parts are
const cabX0 = () => CX - SPR.cabin.ax, cabY0 = () => CAB.y1 - 1 - SPR.cabin.ay;
const chimneyXY = () => [cabX0() + EXT.chim[0], cabY0() + EXT.chim[1]];
const lampXY = () => [cabX0() + EXT.lamp[0] + 1, cabY0() + EXT.lamp[1] + 3];

function camUpdate(dt, snap = false) {
  let tx = S.p.x - R.Vw / 2, ty = S.p.y - 8 - R.Vh / 2;
  if (VIEW.fin) { tx = CX - R.Vw / 2; ty = CY - 6 - R.Vh / 2; }
  tx = clamp(tx, -20, WORLD + 20 - R.Vw); ty = clamp(ty, -20, WORLD + 20 - R.Vh);
  if (R.Vw > WORLD + 40) tx = CX - R.Vw / 2; if (R.Vh > WORLD + 40) ty = CY - R.Vh / 2;
  const k = VIEW.fin ? 1.2 : 7;
  CAM.fx = snap ? tx : damp(CAM.fx, tx, k, dt); CAM.fy = snap ? ty : damp(CAM.fy, ty, k, dt);
  const ox = CAM.x, oy = CAM.y; CAM.x = Math.round(CAM.fx); CAM.y = Math.round(CAM.fy);
  return [CAM.x - ox, CAM.y - oy];
}

// ---- lights for this frame (view px)
function sceneLights(t) {
  const L = [], f = fireK(), fl = 1 + 0.05 * Math.sin(t * 13) + 0.04 * Math.sin(t * 7.7 + 1), on = (x, y, r) => x > CAM.x - r && x < CAM.x + R.Vw + r && y > CAM.y - r && y < CAM.y + R.Vh + r;
  // lamps fade as the daylight comes
  const day = 1 - 0.8 * sstep(31.3, 32.8, VIEW.fin ? TUNE.h1 + (G.t - VIEW.fin.t0) * 0.35 : clockH(S.t));
  const add = (x, y, r, k, c) => { k *= day; if (k > 0.01 && on(x, y, r)) L.push([x - CAM.x, y - CAM.y, r, k, c[0], c[1], c[2]]); };
  const p = S.p, ins = inside(p.x, p.y);
  // your lantern (it flickers; smaller in a storm; low indoors where the stove does the work)
  if (G.mode !== 'card') {
    const lx = p.x + (p.face === 1 ? p.fx * 5 : p.face === 2 ? -4 : 5), ly = p.y - 5, dark = S.black > 0;
    add(lx, ly, (ins ? 30 : lanternR()) * fl * (dark ? 0.5 : 1), dark ? 0.45 : ins ? 0.45 : 1.05, [1, 0.8, 0.52]);
  }
  // indoors: the stove, the candles
  if (VIEW.inA > 0.02) {
    add(STOVE.x, STOVE.y + 10, (34 + 46 * f) * fl, (0.3 + 0.8 * f) * VIEW.inA, [1, 0.74, 0.5]);
    add(TABLE.x0 + 8, TABLE.y0 + 1, 17 + Math.sin(t * 9) * 0.8, 0.5 * VIEW.inA, [1, 0.78, 0.48]);
  }
  // outdoors: the door lamp, the windows, the doorway (as bright as the fire)
  const [lx, ly] = lampXY(); add(lx, ly, 30, 0.8, [1, 0.8, 0.5]);
  if (f > 0.02) {
    for (const [wx] of EXT.win) add(cabX0() + wx + 7, CAB.y1 + 6, (16 + 14 * f) * fl, 0.85 * f, [1, 0.68, 0.36]);
    add(CX, CAB.y1 + 4, (14 + 12 * f) * fl, 0.7 * f, [1, 0.62, 0.32]);
  }
  for (const f of S.fires) add(f.x, f.y - 4, (TUNE.fire.r + 12) * fl * (0.6 + 0.4 * sat(f.life / 12)), 0.85, [1, 0.66, 0.36]);
  for (const q of VIEW.flashes) add(q.x, q.y, q.r, q.k * sat(q.life / q.max), q.c);
  return L.slice(0, NLIGHT);
}

// ---- the flat things on the snow
function drawFlat() {
  const D = SPR.dot, ox = CAM.x, oy = CAM.y, now = S.t, life = 40;
  for (const q of VIEW.prints) {
    const age = now - q.t, a = 0.5 * sat(1 - age / life) * (q.storm ? sat(1 - age / 8) : 1);
    const x = q.x - ox, y = q.y - oy; if (a <= 0.02 || x < -2 || y < -2 || x > R.Vw + 2 || y > R.Vh + 2) continue;
    quad(Math.round(x), Math.round(y), 2, 1, D.x, D.y, 1, 1, tint(0.3, 0.36, 0.6, a));
  }
  for (const b of S.branches) { const x = b.x - ox, y = b.y - oy; if (x > -8 && y > -8 && x < R.Vw + 8 && y < R.Vh + 8) spr(SPR.branch[b.a], x, y); }
  for (const l of S.logs) { const x = l.x - ox, y = l.y - oy; if (x > -8 && y > -8 && x < R.Vw + 8 && y < R.Vh + 8) { spr(SPR.shadowS, x, y + 1); spr(SPR.logLie[l.a], x, y); } }
  for (const t of S.trees) if (t.s) { const x = t.x - ox, y = t.y - oy; if (x > -10 && y > -10 && x < R.Vw + 10 && y < R.Vh + 10) { spr(SPR.shadowS, x + 1, y + 2); spr(SPR.stump, x, y + 1); } }
  if (VIEW.ring) { const r = VIEW.ring, a = sat(1 - (G.t - r.t0) / 0.6); if (a > 0) spr(SPR.ring, r.x - ox, r.y - oy, scaleA(tint(1, 0.9, 0.6), a * 0.8), FX_EMIT); }
}
// ---- the cabin's inside: floor, rug, the north wall (behind everything indoors)
function drawInterior() {
  const x0 = CAB.x0 + CAB.side, y0 = CAB.y0 + CAB.north;
  spr(SPR.floor, sx(x0), sy(y0));
  spr(SPR.rug, sx(CX - 2), sy(370));
  spr(SPR.wallN, sx(CAB.x0), sy(CAB.y0));
}
// the walls in front of you indoors: the south wall's top (the doorway open), the side walls' tops
function drawWallsFront() {
  spr(SPR.wallS, sx(CAB.x0), sy(CAB.y1 - CAB.south));
  spr(SPR.wallV, sx(CAB.x0), sy(CAB.y0)); spr(SPR.wallV, sx(CAB.x1 - CAB.side), sy(CAB.y0));
}
// the furniture, each drawn where it stands (sorted with you)
function furniture(list) {
  const t = G.t, f = fireK();
  list.push([STOVE.y1, () => {
    const by = STOVE.y1 + 1, top = by - SPR.stove.ay;
    spr(SPR.stoveL[upLv(S, 'stove')], sx(STOVE.x), sy(by));
    const k = sat(S.fuel / 30) * (0.75 + 0.25 * Math.sin(t * 17) * Math.sin(t * 6.3));
    if (S.fuel > 0) { const fs = SPR.stoveFire, hh = Math.max(1, Math.round(4 * (0.4 + 0.6 * sat(S.fuel / 25)))); quad(sx(STOVE.x - 4), sy(top + 16 + 4 - hh), 8, hh, fs.x, fs.y + 4 - hh, fs.w, hh, scaleA(WHITE, 0.35 + 0.65 * k), FX_EMIT); }
  }]);
  list.push([WOODBOX.y1, () => {
    const cx = (WOODBOX.x0 + WOODBOX.x1) / 2, top = WOODBOX.y1 - 12;
    // the pile shows above the rim: logs (end on) in a row of three, then sticks
    let k = 0; const at = () => { const r = Math.floor(k / 3), c = k % 3; k++; return [cx - 6 + c * 6 + (r % 2) * 3, top - r * 4]; };
    for (let i = 0; i < S.box.l; i++) { const [x, y] = at(); spr(SPR.logEnd, sx(x), sy(y)); }
    for (let i = 0; i < S.box.b; i++) { const [x, y] = at(); spr(SPR.stickEnd, sx(x), sy(y + 1)); }
    spr(SPR.woodbox, sx(cx), sy(WOODBOX.y1));
  }]);
  list.push([BED.y1, () => spr(SPR.bed, sx(BED.x0), sy(BED.y1))]);
  list.push([BENCH.y1, () => spr(SPR.bench, sx(BENCH.x0), sy(BENCH.y1 + 1))]);
  list.push([TABLE.y1, () => {
    spr(SPR.table, sx(TABLE.x0), sy(TABLE.y1 + 1));
    for (let i = 0; i < 4; i++) { const fx = Math.sin(t * 11 + i * 2) > 0.6 ? 1 : 0; quad(sx(TABLE.x0 + 4 + i * 3), sy(TABLE.y1 + 1 - 13 + 0) - fx, 1, 2, SPR.flame.x, SPR.flame.y, 1, 2, WHITE, FX_EMIT); }
  }]);
  list.push([BED.y1 + 6, () => spr(SPR.goat, sx(BED.x0 + 9), sy(BED.y1 + 7))]);
  // the cat: asleep, breathing; sitting up and calling when the fire is low
  list.push([359, () => {
    const low = S.fuel < 22 && !S.won;
    if (low) spr(SPR.catSit[(G.t % 2.2) < 0.4 ? 1 : 0], sx(343), sy(360));
    else spr(SPR.catSleep[Math.sin(t * 2) > 0 ? 1 : 0], sx(343), sy(360));
  }]);
  void f;
}
// ---- you
function drawHero() {
  const p = S.p, x = sx(p.x) + (VIEW.shiver > 0 ? (Math.sin(G.t * 60) > 0 ? 1 : 0) : 0), y = sy(p.y);
  if (S.black > 0) { spr(SPR.shadow, x, y + 1); spr(SPR.heroDown, x, y + 1); return; }
  // in deep snow you sink to your shins (the bottom rows of the sprite hidden, a ring of snow round your legs)
  const sink = inside(p.x, p.y) ? 0 : Math.round(depthAt(S, p.x, p.y + 1) * 3.4);
  spr(SPR.shadowS, x, y);
  const chopping = S.act, face = chopping ? 1 : p.face, flip = face === 1 && p.fx < 0;
  const frame = S.moving ? 1 + (Math.floor(S.walk / 5) % 2) : 0;
  const s = SPR.heroL[upLv(S, 'warm')][face][frame];
  // the lantern: on your right (front), in your hand ahead of you (side), on the left (back)
  const lx = face === 0 ? x + 5 : face === 1 ? x + p.fx * 5 : x - 5, ly = y - 7 + (S.moving && frame === 1 ? 1 : 0);
  const lant = () => { spr(SPR.lantern, lx, ly); quad(lx - 0 + (face === 1 && p.fx < 0 ? 0 : 0), ly + 2, 1, 2, SPR.lanternLit.x, SPR.lanternLit.y, 1, 2, WHITE, FX_EMIT); };
  if (face === 2) lant();
  sprRows(s, x, y, s.h - sink, WHITE, 0, flip);
  if (sink >= 2) { rect(x - 4, y - sink + 1, 9, 1, C.snow); rect(x - 3, y - sink + 2, 7, 1, C.snowS); }
  if (chopping) {
    const up = (S.t % 0.42) < 0.21, a = up ? SPR.axeUp : SPR.axeDown;
    spr(a, x + p.fx * 2, y - 6, WHITE, 0, p.fx < 0);
  } else if (face !== 2) lant();
}
// the sled: it trails behind you on its rope, the wood stacked on it
function sledUpdate(snap) {
  const p = S.p, L = 17;   // the rope: long enough that the sled (16 px) never covers you
  if (!VIEW.sled || snap) { VIEW.sled = { x: p.x + L, y: p.y }; return; }
  if (S.black > 0) return;
  const q = VIEW.sled;
  // indoors it waits by the door (you carry the wood in); outside it trails on its rope
  q.parked = inside(p.x, p.y);
  if (q.parked) { q.x = DOOR.x + 15; q.y = DOOR.y + 1; return; }
  const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
  if (d > L) { q.x = p.x + dx / d * L; q.y = p.y + dy / d * L; }
}
function drawSled() {
  const q = VIEW.sled, p = S.p; if (!q) return;
  const a = q.parked ? -PI / 2 : Math.atan2(p.y - q.y, p.x - q.x), i = ((Math.round(a / TAU * 16) % 16) + 16) % 16, ca = Math.cos(a), sa = Math.sin(a);
  const sink = inside(q.x, q.y) ? 0 : Math.round(depthAt(S, q.x, q.y) * 2);
  // the rope, from the front of the sled to your hand
  const hx = p.x - ca * 2, hy = p.y - 5, fx = q.x + ca * 7, fy = q.y + sa * 4 - 1, n = Math.ceil(Math.hypot(hx - fx, hy - fy));
  if (!q.parked) for (let k = 1; k < n; k++) { const t = k / n, sag = Math.sin(t * PI) * 1.5; quad(sx(fx + (hx - fx) * t), sy(fy + (hy - fy) * t + sag), 1, 1, SPR.dot.x, SPR.dot.y, 1, 1, col('#c8a878')); }
  spr(SPR.shadowS, sx(q.x), sy(q.y + 2));
  sprRows(SPR.sled[i], sx(q.x), sy(q.y), SPR.sled[i].h - sink);
  // the load: logs stacked crosswise, branches on top
  let k = 0;
  const at = () => { const r = Math.floor(k / 2), c = k % 2; k++; return [q.x + ca * (c ? 2 : -3), q.y + sa * (c ? 2 : -3) - 2 - r * 3]; };
  for (let j = 0; j < S.carry.l; j++) { const [x, y] = at(); spr(SPR.logS, sx(x), sy(y)); }
  for (let j = 0; j < S.carry.b; j++) { const [x, y] = at(); spr(SPR.stickS, sx(x), sy(y)); }
}
// a dead tree: standing (a glint when you could chop it), its progress while you chop
function drawDead(i) {
  const t = S.trees[i], x = sx(t.x), y = sy(t.y), shake = t.chop > 0 && S.chopI === i ? (Math.floor(G.t * 30) % 2 ? 1 : -1) : 0;
  const near = G.hoverTree === i || (S.chopI < 0 && G.nearTree === i);
  spr(t.size === 3 ? SPR.shadowL0 : SPR.shadow, x + 2, y + 1);
  spr(SPR.dead[t.size][t.v], x + shake, y, WHITE, near ? FX(0.12 + 0.08 * Math.sin(G.t * 6)) : 0);
  if (t.chop > 0) {
    const f = sat(t.chop / chopOf(S, t)), w = 8 + t.size * 3, top = y - SPR.deadH[t.size] - 5;
    rect(x - w / 2 - 1, top, w + 2, 4, C.ink, FX_EMIT); rect(x - w / 2, top + 1, w, 2, tint(0.2, 0.15, 0.25), FX_EMIT); rect(x - w / 2, top + 1, Math.round(w * f), 2, C.gold, FX_EMIT);
  }
}
function drawFalls(list) {
  for (const q of VIEW.falls) {
    const u = (G.t - q.t0) / 0.5; if (u > 1.25) continue;
    list.push([q.y + 0.5, () => {
      const fr = SPR.fall[q.size][q.v], k = Math.min(3, Math.floor(easeIn(sat(u)) * 4)), a = u > 1 ? sat(1 - (u - 1) / 0.25) : 1;
      spr(fr[k], sx(q.x), sy(q.y), scaleA(WHITE, a), 0, q.dir < 0);
    }]);
  }
}
// bullfinches at dawn: they flutter down by the door and hop about
function drawFinches(list) {
  for (const b of VIEW.finches) {
    const u = sat((G.t - b.t0) / 1.2); if (u <= 0) continue;
    const x = lerp(b.x0, b.x, easeOut(u)), y = lerp(b.y0, b.y, easeOut(u)) - (u >= 1 ? Math.max(0, Math.sin((G.t + b.ph) * 7)) * 2 : Math.sin(u * PI) * 10);
    list.push([b.y, () => { if (u >= 1) spr(SPR.shadowS, sx(x), sy(b.y + 1)); spr(SPR.finch[u < 1 || Math.sin((G.t + b.ph) * 7) > 0.7 ? 1 : 0], sx(x), sy(y), WHITE, 0, b.flip); }]);
  }
}
function drawWorld() {
  const t = G.t;
  drawFlat();
  const showIn = VIEW.inA > 0.01;
  if (showIn) drawInterior();
  const list = [], vis = (x, y, up = 40) => x > CAM.x - 24 && x < CAM.x + R.Vw + 24 && y > CAM.y - 6 && y < CAM.y + R.Vh + up;
  for (const q of W.pines) if (vis(q.x, q.y)) list.push([q.y, () => { spr(SPR.shadow, sx(q.x) + 2, sy(q.y) + 1); spr(SPR.pine[q.v], sx(q.x), sy(q.y)); }]);
  S.trees.forEach((tr, i) => { if (!tr.s && vis(tr.x, tr.y)) list.push([tr.y, () => drawDead(i)]); });
  drawFalls(list);
  for (const f of S.fires) if (vis(f.x, f.y)) list.push([f.y, () => {
    spr(SPR.firePit, sx(f.x), sy(f.y));
    const k = sat(f.life / 12);   // it dies down at the end
    spr(SPR.flames[Math.floor(G.t * 8 + f.x) % 2], sx(f.x), sy(f.y - 3), scaleA(WHITE, 0.4 + 0.6 * k), FX_EMIT);
  }]);
  list.push([S.p.y, drawHero]);
  if (G.mode !== 'card' && VIEW.sled) list.push([VIEW.sled.y, drawSled]);
  if (showIn) furniture(list);
  if (VIEW.inA < 0.99) list.push([CAB.y1 - 1, () => {
    ALPHA = 1 - VIEW.inA;
    spr(SPR.shadowL, CX + 3, CAB.y1 + 1);
    spr(SPR.cabin, sx(CX), sy(CAB.y1 - 1));
    // the windows and the doorway glow as bright as the fire; the door lamp is always lit
    const f = fireK(), fl = 0.8 + 0.2 * Math.sin(t * 9) * Math.sin(t * 5.3), X0 = cabX0(), Y0 = cabY0();
    for (const [wx, wy] of EXT.win) spr(SPR.winGlow, sx(X0 + wx), sy(Y0 + wy), scaleA(WHITE, 0.25 + 0.75 * f * fl), FX_EMIT);
    spr(SPR.doorGlow, sx(X0 + EXT.door[0]), sy(Y0 + EXT.door[1]), scaleA(WHITE, 0.3 + 0.7 * f * fl), FX_EMIT);
    const [lx, ly] = lampXY(); spr(SPR.lampLit, sx(lx - 1), sy(ly - 2), WHITE, FX_EMIT);
    ALPHA = 1;
  }]);
  drawFinches(list);
  list.sort((a, b) => a[0] - b[0]);
  for (const [, f] of list) f();
  if (showIn) { ALPHA = VIEW.inA < 1 ? sat(VIEW.inA * 1.5) : 1; drawWallsFront(); ALPHA = 1; }
  drawParts();
  drawPops();
}
// the way home: an arrow at the edge of the view pointing at the door, when you're cold, a storm is near, or it's dark and far
function drawHomeArrow() {
  if (G.mode !== 'play' || S.black > 0 || inside(S.p.x, S.p.y)) return;
  const d = Math.hypot(S.p.x - DOOR.x, S.p.y - DOOR.y), ns = nextStorm();
  if (d < 70 || !(S.warmth < 45 || stormOn() || ns < warnLead() || d > 230)) return;
  const tx = DOOR.x - CAM.x, ty = DOOR.y - CAM.y;
  if (tx > 8 && ty > 8 && tx < R.Vw - 8 && ty < R.Vh - 8) return;
  const cx = R.Vw / 2, cy = R.Vh / 2, a = Math.atan2(ty - cy, tx - cx), m = Math.min((R.Vw / 2 - 14) / Math.abs(Math.cos(a) || 1e-6), (R.Vh / 2 - 14) / Math.abs(Math.sin(a) || 1e-6));
  const urgent = S.warmth < 30 || stormOn(), k = urgent ? 0.65 + 0.35 * Math.sin(G.t * 8) : 0.75;
  const i = ((Math.round(a / TAU * 16) % 16) + 16) % 16;
  spr(SPR.arrow[i], cx + Math.cos(a) * m, cy + Math.sin(a) * m, scaleA(urgent ? tint(1, 0.6, 0.4) : tint(1, 0.85, 0.55), k), FX_EMIT);
}
