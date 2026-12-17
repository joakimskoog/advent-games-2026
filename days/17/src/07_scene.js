// =====================================================================================
//  Layout and drawing. The rink is the picture: each level gets the biggest whole-number pixels that
//  fit its rink in the space the HTML leaves (portrait: the HUD on top, the buttons along the bottom;
//  landscape: the HUD and the tip on the left, the buttons in a column on the right). The night sky,
//  far hills and snow fill the rest of the screen. pickLayout() (called by resize()) chooses the
//  orientation and the pixel size; layout() places the rink, the scenery and the HTML.
// =====================================================================================
const LAY = { portrait: false, css: null, hor: 40, moon: [0, 0], lanterns: [], bx: 0, by: 0, tree: null };
// the rink's size in game pixels, with its shadow on the snow
const rinkW = L => L.w * TS + 2, rinkH = L => L.h * TS + 4;
// the HTML's rects in CSS pixels, for a window cw x ch with safe insets ins
function cssLayout(cw, ch, ins, portrait) {
  const l = ins.l, t = ins.t, r = cw - ins.r, b = ch - ins.b, W = r - l, H = b - t;
  if (portrait) {
    const m = 8, hh = Math.round(clamp(H * 0.045, 32, 52)), bh = Math.round(clamp(W / 6.2, 48, 76));
    const hud = { x: l + m, y: t + m, w: W - 2 * m, h: 2 * hh + 6 };
    const bar = { x: l + m, y: b - m - bh, w: W - 2 * m, h: bh, gap: Math.round(clamp(W / 60, 4, 8)) };
    const tipR = Math.round(clamp(H * 0.075, 44, 64));            // room for a two-line tip above the buttons
    const top = hud.y + hud.h + m;
    return { l, t, r, b, W, H, hh, hud, bar, tipR, area: { x: l + m, y: top, w: W - 2 * m, h: bar.y - tipR - top } };
  }
  const m = 10, hh = Math.round(clamp(H * 0.06, 30, 54)), gap = 6;
  const bh = Math.round(clamp((H - 2 * m - 4 * gap) / 5 * 0.86, 40, 74)), bw = Math.round(Math.max(66, bh * 1.35));
  const side = Math.round(clamp(W * 0.2, 168, 330));
  const hud = { x: l + m, y: t + m, w: side, h: 2 * hh + 6 };
  const bar = { x: r - m - bw, y: b - m - (5 * bh + 4 * gap), w: bw, h: 5 * bh + 4 * gap, gap, bh };
  const ax = hud.x + side + m;
  return { l, t, r, b, W, H, hh, hud, bar, tipR: 0, area: { x: ax, y: t + m, w: bar.x - m - ax, h: H - 2 * m } };
}
// portrait when the window is taller than wide; the pixel size is the biggest that fits the rink (9x9 before a level loads)
function pickLayout(cw, ch, ins, dpr) {
  const force = DEV ? PARAMS.get('side') : null;
  const portrait = force ? force === 'port' : ch > cw;
  const c = LAY.css = cssLayout(cw, ch, ins, portrait), L = S.L || { w: 9, h: 9 };
  const dps = Math.max(1, Math.floor(Math.min(c.area.w * dpr / rinkW(L), c.area.h * dpr / rinkH(L))));
  return { portrait, dps };
}
// a level whose rink wants a different pixel size re-fits the canvas
function fitLevel() { const f = pickLayout(innerWidth, innerHeight, R.ins || safeInsets(), R.dpr); if (f.dps !== R.dps || f.portrait !== LAY.portrait) resize(); layout(); }

function layout() {
  const c = LAY.css, g = v => v / R.px;                     // CSS -> game pixels (the canvas sits at 0,0)
  placeBoard();
  const L = S.L, top = LAY.by, bot = LAY.by + rinkH(L), hudB = g(c.hud.y + c.hud.h);
  if (LAY.portrait) {
    LAY.hor = Math.round(Math.max(hudB + 4, top - 8));
    // the moon in the band of sky between the HUD and the hills, if there's room for it
    LAY.moon = LAY.hor - hudB >= 34 ? [R.Vw - 22, Math.round((hudB + LAY.hor) / 2 - 4)] : [-99, -99];
  } else {
    LAY.hor = Math.round(R.Vh * 0.36);
    const above = g(c.bar.y);
    LAY.moon = above > 40 ? [Math.round(g(c.bar.x + c.bar.w / 2)), Math.round(above / 2)] : [Math.round(g(c.hud.x + c.hud.w * 0.7)), Math.round(hudB + 22)];
  }
  // lanterns either side of the rink, where there's room on the snow
  LAY.lanterns = [];
  const ax0 = g(c.area.x), ax1 = g(c.area.x + c.area.w), lx = LAY.bx - 12, rx = LAY.bx + L.w * TS + 13, ly = Math.round(bot - 6);
  if (lx - 6 > ax0 && rx + 6 < ax1 && ly > LAY.hor + 22) LAY.lanterns.push([lx, ly], [rx, ly]);
  // the finale's star tree: beside the card in landscape, above it in portrait
  const tb = LAY.portrait ? { x: c.l, y: c.t, w: c.W, h: c.H * 0.52 } : { x: c.l, y: c.t, w: c.W * 0.5, h: c.H };
  const th = Math.min(g(tb.h) * 0.82, g(tb.w) / 0.8 * 0.8);
  LAY.tree = { cx: Math.round(g(tb.x + tb.w / 2)), top: Math.round(g(tb.y + tb.h / 2) - th / 2), h: th };
  placeHtml();
}
// the rink's top-left corner for the level loaded (whole game pixels), centred in its area
// (in portrait centred between the HUD and the buttons, as long as it leaves room for the tip)
function placeBoard() {
  const c = LAY.css, A = c.area, L = S.L; if (!L) return;
  const h = rinkH(L) * R.px, y = c.tipR ? Math.min(A.y + (A.h + c.tipR - h) / 2, A.y + A.h - h) : A.y + (A.h - h) / 2;
  LAY.bx = Math.floor((A.x + (A.w - rinkW(L) * R.px) / 2) / R.px); LAY.by = Math.floor(y / R.px);
}
const cellX = x => LAY.bx + x * TS, cellY = y => LAY.by + y * TS;

// the HTML (HUD, buttons, tip, results) in CSS pixels
function placeHtml() {
  const c = LAY.css, P = LAY.portrait;
  const put = (el, q) => Object.assign(el.style, { left: q.x + 'px', top: q.y + 'px', width: q.w + 'px', height: q.h != null ? q.h + 'px' : '' });
  const hud = $('hud'); put(hud, { x: c.hud.x, y: c.hud.y, w: c.hud.w });
  hud.style.setProperty('--hh', c.hh + 'px'); hud.style.setProperty('--hv', Math.round(c.hh * 0.56) + 'px'); hud.style.setProperty('--hl', Math.round(clamp(c.hh * 0.36, 12, 18)) + 'px');
  const bar = $('bar'); put(bar, c.bar); bar.classList.toggle('col', !P);
  bar.style.setProperty('--bh', (P ? c.bar.h : c.bar.bh) + 'px'); bar.style.setProperty('--bg', c.bar.gap + 'px');
  // the tip: just above the buttons in portrait; under the HUD in landscape
  const tip = $('tip');
  if (P) Object.assign(tip.style, { left: c.bar.x + 'px', width: c.bar.w + 'px', top: 'auto', bottom: (innerHeight - c.bar.y + 6) + 'px' });
  else Object.assign(tip.style, { left: c.hud.x + 'px', width: c.hud.w + 'px', top: (c.hud.y + c.hud.h + 10) + 'px', bottom: 'auto' });
  tip.style.setProperty('--ts', Math.round(P ? clamp(c.W * 0.042, 14, 22) : clamp(c.H * 0.035, 13, 21)) + 'px');
  // results: over the rink after a level; beside (or under) the star tree in the finale
  const q = G.mode === 'fin' ? (P ? { x: c.l + 8, y: c.t + c.H * 0.52, w: c.W - 16, h: c.H * 0.48 - 8 } : { x: c.l + c.W * 0.5, y: c.t + 8, w: c.W * 0.5 - 10, h: c.H - 16 })
    : { x: c.area.x, y: c.area.y, w: c.area.w, h: (P ? c.bar.y - 6 : c.area.y + c.area.h) - c.area.y };
  const res = $('res'); put(res, q);
  const k = Math.min(q.w / 360, q.h / 340);
  res.style.setProperty('--rh', Math.round(clamp(34 * k, 24, 44)) + 'px'); res.style.setProperty('--rt', Math.round(clamp(18 * k, 14, 22)) + 'px');
  res.style.setProperty('--rs', Math.round(clamp(14 * k, 12, 17)) + 'px'); res.style.setProperty('--rb', Math.round(clamp(25 * k, 19, 30)) + 'px');
  $('lv').style.setProperty('--cols', innerWidth < innerHeight ? 3 : 4);
}

// ---- the rink, back to front
// boards are drawn only where they touch the ice; each takes the sprite for which of its neighbours are drawn boards too
function wallMasks(L) {
  const shown = new Uint8Array(L.w * L.h), mask = new Uint8Array(L.w * L.h);
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
    if (L.cell[y * L.w + x] !== WALL) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < L.w && ny < L.h && L.cell[ny * L.w + nx] !== WALL) shown[y * L.w + x] = 1; }
  }
  const at = (x, y) => x >= 0 && y >= 0 && x < L.w && y < L.h && shown[y * L.w + x];
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) if (shown[y * L.w + x]) mask[y * L.w + x] = (at(x, y - 1) ? 1 : 0) | (at(x + 1, y) ? 2 : 0) | (at(x, y + 1) ? 4 : 0) | (at(x - 1, y) ? 8 : 0);
  return { shown, mask };
}
function drawBoard() {
  const L = S.L, t = G.t, W = G.walls, B = G.board;
  const x0 = cellX(0), y0 = cellY(0);
  // a soft shadow on the snow under the rink (under every cell that's drawn)
  const sh = tint(0.1, 0.12, 0.3, 0.28 * B.a);
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const i = y * L.w + x; if (W.shown[i] || L.cell[i] !== WALL) rect(cellX(x) + 2, cellY(y) + 4, TS, TS, sh); }
  void x0; void y0;
  // the floor: ice, snow patches, stars
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
    const i = y * L.w + x, c = L.cell[i]; if (c === WALL) continue;
    const px = cellX(x), py = cellY(y) + B.dy(x, y);
    spr(SPR.ice[Math.floor(hash2(x, y, S.lvl) * 4)], px, py);
    if (c === SNOW) spr(SPR.snowPatch, px, py);
  }
  // skate marks fade over a few seconds
  for (const m of G.marks) {
    const a = sat(1 - m.t / 7) * 0.55; if (a <= 0) continue;
    const c = tint(0.92, 0.98, 1, a), [ax, ay] = [cellX(m.x0) + 8, cellY(m.y0) + 12], [bx, by] = [cellX(m.x1) + 8, cellY(m.y1) + 12];
    if (ay === by) { rect(Math.min(ax, bx), ay - 1, Math.abs(bx - ax) + 1, 1, c); if (m.two) rect(Math.min(ax, bx), ay + 1, Math.abs(bx - ax) + 1, 1, c); }
    else { rect(ax - 2, Math.min(ay, by), 1, Math.abs(by - ay) + 1, c); if (m.two) rect(ax + 1, Math.min(ay, by), 1, Math.abs(by - ay) + 1, c); }
  }
  for (const i of L.stars) {
    const x = i % L.w, y = (i / L.w) | 0, cx = cellX(x) + 8, cy = cellY(y) + 8 + B.dy(x, y), j = S.boxes.indexOf(i), full = j >= 0 && !G.anim && !G.vis.gifts[j].gone;
    const pulse = 0.75 + 0.25 * Math.sin(t * 3 + i);
    glow(cx, cy, 11, scaleA(tint(1, 0.82, 0.3), (full ? 0.5 : 0.32) * pulse * B.a));
    if (!full) spr(SPR.star, cx, cy, WHITE, FX_EMIT);
  }
  // the boards
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const i = y * L.w + x; if (W.shown[i]) spr(SPR.wall[W.mask[i]], cellX(x), cellY(y) + B.dy(x, y)); }
  // things standing on the ice, back to front: snowmen, presents, the elf
  const list = [];
  for (let i = 0; i < L.cell.length; i++) if (L.cell[i] === SNOWMAN) list.push({ y: (i / L.w) | 0, x: i % L.w, k: 'man' });
  G.vis.gifts.forEach((g, j) => list.push({ y: g.y, x: g.x, k: 'gift', j }));
  list.push({ y: G.vis.elf.y + 0.01, x: G.vis.elf.x, k: 'elf' });
  list.sort((a, b) => a.y - b.y);
  for (const e of list) {
    const fx = cellX(e.x) + 8, fy = cellY(e.y) + 15 + B.dy(Math.round(e.x), Math.round(e.y));
    if (e.k === 'man') spr(SPR.snowman, fx, fy + 1);
    else if (e.k === 'gift') drawGift(e.j, fx, fy);
    else drawElf(fx, fy);
  }
  // the hint arrow beside the elf, bobbing the way to go
  if (G.hint != null && !G.anim) {
    const d = G.hint, b = Math.sin(t * 8) * 1.5 + 2, ex = cellX(G.vis.elf.x) + 8, ey = cellY(G.vis.elf.y) + 6;
    const hx = ex + DIRS[d][0] * (13 + b), hy = ey + DIRS[d][1] * (13 + b);
    glow(hx, hy, 9, scaleA(tint(1, 0.85, 0.3), 0.5));
    spr(SPR.arrow[d], hx, hy, col('#ffd86a'), FX_EMIT);
  }
}
function drawGift(j, fx, fy) {
  const g = G.vis.gifts[j], on = !G.anim && S.L.star[S.boxes[j]] && G.vis.giftHome[j];
  if (g.gone) return;
  const hop = g.hop > 0 ? Math.round(Math.sin(sat(1 - g.hop / 0.35) * PI) * 6) : 0;
  const wob = g.wob > 0 ? Math.round(Math.sin(g.wob * 40) * g.wob * 4) : 0;
  if (on) glow(fx, fy - 6, 10, scaleA(tint(1, 0.85, 0.4), 0.35 + 0.15 * Math.sin(G.t * 4 + j)));
  // a little shadow, then the present
  rect(fx - 6, fy, 12, 1, tint(0.2, 0.3, 0.5, 0.35));
  spr(on ? SPR.giftLit[g.k] : SPR.gift[g.k], fx + wob, fy - hop, WHITE, on ? FX(0.06 + 0.06 * Math.sin(G.t * 5 + j)) : 0);
}
// the elf: its facing and pose from what it's doing; a squash frame for a bump; a little bob when idle
function drawElf(fx, fy) {
  const E = G.vis.elf, d = E.dir, dir = d === 0 ? 'up' : d === 2 ? 'down' : 'side', flip = d === 3, set = SPR.elf[dir];
  let pose = 'stand';
  if (E.squash > 0) pose = 'squash';
  else if (G.anim && G.anim.elfMoving) pose = 'slide';
  else if (E.push > 0) pose = 'push';
  else if (E.cheer > 0) pose = 'cheer';
  else if (G.stuck) pose = 'think';
  else if ((G.t % 3.7) < 0.12) pose = 'blink';
  const bob = pose === 'stand' || pose === 'blink' ? (Math.sin(G.t * 3) > 0.6 ? 1 : 0) : 0;
  const hopY = E.cheer > 0 ? Math.round(Math.abs(Math.sin(E.cheer * 9)) * 3) : 0;
  rect(fx - 5, fy, 10, 1, tint(0.2, 0.3, 0.5, 0.35));
  spr(set[pose], fx, fy - bob - hopY, WHITE, 0, flip);
}

// ---- around the rink: falling snow and the lanterns
function drawGround() {
  drawSnow(0, []);
  if (G.fin) return;                          // the finale looks up at the sky
  for (const [lx, ly] of LAY.lanterns) {
    spr(SPR.lantern, lx, ly);
    spr(SPR.lanternLit, lx - 3, ly - 16, WHITE, FX_EMIT);
    glow(lx, ly - 14, 14, scaleA(tint(1, 0.75, 0.4), 0.4 + 0.05 * Math.sin(G.t * 5 + lx)));
  }
}

// ---- the finale: a constellation of a Christmas tree, one star for every present delivered (23), and the 24th on top.
// The outline in order (x from -1 to 1 across the width, y from 0 at the top to 1 at the trunk), then the baubles inside.
const TREE_LINE = [[0, 0.1], [-0.3, 0.34], [-0.15, 0.34], [-0.52, 0.6], [-0.3, 0.6], [-0.75, 0.88], [-0.12, 0.88], [-0.12, 1], [0.12, 1], [0.12, 0.88], [0.75, 0.88], [0.3, 0.6], [0.52, 0.6], [0.15, 0.34], [0.3, 0.34]];
const TREE_BAUBLES = [[0, 0.27], [-0.1, 0.45], [0.14, 0.5], [-0.02, 0.62], [-0.3, 0.74], [0.06, 0.77], [0.38, 0.78], [-0.5, 0.83]];
const TREE = TREE_LINE.concat(TREE_BAUBLES);
// the horizon: in the finale the view tilts up until the sky fills the screen
const horizon = () => G.fin ? Math.round(lerp(LAY.hor, R.Vh * 0.97, easeInOut((G.t - G.fin.t0) / 1.6))) : LAY.hor;
const treeXY = ([u, v]) => [LAY.tree.cx + u * LAY.tree.h * 0.4, LAY.tree.top + v * LAY.tree.h];
function drawTree() {
  const F = G.fin; if (!F) return;
  const s = G.t - F.t0, gold = tint(1, 0.85, 0.45);
  // the lines between outline stars that have both landed, each drawing itself in
  const nL = TREE_LINE.length;
  for (let i = 0; i < nL; i++) {
    const a = F.pts[i], b = F.pts[(i + 1) % nL], tl = Math.max(a.at, b.at) + 0.7;
    const u = sat((s - tl) / 0.25); if (u <= 0) continue;
    const [x0, y0] = treeXY(TREE[i]), [x1, y1] = treeXY(TREE[(i + 1) % nL]), n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * u);
    for (let k = 0; k <= n; k += 2) { const f = k / Math.max(1, Math.hypot(x1 - x0, y1 - y0)); rect(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, 1, 1, scaleA(gold, 0.55), FX_ADD); }
  }
  // the stars: each falls from the sky to its place, then twinkles; baubles in present colours
  const cols = [C.pR, C.pG, C.pB, C.pV];
  F.pts.forEach((p, i) => {
    const u = sat((s - p.at) / 0.7); if (u <= 0) return;
    const [tx, ty] = treeXY(TREE[i]), e = easeOut(u), x = lerp(p.fx * R.Vw, tx, e), y = lerp(-8, ty, e);
    const c = i < nL ? WHITE : cols[i % 4], tw = 0.75 + 0.25 * Math.sin(G.t * 5 + i * 1.7);
    glow(x, y, 6, scaleA(i < nL ? gold : c, 0.4 * tw));
    spr(SPR.sparkle, x, y, scaleA(c, tw), FX_ADD);
  });
  // the star on top
  if (s > F.topAt) {
    const u = sat((s - F.topAt) / 0.5), [x, y] = treeXY(TREE[0]), k = (1 + 0.6 * (1 - u)) * (1.6 + 0.12 * Math.sin(G.t * 3));
    glow(x, y, 16 + 6 * Math.sin(G.t * 2), scaleA(gold, 0.6));
    sprS(SPR.star, x, y, k, WHITE, FX_EMIT);
  }
}

// pools of light on the snow: the lanterns
function sceneLights() { return G.fin ? [] : LAY.lanterns.map(([lx, ly]) => [lx, ly + 1, 18, 0.55, 1, 0.75, 0.42]).slice(0, NLIGHT); }
function drawScene() {
  drawGround();
  if (S.L && G.board.a > 0.01) { ALPHA = G.board.a; drawBoard(); ALPHA = 1; }
  drawTree();
  drawParts(); drawPops();
  drawSnow(1, G.fin ? [] : LAY.lanterns.map(([x, y]) => [x, y - 14, 22, [1, 0.85, 0.6], 0.6]));
}
