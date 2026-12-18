// =====================================================================================
//  Layout, camera and drawing. The game pixel is a whole number of device pixels, picked so the view
//  is at least 180 game pixels tall and wide enough to see ahead (landscape: about 320 x 180; portrait
//  phones: about 290 wide, with the roofs above the touch buttons and the street below them).
//  The camera follows Santa with a little lookahead and only rises when he climbs high (smoke, the tower).
//  Drawing, back to front: the backdrop (shader), far snow, street lamps, the market's tree and stalls,
//  chimneys, houses (lower floors as rectangles, lit windows), the church tower and bell, cornices and
//  ledges, garlands and icicles, lanterns, the goal star, the presents waiting over chimneys, Santa,
//  particles, pops, near snow, and arrows at the screen's edge for presents still waiting off screen.
// =====================================================================================
const LAY = { portrait: false, css: null, base: 50, pad: null, moon: [0, 0] };
const CAM = { x: 0, y: 0, fx: 0, fy: 0, lx: 0, ly: 0 };
// the HTML's rects in CSS pixels, for a window cw x ch with safe insets ins
function cssLayout(cw, ch, ins, portrait, touch) {
  const l = ins.l, t = ins.t, r = cw - ins.r, b = ch - ins.b, W = r - l, H = b - t, m = portrait ? 8 : 10;
  const hh = Math.round(clamp(Math.min(W, H) * 0.075, 28, 42)), bw = Math.round(clamp(Math.min(W, H) * 0.1, 40, 56));
  const bar = { x: r - m - 3 * bw - 12, y: t + m, w: 3 * bw + 12, h: bw, bw };
  const hud = { x: l + m, y: t + m, w: bar.x - m - (l + m), h: hh };
  // touch pads: run left/right in the bottom-left corner, jump bottom-right
  const s = Math.round(portrait ? clamp(W * 0.21, 64, 100) : clamp(H * 0.24, 62, 100)), js = Math.round(s * 1.2), pm = Math.round(portrait ? 14 : 16);
  const pad = touch ? { L: { x: l + pm, y: b - pm - s, s }, R: { x: l + pm * 1.6 + s, y: b - pm - s, s }, J: { x: r - pm - js, y: b - pm - js, s: js }, top: b - pm * 2 - js } : null;
  return { l, t, r, b, W, H, m, hh, bar, hud, pad };
}
function pickLayout(cw, ch, ins, dpr) {
  const force = DEV ? PARAMS.get('side') : null;
  const portrait = force ? force === 'port' : ch > cw * 1.05;
  const touch = IN.touch;
  LAY.css = cssLayout(cw, ch, ins, portrait, touch);
  const dw = cw * dpr, dh = ch * dpr;
  const dps = portrait ? Math.max(1, Math.floor(Math.min(dw / 224, dh / 200))) : Math.max(1, Math.floor(Math.min(dw / 280, dh / 180)));
  return { portrait, dps };
}
function layout() {
  const c = LAY.css, g = v => v / R.px;
  // the camera's resting height: the roofs and the market stalls (down to y 250) sit just above the touch pads in portrait, at the bottom in landscape
  const bottom = c.pad && LAY.portrait ? g(c.pad.top) : R.Vh;
  LAY.base = Math.round(250 - bottom);
  LAY.moon = [Math.round(R.Vw * 0.78), Math.round(clamp(g(c.hud.y + c.hud.h) + 30, 26, R.Vh * 0.4))];
  placeHtml();
}
function placeHtml() {
  const c = LAY.css, P = LAY.portrait;
  const put = (el, q) => Object.assign(el.style, { left: q.x + 'px', top: q.y + 'px', width: q.w != null ? q.w + 'px' : '', height: q.h != null ? q.h + 'px' : '' });
  const hud = $('hud'); put(hud, { x: c.hud.x, y: c.hud.y, w: c.hud.w });
  hud.style.setProperty('--hh', c.hh + 'px'); hud.style.setProperty('--hv', Math.round(c.hh * 0.56) + 'px'); hud.style.setProperty('--hl', Math.round(clamp(c.hh * 0.38, 11, 16)) + 'px');
  const bar = $('bar'); put(bar, { x: c.bar.x, y: c.bar.y }); bar.style.setProperty('--bw', c.bar.bw + 'px');
  const tip = $('tip'), tw = Math.min(c.W - 2 * c.m, 640);
  Object.assign(tip.style, { left: (c.l + (c.W - tw) / 2) + 'px', width: tw + 'px', top: (c.hud.y + Math.max(c.hh * (P ? 2.4 : 1.2), c.bar.bw) + 10) + 'px' });
  tip.style.setProperty('--ts', Math.round(P ? clamp(c.W * 0.042, 14, 20) : clamp(c.H * 0.034, 13, 20)) + 'px');
  if (c.pad) for (const [id, q] of [['pL', c.pad.L], ['pR', c.pad.R], ['pJ', c.pad.J]]) { const el = $(id); put(el, { x: q.x, y: q.y, w: q.s, h: q.s }); el.style.fontSize = Math.round(q.s * 0.36) + 'px'; }
  const q = G.mode === 'fin' ? (P ? { x: c.l + 8, y: c.t + c.H * 0.42, w: c.W - 16, h: c.H * 0.55 } : { x: c.l + c.W * 0.06, y: c.t + 8, w: Math.min(c.W * 0.5, 460), h: c.H - 16 })
    : { x: c.l + (c.W - Math.min(c.W - 16, 440)) / 2, y: c.t + c.H * 0.12, w: Math.min(c.W - 16, 440), h: c.H * 0.8 };
  const res = $('res'); put(res, q);
  const k = Math.min(q.w / 360, q.h / 320);
  res.style.setProperty('--rh', Math.round(clamp(34 * k, 24, 44)) + 'px'); res.style.setProperty('--rt', Math.round(clamp(18 * k, 14, 22)) + 'px');
  res.style.setProperty('--rs', Math.round(clamp(14 * k, 12, 17)) + 'px'); res.style.setProperty('--rb', Math.round(clamp(25 * k, 19, 30)) + 'px');
  $('lv').style.setProperty('--cols', innerWidth < innerHeight ? 2 : 3);
}

// ---- the camera: ahead of Santa in the way he runs; it rises when he climbs, and rests at the layout's height
function camTarget(W) {
  const P = W.p;
  const x = clamp(P.x + PW / 2 - R.Vw * 0.42 + CAM.lx, 0, Math.max(0, W.width - R.Vw));
  const y = Math.min(LAY.base, P.y - 44);
  return [x, y];
}
function camUpdate(dt, snapTo) {
  const W = G.W; if (!W) return;
  const P = W.p;
  CAM.lx = damp(CAM.lx, P.face * 34 + P.vx * 0.2, 2.2, dt);
  const [tx, ty] = camTarget(W);
  if (snapTo) { CAM.fx = tx; CAM.fy = ty; } else { CAM.fx = damp(CAM.fx, tx, 7, dt); CAM.fy = damp(CAM.fy, G.fin ? ty - G.fin.rise : ty, G.fin ? 1.2 : 4, dt); }
  const ox = CAM.x, oy = CAM.y;
  CAM.x = Math.round(CAM.fx); CAM.y = Math.round(CAM.fy);
  return [(CAM.x - ox) / R.Vw, (CAM.y - oy) / R.Vh];
}
const sx = wx => Math.round(wx - CAM.x), sy = wy => Math.round(wy - CAM.y);
const onScreen = (x0, x1) => x1 >= CAM.x - 8 && x0 <= CAM.x + R.Vw + 8;

// ---- the street, back to front
function drawStreet() {
  const W = G.W, t = G.t, V = G.vis;
  // street lamps in the alleys, and the market's tree
  for (const l of W.lamps) if (onScreen(l.x - 6, l.x + 6)) {
    spr(SPR.lamp, sx(l.x), sy(Y_STREET + 1)); spr(SPR.lampLit, sx(l.x) - 3, sy(Y_STREET - 36), WHITE, FX_EMIT);
    glow(sx(l.x), sy(Y_STREET - 34), 16, scaleA(tint(1, 0.75, 0.4), 0.45));
  }
  for (const tr of W.trees) if (onScreen(tr.x - 32, tr.x + 32)) {
    const x = sx(tr.x), y = sy(Y_STREET + 1);
    spr(SPR.tree, x, y);
    SPR.treeLights.forEach(([dx, dy, k], j) => { const on = 0.6 + 0.4 * Math.sin(t * 2.5 + j * 1.7); rect(x + dx, y + dy, 2, 2, scaleA([C.redL, C.gold, C.pB, C.greenL][k], on), FX_EMIT); });
    glow(x, y - 113, 12, scaleA(tint(1, 0.85, 0.4), 0.6)); sprS(SPR.advent, x, y - 113, 0.55, WHITE, FX_EMIT);
  }
  // market stalls under their awnings
  for (const l of W.led) if (l.kind === 'awning' && onScreen(l.x, l.x + l.w)) {
    const w = l.wob > 0 ? Math.round(Math.sin(l.wob * 40) * l.wob * 6) : 0;
    quad(sx(l.x) - 1, sy(l.y) - 1 + w, l.spr.w, Math.min(8, l.spr.h), l.spr.x, l.spr.y, l.spr.w, Math.min(8, l.spr.h));
    quad(sx(l.x) - 1, sy(l.y) + 7, l.spr.w, l.spr.h - 8, l.spr.x, l.spr.y + 8, l.spr.w, l.spr.h - 8);
    for (let x = 6; x < l.w - 4; x += 7) rect(sx(l.x) + x, sy(l.y) + 9 + w, 1, 1, scaleA([C.gold, C.redL, C.greenL][(x / 7) % 3 | 0], 0.6 + 0.4 * Math.sin(t * 3 + x)), FX_EMIT);
  }
  // chimneys, behind the houses (their bottoms are hidden by the roofs)
  for (const c of W.chim) if (onScreen(c.x - 2, c.x + 18)) spr(SPR.chimney, sx(c.x + 7), sy(c.y));
  // the houses
  for (const h of W.houses) if (onScreen(h.x - 4, h.x + h.w + 4)) drawHouse(h);
  if (W.church) drawTower(W.church);
  // cornices (shaking before they go) and ledges
  for (const l of W.led) {
    if (l.kind === 'awning' || l.st === 2 || !onScreen(l.x, l.x + l.w)) continue;
    const sh = l.st === 1 ? Math.round(Math.sin(t * 70) * 1) : 0;
    spr(l.spr, sx(l.x) + sh, sy(l.y));
  }
  // garlands of lights, and icicles hanging from them
  for (const gr of W.gar) if (onScreen(gr.x0, gr.x1)) {
    // a post at each end, down to the roof below, and the wire sagging between
    for (const px of [gr.x0, gr.x1]) { const b = surfaceAt(G.W, px, gr.y) ?? gr.y + 40; rect(sx(px) - 1, sy(gr.y) - 3, 3, b - gr.y + 3, C.ink); rect(sx(px), sy(gr.y) - 2, 1, b - gr.y + 2, C.woodL); }
    const n = Math.max(2, Math.round(gr.x1 - gr.x0));
    for (let k = 0; k <= n; k++) { const u = k / n, x = lerp(gr.x0, gr.x1, u), y = gr.y + Math.sin(u * PI) * 5; rect(sx(x), sy(y), 1, 1, C.ink2); }
    for (let x = gr.x0 + 4, j = 0; x < gr.x1 - 2; x += 8, j++) { const u = (x - gr.x0) / (gr.x1 - gr.x0), y = gr.y + Math.sin(u * PI) * 5; rect(sx(x), sy(y) + 1, 2, 2, scaleA([C.redL, C.gold, C.greenL, C.pB][j % 4], 0.65 + 0.35 * Math.sin(t * 3 + j)), FX_EMIT); }
  }
  for (const i of W.ici) {
    if (i.st === 3 || !onScreen(i.x - 3, i.x + 3)) continue;
    const sh = i.st === 1 ? Math.round(Math.sin(t * 60)) : 0;
    spr(SPR.icicle, sx(i.x) + sh, sy(i.y));
  }
  // checkpoint lanterns
  for (const c of W.cps) if (onScreen(c.x - 6, c.x + 6)) {
    spr(SPR.lantern, sx(c.x), sy(c.y));
    if (c.on) { rect(sx(c.x) - 3, sy(c.y) - 14, 7, 5, C.warm, FX_EMIT); glow(sx(c.x), sy(c.y) - 12, 12, scaleA(tint(1, 0.75, 0.4), 0.5)); }
    else rect(sx(c.x) - 3, sy(c.y) - 14, 7, 5, scaleA(tint(0.6, 0.5, 0.35), 0.8), FX_EMIT);
  }
  drawGoal(W);
  // the presents waiting over their chimneys: a bobbing box in a warm glow
  for (const c of W.chim) {
    if (!c.gift || c.done || !onScreen(c.x - 6, c.x + 20)) continue;
    const x = sx(c.x + 7), y = sy(c.y - 9) + Math.round(Math.sin(t * 3.2 + c.k) * 1.5);
    glow(x, y - 3, 11, scaleA(tint(1, 0.82, 0.35), 0.38 + 0.12 * Math.sin(t * 5 + c.k)));
    spr(SPR.gift9[c.k % 4], x, y, WHITE, FX_EMIT);
    if (((t * 1.3 + c.k * 0.37) % 2.2) < 0.06) part({ k: 'twinkle', x: c.x + 7 + vr(-6, 6), y: c.y - 14 + vr(-4, 4), life: 0.5, c: C.starL, add: true, s: 1 });
  }
}
// a house: its painted top, the floors below as rectangles, lit windows once a present is down its chimney
function drawHouse(h) {
  const V = G.vis, lit = V.lit[h.k] || 0, t = G.t;
  const s = h.spr, x = sx(h.x - 3), y = sy(h.y - h.rise - 6);
  spr(s, x, y);
  const [wk, wdk] = WALLS[h.church ? 'S' : h.wall], wc = C[wk], wd = C[wdk];
  const top = h.y + HOUSE_DEPTH, bot = Y_STREET;
  if (sy(top) < R.Vh) {
    rect(sx(h.x), sy(top), h.w, bot - top, wc); rect(sx(h.x), sy(top), 2, bot - top, C.trim);
    if (!h.church && (h.wall === 'R' || h.wall === 'Y')) for (let x = 4; x < h.w - 2; x += 4) rect(sx(h.x) + x, sy(top), 1, bot - top, shade(wc, 0.86)); rect(sx(h.x + h.w) - 2, sy(top), 2, bot - top, shade(C.trim, 0.8));
    rect(sx(h.x), sy(top), 1, bot - top, C.ink); rect(sx(h.x + h.w) - 1, sy(top), 1, bot - top, C.ink);
    // windows on the lower floors, a door at the street
    for (const wn of h.wins) if (wn.k === 1) for (let wy = wn.y + 32; wy < bot - 30; wy += 32) drawWin(wn.x, wy, wn.w, wn.h, lit, h.k * 7 + wy);
    const dx = Math.round(h.x + h.w / 2 - 6); rect(sx(dx) - 1, sy(bot - 19), 14, 19, C.ink); rect(sx(dx), sy(bot - 18), 12, 18, wd); rect(sx(dx) + 2, sy(bot - 16), 8, 7, shade(wd, 0.8));
    if (lit) { glow(sx(dx + 6), sy(bot - 22), 6, scaleA(tint(1, 0.8, 0.4), 0.5 * lit)); rect(sx(dx) + 4, sy(bot - 22), 4, 2, C.warm, FX_EMIT); }
  }
  for (const wn of h.wins) drawWin(wn.x, wn.y, wn.w, wn.h, lit, h.k * 7 + wn.y);
  if (h.attic && lit) { rect(sx(h.attic.x), sy(h.attic.y), h.attic.w, h.attic.h, scaleA(C.warm, lit), FX_EMIT); glow(sx(h.attic.x + 2), sy(h.attic.y + 2), 8, scaleA(tint(1, 0.8, 0.4), 0.4 * lit)); }
  void t;
}
// a window: dark glass with a faint glow (a candle in some), or warm and bright when the house is lit
function drawWin(wx, wy, w, hh, lit, seed) {
  const x = sx(wx), y = sy(wy);
  if (y > R.Vh || y + hh < 0) return;
  if (lit > 0) {
    rect(x, y, w, hh, scaleA(tint(1, 0.8, 0.45), lit), FX_EMIT);
    rect(x + (w >> 1), y, 1, hh, C.trim); rect(x, y + (hh >> 1), w, 1, C.trim);
    glow(x + w / 2, y + hh / 2, 9, scaleA(tint(1, 0.7, 0.35), 0.22 * lit));
  } else if (hash2(seed, 3) > 0.65) {
    // an advent candle in the window
    const f = 0.7 + 0.3 * Math.sin(G.t * 9 + seed);
    rect(x + 3, y + hh - 4, 2, 3, C.cream); rect(x + 3, y + hh - 6, 2, 2, scaleA(C.warm, f), FX_EMIT);
    glow(x + 4, y + hh - 5, 5, scaleA(tint(1, 0.7, 0.3), 0.25 * f));
  }
}
function drawTower(ch) {
  if (!onScreen(ch.tx - 70, ch.tx + ch.tw + 4)) return;
  spr(ch.spr, sx(ch.tx - 1), sy(ch.top));
  // the bell, swinging when rung, its rope down to the platform
  const V = G.vis, sw = V.bellSwing || 0, a = Math.sin(V.bellPhase || 0) * sw;
  const bx = sx(ch.bellX), by = sy(ch.bellY);
  rect(bx, by + 14, 1, ch.top - ch.bellY - 14, C.creamS);
  quadRot(SPR.bell, bx, by, a);
  if (G.W.won) glow(bx, by + 8, 18, scaleA(tint(1, 0.85, 0.5), 0.3 * sw));
}
// a sprite turned by a small angle about its anchor (the swinging bell), drawn as columns
function quadRot(s, x, y, a) {
  for (let i = 0; i < s.w; i++) {
    const dx = i - s.ax, ox = Math.round(dx * Math.cos(a)), oy = Math.round(dx * Math.sin(a));
    quad(x + ox, y + oy, 1, s.h, s.x + i, s.y, 1, s.h);
  }
}
function drawGoal(W) {
  const Gl = W.goal; if (!Gl || Gl.kind !== 'star') return;
  const x = Gl.x + Gl.w / 2; if (!onScreen(x - 14, x + 14)) return;
  const ready = W.delivered === W.gifts, pulse = 0.75 + 0.25 * Math.sin(G.t * 3);
  const y = sy(Gl.y) - 1, X = sx(x);
  spr(SPR.pole, X, y);
  glow(X, y - 22, ready ? 24 : 13, scaleA(tint(1, 0.8, 0.4), (ready ? 0.65 : 0.3) * pulse));
  spr(SPR.advent, X, y - 22, ready ? WHITE : tint(0.75, 0.7, 0.62), FX_EMIT);
  if (ready && ((G.t * 2) % 1.5) < 0.05) sparkles(x, Gl.y - 22, 3, [C.starL, WHITE], 18, 0.6);
}
// Santa: his pose from what he is doing; mirrored when he faces left; hidden while he is back at the checkpoint
function drawSanta() {
  const W = G.W, P = W.p, V = G.vis.santa, S = SPR.santa;
  if (P.dead > 0 && V.gone) return;
  let k = 'stand';
  const sp = Math.abs(P.vx);
  if (W.won) k = G.vis.ring > 0 ? 'ring' : 'cheer';
  else if (P.dead > 0) k = 'dizzy';
  else if (V.squash > 0) k = 'squash';
  else if (!P.grounded) k = P.smoke && P.prev ? 'float' : P.vy < -20 ? 'jump' : 'fall';
  else if (P.skid) k = 'skid';
  else if (sp > 12) k = 'run' + (Math.floor(P.run / 7) % 4);
  else if (G.t % 4.1 < 0.12) k = 'blink';
  else if (G.t % 1.6 < 0.8) k = 'breathe';
  const x = sx(P.x + PW / 2), y = sy(P.y + PH) + 1, flip = P.face < 0;
  const hop = W.won && k === 'cheer' ? -Math.round(Math.abs(Math.sin(G.t * 8)) * 3) : 0;
  rect(x - 4, y - 1, 9, 1, tint(0.1, 0.1, 0.25, P.grounded ? 0.3 : 0));
  spr(S[k], x, y + hop, WHITE, V.flash > 0 ? FX(V.flash) : 0, flip);
}
// presents still waiting off screen: a little box and arrow at the screen's edge (after the goal says so, and always when close)
function drawEdgeArrows() {
  const W = G.W; if (!W || W.won) return;
  const show = G.vis.arrowT > 0;
  for (const c of W.chim) {
    if (!c.gift || c.done) continue;
    const x = c.x + 7 - CAM.x, y = c.y - 6 - CAM.y;
    if (x > 4 && x < R.Vw - 4 && y > 4 && y < R.Vh - 4) continue;
    if (!show && x > 0) continue;   // ahead of Santa they're found by running on; behind him (missed) they're pointed out
    const ex = clamp(x, 10, R.Vw - 10), ey = clamp(y, 34, R.Vh - 14), a = show ? 0.95 : 0.55;
    const b = Math.round(Math.sin(G.t * 6) * 1.5);
    spr(SPR.gift[c.k % 4], ex + (x < ex ? 4 : x > ex ? -4 : 0), ey + 3, scaleA(WHITE, a), FX_EMIT);
    drawText(x < ex ? '<' : x > ex ? '>' : y < ey ? '^' : 'V', ex + (x < ex ? -5 + b : x > ex ? 5 - b : 0), ey - 3, scaleA(tint(1, 0.85, 0.4), a), 1);
  }
}

// pools of light on the street: the lamps
function sceneLights() {
  const W = G.W; if (!W) return [];
  return W.lamps.filter(l => onScreen(l.x - 30, l.x + 30)).slice(0, NLIGHT).map(l => [sx(l.x), sy(Y_STREET + 3), 20, 0.7, 1, 0.75, 0.42]);
}
function drawScene() {
  const W = G.W;
  drawSnow(0, []);
  if (W) { drawStreet(); drawSanta(); }
  drawParts(); drawPops();
  drawSnow(1, W ? W.lamps.filter(l => onScreen(l.x - 30, l.x + 30)).map(l => [sx(l.x), sy(Y_STREET - 34), 22, [1, 0.85, 0.6], 0.6]) : []);
  drawEdgeArrows();
}
