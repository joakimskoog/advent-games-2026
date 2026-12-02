// =====================================================================================
//  Main: loop, camera, input (one button), HUD, stats() for tests and PRs
// =====================================================================================
const Q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const G = new Gfx($('gl'));
const fxRng = new RNG(5);
const game = { mode: 'card', sim: newSim(+Q.get('x') || 0), celebration: null, cam: { x: 0, y: 0, y0: 0, ppm: 30 }, t: 0, bot: Q.has('bot'), ff: clamp(+Q.get('ff') || 1, 1, 8), toastT: 0, frames: [], cpu: [] };
if (IS_TOUCH) $('ctl').textContent = 'Tap anywhere to jump';
function resetCam() { const s = game.sim, c = game.cam; c.x = s.x + 8; c.y = s.y + 1; c.y0 = c.y; c.ppm = basePPM(); }
function basePPM() { return Math.min(G.h / 17, Math.max(G.w / 26, G.w / 12 * sat(G.h / G.w - .6))); }
function resize() { G.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2)); }
resize(); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));
resetCam();
function start() {
  Snd.unlock();
  if (game.mode === 'done') { game.sim = newSim(0); game.celebration = null; acc = 0; prev = null; FX.parts = []; resetCam(); }
  game.mode = 'play'; $('card').classList.add('hide'); $('hud').classList.add('on');
}
function press() { if (game.mode === 'play') simJump(game.sim); }
$('go').addEventListener('click', e => { e.stopPropagation(); start(); });
addEventListener('keydown', e => {
  if (e.code !== 'Space' && e.key !== ' ') return; e.preventDefault(); if (e.repeat) return;
  if (game.mode === 'play') press(); else if (game.mode === 'card' || (game.mode === 'done' && game.t > game.doneAt + 1)) start();
});
// a tap jumps on touch-down for instant response; audio is (re)unlocked on every release, key and click
addEventListener('pointerdown', e => { if (e.target.id === 'go') return; if (game.mode === 'play') { e.preventDefault(); press(); } }, { passive: false });
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(type, () => Snd.unlock(), true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) Snd.unlock(); });
addEventListener('touchmove', e => e.preventDefault(), { passive: false });
addEventListener('contextmenu', e => e.preventDefault());
function toast(txt, col, village = false) { const el = $('toast'); el.classList.toggle('village-toast', village); el.textContent = txt; el.style.color = col || '#fff7ec'; el.style.opacity = 1; game.toastT = 1.1; }
function villageToast(txt) { toast(txt, '#ffe08a', true); }
const LAND_TXT = { perfect: ['Perfect!', '#ffe08a'], smooth: ['Smooth', '#d8f7ff'], ok: ['', ''], rough: ['Rough landing!', '#ffb0a0'], crash: ['Ouch!', '#ff8a7a'], hop: ['', ''] };
function handleEvents(s) {
  for (const e of s.events) {
    if (e.k === 'jump') { Snd.jump(); puff(s, 8, .8, fxRng); }
    else if (e.k === 'land') {
      Snd.land(e.q, e.vn); puff(s, 6 + Math.min(20, e.vn * 1.5) | 0, 1 + e.vn / 10, fxRng);
      if (e.q === 'perfect') { sparkle(s, fxRng); Snd.whoosh(); game.slowT = .22; }
      if (e.q === 'rough' || e.q === 'crash') { Snd.thud(e.vn); game.shake = Math.max(game.shake || 0, e.q === 'crash' ? .35 : .2); }
      if (e.lost) { Snd.lose(); game.shake = .25 + e.lost * .12; }
      const [txt, col] = LAND_TXT[e.q]; if (txt) toast(e.lost ? `${txt}  −${e.lost} present${e.lost > 1 ? 's' : ''}` : txt, col);
    } else if (e.k === 'fall') { Snd.fall(); Snd.lose(); game.shake = .45; toast(e.lost ? `Into the creek!  −${e.lost} present${e.lost > 1 ? 's' : ''}` : 'Into the creek!', '#ff8a7a'); }
    else if (e.k === 'out') puff(s, 14, 1.2, fxRng);
    else if (e.k === 'catch') { const p = PICKUPS[e.i]; Snd.catch(); sparkle({ x: p.x, y: p.y - 1.2, vx: s.vx * .3 }, fxRng); toast(e.full ? 'Sled\'s full!' : '+1 present!', '#ffe08a'); if (!e.full) { game.popT = .35; game.popFrom = { x: p.x, y: p.y }; bumpHud(); } }
    else if (e.k === 'finish') { game.celebration = newCelebration(); Snd.cheer(); villageToast('Welcome to the village!'); }
  }
  s.events.length = 0;
}
function updateCam(dt) {
  const s = game.sim, c = game.cam, sp = Math.hypot(s.vx, s.vy), vw = G.w / c.ppm, vh = G.h / c.ppm;
  const ahead = Math.min(clamp(sp * .6, 4, 16), vw * .26) + vw * .14, gAhead = groundY(s.x + ahead + 6);
  let tx = s.x + ahead, ty = lerp(s.y, gAhead, .45) + vh * .12 + Math.max(0, s.y - groundY(s.x)) * .35;
  const zoom = 1 + sat(sp / TUNE.maxSpeed) * .28 + sat((s.y - groundY(s.x)) / 30) * .35;
  let ppm = basePPM() / zoom;
  if (game.celebration) {
    const square = s.stopped ? 1 : sstep(SLOPE.finish, SLOPE.finish + 18, s.x);
    const left = Math.min(s.x - 2, VILLAGE_TREE_X - 11), right = VILLAGE_TREE_X + 11;
    tx = lerp(tx, (left + right) / 2, square); ty = lerp(ty, groundY(VILLAGE_TREE_X) + 10, square);
    ppm = lerp(ppm, Math.min(G.w / (right - left + 3), G.h / 28, basePPM()), square);
  }
  c.x = damp(c.x, tx, 4, dt); c.y = damp(c.y, ty, s.grounded ? 3.5 : 2.2, dt);
  c.ppm = damp(c.ppm, ppm, game.celebration ? 3 : 1.6, dt);
  if (game.shake > 0) { game.shake -= dt; const k = game.shake * .5; c.x += (fxRng.next() - .5) * k; c.y += (fxRng.next() - .5) * k; }
}
function bumpHud() { const el = $('hud'); el.classList.add('bump'); clearTimeout(game.bumpTo); game.bumpTo = setTimeout(() => el.classList.remove('bump'), 160); }
function hud() {
  const s = game.sim, c = game.celebration, left = Math.max(0, Math.round(SLOPE.finish - s.x));
  const el = $('hud'); el.classList.toggle('village-hud', !!c);
  el.textContent = c?.giftsAt != null ? `Presents delivered ${c.delivered} / ${c.total}`
    : `Presents ${s.presents}   ·   ${left ? left + ' m to the village' : 'Village square'}`;
}
function celebrationCue(k, n) {
  if (k === 'light') { Snd.finish(); villageToast('Light the tree!'); }
  else if (k === 'gift') Snd.gift(n);
  else if (k === 'finale') {
    Snd.finale();
    villageToast(n >= TUNE.capacity ? 'Merry Christmas, everyone!' : n ? 'Merry Christmas!' : 'Welcome home!');
  }
}
let last = performance.now(), acc = 0, prev = null;
function frame_(now) {
  requestAnimationFrame(frame_);
  const t0 = performance.now(); let dt = Math.min(.1, (now - last) / 1000); last = now; game.t += dt;
  game.frames.push(dt * 1000); if (game.frames.length > 240) game.frames.shift();
  const s = game.sim;
  if (game.mode === 'play') {
    const slow = game.slowT > 0 ? .35 : 1; game.slowT = Math.max(0, (game.slowT || 0) - dt); game.popT = Math.max(0, (game.popT || 0) - dt);
    acc += dt * game.ff * slow; let n = 0;
    while (!s.stopped && acc >= DT && n < 12 * game.ff) { if (game.bot && botWants(s)) simJump(s); prev = [s.x, s.y, s.ang]; simStep(s); acc -= DT; n++; }
    if (s.stopped || n === 12 * game.ff) acc = 0;
    handleEvents(s);
    if (game.celebration) stepCelebration(game.celebration, s, dt, celebrationCue);
    stepFX(s, dt, fxRng); Snd.update(s, dt); hud();
    if (game.celebration?.done) finishCard();
  } else if (Snd.on) Snd.update(s, dt, game.mode !== 'card');
  if (game.toastT > 0 && (game.toastT -= dt) <= 0) $('toast').style.opacity = 0;
  // draw the sled between its last two sim steps, so a frame that ran 1 or 3 steps instead of 2 doesn't jerk it
  const real = [s.x, s.y, s.ang], a = game.mode === 'play' && prev && !s.stopped ? acc / DT : 1;
  if (a < 1) { s.x = lerp(prev[0], s.x, a); s.y = lerp(prev[1], s.y, a); s.ang = lerp(prev[2], s.ang, a); }
  updateCam(dt);
  drawScene(G, s, game.cam, game.t, game.celebration);
  [s.x, s.y, s.ang] = real;
  game.cpu.push(performance.now() - t0); if (game.cpu.length > 240) game.cpu.shift();
}
function finishCard() {
  const s = game.sim; game.mode = 'done'; game.doneAt = game.t;
  const n = game.celebration.delivered;
  $('card').querySelector('h1').textContent = n >= TUNE.capacity ? `A full sled! ${n} presents delivered` : n ? `${n} present${n > 1 ? 's' : ''} delivered` : 'No presents made it';
  $('goal').textContent = `Caught in the air: ${s.caught}   ·   Creek falls: ${s.falls}   ·   Perfect landings: ${s.landings.perfect}`;
  $('ctl').textContent = IS_TOUCH ? 'Tap anywhere to jump' : 'Space to jump';
  $('go').textContent = 'Ride again'; $('card').classList.remove('hide');
}
const pct = (a, q) => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return +b[Math.min(b.length - 1, Math.floor(q * b.length))].toFixed(2); };
window.stats = () => {
  const s = game.sim;
  return {
    mode: game.mode, x: +s.x.toFixed(1), speed: +Math.hypot(s.vx, s.vy).toFixed(1), grounded: s.grounded, presents: s.presents, caught: s.caught, falls: s.falls, landings: Object.assign({}, s.landings), jumps: s.jumps, finished: s.finished, stopped: s.stopped,
    delivered: game.celebration?.delivered || 0,
    perf: { fps: +(1000 / (pct(game.frames, .5) || 16.7)).toFixed(1), frameMs: { p50: pct(game.frames, .5), p95: pct(game.frames, .95) }, cpuMs: { p50: pct(game.cpu, .5), p95: pct(game.cpu, .95) }, drawCalls: G.calls, tris: G.tris, dpr: Math.min(devicePixelRatio || 1, 2), size: [G.w, G.h] },
  };
};
window.game = game;
requestAnimationFrame(frame_);
