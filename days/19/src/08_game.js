// =====================================================================================
//  The game: modes (card -> play -> done or fail -> play ... and the sleighs sheet; the finale after the
//  last sleigh), the fixed 1/120 s simulation fed by one button, the world's events turned into sound and
//  sparkle, hints, restart, saved progress (stars per sleigh), the HTML HUD, and stats() for tests and perf.
// =====================================================================================
const PERF = { last: 0, acc: 0, frames: 0, fps: 60, ms: 16.7, cpu: 0, worst: 0, worstAcc: 0 };
const G = {
  mode: 'card', t: 0, W: null, acc: 0, q: [], flash: 0, aur: 0.15, snow: 70, fin: null, prevMode: 'play', tipT: 0, tries: 0,
  seedBase: (Math.random() * 1e6) | 0, hinted: {},
  vis: { sock: 0, elfT: 0, elfMood: '', heldPop: 1, nextPop: 1, santaWave: 0, lit: 0 },
};
function later(dt, fn, tag) { G.q.push({ at: G.t + dt, fn, tag }); }
function runLater() { if (!G.q.length) return; const due = G.q.filter(e => e.at <= G.t); G.q = G.q.filter(e => e.at > G.t); for (const e of due) e.fn(); }

// ---- progress, kept between visits: stars for each sleigh loaded, whether the finale was seen, the last sleigh
const SAVE_KEY = 'advent26-day19';
const P = { stars: LEVELS.map(() => 0), fin: false, last: 0 };
function loadProgress() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    if (Array.isArray(d.stars)) d.stars.forEach((v, i) => { if (i < LEVELS.length) P.stars[i] = clamp(v | 0, 0, 3); });
    P.fin = !!d.fin; P.last = clamp(d.last | 0, 0, LEVELS.length - 1);
    AU.musicOn = localStorage.getItem('advent26-day19-music') !== '0';
  } catch (e) {}
}
function saveProgress() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(P)); } catch (e) {} }
const isDone = i => P.stars[i] > 0;
const doneCount = () => P.stars.filter(v => v > 0).length;
const totalStars = () => P.stars.reduce((a, b) => a + b, 0);
// you can skip one sleigh, but not two in a row
const isOpen = i => i < 2 || isDone(i - 1) || isDone(i - 2);
const firstToPlay = () => { const i = P.stars.findIndex((v, k) => !v && isOpen(k)); return i < 0 ? P.last : i; };

function setMode(m) { G.mode = m; document.body.className = m + (IN.touch ? ' touch' : ''); }
function startGame() {
  if (G.mode !== 'card') return;
  audioUnlock(); windOn(); musicStart();
  $('card').classList.add('hide');
  goLevel(firstToPlay());
}
// a sleigh trots in under the crane
function goLevel(i) {
  const seed = DEV && PARAMS.has('seed') ? +PARAMS.get('seed') + G.tries : G.seedBase + G.tries * 101 + i;
  G.tries++;
  G.W = makeWorld(i, seed); P.last = i; saveProgress();
  G.fin = null; G.acc = 0; G.q = G.q.filter(e => e.tag === 'keep'); G.hinted = {};
  Object.assign(G.vis, { elfT: 0, heldPop: 1, nextPop: 1, santaWave: 0, sock: 0 });
  PARTS.length = 0; POPS.length = 0; IN.drop = 0;
  setMode('play');
  $('res').classList.add('hide'); $('lv').classList.add('hide');
  showTip(LEVELS[i].tip);
  HUD.cache = {};
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
function doRestart() { if (G.mode !== 'play' && G.mode !== 'done' && G.mode !== 'fail') return; sfx('click'); goLevel(G.W.i); }
function hintOnce(k, text, kind) { if (G.hinted[k]) return; G.hinted[k] = true; showTip(text, kind); }

// ---- the world's events: sound, sparkle, the elves
const SNOWC = [C.snow, WHITE, C.snowS];
function handleEvents() {
  const W = G.W, V = G.vis;
  for (const e of W.ev) {
    switch (e.k) {
      case 'arrive': sfx('arrive', 0.2); poof(sx(SLEIGH_X) + CAM.x, GROUND_Y * M, 8, tint(0.95, 0.97, 1, 0.8), 3); break;
      case 'hook': sfx('hook', 0.05); V.heldPop = 0; V.nextPop = 0; break;
      case 'drop': sfx('drop', 0.03); break;
      case 'thunk': {
        const b = e.b, v = sat((e.v - 1.2) / 10), size = sat((b.hw * b.hh * 4 - 0.6) / 1.4);
        sfx('thunk', 0.04, v, size, !!e.on.deck);
        if (b.kind === 'foil') sfx('crinkle', 0.15);
        if (e.jack) { sfx('boing', 0.08, v); const j = e.b.kind === 'jack' ? e.b : e.on.kind === 'jack' ? e.on : null; if (j) j.pop = 0.6; }
        if (v > 0.25) { b.flash = 0.08; burst(e.x * M, e.y * M, 2 + Math.round(v * 5), e.on.ground ? SNOWC : [C.snow, C.goldL, WHITE], 25 + v * 25, 15, 140, 0.35); }
        break;
      }
      case 'lost':
        sfx('lost', 0.2); V.elfMood = 'worry'; V.elfT = 1.6;
        later(0.4, () => { poof(e.b.x * M, GROUND_Y * M, 7, tint(0.95, 0.97, 1, 0.9), 3); burst(e.b.x * M, GROUND_Y * M - 2, 8, SNOWC, 35, 40, 200, 0.5); });
        pop(W.lives > 0 ? `${W.lives} LEFT` : 'OH NO!', clamp(e.b.x, 2, 18) * M, (DECK_TOP - 1) * M, tint(1, 0.6, 0.5), 1, 1.2);
        if (W.lives > 0) {
          if (W.i === 0 || !G.hinted.lost) hintOnce('lost', W.i === 0 ? "A present keeps the crane's swing. Let go a little before the spot you want." : 'Wait for the pile to settle before the next one.', 'warn');
        }
        bump('livesP');
        break;
      case 'fail': sfx('fail', 0.2); setMode('fail'); later(1.4, showFail); break;
      case 'above': sfx('above', 0.2); hintOnce('above', 'Over the line! Keep the pile still for 3 seconds.', 'good'); break;
      case 'tick': sfx('tick', 0.1, e.n - 1); break;
      case 'wobble': sfx('wobble', 0.5); break;
      case 'windWarn': sfx('windWarn', 0.5); hintOnce('wind', `The windsock swung ${e.to < 0 ? 'left' : 'right'}: a gust is coming that way.`); break;
      case 'win': winSequence(e.stars); break;
      case 'gone': if (W.L.santa) beginFinale(); else showDone(); break;
    }
  }
  W.ev.length = 0;
}

// ---- a sleigh loaded: the elves cheer, the reindeer leap, up and away
function winSequence(st) {
  const W = G.W, i = W.i, was = P.stars[i];
  setMode('done'); showTip(null);
  P.stars[i] = Math.max(was, st); saveProgress();
  G.result = { st, was, lost: W.lost, loaded: W.loaded };
  sfx('win', 0.2); G.flash = 0.25; G.vis.elfMood = 'cheer'; G.vis.elfT = 4.5; G.vis.santaWave = 4;
  const x = SLEIGH_X * M, y = W.top * M;
  sparkles(x, y, 26, [C.star, C.starL, WHITE], 50, 1);
  pop(st === 3 ? 'PERFECT LOAD!' : 'LOADED!', x, y - 16, tint(1, 0.9, 0.5), 2, 1.8);
  later(0.35, () => { sfx('takeoff', 0.2); for (let k = 0; k < 10; k++) part({ k: 'twinkle', x: (SLEIGH_X + vr(-3, 5)) * M, y: (GROUND_Y - vr(0, 1)) * M, vx: vr(-20, 20), vy: vr(-30, -10), life: vr(0.6, 1.2), c: [C.starL, C.goldL, WHITE][k % 3], add: true, s: 2 }); });
}
function starsHtml(st) { return [0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">★</i>`).join(''); }
function showDone() {
  const i = G.W.i, L = LEVELS[i], r = G.result;
  $('resD').textContent = `Sleigh ${i + 1} · ${L.name}`;
  $('resT').textContent = r.st === 3 ? 'Perfect load!' : 'Sleigh loaded!';
  $('resS').innerHTML = starsHtml(r.st);
  $('resM').innerHTML = `<b>${r.loaded}</b> presents aboard` + (r.lost ? ` · ${r.lost} in the snow` : '');
  $('resB').innerHTML = r.st > r.was && r.was > 0 ? 'Best so far<span class="nb">New best!</span>' : '';
  $('resH').textContent = r.st === 3 ? 'Not a single present in the snow.' : 'Load it without dropping a present in the snow for three stars.';
  const n = nextLevel();
  $('resNext').innerHTML = (n == null ? 'Sleighs' : 'Next sleigh') + '<kbd>Enter</kbd>';
  $('resRetry').innerHTML = 'Retry<kbd>R</kbd>'; $('resRetry').style.display = '';
  $('res').classList.remove('hide');
}
function showFail() {
  if (G.mode !== 'fail') return;
  const i = G.W.i, L = LEVELS[i];
  $('resD').textContent = `Sleigh ${i + 1} · ${L.name}`;
  $('resT').textContent = 'Too many tumbles!';
  $('resS').innerHTML = starsHtml(0);
  $('resM').innerHTML = `Three presents in the snow.`;
  $('resB').innerHTML = '';
  $('resH').textContent = L.wind ? 'Watch the windsock, and drop into the wind.' : L.foil ? 'Give foil presents a flat place to land.' : L.jack ? 'Jacks bounce: try them low, with room around them.' : 'Wait for the pile to settle, and let go a little early.';
  $('resNext').innerHTML = 'Try again<kbd>Enter</kbd>'; $('resRetry').innerHTML = 'Sleighs<kbd>L</kbd>'; $('resRetry').style.display = '';
  $('res').classList.remove('hide');
}
function nextLevel() {
  const n = LEVELS.length, i = G.W.i;
  for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (!isDone(j) && isOpen(j)) return j; }
  return i + 1 < n ? i + 1 : null;
}
function primary() {
  if (G.mode === 'done' && !$('res').classList.contains('hide')) { const n = nextLevel(); if (n == null) openLevels(); else goLevel(n); }
  else if (G.mode === 'fail' && !$('res').classList.contains('hide')) goLevel(G.W.i);
  else if (G.mode === 'fin' && G.fin && G.fin.ready) openLevels();
}

// ---- the finale: Santa's own sleigh away, across the moon; the yard lights up, the aurora blazes
function beginFinale() {
  setMode('fin'); P.fin = true; saveProgress();
  G.fin = { t0: G.t, ready: false };
  sfx('finale', 0); G.flash = 0.4; G.snow = 130;
  later(3.4, () => sfx('sparkle', 0));
  later(4.6, () => { pop('MERRY CHRISTMAS!', R.Vw / 2 + CAM.x, CAM.y + R.Vh * 0.42, tint(1, 0.9, 0.5), 2, 4); sfx('win', 0); G.vis.elfMood = 'cheer'; G.vis.elfT = 6; });
  later(8.6, () => {
    G.fin.ready = true;
    const ts = totalStars(), all = LEVELS.length * 3;
    $('resD').textContent = 'Christmas Eve';
    $('resT').textContent = 'Merry Christmas!';
    $('resS').innerHTML = [0, 1, 2].map(k => `<i class="${ts >= [1, 16, all][k] ? 'on' : ''}">★</i>`).join('');
    $('resM').innerHTML = `Every sleigh is on its way.<br><b>${ts}</b> of ${all} stars`;
    $('resB').innerHTML = '';
    $('resH').textContent = ts >= all ? 'Three stars on every sleigh. The elves are speechless.' : 'For a Christmas miracle, load every sleigh without dropping a present.';
    $('resNext').innerHTML = 'Sleighs<kbd>Enter</kbd>'; $('resRetry').style.display = 'none';
    $('res').classList.remove('hide');
  });
}
// ---- the sleighs sheet
function openLevels() {
  if (G.mode === 'card') return;
  G.prevMode = G.mode === 'levels' ? G.prevMode : G.mode;
  const grid = $('lvGrid'); grid.innerHTML = '';
  LEVELS.forEach((L, i) => {
    const b = document.createElement('button'), open = isOpen(i), st = P.stars[i];
    b.className = 'tag' + (st ? ' done' : '') + (G.W && i === G.W.i ? ' cur' : '') + (open ? '' : ' lock');
    b.innerHTML = `<span class="no">${i + 1}</span><span class="nm">${L.name}</span><span class="st">${starsHtml(st)}</span>`;
    if (open) b.addEventListener('click', () => { sfx('click'); goLevel(i); });
    grid.appendChild(b);
  });
  $('lvTot').innerHTML = `<b>${doneCount()}</b> of ${LEVELS.length} sleighs loaded · <b>${totalStars()}</b> of ${LEVELS.length * 3} ★`;
  $('lv').classList.remove('hide'); setMode('levels');
}
function closeLevels() { if (G.mode !== 'levels') return; $('lv').classList.add('hide'); setMode(['fin', 'done', 'fail'].includes(G.prevMode) ? G.prevMode : 'play'); }

// ---- the tip line ({drop} becomes the key or "Tap")
const tipKeys = t => t.replace(/\{drop\}/g, IN.touch ? 'A tap' : 'Space (or a click)');
function showTip(text, kind = '') {
  const tip = $('tip');
  if (!text) { tip.classList.add('hide'); G.tipT = 0; return; }
  $('tipT').textContent = tipKeys(text); tip.className = kind; G.tipT = kind === 'warn' ? 5 : 7;
}

// ---- input: one button. Space / Down / S / Enter or a tap or click on the yard drops; R restart, L sleighs, M music.
const IN = { touch: false, drop: 0 };
const KEY_DROP = ['Space', 'ArrowDown', 'KeyS', 'Enter', 'NumpadEnter'];
function pressDrop() { if (G.mode === 'play') IN.drop = 0.08; }   // a press counts for a moment, so one just early still drops
function initInput() {
  IN.touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  const setTouch = on => { if (IN.touch === on && document.body.classList.contains('touch') === on) return; IN.touch = on; document.body.classList.toggle('touch', on); controlsText(); };
  document.body.classList.toggle('touch', IN.touch); controlsText();
  window.addEventListener('pointerdown', e => {
    audioUnlock();
    if (e.pointerType === 'touch' && !IN.touch) setTouch(true);
    else if (e.pointerType === 'mouse' && IN.touch) setTouch(false);
  }, { passive: true, capture: true });
  $('gl').addEventListener('pointerdown', e => { e.preventDefault(); pressDrop(); });
  $('tip').addEventListener('pointerdown', e => { e.preventDefault(); pressDrop(); });
  $('go').addEventListener('click', startGame);
  $('resNext').addEventListener('click', () => primary());
  $('resRetry').addEventListener('click', () => { if (G.mode === 'fin') return; if (G.mode === 'fail') { sfx('click'); openLevels(); } else doRestart(); });
  $('bReset').addEventListener('click', doRestart);
  $('bLevels').addEventListener('click', () => { sfx('click'); openLevels(); });
  $('bSound').addEventListener('click', () => { musicToggle(!AU.musicOn); soundBtn(); });
  $('lvClose').addEventListener('click', closeLevels);
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, c = e.code;
    if (G.mode === 'card') { if (k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) startGame(); } return; }
    if (G.mode === 'levels') { if (k === 'Escape' || c === 'KeyL') { e.preventDefault(); closeLevels(); } return; }
    if (KEY_DROP.includes(c)) {
      e.preventDefault(); if (e.repeat) return;
      if (G.mode === 'play') pressDrop(); else if (k === 'Enter' || k === ' ') primary();
      return;
    }
    if (e.repeat) return;
    if (c === 'KeyR') { e.preventDefault(); doRestart(); }
    else if (c === 'KeyL' || k === 'Escape') { e.preventDefault(); openLevels(); }
    else if (c === 'KeyM') { e.preventDefault(); musicToggle(!AU.musicOn); soundBtn(); }
  });
  document.addEventListener('gesturestart', e => e.preventDefault());
  soundBtn();
}
function soundBtn() { $('bSound').classList.toggle('off', !AU.musicOn); }
function controlsText() {
  $('ctl').innerHTML = IN.touch
    ? '<b>Tap</b> anywhere to drop the present'
    : '<span class="keys">Space</span> or a <b>click</b> drops the present · <span class="keys">R</span> restart · <span class="keys">M</span> music';
  const cont = doneCount() > 0;
  $('go').innerHTML = (cont ? `Continue · sleigh ${firstToPlay() + 1}` : IN.touch ? 'Tap to start' : 'Click to start') + '<kbd>Enter</kbd>';
  if (G.mode === 'play' && G.W && G.tipT > 0 && G.W.t < 8) showTip(LEVELS[G.W.i].tip);
}

// ---- HUD
const HUD = { cache: {} };
const setTxt = (id, v) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; $(id).textContent = v; } };
function bump(id) { const p = $(id); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
function hudUpdate() {
  const W = G.W; if (G.mode === 'card' || !W) return;
  setTxt('lvN', `${W.i + 1}/${LEVELS.length}`); setTxt('lvT', W.name);
  const lv = String(W.lives); if (HUD.cache.lives !== lv) { HUD.cache.lives = lv; $('livesV').innerHTML = [0, 1, 2].map(k => `<i class="${k < W.lives ? '' : 'gone'}"></i>`).join(''); }
  const n = W.won ? W.loaded : onBoard(W).filter(b => b.touch || b.asleep).length;
  setTxt('loadV', String(n));
}

// ---- the frame: fixed 1/120 s steps for the world, everything else on the frame's own time
let stepCount = 0, stampPh = 0;
function frame(nowMs) {
  requestAnimationFrame(frame);
  const raw = PERF.last ? (nowMs - PERF.last) / 1000 : 1 / 60; PERF.last = nowMs;
  PERF.acc += raw; PERF.frames++; PERF.worstAcc = Math.max(PERF.worstAcc, raw);
  if (PERF.acc >= 0.5) { PERF.fps = Math.round(PERF.frames / PERF.acc); PERF.ms = +(PERF.acc / PERF.frames * 1000).toFixed(1); PERF.worst = +(PERF.worstAcc * 1000).toFixed(1); PERF.acc = 0; PERF.frames = 0; PERF.worstAcc = 0; }
  if (document.hidden) return;
  const t0 = performance.now(), dt = Math.min(raw, 0.1);
  G.t += dt;
  musicPump();
  const W = G.W, V = G.vis;
  if (W && G.mode !== 'card') {
    G.acc = Math.min(G.acc + dt, 0.25);
    while (G.acc >= DT) {
      G.acc -= DT;
      let drop = false;
      if (DEV && G.bot) drop = devInput();
      else if (IN.drop > 0) { if (canDrop(W)) { drop = true; IN.drop = 0; } else IN.drop = Math.max(0, IN.drop - DT); }
      stepWorld(W, drop); stepCount++;
      if (W.ev.length) handleEvents();
      for (const b of W.bodies) { if (b.flash > 0) b.flash -= DT; if (b.pop > 0) b.pop -= DT; }
    }
    // the reindeer stamp (the bob), the wind (the sock, the sound, the snow)
    if (W.L.bob && W.state === 'play') { const ph = ((W.t - TUNE.intro) / W.L.bob[1]) % 1; if (ph < stampPh) sfx('stamp', 0.2, 1); stampPh = ph; }
    V.sock = damp(V.sock, W.L.wind ? (W.wph === 'calm' ? W.wind : W.windTo) / W.L.wind : 0, 3, dt);
    windLevel(W.L.wind ? Math.abs(W.wind) / W.L.wind : 0);
    if (Math.abs(W.wind) > 0.3 && Math.random() < dt * 30) part({ k: 'px', x: CAM.x + (W.wind > 0 ? -4 : R.Vw + 4), y: CAM.y + vr(0, R.Vh * 0.8), vx: W.wind * 70 + vr(-10, 10), vy: vr(-4, 8), life: R.Vw / Math.abs(W.wind * 70), c: col('#ffffff', 0.5), s: 1 });
  }
  runLater();
  V.elfT = Math.max(0, V.elfT - dt); V.heldPop = Math.min(1, V.heldPop + dt * 5); V.nextPop = Math.min(1, V.nextPop + dt * 4); V.santaWave = Math.max(0, V.santaWave - dt);
  if (G.tipT > 0) { G.tipT -= dt; if (G.tipT <= 0) showTip(null); }
  updateParts(dt);
  updateSnow(dt, G.snow, W ? W.wind * 0.9 : 0.15);
  const done = doneCount() / LEVELS.length;
  G.aur = damp(G.aur, G.fin ? 1 : 0.15 + 0.5 * done, 1.5, dt);
  V.lit = damp(V.lit, G.fin ? 1 : 0.3 + 0.4 * done, 1, dt);
  G.flash = Math.max(0, G.flash - dt * 1.6);
  drawScene();
  const ground = LAY.ground;
  renderFrame({ t: G.t, hor: ground - 4, street: ground, cam: CAM.x, dim: 1, warm: 0.12 + 0.25 * G.aur, aur: G.aur, lit: V.lit, moon: LAY.moon, lights: sceneLights(),
    amb: [0.6, 0.66, 0.9], samb: G.fin ? [0.92, 0.9, 0.95] : [0.8, 0.82, 1], flash: G.flash * 0.7, tint: [1, 1, 1] });
  hudUpdate();
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}

window.stats = () => {
  const W = G.W;
  return {
    mode: G.mode, level: W ? W.i : -1, name: W ? W.name : '', state: W ? W.state : '', lives: W ? W.lives : 0, lost: W ? W.lost : 0, dropped: W ? W.dropped : 0,
    onBoard: W ? onBoard(W).length : 0, held: W && W.held ? W.held.shape : null, above: W ? W.above : false, hold: W ? +W.hold.toFixed(2) : 0, won: W ? W.won : false,
    hookCss: W ? toCss(sx(W.hookX), sy(HOOK_Y)).map(Math.round) : null, sleighCss: W ? toCss(sx(SLEIGH_X), sy(DECK_TOP)).map(Math.round) : null,
    stars: P.stars.slice(), done: doneCount(), totalStars: totalStars(), fin: P.fin, finReady: !!(G.fin && G.fin.ready), steps: stepCount,
    layout: { portrait: LAY.portrait, Vw: R.Vw, Vh: R.Vh, dps: R.dps, px: +R.px.toFixed(3) }, audio: audioState(), route: routeState(), music: AU.musicOn, touch: IN.touch,
    perf: { fps: PERF.fps, frameMs: PERF.ms, worstMs: PERF.worst, cpuMs: PERF.cpu, drawCalls: R.draws, quads: R.quads, particles: PARTS.length, res: `${R.Vw}x${R.Vh}`, dps: R.dps, dpr: R.dpr },
  };
};
