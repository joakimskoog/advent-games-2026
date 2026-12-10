// =====================================================================================
//  Layout and drawing. Two scenes in game pixels: landscape (room left, board right, 300x180)
//  and portrait (room on top, board below, 144x316). resize() picks the one that gets the
//  bigger whole-number pixels inside the safe area; layout() places everything and the HTML
//  HUD and results panel over it. Extra screen just shows more wall and floor.
// =====================================================================================
const SCN = { land: [300, 180], port: [144, 316] };
const LAY = { portrait: false, ox: 0, oy: 0, bx: 0, by: 0, floor: 150, win: [0, 0], glass: [0, 0, 1, 1], fire: [0, 0], tree: [0, 0], elf: [0, 0], hud: null };
function pickLayout(aw, ah) {
  const force = DEV ? PARAMS.get('side') : null;
  const sL = Math.min(aw / SCN.land[0], ah / SCN.land[1]), sP = Math.min(aw / SCN.port[0], ah / SCN.port[1]);
  const dL = Math.max(1, Math.floor(sL)), dP = Math.max(1, Math.floor(sP));
  const portrait = force ? force === 'port' : dP > dL || (dP === dL && ah > aw);
  return { portrait, dps: portrait ? dP : dL };
}
function layout() {
  const P = LAY.portrait, [SW, SH] = P ? SCN.port : SCN.land, ins = R.ins || { t: 0, r: 0, b: 0, l: 0 };
  const l = ins.l / R.px, t = ins.t / R.px, r = ins.r / R.px, b = ins.b / R.px;
  const ox = LAY.ox = Math.floor(l + (R.Vw - l - r - SW) / 2), oy = LAY.oy = Math.floor(t + (R.Vh - t - b - SH) / 2);
  if (!P) {
    LAY.bx = ox + 161; LAY.by = oy + 5; LAY.floor = oy + 150;
    LAY.win = [ox + 52, oy + 3]; LAY.fire = [ox + 1, oy + 98]; LAY.tree = [ox + 91, oy + 158]; LAY.elf = [ox + 141, oy + 163];
    // the HUD column sits on the wall left of the window; on wide screens it moves out into the margin
    const room = ox - l;
    LAY.hud = room >= 52 ? { x: ox - 50, y: oy + 4, w: 46, h: 92, dir: 'col' } : { x: ox + 3, y: oy + 4, w: 46, h: 90, dir: 'col' };
  } else {
    LAY.bx = ox + 3; LAY.by = oy + 144; LAY.floor = oy + 128;
    LAY.win = [ox + 71, oy + 21]; LAY.fire = [ox - 24, oy + 72]; LAY.tree = [ox + 54, oy + 140]; LAY.elf = [ox + 120, oy + 143];
    LAY.hud = { x: ox + 3, y: oy + 1, w: 138, h: 18, dir: 'row' };
  }
  const [gx, gy, gw, gh] = WIN.glass; LAY.glass = [LAY.win[0] + gx, LAY.win[1] + gy, gw, gh];
  LAY.deck = [LAY.bx + (BOARD.W >> 1) - (CARD_W >> 1), LAY.by + (BOARD.H >> 1) - (CARD_H >> 1)];
  LAY.spot = [LAY.fire[0] + FIRE.spot[0], LAY.fire[1] + FIRE.spot[1]];
  placeHtml();
}
const cardXY = i => [LAY.bx + BOARD.inset + (i % COLS) * (CARD_W + BOARD.gap), LAY.by + BOARD.inset + Math.floor(i / COLS) * (CARD_H + BOARD.gap)];
const cardCenter = i => { const v = V[i]; return v ? [v.x + 14, v.y + 18] : [cardXY(i)[0] + 14, cardXY(i)[1] + 18]; };
function slotPos(icon, k) { const s = TREE.slots[icon][k]; return [LAY.tree[0] + s[0], LAY.tree[1] + s[1]]; }
const bulbPos = b => [LAY.tree[0] + b.x, LAY.tree[1] + b.y];
function hitCard(gx, gy) {
  for (let i = 0; i < B.cards.length; i++) { const [x, y] = cardXY(i); if (gx >= x - 1 && gx < x + CARD_W + 1 && gy >= y - 1 && gy < y + CARD_H + 1) return i; }
  return -1;
}
// the HUD and the results panel are HTML, placed over the scene in CSS pixels
function placeHtml() {
  const h = LAY.hud, hud = $('hud'), [x0, y0] = toCss(h.x, h.y), w = h.w * R.px, ht = h.h * R.px;
  hud.className = h.dir;
  if (h.dir === 'col') {
    const pill = clamp(Math.min(ht / 3.7, w * 0.62), 34, 70), gap = clamp(pill * 0.16, 5, 10);
    Object.assign(hud.style, { left: x0 + 'px', top: y0 + 'px', width: w + 'px', height: 'auto', gap: gap + 'px' });
    hud.style.setProperty('--hv', Math.round(pill * 0.5) + 'px'); hud.style.setProperty('--hl', Math.round(clamp(pill * 0.27, 12, 17)) + 'px'); hud.style.setProperty('--hb', Math.round(pill) + 'px');
    for (const p of hud.querySelectorAll('.pill')) { p.style.height = pill + 'px'; p.style.flexDirection = w < 150 ? 'column' : 'row'; p.style.justifyContent = w < 150 ? 'center' : 'space-between'; p.style.gap = w < 150 ? '0' : '8px'; p.style.padding = w < 150 ? '0 6px' : '0 14px'; }
  } else {
    const hh = clamp(ht, 36, 64);
    Object.assign(hud.style, { left: x0 + 'px', top: (y0 + (ht - hh) / 2) + 'px', width: w + 'px', height: hh + 'px', gap: '8px' });
    hud.style.setProperty('--hv', Math.round(hh * 0.52) + 'px'); hud.style.setProperty('--hl', Math.round(clamp(hh * 0.34, 13, 18)) + 'px'); hud.style.setProperty('--hb', Math.round(hh) + 'px');
    for (const p of hud.querySelectorAll('.pill')) { p.style.height = ''; p.style.flexDirection = 'row'; p.style.justifyContent = 'space-between'; p.style.gap = '8px'; p.style.padding = '0 12px'; }
  }
  // the results panel covers the board, so the tree stays in view
  const [rx, ry] = toCss(LAY.bx, LAY.by), rw = BOARD.W * R.px, rh = BOARD.H * R.px, res = $('res');
  Object.assign(res.style, { left: rx + 'px', top: ry + 'px', width: rw + 'px', height: rh + 'px' });
  const k = Math.min(rw / 300, rh / 360);
  res.style.setProperty('--rh', Math.round(clamp(42 * k, 28, 60)) + 'px'); res.style.setProperty('--rt', Math.round(clamp(19 * k, 15, 26)) + 'px');
  res.style.setProperty('--rs', Math.round(clamp(15 * k, 12, 20)) + 'px'); res.style.setProperty('--rb', Math.round(clamp(26 * k, 20, 36)) + 'px');
}

// ---- per-card view state: where it is drawn, how far turned, its little motions
const V = [];
function resetView() {
  V.length = 0;
  for (let i = 0; i < COLS * ROWS; i++) { const [x, y] = cardXY(i); V.push({ x, y, f: 0, pop: -1, shake: 0, shakeD: 0, hop: 0, hopT: -1, gather: 1, deal: 0, glint: -1, hov: 0, dim: 0 }); }
}
const BULB = ['#ff5a5a', '#ffd84a', '#6aff8a', '#6ab4ff', '#ff8ae0'].map(h => col(h));
const BULB_OFF = BULB.map(c => shade(c, 0.3));

// ---- drawing, back to front
function drawScene() {
  const t = G.t;
  // outside first (the window frame covers its edges), then the window, the fire, the tree and its things
  drawSnow();
  spr(SPR.window, LAY.win[0], LAY.win[1]);
  spr(SPR.fireplace, LAY.fire[0], LAY.fire[1]);
  const [fx, fy] = LAY.spot, fl = 0.75 + 0.25 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1);
  glow(fx, fy - 6, 22, scaleA(tint(1, 0.55, 0.2), 0.35 + 0.12 * fl));
  spr(SPR.fire[Math.floor(t * 9) % 4], fx, fy + 1);
  glow(fx, fy - 4, 9, scaleA(tint(1, 0.8, 0.4), 0.5 * fl));
  if (Math.random() < 0.06) part({ k: 'spark', x: fx + vr(-6, 6), y: fy - 6, vx: vr(-5, 5), vy: vr(-30, -14), life: vr(0.4, 0.9), c: tint(1, 0.6, 0.2), add: true });
  drawTree(t);
  drawElf(t);
  spr(SPR.board, LAY.bx, LAY.by);
  drawCards(t);
  for (const m of MOTES) if (m.t > 0) { const [x, y] = motePos(m), s = m.icon === 'star' ? SPR.topper : m.icon === 'gift' ? (m.slot ? SPR.giftB : SPR.giftA) : SPR.mini[m.icon]; glow(x, y, 8, scaleA(tint(1, 0.85, 0.5), 0.6)); spr(s, x - s.w / 2 + s.ax, y - s.h / 2 + s.ay); }
  drawParts();
  drawPops();
}
function drawTree(t) {
  const [tx, ty] = LAY.tree;
  // presents go under the tree, behind the bucket's front
  const gift = G.deco.gift;
  spr(SPR.tree, tx, ty);
  for (const icon of ICONS) {
    const d = G.deco[icon]; if (!d || icon === 'star' || icon === 'gift') continue;
    for (let k = 0; k < 2; k++) {
      if (d[k] == null) continue;
      const [x, y] = slotPos(icon, k), age = t - d[k], s = SPR.mini[icon], sw = Math.sin(t * 1.6 + k * 2 + x) * (age < 1.2 ? (1.2 - age) * 1.5 : 0);
      if (age < 0.25) sprS(s, x, y, 0.4 + age / 0.25 * 0.6 + Math.sin(age / 0.25 * PI) * 0.2); else spr(s, x + Math.round(sw), y);
    }
  }
  if (gift) for (let k = 0; k < 2; k++) if (gift[k] != null) { const [x, y] = slotPos('gift', k), age = t - gift[k], s = k ? SPR.giftB : SPR.giftA; spr(s, x, y - (age < 0.3 ? Math.round(Math.sin(age / 0.3 * PI) * 3) : 0)); }
  // light strands: dark until the payoff, then switched on bulb by bulb, then a slow twinkle
  const D = SPR.dot;
  for (let i = 0; i < TREE.bulbs.length; i++) {
    const b = TREE.bulbs[i], [x, y] = bulbPos(b), on = G.lights[b.s], at = on != null ? on + b.k * 0.035 : null, lit = at != null && t >= at;
    if (!lit) { quad(x, y, 2, 2, D.x, D.y, 1, 1, BULB_OFF[b.c]); continue; }
    const age = t - at, tw = 0.75 + 0.25 * Math.sin(t * 2.2 + i * 1.7), k = age < 0.15 ? 1.6 - age / 0.15 * 0.6 : tw;
    quad(x, y, 2, 2, D.x, D.y, 1, 1, BULB[b.c]);
    quad(x, y, 1, 1, D.x, D.y, 1, 1, WHITE);
    glow(x + 1, y + 1, age < 0.15 ? 9 : 6, scaleA(BULB[b.c], 0.5 * k));
  }
  // the star: a faint outline until its pair is found, then gold, then alight
  const [sx, sy] = slotPos('star', 0), sd = G.deco.star;
  if (G.starLit != null && t >= G.starLit) {
    const age = t - G.starLit, pulse = 0.8 + 0.2 * Math.sin(t * 3);
    glow(sx, sy - 6, 30 * (age < 0.4 ? 1 + (0.4 - age) * 2 : 1), scaleA(tint(1, 0.85, 0.45), 0.42 * pulse));
    glow(sx, sy - 6, 12, scaleA(tint(1, 0.95, 0.75), 0.6 * pulse));
    spr(SPR.topperLit, sx, sy);
    const rot = t * 0.6; for (let r = 0; r < 4; r++) { const a = rot + r * PI / 2, d = 10 + 2 * Math.sin(t * 4 + r); spr(SPR.sparkle, sx + Math.cos(a) * d, sy - 6 + Math.sin(a) * d, scaleA(WHITE, 0.6), FX_ADD); }
  } else if (sd && sd[0] != null) { const age = t - sd[0]; if (age < 0.25) sprS(SPR.topper, sx, sy, 0.5 + age / 0.25 * 0.5); else spr(SPR.topper, sx, sy); }
  else spr(SPR.topperGhost, sx, sy);
}
function drawElf(t) {
  const E = G.elf, [ex, ey] = LAY.elf;
  let pose = E.pose && t < E.until ? E.pose : 'idle';
  if (pose === 'idle' && (t % 3.7) < 0.13) pose = 'blink';
  const hop = E.hopT >= 0 && E.hopT < E.hopDur ? Math.sin(E.hopT / E.hopDur * PI) * E.hopH : 0;
  const breath = pose === 'idle' || pose === 'blink' ? (Math.sin(t * 2.4) > 0.6 ? 1 : 0) : 0;
  const sh = SPR.dot; quad(ex - 7 + Math.round(hop / 3), ey, 14 - Math.round(hop / 2), 2, sh.x, sh.y, 1, 1, col('#100810', 0.45));
  spr(SPR.elf[pose], ex, ey - Math.round(hop) + breath);
}
function drawCards(t) {
  const D = SPR.dot;
  // draw the lifted ones last so a turning card passes over its neighbours
  const order = V.map((v, i) => i).sort((a, b) => (V[a].f > 0.02 && V[a].f < 0.98 ? 1 : 0) - (V[b].f > 0.02 && V[b].f < 0.98 ? 1 : 0) || (V[a].deal < 1 ? 1 : 0) - (V[b].deal < 1 ? 1 : 0));
  for (const i of order) {
    const v = V[i], c = B.cards[i]; if (!c) continue;
    const turn = Math.abs(Math.cos(v.f * PI)), w = Math.max(2, Math.round(CARD_W * turn / 2) * 2), lift = Math.round(Math.sin(v.f * PI) * 4 + v.hop + v.hov);
    let x = v.x, y = v.y;
    if (v.shake > 0 && v.shakeD <= 0) x += Math.round(Math.sin(v.shake * 55) * 1.5 * sat(v.shake / 0.15));
    const pp = v.pop >= 0 && !(v.popD > 0) ? v.pop : -1;           // the match pop waits for the turn to finish
    const pk = pp >= 0 && pp < 0.3 ? Math.sin(pp / 0.3 * PI) * 0.12 : 0, cw = Math.round(w * (1 + pk) / 2) * 2, ch = Math.round(CARD_H * (1 + pk) / 2) * 2;
    // shadow on the felt
    if (v.deal > 0.02 || G.mode === 'card') quad(x + 1 + (CARD_W - w) / 2 + lift * 0.3, y + 2, Math.max(1, w - 2), CARD_H - 2, D.x, D.y, 1, 1, col('#08140e', 0.42 + lift * 0.03));
    const face = v.f > 0.5, s = face ? SPR.face[c.icon] : SPR.back;
    const dim = c.matched && pp > 0.45 ? 0.84 : 1;
    const fx = FX(v.hov * 0.06 + (pp >= 0 && pp < 0.15 ? 0.35 * (1 - pp / 0.15) : 0));
    quad(Math.round(x + (CARD_W - cw) / 2), Math.round(y - lift - (ch - CARD_H) / 2), cw, ch, s.x, s.y, s.w, s.h, dim < 1 ? tint(dim, dim, dim * 0.96) : WHITE, fx);
    if (c.matched && face && pp > 0.1 && w === CARD_W) spr(SPR.rim, x + 14, y + 18 - lift, scaleA(WHITE, sat((pp - 0.1) * 4)));
    if (!face && v.glint >= 0 && v.glint < 0.4 && w === CARD_W) spr(SPR.glint[Math.min(7, Math.floor(v.glint / 0.4 * 8))], x + 14, y + 18 - lift, WHITE, FX_ADD);
  }
  if (G.kbd && G.mode === 'play' && !G.busy) { const [x, y] = cardXY(G.sel), on = (t * 2.2) % 1 < 0.7; spr(SPR.sel, x + 14, y + 18 - (V[G.sel].f > 0.02 ? Math.round(Math.sin(V[G.sel].f * PI) * 4) : 0), on ? WHITE : scaleA(WHITE, 0.55)); }
}
