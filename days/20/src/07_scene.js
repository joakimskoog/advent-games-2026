// =====================================================================================
//  Layout and drawing. The sack and the bench beside it are the picture: each sack gets the biggest whole-number
//  pixels that fit both in the space the HTML leaves (portrait: the HUD on top, the sack, the bench under it, the
//  buttons along the bottom; landscape: the HUD and the tip on the left, the sack and the bench side by side, the
//  buttons in a column on the right). The bench's width is chosen with the pixel size, so its presents wrap into
//  rows that suit the screen. The night sky, far hills and snow fill the rest.
// =====================================================================================
const LAY = { portrait: false, css: null, hor: 40, moon: [0, 0], lanterns: [], sx: 0, sy: 0, tray: null, slots: [], trayW: 40, fin: null };
const RIM = 6, TOPD = 5, GAP = 12, PADT = 5;      // the bag around the opening, room above it for the bow
// the sack's box in game pixels: the cells, the rim, room for the bow above, a shadow below
const sackBoxW = L => L.w * TS + 2 * RIM + 3, sackBoxH = L => L.h * TS + 2 * RIM + TOPD + 5;
// each present waits in a square slot, so turning it never bumps a neighbour
const slotSide = p => { const [h, w] = bboxOf(p.rots[0]); return Math.max(h, w) * TC + 4; };
// shelf-pack the bench, rows centred, at inner width w: { w, h, slots[i] = { x, y, q } } relative to the inside corner
function packTray(L, order, w) {
  const rows = []; let row = { items: [], w: 0, h: 0 };
  for (const i of order) {
    const q = slotSide(L.pieces[i]);
    if (row.items.length && row.w + 2 + q > w) { rows.push(row); row = { items: [], w: 0, h: 0 }; }
    row.w += (row.items.length ? 2 : 0) + q; row.h = Math.max(row.h, q); row.items.push([i, q]);
  }
  rows.push(row);
  const slots = []; let y = 0, used = 0;
  for (const r of rows) { let x = Math.floor((w - r.w) / 2); for (const [i, q] of r.items) { slots[i] = { x, y: y + Math.floor((r.h - q) / 2), q }; x += q + 2; } y += r.h + 2; used = Math.max(used, r.w); }
  return { w, h: y - 2, slots, used };
}
const trayOuter = T => [T.w + 2 * PADT, T.h + 2 * PADT + 3];
// the HTML's rects in CSS pixels, for a window cw x ch with safe insets ins
function cssLayout(cw, ch, ins, portrait) {
  const l = ins.l, t = ins.t, r = cw - ins.r, b = ch - ins.b, W = r - l, H = b - t;
  // dev ?bare (the cover): no HTML to leave room for, and the picture kept clear of the calendar door's left third
  if (DEV && PARAMS.has('bare')) { const z = { x: 0, y: -99, w: 0, h: 0, gap: 0, bh: 0 }; return { l, t, r, b, W, H, hh: 30, hud: z, bar: z, tipR: 0, area: { x: l + W * 0.26, y: t + 10, w: W * 0.72, h: H - 20 } }; }
  if (portrait) {
    const m = 8, hh = Math.round(clamp(H * 0.045, 32, 52)), bh = Math.round(clamp(W / 6.2, 48, 76));
    const hud = { x: l + m, y: t + m, w: W - 2 * m, h: 2 * hh + 6 };
    const bar = { x: l + m, y: b - m - bh, w: W - 2 * m, h: bh, gap: Math.round(clamp(W / 60, 4, 8)) };
    const tipR = Math.round(clamp(H * 0.07, 40, 60));
    const top = hud.y + hud.h + m;
    return { l, t, r, b, W, H, hh, hud, bar, tipR, area: { x: l + m, y: top, w: W - 2 * m, h: bar.y - tipR - top } };
  }
  const m = 10, hh = Math.round(clamp(H * 0.06, 30, 54)), gap = 6, nb = 4;
  const bh = Math.round(clamp((H - 2 * m - (nb - 1) * gap) / nb * 0.8, 40, 74)), bw = Math.round(Math.max(66, bh * 1.35));
  const side = Math.round(clamp(W * 0.2, 168, 330));
  const hud = { x: l + m, y: t + m, w: side, h: 2 * hh + 6 };
  const bar = { x: r - m - bw, y: b - m - (nb * bh + (nb - 1) * gap), w: bw, h: nb * bh + (nb - 1) * gap, gap, bh };
  const ax = hud.x + side + m;
  return { l, t, r, b, W, H, hh, hud, bar, tipR: 0, area: { x: ax, y: t + m, w: bar.x - m - ax, h: H - 2 * m } };
}
// portrait when the window is taller than wide; then the bench width that allows the biggest pixels
function pickLayout(cw, ch, ins, dpr) {
  const force = DEV ? PARAMS.get('side') : null;
  const portrait = force ? force === 'port' : ch > cw;
  const c = LAY.css = cssLayout(cw, ch, ins, portrait), L = S.L, A = c.area;
  const sw = sackBoxW(L), sh = sackBoxH(L), minW = Math.max(...L.pieces.map(slotSide));
  let best = null;
  for (let w = minW; w <= Math.max(minW, 200); w += 2) {
    const T = packTray(L, S.order, w); if (T.used < w - 1) continue;   // a width the rows don't fill is the same as a narrower one
    const [tw, th] = trayOuter(T);
    const bw = portrait ? Math.max(sw, tw) : sw + GAP + tw, bh = portrait ? sh + GAP + th : Math.max(sh, th);
    const dps = Math.max(1, Math.floor(Math.min(A.w * dpr / bw, A.h * dpr / bh)));
    // the biggest pixels first; then the most compact bench that doesn't stick out past the sack
    const score = dps * 1000 - tw * th * 0.02 - (portrait ? Math.max(0, tw - sw) : Math.max(0, th - sh)) * 3;
    if (!best || score > best.score) best = { score, dps, w };
  }
  LAY.trayW = best.w;
  return { portrait, dps: best.dps };
}
// a sack that wants a different pixel size or bench re-fits the canvas
function fitLevel() { const f = pickLayout(innerWidth, innerHeight, R.ins || safeInsets(), R.dpr); if (f.dps !== R.dps || f.portrait !== LAY.portrait) resize(); layout(); }

function layout() {
  const c = LAY.css, g = v => v / R.px, L = S.L, A = c.area;
  const T = packTray(L, S.order, LAY.trayW), [tw, th] = trayOuter(T), sw = sackBoxW(L), sh = sackBoxH(L);
  const P = LAY.portrait, bw = P ? Math.max(sw, tw) : sw + GAP + tw, bh = P ? sh + GAP + th : Math.max(sh, th);
  const hpx = bh * R.px, y = c.tipR ? Math.min(A.y + (A.h + c.tipR - hpx) / 2, A.y + A.h - hpx) : A.y + (A.h - hpx) / 2;
  const bx = Math.floor(g(A.x + A.w / 2) - bw / 2), by = Math.floor(g(y));
  let sbx, sby, tx, ty;
  if (P) { sbx = bx + Math.floor((bw - sw) / 2); sby = by; tx = bx + Math.floor((bw - tw) / 2); ty = by + sh + GAP; }
  else { sbx = bx; sby = by + Math.floor((bh - sh) / 2); tx = bx + sw + GAP; ty = by + Math.floor((bh - th) / 2); }
  LAY.sx = sbx + RIM; LAY.sy = sby + TOPD + RIM;
  LAY.tray = { x: tx, y: ty, w: tw, h: th };
  LAY.slots = T.slots.map(s => s && { x: tx + PADT + s.x, y: ty + PADT + s.y, q: s.q });
  const hudB = g(c.hud.y + c.hud.h);
  if (P) {
    LAY.hor = Math.round(Math.max(hudB + 4, sby + 6));
    LAY.moon = LAY.hor - hudB >= 34 ? [R.Vw - 22, Math.round((hudB + LAY.hor) / 2 - 4)] : [-99, -99];
  } else {
    LAY.hor = Math.round(Math.min(R.Vh * 0.36, sby + 10));
    const above = g(c.bar.y);
    LAY.moon = above > 40 ? [Math.round(g(c.bar.x + c.bar.w / 2)), Math.round(above / 2)] : [Math.round(g(c.hud.x + c.hud.w * 0.7)), Math.round(hudB + 22)];
  }
  // lanterns either side of everything, where there's room on the snow
  LAY.lanterns = [];
  const ax0 = g(A.x), ax1 = g(A.x + A.w), lx = Math.min(sbx, tx) - 9, rx = Math.max(sbx + sw, tx + tw) + 9, ly = Math.round(Math.max(sby + sh, ty + th) - 4);
  if (lx - 6 > ax0 && rx + 6 < ax1 && ly > LAY.hor + 22) LAY.lanterns.push([lx, ly], [rx, ly]);
  // the finale: the sky over a row of tied sacks, beside the card (landscape) or above it (portrait)
  const fb = P ? { x: c.l, y: c.t, w: c.W, h: c.H * 0.54 } : { x: c.l, y: c.t, w: c.W * 0.52, h: c.H };
  const fx = g(fb.x), fy = g(fb.y), fw = g(fb.w), fh = g(fb.h);
  LAY.fin = { x: fx, y: fy, w: fw, h: fh, moon: [Math.round(fx + fw * 0.5), Math.round(fy + fh * 0.3)], hor: Math.round(fy + fh * 0.66), ground: Math.round(fy + fh * 0.9) };
  placeHtml();
}
const cellX = c => LAY.sx + c * TS, cellY = r => LAY.sy + r * TS;

// the HTML (HUD, buttons, tip, results) in CSS pixels
function placeHtml() {
  const c = LAY.css, P = LAY.portrait;
  const put = (el, q) => Object.assign(el.style, { left: q.x + 'px', top: q.y + 'px', width: q.w + 'px', height: q.h != null ? q.h + 'px' : '' });
  const hud = $('hud'); put(hud, { x: c.hud.x, y: c.hud.y, w: c.hud.w });
  hud.style.setProperty('--hh', c.hh + 'px'); hud.style.setProperty('--hv', Math.round(c.hh * 0.56) + 'px'); hud.style.setProperty('--hl', Math.round(clamp(c.hh * 0.36, 12, 18)) + 'px');
  const bar = $('bar'); put(bar, c.bar); bar.classList.toggle('col', !P);
  bar.style.setProperty('--bh', (P ? c.bar.h : c.bar.bh) + 'px'); bar.style.setProperty('--bg', c.bar.gap + 'px');
  const tip = $('tip');
  if (P) Object.assign(tip.style, { left: c.bar.x + 'px', width: c.bar.w + 'px', top: 'auto', bottom: (innerHeight - c.bar.y + 6) + 'px' });
  else Object.assign(tip.style, { left: c.hud.x + 'px', width: c.hud.w + 'px', top: (c.hud.y + c.hud.h + 10) + 'px', bottom: 'auto' });
  tip.style.setProperty('--ts', Math.round(P ? clamp(c.W * 0.042, 14, 22) : clamp(c.H * 0.035, 13, 21)) + 'px');
  // results: over the sack and bench after a sack; beside (or under) the sky in the finale
  const q = G.mode === 'fin' ? (P ? { x: c.l + 8, y: c.t + c.H * 0.54, w: c.W - 16, h: c.H * 0.46 - 8 } : { x: c.l + c.W * 0.52, y: c.t + 8, w: c.W * 0.48 - 10, h: c.H - 16 })
    : { x: c.area.x, y: c.area.y, w: c.area.w, h: (P ? c.bar.y - 6 : c.area.y + c.area.h) - c.area.y };
  const res = $('res'); put(res, q);
  const k = Math.min(q.w / 360, q.h / 320);
  res.style.setProperty('--rh', Math.round(clamp(34 * k, 24, 44)) + 'px'); res.style.setProperty('--rt', Math.round(clamp(18 * k, 14, 22)) + 'px');
  res.style.setProperty('--rs', Math.round(clamp(14 * k, 12, 17)) + 'px'); res.style.setProperty('--rb', Math.round(clamp(25 * k, 19, 30)) + 'px');
  $('lv').style.setProperty('--cols', 3);
}

// ---- a present, drawn a cell at a time at any cell size cs (16 px tiles from 13 px up, else the bench ones), its ribbon
// along the row and the column through its bow cell (the cell nearest its middle), and the bow
const BOWCELL = new Map();
function bowCell(cells) {
  const key = cellsKey(cells); let b = BOWCELL.get(key);
  if (b) return b;
  let mr = 0, mc = 0; for (const [r, c] of cells) { mr += r; mc += c; } mr /= cells.length; mc /= cells.length;
  let best = 1e9; for (const q of cells) { const d = (q[0] + 0.5 - mr - 0.5) ** 2 + (q[1] + 0.5 - mc - 0.5) ** 2; if (d < best - 1e-6) { best = d; b = q; } }
  BOWCELL.set(key, b); return b;
}
function drawPiece(k, cells, x, y, cs, fx = 0) {
  const s = cs > 13 ? 16 : TC, set = SPR.tile[s][k], on = (r, c) => cells.some(q => q[0] === r && q[1] === c);
  const X = c => Math.round(x + c * cs), Y = r => Math.round(y + r * cs);
  for (const [r, c] of cells) {
    const m = (on(r - 1, c) ? 1 : 0) | (on(r, c + 1) ? 2 : 0) | (on(r + 1, c) ? 4 : 0) | (on(r, c - 1) ? 8 : 0), t = set[m];
    quad(X(c), Y(r), X(c + 1) - X(c), Y(r + 1) - Y(r), t.x, t.y, t.w, t.h, WHITE, fx);
  }
  // inner corners: a pixel of ink where two neighbours are in but the cell between them isn't
  for (const [r, c] of cells) for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    if (on(r + dr, c) && on(r, c + dc) && !on(r + dr, c + dc)) rect(dc > 0 ? X(c + 1) - 1 : X(c), dr > 0 ? Y(r + 1) - 1 : Y(r), 1, 1, C.ink);
  }
  const [rib, ribD] = RIB[PAPERS[k].rib], b = bowCell(cells), bt = cs > 13 ? 2 : 1, mid = Math.floor(cs / 2) - (bt > 1 ? 1 : 0);
  // the vertical ribbon: the run of cells in the bow's column
  for (const [r, c] of cells) {
    if (c !== b[1]) continue;
    let ok = true; for (let rr = Math.min(r, b[0]); rr <= Math.max(r, b[0]); rr++) if (!on(rr, c)) ok = false; if (!ok) continue;
    const y0 = Y(r) + (on(r - 1, c) ? 0 : 1), y1 = Y(r + 1) - (on(r + 1, c) ? 0 : 1), xx = X(c) + mid;
    rect(xx, y0, 1, y1 - y0, rib); if (bt > 1) rect(xx + 1, y0, 1, y1 - y0, ribD);
  }
  for (const [r, c] of cells) {
    if (r !== b[0]) continue;
    let ok = true; for (let cc = Math.min(c, b[1]); cc <= Math.max(c, b[1]); cc++) if (!on(r, cc)) ok = false; if (!ok) continue;
    const x0 = X(c) + (on(r, c - 1) ? 0 : 1), x1 = X(c + 1) - (on(r, c + 1) ? 0 : 1), yy = Y(r) + mid;
    rect(x0, yy, x1 - x0, 1, rib); if (bt > 1) rect(x0, yy + 1, x1 - x0, 1, ribD);
  }
  spr(SPR.bow[s][PAPERS[k].rib], X(b[1]) + cs / 2, Y(b[0]) + cs / 2 - (s === 16 ? 1 : 0), WHITE, fx);
}
const paperOf = i => S.L.pieces[i].stuffer ? STUFFER_PAPER : (i + S.lvl * 3) % 8;

// ---- the sack, back to front: a rounded burlap bag on the snow (its shadow, folds), the opening (a rolled lip, the dark
// burlap inside), the kitten, the presents in it, the flaps closing over a packed sack, the drawstring's bow and tag
// the opening's lip: a band w px wide just outside every edge of the opening, corners filled, in colour col
function lipBand(L, ox, oy, w, col) {
  const IN = (r, c) => r >= 0 && c >= 0 && r < L.h && c < L.w && L.cell[r * L.w + c] !== OUT;
  for (let r = 0; r < L.h; r++) for (let c = 0; c < L.w; c++) {
    if (!IN(r, c)) continue;
    const x = ox + c * TS, y = oy + r * TS, U = !IN(r - 1, c), D = !IN(r + 1, c), Lf = !IN(r, c - 1), Rt = !IN(r, c + 1);
    if (U) rect(x, y - w, TS, w, col); if (D) rect(x, y + TS, TS, w, col);
    if (Lf) rect(x - w, y, w, TS, col); if (Rt) rect(x + TS, y, w, TS, col);
    if (U && Lf) rect(x - w, y - w, w, w, col); if (U && Rt) rect(x + TS, y - w, w, w, col);
    if (D && Lf) rect(x - w, y + TS, w, w, col); if (D && Rt) rect(x + TS, y + TS, w, w, col);
  }
}
// the bag: a rounded rectangle of burlap round the whole grid, lighter at the top, with a few folds where it isn't open
function drawBag(L, ox, oy) {
  const x = ox - RIM, y = oy - RIM, w = L.w * TS + 2 * RIM, h = L.h * TS + 2 * RIM, rad = 9;
  const ins = j => { const d = j < rad ? rad - j - 0.5 : j >= h - rad ? j - (h - rad) + 0.5 : 0; return d > 0 ? Math.round(rad - Math.sqrt(rad * rad - d * d)) : 0; };
  for (let j = 0; j < h; j++) { const k = ins(j); rect(x + k + 2, y + j + 4, w - 2 * k, 1, tint(0.1, 0.12, 0.3, 0.3)); }
  for (let j = 0; j < h; j++) {
    const k = ins(j); rect(x + k, y + j, w - 2 * k, 1, C.ink);
    if (j === 0 || j === h - 1) continue;
    const k1 = Math.max(k + 1, ins(j - 1) === k && ins(j + 1) === k ? k + 1 : k + 1);
    rect(x + k1, y + j, w - 2 * k1, 1, j < 3 ? C.burlapL : j > h - 4 ? C.burlapD : C.burlap);
    if (j > h - 4 || j < 3) continue;
    rect(x + k1, y + j, 1, 1, C.burlapL); rect(x + w - k1 - 1, y + j, 1, 1, C.burlapD);
  }
  // folds in the burlap round the opening
  for (let r = -1; r <= L.h; r++) for (let c = -1; c <= L.w; c++) {
    if (r >= 0 && c >= 0 && r < L.h && c < L.w && L.cell[r * L.w + c] !== OUT) continue;
    const h1 = hash2(c, r, 11), cx = ox + c * TS + 3 + Math.floor(h1 * 9), cy = oy + r * TS + 3 + Math.floor(hash2(c, r, 12) * 9);
    if (cx < x + 4 || cy < y + 4 || cx > x + w - 9 || cy > y + h - 9) continue;
    const n = 3 + Math.floor(h1 * 3), dir = h1 > 0.5 ? 1 : -1;
    for (let k = 0; k < n; k++) { rect(cx + k * dir, cy + k, 1, 1, C.burlapD); rect(cx + k * dir + 1, cy + k, 1, 1, C.burlapL); }
  }
}
function drawSack() {
  const L = S.L, B = G.board, ox = LAY.sx, oy = LAY.sy + B.dy, t = G.t;
  drawBag(L, ox, oy);
  lipBand(L, ox, oy, 3, C.burlapL); lipBand(L, ox, oy, 2, C.burlapDD); lipBand(L, ox, oy, 1, C.ink);
  for (let r = 0; r < L.h; r++) for (let c = 0; c < L.w; c++) {
    const v = L.cell[r * L.w + c]; if (v === OUT) continue;
    const x = ox + c * TS, y = oy + r * TS;
    spr(SPR.burlap[Math.floor(hash2(c, r, S.lvl) * 4)], x, y);
    // the inside is in shadow under the rim
    if (r === 0 || L.cell[(r - 1) * L.w + c] === OUT) rect(x, y, TS, 2, tint(0.18, 0.1, 0.05, 0.45));
    if (c === 0 || L.cell[r * L.w + c - 1] === OUT) rect(x, y, 1, TS, tint(0.18, 0.1, 0.05, 0.35));
  }
  // the kitten, asleep on its two cells, breathing; a Z now and then
  if (L.kitty.length && !G.kittyOut) {
    const k0 = Math.min(...L.kitty), x = ox + (k0 % L.w) * TS, y = oy + ((k0 / L.w) | 0) * TS, br = Math.sin(t * 2.2) > 0.3 ? 1 : 0;
    quad(x, y + br, 32, 16 - br, SPR.kitten.x, SPR.kitten.y, 32, 16);
  }
  // the presents in the sack (not the one being dragged)
  for (let i = 0; i < L.pieces.length; i++) if (S.at[i] && !(G.hold && G.hold.i === i)) drawVis(i, G.hover === i && !G.hold && G.mode === 'play' ? FX(0.12) : 0);
  // the flaps closing over a packed sack: burlap creeping in from the rim, row by row
  if (G.tie && G.tie.cover > 0) {
    const f = G.tie.cover;
    for (let r = 0; r < L.h; r++) for (let c = 0; c < L.w; c++) {
      if (L.cell[r * L.w + c] === OUT) continue;
      const d = Math.min(r + 1, L.h - r) / Math.ceil(L.h / 2);   // 0 at the rim rows, 1 in the middle
      if (d <= f) spr(SPR.cover[(r * 3 + c) % 4], ox + c * TS, oy + r * TS);
    }
    if (f >= 1) { rect(ox + Math.floor(L.w / 2) * TS - (L.w % 2 ? 0 : 1), oy + 2, 1, L.h * TS - 4, C.burlapD); }
  }
  // the drawstring's bow and tag at the top of the sack, over the middle of the top row
  const [bx, by] = sackBowXY(), pop = G.tie ? G.tie.bow : 0;
  const k = 1 + 0.5 * Math.sin(sat(pop) * PI);
  spr(SPR.tag, bx + 9, by + 1 + Math.round(Math.sin(t * 1.7) * 0.6));
  rect(bx + 15, by + Math.round(Math.sin(t * 1.7) * 0.6), 2, 2, C.rope);
  if (k > 1.01) sprS(SPR.sackBow, bx, by, k); else spr(SPR.sackBow, bx, by);
}
// the bench: planks, snow along its back edge, a darker front
function drawTray() {
  const T = LAY.tray; if (!T) return;
  rect(T.x + 2, T.y + 4, T.w, T.h, tint(0.1, 0.12, 0.3, 0.3));
  rect(T.x - 1, T.y - 1, T.w + 2, T.h + 2, C.ink);
  for (let y = 0, j = 0; y < T.h - 3; y += 8, j++) {
    const hgt = Math.min(8, T.h - 3 - y);
    for (let x = -((j * 7) % 16); x < T.w; x += 16) {
      const p = SPR.plank[(j + Math.floor(x / 16) + 9) % 3], x0 = Math.max(0, x), w = Math.min(x + 16, T.w) - x0;
      if (w > 0) quad(T.x + x0, T.y + y, w, hgt, p.x + (x0 - x), p.y, w, hgt);
    }
  }
  rect(T.x, T.y + T.h - 3, T.w, 3, C.benchDD); rect(T.x, T.y + T.h - 3, T.w, 1, C.benchD);
  for (let x = 0; x < T.w; x++) { const h = hash2(x, 3, 7); if (h > 0.35) rect(T.x + x, T.y, 1, h > 0.75 ? 2 : 1, h > 0.6 ? C.snow : C.snowS); }
}
// a present at its visible place (G.vis[i]): on the bench, in the sack, flying between them or held
function drawVis(i, fx = 0) {
  const v = G.vis[i], p = S.L.pieces[i], cells = p.rots[S.rot[i]];
  if (v.pop <= 0) return;
  const hop = v.hop > 0 ? Math.round(Math.sin(sat(1 - v.hop / 0.22) * PI) * 2) : 0, rise = Math.round((1 - easeOut(v.pop)) * 6);
  const fl = v.flash > 0 ? FX(v.flash * 0.6) : 0, dy = S.at[i] && !(G.hold && G.hold.i === i) ? G.board.dy : 0;
  drawPiece(paperOf(i), cells, v.x, v.y - hop - rise + dy, v.cs, fx || fl);
}
function drawTrayPieces() {
  const L = S.L;
  for (let i = 0; i < L.pieces.length; i++) {
    if (S.at[i] || (G.hold && G.hold.i === i)) continue;
    const v = G.vis[i];
    // the stuffer glows gold and twinkles
    if (L.pieces[i].stuffer) {
      const [h, w] = bboxOf(L.pieces[i].rots[S.rot[i]]), cx = v.x + w * v.cs / 2, cy = v.y + h * v.cs / 2;
      glow(cx, cy, 13 + 2 * Math.sin(G.t * 3), scaleA(tint(1, 0.82, 0.35), 0.75));
      const tw = (G.t * 1.3) % 2, corner = tw < 1 ? [v.x - 1, v.y - 1] : [v.x + w * v.cs + 1, v.y + h * v.cs + 1], a = Math.sin((tw % 1) * PI);
      spr(SPR.twinkle, corner[0], corner[1], scaleA(C.starL, a), FX_ADD);
    }
    drawVis(i, G.hover === i && !G.hold ? FX(0.12) : 0);
  }
}
// where the held present would land (white) or that it can't (red), then the present itself with its shadow
function drawHeld() {
  const h = G.hold; if (!h) return;
  const i = h.i, cells = S.L.pieces[i].rots[S.rot[i]], v = G.vis[i];
  if (h.spot) for (const [r, c] of cells) rect(cellX(h.spot[1] + c) + 1, cellY(h.spot[0] + r) + 1, TS - 2, TS - 2, h.spot.ok ? tint(1, 1, 0.9, 0.28) : tint(1, 0.25, 0.25, 0.3));
  for (const [r, c] of cells) rect(Math.round(v.x + c * v.cs + 3), Math.round(v.y + r * v.cs + 5), Math.round(v.cs), Math.round(v.cs), tint(0.05, 0.03, 0.12, 0.32));
  drawVis(i);
}

// ---- around the sack: falling snow and the lanterns
function drawGround() {
  drawSnow(0, []);
  if (G.fin) return;
  for (const [lx, ly] of LAY.lanterns) {
    spr(SPR.lantern, lx, ly);
    spr(SPR.lanternLit, lx - 3, ly - 16, WHITE, FX_EMIT);
    glow(lx, ly - 14, 14, scaleA(tint(1, 0.75, 0.4), 0.4 + 0.05 * Math.sin(G.t * 5 + lx)));
  }
}
// the kitten, once it has hopped out of a packed sack: an arc to the snow beside it, then it sits and blinks
function drawKittyOut() {
  const K = G.kittyOut; if (!K) return;
  const u = sat((G.t - K.t0) / 0.55), x = lerp(K.x0, K.x1, u), y = lerp(K.y0, K.y1, u) - Math.sin(u * PI) * 22;
  const s = SPR.kittenSit, blink = (G.t % 3.1) < 0.12;
  rect(K.x1 - 5, K.y1, 11, 1, tint(0.2, 0.3, 0.5, 0.35 * u));
  spr(s, x, y, WHITE, 0, K.flip);
  if (blink && u >= 1) { const e = SPR.kittenEyes, f = K.flip; for (let j = 0; j < 4; j += 2) { const ex = f ? s.w - 1 - e[j] : e[j]; rect(Math.round(x) - (f ? s.w - 1 - s.ax : s.ax) + ex, Math.round(y) - s.ay + e[j + 1], 1, 1, C.cat); } }
}

// ---- the finale: the six tied sacks wait on the snow, and Santa's sleigh crosses the moon, taking each one up as it passes
const FIN = { fade: 0.8, sleigh: 2.0, cross: 5.2 };
function finSackX(i) { const F = LAY.fin, n = LEVELS.length, gap = Math.min(30, (F.w - 24) / n); return Math.round(F.x + F.w / 2 + (i - (n - 1) / 2) * gap); }
function sleighXY(s) {
  const F = LAY.fin, u = (s - FIN.sleigh) / FIN.cross;
  return [F.x - 40 + (F.w + 80) * u, F.moon[1] + 6 - Math.sin(u * PI) * 8 + Math.sin(s * 3) * 1.5];
}
function drawFinale() {
  const F = G.fin; if (!F) return;
  const s = G.t - F.t0;
  // the sleigh, in front of the moon
  if (s > FIN.sleigh && s < FIN.sleigh + FIN.cross) { const [x, y] = sleighXY(s); spr(SPR.sleigh, x, y); }
  // the sacks: dropping onto the snow, waiting, then whisked up to the sleigh as it passes over them
  for (let i = 0; i < LEVELS.length; i++) {
    const x = finSackX(i), g = LAY.fin.ground, k = F.sacks[i];
    const d = sat((s - FIN.fade - i * 0.12) / 0.35);
    if (d <= 0) continue;
    if (k.up == null) {
      const y = lerp(g - 50, g, easeIn(d)) - (d >= 1 ? Math.round(Math.abs(Math.sin((s - FIN.fade - i * 0.12 - 0.35) * 9)) * 2 * Math.exp(-(s - FIN.fade - i * 0.12 - 0.35) * 4)) : 0);
      rect(x - 9, g, 19, 1, tint(0.2, 0.3, 0.5, 0.35));
      spr(SPR.closedSack, x, y);
      if (P.stars[i] >= 2) spr(SPR.sparkle, x + 8, y - 22 + Math.round(Math.sin(G.t * 4 + i)), scaleA(C.starL, 0.6 + 0.4 * Math.sin(G.t * 5 + i)), FX_ADD);
    } else {
      const u = sat((s - k.up) / 0.6); if (u >= 1) continue;
      const [sx, sy] = sleighXY(k.up + 0.6), e = easeIn(u);
      sprS(SPR.closedSack, lerp(x, sx - 4, e), lerp(g, sy + 4, e) - Math.sin(u * PI) * 10, 1 - 0.6 * e);
    }
  }
}

// pools of light on the snow: the lanterns
function sceneLights() { return G.fin ? [] : LAY.lanterns.map(([lx, ly]) => [lx, ly + 1, 18, 0.55, 1, 0.75, 0.42]).slice(0, NLIGHT); }
function drawScene() {
  drawGround();
  if (S.L && G.board.a > 0.01) {
    ALPHA = G.board.a;
    ALPHA = G.board.a * G.benchA; if (ALPHA > 0.01) { drawTray(); drawTrayPieces(); }
    ALPHA = G.board.a; drawSack(); drawKittyOut();
    ALPHA = 1;
  }
  drawFinale();
  if (!G.fin) drawHeld();
  drawParts(); drawPops();
  drawSnow(1, G.fin ? [] : LAY.lanterns.map(([x, y]) => [x, y - 14, 22, [1, 0.85, 0.6], 0.6]));
}
