// =====================================================================================
//  Main: the start card, the frame loop, the beat, events into sound and effects, the
//  film's 24 fps flicker, resize, and stats() for the tests and the PR.
// =====================================================================================
let G = makeGame(), MODE = 'card', SPEED = 1, PAUSED = false;
const CLEAR = hexRGB(PAL.snow);
const perfLog = { frames: [], cpu: [] };
let lastNow = 0, visT = 0, lastBeat = -1, filmAcc = 0, introShown = false;

function resize() {
  // device pixels, at most 2x and about 2.5 megapixels (the multisampled scene and the film pass cost per pixel)
  const W = window.innerWidth, H = window.innerHeight, dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.5e6 / (W * H))));
  glResize(W, H, dpr); layout(W, H); buildStatic();
  if (U.ring.open) { const p = U.ring.pad; closeRing(false); openRing(p); }
}
function start() {
  if (MODE !== 'card') return;
  Snd.unlock();
  MODE = 'play'; $('card').classList.add('hide'); $('next').classList.add('on');
  if (!introShown) { introShown = true; setTimeout(() => { if (MODE === 'play' && G.wave === 0) banner('Build your toys!', U.touch ? 'Tap a gold plus. Ten waves till midnight: keep the presents safe!' : 'Click a gold plus. Ten waves till midnight: keep the presents safe!', 4200); }, 600); }
}
// a fresh night, from the end card
function restart() {
  const keep = { canes: G.canes };
  G = makeGame(); closeRing(false); VFX.stars.length = 0; VFX.puffs.length = 0; VFX.notes.length = 0; VFX.canes.length = 0;
  payoffReset(); U.min = 0; U.treeLit = 0; endShown = false; giftsLast = PRESENTS; $('end').classList.remove('on'); $('next').classList.remove('gone');
  MODE = 'play'; banner('A new night!', 'The parade comes at 11 pm.', 2400);
  return keep;
}
// the wave banner, a title card that drops in for a moment
let bannerTimer = 0;
function banner(title, sub = '', ms = 2600) {
  $('banTitle').textContent = title; $('banSub').textContent = sub; const b = $('banner'); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('on'), ms);
}
const INTRO = { imp: ['Coal imps!', 'Fast little thieves. Pop them before the tree.'], brute: ['Snowman brutes!', 'Tough and slow. Pop one and it splits in three.'], goblin: ['Gift-bag goblins!', 'They grab two presents and sprint home.'] };
const clockText = m => { const mm = Math.min(59, Math.floor(m)); return m >= 60 ? '12:00 midnight' : `11:${String(mm).padStart(2, '0')} pm`; };
let endShown = false, endAt = 0, giftsLast = PRESENTS; const lastPop = [MAP.tree[0], MAP.tree[1]];
function hudStep(dt) {
  // the clock hands chase the night's time, so calling a wave early spins them forward
  const target = clockMinutes(G); U.min = target - U.min > 8 ? damp(U.min, target, 3, dt) : damp(U.min, target, 6, dt);
  U.hour = 11 + Math.floor(U.min / 60); U.bong = Math.max(0, (U.bong || 0) - dt * 4);
  const bo = bossOf(G); $('boss').classList.toggle('on', !!bo && !PAY.on); if (bo) $('bossFill').style.width = (100 * Math.max(0, bo.hp) / bo.max).toFixed(1) + '%';
  const home = presentsHome(G); $('gifts').textContent = home;
  if (home !== giftsLast) { const gp = $('giftsPill'); gp.classList.add('bump'); setTimeout(() => gp.classList.remove('bump'), 160); giftsLast = home; }
  $('giftsPill').classList.toggle('hurt', presentsInPile(G) < home || home < PRESENTS);
  $('waveTxt').textContent = G.wave === 0 ? 'Get ready!' : G.over ? 'Midnight!' : `Wave ${G.wave} of ${WAVES.length}`;
  $('clockTxt').textContent = clockText(G.over ? 60 : U.min);
  const nx = $('next'), ready = canCallNext(G), sub = $('nextSub');
  nx.classList.toggle('wait', !ready); nx.classList.toggle('gone', G.wave >= WAVES.length || G.over);
  if (ready) { const b = nextBonus(G); sub.textContent = b > 0 ? `${U.touch ? '' : 'Space · '}+${b} canes` : (U.touch ? 'send it now' : 'Space'); }
  else sub.textContent = 'on its way…';
  $('next').firstChild.textContent = G.wave === 0 ? 'First wave' : 'Next wave';
}
function showEnd(dock = '') {
  const n = presentsHome(G); endShown = true; endAt = performance.now();
  $('end').className = dock ? 'dock-' + dock : '';
  $('endTitle').textContent = n === PRESENTS ? 'Merry Christmas!' : n >= 4 ? 'Midnight!' : 'Phew, what a night!';
  $('endLine').innerHTML = n === PRESENTS ? `You saved <b>all ${PRESENTS}</b> presents!` : n === 0 ? `The thieves got every present. Try again?` : `You saved <b>${n}</b> of ${PRESENTS} presents`;
  const gift = document.querySelector('#giftsPill svg').outerHTML;
  $('endGifts').innerHTML = G.presents.map(p => p === 'lost' ? gift.replace('<svg', '<svg class="lost"') : gift).join('');
  $('end').classList.add('on'); MODE = 'end';
}
function handleEvents() {
  for (const e of G.ev) {
    switch (e.k) {
      case 'build': { const p = G.pads[e.pad]; Snd.sfx('build'); vfxPuff(p.x, p.y, 4, 7, 16); setTimeout(() => vfxStars(p.x, p.y, 40, 5, 90), 380); break; }
      case 'upgrade': { const p = G.pads[e.pad]; Snd.sfx('upgrade'); vfxStars(p.x, p.y, 60, 10, 140, 1.2); vfxPuff(p.x, p.y, 6, 5, 14); break; }
      case 'sell': { const p = G.pads[e.pad]; Snd.sfx('sell'); vfxPuff(p.x, p.y, 10, 8, 18); flyCane(p.x, p.y, 40); break; }
      case 'shoot': {
        const p = G.pads[e.pad], t = p.tower; if (!t) break;
        if (e.type === 'nut') Snd.sfx('walnut'); else if (e.type === 'gram') Snd.sfx('snow');
        else if (e.type === 'mint') { Snd.sfx('mint'); vfxPuff(p.x, p.y, 70, 3, 8); }
        else { Snd.sfx('bell', t.lv); vfxNotes(p.x, p.y, 100, 3); }
        break;
      }
      case 'hit': {
        const z = ENEMY[e.enemy].h * .55;
        if (e.kind === 'walnut') { Snd.sfx(e.enemy === 'brute' ? 'thud' : 'bonk'); vfxStars(e.x, e.y, z, 3, 100, .8); if (Math.random() < .5) Snd.sfx('squeak'); }
        else if (e.kind === 'snow') { Snd.sfx('splut'); vfxPuff(e.x, e.y, z, 2, 6); }
        break;
      }
      case 'boom': Snd.sfx('boom'); vfxStars(e.x, e.y, 10, 7, 160, 1.1); vfxPuff(e.x, e.y, 4, 7, 20); break;
      case 'pop': {
        lastPop[0] = e.x; lastPop[1] = e.y;
        const big = e.enemy === 'brute' ? 1.5 : e.enemy === 'ball' ? .7 : 1, z = ENEMY[e.enemy].h * .5;
        Snd.sfx('pop'); vfxStars(e.x, e.y, z, Math.round(7 * big), 150 * big, big); vfxPuff(e.x, e.y, z, Math.round(5 * big), 13 * big);
        G.fx.splats.push({ x: e.x, y: e.y, r: 30 * big, t: 0, seed: e.id, kind: e.enemy === 'brute' || e.enemy === 'ball' ? 'snow' : 'ink' }); flyCane(e.x, e.y, z); setTimeout(() => Snd.sfx('ding'), 600);
        if (e.enemy === 'brute') G.shake = Math.max(G.shake, .4);
        break;
      }
      case 'split': Snd.sfx('split'); vfxPuff(e.x, e.y, 30, 8, 20); break;
      case 'grab':
        Snd.sfx('yoink'); setTimeout(() => Snd.sfx('laugh'), 250); vfxPuff(e.x, e.y, 20, 5, 14);
        if (e.first) toast('A thief grabbed a present! Pop it before it gets away and the present comes back.', 3600);
        break;
      case 'drop': Snd.sfx('saved'); vfxStars(e.x, e.y, 40, 6, 120, 1); break;
      case 'home': Snd.sfx('ding'); { toScr(MAP.tree[0], MAP.tree[1]); } vfxStars(MAP.tree[0], MAP.tree[1] + 20, 20, 4, 80, .8); break;
      case 'escape': if (e.enemy === 'float') Snd.minor = false; if (e.n > 0) { Snd.sfx('wahwah'); toast(e.n > 1 ? `${e.n} presents gone!` : 'A present is gone!', 1600); } break;
      case 'next': Snd.sfx('next'); if (e.bonus > 0) toast(`Here they come! +${e.bonus}`); break;
      case 'wave': {
        Snd.sfx('chime', e.n);
        const fresh = e.fresh && e.fresh.length ? INTRO[e.fresh[0]] : null;
        if (e.n === WAVES.length) banner('Last wave!', 'Hold on till midnight!', 3000);
        else if (fresh) banner(fresh[0], `Wave ${e.n} · ${fresh[1]}`, 3600);
        else banner(`Wave ${e.n}`, clockText(6 * (e.n - 1)), 2000);
        break;
      }
      case 'midnight': setTimeout(() => { if (G.over && !PAY.on && !endShown) payoffStart(lastPop[0], lastPop[1]); }, 350); break;
      case 'boss': Snd.sfx('boss'); Snd.minor = true; banner('The Krampus float!', 'Huge and slow, and it coughs up imps. Stop it before midnight!', 3800); break;
      case 'spit': Snd.sfx('spit'); vfxPuff(e.x, e.y, 120, 4, 14); break;
      case 'bossdown': Snd.sfx('bossdown'); Snd.minor = false; vfxStars(e.x, e.y, 120, 22, 260, 1.6); vfxPuff(e.x, e.y, 100, 12, 30); toast('The float is down!', 1800); break;
    }
  }
  G.ev.length = 0;
}
function flyCane(x, y, z) {
  toScr(x, y); const r = $('hud').getBoundingClientRect();
  VFX.canes.push({ x: SX, y: SY - z * LAY.s, tx: r.left + 22, ty: r.top + r.height / 2, t: 0, T: .65 });
}
function frame(now) {
  requestAnimationFrame(frame);
  const c0 = performance.now();
  const dt = Math.min(Math.max((now - (lastNow || now)) / 1000, 0), 1 / 20);
  if (lastNow) { perfLog.frames.push(now - lastNow); if (perfLog.frames.length > 120) perfLog.frames.shift(); }
  lastNow = now;
  if (PAUSED) return;
  visT += dt;
  // the beat: from the band when it plays, from our own clock before it does
  const h = Snd.heard(); let bn, ph;
  if (h) { bn = h[0]; ph = h[1]; } else { const b = visT / BEAT; bn = Math.floor(b); ph = b - bn; }
  const crossed = bn !== lastBeat; lastBeat = bn;
  beatSet(visT, ph, bn);
  if (MODE === 'play' || MODE === 'end' || MODE === 'payoff') { step(G, dt * SPEED, crossed); handleEvents(); hudStep(dt); payoffStep(dt); }
  vfxStep(dt); U.ringT += dt;
  if (U.ring.open) { // live prices: an option lights up the moment you can afford it
    for (const o of U.ring.opts) { const en = o.kind === 'build' ? G.canes >= o.cost : o.kind === 'up' ? (G.pads[U.ring.pad].tower?.lv === 0 && G.canes >= o.cost) : true;
      if (en !== o.enabled) { o.enabled = en; const b = document.querySelector(`.opt[data-key="${o.key}"]`); if (b) b.classList.toggle('off', !en); } }
  }
  canesShown(G.canes);
  // the film: a new grain, flicker and weave 24 times a second
  filmAcc += dt; const F = R.film;
  if (filmAcc >= 1 / 24) { filmAcc %= 1 / 24; F.frame++; F.flick = 1 + (Math.random() - .5) * .07; if (Math.random() < .3) { F.weaveX = (Math.random() - .5) * 1.2; F.weaveY = (Math.random() - .5) * 1.6; } }
  F.shakeX = (Math.random() - .5) * G.shake * 14; F.shakeY = (Math.random() - .5) * G.shake * 10;
  Snd.schedule();
  drawScene(G, U); glFrame(CLEAR);
  if (DEV && window.__afterFrame) window.__afterFrame();   // the trailer recorder copies the frame here (dev only)
  perfLog.cpu.push(performance.now() - c0); if (perfLog.cpu.length > 120) perfLog.cpu.shift();
  if (PERF_HUD) { const s = stats().perf; $('perf').textContent = `${s.fps} fps  p95 ${s.frameMs.p95} ms  cpu ${s.cpuMs.p50}/${s.cpuMs.p95} ms\n${s.drawCalls} draws  ${s.tris} tris  ${s.canvas.join('x')} @${s.dpr}`; }
}
let PERF_HUD = false;
const pct = (a, p) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2); };
function stats() {
  const fr = perfLog.frames, avg = fr.length ? fr.reduce((a, b) => a + b, 0) / fr.length : 0;
  return {
    mode: MODE, orient: LAY.portrait ? 'portrait' : 'landscape', scale: +LAY.s.toFixed(3), canes: G.canes, kills: G.kills, wave: G.wave, clock: +clockMinutes(G).toFixed(2), over: G.over, presents: G.presents.slice(), home: presentsHome(G), lost: G.lost, saves: G.saves, grabs: G.grabs, canNext: canCallNext(G), enemies: G.enemies.length, kinds: G.enemies.reduce((m, e) => (m[e.kind] = (m[e.kind] || 0) + 1, m), {}), shots: G.shots.length,
    towers: G.pads.filter(p => p.tower).map(p => ({ pad: p.i, type: p.tower.type, lv: p.tower.lv })),
    pads: G.pads.map(p => { toScr(p.x, p.y); return { i: p.i, x: +SX.toFixed(1), y: +SY.toFixed(1), tower: p.tower ? p.tower.type : null }; }),
    ring: { open: U.ring.open, pad: U.ring.pad, opts: U.ring.opts.map(o => ({ key: o.key, kind: o.kind, type: o.type, x: +o.x.toFixed(1), y: +o.y.toFixed(1), enabled: o.enabled, cost: o.cost })) },
    audio: Snd.state(), played: Object.assign({}, Snd.played), beat: ANIM.n,
    perf: { fps: avg ? +(1000 / avg).toFixed(1) : 0, frameMs: { p50: pct(fr, .5), p95: pct(fr, .95) }, cpuMs: { p50: pct(perfLog.cpu, .5), p95: pct(perfLog.cpu, .95) },
      drawCalls: R.draws, tris: R.tris, verts: R.verts, canvas: [R.pw, R.ph], dpr: R.dpr },
  };
}
window.stats = stats;
function boot() {
  const cv = $('gl');
  if (!glInit(cv)) { const f = $('fatal'); f.style.display = 'block'; f.textContent = 'This game needs WebGL2. Try a recent Safari, Chrome, Edge or Firefox.'; return; }
  setupInput();
  if (U.touch) { $('ctl').innerHTML = '<b>Tap</b> a pad to build · <b>tap</b> a tower to upgrade or sell<br><b>Next wave</b> sends them early'; $('go').textContent = 'Tap to start'; $('nextSub').textContent = 'send it early'; }
  resize(); window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { PAUSED = document.hidden; lastNow = 0; });
  if (DEV && typeof devBoot === 'function') devBoot();
  requestAnimationFrame(frame);
}
