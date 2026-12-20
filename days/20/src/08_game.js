// =====================================================================================
//  The game: modes (card -> play -> done -> play ... and the sacks sheet; the finale when every sack is packed),
//  dragging presents between the bench and the sack (a tap turns one), the packed and perfect states, tying a sack
//  up (the kitten hops out, the flaps close, the drawstring pulls, the sack hops), saved progress, the HTML HUD and
//  stats() for the tests.
// =====================================================================================
const PERF = { last: 0, acc: 0, frames: 0, fps: 60, ms: 16.7, cpu: 0, worst: 0, worstAcc: 0 };
const G = {
  mode: 'card', t: 0, q: [], hold: null, press: null, hover: -1, vis: [], tie: null, kittyOut: null, fin: null, packedSaid: false,
  tipT: 0, tipKind: '', flash: 0, winFlash: 0, aur: 0.15, snow: 60, prevMode: 'play', acts: 0,
  board: { t: 9, a: 1, dy: 0 }, benchA: 1,
};
function later(dt, fn, tag) { G.q.push({ at: G.t + dt, fn, tag }); }
function runLater() { if (!G.q.length) return; const due = G.q.filter(e => e.at <= G.t); G.q = G.q.filter(e => e.at > G.t); for (const e of due) e.fn(); }

// ---- progress, kept between visits: stars per sack (1 packed, 2 perfect), whether the finale was seen, the last sack
const SAVE_KEY = 'advent26-day20';
const P = { stars: LEVELS.map(() => 0), fin: false, last: 0 };
function loadProgress() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    if (Array.isArray(d.stars)) d.stars.forEach((v, i) => { if (i < LEVELS.length) P.stars[i] = clamp(v | 0, 0, 2); });
    P.fin = !!d.fin; P.last = clamp(d.last | 0, 0, LEVELS.length - 1);
    AU.musicOn = localStorage.getItem('advent26-day20-music') !== '0';
  } catch (e) {}
}
function saveProgress() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(P)); } catch (e) {} }
const packedCount = () => P.stars.filter(v => v > 0).length;
const totalStars = () => P.stars.reduce((a, b) => a + b, 0);
// you can skip one sack, but not two in a row
const isOpen = i => i < 2 || P.stars[i - 1] > 0 || P.stars[i - 2] > 0;
const firstToPlay = () => { const i = P.stars.findIndex((v, k) => v === 0 && isOpen(k)); return i < 0 ? P.last : i; };

function setMode(m) { G.mode = m; document.body.className = m + (IN.touch ? ' touch' : ''); }
function startGame() {
  if (G.mode !== 'card') return;
  audioUnlock(); windOn(); musicStart();
  $('card').classList.add('hide');
  goLevel(firstToPlay());
}
// a present's place on the bench: the middle of its slot, at bench size
function trayXY(i) {
  const s = LAY.slots[i], [h, w] = bboxOf(S.L.pieces[i].rots[S.rot[i]]);
  return [s.x + Math.floor((s.q - w * TC) / 2), s.y + Math.floor((s.q - h * TC) / 2)];
}
// load sack i: it drops onto the snow, and the presents pop up on the bench one by one
function goLevel(i) {
  loadLevel(i); P.last = i; saveProgress();
  G.fin = null; G.tie = null; G.kittyOut = null; G.hold = null; G.press = null; G.hover = -1; G.packedSaid = false; G.acts = 0;
  G.q = G.q.filter(e => e.tag === 'keep');
  setMode('play'); fitLevel();
  G.vis = S.L.pieces.map((p, j) => { const [x, y] = trayXY(j); return { x, y, cs: TC, pop: -0.25 - S.order.indexOf(j) * 0.07, hop: 0, flash: 0 }; });
  G.board.t = 0; G.benchA = 1;
  PARTS.length = 0; POPS.length = 0;
  $('res').classList.add('hide'); $('lv').classList.add('hide');
  $('bTie').classList.add('hidden'); $('bTie').classList.remove('glow');
  showTip(P.stars[i] === 0 ? tipFor(i) : null);
  HUD.cache = {};
  sfx('arrive', 0.1);
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
function tipFor(i) {
  const t = LEVELS[i].tip; if (!t) return null;
  if (t === 'TURN') return IN.touch ? 'Tap a present to turn it.' : 'Click a present to turn it. While dragging, R, Space or the wheel turns it.';
  return t;
}

// ---- where a present would land in the sack: the spot nearest the held present (within most of a cell) where it fits
function landing(i, hx, hy) {
  const L = S.L, cells = L.pieces[i].rots[S.rot[i]], [bh, bw] = bboxOf(cells);
  const fr = (hy - LAY.sy) / TS, fc = (hx - LAY.sx) / TS;
  // nowhere near the sack: no landing
  if (fr + bh < 0.4 || fc + bw < 0.4 || fr > L.h - 0.4 || fc > L.w - 0.4) return null;
  const r0 = Math.round(fr), c0 = Math.round(fc);
  let best = null, bd = 0.78 * 0.78;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const r = r0 + dr, c = c0 + dc, d = (r - fr) ** 2 + (c - fc) ** 2;
    if (d < bd && fits(L, S.occ, i, S.rot[i], r, c)) { bd = d; best = [r, c]; }
  }
  if (best) { best.ok = true; return best; }
  const bad = [r0, c0]; bad.ok = false; return bad;
}
// what's under a point (game px): a present in the sack, else the nearest on the bench (within a few pixels)
function pieceAt(gx, gy) {
  const L = S.L, r = Math.floor((gy - LAY.sy) / TS), c = Math.floor((gx - LAY.sx) / TS);
  if (r >= 0 && c >= 0 && r < L.h && c < L.w && S.occ[r * L.w + c] >= 0) return S.occ[r * L.w + c];
  let best = -1, bd = (IN.touch ? 7 : 3) ** 2;
  for (let i = 0; i < L.pieces.length; i++) {
    if (S.at[i]) continue;
    const v = G.vis[i];
    for (const [cr, cc] of L.pieces[i].rots[S.rot[i]]) {
      const x0 = v.x + cc * v.cs, y0 = v.y + cr * v.cs, dx = Math.max(x0 - gx, 0, gx - x0 - v.cs), dy = Math.max(y0 - gy, 0, gy - y0 - v.cs), d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
  }
  return best;
}

// ---- dragging: a press on a present becomes a drag once it moves; a press that doesn't move is a tap (it turns)
function beginDrag(pr) {
  const i = pr.i;
  const from = S.at[i] ? { at: S.at[i].slice(), rot: S.rot[i] } : null;
  if (from) takeOut(i, true);
  G.hold = { i, id: pr.id, u: pr.u, v: pr.v, gx: pr.gx, gy: pr.gy, touch: pr.touch, from, spot: null, x: 0, y: 0 };
  holdMove(pr.gx, pr.gy);
  sfx('pick', 0.04); G.acts++;
  clearPackedTip();
  checkState();
}
function holdMove(gx, gy) {
  const h = G.hold; if (!h) return;
  h.gx = gx; h.gy = gy;
  const lift = h.touch ? Math.round(30 / R.px) : 0;
  h.x = gx - h.u * TS; h.y = gy - h.v * TS - lift;
  h.spot = landing(h.i, h.x, h.y);
}
function drop() {
  const h = G.hold; if (!h) return;
  G.hold = null;
  const i = h.i, s = h.spot;
  if (s && s.ok) { putIn(i, s[0], s[1]); placed(i); }
  else if (h.from && s) { putIn(i, h.from.at[0], h.from.at[1], h.from.rot); sfx('nope', 0.1); pop('NO ROOM', G.vis[i].x + 8, G.vis[i].y - 4, tint(1, 0.8, 0.7), 1, 0.8); }
  else { sfx(s ? 'nope' : 'back', 0.06); if (s) pop('NO ROOM', h.x + 8, h.y - 4, tint(1, 0.8, 0.7), 1, 0.8); }
  S.ev.length = 0;
  checkState();
}
// a present lands in the sack: a thump (deeper for bigger ones), a puff of burlap dust
function placed(i) {
  const p = S.L.pieces[i], [r, c] = S.at[i], cells = p.rots[S.rot[i]];
  sfx('place', 0.03, p.size, p.stuffer);
  G.vis[i].hop = 0.22;
  for (const [dr, dc] of cells) if (Math.random() < 0.5) poof(cellX(c + dc) + 8, cellY(r + dr) + 12, 2, tint(0.85, 0.7, 0.5, 0.7), 2);
  if (p.stuffer) { sparkles(cellX(c) + 8, cellY(r) + 8, 10, [C.star, C.starL, WHITE], 28, 0.7); }
}
function tapTurn(i) {
  if (G.mode !== 'play') return;
  const ok = turnPiece(i); S.ev.length = 0; G.acts++;
  if (ok) { sfx('turn', 0.03); G.vis[i].hop = 0.18; G.vis[i].flash = 0.25; }
  else { sfx('nope', 0.1); G.vis[i].flash = 0.15; pop('NO ROOM', G.vis[i].x + 8, G.vis[i].y - 4, tint(1, 0.8, 0.7), 1, 0.8); }
  checkState();
}
// turn the held present, keeping the spot you grabbed it by under the pointer
function turnHeld() {
  const h = G.hold; if (!h) return false;
  const [bh] = bboxOf(S.L.pieces[h.i].rots[S.rot[h.i]]);
  turnPiece(h.i); S.ev.length = 0;
  const u = h.u; h.u = bh - h.v; h.v = u;
  holdMove(h.gx, h.gy); sfx('turn', 0.03); G.acts++;
  return true;
}
function doEmpty() {
  if (G.mode !== 'play') return;
  if (G.hold) { G.hold = null; }
  if (emptySack()) sfx('empty', 0.1); S.ev.length = 0; G.acts++;
  checkState();
}

// ---- packed (every present but the stuffer in): offer to tie it up. Perfect (the stuffer in too): tie it up at once.
function checkState() {
  if (G.mode !== 'play') return;
  const packed = !G.hold && isPacked(), perfect = packed && isPerfect();
  $('bTie').classList.toggle('hidden', !packed);
  if (perfect) { G.mode = 'tying'; later(0.35, tieUp); return; }
  if (packed && !G.packedSaid) {
    G.packedSaid = true; sfx('packed', 0.2); $('bTie').classList.add('glow');
    showTip('All packed! Tie it up, or squeeze in the golden stocking stuffer for a second ★.', 'good');
  }
  if (!packed && G.packedSaid) { G.packedSaid = false; $('bTie').classList.remove('glow'); clearPackedTip(); }
}
function clearPackedTip() { if (G.tipKind === 'good') showTip(null); }

// ---- tying up: the kitten hops out, the flaps close, the drawstring pulls tight, the sack hops twice; then the card
function tieUp() {
  if (G.mode !== 'play' && G.mode !== 'tying') return;
  if (!isPacked()) return;
  setMode('done'); G.hold = null; G.press = null; showTip(null); $('bTie').classList.add('hidden'); $('bTie').classList.remove('glow');
  const perfect = isPerfect(), st = starsFor(true, perfect), was = P.stars[S.lvl];
  P.stars[S.lvl] = Math.max(was, st); saveProgress();
  const first = !P.fin && packedCount() === LEVELS.length;
  G.tie = { t0: G.t, cover: 0, bow: 0, perfect };
  const L = S.L;
  if (L.kitty.length) {
    const k0 = Math.min(...L.kitty), x0 = LAY.sx + (k0 % L.w) * TS + 16, y0 = LAY.sy + ((k0 / L.w) | 0) * TS + 14;
    const left = (k0 % L.w) < L.w / 2, x1 = left ? LAY.sx - RIM - 9 : LAY.sx + L.w * TS + RIM + 9;
    G.kittyOut = { t0: G.t, x0, y0, x1, y1: LAY.sy + L.h * TS + RIM, flip: !left };
    sfx('mew', 0.1);
  }
  const W = (dt, fn) => later(dt, fn, 'win');
  W(0.2, () => sfx('rustle', 0.1));
  W(0.85, () => {
    sfx('tie', 0.1);
    const [bx, by] = sackBowXY(); sparkles(bx, by, 10, [C.rope, WHITE, C.star], 26, 0.6);
  });
  W(1.2, () => { sfx('thump', 0.05); });
  W(1.25, () => {
    sfx('win', 0.2, perfect); G.flash = 0.2; G.winFlash = 1;
    const [bx, by] = sackBowXY();
    pop(perfect ? 'PERFECT!' : 'PACKED!', bx, by - 16, perfect ? tint(1, 0.9, 0.45) : tint(0.85, 1, 0.88), 2, 1.6);
    if (perfect) sparkles(bx, by + 30, 26, [C.star, C.starL, WHITE], 50, 1.1);
  });
  W(1.55, () => sfx('thump', 0.05));
  W(2.3, () => { if (first) beginFinale(); else showDone(st, perfect, was); });
}
// the drawstring's bow: on the bag's top edge, in the middle
function sackBowXY() { return [Math.round(LAY.sx + S.L.w * TS / 2), LAY.sy + G.board.dy - RIM - 1]; }
function showDone(st, perfect, was) {
  const i = S.lvl, lv = LEVELS[i];
  $('resD').textContent = `Sack ${i + 1} · ${lv.name}`;
  $('resT').textContent = perfect ? 'Perfect pack!' : 'Packed!';
  $('resS').innerHTML = [0, 1].map(k => `<i class="${k < st ? 'on' : ''}">★</i>`).join('');
  const n = S.L.pieces.length - 1;
  $('resM').innerHTML = perfect ? `All <b>${n + 1}</b> presents, stocking stuffer and all.` : `All <b>${n}</b> presents are in.`;
  $('resB').innerHTML = perfect && was < 2 && was > 0 ? 'Second star!<span class="nb">Perfect</span>' : '';
  $('resH').textContent = perfect ? 'Not a cell to spare.' : 'The golden stocking stuffer fits too, if you pack tighter. Retry for ★★.';
  const next = nextLevel();
  $('resNext').innerHTML = next == null ? 'Sacks<kbd>Enter</kbd>' : `Next sack<kbd>Enter</kbd>`;
  $('resRetry').style.display = '';
  $('res').classList.remove('hide');
}
// the next sack after this one: the next open one not yet packed, else just the next one
function nextLevel() {
  const n = LEVELS.length;
  for (let k = 1; k <= n; k++) { const j = (S.lvl + k) % n; if (P.stars[j] === 0 && isOpen(j)) return j; }
  return S.lvl + 1 < n ? S.lvl + 1 : null;
}
function primary() {
  if (G.mode === 'play') { if (isPacked() && !G.hold) tieUp(); return; }
  if (G.mode === 'done' && !G.q.some(e => e.tag === 'win')) { const n = nextLevel(); if (n == null) openLevels(); else goLevel(n); }
  else if (G.mode === 'fin' && G.fin && G.fin.ready) openLevels();
}

// ---- the finale: the first time every sack is packed. The sack and bench fade, six tied sacks drop onto the snow,
// and Santa's sleigh crosses the moon, whisking each one up as it passes. Then Merry Christmas.
function beginFinale() {
  setMode('fin'); P.fin = true; saveProgress();
  G.fin = { t0: G.t, ready: false, sacks: LEVELS.map(() => ({ up: null })), said: false };
  G.kittyOut = null; showTip(null); placeHtml();
  sfx('sparkle', 0.2);
  LEVELS.forEach((_, i) => later(FIN.fade + i * 0.12 + 0.35, () => sfx('thump', 0, 0.5), 'keep'));
  later(FIN.sleigh, () => sfx('sleigh', 0.1, FIN.cross), 'keep');
  const end = FIN.sleigh + FIN.cross;
  later(end + 0.2, () => {
    sfx('finale', 0); G.flash = 0.4; G.winFlash = 1; G.snow = 130;
    const [mx, my] = LAY.fin.moon; pop('MERRY CHRISTMAS!', mx, my + 22, tint(1, 0.92, 0.6), 2, 4);
    sparkles(mx, my, 30, [C.star, WHITE, C.starL], 60, 1.3);
  }, 'keep');
  later(end + 1.6, () => {
    G.fin.ready = true; placeHtml();
    $('resD').textContent = 'Christmas Eve';
    $('resT').textContent = 'Merry Christmas!';
    const ts = totalStars(), max = LEVELS.length * 2;
    $('resS').innerHTML = [0, 1].map(k => `<i class="${ts >= [1, max][k] ? 'on' : ''}">★</i>`).join('');
    $('resM').innerHTML = `Every sack is on the sleigh.<br><b>${ts}</b> of ${max} stars`;
    $('resB').innerHTML = '';
    $('resH').textContent = ts >= max ? 'A perfect pack in every sack. Santa is speechless.' : 'Each sack has a perfect pack, stocking stuffer and all. Can you find them?';
    $('resNext').innerHTML = 'Sacks<kbd>Enter</kbd>'; $('resRetry').style.display = 'none';
    $('res').classList.remove('hide');
  }, 'keep');
}
function finUpdate() {
  const F = G.fin; if (!F) return;
  const s = G.t - F.t0;
  if (s > FIN.sleigh && s < FIN.sleigh + FIN.cross) {
    const [x, y] = sleighXY(s);
    F.sacks.forEach((k, i) => { if (k.up == null && x > finSackX(i) - 6) { k.up = s; sfx('whoosh', 0.02, i); sparkles(finSackX(i), LAY.fin.ground - 12, 6, [C.star, WHITE], 24, 0.5); later(0.6, () => sparkles(x + 26, y, 5, [C.starL, WHITE], 18, 0.5), 'keep'); } });
    if (Math.random() < 0.35) part({ k: 'spark', x: x - 34 + vr(-2, 2), y: y + 8 + vr(-2, 2), vx: vr(-12, -4), vy: vr(-4, 4), life: vr(0.4, 0.8), c: C.starL, add: true, s: 1 });
  }
}
// ---- the sacks sheet
function openLevels() {
  if (G.mode === 'card' || G.mode === 'tying') return;
  if (G.hold) { G.hold = null; }
  G.prevMode = G.mode === 'levels' ? G.prevMode : G.mode;
  const grid = $('lvGrid'); grid.innerHTML = '';
  LEVELS.forEach((lv, i) => {
    const b = document.createElement('button'), open = isOpen(i), st = P.stars[i];
    b.className = 'tag' + (st > 0 ? ' done' : '') + (i === S.lvl ? ' cur' : '') + (open ? '' : ' lock');
    b.innerHTML = `<span class="no">${i + 1}</span><span class="nm">${lv.name}</span><span class="st">${[0, 1].map(k => `<i class="${k < st ? 'on' : ''}">★</i>`).join('')}</span>`;
    if (open) b.addEventListener('click', () => { sfx('click'); goLevel(i); });
    grid.appendChild(b);
  });
  $('lvTot').innerHTML = `<b>${packedCount()}</b> of ${LEVELS.length} packed · <b>${totalStars()}</b> of ${LEVELS.length * 2} ★`;
  $('lv').classList.remove('hide'); setMode('levels');
}
function closeLevels() { if (G.mode !== 'levels') return; $('lv').classList.add('hide'); setMode(G.prevMode === 'fin' ? 'fin' : G.prevMode === 'done' ? 'done' : 'play'); }

// ---- the tip line
function showTip(text, kind = '') {
  const tip = $('tip'); G.tipKind = text ? kind : '';
  if (!text) { tip.classList.add('hide'); G.tipT = 0; return; }
  $('tipT').textContent = text; tip.classList.toggle('good', kind === 'good'); tip.classList.remove('hide'); G.tipT = kind === 'good' ? 1e9 : 10;
}

// ---- input. Drag a present (mouse or finger) into the sack, or back out; tap or click it to turn it. While dragging:
// R, Space, the wheel, right-click or a second finger turn it. E empties the sack, Enter ties it up, L sacks, M music.
const IN = { touch: false };
function initInput() {
  IN.touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  const setTouch = on => { IN.touch = on; document.body.classList.toggle('touch', on); controlsText(); };
  setTouch(IN.touch);
  window.addEventListener('pointerdown', e => {
    audioUnlock();
    if (e.pointerType === 'touch' && !IN.touch) setTouch(true);
    else if (e.pointerType === 'mouse' && IN.touch) setTouch(false);
  }, { passive: true, capture: true });
  const cv = $('gl');
  cv.addEventListener('pointerdown', e => {
    if (G.mode !== 'play') return;
    const [gx, gy] = toGame(e.clientX, e.clientY);
    if (G.hold) { if (e.pointerId !== G.hold.id || e.button === 2) turnHeld(); return; }
    const i = pieceAt(gx, gy); if (i < 0) return;
    if (e.button === 2) { tapTurn(i); return; }
    const v = G.vis[i];
    G.press = { id: e.pointerId, i, x0: e.clientX, y0: e.clientY, gx, gy, u: (gx - v.x) / v.cs, v: (gy - v.y) / v.cs, touch: e.pointerType !== 'mouse' };
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  });
  cv.addEventListener('pointermove', e => {
    const [gx, gy] = toGame(e.clientX, e.clientY);
    if (G.hold && e.pointerId === G.hold.id) { holdMove(gx, gy); return; }
    const pr = G.press;
    if (pr && pr.id === e.pointerId) {
      if (Math.hypot(e.clientX - pr.x0, e.clientY - pr.y0) > (pr.touch ? 9 : 5)) { G.press = null; pr.gx = gx; pr.gy = gy; beginDrag(pr); }
      return;
    }
    if (e.pointerType === 'mouse' && G.mode === 'play') G.hover = pieceAt(gx, gy);
  });
  const up = e => {
    if (G.hold && e.pointerId === G.hold.id) { drop(); return; }
    const pr = G.press; if (!pr || pr.id !== e.pointerId) return;
    G.press = null; if (e.type === 'pointerup') tapTurn(pr.i);
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); if (G.mode !== 'play' || Math.abs(e.deltaY) < 1) return; if (!turnHeld() && G.hover >= 0) tapTurn(G.hover); }, { passive: false });
  $('go').addEventListener('click', startGame);
  $('resNext').addEventListener('click', () => primary());
  $('resRetry').addEventListener('click', () => { if (G.mode === 'done') goLevel(S.lvl); });
  $('bTie').addEventListener('click', () => tieUp());
  $('bEmpty').addEventListener('click', doEmpty);
  $('bLevels').addEventListener('click', () => { sfx('click'); openLevels(); });
  $('bSound').addEventListener('click', () => { musicToggle(!AU.musicOn); soundBtn(); });
  $('lvClose').addEventListener('click', closeLevels);
  for (const id of ['bTie', 'bEmpty', 'bLevels', 'bSound', 'resNext', 'resRetry']) $(id).addEventListener('pointerdown', e => e.stopPropagation());
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, c = e.code;
    if (G.mode === 'card') { if (k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) startGame(); } return; }
    if (G.mode === 'levels') { if (k === 'Escape' || c === 'KeyL') { e.preventDefault(); closeLevels(); } return; }
    if (e.repeat) return;
    if (c === 'KeyR' && G.mode === 'done') { e.preventDefault(); if (!G.q.some(q => q.tag === 'win')) goLevel(S.lvl); return; }
    if (c === 'KeyR' || k === ' ') { e.preventDefault(); if (G.mode === 'play' && !turnHeld() && G.hover >= 0) tapTurn(G.hover); return; }
    if (k === 'Enter') { e.preventDefault(); primary(); return; }
    if (c === 'KeyE' || k === 'Backspace') { e.preventDefault(); doEmpty(); }
    else if (c === 'KeyL' || k === 'Escape') { e.preventDefault(); openLevels(); }
    else if (c === 'KeyM') { e.preventDefault(); musicToggle(!AU.musicOn); soundBtn(); }
  });
  document.addEventListener('gesturestart', e => e.preventDefault());
  soundBtn();
}
function soundBtn() { $('bSound').classList.toggle('off', !AU.musicOn); }
function controlsText() {
  $('ctl').innerHTML = IN.touch
    ? '<b>Drag</b> presents into the sack. <b>Tap</b> one to turn it.'
    : '<b>Drag</b> presents into the sack. <b>Click</b> one to turn it, or <span class="keys">R</span> while dragging.';
  const cont = packedCount() > 0;
  $('go').innerHTML = (cont ? `Continue · sack ${firstToPlay() + 1}` : IN.touch ? 'Tap to start' : 'Click to start') + '<kbd>Enter</kbd>';
}

// ---- HUD
const HUD = { cache: {} };
const setTxt = (id, v) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; $(id).textContent = v; } };
function hudUpdate() {
  if (G.mode === 'card' || !S.L) return;
  setTxt('lvN', `${S.lvl + 1}/${LEVELS.length}`); setTxt('lvT', LEVELS[S.lvl].name);
  const left = leftToPack(), st = stufferIdx(S.L), bon = st >= 0 && !!S.at[st];
  setTxt('leftL', left ? 'To pack' : 'Packed!'); setTxt('leftV', left ? String(left) : '✓');
  if (HUD.cache.left !== left) { HUD.cache.left = left; $('leftV').classList.toggle('done', !left); }
  if (HUD.cache.bon !== bon) { HUD.cache.bon = bon; $('bonV').classList.toggle('on', bon); $('bonV').innerHTML = bon ? '&#9733; stuffer in' : '+&#9733; stuffer'; }
}

// ---- the frame
function frame(nowMs) {
  requestAnimationFrame(frame);
  const raw = PERF.last ? (nowMs - PERF.last) / 1000 : 1 / 60; PERF.last = nowMs;
  PERF.acc += raw; PERF.frames++; PERF.worstAcc = Math.max(PERF.worstAcc, raw);
  if (PERF.acc >= 0.5) { PERF.fps = Math.round(PERF.frames / PERF.acc); PERF.ms = +(PERF.acc / PERF.frames * 1000).toFixed(1); PERF.worst = +(PERF.worstAcc * 1000).toFixed(1); PERF.acc = 0; PERF.frames = 0; PERF.worstAcc = 0; }
  if (document.hidden) return;
  const t0 = performance.now(), dt = Math.min(raw, 0.1);
  G.t += dt;
  musicPump();
  if (DEV && G.bot) devBot(dt);
  runLater();
  // the sack drops in, and hops when it's tied
  const B = G.board; B.t += dt;
  B.dy = B.t < 0.5 ? -Math.round((1 - easeOut(B.t / 0.5)) * 30 - Math.sin(sat(B.t / 0.5) * PI) * 0) : 0;
  if (B.t > 0.38 && B.t < 0.62) B.dy = -Math.round(Math.sin((B.t - 0.38) / 0.24 * PI) * 3);
  B.a = sat(B.t / 0.2);
  G.benchA = G.tie ? Math.max(0, G.benchA - dt * 2.5) : 1;
  if (G.tie) {
    const s = G.t - G.tie.t0;
    G.tie.cover = easeInOut(sat((s - 0.2) / 0.55)); G.tie.bow = sat((s - 0.85) / 0.3);
    for (const h0 of [1.0, 1.35]) if (s > h0 && s < h0 + 0.3) B.dy = -Math.round(Math.sin((s - h0) / 0.3 * PI) * 7);
  }
  if (G.fin) { const f = sat((G.t - G.fin.t0) / FIN.fade); B.a = 1 - f; finUpdate(); }
  // the kitten snores a little Z now and then
  if (S.L && S.L.kitty.length && !G.kittyOut && G.mode === 'play' && B.t > 1 && (G.t % 3.2) < dt) {
    const k0 = Math.max(...S.L.kitty), x = LAY.sx + (k0 % S.L.w) * TS + 10, y = LAY.sy + ((k0 / S.L.w) | 0) * TS;
    pop('Z', x, y, tint(0.85, 0.9, 1, 0.85), 1, 1.6);
  }
  // the presents glide to where they belong
  if (S.L) for (let i = 0; i < G.vis.length; i++) {
    const v = G.vis[i]; v.hop = Math.max(0, v.hop - dt); v.flash = Math.max(0, v.flash - dt * 2); if (v.pop < 1) v.pop = Math.min(1, v.pop + dt * 4);
    let tx, ty, tc;
    if (G.hold && G.hold.i === i) { tx = G.hold.x; ty = G.hold.y; tc = TS; v.x = damp(v.x, tx, 40, dt); v.y = damp(v.y, ty, 40, dt); v.cs = damp(v.cs, tc, 30, dt); continue; }
    if (S.at[i]) { tx = cellX(S.at[i][1]); ty = cellY(S.at[i][0]); tc = TS; }
    else { [tx, ty] = trayXY(i); tc = TC; }
    v.x = damp(v.x, tx, 22, dt); v.y = damp(v.y, ty, 22, dt); v.cs = damp(v.cs, tc, 22, dt);
    if (Math.abs(v.x - tx) < 0.3 && Math.abs(v.y - ty) < 0.3) { v.x = tx; v.y = ty; }
    if (Math.abs(v.cs - tc) < 0.1) v.cs = tc;
  }
  $('gl').className = G.hold ? 'grabbing' : (G.hover >= 0 && G.mode === 'play' && !IN.touch ? 'grab' : '');
  if (G.tipT > 0 && G.tipT < 1e8) { G.tipT -= dt; if (G.tipT <= 0) showTip(null); }
  updateParts(dt);
  updateSnow(dt, G.snow, 0.15);
  G.aur = damp(G.aur, G.fin && G.t - G.fin.t0 > FIN.sleigh + FIN.cross ? 1 : 0.15 + 0.55 * (packedCount() / LEVELS.length), 1.5, dt);
  G.winFlash = Math.max(0, G.winFlash - dt * 0.8); G.flash = Math.max(0, G.flash - dt * 1.6);
  drawScene();
  const fk = G.fin ? easeInOut((G.t - G.fin.t0) / 1.2) : 0;
  const hor = G.fin ? Math.round(lerp(LAY.hor, LAY.fin.hor, fk)) : LAY.hor;
  const moon = G.fin ? [lerp(LAY.moon[0] < 0 ? LAY.fin.moon[0] : LAY.moon[0], LAY.fin.moon[0], fk), lerp(LAY.moon[1] < 0 ? LAY.fin.moon[1] : LAY.moon[1], LAY.fin.moon[1], fk)] : LAY.moon;
  renderFrame({ t: G.t, hor, dim: 1, warm: 0.1 + 0.2 * G.aur, aur: G.aur, moon, lights: sceneLights(),
    amb: [0.6, 0.68, 0.92], samb: [0.84, 0.86, 1], flash: G.flash * 0.7, tint: [1, 1, 1] });
  hudUpdate();
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}

window.stats = () => {
  const css = (x, y) => toCss(x, y).map(Math.round);
  const L = S.L;
  return {
    mode: G.mode, level: S.lvl, name: L ? LEVELS[S.lvl].name : '', left: L ? leftToPack() : 0, packed: L ? isPacked() : false, perfect: L ? isPerfect() : false,
    at: S.at.map(a => a && a.slice()), rot: S.rot.slice(), held: G.hold ? G.hold.i : -1, spot: G.hold && G.hold.spot ? [...G.hold.spot, G.hold.spot.ok] : null,
    stars: P.stars.slice(), totalStars: totalStars(), packedCount: packedCount(), fin: P.fin,
    sack: L ? { x: css(LAY.sx, 0)[0], y: css(0, LAY.sy)[1], cell: +(TS * R.px).toFixed(2), w: Math.round(L.w * TS * R.px), h: Math.round(L.h * TS * R.px), cols: L.w, rows: L.h } : null,
    tray: LAY.tray ? { x: css(LAY.tray.x, 0)[0], y: css(0, LAY.tray.y)[1], w: Math.round(LAY.tray.w * R.px), h: Math.round(LAY.tray.h * R.px) } : null,
    // the middle of each present's first cell on screen (CSS px), for the smoke tests to grab them by
    grab: L ? L.pieces.map((p, i) => { const v = G.vis[i], [r, c] = p.rots[S.rot[i]][0]; return css(v.x + (c + 0.5) * v.cs, v.y + (r + 0.5) * v.cs); }) : [],
    layout: { portrait: LAY.portrait, Vw: R.Vw, Vh: R.Vh, dps: R.dps, px: +R.px.toFixed(3) }, audio: audioState(), route: routeState(), music: AU.musicOn, touch: IN.touch,
    perf: { fps: PERF.fps, frameMs: PERF.ms, worstMs: PERF.worst, cpuMs: PERF.cpu, drawCalls: R.draws, quads: R.quads, particles: PARTS.length, res: `${R.Vw}x${R.Vh}`, dps: R.dps, dpr: R.dpr },
  };
};
