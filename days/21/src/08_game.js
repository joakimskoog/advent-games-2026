// =====================================================================================
//  The game: modes (card -> play <-> pause; a lost night -> retry from the watch it was lost in, or start over;
//  dawn -> the morning card), the night's events turned into sound, light, particles and words, the checkpoints at
//  each watch, input (keys; click or tap where to go or what to chop; drag anywhere for a thumb stick), the HTML HUD,
//  the tip line and the toasts, saved progress, and stats() for the tests.
// =====================================================================================
const SEED = 21;
const PERF = { last: 0, acc: 0, frames: 0, fps: 60, ms: 16.7, cpu: 0, worst: 0, worstAcc: 0 };
const G = {
  mode: 'card', t: 0, q: [], acc: 0, snaps: [], retries: 0, hoverTree: -1, nearTree: -1, flash: 0, dim: 1, fast: 1,
  tips: {}, tipT: 0, toastT: 0, meowT: 0, fireReq: false, buyReq: '', fireT: 0, heartT: 0, smokeT: 0, printSide: 0, lastWalk: 0, bot: null, finT: 0, prevMode: 'play',
};
function later(dt, fn, tag) { G.q.push({ at: G.t + dt, fn, tag }); }
function runLater() { if (!G.q.length) return; const due = G.q.filter(e => e.at <= G.t); G.q = G.q.filter(e => e.at > G.t); for (const e of due) e.fn(); }

// ---- progress, kept between visits: the best night (stars), nights survived, the music setting
const SAVE_KEY = 'advent26-day21';
const P = { best: 0, wins: 0, tries: 0 };
function loadProgress() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    P.best = clamp(d.best | 0, 0, 3); P.wins = Math.max(0, d.wins | 0); P.tries = Math.max(0, d.tries | 0);
    AU.musicOn = localStorage.getItem('advent26-day21-music') !== '0';
  } catch (e) {}
}
function saveProgress() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(P)); } catch (e) {} }

function setMode(m) { G.mode = m; document.body.className = m + (IN.touch ? ' touch' : ''); }
const fmtH = h => { const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60); return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); };

// ---- a night: from the start, or from a checkpoint (the start of a watch)
function resetView() {
  VIEW.prints = []; VIEW.falls = []; VIEW.flashes = []; VIEW.finches = []; VIEW.fin = null; VIEW.ring = null; VIEW.shiver = 0;
  VIEW.inA = inside(S.p.x, S.p.y) ? 1 : 0; PARTS.length = 0; POPS.length = 0; G.q = G.q.filter(e => e.tag === 'keep');
  G.dim = 1; G.flash = 0; G.acc = 0; camUpdate(0, true); sledUpdate(true); R.snowV = -1;
}
function startNight() {
  newNight(SEED); G.snaps = [snapshot(S)]; G.retries = 0; P.tries++; saveProgress();
  resetView(); setMode('play'); hideCards();
  tip(IN.touch ? 'Drag anywhere to walk, or tap where to go. The stove needs wood: go and find some.' : 'Walk with WASD or the arrows (or click where to go). The stove needs wood: go and find some.', 9);
  toast('December 21 · the longest night', 3.5, 'big');
}
function retryWatch() {
  const w = clamp(S.watch, 0, G.snaps.length - 1), snap = G.snaps[w];
  restore(snap); G.snaps.length = w + 1; G.retries++;
  resetView(); setMode('play'); hideCards();
  toast(`${fmtH(WATCHES[w].h)} · ${WATCHES[w].name}. Try again.`, 3, 'big');
}
function startGame() {
  if (G.mode !== 'card') return;
  audioUnlock(); bedsOn(); musicStart(2);
  startNight();
}
function hideCards() { for (const id of ['card', 'pause', 'lost', 'won']) $(id).classList.add('hide'); }
function pauseGame() { if (G.mode !== 'play') return; setMode('pause'); $('pause').classList.remove('hide'); }
function resumeGame() { if (G.mode !== 'pause') return; hideCards(); setMode('play'); }

// ---- the night's events
function handleEvents() {
  for (const e of S.ev) {
    const p = S.p, ins = inside(p.x, p.y);
    switch (e.k) {
      case 'hour': if (ins) sfx('hour', 0.5); break;
      case 'watch': {
        G.snaps[e.i] = snapshot(S); sfx('watch', 1);
        const w = WATCHES[e.i]; popScreen(fmtH(w.h), R.Vw / 2, Math.round(R.Vh * 0.3), tint(1, 0.9, 0.65), 3, 2.6);
        toast(`${w.name} · ${fmtH(w.h)}`, 3, 'big');
        if (e.i === WATCHES.length - 1) later(3.2, () => { if (G.mode === 'play') { toast('The wind is rising. A great storm will come before dawn.', 4.5, 'warn'); tip('The great storm is long, and the stove burns hungrily through it. Fill the wood box before it comes.', 8); } });
        break;
      }
      case 'owl': sfx('owl', 1); break;
      case 'wolves': sfx('wolves', 1); toast('Wolves howl, far off. Midnight.', 3.5); break;
      case 'aurora': toast('The northern lights!', 3.5, 'big'); sfx('watch', 0.5); break;
      case 'bells': sfx('bells', 1); toast('Church bells, far away. Morning is coming.', 4); break;
      case 'warn': { sfx('warn', 1); const great = e.i === TUNE.storms.length - 1; toast(great ? (ins ? 'The great storm is coming! Stay by the fire.' : 'The great storm is coming! Get inside!') : (ins ? 'A snowstorm is coming. Stay by the fire.' : 'A snowstorm is coming. Get inside!'), 5, 'warn'); break; }
      case 'storm': if (e.on) { toast(ins ? 'The storm hits. Stay in!' : 'The storm hits! Get inside!', 3, 'warn'); if (e.out) later(3, () => toast(e.out > 1 ? 'The storm put out your fires.' : 'The storm put out your fire.', 2.5)); } else toast(e.buried ? `The storm has passed. It buried ${e.buried > 1 ? e.buried + ' logs' : 'a log'} left in the snow.` : 'The storm has passed.', e.buried ? 4 : 2.5); break;
      case 'gust': sfx('gust', 1); if (!ins) toast('A gust! It bites.', 1.8); break;
      case 'pick': sfx('pick', 0.03); poof(e.x, e.y, 3, tint(0.95, 0.97, 1, 0.8), 2, 8); break;
      case 'pickLog': sfx('stack', 0.05); poof(e.x, e.y, 4, tint(0.95, 0.97, 1, 0.8), 2, 10); pop('+LOG', e.x, e.y - 8, tint(1, 0.85, 0.55), 1, 0.9); break;
      case 'full': sfx('nope', 0.3); tip('The sled is full. Take the wood to the stove.', 5); break;
      case 'boxFull': sfx('nope', 0.3); tip('The wood box is full, and so is the stove.', 4); break;
      case 'chopStart': if (!G.tips.chopping) { G.tips.chopping = true; tip('Keep at it: a few strokes and it falls.', 4); } break;
      case 'chop': { const t = S.trees[e.i]; sfx('chop', 0.08); burst(t.x + (p.x < t.x ? -2 : 2), t.y - 8, 4, [C.barkL, C.ring, C.snow], 30, 20, 140, 0.45); break; }
      case 'fell': {
        const t = S.trees[e.i]; sfx('fell', 0.2);
        VIEW.falls.push({ x: t.x, y: t.y, v: t.v, size: t.size, dir: e.dir, t0: G.t });
        later(0.5, () => { poof(t.x + e.dir * 18, t.y, 10, tint(0.95, 0.97, 1, 0.9), 4, 22); poof(t.x + e.dir * 8, t.y, 5, tint(0.95, 0.97, 1, 0.9), 3, 16); G.shake = 0.15 + 0.05 * t.size; });
        if (e.got) pop(e.got > 1 ? `+${e.got} LOGS` : '+LOG', t.x, t.y - SPR.deadH[t.size] - 6, tint(1, 0.85, 0.55), 1, 1.2);
        if (e.left) { pop(e.left > 1 ? `${e.left} LEFT` : '1 LEFT', t.x + e.dir * 14, t.y - 10, tint(0.8, 0.85, 1), 1, 1.4); tip(`The sled is full, so ${e.left > 1 ? e.left + ' logs are' : 'a log is'} left in the snow. Come back for ${e.left > 1 ? 'them' : 'it'} before a storm buries ${e.left > 1 ? 'them' : 'it'}.`, 7); }
        else if (!G.tips.carry) { G.tips.carry = true; tip('Got a log! Your sled holds four logs, or eight branches. Take them to the stove.', 6); }
        break;
      }
      case 'feed': {
        sfx('feed', e.auto && !ins ? 0.01 : 0.05, e.kind === 'log');
        for (let i = 0; i < (e.kind === 'log' ? 10 : 5); i++) part({ k: 'spark', x: STOVE.x + vr(-4, 4), y: STOVE.y1 - 8, vx: vr(-12, 12), vy: vr(-30, -10), drag: 1.5, g: -10, life: vr(0.4, 0.9), c: Math.random() < 0.5 ? C.fireL : C.fire, add: true });
        VIEW.flashes.push({ x: STOVE.x, y: STOVE.y + 8, r: 40, k: 0.6, life: 0.3, max: 0.3, c: [1, 0.7, 0.4] });
        pop(e.kind === 'log' ? '+' + TUNE.logFuel : '+' + TUNE.branchFuel, STOVE.x, STOVE.y1 - 22, tint(1, 0.8, 0.45), 1, 0.9);
        if (!G.tips.stove) { G.tips.stove = true; tip('By the stove, the wood goes in by itself. What doesn\'t fit goes in the wood box for later.', 7); }
        break;
      }
      case 'stack': sfx('stack', 0.05); break;
      case 'buy': {
        sfx('watch', 0.8); sfx('stack', 0.3);
        toast(`${e.name}! ${e.text}`, 3.5, 'big');
        const at = e.id === 'stove' ? [STOVE.x, STOVE.y1 - 14] : e.id === 'warm' ? [S.p.x, S.p.y - 8] : [BENCH.x0 + 10, BENCH.y0 - 4];
        sparkles(at[0], at[1], 14, [C.goldL, C.gold, C.white], 30, 0.9);
        break;
      }
      case 'poor': sfx('nope', 0.3); tip(`The ${e.name.toLowerCase()} needs ${e.cost} logs, in the wood box or on the sled.`, 4); break;
      case 'fire': sfx('feed', 0.1, true); for (let i = 0; i < 10; i++) part({ k: 'spark', x: e.x + vr(-3, 3), y: e.y - 3, vx: vr(-14, 14), vy: vr(-34, -10), drag: 1.5, g: -8, life: vr(0.4, 0.9), c: Math.random() < 0.5 ? C.fireL : C.fire, add: true });
        if (!G.tips.fireLit) { G.tips.fireLit = true; tip('A fire! Stand by it to warm up. It burns for a minute or so, and a storm puts it out.', 6); } break;
      case 'noFire': sfx('nope', 0.3); tip({ nolog: 'A fire takes a log from the sled.', home: 'Too close to the cabin: the stove is right there.', near: 'There\'s already a fire here.', inside: 'Fires are for out in the forest.' }[e.why] || '', 3.5); break;
      case 'fireOut': if (!inside(S.p.x, S.p.y) && S.fires.length === 0) toast('Your fire has burned out.', 2.5); break;
      case 'low': toast('The fire is getting low!', 3, 'warn'); G.meowT = 0; break;
      case 'cold': toast('You\'re freezing! Get back to the fire.', 3, 'warn'); break;
      case 'collapse': {
        sfx('collapse', 0.5); G.dim = 0.25; poof(e.x, e.y, 8, tint(0.95, 0.97, 1, 0.9), 3, 12);
        const n = e.lost.b + e.lost.l; toast(`You collapse in the snow${n ? ' and lose the wood you carried' : ''}…`, 3, 'warn');
        break;
      }
      case 'wake': sfx('wake', 0.5); G.dim = 0; camUpdate(0, true); toast(S.chances > 1 ? `You come to by the stove. ${S.chances} chances left.` : 'You come to by the stove. One chance left!', 4, 'warn'); break;
      case 'lose': sfx('lose', 1); later(1.3, showLost); break;
      case 'won': beginDawn(); break;
    }
  }
  S.ev.length = 0;
}

// ---- the lost night
function showLost() {
  if (G.mode !== 'play') return;
  setMode('lost');
  const w = clamp(S.watch, 0, G.snaps.length - 1);
  $('lostT').textContent = S.dead === 'fire' ? 'The fire went out' : 'The cold won';
  $('lostM').innerHTML = (S.dead === 'fire' ? 'The stove burned down to cold ash' : 'You collapsed in the snow one time too many') + ` at <b>${fmtH(clockH(S.t))}</b>.`;
  $('lostH').textContent = S.dead === 'fire' ? 'Keep the stove fed: the old trees deep in the forest give the most wood, and the wood box keeps some for the storms.' : 'Head home while you still have the warmth for the walk back (a loaded sled is slow in deep snow), and wait out the storms by the fire.';
  $('lostRetry').innerHTML = `Try again from ${fmtH(WATCHES[w].h)}<kbd>Enter</kbd>`;
  $('lost').classList.remove('hide');
}

// ---- dawn: the sun comes back. The camera settles on the cabin, the light turns pink and gold, bullfinches flutter
// down by the door, then the morning card.
function beginDawn() {
  setMode('dawn'); VIEW.fin = { t0: G.t }; G.goal = null; S.goal = null;
  sfx('dawn', 1); G.flash = 0.35;
  later(1.2, () => popScreen('THE SUN RETURNS', R.Vw / 2, Math.round(R.Vh * 0.24), tint(1, 0.88, 0.6), 2, 4.5), 'keep');
  for (let i = 0; i < 4; i++) {
    const x = CX + (i - 1.5) * 13 + vr(-3, 3), y = CAB.y1 + 18 + vr(0, 10);
    VIEW.finches.push({ x, y, x0: x + (i % 2 ? 80 : -80), y0: y - 70, t0: G.t + 1.6 + i * 0.35, ph: vr(0, 3), flip: i % 2 === 1 });
    later(1.6 + i * 0.35 + 1, () => sfx('chirp', 0.1), 'keep');
  }
  later(5.2, showWon, 'keep');
}
function showWon() {
  if (G.mode !== 'dawn') return;
  setMode('won');
  const st = starsFor(S), first = P.wins === 0; P.wins++; P.best = Math.max(P.best, st); saveProgress();
  $('wonS').innerHTML = [0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">★</i>`).join('');
  $('wonM').innerHTML = st === 3 ? 'The stove burned all night, and you never fell in the snow.' : `The stove burned all night. You fell in the snow ${S.stats.collapses === 1 ? 'once' : S.stats.collapses + ' times'}.`;
  $('wonB').innerHTML = `<span><b>${S.stats.felled}</b> trees felled</span><span><b>${S.stats.logs}</b> logs</span><span><b>${S.stats.built}</b> of ${UPG.length * UPG_MAX} built</span>` + (G.retries ? `<span><b>${G.retries}</b> ${G.retries === 1 ? 'retry' : 'retries'}</span>` : '');
  $('wonH').textContent = st < 3 ? 'One star for every chance you keep. Come home before the cold takes you for all three.' : (first ? 'Peace on the longest night. From tonight the days grow longer.' : 'From tonight, the days grow longer. God jul!');
  $('won').classList.remove('hide');
}

// ---- the tip line and the toasts
function tip(text, secs = 6) { $('tipT').textContent = text; $('tip').classList.remove('hide'); G.tipT = secs; }
function toast(text, secs = 2.5, kind = '') { const el = $('toast'); $('toastT').textContent = text; el.className = kind; G.toastT = secs; }
function tipsUpdate() {
  if (G.mode !== 'play' || S.black > 0) return;
  const p = S.p, ins = inside(p.x, p.y);
  if (!ins && !G.tips.out) { G.tips.out = true; tip('Walk over fallen branches to pick them up. The grey dead trees give logs.', 7); }
  if (G.nearTree >= 0 && !G.tips.tree) { G.tips.tree = true; tip(IN.touch ? 'Tap the dead tree to chop it for a log.' : 'Hold E (or Space) by a dead tree to chop it. Or click it.', 6); }
  if (!ins && S.warmth < 60 && !G.tips.warm && weight() === 0) { G.tips.warm = true; tip('Out here you get colder, faster the farther you go. Warm up by the stove.', 6); }
  if (!ins && G.tips.carry && !G.tips.deep && depthAt(S, p.x, p.y + 1) > 0.6 && G.tipT <= 0) { G.tips.deep = true; tip('Deep snow is slow going, and slower with a load. Your own trail is quicker: go home the way you came.', 7); }
  if (ins && !G.tips.bench && S.stats.felled > 0 && S.box.l + S.carry.l >= 2 && G.tipT <= 0) { G.tips.bench = true; tip(IN.touch ? 'Wood can build things too: tap a card at the bottom. But what you build doesn\'t burn.' : 'Wood can build things too: press 1, 2 or 3 (or click a card). But what you build doesn\'t burn.', 8); }
  if (!ins && !G.tips.fire && S.carry.l > 0 && S.warmth < 65 && distHome(p.x, p.y) > 150 && G.tipT <= 0) { G.tips.fire = true; tip(IN.touch ? 'Cold out here? Tap the fire button to light a fire from a log, and warm up by it.' : 'Cold out here? Press F to light a fire from a log, and warm up by it.', 7); }
  if (G.nearTree >= 0 && S.trees[G.nearTree].size === 3 && !G.tips.giant && G.tipT <= 0) { G.tips.giant = true; tip('An old giant: slow to chop, but three logs.', 5); }
}

// ---- input
const IN = { touch: false, keys: {}, stick: null, press: null };
const KEYDIR = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
function initInput() {
  IN.touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  const setTouch = on => { IN.touch = on; document.body.classList.toggle('touch', on); controlsText(); };
  setTouch(IN.touch);
  window.addEventListener('pointerdown', e => {
    audioUnlock(); bedsOn();
    if (e.pointerType === 'touch' && !IN.touch) setTouch(true);
    else if (e.pointerType === 'mouse' && IN.touch) setTouch(false);
  }, { passive: true, capture: true });
  const cv = $('gl');
  cv.addEventListener('pointerdown', e => {
    if (G.mode !== 'play') return;
    IN.press = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', stick: false };
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  });
  cv.addEventListener('pointermove', e => {
    const pr = IN.press;
    if (pr && pr.id === e.pointerId) {
      pr.x = e.clientX; pr.y = e.clientY;
      if (!pr.stick && Math.hypot(pr.x - pr.x0, pr.y - pr.y0) > (pr.touch ? 14 : 10)) { pr.stick = true; S.goal = null; }
      return;
    }
    if (e.pointerType === 'mouse' && G.mode === 'play') { const [gx, gy] = toGame(e.clientX, e.clientY); G.hoverTree = treeAt(gx + CAM.x, gy + CAM.y); cv.style.cursor = G.hoverTree >= 0 ? 'pointer' : ''; }
  });
  const up = e => {
    const pr = IN.press; if (!pr || pr.id !== e.pointerId) return;
    IN.press = null;
    if (!pr.stick && e.type === 'pointerup' && G.mode === 'play') tapAt(e.clientX, e.clientY);
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  $('go').addEventListener('click', startGame);
  $('resume').addEventListener('click', resumeGame);
  $('restartP').addEventListener('click', () => { if (G.mode === 'pause') startNight(); });
  $('lostRetry').addEventListener('click', () => { if (G.mode === 'lost') retryWatch(); });
  $('lostNew').addEventListener('click', () => { if (G.mode === 'lost') startNight(); });
  $('wonAgain').addEventListener('click', () => { if (G.mode === 'won') startNight(); });
  $('bPause').addEventListener('click', () => { sfx('click'); if (G.mode === 'play') pauseGame(); else resumeGame(); });
  $('bFire').addEventListener('click', () => { if (G.mode === 'play') G.fireReq = true; });
  // the workbench's list
  UPG.forEach((u, i) => {
    const b = document.createElement('button'); b.id = 'up_' + u.id;
    b.className = 'up';
    b.innerHTML = `<kbd>${i + 1}</kbd><img alt="" src="${ICON[u.id]}"><b>${u.name}</b><span>${u.text.replace(/\.$/, '')}</span><em>${u.cost} logs</em>`;
    b.addEventListener('click', () => { if (G.mode === 'play') G.buyReq = u.id; });
    b.addEventListener('pointerdown', e => e.stopPropagation());
    $('benchC').appendChild(b);
  });
  $('bSound').addEventListener('click', () => { musicToggle(!AU.musicOn); soundBtn(); });
  for (const id of ['bPause', 'bSound', 'bFire']) $(id).addEventListener('pointerdown', e => e.stopPropagation());
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, c = e.code;
    if (KEYDIR[c] || c === 'Space') e.preventDefault();
    IN.keys[c] = true;
    if (e.repeat) return;
    if (G.mode === 'card') { if (k === 'Enter' || k === ' ') { e.preventDefault(); startGame(); } return; }
    if (c === 'KeyM') { musicToggle(!AU.musicOn); soundBtn(); return; }
    if (G.mode === 'play' && (k === 'Escape' || c === 'KeyP')) { e.preventDefault(); pauseGame(); return; }
    if (G.mode === 'play' && c === 'KeyF') { G.fireReq = true; return; }
    if (G.mode === 'play' && /^Digit[1-9]$/.test(c) && UPG[+c.slice(5) - 1]) { G.buyReq = UPG[+c.slice(5) - 1].id; return; }
    if (G.mode === 'pause') { if (k === 'Escape' || c === 'KeyP' || k === 'Enter') resumeGame(); else if (c === 'KeyR') startNight(); return; }
    if (G.mode === 'lost') { if (k === 'Enter') retryWatch(); else if (c === 'KeyR') startNight(); return; }
    if (G.mode === 'won') { if (k === 'Enter' || c === 'KeyR') startNight(); return; }
  });
  window.addEventListener('keyup', e => { IN.keys[e.code] = false; });
  window.addEventListener('blur', () => { IN.keys = {}; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
  document.addEventListener('gesturestart', e => e.preventDefault());
  soundBtn();
}
// a dead tree under a point (world px): its trunk and crown, generously
function treeAt(wx, wy) {
  let best = -1, bd = 1e9;
  S.trees.forEach((t, i) => { if (t.s) return; const hw = 6 + t.size * 2; if (wx > t.x - hw && wx < t.x + hw && wy > t.y - SPR.deadH[t.size] && wy < t.y + 5) { const d = Math.abs(wx - t.x) + Math.abs(wy - (t.y - 10)) * 0.5; if (d < bd) { bd = d; best = i; } } });
  return best;
}
// click or tap: a dead tree to chop it, the cabin to go to the stove, anywhere else to walk there
function tapAt(cx, cy) {
  if (S.black > 0) return;
  const [gx, gy] = toGame(cx, cy), wx = gx + CAM.x, wy = gy + CAM.y;
  const ti = treeAt(wx, wy);
  if (ti >= 0) { if (setGoal(S, 0, 0, 'chop', ti)) { VIEW.ring = { x: S.trees[ti].x, y: S.trees[ti].y + 2, t0: G.t }; sfx('click', 0.05); } return; }
  const onCabin = wx > CAB.x0 - 5 && wx < CAB.x1 + 5 && wy > CAB.y0 - 14 && wy < CAB.y1 && !(inside(S.p.x, S.p.y) && !atStove(wx, wy) && Math.hypot(wx - STOVE.fx, wy - STOVE.fy) > 26);
  if (onCabin) { if (setGoal(S, 0, 0, 'stove')) VIEW.ring = { x: STOVE.fx, y: STOVE.fy + 2, t0: G.t }; return; }
  if (setGoal(S, wx, wy, 'move')) VIEW.ring = { x: S.goal.x, y: S.goal.y, t0: G.t };
}
function readInput() {
  let dx = 0, dy = 0;
  for (const c in KEYDIR) if (IN.keys[c]) { dx += KEYDIR[c][0]; dy += KEYDIR[c][1]; }
  const pr = IN.press;
  if (pr && pr.stick) { const ddx = pr.x - pr.x0, ddy = pr.y - pr.y0, m = Math.hypot(ddx, ddy); if (m > 6) { dx = ddx / m; dy = ddy / m; } }
  const fire = G.fireReq, buy = G.buyReq; G.fireReq = false; G.buyReq = '';
  return { dx, dy, act: !!(IN.keys.KeyE || IN.keys.Space), fire, buy };
}
function soundBtn() { $('bSound').classList.toggle('off', !AU.musicOn); }
function controlsText() {
  $('ctl').innerHTML = IN.touch
    ? '<b>Drag</b> anywhere to walk, or <b>tap</b> where to go. <b>Tap</b> a dead tree to chop it. Build at the workbench in the cabin.'
    : '<span class="keys">WASD</span> or arrows to walk, <span class="keys">E</span> to chop, <span class="keys">F</span> to light a fire, <span class="keys">1</span>–<span class="keys">3</span> to build. Or <b>click</b> where to go and what to chop.';
  $('go').innerHTML = (IN.touch ? 'Tap to start' : 'Click to start') + '<kbd>Enter</kbd>';
  $('bestL').innerHTML = P.wins ? `Best night: ${'★'.repeat(P.best)}${'☆'.repeat(3 - P.best)} · survived ${P.wins} ${P.wins === 1 ? 'time' : 'times'}` : '';
}

// ---- HUD
const HUD = { cache: {} };
const setTxt = (id, v) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; $(id).textContent = v; } };
const setHtml = (id, v) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; $(id).innerHTML = v; } };
const setW = (id, v) => { const s = Math.round(v * 200) / 2 + '%'; if (HUD.cache[id] !== s) { HUD.cache[id] = s; $(id).style.width = s; } };
const setCls = (id, cls, on) => { const k = id + '.' + cls; if (HUD.cache[k] !== on) { HUD.cache[k] = on; $(id).classList.toggle(cls, on); } };
function hudUpdate() {
  if (G.mode === 'card') return;
  const h = clockH(S.t);
  setTxt('clk', fmtH(Math.min(h, TUNE.h1))); setTxt('watchN', h >= 31 ? 'Dawn' : WATCHES[S.watch].name); setTxt('tempV', Math.round(tempAt(h)) + '°');
  setHtml('hearts', [0, 1, 2].map(k => `<i class="${k < S.chances ? 'on' : ''}">&#9829;</i>`).join(''));
  setW('warmF', S.warmth / 100); setW('fireF', S.fuel / TUNE.fuelMax);
  setCls('warmB', 'low', S.warmth < 30 && !inside(S.p.x, S.p.y)); setCls('fireB', 'low', S.fuel < 22);
  const bu = boxUnits(); setTxt('boxV', bu ? `+${S.box.l * TUNE.logFuel + S.box.b * TUNE.branchFuel} in box` : '');
  setW('nightF', S.t / TUNE.night);
  const cells = []; for (let i = 0; i < S.carry.l; i++) cells.push('<i class="log"></i>'); for (let i = 0; i < S.carry.b; i++) cells.push('<i class="br"></i>');
  for (let i = weight(); i < capOf(); i++) cells.push('<i></i>');
  setHtml('carry', cells.join('')); setCls('carry', 'big', capOf() > TUNE.cap);
  setCls('hud', 'storm', stormOn() || nextStorm() < warnLead());
  const mmss = v => { v = Math.max(0, Math.ceil(v)); return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'); };
  setTxt('sunr', S.t < TUNE.night ? 'Sunrise in ' + mmss(TUNE.night - S.t) : 'Sunrise!');
  const st = TUNE.storms[S.stormIdx];
  setTxt('stormIn', st ? (S.storm ? 'Storm: ' + mmss(st[0] + st[1] - S.t) + ' left' : (S.stormIdx === TUNE.storms.length - 1 ? 'Great storm in ' : 'Storm in ') + mmss(st[0] - S.t)) : '');
  // the workbench, while you're in the cabin
  const ins = inside(S.p.x, S.p.y) && S.black <= 0;
  document.body.classList.toggle('incab', ins && G.mode === 'play');
  if (ins) {
    const have = S.box.l + S.carry.l; setTxt('benchW', `${have} log${have === 1 ? '' : 's'} to build with`);
    for (const u of UPG) {
      const own = upLv(S, u.id) > 0, b = $('up_' + u.id);
      setCls(b.id, 'own', own); setCls(b.id, 'poor', !own && have < u.cost);
      if (HUD.cache['up' + u.id] !== own) { HUD.cache['up' + u.id] = own; b.querySelector('em').textContent = own ? '✓ Built' : `${u.cost} logs`; }
    }
    if (HUD.benchH !== $('bench').offsetHeight) { HUD.benchH = $('bench').offsetHeight; document.body.style.setProperty('--benchH', HUD.benchH + 'px'); }
  }
  setCls('bFire', 'hide', !(G.mode === 'play' && !inside(S.p.x, S.p.y) && S.carry.l > 0 && S.black <= 0));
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
  runLater();
  // ---- the rules, in fixed steps
  if (G.mode === 'play') {
    G.acc += dt * G.fast; let n = 0;
    while (G.acc >= 1 / 60 && n++ < 40) {
      G.acc -= 1 / 60;
      const inp = G.bot ? G.bot(S) : readInput();
      const w0 = S.walk;
      step(S, 1 / 60, inp);
      // footprints in the snow, every few steps
      if (Math.floor(S.walk / 5) !== Math.floor(w0 / 5) && !inside(S.p.x, S.p.y)) {
        const dep = depthAt(S, S.p.x, S.p.y + 1);
        if (dep > 0.35) part({ k: 'puff', x: S.p.x + vr(-3, 3), y: S.p.y + 1, vx: vr(-8, 8), vy: vr(-14, -6), drag: 3, g: 30, life: vr(0.25, 0.45), c: tint(0.95, 0.97, 1, 0.85), s: dep > 0.65 ? 2 : 1 });
        G.printSide ^= 1; const p = S.p, side = G.printSide ? 1.5 : -1.5, horiz = p.face === 1;
        VIEW.prints.push({ x: p.x + (horiz ? 0 : side) - 1, y: p.y + (horiz ? side : 0), t: S.t, storm: stormOn() });
        if (VIEW.prints.length > 500) VIEW.prints.shift();
        sfx('step', 0.08, false, stormOn() ? 0.6 : 1);
      } else if (Math.floor(S.walk / 7) !== Math.floor(w0 / 7) && inside(S.p.x, S.p.y)) sfx('step', 0.1, true);
      handleEvents();
      if (G.mode !== 'play') break;
    }
  }
  sledUpdate(false);
  uploadSnow(S.snow, S.snowV);
  // ---- what's near you (for the glint and the tips)
  const p = S.p, ins = inside(p.x, p.y);
  G.nearTree = G.mode === 'play' && !ins && S.black <= 0 ? nearestTree(S, p.x, p.y, 15) : -1;
  tipsUpdate();
  // ---- the cabin's roof fades when you're inside
  VIEW.inA = damp(VIEW.inA, ins ? 1 : 0, 9, dt); if (Math.abs(VIEW.inA - (ins ? 1 : 0)) < 0.01) VIEW.inA = ins ? 1 : 0;
  // ---- weather, cold, the cat
  const storm = stormOn(), warnK = nextStorm() < warnLead() ? 0.25 : 0;
  VIEW.stormV = damp(VIEW.stormV, storm ? 1 : warnK, 1.2, dt); VIEW.gustV = damp(VIEW.gustV, S.gust > 0 ? 1 : 0, 2.5, dt);
  const wind = 0.15 + 0.5 * VIEW.gustV + 2.2 * VIEW.stormV;
  const cold = G.mode === 'play' && !ins && S.black <= 0 ? sat((35 - S.warmth) / 35) : 0;
  VIEW.shiver = cold > 0.4 ? 1 : 0;
  if (cold > 0.3 && G.t - G.heartT > 1.25 - 0.5 * cold) { G.heartT = G.t; sfx('heart', 0.3, 0.5 + 0.5 * cold); }
  if (G.mode === 'play' && S.fuel < 22 && S.fuel > 0) {
    G.meowT -= dt;
    if (G.meowT <= 0) { G.meowT = 3.6; const d = Math.hypot(p.x - 343, p.y - 356); sfx('meow', 1, ins ? 1 : Math.max(0.15, 1 - d / 260)); if (VIEW.inA > 0.5 || d < 120) pop('MEW', 343, 340, tint(1, 0.9, 0.8), 1, 1); }
  }
  // ---- the chimney smokes (thicker for a big fire, sparks when it roars)
  G.smokeT -= dt;
  if (G.smokeT <= 0 && S.fuel > 0) {
    const f = fireK(), [cx, cy] = chimneyXY(); G.smokeT = lerp(0.5, 0.12, f);
    part({ k: 'puff', x: cx + vr(-2, 2), y: cy, vx: vr(-3, 3), vy: vr(-12, -7), wind: 10, drag: 0.4, life: vr(2.2, 3.4), c: tint(0.62, 0.62, 0.7, 0.55 + 0.3 * f), s: 2, grow: 0.5, fade: 0.8 });
    if (f > 0.7 && Math.random() < 0.25) part({ k: 'spark', x: cx, y: cy, vx: vr(-6, 6), vy: vr(-30, -16), wind: 8, drag: 0.8, life: vr(0.6, 1.2), c: C.fireL, add: true });
  }
  // ---- fire pits crackle and smoke
  G.fireT -= dt;
  if (G.fireT <= 0 && S.fires.length) { G.fireT = 0.16; for (const f of S.fires) { if (Math.random() < 0.5) part({ k: 'spark', x: f.x + vr(-2, 2), y: f.y - 6, vx: vr(-6, 6), vy: vr(-26, -12), drag: 1, g: -6, life: vr(0.4, 0.9), c: C.fireL, add: true }); else part({ k: 'puff', x: f.x, y: f.y - 9, vx: vr(-2, 2), vy: vr(-9, -5), wind: 8, drag: 0.4, life: vr(1.2, 2), c: tint(0.6, 0.6, 0.68, 0.4), s: 2, grow: 0.4, fade: 0.8 }); } }
  // ---- the dark when you collapse; dawn
  G.dim = damp(G.dim, S.black > 0 ? 0.08 : 1, S.black > 0 ? 2.5 : 1.6, dt);
  for (const q of VIEW.flashes) q.life -= dt; VIEW.flashes = VIEW.flashes.filter(q => q.life > 0);
  if (G.shake > 0) G.shake -= dt;
  const [cdx, cdy] = camUpdate(dt);
  updateParts(dt, wind * (stormOn() ? 1 : 0.4));
  updateSnow(dt, Math.round(70 + 260 * VIEW.stormV + 30 * VIEW.gustV), wind, 1 + VIEW.stormV * 1.5, cdx, cdy);
  // ---- sound beds
  const fire = ins ? 0.35 + 0.65 * fireK() : 0.15 * fireK() * sat(1 - distHome(p.x, p.y) / 180);
  bedsSet(Math.min(1, 0.12 + 0.4 * VIEW.gustV + 0.9 * VIEW.stormV), ins, G.mode === 'card' ? 0.3 : fire, dt);
  musicPump(Math.max(VIEW.stormV, G.mode === 'lost' ? 1 : 0));
  // ---- draw
  const h = VIEW.fin ? TUNE.h1 + (G.t - VIEW.fin.t0) * 0.35 : clockH(S.t);
  let amb = ambientAt(h);
  if (VIEW.stormV > 0.01) amb = amb.map((v, k) => lerp(v, [0.12, 0.13, 0.2][k], VIEW.stormV * 0.6));
  const aur = S.aur ? sat((h - 27.6) / 0.6) * sat((29.6 - h) / 0.6) : 0;
  if (G.shake > 0) { CAM.x += Math.round(vr(-1, 1)); }
  drawWorld();
  drawSnow(1, wind);
  if (VIEW.stormV > 0.02) rect(0, 0, R.Vw, R.Vh, tint(0.75, 0.8, 0.92, 0.22 * VIEW.stormV));
  drawSnow(0, wind);
  drawHomeArrow();
  const samb = amb.map((v, k) => v * 1.12 + [0.02, 0.02, 0.04][k]);
  renderFrame({ t: G.t, cam: [CAM.x, CAM.y], amb, samb, aur, storm: VIEW.stormV, lights: sceneLights(G.t), flash: G.flash, cold: G.mode === 'play' && S.black <= 0 ? sat((40 - S.warmth) / 40) * (ins ? 0.5 : 1) : 0, dim: G.dim, tint: VIEW.fin ? [1 + 0.06 * sat((G.t - VIEW.fin.t0) / 3), 1, 1 - 0.08 * sat((G.t - VIEW.fin.t0) / 3)] : [1, 1, 1] });
  G.flash = Math.max(0, G.flash - dt * 1.4);
  hudUpdate();
  if (G.tipT > 0) { G.tipT -= dt; if (G.tipT <= 0) $('tip').classList.add('hide'); }
  if (G.toastT > 0) { G.toastT -= dt; if (G.toastT <= 0) $('toast').className = 'hide'; }
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}

window.stats = () => {
  const h = clockH(S.t), css = (x, y) => toCss(x - CAM.x, y - CAM.y).map(Math.round);
  return {
    mode: G.mode, t: +S.t.toFixed(2), clock: fmtH(h), h: +h.toFixed(2), watch: S.watch, fuel: +S.fuel.toFixed(1), warmth: +S.warmth.toFixed(1),
    carry: { ...S.carry }, box: { ...S.box }, chances: S.chances, storm: stormOn(), gust: S.gust > 0, inside: inside(S.p.x, S.p.y), atStove: atStove(S.p.x, S.p.y),
    p: { x: +S.p.x.toFixed(1), y: +S.p.y.toFixed(1) }, goal: S.goal ? S.goal.act : null, dead: S.dead, won: S.won, stars: starsFor(S), retries: G.retries,
    up: Object.assign({}, S.up), fires: S.fires.length, logs: S.stats.logs, felled: S.stats.felled, branches: S.stats.branches, looseLogs: S.logs.length, depth: +depthAt(S, S.p.x, S.p.y + 1).toFixed(2), collapses: S.stats.collapses, trees: S.trees.filter(t => !t.s).length, snaps: G.snaps.length,
    // where things are on screen (CSS px), for the smoke tests to click
    screen: { hero: css(S.p.x, S.p.y), stove: css(STOVE.fx, STOVE.fy), door: css(DOOR.x, DOOR.y), tree: (i => i >= 0 ? css(S.trees[i].x, S.trees[i].y - 10) : null)(nearestTree(S, S.p.x, S.p.y, 1e9)) },
    best: P.best, wins: P.wins, tips: Object.keys(G.tips),
    layout: { Vw: R.Vw, Vh: R.Vh, dps: R.dps, px: +R.px.toFixed(3), cam: [CAM.x, CAM.y] }, audio: audioState(), route: routeState(), music: AU.musicOn, touch: IN.touch,
    perf: { fps: PERF.fps, frameMs: PERF.ms, worstMs: PERF.worst, cpuMs: PERF.cpu, drawCalls: R.draws, quads: R.quads, particles: PARTS.length, res: `${R.Vw}x${R.Vh}`, dps: R.dps, dpr: R.dpr },
  };
};
