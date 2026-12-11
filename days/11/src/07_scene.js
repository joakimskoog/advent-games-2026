// =====================================================================================
//  Layout and drawing. Two scenes in game pixels: landscape (the tree in the middle of the
//  square, cottages either side, 300x180) and portrait (the tree filling the width, cottages
//  peeking behind it, HUD in the sky above, 144x280). resize() picks the one that gets the bigger
//  whole-number pixels inside the safe area; layout() places everything and the HTML HUD, status
//  line and results panel over it. Extra screen just shows more sky and snow.
// =====================================================================================
const SCN = { land: [300, 180], port: [144, 280] };
const LAY = { portrait: false, ox: 0, oy: 0, hor: 112, tree: [150, 176], moon: [0, 0], helper: [0, 0], houses: [], lamps: [], hud: null, status: null, res: null, safe: null };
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
  LAY.safe = { l, t, r: R.Vw - r, b: R.Vh - b };
  if (!P) {
    LAY.hor = oy + 112; LAY.tree = [ox + 150, oy + 176]; LAY.moon = [ox + 262, oy + 50]; LAY.helper = [ox + 72, oy + 178];
    // [kind, x, foot y, mirrored]: back row first
    LAY.houses = [['tiny', ox + 96, oy + 118, false], ['tiny', ox + 206, oy + 118, true], ['boards', ox + 56, oy + 126, false], ['stone', ox + 244, oy + 127, true],
      ['plaster', ox + 18, oy + 132, false], ['plaster', ox + 286, oy + 132, true]];
    LAY.lamps = [[ox + 40, oy + 179], [ox + 260, oy + 179]];
    LAY.hud = { x: Math.max(l + 3, ox + 4), y: oy + 4, w: 56, h: 52, dir: 'col' };
    LAY.status = { x: Math.min(R.Vw - r - 3, ox + 296) - 94, y: oy + 4, w: 94, h: 32, dir: 'col' };
    // results: right of the tree out to the edge of the safe area, at least 250 CSS px wide
    const x1 = LAY.safe.r - 3, x0 = Math.min(LAY.tree[0] + 66, x1 - 250 / R.px);
    LAY.res = { x: x0, y: oy + 6, w: x1 - x0, h: 168 };
  } else {
    LAY.hor = oy + 194; LAY.tree = [ox + 72, oy + 262]; LAY.moon = [ox + 24, oy + 76]; LAY.helper = [ox + 15, oy + 281];
    LAY.houses = [['tiny', ox + 34, oy + 198, false], ['tiny', ox + 114, oy + 199, true], ['boards', ox + 4, oy + 210, false], ['stone', ox + 140, oy + 211, true]];
    LAY.lamps = [];
    LAY.hud = { x: ox + 3, y: oy + 3, w: 138, h: 19, dir: 'row' };
    LAY.status = { x: ox + 8, y: oy + 26, w: 128, h: 24, dir: 'row' };
    const y0 = LAY.tree[1] - 76;
    LAY.res = { x: LAY.safe.l + 3, y: y0, w: LAY.safe.r - LAY.safe.l - 6, h: LAY.safe.b - 3 - y0 };
  }
  placeHtml();
}
// where things are, in framebuffer pixels
const bulbPos = i => { const [x, y] = TREE.sockets[i] || SOCKETS[i]; return [LAY.tree[0] + x, LAY.tree[1] + y]; };
const bulbCenter = i => { const [x, y] = bulbPos(i); return [x, y + 12]; };
const HIT_R = 21;
// the bulb under a point: the nearest centre within HIT_R (bulbs sit at least 41 px apart, so targets never overlap)
function hitBulb(gx, gy) {
  let best = -1, bd = HIT_R * HIT_R;
  for (let i = 0; i < NB; i++) { const [x, y] = bulbCenter(i), d = (gx - x) * (gx - x) + (gy - y) * (gy - y) * 0.8; if (d < bd) { bd = d; best = i; } }
  return best;
}

// the HUD, status line and results panel are HTML, placed over the scene in CSS pixels
function placeHtml() {
  const h = LAY.hud, hud = $('hud'), [x0, y0] = toCss(h.x, h.y), w = h.w * R.px, ht = h.h * R.px;
  hud.className = h.dir;
  if (h.dir === 'col') {
    const pill = clamp(Math.min(ht / 2.3, w * 0.5), 34, 66), gap = clamp(pill * 0.16, 5, 10);
    Object.assign(hud.style, { left: x0 + 'px', top: y0 + 'px', width: w + 'px', height: 'auto', gap: gap + 'px' });
    hud.style.setProperty('--hv', Math.round(pill * 0.52) + 'px'); hud.style.setProperty('--hl', Math.round(clamp(pill * 0.3, 12, 18)) + 'px');
    for (const p of hud.querySelectorAll('.pill')) { p.style.height = pill + 'px'; p.style.padding = w < 150 ? '0 8px' : '0 14px'; }
  } else {
    const hh = clamp(ht, 34, 60);
    Object.assign(hud.style, { left: x0 + 'px', top: (y0 + (ht - hh) / 2) + 'px', width: w + 'px', height: hh + 'px', gap: '8px' });
    hud.style.setProperty('--hv', Math.round(hh * 0.56) + 'px'); hud.style.setProperty('--hl', Math.round(clamp(hh * 0.36, 13, 19)) + 'px');
    for (const p of hud.querySelectorAll('.pill')) { p.style.height = ''; p.style.padding = '0 14px'; }
  }
  const s = LAY.status, st = $('status'), [sx, sy] = toCss(s.x, s.y), sw = s.w * R.px, sh = s.h * R.px;
  st.classList.toggle('row', s.dir === 'row');
  Object.assign(st.style, { left: sx + 'px', top: sy + 'px', width: sw + 'px', height: sh + 'px' });
  const fs = s.dir === 'row' ? clamp(sh * 0.5, 17, 34) : clamp(sh * 0.36, 16, 32);
  st.style.setProperty('--st', Math.round(fs) + 'px');
  st.style.setProperty('--ds', Math.round(clamp(fs * (s.dir === 'row' ? 0.5 : 0.62), 10, 18)) + 'px'); st.style.setProperty('--dg', Math.round(clamp(fs * 0.22, 4, 7)) + 'px'); st.style.setProperty('--dn', Math.round(fs * 0.78) + 'px');
  // the results panel beside (landscape) or below (portrait) the top of the tree
  const q = LAY.res, [rx, ry] = toCss(q.x, q.y), rw = q.w * R.px, rh = q.h * R.px, res = $('res');
  Object.assign(res.style, { left: rx + 'px', top: ry + 'px', width: rw + 'px', height: rh + 'px' });
  const k = Math.min(rw / 330, rh / 330);
  res.style.setProperty('--rh', Math.round(clamp(34 * k, 24, 48)) + 'px'); res.style.setProperty('--rt', Math.round(clamp(18 * k, 14, 24)) + 'px');
  res.style.setProperty('--rs', Math.round(clamp(14 * k, 12, 18)) + 'px'); res.style.setProperty('--rb', Math.round(clamp(25 * k, 19, 32)) + 'px');
}

// ---- drawing, back to front
const WARM = [1, 0.78, 0.45];
function drawScene() {
  const t = G.t, [tx, ty] = LAY.tree;
  const snowLights = [];
  for (let i = 0; i < NB; i++) { const v = BL[i].v; if (v > 0.05) { const [x, y] = bulbCenter(i); snowLights.push([x, y, 34, BULB[i].rgb, 0.85 * v]); } }
  if (G.glow > 0.02) snowLights.push([tx, ty - 80, 100, WARM, 0.45 * G.glow]);
  drawSnow(0, snowLights);
  // the village: cottages, their windows (lit ones glow), chimney smoke
  LAY.houses.forEach((h, k) => {
    const H = HOUSES[h[0]], [hx, hy] = [h[1], h[2]], m = h[3];
    spr(H.s, hx, hy, WHITE, 0, m);
    const lit = G.win[k];
    for (const [wx, wy, ww, wh] of H.wins) {
      const x = m ? hx - wx - ww + 1 : hx + wx, y = hy + wy;
      if (lit != null && t >= lit) {
        const age = t - lit, f = 0.9 + 0.1 * Math.sin(t * 3 + k + wx);
        spr(paintWinLit(ww, wh), x, y, WHITE, FX_EMIT);
        glow(x + ww / 2, y + wh / 2, age < 0.25 ? 20 : 13, scaleA(tint(1, 0.75, 0.4), (age < 0.25 ? 0.7 : 0.38) * f));
      }
    }
    const cx = m ? hx - H.chim[0] : hx + H.chim[0], cy = hy + H.chim[1];
    if (Math.random() < 0.02 * (G.fast || 1)) part({ k: 'puff', x: cx + vr(-1, 1), y: cy, vx: vr(2, 6), vy: vr(-7, -4), drag: 0.25, life: vr(2, 3.2), c: tint(0.62, 0.66, 0.8, 0.32), s: Math.random() < 0.5 ? 2 : 3 });
  });
  for (const [lx, ly] of LAY.lamps) {
    spr(SPR.lamp, lx, ly);
    if (G.lamps != null && t >= G.lamps) { quad(lx - 4, ly - 40, 8, 6, SPR.lampLit.x, SPR.lampLit.y, 8, 6, WHITE, FX_EMIT); glow(lx, ly - 37, 16, scaleA(tint(1, 0.78, 0.42), 0.45)); glow(lx, ly - 37, 6, scaleA(tint(1, 0.92, 0.7), 0.7)); }
  }
  // the tree's own warm light once it is lit, behind it
  if (G.glow > 0.02) glow(tx, ty - 78, 84, scaleA(tint(1, 0.72, 0.36), 0.22 * G.glow));
  spr(SPR.tree, tx, ty);
  drawStrands(t, tx, ty);
  if (G.glow > 0.3) for (let k = 0; k < TREE.ornaments.length; k++) { const o = TREE.ornaments[k], ph = (t * 0.9 + k * 0.37) % 2.2; if (ph < 0.35) spr(SPR.sparkle, tx + o.x - 1, ty + o.y - 1, scaleA(WHITE, Math.sin(ph / 0.35 * PI) * G.glow), FX_ADD); }
  drawBalls(t, tx, ty);
  drawStar(t, tx, ty);
  drawBulbs(t);
  drawHelper(t);
  drawParts();
  drawSnow(1, snowLights);
  drawPops();
}
// the strands: dark until their round is cleared, then a soft glow; flared to full in the payoff
function drawStrands(t, tx, ty) {
  const D = SPR.dot, focus = G.focus;
  for (let si = 0; si < TREE.strands.length; si++) {
    const st = TREE.strands[si], on = G.strand[si], full = G.full[si];
    for (let j = 0; j < st.bulbs.length; j++) {
      const b = st.bulbs[j], x = tx + b.x, y = ty + b.y, m = MINI[b.c];
      const at = on != null ? on + j * 0.035 : null;
      if (at == null || t < at) { quad(x, y, 2, 2, D.x, D.y, 1, 1, m.off); continue; }
      const age = t - at, isFull = full != null && t >= full + j * 0.012, fage = isFull ? t - full - j * 0.012 : 9;
      const tw = 0.72 + 0.28 * Math.sin(t * 2.3 + j * 1.7 + si * 0.9);
      const pk = age < 0.15 ? 1.6 - age / 0.15 * 0.6 : fage < 0.2 ? 1.8 - fage / 0.2 * 0.8 : 1;
      quad(x, y, 2, 2, D.x, D.y, 1, 1, isFull || age < 0.2 ? m.c : m.dim, FX_EMIT);
      if (isFull || age < 0.2) quad(x, y, 1, 1, D.x, D.y, 1, 1, WHITE, FX_EMIT);
      glow(x + 1, y + 1, pk > 1.2 ? 9 : isFull ? 6 : 5, scaleA(m.c, (isFull ? 0.5 : 0.3) * tw * pk * (isFull ? focus : 1)));
    }
  }
}
// the golden balls (one a round past the goal): each drops onto its branch, bounces and sways, then glints now and
// then; at a perfect tree they all shine
function drawBalls(t, tx, ty) {
  const pf = G.perfect;
  for (let k = 0; k < TREE.balls.length; k++) {
    const at = G.balls[k]; if (at == null || t < at) continue;
    const o = TREE.balls[k], age = t - at;
    const dy = age < 0.25 ? -12 * (1 - easeOut(age / 0.25)) : age < 0.45 ? -2 * Math.sin((age - 0.25) / 0.2 * PI) : 0;
    const x = tx + o.x + Math.round(Math.sin(age * 9) * 1.6 * Math.exp(-age * 2.5)), y = ty + o.y + Math.round(dy);
    const shine = pf != null && t >= pf + k * 0.07 ? 0.3 + 0.12 * Math.sin(t * 3 + k) : 0;
    if (age < 0.6 || shine) glow(x, y + 7, age < 0.6 ? 14 : 10, scaleA(tint(1, 0.84, 0.42), Math.max(shine, age < 0.6 ? 0.55 * (1 - age / 0.6) : 0)));
    spr(SPR.ball, x, y);
    const ph = (t * 0.75 + k * 0.53) % (shine ? 1.2 : 2.6);
    if (ph < 0.3) spr(SPR.sparkle, x - 3, y + 3, scaleA(WHITE, Math.sin(ph / 0.3 * PI) * 0.9), FX_ADD);
  }
}
function drawStar(t, tx, ty) {
  const [sx, sy] = [tx + TREE.star[0], ty + TREE.star[1]];
  if (G.starLit != null && t >= G.starLit) {
    const age = t - G.starLit, pulse = 0.82 + 0.18 * Math.sin(t * 3);
    glow(sx, sy - 10, 34 * (age < 0.4 ? 1 + (0.4 - age) * 2 : 1), scaleA(tint(1, 0.85, 0.45), 0.42 * pulse));
    glow(sx, sy - 10, 13, scaleA(tint(1, 0.95, 0.75), 0.6 * pulse));
    spr(SPR.starLit, sx, sy, WHITE, FX_EMIT);
    const rot = t * 0.6; for (let r = 0; r < 4; r++) { const a = rot + r * PI / 2, d = 13 + 2 * Math.sin(t * 4 + r); spr(SPR.sparkle, sx + Math.cos(a) * d, sy - 10 + Math.sin(a) * d, scaleA(WHITE, 0.6), FX_ADD); }
  } else spr(SPR.star, sx, sy);
}
// the six big bulbs: unlit glass, or lit with a halo, a pressed pop and a ring; a wrong bulb dulls and shakes
function drawBulbs(t) {
  const inp = G.mode === 'play' && S.phase === 'input';
  for (let i = 0; i < NB; i++) {
    const L = BL[i], B = BULB[i];
    let [x, y] = bulbPos(i);
    if (L.shake > 0) x += Math.round(Math.sin(L.shake * 60) * 2 * sat(L.shake / 0.15));
    const v = L.v, pp = t - L.t0, pk = pp >= 0 && pp < 0.22 ? Math.sin(pp / 0.22 * PI) * 0.14 * L.kick : 0;
    const [cx, cy] = [x, y + 12];
    // a faint breathing halo on every bulb while it is your turn (they are buttons)
    if (inp && v < 0.5) glow(cx, cy, 14, scaleA(B.c, 0.1 + 0.05 * Math.sin(t * 3 + i)));
    if (v > 0.02) glow(cx, cy, 34, scaleA(B.c, 0.42 * v));
    const s = v > 0.45 ? SPR.bulbLit[i] : SPR.bulb[i];
    const dull = L.dull > 0 ? sat(L.dull / 0.3) : 0;
    const c = dull ? tint(0.55 + 0.45 * (1 - dull), 0.55 + 0.45 * (1 - dull), 0.6 + 0.4 * (1 - dull)) : WHITE;
    if (pk) sprS(s, x, y, 1 + pk, c, v > 0.45 ? FX_EMIT : 0); else spr(s, x, y, c, v > 0.45 ? FX_EMIT : 0);
    if (v > 0.02) glow(cx, cy, 16, scaleA(B.c, 0.4 * v));
    if (L.ring >= 0 && L.ring < 0.35) { const u = L.ring / 0.35; sprS(SPR.ring, cx, cy, 0.7 + u * 0.9, scaleA(B.c, (1 - u) * 0.8), FX_ADD); }
    // the key's number on desktop, small, under each bulb
    if (G.showKeys) { rect(cx - 4, y + 25, 8, 9, col('#140c24', 0.72), FX_EMIT); drawText(String(i + 1), cx, y + 26, tint(1, 0.92, 0.6), 1); }
  }
}
function drawHelper(t) {
  const E = G.helper, [ex, ey] = LAY.helper;
  let pose = E.pose && t < E.until ? E.pose : (G.mode === 'play' && S.phase === 'show' ? 'look' : 'idle');
  if (pose === 'idle' && (t % 3.7) < 0.13) pose = 'blink';
  const hop = E.hopT >= 0 && E.hopT < E.hopDur ? Math.sin(E.hopT / E.hopDur * PI) * E.hopH : 0;
  const breath = pose === 'idle' || pose === 'blink' || pose === 'look' ? (Math.sin(t * 2.4) > 0.6 ? 1 : 0) : 0;
  const sh = SPR.dot; quad(ex - 7 + Math.round(hop / 3), ey, 14 - Math.round(hop / 2), 2, sh.x, sh.y, 1, 1, col('#0a1030', 0.4));
  spr(SPR.helper[pose], ex, ey - Math.round(hop) + breath, WHITE, 0, E.face < 0);
}
