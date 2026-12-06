// The game: board state and tile animation, juice (sparkles, rings, shake, popups), the tree and the star payoff,
// snow and candles, input, HUD and cards.
const SLIDE = .1, POP = .17, GROW = .15;
// The board block (HUD band, frame, ledge, candles) and the two scenes: tree left of it (wide) or above it (tall).
const BLOCK_W = FRAME + 4 + 34, BLOCK_H = FRAME + 8 + 12 + 32;
const SCENES = [[TREE_W + 198, BLOCK_H], [BLOCK_W, BLOCK_H + TREE_H + 14]];
// Payoff timeline (seconds after the star merge): lift, fly, land, lights strand by strand, done.
const P_LIFT = .35, P_FLY = .8, P_LAND = 1.8, P_LIGHT = 2.05, STRAND = .42, P_DONE = P_LIGHT + STRANDS.length * STRAND + .5;
const SNOW_BG = 70, SNOW_MAX = 300;
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;   // no shake, softer flashes
const G = {
  mode: 'card', grid: new Array(16).fill(0), cell: new Array(16).fill(null), tiles: [], events: [],
  score: 0, best: 0, moves: 0, maxTier: 0, seenTier: 0, rng: mulberry32(Date.now() & 0xffffffff), nextId: 1, star: false,
  shake: 0, nudgeX: 0, nudgeY: 0, nudgeT: -1, flash: 0,
  frameKick: 0, deco: new Array(12).fill(-1), lightT0: null, starOn: false, pay: null, hat: null, snowN: SNOW_BG, heavyUntil: 0,
  L: {}, perf: { fps: 60, frameMs: 0, drawCalls: 0, quads: 0 },
};

// ---- layout (art pixels)
function layout() {
  const force = { land: [SCENES[0]], port: [SCENES[1]] }[PARAMS.get('side')];   // dev ?side=land|port (the release never reads it)
  const pick = resizeGX(force || SCENES), side = force ? PARAMS.get('side') : pick === 0 ? 'land' : 'port';
  const fw = GX.fw, fh = GX.fh, rw = FRAME + 4;
  let rx, ry, treeX, treeY, shelfY = -1;
  if (side === 'land') {
    rx = Math.max(Math.round((fw - rw) / 2), TREE_W + 23); ry = Math.round((fh - BLOCK_H) / 2) + 32;
    treeX = rx - 13 - TREE_W; treeY = ry + 6 + FRAME - 2 - TREE_H;
  } else {
    const top = Math.round((fh - SCENES[1][1]) / 2);
    treeX = Math.round((fw - TREE_W) / 2); treeY = top + 8; shelfY = treeY + TREE_H;
    rx = Math.round((fw - rw) / 2); ry = shelfY + 6 + 32;
  }
  const L = G.L = { side, rx, ry, fx: rx + 2, fy: ry + 6, bx: rx + 2 + FRAME_PAD, by: ry + 6 + FRAME_PAD, ledgeY: ry + 6 + FRAME - 2, treeX, treeY, shelfY };
  L.candles = [[rx - 6, L.ledgeY], [rx + rw + 6, L.ledgeY]];
  L.star = [treeX + TREE_CX, treeY + STAR_Y];
  for (const t of G.tiles) { const [x, y] = cellXY(t.idx); t.tx = x; t.ty = y; t.fx = x; t.fy = y; }
  const [l, top] = artToCss(L.fx, L.fy), [r] = artToCss(L.fx + FRAME, 0), hud = $('hud');
  const band = 32 * GX.scale / GX.dpr, h = clamp(Math.min(top - 8, band) - 6, 34, 60);
  Object.assign(hud.style, { left: l + 'px', width: (r - l) + 'px', top: Math.max(4, top - h - 8) + 'px', height: h + 'px' });
  $('restart').style.width = h + 'px';
  // toast: below the ledge if there is room, else beside the board, else over the bottom of the board
  const [, ledgeB] = artToCss(0, L.ledgeY + 10), [, mid] = artToCss(0, L.fy + FRAME / 2), side2 = window.innerWidth - r, ts = $('toast').style;
  Object.assign(ts, { top: '', bottom: '', left: '50%', maxWidth: '', transform: 'translateX(-50%)' });
  if (window.innerHeight - ledgeB > 56) ts.top = (ledgeB + 10) + 'px';
  else if (side2 >= 180) Object.assign(ts, { left: (r + side2 / 2) + 'px', top: mid + 'px', maxWidth: (side2 - 28) + 'px', transform: 'translate(-50%, -50%)' });
  else { const [, bb] = artToCss(0, L.by + BOARD); ts.bottom = (window.innerHeight - bb + 12) + 'px'; }
}
const cellXY = i => [G.L.bx + GAP + (i % 4) * (T + GAP) + T / 2, G.L.by + GAP + (i / 4 | 0) * (T + GAP) + T / 2];

// ---- tiles
function addTile(tier, idx, born, kind) {
  const [x, y] = cellXY(idx), t = { id: G.nextId++, tier, idx, fx: x, fy: y, tx: x, ty: y, t0: 0, born, kind, die: 0 };
  G.tiles.push(t); return t;
}
function settle() {
  const evs = G.events; G.events = [];
  evs.sort((a, b) => a.at - b.at).forEach(e => e.fn());
  const t = now();
  G.tiles = G.tiles.filter(k => !k.die);
  for (const k of G.tiles) { k.fx = k.tx; k.fy = k.ty; k.t0 = 0; if (k.born > t) k.born = t; }
}
function setGrid(grid) {
  G.tiles = []; G.events = []; G.cell = new Array(16).fill(null); G.grid = grid.slice();
  const t = now();
  grid.forEach((tier, i) => { if (tier) G.cell[i] = addTile(tier, i, t, 'spawn'); });
  G.maxTier = G.seenTier = Math.max(0, ...grid);
  resetTree();
}
// The tree shows a treasure for every tier reached this game; a board that already holds the star gets the lit tree.
// G.lightT0 is when the strands start lighting: null while they are off, far in the past when already lit.
function resetTree() {
  G.deco.fill(-1); for (let k = 2; k <= Math.min(10, G.maxTier); k++) G.deco[k] = -10;
  motes.length = 0; G.pay = null; G.hat = null; G.starOn = G.maxTier >= 11; G.lightT0 = G.starOn ? -100 : null; G.heavyUntil = 0;
}
function newGame() {
  setGrid(new Array(16).fill(0));
  G.score = 0; G.moves = 0; G.star = false; G.maxTier = G.seenTier = 0;
  for (let i = 0; i < 2; i++) { const s = Logic.spawn(G.grid, G.rng); G.cell[s.idx] = addTile(s.tier, s.idx, now() + i * .06, 'spawn'); }
  G.maxTier = Math.max(...G.grid); resetTree();
  $('over').classList.add('hide'); setScore(0);
  if (G.mode === 'over' || G.mode === 'payoff') G.mode = 'play';
}

function doMove(dir) {
  if (G.mode !== 'play') return;
  settle();
  if (G.mode !== 'play') return;     // a pending merge may just have started the payoff
  const r = Logic.move(G.grid, dir), t = now();
  if (!r.changed) {
    const v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
    G.nudgeX = v[0]; G.nudgeY = v[1]; G.nudgeT = t; thud(); return;
  }
  const cell = new Array(16).fill(null);
  for (const m of r.moves) {
    const k = G.cell[m.from], [x, y] = cellXY(m.to);
    k.fx = k.tx; k.fy = k.ty; k.tx = x; k.ty = y; k.t0 = t; k.idx = m.to;
    if (m.merge) {
      k.die = t + SLIDE; cell[m.to].die = t + SLIDE;
      cell[m.to] = addTile(k.tier + 1, m.to, t + SLIDE, 'merge');
    } else cell[m.to] = k;
  }
  G.cell = cell; G.grid = r.grid; G.moves++;
  const s = Logic.spawn(G.grid, G.rng);
  G.cell[s.idx] = addTile(s.tier, s.idx, t + SLIDE, 'spawn');
  if (s.tier > G.maxTier && !r.merges.some(m => m.tier >= s.tier)) { G.maxTier = s.tier; G.deco[s.tier] = t + SLIDE; }
  whoosh();
  const merges = r.merges, gained = r.gained;
  G.events.push({ at: t + SLIDE, fn: () => {
    G.tiles = G.tiles.filter(k => !k.die);
    if (merges.length) mergeFx(merges, gained);
    else tick();
  } });
  if (!Logic.canMove(G.grid)) G.events.push({ at: t + SLIDE + .7, fn: gameOver });
}

function mergeFx(merges, gained) {
  setScore(G.score + gained);
  const tiers = [];
  let top = 0;
  for (const m of merges) {
    const [x, y] = cellXY(m.at), c = TIERS[m.tier].glowRGB;
    tiers.push(m.tier); top = Math.max(top, m.tier);
    burst(x, y, 5 + m.tier * 2, c, 34 + m.tier * 5);
    rings.push({ x, y, t0: now(), c, size: 30 + m.tier * 4, dur: .32 + m.tier * .02 });
    popups.push({ x, y: y - 6, str: '+' + Logic.value(m.tier), t0: now() });
  }
  sfxMerge(tiers);
  if (top >= 4) G.frameKick = Math.min(1, Math.max(G.frameKick, .2 + top * .07));
  if (top >= 7) G.shake = Math.max(G.shake, (top - 6) * .9);
  if (top >= 9) G.flash = Math.max(G.flash, .05 * (top - 8));
  if (navigator.vibrate && top >= 7) navigator.vibrate(12 + top * 3);
  const best = merges.filter(m => m.tier === top)[0], [bx, by] = cellXY(best.at);
  if (top > G.maxTier) {
    G.maxTier = top;
    if (top <= 10) sendMote(top, bx, by);
  }
  if (top > G.seenTier) {
    G.seenTier = top;
    if (top === 11 && !G.star) {
      G.star = true; sfxStar(); G.flash = .35; G.shake = 5;
      for (let i = 0; i < 3; i++) burst(bx, by, 40, [1, .88, .45], 90 + i * 30);
      toast(`${icoTag(11)}You made the <b>Christmas Star</b>!`, 2600);
      startPayoff(bx, by);
    } else if (top >= 3) toast(`${icoTag(top)}New treasure: <b>${TIERS[top].name}</b> (${Logic.value(top)})`, 2000);
  }
}
// ---- the tree: a light mote carries each new treasure from the board to the tree, where it pops in
const motes = [];
function sendMote(tier, x, y) {
  const ds = TREE.decos[tier], L = G.L, t = now(), dur = .6;
  const tx = L.treeX + ds.reduce((a, d) => a + d.x, 0) / ds.length, ty = L.treeY + ds.reduce((a, d) => a + d.y, 0) / ds.length;
  motes.push({ x0: x, y0: y, x1: tx, y1: ty, t0: t, dur, c: TIERS[tier].glowRGB });
  G.deco[tier] = t + dur;
  G.events.push({ at: t + dur, fn: () => {
    sfxDeco(tier);
    for (const d of ds) burst(G.L.treeX + d.x, G.L.treeY + d.y, 4, TIERS[tier].glowRGB, 22);
  } });
}
const arc = (x0, y0, x1, y1, lift, u) => {
  const cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - lift, v = 1 - u;
  return [v * v * x0 + 2 * v * u * cx + u * u * x1, v * v * y0 + 2 * v * u * cy + u * u * y1];
};
// ---- the payoff: the star lifts off the board, flies to the tree top, and the lights come on strand by strand
function startPayoff(x, y) {
  const t0 = now();
  G.mode = 'payoff'; G.pay = { t0, x, y };
  G.lightT0 = t0 + P_LIGHT;
  G.events.push({ at: t0 + P_LIFT, fn: sfxLift });
  G.events.push({ at: t0 + P_LAND, fn: landStar });
  for (let k = 0; k < STRANDS.length; k++) G.events.push({ at: t0 + P_LIGHT + k * STRAND, fn: () => sfxStrand(k, TREE.bulbs.filter(b => b.k === k).length) });
  G.events.push({ at: t0 + P_DONE, fn: endPayoff });
}
function payStar(t) {
  const p = G.pay, q = t - p.t0, [sx, sy] = G.L.star;
  if (q < P_LIFT) return null;
  if (q < P_FLY) { const u = easeOut((q - P_LIFT) / (P_FLY - P_LIFT)); return [p.x, p.y - u * 10, 1 + u * .5]; }
  if (q < P_LAND) {
    const u = (q - P_FLY) / (P_LAND - P_FLY), e = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
    const [x, y] = arc(p.x, p.y - 10, sx, sy, 50, e); return [x, y, 1.5 - e * .5];
  }
  return null;
}
function landStar() {
  const [x, y] = G.L.star, t = now();
  G.starOn = true; G.flash = Math.max(G.flash, .3); G.shake = Math.max(G.shake, 3); G.heavyUntil = t + 9;
  for (let i = 0; i < 2; i++) burst(x, y, 30, [1, .88, .45], 70 + i * 40);
  rings.push({ x, y, t0: t, c: [1, .9, .5], size: 70, dur: .6 });
  if (G.deco[10] !== -1 && G.deco[10] <= t) G.hat = { x: x + 1, y: y + 1, vx: 26 + Math.random() * 10, vy: -55, t0: t };
  sfxLand();
  if (navigator.vibrate) navigator.vibrate([20, 40, 30]);
}
function endPayoff() {
  G.pay = null;
  if (G.mode !== 'payoff') return;
  G.mode = 'play';
  toast('The tree is lit. <b>Merry Christmas!</b>', 3200);
  if (!Logic.canMove(G.grid)) G.events.push({ at: now() + .4, fn: gameOver });
}
function gameOver() {
  if (Logic.canMove(G.grid) || G.mode !== 'play') return;
  G.mode = 'over'; sfxOver();
  $('overTitle').textContent = G.star ? 'Merry Christmas!' : 'The workshop is full';
  $('overSub').textContent = G.star ? 'You lit the tree. No more moves now.' : 'No more moves';
  $('overTxt').innerHTML = `Score <b>${G.score}</b>${G.score >= G.best && G.score > 0 ? ' (best today)' : ''}<br>${icoTag(G.maxTier)}Best treasure <b>${TIERS[G.maxTier].name}</b>`;
  $('over').classList.remove('hide');
}
function setScore(v) {
  const up = v > G.score; G.score = v; G.best = Math.max(G.best, v);
  $('score').textContent = G.score; $('best').textContent = G.best;
  if (up) for (const id of ['scoreChip', ...(G.best === v ? ['bestChip'] : [])]) { const e = $(id); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
}
let toastTimer = 0;
function toast(html, ms) {
  const e = $('toast'); e.innerHTML = html; e.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), ms);
}

// ---- particles, rings, popups, snow
const parts = [], rings = [], popups = [];
function burst(x, y, n, c, speed) {
  for (let i = 0; i < n && parts.length < 700; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (.35 + Math.random() * .75), gold = Math.random() < .35;
    parts.push({ x: x + Math.cos(a) * 6, y: y + Math.sin(a) * 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 12, life: 0, max: .45 + Math.random() * .45,
      kind: Math.random() < .3 ? 'spark' : Math.random() < .6 ? 'spark3' : 'px', c: gold ? [1, .86, .42] : Math.random() < .3 ? [1, 1, 1] : c });
  }
}
// The first SNOW_BG flakes drift behind the scene all the time; the rest fall in front of it after the payoff.
const snow = [];
function initSnow() {
  snow.length = 0;
  for (let i = 0; i < SNOW_MAX; i++) {
    const fg = i >= SNOW_BG;
    snow.push({ x: Math.random(), y: Math.random(), v: fg ? 14 + Math.random() * 18 : 5 + Math.random() * 9, ph: Math.random() * 6.28, big: Math.random() < (fg ? .6 : .3), a: fg ? .45 + Math.random() * .4 : .35 + Math.random() * .45 });
  }
}

// ---- input
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
function startGame() {
  if (G.mode !== 'card') return;
  audioUnlock();
  $('card').classList.add('hide'); $('hud').classList.add('on'); $('mute').classList.add('on');
  G.mode = 'play'; tick();
}
addEventListener('keydown', e => {
  const dir = KEYS[e.code];
  if (dir || e.code === 'Space') e.preventDefault();
  if (G.mode === 'card') { if (dir || e.code === 'Enter' || e.code === 'Space') startGame(); return; }
  if (e.code === 'KeyR' && !e.repeat) { newGame(); whoosh(.04); return; }
  if (e.code === 'KeyM' && !e.repeat) { toggleMute(); return; }
  if (dir && !e.repeat) doMove(dir);
});
const swipe = { id: -1, x: 0, y: 0, done: false };
addEventListener('pointerdown', e => {
  if (e.target.closest && e.target.closest('button')) return;
  if (swipe.id !== -1 && e.pointerType !== 'mouse') return;
  swipe.id = e.pointerId; swipe.x = e.clientX; swipe.y = e.clientY; swipe.done = false;
});
addEventListener('pointermove', e => {
  if (e.pointerId !== swipe.id || swipe.done) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y, th = Math.max(18, Math.min(innerWidth, innerHeight) * .04);
  if (Math.hypot(dx, dy) < th) return;
  swipe.done = true;
  doMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});
const endSwipe = e => { if (e.pointerId === swipe.id) swipe.id = -1; };
addEventListener('pointerup', endSwipe); addEventListener('pointercancel', endSwipe);
// sound may only start from a released tap or a key: caught on the document before any button, tried on every one until it runs
for (const k of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(k, () => { if (G.mode !== 'card') audioUnlock(); }, { capture: true, passive: true });
addEventListener('touchmove', e => e.preventDefault(), { passive: false });
$('go').addEventListener('click', startGame);
$('restart').addEventListener('click', () => { newGame(); whoosh(.04); });
function toggleMute() { setMuted(!AU.muted); $('mute').classList.toggle('muted', AU.muted); $('mute').setAttribute('aria-label', AU.muted ? 'Unmute' : 'Mute'); if (!AU.muted) tick(); }
$('mute').addEventListener('click', toggleMute);
$('again').addEventListener('click', () => { audioUnlock(); newGame(); whoosh(.04); });
addEventListener('resize', layout);

// ---- frame
let lastT = now(), flick1 = 1, flick2 = 1;
function update(dt, t) {
  if (G.events.length && G.events.some(e => e.at <= t)) {
    const due = G.events.filter(e => e.at <= t).sort((a, b) => a.at - b.at);
    G.events = G.events.filter(e => e.at > t);
    for (const e of due) e.fn();
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life += dt;
    if (p.life >= p.max) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    p.vx *= Math.exp(-dt * 3.2); p.vy = p.vy * Math.exp(-dt * 3.2) + 70 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
  for (let i = rings.length - 1; i >= 0; i--) if (t - rings[i].t0 > rings[i].dur) rings.splice(i, 1);
  for (let i = popups.length - 1; i >= 0; i--) if (t - popups[i].t0 > .85) popups.splice(i, 1);
  const heavy = t < G.heavyUntil, target = heavy ? SNOW_MAX : G.starOn ? 130 : SNOW_BG;
  G.snowN += (target - G.snowN) * Math.min(1, dt * (heavy ? 1.5 : .4));
  const wind = heavy ? 7 : 0;
  for (let i = 0; i < snow.length; i++) {
    const s = snow[i]; if (i >= G.snowN) break;
    s.y += s.v * dt / GX.fh; s.x += (Math.sin(t * .7 + s.ph) * 3 + (i >= SNOW_BG ? wind : 0)) * dt / GX.fw;
    if (s.y > 1.02) { s.y = -.02; s.x = Math.random() * 1.1 - .1; }
  }
  for (let i = motes.length - 1; i >= 0; i--) {
    const m = motes[i], u = (t - m.t0) / m.dur;
    if (u >= 1) { motes.splice(i, 1); continue; }
    if (Math.random() < .7) { const [x, y] = arc(m.x0, m.y0, m.x1, m.y1, 30, easeOut(u)); parts.push({ x, y, vx: (Math.random() - .5) * 10, vy: (Math.random() - .5) * 10, life: 0, max: .35, kind: 'spark3', c: m.c }); }
  }
  if (G.pay) { const st = payStar(t); if (st && Math.random() < .9) parts.push({ x: st[0] + (Math.random() - .5) * 8, y: st[1] + (Math.random() - .5) * 8, vx: (Math.random() - .5) * 14, vy: 8, life: 0, max: .5 + Math.random() * .3, kind: Math.random() < .4 ? 'spark' : 'spark3', c: Math.random() < .7 ? [1, .88, .45] : [1, 1, 1] }); }
  if (G.hat) { const h = G.hat; h.vy += 150 * dt; h.x += h.vx * dt; h.y += h.vy * dt; if (h.y > GX.fh + 20) G.hat = null; }
  G.shake *= Math.exp(-dt * 11); if (G.shake < .05 || CALM) G.shake = 0;
  G.flash *= Math.exp(-dt * 5); if (CALM) G.flash = Math.min(G.flash, .08);
  G.frameKick *= Math.exp(-dt * 2.5);
  flick1 = .82 + .1 * Math.sin(t * 9.1) + .06 * Math.sin(t * 23.3 + 1) + .04 * Math.sin(t * 3.1);
  flick2 = .82 + .1 * Math.sin(t * 8.3 + 2) + .06 * Math.sin(t * 19.7) + .04 * Math.sin(t * 2.7 + 1);
}

function render(t) {
  const L = G.L;
  const nk = G.nudgeT >= 0 ? clamp((t - G.nudgeT) / .16, 0, 1) : 1, nudge = Math.sin(nk * Math.PI) * 2.2;
  GX.shakeX = Math.round((Math.random() - .5) * 2 * G.shake + G.nudgeX * nudge); GX.shakeY = Math.round((Math.random() - .5) * 2 * G.shake + G.nudgeY * nudge);
  const [c1, c2] = L.candles, lit = litFrac(t);
  beginFrame({ cx: L.fx + FRAME / 2, cy: L.fy + FRAME / 2, l1x: c1[0], l1y: c1[1] - 26, l2x: c2[0], l2y: c2[1] - 26, f1: .55 * flick1, f2: .55 * flick2, warm: 1,
    l3x: L.treeX + TREE_CX, l3y: L.treeY + 64, f3: .14 + lit * (.55 + .05 * Math.sin(t * 5.3)) });
  for (let i = 0; i < SNOW_BG; i++) { const s = snow[i]; sprTL(s.big ? 'flake' : 'px', s.x * GX.fw, s.y * GX.fh, 1, 1, 1, s.a * .7); }
  // mantel ledge, and in portrait the shelf the tree stands on
  box(-4, L.ledgeY, GX.fw + 8, 9, [.35, .18, .1]); box(-4, L.ledgeY, GX.fw + 8, 1, [.54, .31, .19]); box(-4, L.ledgeY + 9, GX.fw + 8, 2, [.12, .06, .03]);
  if (L.shelfY >= 0) { box(-4, L.shelfY - 1, GX.fw + 8, 6, [.35, .18, .1]); box(-4, L.shelfY - 1, GX.fw + 8, 1, [.54, .31, .19]); box(-4, L.shelfY + 5, GX.fw + 8, 2, [.12, .06, .03]); }
  renderTree(t);
  sprTL('frame', L.rx, L.ry);
  renderFrameLights(t);
  // tiles: leaving ones under the rest, freshly merged ones on top
  const order = G.tiles.slice().sort((a, b) => (a.die ? 0 : a.kind === 'merge' && t - a.born < POP ? 2 : 1) - (b.die ? 0 : b.kind === 'merge' && t - b.born < POP ? 2 : 1));
  const glows = [];
  for (const k of order) {
    if (t < k.born) continue;
    if (k.die && t >= k.die) continue;
    const p = k.t0 ? easeOut(clamp((t - k.t0) / SLIDE, 0, 1)) : 1, x = lerp(k.fx, k.tx, p), y = lerp(k.fy, k.ty, p);
    let s = 1;
    if (k.kind === 'merge') { const q = (t - k.born) / POP; if (q < 1) s = 1 + .24 * Math.sin(Math.PI * q); }
    else if (k.kind === 'spawn') { const q = (t - k.born) / GROW; if (q < 1) s = Math.max(.05, easeOutBack(q)); }
    spr('t' + k.tier, x, y, s);
    if (k.tier >= 6) glows.push(k, x, y, s);
  }
  for (let i = 0; i < glows.length; i += 4) {
    const k = glows[i], x = glows[i + 1], y = glows[i + 2], s = glows[i + 3], c = TIERS[k.tier].glowRGB, pulse = .5 + .5 * Math.sin(t * 2.4 + k.id);
    if (k.tier === 11) { glow(x, y, 64 * s, c[0], c[1], c[2], .14 + .08 * pulse); glow(x, y - 4, 14 * s, 1, .95, .7, .25 + .15 * pulse); }
    else if (k.tier === 9) glow(x - .5, y - 1.6, 9 * s, 1, .25, .3, .55 + .3 * pulse);
    if (k.tier >= 6 && k.tier < 11) glow(x, y, (34 + k.tier * 2) * s, c[0], c[1], c[2], .05 + (k.tier - 6) * .025 + .03 * pulse);
  }
  // candles on the ledge
  const fl = [flick1, flick2];
  L.candles.forEach(([cx, ly], i) => {
    if (cx < 6 || cx > GX.fw - 6) return;
    sprTL('candle', cx - 5, ly - 22);
    const f = (Math.floor(t * 9 + i * 3) % 3);
    sprTL('flame' + f, cx - 3, ly - 32);
    glow(cx, ly - 27, 16, 1, .7, .3, .55 * fl[i]); glow(cx, ly - 27, 44, 1, .6, .25, .14 * fl[i]);
  });
  for (const r of rings) {
    const q = (t - r.t0) / r.dur, s = r.size * (.6 + q * 1.1);
    glow(r.x, r.y, s, r.c[0], r.c[1], r.c[2], .55 * (1 - q) * (1 - q));
  }
  for (const p of parts) { const a = 1 - p.life / p.max; sprTL(p.kind, p.x - 1, p.y - 1, p.c[0], p.c[1], p.c[2], a, true); }
  for (const p of popups) {
    const q = (t - p.t0) / .85, y = p.y - easeOut(q) * 14, a = q < .6 ? 1 : 1 - (q - .6) / .4, w = p.str.length * 4 - 1, x = Math.round(p.x - w / 2);
    text(p.str, x, Math.round(y) + 1, .2, .08, .03, a, false); text(p.str, x, Math.round(y), 1, .87, .45, a, true);
  }
  for (const m of motes) {
    const u = (t - m.t0) / m.dur, [x, y] = arc(m.x0, m.y0, m.x1, m.y1, 30, easeOut(u));
    glow(x, y, 16, m.c[0], m.c[1], m.c[2], .7); spr('spark', x, y, 1, 1, 1, 1, 1, true);
  }
  if (G.pay) {
    const st = payStar(t);
    if (st) { glow(st[0], st[1], 70 * st[2], 1, .85, .4, .35); spr('star', st[0], st[1], st[2]); glow(st[0], st[1] - 2, 18, 1, .95, .7, .4); }
  }
  if (G.hat) spr('dHat', G.hat.x, G.hat.y, 1, 1, 1, 1, clamp(1.6 - (t - G.hat.t0), 0, 1));
  for (let i = SNOW_BG; i < G.snowN; i++) { const s = snow[i]; sprTL(s.big ? 'flake' : 'px', s.x * GX.fw, s.y * GX.fh, 1, 1, 1, s.a * .75); }
  endFrame(G.flash);
}
// The frame's string lights twinkle softly, flare on big merges and chase round the frame once the tree is lit.
function renderFrameLights(t) {
  const fx = G.L.fx, fy = G.L.fy, lit = litFrac(t), n = FRAME_BULBS.length, lv = [];
  FRAME_BULBS.forEach((b, i) => {
    const tw = .3 + .2 * Math.sin(t * 1.3 + i * 2.1), chase = lit * .55 * Math.max(0, Math.sin(t * 3.2 - i * (Math.PI * 2 / n) * 3));
    lv.push(clamp(tw + G.frameKick * .7 + chase + lit * .15, 0, 1));
    box(fx + b.x, fy + b.y, 2, 2, b.c.map(v => v * .35));
  });
  FRAME_BULBS.forEach((b, i) => box(fx + b.x, fy + b.y, 2, 2, b.c, lv[i], true));
  FRAME_BULBS.forEach((b, i) => glow(fx + b.x + 1, fy + b.y + 1, 9, b.c[0], b.c[1], b.c[2], lv[i] * .4));
}
// 0 before the payoff, rising to 1 as the last strand lights.
const litFrac = t => G.lightT0 === null ? 0 : clamp((t - G.lightT0) / (STRANDS.length * STRAND), 0, 1);
function renderTree(t) {
  const ox = G.L.treeX, oy = G.L.treeY;
  const [sx, sy] = G.L.star;
  sprTL('tree', ox, oy);
  if (!G.starOn) spr('starGhost', sx, sy, 1, 1, 1, 1, .28 + .12 * Math.sin(t * 1.8));
  for (let tier = 2; tier <= 10; tier++) {
    const b = G.deco[tier];
    if (b === -1 || t < b || (tier === 10 && G.starOn)) continue;
    TREE.decos[tier].forEach((d, i) => {
      const q = (t - b - i * .07) / .3; if (q < 0) return;
      const s = q < 1 ? Math.max(.1, easeOutBack(q)) : 1;
      spr(d.spr, ox + d.x, oy + d.y, s, d.c[0], d.c[1], d.c[2]);
      if (d.glow) glow(ox + d.x + d.glow[0], oy + d.y + d.glow[1], 7, 1, .25, .3, .5 + .25 * Math.sin(t * 2.4 + i));
    });
  }
  // bulbs in three passes (unlit, lit cores, glows) so each pass is one batch
  const on = b => G.lightT0 === null ? -1 : t - (G.lightT0 + b.k * STRAND + b.i * .04);
  for (const b of TREE.bulbs) box(ox + b.x, oy + b.y, 2, 2, b.dim);
  for (const b of TREE.bulbs) if (on(b) >= 0) box(ox + b.x, oy + b.y, 2, 2, b.c, 1, true);
  for (const b of TREE.bulbs) {
    const q = on(b); if (q < 0) continue;
    const tw = .7 + .3 * Math.sin(t * 2.6 + b.i * 1.7 + b.k * 2.3), pop = q < .2 ? 2.2 - q * 6 : 1;
    glow(ox + b.x + 1, oy + b.y + 1, 13 * pop, b.c[0], b.c[1], b.c[2], .55 * tw);
  }
  if (G.starOn) {
    const pulse = .5 + .5 * Math.sin(t * 2.2);
    spr('star', sx, sy); glow(sx, sy, 60, 1, .85, .45, .16 + .08 * pulse); glow(sx, sy - 1, 14, 1, .95, .7, .3 + .15 * pulse);
  }
}

let acc = 0, frames = 0;
function loop() {
  requestAnimationFrame(loop);
  const t = now(), dt = Math.min(.05, t - lastT); lastT = t;
  const c0 = performance.now();
  update(dt, t); render(t);
  const ms = performance.now() - c0;
  G.perf.frameMs = G.perf.frameMs * .9 + ms * .1; acc += dt; frames++;
  if (acc >= .5) { G.perf.fps = Math.round(frames / acc); acc = 0; frames = 0; }
  G.perf.drawCalls = GX.frame.drawCalls; G.perf.quads = GX.frame.quads;
}

function treeStats() {
  const t = now(), L = G.L, [tl, tt] = artToCss(L.treeX, L.treeY + STAR_Y - 11), [tr, tb] = artToCss(L.treeX + TREE_W, L.treeY + TREE_H);
  let deco = 0; for (let k = 2; k <= 10; k++) if (G.deco[k] !== -1 && G.deco[k] <= t) deco = k;
  const lit = G.lightT0 === null ? 0 : TREE.bulbs.filter(b => t >= G.lightT0 + b.k * STRAND + b.i * .04).length;
  return { side: L.side, deco, star: G.starOn, lit, bulbs: TREE.bulbs.length, snow: Math.round(G.snowN), rect: { left: tl, top: tt, right: tr, bottom: tb } };
}
window.stats = () => {
  const L = G.L, [bl, bt] = artToCss(L.bx, L.by), [br, bb] = artToCss(L.bx + BOARD, L.by + BOARD);
  return {
    mode: G.mode, score: G.score, best: G.best, moves: G.moves, maxTier: G.maxTier, maxValue: Logic.value(G.maxTier), star: G.star,
    grid: G.grid.slice(), tiles: G.tiles.length, audio: audioState(), route: routeState(), session: navigator.audioSession ? navigator.audioSession.type : 'none', muted: AU.muted, shake: +G.shake.toFixed(2), flash: +G.flash.toFixed(2), board: { left: bl, top: bt, right: br, bottom: bb },
    tree: treeStats(),
    perf: { fps: G.perf.fps, frameMs: +G.perf.frameMs.toFixed(2), drawCalls: G.perf.drawCalls, quads: G.perf.quads, art: [GX.fw, GX.fh], scale: GX.scale, dpr: GX.dpr },
  };
};
