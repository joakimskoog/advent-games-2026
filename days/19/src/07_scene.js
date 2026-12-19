// =====================================================================================
//  Layout, camera and drawing. The game pixel is a whole number of device pixels, picked so the yard
//  fits: about 250 x 215 game pixels in landscape (wide windows see more of the yard either side),
//  exactly 240 wide in portrait (a fractional pixel), so the sill, the whole crane and Santa's four reindeer fit across (more sky above). The camera doesn't move: the ground sits at the bottom.
//  Drawing, back to front: the backdrop (shader), far snow, pines and the North Pole, lanterns, the
//  workshop, the crane's posts and beam, the gold line, the sleigh's far rim, the reindeer, the
//  presents (turned as they tumble), Santa, the sleigh's near side, the elves, the cab, rope and hook
//  with its present, the next present on the sill, the windsock, particles, pops, the hold meter,
//  near snow.
// =====================================================================================
const LAY = { portrait: false, css: null, moon: [0, 0], ground: 0 };
const CAM = { x: 0, y: 0 };
const POST_L = 4.6, POST_R = 16.0, BEAM_X0 = 4.1, BEAM_X1 = 16.6;
// the HTML's rects in CSS pixels, for a window cw x ch with safe insets ins
function cssLayout(cw, ch, ins, portrait) {
  const l = ins.l, t = ins.t, r = cw - ins.r, b = ch - ins.b, W = r - l, H = b - t, m = portrait ? 8 : 10;
  const hh = Math.round(clamp(Math.min(W, H) * 0.075, 28, 42)), bw = Math.round(clamp(Math.min(W, H) * 0.1, 40, 56));
  const bar = { x: r - m - 3 * bw - 12, y: t + m, w: 3 * bw + 12, h: bw, bw };
  const hud = { x: l + m, y: t + m, w: bar.x - m - (l + m), h: hh };
  return { l, t, r, b, W, H, m, hh, bar, hud };
}
function pickLayout(cw, ch, ins, dpr) {
  const force = DEV ? PARAMS.get('side') : null;
  const portrait = force ? force === 'port' : ch > cw * 1.05;
  LAY.css = cssLayout(cw, ch, ins, portrait);
  const dw = cw * dpr, dh = ch * dpr;
  // portrait is narrow: the yard is fitted to the width exactly (a fractional pixel; at 4 to 6 device pixels per game pixel
  // the odd wider column doesn't show), so it fills the phone edge to edge
  const dps = portrait ? Math.max(1, Math.min(dw / 240, dh / 300)) : Math.max(1, Math.floor(Math.min(dw / 250, dh / 215)));
  return { portrait, dps };
}
function layout() {
  const c = LAY.css, g = v => v / R.px;
  // the yard's middle in the middle of the screen; the ground near the bottom
  CAM.x = Math.round((LAY.portrait ? 10.5 : 10.6) * M - R.Vw / 2);
  CAM.y = Math.round((GROUND_Y + (LAY.portrait ? 1.6 : 1.0)) * M - R.Vh);
  LAY.ground = Math.round(GROUND_Y * M - CAM.y);
  LAY.moon = [Math.round(LAY.portrait ? R.Vw * 0.24 : R.Vw * 0.86), Math.round(clamp(g(c.hud.y + c.hud.h) + 22, 22, R.Vh * 0.4))];
  placeHtml();
}
function placeHtml() {
  const c = LAY.css, P = LAY.portrait;
  const put = (el, q) => Object.assign(el.style, { left: q.x + 'px', top: q.y + 'px', width: q.w != null ? q.w + 'px' : '', height: q.h != null ? q.h + 'px' : '' });
  const hud = $('hud'); put(hud, { x: c.hud.x, y: c.hud.y, w: c.hud.w });
  hud.style.setProperty('--hh', c.hh + 'px'); hud.style.setProperty('--hv', Math.round(c.hh * 0.56) + 'px'); hud.style.setProperty('--hl', Math.round(clamp(c.hh * 0.38, 11, 16)) + 'px');
  const bar = $('bar'); put(bar, { x: c.bar.x, y: c.bar.y }); bar.style.setProperty('--bw', c.bar.bw + 'px');
  // the tip: under the HUD, in the sky
  const tip = $('tip'), tw = Math.min(c.W - 2 * c.m, 640);
  const top = P ? c.hud.y + Math.max(c.hh * 2.4, c.bar.bw) + 10 : c.hud.y + Math.max(c.hh, c.bar.bw) + 8;
  Object.assign(tip.style, { left: (c.l + (c.W - tw) / 2) + 'px', width: tw + 'px', top: top + 'px' });
  tip.style.setProperty('--ts', Math.round(P ? clamp(c.W * 0.042, 14, 20) : clamp(c.H * 0.034, 13, 20)) + 'px');
  const q = { x: c.l + (c.W - Math.min(c.W - 16, 440)) / 2, y: c.t + c.H * 0.12, w: Math.min(c.W - 16, 440), h: c.H * 0.8 };
  const res = $('res'); put(res, q);
  const k = Math.min(q.w / 360, q.h / 320);
  res.style.setProperty('--rh', Math.round(clamp(34 * k, 24, 44)) + 'px'); res.style.setProperty('--rt', Math.round(clamp(18 * k, 14, 22)) + 'px');
  res.style.setProperty('--rs', Math.round(clamp(14 * k, 12, 17)) + 'px'); res.style.setProperty('--rb', Math.round(clamp(25 * k, 19, 30)) + 'px');
  $('lv').style.setProperty('--cols', innerWidth < innerHeight ? 2 : 4);
}
// world metres to screen game pixels
const sx = m => Math.round(m * M - CAM.x), sy = m => Math.round(m * M - CAM.y);

// ---- the scenery
const PINES = [[-15, 1], [-12.5, 2], [-10, 0], [-8, 2], [-6.2, 1], [19.8, 0], [21.2, 1], [24.4, 2], [27.5, 1], [30, 2], [33, 0]];
const LAMPS = [-5.2, 18.6, 26];
function drawScenery() {
  const gy = GROUND_Y + 0.05;
  for (const [x, k] of PINES) spr(SPR.pines[k], sx(x), sy(gy));
  spr(SPR.pole, sx(22.8), sy(gy)); glow(sx(22.8), sy(gy) - 59, 9, scaleA(tint(1, 0.85, 0.4), 0.35));
  spr(SPR.sign, sx(25.6), sy(gy));
  for (const x of LAMPS) { spr(SPR.lamp, sx(x), sy(gy)); rect(sx(x) - 2, sy(gy) - 30, 5, 6, C.warm, FX_EMIT); glow(sx(x), sy(gy) - 27, 14, scaleA(tint(1, 0.75, 0.4), 0.45)); }
  // the little tree by the workshop, its lights twinkling
  const tx = sx(-4.4), ty = sy(gy);
  spr(SPR.xtree, tx, ty);
  SPR.xtreeLights.forEach(([dx, dy, k], j) => rect(tx + dx, ty + dy, 1, 1, scaleA([C.redL, C.gold, C.pB, C.greenL][k], 0.55 + 0.45 * Math.sin(G.t * 2.6 + j * 1.9)), FX_EMIT));
  spr(SPR.star, tx, ty - 44, WHITE, FX_EMIT); glow(tx, ty - 44, 8, scaleA(tint(1, 0.85, 0.4), 0.5));
  // the workshop, its windows glowing
  const s = SPR.shop, wx = sx(SHOP.x0), wy = sy(SHOP.top);
  spr(s, wx, wy);
  glow(sx(-1.1), sy(GROUND_Y - 1.2), 26, scaleA(tint(1, 0.7, 0.35), 0.3));
  glow(sx(2.5), sy(SHOP.sillY - 0.8), 16, scaleA(tint(1, 0.75, 0.4), 0.3));
}
// the crane: two lattice posts, the striped beam, a garland of lights along it
function drawCrane() {
  const top = sy(RAIL_Y) - 6, bot = sy(GROUND_Y);
  for (const px of [POST_L, POST_R]) {
    const x = sx(px) - 5;
    for (let y = top + 6; y < bot; y += 10) quad(x, y, 10, Math.min(10, bot - y), SPR.post.x, SPR.post.y, 10, Math.min(10, bot - y));
    rect(x - 2, bot - 2, 14, 3, C.woodDD);
  }
  for (let x = sx(BEAM_X0); x < sx(BEAM_X1); x += 8) quad(x, top, Math.min(8, sx(BEAM_X1) - x), 7, SPR.beam.x, SPR.beam.y, Math.min(8, sx(BEAM_X1) - x), 7);
  rect(sx(BEAM_X0) - 1, top, 1, 7, C.ink); rect(sx(BEAM_X1), top, 1, 7, C.ink);
  // the garland under the beam
  const x0 = BEAM_X0 + 0.3, x1 = BEAM_X1 - 0.3, n = 9;
  for (let k = 0; k < n; k++) {
    const a = x0 + (x1 - x0) * k / n, b = x0 + (x1 - x0) * (k + 1) / n;
    for (let j = 0; j <= 10; j++) { const u = j / 10, x = lerp(a, b, u); rect(sx(x), top + 8 + Math.round(Math.sin(u * PI) * 4), 1, 1, C.pineD); }
    const lx = sx((a + b) / 2), ly = top + 12;
    rect(lx, ly, 2, 2, scaleA([C.redL, C.gold, C.greenL, C.pB][k % 4], 0.6 + 0.4 * Math.sin(G.t * 3 + k * 1.3)), FX_EMIT);
  }
}
// the windsock on the right post: hangs limp when calm, streams out ahead of a gust (it turns first)
function drawSock(W) {
  const V = G.vis, px = sx(POST_R) + 3, py = sy(RAIL_Y) - 6;
  rect(px, py - 12, 1, 12, C.ironL); rect(px - 1, py - 13, 3, 1, C.ironD);
  const k = V.sock, ang = PI / 2 - clamp(Math.abs(k), 0, 1) * 1.35 + Math.sin(G.t * 7) * 0.08 * Math.abs(k), dir = k < 0 ? -1 : 1;
  for (let i = 0; i < 5; i++) {
    const d = 2 + i * 2.6, x = px + Math.cos(ang) * d * dir, y = py - 11 + Math.sin(ang) * d, s = i < 2 ? 3 : 2;
    rect(x - 1, y - 1, s + 1, s + 1, C.ink); rect(x, y, s - 1 + 1, s - 1 + 1, i % 2 ? C.snow : C.red);
  }
}
// the gold line across the sleigh, with a star at each end; brighter while the pile is over it
function drawLine(W) {
  const y = sy(W.line), x0 = sx(SLEIGH_X - W.deckHW - 0.7), x1 = sx(SLEIGH_X + W.deckHW + 0.7);
  const on = W.above, c = on ? tint(0.7, 1, 0.6, 0.95) : tint(1, 0.82, 0.3, 0.85);
  const off = Math.floor(G.t * 10) % 8;
  for (let x = x0; x < x1; x++) if ((x - x0 + off) % 8 < 5) rect(x, y, 1, 1, c, FX_EMIT);
  for (const x of [x0 - 5, x1 + 5]) { glow(x, y, on ? 12 : 9, scaleA(on ? tint(0.6, 1, 0.5) : tint(1, 0.8, 0.35), 0.5)); spr(SPR.star, x, y, WHITE, FX_EMIT); }
}
// reindeer: where each stands, from the sleigh's front, and its pose
function deerSpots(W) {
  const L = W.L, n = L.deer, front = SLEIGH_X + W.deckHW + 1.9;
  const out = [];
  if (n === 4) for (let k = 0; k < 2; k++) { out.push({ x: front + k * 2.3 + 0.25, far: true, k: k * 2 }); out.push({ x: front + k * 2.3, far: false, k: k * 2 + 1 }); }
  else for (let k = 0; k < n; k++) out.push({ x: front + k * 2.3, far: false, k });
  return out;
}
function drawDeer(W) {
  const t = G.t, gy = GROUND_Y, fr = W.L.deer === 1;
  for (const d of deerSpots(W)) {
    let pose = 'stand', lift = 0;
    const x = d.x + W.offX;
    if (W.state === 'intro') pose = Math.floor(t * 8 + d.k) % 2 ? 'trot0' : 'trot1';
    else if (W.won) { const k = W.wonT; pose = k < 0.35 ? 'stamp' : k < 0.6 ? 'leap' : Math.floor(t * 9 + d.k) % 2 ? 'fly0' : 'fly1'; lift = -W.offY * (1 + d.k * 0.05) + (k > 0.35 ? 0.15 : 0); }
    else if (W.L.bob) { const ph = ((W.t - TUNE.intro) / W.L.bob[1] + d.k * 0.25) % 1; pose = ph < 0.25 ? 'stamp' : 'stand'; }
    else if ((t * 0.37 + d.k * 0.29) % 3 < 0.25) pose = 'stamp';
    const X = sx(x), Y = sy(gy - lift) + (d.far ? -3 : 0);
    // the traces back to the sleigh's dash
    const fx = sx(SLEIGH_X + W.deckHW + 1.2 + W.offX), fy = sy(DECK_TOP - 0.1 + W.offY);
    const cx = X + 6, cy = Y - 13;
    if (X < -40 || X > R.Vw + 40 || Y < -40 || Y > R.Vh + 60) continue;
    const n = Math.min(120, Math.max(Math.abs(cx - fx), Math.abs(cy - fy), 1));
    for (let i = 0; i <= n; i += 1) rect(Math.round(lerp(fx, cx, i / n)), Math.round(lerp(fy, cy, i / n)), 1, 1, d.far ? C.woodDD : C.woodD);
    spr(SPR.deer[pose + (d.far ? 'F' : '')], X, Y);
    void fr;
  }
}
// presents: the pile, the lost ones fading in the snow
function drawPresents(W) {
  for (const b of W.bodies) {
    if (!b.present) continue;
    const a = b.lost ? sat(1 - b.fade / 2.5) : 1;
    const s = presentSpr(specOf(b));
    const fx = b.flash > 0 ? FX(b.flash) : 0;
    quadR(s, b.x * M - CAM.x, b.y * M - CAM.y, b.a, scaleA(WHITE, a), fx);
    if (b.kind === 'jack' && b.pop > 0) {
      // the jack pops out of the lid, standing up out of the box's top edge
      const h = SPR.jackHead, up = Math.sin(sat(b.pop / 0.6) * PI), ca = Math.cos(b.a), sa = Math.sin(b.a);
      const tx = b.x * M + sa * b.hh * M, ty = b.y * M - ca * b.hh * M;
      quadR(h, tx - CAM.x, ty - CAM.y, b.a, WHITE, 0, h.ax, h.h - 1 - Math.round(up * 6) + 6);
    }
    if (b.kind === 'foil' && !b.lost && hash2(b.pid, Math.floor(G.t * 3)) > 0.93) part({ k: 'twinkle', x: b.x * M + vr(-b.hw, b.hw) * M, y: b.y * M + vr(-b.hh, b.hh) * M, life: 0.45, c: C.foilL, add: true, s: 1 });
  }
}
function drawSleigh(W, layer) {
  const s = sleighSpr(W.L), X = sx(SLEIGH_X + W.offX), Y = sy(DECK_TOP + W.offY);
  if (layer === 'back') { quadR(s.back, X, Y, W.won ? W.tilt : 0); return; }
  if (W.L.santa) {
    const ca = Math.cos(W.won ? W.tilt : 0), sa = Math.sin(W.won ? W.tilt : 0), dx = (W.deckHW + 0.75) * M;
    quadR(G.vis.santaWave > 0 || W.won ? SPR.santa.wave : SPR.santa.sit, X + dx * ca, Y + dx * sa + 2, W.won ? W.tilt : 0);
  }
  quadR(s.front, X, Y, W.won ? W.tilt : 0);
}
// the cab on the beam, the elf in it, the rope and the hook, and what it holds (or the next present on its way out)
function drawCab(W) {
  const V = G.vis, hx = sx(W.hookX), cy = sy(HOOK_Y), hy = sy(HOOK_Y + ROPE);
  // the elf in the window: bobbing along, cheering when a sleigh is loaded
  const e = V.elfT > 0 && V.elfMood === 'cheer' ? SPR.elf.cheer : V.elfT > 0 && V.elfMood === 'worry' ? SPR.elf.worry : G.t % 3.7 < 0.12 ? SPR.elf.blink : SPR.elf.stand;
  spr(SPR.cab, hx, cy);
  quad(hx - 6 + (W.hookVx > 0 ? 1 : -1), cy - 13 + Math.round(Math.sin(G.t * 5)), 13, 9, e.x, e.y, 13, 9);
  rect(hx - 7, cy - 13 + 7, 14, 1, C.warmD);
  glow(hx, cy - 8, 10, scaleA(tint(1, 0.8, 0.4), 0.25));
  rect(hx, cy, 1, hy - cy, C.ink2);
  spr(W.held ? SPR.hookShut : SPR.hook, hx, hy - 2);
  if (W.held) {
    const p = W.held, s = presentSpr(specOf(p)), k = V.heldPop;
    const tilt = -W.hookVx * 0.012;     // it trails the swing a little
    if (k >= 1) quadR(s, W.hookX * M - CAM.x - Math.sin(tilt) * p.hh * M, (HOOK_Y + ROPE + p.hh) * M - CAM.y, tilt);
    else sprS(s, hx, sy(HOOK_Y + ROPE + p.hh), 0.6 + 0.4 * easeOut(k));
    drawGuide(W);
  } else if (W.state === 'play' && W.hold <= 0 && W.queue[0]) {
    // the next present flies out from the sill to the hook
    const p = W.queue[0], s = presentSpr(specOf(p)), u = easeInOut(1 - W.reload / TUNE.reload);
    const x0 = SHOP.x1 - 0.1 - p.hw * Math.min(1, 1.5 / (p.hw * 2)), y0 = SHOP.sillY - p.hh, x1 = W.hookX, y1 = HOOK_Y + ROPE + p.hh;
    quadR(s, lerp(x0, x1, u) * M - CAM.x, (lerp(y0, y1, u) - Math.sin(u * PI) * 1.2) * M - CAM.y, Math.sin(u * PI) * 0.4);
  }
}
// the next present, waiting on the sill
function drawNext(W) {
  const p = W.held || W.state !== 'play' ? W.queue[0] : W.queue[1];
  if (!p) return;
  const s = presentSpr(specOf(p)), k = G.vis.nextPop;
  const sc = Math.min(1, 1.5 / (p.hw * 2)) * (0.5 + 0.5 * easeOut(k));
  const X = Math.round(sx(SHOP.x1 - 0.1) - p.hw * M * sc), Y = sy(SHOP.sillY);
  sprS(s, X, Y - Math.round(p.hh * M * sc), sc);
  drawText('NEXT', X, Y + 5, scaleA(C.cream, 0.85), 1);
}
// the first presents of the first sleigh show where they would land: a dotted arc
function drawGuide(W) {
  if (W.i !== 0 || W.dropped >= 3 || !W.held) return;
  const pts = landingPath(W, 0.06);
  pts.forEach(([x, y], k) => { if (k % 2 === 0 && k > 1) rect(sx(x), sy(y), 1, 1, scaleA(C.goldL, 0.35 + 0.5 * (k / pts.length)), FX_EMIT); });
  const [lx, ly] = pts[pts.length - 1];
  rect(sx(lx - W.held.hw), sy(ly), Math.round(W.held.hw * 2 * M), 1, scaleA(C.goldL, 0.8), FX_EMIT);
}
// the elves by the workshop door, reacting
function drawElves(W) {
  const V = G.vis, gy = sy(GROUND_Y + 0.05);
  [[-2.1, 0], [0.1, 1]].forEach(([x, k]) => {
    let e = SPR.elf.stand, hop = 0;
    if (V.elfT > 0 && V.elfMood === 'cheer') { e = SPR.elf.cheer; hop = -Math.round(Math.abs(Math.sin(G.t * 9 + k)) * 3); }
    else if (V.elfT > 0 && V.elfMood === 'worry') e = SPR.elf.worry;
    else if ((G.t + k * 1.7) % 5 < 0.12) e = SPR.elf.blink;
    else if (k === 1 && W.state === 'intro') e = SPR.elf.wave;
    spr(e, sx(x), gy + hop);
  });
}
// over the line: a bar filling for the hold, and the seconds left
function drawHold(W) {
  if (!W.above || W.won) return;
  const x = sx(SLEIGH_X + W.offX), y = sy(Math.min(W.top, W.line)) - 14;
  const k = W.hold / TUNE.holdTime, w = 30;
  rect(x - w / 2 - 1, y - 1, w + 2, 5, C.ink); rect(x - w / 2, y, w, 3, tint(0.2, 0.22, 0.4));
  rect(x - w / 2, y, Math.round(w * k), 3, W.still ? tint(0.5, 1, 0.55) : tint(1, 0.6, 0.4), FX_EMIT);
  const n = Math.ceil(TUNE.holdTime - W.hold - 1e-6);
  drawText(W.still && W.hold > 0 ? String(n) : 'HOLD', x, y - 9, W.still ? tint(0.75, 1, 0.75) : tint(1, 0.85, 0.6), W.still && W.hold > 0 ? 2 : 1);
}
// the finale: the sleigh crosses the moon, small and dark
function drawFinale() {
  const F = G.fin; if (!F) return;
  const u = (G.t - F.t0 - 3.2) / 5;
  if (u < 0 || u > 1) return;
  const [mx, my] = LAY.moon, x = lerp(mx - 70, mx + 70, u), y = my + 10 - Math.sin(u * PI) * 22;
  const dark = tint(0.08, 0.08, 0.2, 0.95), ph = Math.floor(G.t * 9) % 2 ? 'fly0' : 'fly1';
  sprS(SPR.sleigh.santa.front, x, y, 0.25, dark);
  for (let k = 0; k < 4; k++) sprS(SPR.deer[ph], x + 20 + k * 7, y - 1 - k * 1.5, 0.3, dark);
  if (Math.random() < 0.5) part({ k: 'twinkle', x: x + CAM.x - 8, y: y + CAM.y + vr(-2, 2), life: 0.7, c: C.starL, add: true, s: 1 });
}

// pools of light on the snow: the lanterns, the workshop door
function sceneLights() {
  const L = LAMPS.map(x => [sx(x), LAY.ground + 2, 18, 0.7, 1, 0.75, 0.42]);
  L.push([sx(-1.1), LAY.ground + 2, 26, 0.8, 1, 0.72, 0.4]);
  return L;
}
function drawScene() {
  const W = G.W;
  drawSnow(0, []);
  drawScenery();
  if (W) {
    drawCrane(); drawLine(W);
    drawSleigh(W, 'back'); drawDeer(W); drawPresents(W); drawSleigh(W, 'front');
    drawElves(W); drawNext(W); drawCab(W); drawSock(W);
  }
  drawFinale();
  drawParts(); drawPops();
  if (W) drawHold(W);
  drawSnow(1, LAMPS.map(x => [sx(x), LAY.ground - 28, 22, [1, 0.85, 0.6], 0.6]));
}
