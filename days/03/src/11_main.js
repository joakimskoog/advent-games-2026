// =====================================================================================
//  Main: start card, the frame loop, taps (find Santa or poke), HUD, snowfall,
//  stats() for tests and PRs, and dev links (dev.html only).
// =====================================================================================
const Q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const G = new Paint($('gl'));
const WB = new Brush(16384), SB = new Brush(256);
const game = { readings: 0, pendingEnter: 0, mode: 'card', t: 0, frames: [], cpu: [], pokes: 0, found: 0, toastT: 0, lastFindT: 0, level: 0, levelT: 0, turnAt: 0, chirpT: 0 };
const qn = (k, d) => DEV && Q.has(k) ? +Q.get(k) : d;
const hintAfter = DEV && Q.has('hint') ? 3 : HINT_AFTER;
Scene.t = 0;
game.level = clamp(qn('level', 0) | 0, 0, LEVELS.length - 1);
loadLevel(game.level, DEV ? Q.get('spot') : null);
if (IS_TOUCH) { $('ctl').innerHTML = '<b>Drag</b> to look around · <b>pinch</b> to zoom · <b>tap</b> to poke'; $('go').textContent = 'Tap to start'; }
function resize() {
  G.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2)); Cam.w = G.w; Cam.h = G.h;
  const [zmin, zmax] = camLimits(); Cam.z = clamp(Cam.z, zmin, zmax); [Cam.x, Cam.y] = camClampPos(Cam.x, Cam.y, Cam.z);
}
Cam.w = innerWidth; Cam.h = innerHeight; Cam.x = qn('x', LEVELS[game.level].cam[0]); Cam.y = qn('y', LEVELS[game.level].cam[1]); Cam.z = qn('z', zDefault());
resize(); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));
setupInput($('gl'));
function start() {
  Snd.unlock(); if (game.mode === 'play') return;
  game.mode = 'play'; Input.enabled = true; $('card').classList.add('hide'); $('hud').classList.add('on'); hud();
  game.levelT = 0; game.readT0 = game.t;
  toast(game.level ? LEVELS[game.level].ask || 'Where is Santa now?' : IS_TOUCH ? 'Where is Santa? Drag and pinch to look around.' : 'Where is Santa? Drag and zoom to look around.', 4.5);
}
// ---- pages: enter one, and turn to the next after a find
function enterLevel(i, spotId) {
  payoffReset();
  const L = loadLevel(i, spotId, game.readings === 0); game.level = i; game.levelT = 0; game.turnAt = 0;
  Cam.vx = Cam.vy = 0; Cam.tz = 0; Cam.z = clamp(zDefault(), ...camLimits()); [Cam.x, Cam.y] = camClampPos(L.cam[0], L.cam[1], Cam.z); lastCam = null;
  hud(); return L;
}
const BELL = on => `<svg class="bell${on ? ' on' : ''}" viewBox="0 0 20 22" aria-hidden="true"><path d="M10 2.2c-3.8 0-6 3.2-6 7.2v3.8L2.2 16.6h15.6L16 13.2V9.4c0-4-2.2-7.2-6-7.2z"/><circle cx="10" cy="19" r="1.9"/></svg>`;
const bells = () => LEVELS.map((L, i) => BELL(i < game.found)).join('');
// the results on the last card: how long the reading took and how many things were poked
function endText() {
  const s = Math.max(0, Math.round(game.t - (game.readT0 || 0))), m = Math.floor(s / 60), time = m ? `${m} min ${s % 60} s` : `${s} seconds`;
  const pokes = game.pokes === 1 ? 'one thing' : `${game.pokes} things`;
  return `Santa is on his way with the presents, all thanks to you! You found him on all ${LEVELS.length} pages in ${time}, and poked ${pokes} along the way.`;
}
// a tap that finds Santa. On the last page he stays for the payoff instead of vanishing.
function foundSanta(sx, sy, t) {
  game.found++; game.lastFindT = t; Snd.hoho(); hud(); bumpHud(); setTimeout(() => Snd.bell(1568, 0, .07), 350);
  Santa.stay = game.level === LEVELS.length - 1;
  if (Cam.z < 1.6) zoomTo(sx, sy, Math.min(camLimits()[1], 2.2));
}
function pageTurn() {
  const next = game.level + 1, last = next >= LEVELS.length, T = $('turn');
  game.mode = 'turn'; Input.enabled = false; Input.keys.clear(); game.turnAt = 0;
  // a finger still down when the page turns must not tap the old page
  Input.ptrs.clear(); Input.drag = Input.pinch = null; $('gl').classList.remove('drag');
  $('tPage').textContent = last ? 'The end' : `Page ${next + 1} of ${LEVELS.length}`;
  $('tName').textContent = last ? 'God Jul!' : LEVELS[next].name;
  $('tIntro').textContent = last ? endText() : LEVELS[next].intro;
  $('tBells').innerHTML = bells(); $('tGo').textContent = last ? 'Read again' : 'Read on';
  T.classList.toggle('end', last);
  T.classList.remove('out'); T.classList.add('on'); void T.offsetWidth; T.classList.add('in');
  Snd.page();
  game.turnLast = last;
  // the next page loads while the card covers the screen (or at once, if the reader taps on early)
  if (!last) game.pendingEnter = setTimeout(() => { game.pendingEnter = 0; enterLevel(next); }, 950);
}
function turnDone() {
  const T = $('turn'); if (game.mode !== 'turn' || !T.classList.contains('in')) return;
  Snd.unlock();
  if (game.pendingEnter) { clearTimeout(game.pendingEnter); game.pendingEnter = 0; enterLevel(game.level + 1); }
  if (game.turnLast) { game.found = 0; game.pokes = 0; game.readings++; game.readT0 = game.t; enterLevel(0); $('hud').classList.add('on'); }
  T.classList.remove('in'); T.classList.add('out'); Snd.page();
  setTimeout(() => T.classList.remove('on', 'out'), 950);
  game.mode = 'play'; Input.enabled = true; game.levelT = 0;
  toast(game.level ? LEVELS[game.level].ask || 'Where is Santa now?' : 'Where is Santa? Look all around!', 3.5);
}
$('tGo').addEventListener('click', e => { e.stopPropagation(); turnDone(); });
addEventListener('keydown', e => { if (game.mode === 'turn' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); turnDone(); } });
$('go').addEventListener('click', e => { e.stopPropagation(); start(); });
addEventListener('keydown', e => { if (game.mode === 'card' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); start(); } });
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(type, () => Snd.unlock(), true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) Snd.unlock(); });
addEventListener('contextmenu', e => e.preventDefault());
function toast(txt, dur = 2.2) { const el = $('toast'); el.textContent = txt; el.style.opacity = 1; game.toastT = dur; }
function hud() { $('pg').textContent = LEVELS[game.level].name; $('bells').innerHTML = bells(); }
function bumpHud() { const el = $('hud'); el.classList.add('bump'); setTimeout(() => el.classList.remove('bump'), 180); }
// a tap finds Santa (with a finger-sized margin), else pokes the front-most thing, else crunches snow
Input.onTap = (sx, sy, dbl) => {
  if (game.mode !== 'play') return;
  const [wx, wy] = s2w(sx, sy), t = game.t;
  if (dbl) { const [zmin, zmax] = camLimits(); zoomTo(sx, sy, Cam.z < zmax * .7 ? Math.min(zmax, Cam.z * 2) : clamp(zDefault(), zmin, zmax)); }
  if (santaTap(wx, wy, 13 / Cam.z, t)) { foundSanta(sx, sy, t); return; }
  const o = pickObj(wx, wy, 7 / Cam.z);
  game.pokes++;
  if (o) { const r = pokeObj(o, wx, wy, t); if (r) Snd.poke(r, o.kind === 'kid' ? 1.5 : o.kind === 'tomte' ? 1.25 : o.spec && o.spec.long ? 1.3 : 1); game.lastPoke = o.id || o.kind || 'thing'; return; }
  puff(wx, wy, 6, { r: 2, speed: 16, vy: -14, life: .7 }); Snd.poke('crunch'); game.lastPoke = 'snow';
};
// ---- snowfall: screen-space flakes that drift with the wind and shift a little with the camera
const flakes = []; { const r = new RNG(9); for (let i = 0; i < 70; i++) flakes.push({ x: r.next(), y: r.next(), s: r.range(.5, 1), ph: r.range(0, TAU) }); }
let lastCam = null;
function drawSnowfall(dt, t) {
  SB.clear(); SB.reset();
  const dx = lastCam ? (Cam.x - lastCam[0]) * Cam.z : 0, dy = lastCam ? (Cam.y - lastCam[1]) * Cam.z : 0; lastCam = [Cam.x, Cam.y];
  for (const f of flakes) {
    f.y += dt * (14 + f.s * 22) / G.h - dy * f.s * .5 / G.h; f.x += dt * (Math.sin(t * .7 + f.ph) * 8 + 6) * f.s / G.w - dx * f.s * .5 / G.w;
    f.x -= Math.floor(f.x); f.y -= Math.floor(f.y);
    SB.wash(SHAPE.ell, f.x * G.w, f.y * G.h, 1.1 + f.s * 1.6, 1.1 + f.s * 1.6, withA(P.white, .55 + f.s * .35), .8);
  }
  G.draw(SB, G.w / 2, G.h / 2, 1, t, 0);
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const t0 = performance.now(), dt = clamp((now - last) / 1000, 0, .1); last = now; game.t += dt; Scene.t = game.t;
  game.frames.push(dt * 1000); if (game.frames.length > 240) game.frames.shift();
  const t = game.t;
  for (const o of Scene.objs) if (o.update) o.update(o, dt, t);
  for (let i = Scene.later.length - 1; i >= 0; i--) if (t >= Scene.later[i].at) { Scene.later[i].fn(); Scene.later.splice(i, 1); }
  stepFX(dt);
  santaStep(t, k => {
    if (k === 'puff') { Snd.poof(); game.turnAt = t + 1.1; }
    // the last page: the payoff plays out, and the reader just watches
    if (k === 'stay' && game.mode === 'play') {
      game.mode = 'payoff'; Input.enabled = false; Input.keys.clear(); Input.ptrs.clear(); Input.drag = Input.pinch = null; $('gl').classList.remove('drag');
      $('hud').classList.remove('on'); $('toast').style.opacity = 0; game.toastT = 0; payoffStart(t);
    }
  }, false);
  payoffStep(t, dt);
  if (game.mode === 'payoff' && Payoff.p >= PAY.card) pageTurn();
  if (game.mode === 'play') {
    if (game.turnAt && t >= game.turnAt) pageTurn();
    if (Santa.state === 'hide') game.levelT += dt;
    if (Hint.state === 'off' && Santa.state === 'hide' && game.levelT > hintAfter) {
      if (hintStart(t, [Cam.x - Cam.w * .3 / Cam.z, Cam.y - Cam.h / 2 / Cam.z - 30])) { toast('A robin has spotted Santa. Follow the robin!', 3.2); Snd.chirp(.1); game.chirpT = t + 4; }
    }
    if (Hint.state === 'perch' && t > game.chirpT) { Snd.chirp(.045); game.chirpT = t + 4.5; }
  }
  hintStep(t, dt);
  if (game.mode !== 'sheet' && !Payoff.on) camUpdate(dt);
  if (DEV && game.hook) game.hook(t, dt);
  Snd.update(t, game.mode === 'play');
  if (game.toastT > 0 && (game.toastT -= dt) <= 0) $('toast').style.opacity = 0;
  G.begin(P.paper);
  drawScene(WB, t, camView());
  G.draw(WB, Cam.x, Cam.y, Cam.z, t, clamp(.075 * (1.3 - 1 / Cam.z), 0, .075));
  if (game.mode !== 'sheet') drawSnowfall(dt, t);
  placeBubbles(Cam, G.w, G.h);
  robinMark();
  game.cpu.push(performance.now() - t0); if (game.cpu.length > 240) game.cpu.shift();
}
// when the robin is off screen, a marker at the edge points the way. SAFE: the screen's safe-area insets (top right bottom left)
let SAFE = [0, 0, 0, 0];
function readSafe() { const cs = getComputedStyle($('safe')); SAFE = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].map(k => parseFloat(cs[k]) || 0); }
readSafe(); addEventListener('resize', readSafe);
function robinMark() {
  const el = $('robinMark'), o = Hint.obj, on = o && (Hint.state === 'fly' || Hint.state === 'perch') && game.mode === 'play';
  if (!on) { el.style.opacity = 0; return; }
  const sx = (o.x - Cam.x) * Cam.z + Cam.w / 2, sy = (o.y - 4 - Cam.y) * Cam.z + Cam.h / 2, I = SAFE;
  // keep clear of the notch, the home bar and the page-name pill
  const x0 = I[3] + 30, x1 = Cam.w - I[1] - 30, y0 = I[0] + 60, y1 = Cam.h - I[2] - 30;
  if (sx > x0 && sx < x1 && sy > y0 && sy < y1) { el.style.opacity = 0; return; }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, dx = sx - cx, dy = sy - cy, k = Math.min((x1 - cx) / Math.abs(dx || 1e-6), (y1 - cy) / Math.abs(dy || 1e-6));
  el.style.transform = `translate3d(${(cx + dx * k).toFixed(1)}px, ${(cy + dy * k).toFixed(1)}px, 0)`; el.style.opacity = 1;
  el.firstElementChild.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
}
const pct = (a, q) => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return +b[Math.min(b.length - 1, Math.floor(q * b.length))].toFixed(2); };
window.stats = () => {
  const r = santaHitRect();
  return {
    mode: game.mode, found: game.found, level: game.level, page: LEVELS[game.level].id, levelT: +game.levelT.toFixed(1), hint: Hint.state, pokes: game.pokes, lastPoke: game.lastPoke || null, taps: Input.taps, pans: Input.pans, zooms: Input.zooms,
    payoff: { on: Payoff.on, p: +Payoff.p.toFixed(2), night: +Payoff.night.toFixed(2), frame: +Payoff.frame.toFixed(2), tint: G.tint[3] },
    cam: { x: +Cam.x.toFixed(1), y: +Cam.y.toFixed(1), z: +Cam.z.toFixed(3), limits: camLimits().map(v => +v.toFixed(3)) },
    santa: { spot: Santa.spot && Santa.spot.id, mode: Santa.spot && Santa.spot.mode, state: Santa.state, hit: r && r.map(v => +v.toFixed(1)) },
    objects: Scene.objs.length, visible: Scene.visible, figures: Scene.objs.filter(o => o.spec || ['dog', 'cat', 'bird', 'hare', 'reindeer'].includes(o.kind)).length,
    perf: { fps: +(1000 / (pct(game.frames, .5) || 16.7)).toFixed(1), frameMs: { p50: pct(game.frames, .5), p95: pct(game.frames, .95) }, cpuMs: { p50: pct(game.cpu, .5), p95: pct(game.cpu, .95) }, drawCalls: G.calls, instances: G.inst, dpr: G.dpr, size: [G.w, G.h] },
  };
};
// world <-> screen for tests
window.worldToScreen = (wx, wy) => [(wx - Cam.x) * Cam.z + Cam.w / 2, (wy - Cam.y) * Cam.z + Cam.h / 2];
if (DEV) {
  window.dev = { Cam, Santa, Scene, santaHide, game, zoomTo, camLimits, LEVELS, Hint, enterLevel, pageTurn, turnDone, Payoff,
    // find him wherever he is (as a perfect tap would), and jump the payoff to a moment
    findSanta() { const r = santaHitRect(); if (!r || game.mode !== 'play') return false; const [wx, wy] = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; santaTap(wx, wy, 1, game.t); foundSanta(...worldToScreen(wx, wy), game.t); return true; },
    payoffAt(p) { if (Payoff.on) { Payoff.t0 = game.t - p; while (Payoff.said < SAY_AT.length && SAY_AT[Payoff.said][0] < p - .5) Payoff.said++; } } };
  // render one frame now and read back the pixels under a world rect, optionally without Santa
  window.dev.snap = (rect, withoutSanta) => {
    const st = Santa.state; if (withoutSanta) Santa.state = 'gone';
    G.begin(P.paper); drawScene(WB, game.t, camView()); G.draw(WB, Cam.x, Cam.y, Cam.z, game.t, 0);
    Santa.state = st;
    const [sx0, sy0] = worldToScreen(rect[0], rect[1]), [sx1, sy1] = worldToScreen(rect[2], rect[3]), d = G.dpr, gl = G.gl;
    const x = Math.max(0, Math.floor(sx0 * d)), y = Math.max(0, Math.floor(G.canvas.height - sy1 * d)), w = Math.max(1, Math.ceil((sx1 - sx0) * d)), h = Math.max(1, Math.ceil((sy1 - sy0) * d));
    const px = new Uint8Array(w * h * 4); gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return Array.from(px);
  };
  if (Q.has('skip')) start();
  // ?payoff=1 (with ?level=4): find him at once and play the ending; ?payoff=9 jumps 9 s in
  if (Q.has('payoff') && Q.has('skip')) setTimeout(() => { dev.findSanta(); Santa.t0 -= 1.8; const p = +Q.get('payoff'); if (p > 1) setTimeout(() => dev.payoffAt(p), 50); }, 100);
  if (Q.has('sheet')) setupSheet();
  if (Q.has('trailer')) setupTrailer();
}
requestAnimationFrame(frame);
