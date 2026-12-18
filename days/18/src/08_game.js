// =====================================================================================
//  The game: modes (card -> play -> done -> play ... and the streets sheet; the finale, the bell at
//  midnight, after the last street), the fixed 1/60 s simulation fed by keys or touch pads, the world's
//  events turned into sound and sparkle, restart, saved progress (best time and stars per street),
//  the HTML HUD, and stats() for tests and perf.
// =====================================================================================
const PERF = { last: 0, acc: 0, frames: 0, fps: 60, ms: 16.7, cpu: 0, worst: 0, worstAcc: 0 };
const G = {
  mode: 'card', t: 0, W: null, acc: 0, q: [], flash: 0, aur: 0.15, snow: 60, lit: 0, fin: null, prevMode: 'play', tipT: 0,
  vis: { santa: { squash: 0, flash: 0, gone: false }, lit: [], arrowT: 0, ring: 0, bellSwing: 0, bellPhase: 0 },
};
function later(dt, fn, tag) { G.q.push({ at: G.t + dt, fn, tag }); }
function runLater() { if (!G.q.length) return; const due = G.q.filter(e => e.at <= G.t); G.q = G.q.filter(e => e.at > G.t); for (const e of due) e.fn(); }

// ---- progress, kept between visits: the best time and stars for each street, whether the finale was seen, the last street
const SAVE_KEY = 'advent26-day18';
const P = { best: STREETS.map(() => null), stars: STREETS.map(() => 0), fin: false, last: 0 };
function loadProgress() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    if (Array.isArray(d.best)) d.best.forEach((v, i) => { if (i < STREETS.length && v > 0) P.best[i] = +v; });
    if (Array.isArray(d.stars)) d.stars.forEach((v, i) => { if (i < STREETS.length) P.stars[i] = clamp(v | 0, 0, 3); });
    P.fin = !!d.fin; P.last = clamp(d.last | 0, 0, STREETS.length - 1);
    AU.musicOn = localStorage.getItem('advent26-day18-music') !== '0';
  } catch (e) {}
}
function saveProgress() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(P)); } catch (e) {} }
const doneCount = () => P.best.filter(v => v != null).length;
const totalStars = () => P.stars.reduce((a, b) => a + b, 0);
// you can skip one street, but not two in a row
const isOpen = i => i < 2 || P.best[i - 1] != null || P.best[i - 2] != null;
const firstToPlay = () => { const i = P.best.findIndex((v, k) => v == null && isOpen(k)); return i < 0 ? P.last : i; };

function setMode(m) { G.mode = m; document.body.className = m + (IN.touch ? ' touch' : ''); }
function startGame() {
  if (G.mode !== 'card') return;
  audioUnlock(); windOn(); musicStart();
  $('card').classList.add('hide');
  goStreet(firstToPlay());
}
// load street i: build it, paint its houses, Santa at the start
function goStreet(i) {
  G.W = makeWorld(i); P.last = i; saveProgress();
  paintStreetArt(G.W); uploadAtlas();
  G.vis.lit = G.W.houses.map(() => 0); G.vis.santa = { squash: 0, flash: 0, gone: false }; G.vis.arrowT = 0; G.vis.ring = 0; G.vis.bellSwing = 0;
  G.fin = null; G.acc = 0; G.q = G.q.filter(e => e.tag === 'keep'); G.lit = 0;
  PARTS.length = 0; POPS.length = 0;
  setMode('play'); IN.dir = 0; IN.jump = false;
  $('res').classList.add('hide'); $('lv').classList.add('hide');
  camUpdate(0, true); CAM.lx = 34;
  // the street's tip every time it loads, then each hint just before Santa reaches the thing it explains
  G.tipNext = null; showTip(STREETS[i].tip || null);
  G.hints = (STREETS[i].hints || []).map(h => ({ x: hintSpot(G.W, h.near, h.n), text: h.text })).filter(h => h.x != null);
  HUD.cache = {};
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
function doRestart() { if (G.mode !== 'play' && G.mode !== 'done') return; sfx('respawn', 0.1); goStreet(G.W.i); }

// ---- the world's events: sound, sparkle, squash
const SNOWC = [C.snow, WHITE, C.snowS];
function handleEvents() {
  const W = G.W, P = W.p, V = G.vis;
  for (const e of W.ev) {
    switch (e.k) {
      case 'jump': sfx('jump', 0.05); poof(e.x, e.y - 1, 3, tint(0.95, 0.97, 1, 0.8), 2); break;
      case 'land': {
        const v = sat((e.v - 80) / 220);
        if (e.on === 'chimney') sfx('knock', 0.05); else if (e.on !== 'awning') sfx('land', 0.05, v);
        if (v > 0.35) V.santa.squash = 0.1;
        if (e.on !== 'awning') burst(e.x, e.y - 1, 3 + Math.round(v * 6), e.on === 'ice' ? [C.iceL, WHITE] : SNOWC, 30 + v * 30, 20, 160, 0.4);
        break;
      }
      case 'bounce': sfx('bounce', 0.05, e.big); e.l.wob = 0.35; poof(e.x, e.y, 4, tint(0.95, 0.97, 1, 0.8), 2); if (e.big) sparkles(e.x, e.y - 4, 5, [C.gold, WHITE], 22, 0.4); break;
      case 'bonk': sfx('bonk', 0.15); break;
      case 'smokeIn': sfx('smoke', 0.4); break;
      case 'shake': sfx('shake', 0.2); break;
      case 'crumble': { sfx('crumble', 0.1); const l = e.l; for (let x = 2; x < l.w; x += 3) part({ x: l.x + x, y: l.y + vr(1, 5), vx: vr(-10, 10), vy: vr(-10, 20), g: 260, life: vr(0.5, 0.9), c: SNOWC[x % 3], s: Math.random() < 0.5 ? 2 : 1 }); break; }
      case 'cornice': if (Math.abs(e.l.x - P.x) < R.Vw) poof(e.l.x + e.l.w / 2, e.l.y + 2, 5, tint(0.95, 0.97, 1, 0.7), 2); break;
      case 'iceshake': sfx('iceshake', 0.1); break;
      case 'icefall': sfx('icefall', 0.1); break;
      case 'icebreak': sfx('icebreak', 0.05); for (let k = 0; k < 6; k++) part({ x: e.i.x, y: e.i.y + 12, vx: vr(-40, 40), vy: vr(-60, -10), g: 300, life: vr(0.3, 0.6), c: k % 2 ? C.iceL : C.ice, s: 1 }); break;
      case 'deliver': {
        const c = e.c, x = c.x + 7;
        sfx('deliver', 0, e.n - 1);
        part({ k: 'gift', x: x, y: c.y - 12, x0: P.x + PW / 2 - P.face * 4, y0: P.y + 4, x1: x, y1: c.y + 1, life: 0.38, gk: c.k % 4 });
        later(0.36, () => { sparkles(x, c.y - 2, 12, [C.star, C.starL, WHITE], 30, 0.7); for (let k = 0; k < 4; k++) part({ k: 'smoke', x: x + vr(-3, 3), y: c.y - 2 - k * 3, vx: vr(-4, 4), vy: vr(-22, -12), life: vr(1.2, 2), c: tint(1, 0.92, 0.75, 0.9), s: 2 }); }, 'keep');
        pop(`${e.n}/${W.gifts}`, x, c.y - 22, tint(1, 0.9, 0.5), 1, 1.3);
        V.santa.flash = 0.15;
        if (e.all) { sfx('allDone', 0.1); showTip(W.goal && W.goal.kind === 'bell' ? 'Every present delivered! Now up the church tower to the bell.' : 'Every present delivered! On to the star at the end of the street.', 'good'); }
        break;
      }
      case 'cp': sfx('cp', 0.1); sparkles(e.c.x, e.c.y - 12, 8, [C.gold, WHITE], 20, 0.5); break;
      case 'die':
        if (e.why === 'icicle') { sfx('hit', 0.1); sparkles(e.x, e.y - 18, 6, [C.starL, WHITE], 18, 0.5); V.santa.gone = false; later(0.35, () => { V.santa.gone = true; poof(e.x, e.y - 8, 7, tint(0.95, 0.97, 1, 0.85), 3); }); }
        else { sfx('fall', 0.1); V.santa.gone = true; poof(e.x, Y_STREET - 2, 9, tint(0.95, 0.97, 1, 0.9), 4); burst(e.x, Y_STREET - 2, 10, SNOWC, 40, 50, 200, 0.6); }
        break;
      case 'respawn': {
        V.santa.gone = false; V.santa.flash = 0.4; sfx('respawn', 0.1);
        const p = W.p; sparkles(p.x + PW / 2, p.y + 8, 10, [C.starL, WHITE, C.gold], 26, 0.6);
        break;
      }
      case 'missed':
        sfx('missed', 0.3); V.arrowT = 4;
        showTip(`${e.n} ${e.n === 1 ? 'present is' : 'presents are'} still waiting. Follow the arrows back!`, 'warn');
        break;
      case 'goal': winSequence(); break;
    }
  }
  W.ev.length = 0;
}

// ---- a street done: Santa cheers, the bells ring, the results card
function winSequence() {
  const W = G.W, i = W.i, time = W.time, gold = STREETS[i].gold;
  setMode('done'); showTip(null); G.tipNext = null;
  const st = starsFor(time, gold), was = P.best[i], newBest = was == null || time < was;
  if (newBest) P.best[i] = +time.toFixed(2);
  P.stars[i] = Math.max(P.stars[i], st); saveProgress();
  if (W.goal.kind === 'bell') { beginFinale(st, time, newBest, was); return; }
  sfx('win', 0.2); G.flash = 0.25;
  const Gl = W.goal; sparkles(Gl.x + Gl.w / 2, Gl.y - 22, 26, [C.star, C.starL, WHITE], 50, 1);
  pop('HO HO HO!', Gl.x + Gl.w / 2, Gl.y - 44, tint(1, 0.9, 0.5), 1, 1.8);
  later(1.3, () => showDone(st, time, newBest, was));
}
function showDone(st, time, newBest, was) {
  const i = G.W.i, s = STREETS[i];
  $('resD').textContent = `Street ${i + 1} · ${s.name}`;
  $('resT').textContent = st === 3 ? 'Speedy Santa!' : 'Delivered!';
  $('resS').innerHTML = [0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">★</i>`).join('');
  $('resM').innerHTML = `<b>${fmtTime(time)}</b> · ★★★ in ${fmtTime(s.gold).replace(/\.0$/, '')}`;
  $('resB').innerHTML = was != null ? `Best ${fmtTime(P.best[i])}` + (newBest ? '<span class="nb">New best!</span>' : '') : '';
  $('resH').textContent = st === 3 ? 'Every chimney and not a second wasted.' : st === 2 ? `Under ${fmtTime(s.gold)} for three stars.` : `Under ${fmtTime(silverOf(s.gold))} for two stars, ${fmtTime(s.gold)} for three.`;
  const n = nextStreet();
  $('resNext').innerHTML = n == null ? 'Streets<kbd>Enter</kbd>' : 'Next<kbd>Enter</kbd>';
  $('resRetry').style.display = '';
  $('res').classList.remove('hide');
}
function nextStreet() {
  const n = STREETS.length, i = G.W.i;
  for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (P.best[j] == null && isOpen(j)) return j; }
  return i + 1 < n ? i + 1 : null;
}
function primary() {
  if (G.mode === 'done' && !$('res').classList.contains('hide')) { const n = nextStreet(); if (n == null) openStreets(); else goStreet(n); }
  else if (G.mode === 'fin' && G.fin && G.fin.ready) openStreets();
}

// ---- the finale: Santa rings the bell at midnight, twelve strikes; with each the town lights up, the aurora blazes
function beginFinale(st, time, newBest, was) {
  const W = G.W; setMode('fin'); P.fin = true; saveProgress();
  G.fin = { t0: G.t, ready: false, rise: 0 };
  G.vis.ring = 1; sfx('win', 0.2);
  for (let k = 0; k < 12; k++) later(0.8 + k * 0.62, () => {
    sfx('bell', 0, k); G.vis.bellSwing = 0.5; G.vis.bellPhase = 0;
    G.lit = (k + 1) / 12; G.flash = 0.12; G.fin.rise = Math.min(60, (k + 1) * 6);
    const ch = W.church; sparkles(ch.bellX, ch.bellY + 8, 8, [C.gold, WHITE], 30, 0.6);
  });
  later(0.8 + 12 * 0.62, () => { sfx('finale', 0); G.flash = 0.4; G.snow = 130; G.vis.ring = 0; pop('MERRY CHRISTMAS!', W.church.tx + 28, W.church.top - 40, tint(1, 0.9, 0.5), 2, 3); });
  later(0.8 + 12 * 0.62 + 1.6, () => {
    G.fin.ready = true; placeHtml();
    $('resD').textContent = 'Midnight';
    $('resT').textContent = 'Merry Christmas!';
    const ts = totalStars(), all = STREETS.length * 3;
    $('resS').innerHTML = [0, 1, 2].map(k => `<i class="${ts >= [1, 12, all][k] ? 'on' : ''}">★</i>`).join('');
    const tot = P.best.every(v => v != null) ? P.best.reduce((a, b) => a + b, 0) : null;
    $('resM').innerHTML = `All 24 presents delivered.<br><b>${ts}</b> of ${all} stars` + (tot != null ? ` · ${fmtTime(tot)} in all` : '');
    $('resB').innerHTML = `Midnight Bell in ${fmtTime(time)}` + (newBest && was != null ? '<span class="nb">New best!</span>' : '');
    $('resH').textContent = ts >= all ? 'Three stars on every street. The reindeer are impressed.' : 'For a Christmas miracle, get three stars on every street.';
    $('resNext').innerHTML = 'Streets<kbd>Enter</kbd>'; $('resRetry').style.display = 'none';
    $('res').classList.remove('hide');
  });
  void st;
}
// ---- the streets sheet
function openStreets() {
  if (G.mode === 'card') return;
  G.prevMode = G.mode === 'streets' ? G.prevMode : G.mode;
  const grid = $('lvGrid'); grid.innerHTML = '';
  STREETS.forEach((s, i) => {
    const b = document.createElement('button'), open = isOpen(i), st = P.stars[i];
    b.className = 'tag' + (P.best[i] != null ? ' done' : '') + (G.W && i === G.W.i ? ' cur' : '') + (open ? '' : ' lock');
    b.innerHTML = `<span class="no">${i + 1}</span><span class="nm">${s.name}</span><span class="st">${[0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">★</i>`).join('')}</span><span class="tm">${P.best[i] != null ? fmtTime(P.best[i]) : '&nbsp;'}</span>`;
    if (open) b.addEventListener('click', () => { sfx('click'); goStreet(i); });
    grid.appendChild(b);
  });
  const presents = P.best.reduce((a, v, i) => a + (v != null ? makeCount(i) : 0), 0);
  $('lvTot').innerHTML = `<b>${presents}</b> of 24 presents · <b>${totalStars()}</b> of ${STREETS.length * 3} ★`;
  $('lv').classList.remove('hide'); setMode('streets');
}
const GIFTS_PER = STREETS.map((s, i) => build(i).gifts);
const makeCount = i => GIFTS_PER[i];
function closeStreets() { if (G.mode !== 'streets') return; $('lv').classList.add('hide'); setMode(G.prevMode === 'fin' ? 'fin' : G.prevMode === 'done' ? 'done' : 'play'); }

// ---- the tip line
// {jump} and {run} become the keys or the touch pads
const tipKeys = t => t.replace(/\{jump\}/g, IN.touch ? '\u25B2' : 'Space').replace(/\{run\}/g, IN.touch ? '\u25C0 \u25B6' : 'the arrows or A/D');
function showTip(text, kind = '') {
  const tip = $('tip');
  if (!text) { tip.classList.add('hide'); G.tipT = 0; return; }
  $('tipT').textContent = tipKeys(text); tip.className = kind; G.tipT = kind === 'warn' ? 4 : 7; G.tipAge = 0;
}
// a hint waits until the tip line has shown its last message for a few seconds
function hintCheck(dt) {
  G.tipAge = (G.tipAge || 0) + dt;
  const W = G.W;
  if (G.mode === 'play' && W && G.hints) for (const h of G.hints) if (!h.done && W.p.x + PW >= h.x - 60) { h.done = true; G.tipNext = h.text; }
  if (G.tipNext && (G.tipT <= 0 || G.tipAge >= 2.5)) { showTip(G.tipNext); G.tipNext = null; }
}

// ---- input: arrows / A,D run, Space / Up / W / Z jump; R restart, L streets, M music, Enter next. Touch: three pads.
const IN = { touch: false, keys: {}, pads: { L: new Set(), R: new Set(), J: new Set() }, dir: 0, jump: false };
const KEY_L = ['ArrowLeft', 'KeyA'], KEY_R = ['ArrowRight', 'KeyD'], KEY_J = ['Space', 'ArrowUp', 'KeyW', 'KeyZ', 'KeyK', 'KeyX'];
function readInput() {
  const k = IN.keys, any = a => a.some(c => k[c]);
  const l = any(KEY_L) || IN.pads.L.size > 0, r = any(KEY_R) || IN.pads.R.size > 0;
  IN.dir = (r ? 1 : 0) - (l ? 1 : 0); IN.jump = any(KEY_J) || IN.pads.J.size > 0;
}
function initInput() {
  IN.touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  const setTouch = on => { if (IN.touch === on && document.body.classList.contains('touch') === on) return; IN.touch = on; document.body.classList.toggle('touch', on); controlsText(); resize(); layout(); };
  document.body.classList.toggle('touch', IN.touch); controlsText();
  window.addEventListener('pointerdown', e => {
    audioUnlock();
    if (e.pointerType === 'touch' && !IN.touch) setTouch(true);
    else if (e.pointerType === 'mouse' && IN.touch) setTouch(false);
  }, { passive: true, capture: true });
  // the pads: a finger can slide from one run pad to the other
  for (const [id, k] of [['pL', 'L'], ['pR', 'R'], ['pJ', 'J']]) {
    const el = $(id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.releasePointerCapture(e.pointerId); } catch (er) {} IN.pads[k].add(e.pointerId); el.classList.add('on'); });
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'touch' && e.buttons && k !== 'J') { IN.pads[k].add(e.pointerId); el.classList.add('on'); } });
    const off = e => { IN.pads[k].delete(e.pointerId); if (!IN.pads[k].size) el.classList.remove('on'); };
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, off);
  }
  $('go').addEventListener('click', startGame);
  $('resNext').addEventListener('click', () => primary());
  $('resRetry').addEventListener('click', () => { if (G.mode === 'fin') return; doRestart(); });
  $('bReset').addEventListener('click', doRestart);
  $('bLevels').addEventListener('click', () => { sfx('click'); openStreets(); });
  $('bSound').addEventListener('click', () => { musicToggle(!AU.musicOn); soundBtn(); });
  $('lvClose').addEventListener('click', closeStreets);
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, c = e.code;
    if (G.mode === 'card') { if (k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) startGame(); } return; }
    if (G.mode === 'streets') { if (k === 'Escape' || c === 'KeyL') { e.preventDefault(); closeStreets(); } return; }
    if (KEY_L.includes(c) || KEY_R.includes(c) || KEY_J.includes(c)) { e.preventDefault(); IN.keys[c] = true; }
    if (k === 'Enter') { e.preventDefault(); if (!e.repeat) primary(); return; }
    if (k === ' ' && (G.mode === 'done' || G.mode === 'fin')) { if (!e.repeat) primary(); return; }
    if (e.repeat) return;
    if (c === 'KeyR') { e.preventDefault(); doRestart(); }
    else if (c === 'KeyL' || k === 'Escape') { e.preventDefault(); openStreets(); }
    else if (c === 'KeyM') { e.preventDefault(); musicToggle(!AU.musicOn); soundBtn(); }
  });
  window.addEventListener('keyup', e => { IN.keys[e.code] = false; });
  window.addEventListener('blur', () => { IN.keys = {}; for (const s of Object.values(IN.pads)) s.clear(); document.querySelectorAll('#pad div').forEach(d => d.classList.remove('on')); });
  document.addEventListener('gesturestart', e => e.preventDefault());
  soundBtn();
}
function soundBtn() { $('bSound').classList.toggle('off', !AU.musicOn); }
function controlsText() {
  $('ctl').innerHTML = IN.touch
    ? '<b>&#9664; &#9654;</b> run · <b>&#9650;</b> jump (hold it for a higher jump)'
    : '<span class="keys">&larr;</span> <span class="keys">&rarr;</span> or <b>A D</b> run · <span class="keys">Space</span> or <span class="keys">&uarr;</span> jump (hold for higher) · <span class="keys">R</span> restart';
  const cont = doneCount() > 0;
  $('go').innerHTML = (cont ? `Continue · street ${firstToPlay() + 1}` : IN.touch ? 'Tap to start' : 'Click to start') + '<kbd>Enter</kbd>';
}

// ---- HUD
const HUD = { cache: {} };
const setTxt = (id, v) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; $(id).textContent = v; } };
function bump(id) { const p = $(id); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
function hudUpdate() {
  const W = G.W; if (G.mode === 'card' || !W) return;
  setTxt('lvN', `${W.i + 1}/${STREETS.length}`); setTxt('lvT', W.name);
  const gv = `${W.delivered}/${W.gifts}`; if (HUD.cache.giftV !== gv && HUD.cache.giftV != null) bump('giftP'); setTxt('giftV', gv);
  $('giftP').classList.toggle('all', W.delivered === W.gifts);
  setTxt('timeV', fmtTime(W.time)); setTxt('goldV', fmtTime(STREETS[W.i].gold).replace(/\.0$/, ''));
  const over = W.time > STREETS[W.i].gold; if (HUD.cache.over !== over) { HUD.cache.over = over; $('timeP').classList.toggle('over', over); }
}

// ---- the frame: fixed 1/60 s steps for the world, everything else on the frame's own time
let stepCount = 0;
function frame(nowMs) {
  requestAnimationFrame(frame);
  const raw = PERF.last ? (nowMs - PERF.last) / 1000 : 1 / 60; PERF.last = nowMs;
  PERF.acc += raw; PERF.frames++; PERF.worstAcc = Math.max(PERF.worstAcc, raw);
  if (PERF.acc >= 0.5) { PERF.fps = Math.round(PERF.frames / PERF.acc); PERF.ms = +(PERF.acc / PERF.frames * 1000).toFixed(1); PERF.worst = +(PERF.worstAcc * 1000).toFixed(1); PERF.acc = 0; PERF.frames = 0; PERF.worstAcc = 0; }
  if (document.hidden) return;
  const t0 = performance.now(), dt = Math.min(raw, 0.1);
  G.t += dt;
  musicPump();
  const W = G.W;
  if (W && (G.mode === 'play' || G.mode === 'done' || G.mode === 'fin')) {
    readInput();
    G.acc = Math.min(G.acc + dt, 0.25);
    while (G.acc >= DT) {
      G.acc -= DT;
      const inp = DEV && G.bot ? devInput() : (G.mode === 'play' ? { dir: IN.dir, jump: IN.jump } : { dir: 0, jump: false });
      stepWorld(W, inp); stepCount++;
      if (W.ev.length) handleEvents();
      // footsteps and skids
      const p = W.p;
      if (p.grounded && Math.abs(p.vx) > 20 && !W.won) { const k = Math.floor(p.run / 9); if (k !== G.stepK) { G.stepK = k; sfx('step', 0.05, k & 1); if (k % 2 === 0) part({ x: p.x + PW / 2 - p.face * 3, y: p.y + PH - 1, vx: -p.vx * 0.15, vy: vr(-14, -6), g: 120, life: 0.3, c: p.gk && p.gk.type === 'ice' ? C.iceL : C.snow }); } }
      if (p.skid) { sfx('skid', 0.2); if (Math.random() < 0.4) part({ k: 'spark', x: p.x + PW / 2 + p.face * 3, y: p.y + PH - 1, vx: p.vx * 0.3 + vr(-10, 10), vy: vr(-20, -5), g: 80, life: 0.25, c: C.iceL, add: true }); }
      if (p.smoke && Math.random() < 0.25) part({ k: 'twinkle', x: p.x + vr(0, PW), y: p.y + PH, vx: vr(-6, 6), vy: 20, life: 0.4, c: col('#ffffff', 0.7), add: true, s: 1 });
    }
    // chimney smoke puffs (the columns you can ride) and wisps from delivered chimneys
    for (const s of W.smoke) if (onScreen(s.x - 10, s.x + s.w + 10)) for (let k = 0; k < 2; k++) if (Math.random() < dt * 22) part({ k: 'smoke', x: s.c.x + 7 + vr(-4, 4), y: s.c.y - 1, vx: vr(-9, 9), vy: -vr(40, 52), drag: 0.15, life: s.h / 44, c: tint(0.84, 0.86, 0.96, 0.85), s: 2 + (k ? 1 : 0) });
    for (const c of W.chim) if (c.done && !c.smoke && onScreen(c.x, c.x + 14) && Math.random() < dt * 2.5) part({ k: 'smoke', x: c.x + 7 + vr(-2, 2), y: c.y - 1, vx: vr(2, 7), vy: vr(-16, -10), life: vr(1.4, 2.2), c: tint(0.9, 0.88, 0.95, 0.55), s: 2 });
  }
  runLater();
  // the look of things: squash and flash, windows warming up, swinging awnings and the bell
  const V = G.vis;
  V.santa.squash = Math.max(0, V.santa.squash - dt); V.santa.flash = Math.max(0, V.santa.flash - dt * 2); V.arrowT = Math.max(0, V.arrowT - dt);
  if (W) {
    W.houses.forEach((h, k) => { const want = G.mode === 'fin' ? 1 : h.lit > 0 ? 1 : 0; V.lit[k] = damp(V.lit[k] || 0, want, want > V.lit[k] ? 3 : 8, dt); });
    for (const l of W.led) if (l.wob > 0) l.wob = Math.max(0, l.wob - dt);
  }
  V.bellPhase += dt * 9; V.bellSwing = Math.max(0, V.bellSwing - dt * 0.6);
  if (G.tipT > 0) { G.tipT -= dt; if (G.tipT <= 0) showTip(null); }
  hintCheck(dt);
  const [cdx, cdy] = camUpdate(dt) || [0, 0];
  updateParts(dt);
  updateSnow(dt, G.snow, 0.15, cdx, cdy);
  const done = doneCount() / STREETS.length;
  G.aur = damp(G.aur, G.fin ? 1 : 0.15 + 0.5 * done, 1.5, dt);
  G.flash = Math.max(0, G.flash - dt * 1.6);
  drawScene();
  const street = (W ? Y_STREET : 300) - CAM.y;
  const hor = Math.round(Math.min(street - 46, R.Vh * 0.82));
  renderFrame({ t: G.t, hor, street, cam: CAM.x, dim: 1, warm: 0.12 + 0.25 * G.aur, aur: G.aur, lit: G.fin ? G.lit : 0.25 * done, moon: LAY.moon, lights: sceneLights(),
    amb: [0.6, 0.66, 0.9], samb: G.fin ? [lerp(0.78, 0.95, G.lit), lerp(0.8, 0.9, G.lit), lerp(1, 0.9, G.lit)] : [0.78, 0.8, 1], flash: G.flash * 0.7, tint: [1, 1, 1] });
  hudUpdate();
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}

window.stats = () => {
  const W = G.W, p = W ? W.p : null;
  return {
    mode: G.mode, street: W ? W.i : -1, name: W ? W.name : '', time: W ? +W.time.toFixed(2) : 0, delivered: W ? W.delivered : 0, gifts: W ? W.gifts : 0, won: W ? W.won : false, falls: W ? W.falls : 0,
    santa: p ? { x: +p.x.toFixed(1), y: +(p.y + PH).toFixed(1), vx: +p.vx.toFixed(1), grounded: p.grounded, dead: p.dead > 0 } : null,
    santaCss: p ? toCss(sx(p.x + PW / 2), sy(p.y + PH / 2)).map(Math.round) : null,
    cam: [CAM.x, CAM.y], best: P.best.slice(), stars: P.stars.slice(), done: doneCount(), totalStars: totalStars(), fin: P.fin, steps: stepCount,
    layout: { portrait: LAY.portrait, Vw: R.Vw, Vh: R.Vh, dps: R.dps, px: +R.px.toFixed(3), base: LAY.base }, audio: audioState(), route: routeState(), music: AU.musicOn, touch: IN.touch,
    perf: { fps: PERF.fps, frameMs: PERF.ms, worstMs: PERF.worst, cpuMs: PERF.cpu, drawCalls: R.draws, quads: R.quads, particles: PARTS.length, res: `${R.Vw}x${R.Vh}`, dps: R.dps, dpr: R.dpr },
  };
};
