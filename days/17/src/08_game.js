// =====================================================================================
//  The game: modes (card -> play -> done -> play ... and the levels sheet; the finale, a star tree,
//  when every present is delivered), moves turned into slides with sound, squashes, sprays of ice and snow,
//  skate marks and star bells; undo, restart and hints (asked for from a position that can't be won,
//  the hint says so and the elf scratches its head); saved progress; input
//  (arrows / WASD, swipes and taps); the HTML HUD; and stats() for tests and perf.
// =====================================================================================
const PERF = { last: 0, acc: 0, frames: 0, fps: 60, ms: 16.7, cpu: 0, worst: 0, worstAcc: 0 };
const SPEED = { elf: 13, gift: 14, undo: 0.12 };   // cells a second; undo takes this long (s)
const G = {
  mode: 'card', t: 0, q: [], anim: null, queued: null, hint: null, hintAt: 0, stuck: false, tipT: 0, flash: 0, winFlash: 0, aur: 0.15, snow: 60,
  vis: { elf: { x: 0, y: 0, dir: 2, squash: 0, push: 0, cheer: 0 }, gifts: [], giftHome: [] },
  board: { t: 9, a: 1, dy: () => 0 }, walls: null, marks: [], prevMode: 'play', fin: null,
};
function later(dt, fn) { G.q.push({ at: G.t + dt, fn }); }
function runLater() { if (!G.q.length) return; const due = G.q.filter(e => e.at <= G.t); G.q = G.q.filter(e => e.at > G.t); for (const e of due) e.fn(); }

// ---- progress, kept between visits: the best moves and stars for each level, whether the finale was seen, the last level
const SAVE_KEY = 'advent26-day17';
const P = { best: LEVELS.map(() => null), stars: LEVELS.map(() => 0), fin: false, last: 0 };
function loadProgress() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    if (Array.isArray(d.best)) d.best.forEach((v, i) => { if (i < LEVELS.length && v > 0) P.best[i] = v; });
    if (Array.isArray(d.stars)) d.stars.forEach((v, i) => { if (i < LEVELS.length) P.stars[i] = clamp(v | 0, 0, 3); });
    P.fin = !!d.fin; P.last = clamp(d.last | 0, 0, LEVELS.length - 1);
    AU.musicOn = localStorage.getItem('advent26-day17-music') !== '0';
  } catch (e) {}
}
function saveProgress() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(P)); } catch (e) {} }
const delivered = () => P.best.filter(v => v != null).length;
const totalStars = () => P.stars.reduce((a, b) => a + b, 0);
// you can skip one level, but not two in a row
const isOpen = i => i < 2 || P.best[i - 1] != null || P.best[i - 2] != null;
const firstToPlay = () => { const i = P.best.findIndex((v, k) => v == null && isOpen(k)); return i < 0 ? P.last : i; };

function setMode(m) { G.mode = m; document.body.className = m + (IN.touch ? ' touch' : ''); }
function startGame() {
  if (G.mode !== 'card') return;
  audioUnlock(); windOn(); musicStart();
  $('card').classList.add('hide');
  goLevel(firstToPlay());
}
// load level i: the rink builds itself in, the elf faces us, the tip shows
function goLevel(i) {
  loadLevel(i); P.last = i; saveProgress();
  G.walls = wallMasks(S.L); G.fin = null;
  G.vis.elf = { x: S.elf % S.L.w, y: (S.elf / S.L.w) | 0, dir: 2, squash: 0, push: 0, cheer: 0 };
  G.vis.gifts = S.boxes.map((b, j) => ({ x: b % S.L.w, y: (b / S.L.w) | 0, k: (j + i) % 4, hop: 0, wob: 0, gone: false }));
  G.vis.giftHome = S.boxes.map(() => true);
  G.anim = null; G.queued = null; G.hint = null; G.hintAt = 0; G.stuck = false; $('bUndo').classList.remove('glow'); G.marks = []; G.q = G.q.filter(e => e.keep);
  G.board.t = 0;
  PARTS.length = 0; POPS.length = 0;
  setMode('play'); fitLevel();
  $('res').classList.add('hide'); $('lv').classList.add('hide');
  showTip(LEVELS[i].tip && P.best[i] == null ? LEVELS[i].tip : i === 5 && P.best[i] == null ? 'Stuck for a while? H shows a hint (it caps the level at two stars).' : null);
  HUD.cache = {};
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
const elfXY = () => [S.elf % S.L.w, (S.elf / S.L.w) | 0];

// ---- moves: a slide is animated, its sounds and sprays come when things stop; one move can be queued during a slide
function tryMove(d) {
  if (G.mode !== 'play') return;
  if (G.anim) { G.queued = d; return; }
  const r = doMove(d);
  handleEvents();
  return r;
}
function handleEvents() {
  for (const e of S.ev) {
    if (e.k === 'blocked') {
      G.vis.elf.dir = e.d; G.vis.elf.squash = 0.12; sfx('blocked', 0.08);
    } else if (e.k === 'move') beginSlide(e);
    else if (e.k === 'undo' || e.k === 'restart') beginSnap(e.k);
  }
  S.ev.length = 0;
}
function beginSlide(r) {
  const L = S.L, xy = i => [i % L.w, (i / L.w) | 0];
  const [fx, fy] = xy(r.from), [tx, ty] = xy(r.elf), dist = Math.abs(tx - fx) + Math.abs(ty - fy);
  const a = { t: 0, d: r.d, r, elf: { fx, fy, tx, ty, dur: dist / SPEED.elf }, gift: null, elfDone: false, giftDone: false, elfMoving: dist > 0, giftStarted: false };
  if (r.pushed) {
    const [gx, gy] = xy(r.pushed.from), [hx, hy] = xy(r.pushed.to), gd = Math.abs(hx - gx) + Math.abs(hy - gy);
    a.gift = { j: r.pushed.idx, fx: gx, fy: gy, tx: hx, ty: hy, start: a.elf.dur + 0.04, dur: gd / SPEED.gift, wasOn: !!L.star[r.pushed.from] };
  }
  a.total = a.gift ? a.gift.start + a.gift.dur : a.elf.dur;
  G.anim = a; G.hint = null; clearStuck();
  G.vis.elf.dir = r.d; G.vis.elf.squash = 0; G.vis.elf.cheer = 0;
  if (dist > 0) { sfx('skate', 0.02, a.elf.dur); G.marks.push({ x0: fx, y0: fy, x1: tx, y1: ty, t: 0, two: true }); }
  if (G.marks.length > 40) G.marks.shift();
  if (S.moves >= 3 && G.tipT > 0 && !$('tip').classList.contains('stuck')) G.tipT = Math.min(G.tipT, 0.6);
  bump('movesP');
}
// undo and restart: everything glides back to where it was
function beginSnap(kind) {
  const L = S.L, from = { elf: [G.vis.elf.x, G.vis.elf.y], gifts: G.vis.gifts.map(g => [g.x, g.y]) };
  G.anim = { t: 0, snap: true, total: kind === 'undo' ? SPEED.undo : 0.25, from, to: { elf: [S.elf % L.w, (S.elf / L.w) | 0], gifts: S.boxes.map(b => [b % L.w, (b / L.w) | 0]) } };
  G.queued = null; G.hint = null; clearStuck(); G.vis.elf.squash = 0; G.vis.elf.push = 0; G.vis.elf.cheer = 0;
  G.vis.giftHome = S.boxes.map(() => true);
  for (const g of G.vis.gifts) { g.hop = 0; g.gone = false; }
  if (kind === 'restart') { G.marks = []; G.vis.elf.dir = 2; sfx('restart', 0.1); const [ex, ey] = elfXY(); poof(cellX(ex) + 8, cellY(ey) + 12, 6, tint(0.9, 0.95, 1, 0.8), 3); }
  else sfx('undo', 0.03);
  $('res').classList.add('hide'); if (G.mode === 'done') setMode('play');
}
function animUpdate(dt) {
  const a = G.anim; if (!a) return;
  a.t += dt;
  if (a.snap) {
    const k = easeOut(a.t / a.total);
    G.vis.elf.x = lerp(a.from.elf[0], a.to.elf[0], k); G.vis.elf.y = lerp(a.from.elf[1], a.to.elf[1], k);
    G.vis.gifts.forEach((g, j) => { g.x = lerp(a.from.gifts[j][0], a.to.gifts[j][0], k); g.y = lerp(a.from.gifts[j][1], a.to.gifts[j][1], k); });
    if (a.t >= a.total) { G.anim = null; afterMove(); }
    return;
  }
  const E = a.elf, ep = E.dur > 0 ? sat(a.t / E.dur) : 1;
  G.vis.elf.x = lerp(E.fx, E.tx, ep); G.vis.elf.y = lerp(E.fy, E.ty, ep);
  a.elfMoving = ep < 1;
  if (ep >= 1 && !a.elfDone) { a.elfDone = true; elfStops(a); }
  const g = a.gift;
  if (g) {
    if (a.t >= g.start && !g.started) { g.started = true; G.vis.giftHome[g.j] = false; if (g.dur > 0) { sfx('scrape', 0.02, g.dur); G.marks.push({ x0: g.fx, y0: g.fy, x1: g.tx, y1: g.ty, t: 0, two: false }); } if (g.wasOn) sfx('unstar', 0.05); }
    const gp = g.dur > 0 ? sat((a.t - g.start) / g.dur) : (a.t >= g.start ? 1 : 0), V = G.vis.gifts[g.j];
    V.x = lerp(g.fx, g.tx, gp); V.y = lerp(g.fy, g.ty, gp);
    if (gp >= 1 && !a.giftDone) { a.giftDone = true; giftStops(a); }
  }
  if (a.t >= a.total && a.elfDone && (!g || a.giftDone)) { G.anim = null; afterMove(); }
}
// the elf stops: what stopped it decides the sound and the spray
function elfStops(a) {
  const r = a.r, E = G.vis.elf, [x, y] = [a.elf.tx, a.elf.ty], cx = cellX(x) + 8 + DIRS[a.d][0] * 7, cy = cellY(y) + 12 + DIRS[a.d][1] * 6;
  const moved = a.elfMoving !== undefined && (a.elf.fx !== a.elf.tx || a.elf.fy !== a.elf.ty);
  if (r.stop === 'gift') {
    E.push = 0.28;
    if (r.pushed) sfx('push', 0.04); else { sfx('knock', 0.05, 0.6); G.vis.gifts[r.bumped].wob = 0.3; E.squash = 0.14; }
  } else if (r.stop === 'snow') { sfx('crunch', 0.04); spray(cellX(x) + 8, cellY(y) + 13, a.d, 8, [C.snow, WHITE, C.snowS]); }
  else if (r.stop === 'snowman') { sfx('bonk', 0.04); E.squash = 0.18; poof(cx + DIRS[a.d][0] * 3, cy - 4, 5, tint(0.95, 0.97, 1, 0.85), 2); }
  else if (moved) { sfx('knock', 0.04); E.squash = 0.18; spray(cx, cy, a.d, 6, [C.iceL, WHITE, C.ice]); }
}
function giftStops(a) {
  const g = a.gift, L = S.L, to = g.ty * L.w + g.tx, V = G.vis.gifts[g.j], cx = cellX(g.tx) + 8, cy = cellY(g.ty) + 10;
  G.vis.giftHome[g.j] = true;
  V.wob = 0.25;
  if (L.star[to]) {
    const n = S.boxes.filter(b => L.star[b]).length - 1;
    sfx('star', 0.02, n); V.hop = 0.35;
    sparkles(cx, cy - 4, 12, [C.star, C.starL, WHITE], 34, 0.7); flash(cx, cy - 4, 18, tint(1, 0.85, 0.4, 0.7), 0.3);
    part({ k: 'glow', x: cx, y: cy - 4, life: 0.4, c: tint(1, 0.9, 0.5, 0.6), s: 14, add: true });
  } else {
    const c = L.cell[to];
    if (c === SNOW) { sfx('crunch', 0.04); spray(cx, cy + 3, a.d, 7, [C.snow, WHITE, C.snowS]); }
    else sfx('knock', 0.04, 0.7);
    if (g.dur > 0) spray(cx + DIRS[a.d][0] * 6, cy + 2, a.d, 4, [C.iceL, WHITE]);
  }
}
// a spray of ice shavings or snow flung forward from a stop
function spray(x, y, d, n, cols) {
  const [dx, dy] = DIRS[d];
  for (let i = 0; i < n; i++) part({ x: x + vr(-2, 2), y: y + vr(-2, 2), vx: dx * vr(10, 40) + vr(-18, 18), vy: dy * vr(10, 30) - vr(10, 34), g: 110, drag: 2, life: vr(0.25, 0.55), c: cols[i % cols.length], s: Math.random() < 0.3 ? 2 : 1 });
}
// after a move settles: the win, or the queued move
function afterMove() {
  if (S.won) { winSequence(); return; }
  if (G.queued != null) { const d = G.queued; G.queued = null; tryMove(d); }
}
// only when a hint is asked for: this position can't be won any more, so the way on is back
function sayStuck() {
  G.stuck = true; sfx('stuck', 0.3);
  showTip('No way to deliver from here. Undo (Z) or restart (R).', true);
  pop('?', cellX(G.vis.elf.x) + 8, cellY(G.vis.elf.y) - 8, tint(1, 0.9, 0.6), 1, 1.2);
  $('bUndo').classList.add('glow');
}
// any move, undo or restart clears it
function clearStuck() { if (!G.stuck) return; G.stuck = false; $('bUndo').classList.remove('glow'); if ($('tip').classList.contains('stuck')) showTip(null); }
function doUndo() { if (G.mode !== 'play' && G.mode !== 'done') return; if (G.mode === 'done' && G.q.some(e => e.win)) return; G.anim = null; if (undo()) handleEvents(); }
function doRestart() { if (G.mode !== 'play' && G.mode !== 'done') return; G.q = G.q.filter(e => !e.win); G.anim = null; restart(); handleEvents(); }
function doHint() {
  if (G.mode !== 'play' || G.anim) return;
  if (G.stuck) return;
  // a position that can't be won is said for free (no cooldown, no cap on the stars)
  if (solve(S.L, { elf: S.elf, boxes: S.boxes }, 4e5) === null) { sayStuck(); return; }
  if (G.t < G.hintAt) { sfx('blocked', 0.1); bump('bHint'); return; }
  const d = hint(4e5);
  if (d === -1) { sayStuck(); return; }
  if (d == null) return;
  G.hint = d; G.hintAt = G.t + HINT_COOLDOWN; sfx('hint', 0.1); $('bHint').classList.remove('glow');
}

// ---- a delivered level: the presents hop on their stars one by one, the elf cheers, then they float up and off into the sky
function winSequence() {
  setMode('done'); G.hint = null; G.stuck = false; $('bUndo').classList.remove('glow'); showTip(null);
  const L = S.L, order = S.boxes.map((b, j) => j).sort((p, q) => S.boxes[p] - S.boxes[q]);
  const moves = S.moves, st = starsFor(LEVELS[S.lvl].par, moves, S.hinted), wasBest = P.best[S.lvl];
  const newBest = wasBest == null || moves < wasBest;
  if (newBest) P.best[S.lvl] = moves; P.stars[S.lvl] = Math.max(P.stars[S.lvl], st); saveProgress();
  // the finale plays the first time every level has been delivered
  const first = !P.fin && delivered() === LEVELS.length;
  G.vis.elf.cheer = 1.4; G.vis.elf.dir = 2;
  const W = (dt, fn) => G.q.push({ at: G.t + dt, fn, win: true });
  order.forEach((j, k) => W(0.15 + k * 0.16, () => { const g = G.vis.gifts[j]; g.hop = 0.35; sfx('star', 0, k + 1); sparkles(cellX(g.x) + 8, cellY(g.y) + 4, 8, [C.star, WHITE], 30, 0.6); }));
  W(0.25 + order.length * 0.16, () => { sfx('win', 0.2); G.winFlash = 1; G.flash = 0.25; pop('DELIVERED!', cellX(L.w / 2), cellY(L.h / 2) - 4, tint(1, 0.9, 0.5), 1, 1.6); });
  const t0 = 0.9 + order.length * 0.16;
  order.forEach((j, k) => W(t0 + k * 0.18, () => giftToSky(j, k)));
  const tEnd = t0 + order.length * 0.18 + 0.9;
  W(tEnd, () => { if (first) beginFinale(); else showDone(st, moves, newBest, wasBest); });
}
// a present lifts off its star, shrinking as it rises, and bursts into a star that shoots up into the sky
function giftToSky(j, k) {
  const g = G.vis.gifts[j], x0 = cellX(g.x) + 8, y0 = cellY(g.y) + 15, y1 = y0 - 30;
  g.gone = true;
  const dur = 0.55, p = part({ k: 'gift', x: x0, y: y0, life: dur, gk: g.k, x0, y0, x1: x0, y1 });
  if (p) { p.arc = 0; p.ease = true; p.shrink = 0.75; }
  sfx('lift', 0.02, k);
  later(dur, () => {
    sparkles(x0, y1 - 5, 8, [C.star, WHITE], 26, 0.6);
    part({ k: 'twinkle', x: x0, y: y1 - 5, vx: 0, vy: -150, drag: 0, g: 0, life: 1.4, c: C.starL, add: true, s: 2 });
  });
}
function showDone(st, moves, newBest, wasBest) {
  const i = S.lvl, lv = LEVELS[i], last = i === LEVELS.length - 1;
  $('resD').textContent = `Level ${i + 1} · ${lv.name}`;
  $('resT').textContent = st === 3 ? 'Perfect delivery!' : 'Delivered!';
  $('resS').innerHTML = [0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">★</i>`).join('');
  $('resM').innerHTML = `<b>${moves}</b> moves · par ${lv.par}`;
  $('resB').innerHTML = wasBest != null ? `Best ${P.best[i]}` + (newBest && moves < wasBest ? '<span class="nb">New best!</span>' : '') : '';
  $('resH').textContent = st === 3 ? 'Right on par: not one wasted slide.' : S.hinted ? 'A hint helped, so two stars at most. Retry it on your own for three.'
    : st === 2 ? `Par is ${lv.par}. Is there a shorter way?` : `Par is ${lv.par}: ${twoStarMoves(lv.par)} or fewer for two stars.`;
  const next = nextLevel();
  $('resNext').innerHTML = next == null ? 'Levels<kbd>Enter</kbd>' : `Next<kbd>Enter</kbd>`;
  $('resRetry').style.display = '';
  $('res').classList.remove('hide');
  void last;
}
// the next level after this one: the next open one not yet delivered, else just the next one
function nextLevel() {
  const n = LEVELS.length;
  for (let k = 1; k <= n; k++) { const j = (S.lvl + k) % n; if (P.best[j] == null && isOpen(j)) return j; }
  return S.lvl + 1 < n ? S.lvl + 1 : null;
}
function primary() {
  if (G.mode === 'done' && !G.q.some(e => e.win)) { const n = nextLevel(); if (n == null) openLevels(); else goLevel(n); }
  else if (G.mode === 'fin' && G.fin && G.fin.ready) openLevels();
}

// ---- the finale: every present delivered. The rink clears away, and the stars fall from the sky one by one into a
// constellation of a Christmas tree: one for each of the 23 presents, then the 24th on top.
const FIN = { fade: 0.9, start: 0.9, step: 0.12, fall: 0.7 };
function beginFinale() {
  setMode('fin'); P.fin = true; saveProgress();
  G.fin = { t0: G.t, ready: false, pts: TREE.map((_, i) => ({ at: FIN.start + i * FIN.step, fx: 0.08 + 0.84 * Math.random() })), topAt: 0 };
  G.fin.topAt = FIN.start + (TREE.length - 1) * FIN.step + FIN.fall + 0.4;
  G.marks = []; G.hint = null; showTip(null);
  sfx('sparkle', 0.2);
  G.fin.pts.forEach((p, i) => later(p.at + FIN.fall, () => sfx('star', 0, (i % 5) + 1)));
  later(G.fin.topAt, () => {
    sfx('finale', 0); G.flash = 0.4; G.winFlash = 1; G.snow = 130;
    const [x, y] = treeXY(TREE[0]); sparkles(x, y, 26, [C.star, WHITE, C.starL], 50, 1.2);
  });
  later(G.fin.topAt + 1.8, () => {
    G.fin.ready = true; placeHtml();
    $('resD').textContent = 'Christmas Eve';
    $('resT').textContent = 'Merry Christmas!';
    const ts = totalStars();
    $('resS').innerHTML = [0, 1, 2].map(k => `<i class="${ts >= [1, 24, 36][k] ? 'on' : ''}">★</i>`).join('');
    $('resM').innerHTML = `Every present is delivered.<br><b>${ts}</b> of ${LEVELS.length * 3} stars`;
    $('resB').innerHTML = '';
    $('resH').textContent = ts >= LEVELS.length * 3 ? 'Three stars on every rink. The elves will tell stories about you.' : 'For a real Christmas miracle, find par on every rink.';
    $('resNext').innerHTML = 'Levels<kbd>Enter</kbd>'; $('resRetry').style.display = 'none';
    $('res').classList.remove('hide');
  });
}
// ---- the levels sheet
function openLevels() {
  if (G.mode === 'card') return;
  G.prevMode = G.mode === 'levels' ? G.prevMode : G.mode;
  const grid = $('lvGrid'); grid.innerHTML = '';
  LEVELS.forEach((lv, i) => {
    const b = document.createElement('button'), open = isOpen(i), st = P.stars[i];
    b.className = 'tag' + (P.best[i] != null ? ' done' : '') + (i === S.lvl ? ' cur' : '') + (open ? '' : ' lock');
    b.innerHTML = `<span class="no">${i + 1}</span><span class="nm">${lv.name}</span><span class="st">${[0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">★</i>`).join('')}</span>`;
    if (open) b.addEventListener('click', () => { sfx('click'); goLevel(i); });
    grid.appendChild(b);
  });
  $('lvTot').innerHTML = `<b>${delivered()}</b> of ${LEVELS.length} delivered · <b>${totalStars()}</b> of ${LEVELS.length * 3} ★`;
  $('lv').classList.remove('hide'); setMode('levels');
}
function closeLevels() { if (G.mode !== 'levels') return; $('lv').classList.add('hide'); setMode(G.prevMode === 'fin' ? 'fin' : G.prevMode === 'done' ? 'done' : 'play'); }

// ---- the tip line
function showTip(text, stuck = false) {
  const tip = $('tip');
  if (!text) { tip.classList.add('hide'); G.tipT = 0; return; }
  $('tipT').textContent = text; tip.classList.toggle('stuck', stuck); tip.classList.remove('hide'); G.tipT = stuck ? 1e9 : 9;
}

// ---- input: arrows / WASD slide; Z undo, R restart, H hint, L levels, M music, Enter next. Touch: swipe anywhere, or tap
// beside the elf (the direction from the elf to the tap).
const IN = { touch: false, g: null };
const KEY_DIR = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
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
  const dirOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
  cv.addEventListener('pointerdown', e => {
    if (G.mode === 'done' && !G.q.some(q => q.win)) return;
    IN.g = { id: e.pointerId, x: e.clientX, y: e.clientY, fired: false };
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  });
  cv.addEventListener('pointermove', e => {
    const g = IN.g; if (!g || g.id !== e.pointerId || g.fired) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y, th = Math.max(18, 10 * R.px);
    if (Math.hypot(dx, dy) > th) { g.fired = true; tryMove(dirOf(dx, dy)); }
  });
  cv.addEventListener('pointerup', e => {
    const g = IN.g; IN.g = null; if (!g || g.id !== e.pointerId || g.fired || G.mode !== 'play') return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (Math.hypot(dx, dy) > 14) { tryMove(dirOf(dx, dy)); return; }
    // a tap: the direction from the elf to the tap, if it's at least half a cell away
    const [ex, ey] = toCss(cellX(G.vis.elf.x) + 8, cellY(G.vis.elf.y) + 8), tx = e.clientX - ex, ty = e.clientY - ey;
    if (Math.hypot(tx, ty) > TS * 0.5 * R.px) tryMove(dirOf(tx, ty));
  });
  cv.addEventListener('pointercancel', () => { IN.g = null; });
  $('go').addEventListener('click', startGame);
  $('resNext').addEventListener('click', () => primary());
  $('resRetry').addEventListener('click', () => { if (G.mode === 'fin') return; doRestart(); });
  $('bUndo').addEventListener('click', doUndo);
  $('bReset').addEventListener('click', doRestart);
  $('bHint').addEventListener('click', doHint);
  $('bLevels').addEventListener('click', () => { sfx('click'); openLevels(); });
  $('bSound').addEventListener('click', () => { musicToggle(!AU.musicOn); soundBtn(); });
  $('lvClose').addEventListener('click', closeLevels);
  for (const id of ['bUndo', 'bReset', 'bHint', 'bLevels', 'bSound', 'resNext', 'resRetry']) $(id).addEventListener('pointerdown', e => e.stopPropagation());
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, c = e.code;
    if (G.mode === 'card') { if (k === 'Enter' || k === ' ' || KEY_DIR[c] != null) { e.preventDefault(); if (!e.repeat) startGame(); } return; }
    if (G.mode === 'levels') { if (k === 'Escape' || c === 'KeyL') { e.preventDefault(); closeLevels(); } return; }
    const d = KEY_DIR[c];
    if (d != null) { e.preventDefault(); if (G.mode === 'play') tryMove(d); return; }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) primary(); return; }
    if (e.repeat && c !== 'KeyZ' && c !== 'Backspace') return;
    if (c === 'KeyZ' || c === 'KeyU' || c === 'Backspace') { e.preventDefault(); doUndo(); }
    else if (c === 'KeyR') { e.preventDefault(); doRestart(); }
    else if (c === 'KeyH') { e.preventDefault(); doHint(); }
    else if (c === 'KeyL' || k === 'Escape') { e.preventDefault(); openLevels(); }
    else if (c === 'KeyM') { e.preventDefault(); musicToggle(!AU.musicOn); soundBtn(); }
  });
  document.addEventListener('gesturestart', e => e.preventDefault());
  soundBtn();
}
function soundBtn() { $('bSound').classList.toggle('off', !AU.musicOn); }
function controlsText() {
  $('ctl').innerHTML = IN.touch
    ? '<b>Swipe</b> to slide the elf (or tap beside it). Buttons below the rink undo, restart and give a hint.'
    : '<span class="keys">&larr;</span> <span class="keys">&uarr;</span> <span class="keys">&darr;</span> <span class="keys">&rarr;</span> or <b>WASD</b> slide the elf · <span class="keys">Z</span> undo · <span class="keys">R</span> restart · <span class="keys">H</span> hint';
  const cont = delivered() > 0;
  $('go').innerHTML = (cont ? `Continue · level ${firstToPlay() + 1}` : IN.touch ? 'Tap to start' : 'Click to start') + '<kbd>Enter</kbd>';
}

// ---- HUD
const HUD = { cache: {} };
const setTxt = (id, v) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; $(id).textContent = v; } };
function bump(id) { const p = $(id); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
function hudUpdate() {
  if (G.mode === 'card' || !S.L) return;
  setTxt('lvN', `${S.lvl + 1}/${LEVELS.length}`); setTxt('lvT', LEVELS[S.lvl].name);
  setTxt('movesV', String(S.moves)); setTxt('parV', String(LEVELS[S.lvl].par));
  const wait = Math.max(0, Math.ceil(G.hintAt - G.t));
  if (HUD.cache.wait !== wait) { HUD.cache.wait = wait; $('bHintI').textContent = wait ? String(wait) : '?'; $('bHint').classList.toggle('off', wait > 0); }
  const over = S.moves > LEVELS[S.lvl].par;
  if (HUD.cache.over !== over) { HUD.cache.over = over; $('movesV').classList.toggle('over', over); }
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
  animUpdate(dt);
  runLater();
  const E = G.vis.elf; E.squash = Math.max(0, E.squash - dt); E.push = Math.max(0, E.push - dt); E.cheer = Math.max(0, E.cheer - dt);
  for (const g of G.vis.gifts) { g.hop = Math.max(0, g.hop - dt); g.wob = Math.max(0, g.wob - dt); }
  for (const m of G.marks) m.t += dt;
  if (G.tipT > 0 && G.tipT < 1e8) { G.tipT -= dt; if (G.tipT <= 0) showTip(null); }
  // the rink builds itself in, a diagonal wave of cells dropping into place
  const B = G.board; B.t += dt;
  B.dy = B.t > 0.8 ? () => 0 : (x, y) => { const p = sat((B.t - (x + y) * 0.022) / 0.28); return -Math.round((1 - easeOut(p)) * 10); };
  B.a = sat(B.t / 0.3);
  // in the finale the rink sinks a little and fades away
  if (G.fin) { const f = sat((G.t - G.fin.t0) / FIN.fade); B.a = 1 - f; B.dy = () => Math.round(easeIn(f) * 10); }
  updateParts(dt);
  updateSnow(dt, G.snow, 0.15);
  G.aur = damp(G.aur, G.fin ? 1 : 0.15 + 0.6 * (delivered() / LEVELS.length), 1.5, dt);
  G.winFlash = Math.max(0, G.winFlash - dt * 0.8); G.flash = Math.max(0, G.flash - dt * 1.6);
  drawScene();
  renderFrame({ t: G.t, hor: horizon(), dim: 1, warm: 0.1 + 0.2 * G.aur, aur: G.aur, moon: G.fin ? LAY.finMoon || (LAY.portrait ? LAY.moon : [Math.round(Math.min(R.Vw * 0.07, 24)), 18]) : LAY.moon, lights: sceneLights(),
    amb: [0.6, 0.68, 0.92], samb: [0.8, 0.84, 1], flash: G.flash * 0.7, tint: [1, 1, 1] });
  hudUpdate();
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}

window.stats = () => ({
  mode: G.mode, level: S.lvl, name: S.L ? LEVELS[S.lvl].name : '', moves: S.moves, par: S.L ? LEVELS[S.lvl].par : 0, won: S.won, hinted: S.hinted, stuck: G.stuck, hint: G.hint, anim: !!G.anim,
  elf: S.L ? elfXY() : null, boxes: S.boxes.slice(), delivered: delivered(), stars: P.stars.slice(), best: P.best.slice(), totalStars: totalStars(), fin: P.fin,
  elfCss: S.L ? toCss(cellX(G.vis.elf.x) + 8, cellY(G.vis.elf.y) + 8).map(Math.round) : null,
  board: S.L ? { x: Math.round(toCss(cellX(0), 0)[0]), y: Math.round(toCss(0, cellY(0))[1]), w: Math.round(S.L.w * TS * R.px), h: Math.round(S.L.h * TS * R.px) } : null,
  layout: { portrait: LAY.portrait, Vw: R.Vw, Vh: R.Vh, dps: R.dps, px: +R.px.toFixed(3) }, audio: audioState(), route: routeState(), music: AU.musicOn, touch: IN.touch,
  perf: { fps: PERF.fps, frameMs: PERF.ms, worstMs: PERF.worst, cpuMs: PERF.cpu, drawCalls: R.draws, quads: R.quads, particles: PARTS.length, res: `${R.Vw}x${R.Vh}`, dps: R.dps, dpr: R.dpr },
});
