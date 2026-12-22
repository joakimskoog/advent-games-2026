// =====================================================================================
//  The game: modes (card -> play <-> pause; the end of an hour -> its card: on to the next hour, or try it again;
//  after 20:00 the evening's card), the hour's events turned into sound, light, particles and words, input (tap or
//  click a toy, a paper, a ribbon, a customer or the bin; tap anywhere to fold; keys too), the HTML HUD, the tip line
//  and the toasts, saved progress, and stats() for the tests.
// =====================================================================================
const SEED = 22;
const PERF = { last: 0, acc: 0, frames: 0, fps: 60, ms: 16.7, cpu: 0, worst: 0, worstAcc: 0 };
const G = { mode: 'card', t: 0, q: [], acc: 0, flash: 0, dim: 1, fast: 1, tips: {}, tipT: 0, toastT: 0, bot: null, req: [], taps: [], undo: false, tickT: 0, evening: [], from: 0 };
function later(dt, fn, tag) { G.q.push({ at: G.t + dt, fn, tag }); }
function runLater() { if (!G.q.length) return; const due = G.q.filter(e => e.at <= G.t); G.q = G.q.filter(e => e.at > G.t); for (const e of due) e.fn(); }

// ---- progress, kept between visits: the best stars for each hour, the furthest hour reached, evenings finished
const SAVE_KEY = 'advent26-day22';
const P = { best: [0, 0, 0, 0], reached: 0, wins: 0, tries: 0 };
function loadProgress() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    if (Array.isArray(d.best)) P.best = HOURS.map((_, i) => clamp(d.best[i] | 0, 0, 3));
    P.reached = clamp(d.reached | 0, 0, HOURS.length - 1); P.wins = Math.max(0, d.wins | 0); P.tries = Math.max(0, d.tries | 0);
    AU.musicOn = localStorage.getItem('advent26-day22-music') !== '0';
  } catch (e) {}
}
function saveProgress() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(P)); } catch (e) {} }

function setMode(m) { G.mode = m; document.body.classList.remove('card', 'play', 'pause', 'result', 'won'); document.body.classList.add(m); }
const fmtH = (h, m = 0) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
const clockOf = () => { const m = Math.min(59, Math.floor(S.t / S.H.len * 60)); return fmtH(S.H.h, m); };

// ---- an hour
function resetView() {
  VIEW.flashes = []; VIEW.taps = []; VIEW.cust = {}; VIEW.binLumps = 0; VIEW.hover = null;
  PARTS.length = 0; POPS.length = 0; G.q = G.q.filter(e => e.tag === 'keep'); G.req = []; G.taps = []; G.undo = false;
  G.dim = 1; G.flash = 0; G.acc = 0; HUD.cache = {};
}
function startHour(i) {
  newHour(i, SEED + P.tries); P.tries++; P.reached = Math.max(P.reached, i); saveProgress();
  resetView(); setMode('play'); hideCards(); hudPlace();
  const H = HOURS[i];
  toast(`${fmtH(H.h)} · ${H.name}`, 3, 'big');
  later(0.3, () => sfx('strike', 1, H.h - 12));
  if (i === 0) tip(IN.touch ? 'Customers show what they want in a bubble: the toy, and how to wrap it. Tap the toy they want.' : 'Customers show what they want in a bubble: the toy, and how to wrap it. Click the toy they want.', 8);
  else tip(H.news + ` Goal: ${H.goal} coins.`, 7);
}
function startGame(from = 0) {
  if (G.mode !== 'card') return;
  audioUnlock(); bedsOn(); musicStart(2.5);
  G.evening = []; G.from = from; G.santa = 0;
  startHour(from);
}
function hideCards() { for (const id of ['card', 'pause', 'result', 'won']) $(id).classList.add('hide'); }
function pauseGame() { if (G.mode !== 'play') return; setMode('pause'); $('pause').classList.remove('hide'); }
function resumeGame() { if (G.mode !== 'pause') return; hideCards(); setMode('play'); }
function restartEvening() { hideCards(); G.evening = []; G.from = 0; G.santa = 0; startHour(0); }

// ---- the end of the hour: its card
function showResult() {
  const H = S.H, st = starsOf(S), last = S.hour === HOURS.length - 1;
  setMode('result');
  if (S.passed) { P.best[S.hour] = Math.max(P.best[S.hour], st); G.evening[S.hour] = Math.max(G.evening[S.hour] || 0, st); if (!last) P.reached = Math.max(P.reached, S.hour + 1); saveProgress(); }
  $('resT').textContent = S.passed ? (last ? 'Closing time!' : `${H.name}: done!`) : 'Not enough coins';
  $('resD').textContent = `${fmtH(H.h)} – ${fmtH(H.h + 1)}`;
  $('resS').innerHTML = [0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">★</i>`).join('');
  $('resM').innerHTML = `<b>${S.coins}</b> coins · goal ${H.goal}` + (S.passed && st < 3 ? ` · <span class="dim">${H.stars[st]} for ${'★'.repeat(st + 1)}</span>` : '');
  const s = S.stats;
  $('resB').innerHTML = `<span><b>${s.gifts}</b> ${s.gifts === 1 ? 'gift' : 'gifts'}</span><span><b>${s.neat}</b> neat</span><span><b>${s.served}</b> happy</span>` + (s.walkouts ? `<span><b>${s.walkouts}</b> walked off</span>` : '') + (s.botched ? `<span><b>${s.botched}</b> lumpy</span>` : '');
  if (H.santa) $('resB').innerHTML += s.santa === 2 ? '<span><b>Santa</b> happy</span>' : '<span><b>Santa</b> left without his gifts</span>';
  if (H.santa) G.santa = Math.max(G.santa || 0, s.santa === 2 ? 2 : 1);
  $('resH').textContent = S.passed ? (st === 3 ? 'Perfect! The whole square is talking about you.' : 'Neat folds and quick service earn tips: more coins, more stars.')
    : (s.botched > 1 ? 'Tap in time to fold: three hits in the green. Mashing crumples the paper.' : s.walkouts > 1 ? 'Serve whoever has the fewest hearts first, and tap ahead: the elf remembers three things.' : 'Read each order closely: the toy, the paper, the ribbon. Then tap ahead so the elf never waits.');
  const next = $('resNext'), again = $('resAgain');
  if (S.passed) { next.style.display = ''; next.innerHTML = (last ? 'See the evening' : `On to ${fmtH(H.h + 1)}`) + '<kbd>Enter</kbd>'; again.innerHTML = 'Play the hour again<kbd>R</kbd>'; again.className = 'alt'; }
  else { next.style.display = 'none'; again.innerHTML = 'Try again<kbd>Enter</kbd>'; again.className = ''; }
  $('result').classList.remove('hide');
}
function resultNext() {
  if (G.mode !== 'result') return;
  if (!S.passed) return startHour(S.hour);
  if (S.hour === HOURS.length - 1) return showWon();
  startHour(S.hour + 1);
}
function showWon() {
  setMode('won'); hideCards(); P.wins++; saveProgress();
  const tot = G.evening.reduce((a, b) => a + (b || 0), 0), all = G.from === 0;
  $('wonS').innerHTML = HOURS.map((H, i) => `<span class="hr"><em>${fmtH(H.h)}</em><span>${[0, 1, 2].map(k => `<i class="${k < (G.evening[i] || 0) ? 'on' : ''}">★</i>`).join('')}</span></span>`).join('');
  $('wonM').innerHTML = all ? `<b>${tot}</b> of 12 stars tonight.` : `<b>${tot}</b> stars.`;
  const happy = G.santa === 2;
  $('wonH').textContent = happy ? (tot >= 12 ? 'Twelve stars, and Santa flew off with his three gifts. Two more sleeps to Christmas Eve. God jul!' : 'Santa flew off with his three gifts, the market closes, the lights stay on. Two more sleeps to Christmas Eve. God jul!')
    : 'Santa had to fly off without all his gifts. Play 19:00 again to send him off happy!';
  $('wonHour').style.display = happy ? 'none' : '';
  $('wonAgain').className = happy ? '' : 'alt'; $('wonAgain').innerHTML = 'Play the evening again<kbd>' + (happy ? 'Enter' : 'R') + '</kbd>';
  $('won').classList.remove('hide');
  sfx('win', 1); later(0.6, () => sfx('santa', 1));
}

// ---- the hour's events
function handleEvents() {
  for (const e of S.ev) {
    switch (e.k) {
      case 'step': sfx('ding', 0.05); VIEW.bellT = 0.4; VIEW.cust[e.cid] = { moodT: 0, mood: 0, pop: 1 }; later(0.05, () => sfx('order', 0.2)); if (e.kind === 'santa') { toast('Three gifts for Santa before 20:00, and he tips 10 coins!', 5, 'big'); tip('Santa leaves at 20:00: his hearts count down to closing time.', 7); } break;
      case 'arrive': break;
      case 'turned': if (!G.tips.turned) { G.tips.turned = true; tip('The line is full, so people walk on by. Serve faster!', 5); } break;
      case 'queued': { sfx('click', 0.02); const a = e.a; VIEW.taps.push({ box: targetBox(a.k, a.k === 'give' ? a.v : Math.max(0, avail(S, a.k).indexOf(a.v))), c: tint(1, 0.9, 0.5), life: 0.3 }); break; }
      case 'fail': {
        sfx('nope', 0.1);
        const msg = { full: 'The elf can only remember three things.', folding: '', locked: 'Not on the racks yet!', nobody: 'Nobody there.', busy: 'The table is busy. Finish that gift first (or bin it).', lumpy: 'Bin the lumpy one first.', noToy: 'Put a toy on the table first.', noGift: 'There\'s no gift on the table.', notReady: 'That gift isn\'t finished yet.', empty: 'The table is empty.' }[e.why];
        if (msg) { pop(e.why === 'full' ? 'BUSY' : 'NO', S.elf.x, S.elf.y - 30, tint(1, 0.6, 0.55), 1, 0.8); if (!G.tips['f' + e.why] || e.why === 'busy') { G.tips['f' + e.why] = true; tip(msg, 4); } }
        if (e.a && e.a.k) VIEW.taps.push({ box: targetBox(e.a.k, e.a.k === 'give' ? e.a.v : Math.max(0, avail(S, e.a.k).indexOf(e.a.v))), c: tint(1, 0.35, 0.3), life: 0.3 });
        break;
      }
      case 'grab': sfx(e.a.k === 'toy' ? 'grabToy' : e.a.k === 'paper' ? 'grabPaper' : 'grabRibbon', 0.03); break;
      case 'place': sfx('place', 0.03); poof(TABLE_X, ROW0 + 12, 3, tint(1, 0.95, 0.85, 0.6), 2, 8); if (!G.tips.place) { G.tips.place = true; tip(IN.touch ? 'Now tap the paper they asked for.' : 'Now click the paper they asked for.', 6); } break;
      case 'paper': sfx('layPaper', 0.05); break;
      case 'foldStart': if (!G.tips.fold) { G.tips.fold = true; tip(IN.touch ? 'Fold! Tap anywhere when the white marker is in the green. Three times.' : 'Fold! Click (or press Space) when the white marker is in the green. Three times.', 7); } break;
      case 'foldHit': sfx('foldHit', 0.02, e.n); buzz(14); sparkles(TABLE_X - 12 + e.n * 6, ROW0 + 6, 4, [C.white, C.goldL], 16, 0.4); G.flash = Math.max(G.flash, 0.04); break;
      case 'foldMiss': sfx('foldMiss', 0.05); buzz([28, 50, 28]); pop(e.idle ? 'TOO SLOW' : e.mash ? 'TOO FAST' : e.early ? 'EARLY' : 'LATE', TABLE_X, ROW0 - 26, tint(1, 0.55, 0.5), 1, 0.8); if (e.mash && !G.tips.mash) { G.tips.mash = true; tip('Easy! Tapping too fast crumples the paper. One tap each time the marker is in the green.', 6); } break;
      case 'folded': sfx('folded', 0.05, e.neat); if (e.neat) { pop('NEAT!', TABLE_X, ROW0 - 26, tint(0.6, 1, 0.65), 1, 1); sparkles(TABLE_X, ROW0 + 6, 10, [C.white, C.goldL, C.greenL], 26, 0.7); }
        if (!G.tips.folded) { G.tips.folded = true; tip(IN.touch ? 'Wrapped! Now tap the ribbon.' : 'Wrapped! Now click the ribbon.', 5); } break;
      case 'tie': sfx('tie', 0.05); sparkles(TABLE_X, ROW0 + 2, 6, [C.white, C.goldL], 18, 0.5); if (!G.tips.tie) { G.tips.tie = true; tip(IN.touch ? 'Done! Tap the customer to hand it over.' : 'Done! Click the customer to hand it over.', 6); } break;
      case 'lift': sfx('lift', 0.05); break;
      case 'botch': {
        sfx('crumple', 0.1); G.shake = 0.15; buzz(90);
        pop({ crumple: 'CRUMPLED', double: 'DOUBLE WRAPPED', bare: 'NO PAPER!', twice: 'TWO BOWS?' }[e.why] || 'LUMPY', TABLE_X, ROW0 - 26, tint(1, 0.5, 0.45), 1, 1.2);
        burst(TABLE_X, ROW0 + 6, 8, [C.paperS, C.cream, C.kraft], 30, 20, 120, 0.5);
        if (!G.tips.botch) { G.tips.botch = true; tip(IN.touch ? 'Lumpy! Nobody wants that. Tap the bin to clear the table.' : 'Lumpy! Nobody wants that. Click the bin to clear the table.', 7); }
        break;
      }
      case 'give': {
        const x = SLOT_X[e.i], V = VIEW.cust[e.cid]; if (V) { V.moodT = 1.2; V.mood = 1; }
        sfx('coins', 0.05, Math.min(5, 1 + e.hearts)); later(0.15, () => sfx('thanks', 0.1));
        pop('+' + e.gain, x, COUNTER_Y - 44, tint(1, 0.88, 0.4), 1, 1.2);
        sparkles(x, COUNTER_Y - 8, 10, [C.goldL, C.gold, C.white], 26, 0.8);
        VIEW.flashes.push({ x, y: COUNTER_Y - 6, r: 40, k: 0.6, life: 0.5, max: 0.5, c: [1, 0.85, 0.5] });
        if (e.all && e.kind === 'santa') { toast('HO HO HO! Santa tips ten coins!', 3, 'big'); sfx('santa', 1); }
        else if (e.all && !G.tips.ahead && S.stats.served >= 1) { G.tips.ahead = true; later(1.5, () => tip(IN.touch ? 'Tip: you can tap ahead. The elf remembers three things (the numbers show the order).' : 'Tip: you can click ahead. The elf remembers three things (the numbers show the order).', 7)); }
        if (e.hearts === 3 && e.neat && !G.tips.tips) { G.tips.tips = true; }
        break;
      }
      case 'reject': {
        const V = VIEW.cust[e.cid]; if (V) { V.moodT = 1.4; V.mood = -1; }
        sfx('hmph', 0.1); pop('NOT MINE', SLOT_X[e.i], COUNTER_Y - 44, tint(1, 0.55, 0.5), 1, 1.1);
        if (!G.tips.reject) { G.tips.reject = true; tip('That\'s not what they ordered. Check the toy, the paper and the ribbon in their bubble.', 6); }
        break;
      }
      case 'gone': pop('GONE', SLOT_X[e.i], COUNTER_Y - 30, tint(0.8, 0.8, 0.9), 1, 0.9); break;
      case 'walkout': sfx('grumble', 0.2); pop('HMPF!', SLOT_X[e.i], COUNTER_Y - 40, tint(1, 0.5, 0.45), 1, 1.1); if (!G.tips.walk) { G.tips.walk = true; tip('They ran out of hearts and left. Serve whoever has the fewest hearts first.', 7); } break;
      case 'bin': sfx('bin', 0.05); if (e.botch) VIEW.binLumps++; poof(colX('bin'), ROW0 + 8, 4, tint(0.9, 0.85, 0.75, 0.6), 2, 10); break;
      case 'back': sfx('place', 0.03); break;
      case 'undo': sfx('click', 0.02); break;
      case 'rush': toast('The carol singers by the tree have finished: here comes the crowd!', 4, 'warn'); sfx('rush', 1); break;
      case 'quiet': {
        const H = S.H, m = Math.round(H.santa / H.len * 60);
        toast(`Sleigh bells! Santa lands at ${fmtH(H.h, m)}. Finish your orders!`, 6, 'warn');
        tip('Nobody new comes now. Finish what the customers at the counter want before Santa lands: then they make way for him.', 9);
        VIEW.sleigh = { t0: G.t, dur: 6, up: false }; sfx('sleigh', 1); later(1.2, () => sfx('sleigh', 1));
        break;
      }
      case 'santa': sfx('santa', 1); popScreen('HO HO HO!', R.Vw / 2, Math.round(R.coreY + 30), tint(1, 0.85, 0.5), 2, 1.6); G.flash = Math.max(G.flash, 0.2); toast('Everyone makes way for Santa!', 2.5, 'big'); break;
      case 'makeWay': break;
      case 'lastCall': toast('Last customers of the hour', 2.5); break;
      case 'end': {
        sfx(e.passed ? 'win' : 'lose', 1); G.flash = e.passed ? 0.3 : 0;
        popScreen(e.passed ? fmtH(S.H.h + 1) : 'TIME', R.Vw / 2, Math.round(R.coreY + 40), e.passed ? tint(1, 0.9, 0.6) : tint(1, 0.6, 0.55), 2, 2);
        // Santa served: his sleigh takes off into the night before the card
        if (S.H.santa && S.stats.santa === 2) { later(0.8, () => { VIEW.sleigh = { t0: G.t, dur: 5, up: true }; sfx('sleigh', 1); sfx('santa', 1); }); later(1.6, () => sfx('sleigh', 1)); later(5.6, showResult); }
        else later(1.4, showResult);
        break;
      }
    }
  }
  S.ev.length = 0;
}

// ---- the tip line and the toasts
function tip(text, secs = 6) { $('tipT').textContent = text; $('tip').classList.remove('hide'); G.tipT = secs; }
function toast(text, secs = 2.5, kind = '') { const el = $('toast'); $('toastT').textContent = text; el.className = kind; G.toastT = secs; }

// ---- input: a tap (or click) does one thing; while folding, any tap is a fold
const IN = { touch: false, keys: {} };
const KEYS = { KeyQ: ['toy', 0], KeyW: ['toy', 1], KeyE: ['toy', 2], KeyA: ['paper', 0], KeyS: ['paper', 1], KeyD: ['paper', 2], KeyZ: ['ribbon', 0], KeyX: ['ribbon', 1], KeyC: ['ribbon', 2], Digit1: ['give', 0], Digit2: ['give', 1], Digit3: ['give', 2], KeyB: ['bin', 0] };
function request(h) {
  if (!h || G.mode !== 'play' || S.done) return;
  if (S.fold) { foldTapAt(); return; }
  if (h.k === 'table') { if (S.table && S.table.botch) G.req.push({ k: 'bin' }); else { sfx('nope', 0.2); tip(IN.touch ? 'Tap the toy, then the paper, then the ribbon: the elf brings them to the table.' : 'Click the toy, then the paper, then the ribbon: the elf brings them to the table.', 5); } return; }
  if (h.k === 'toy' || h.k === 'paper' || h.k === 'ribbon') { if (!h.v || !avail(S, h.k).includes(h.v)) { sfx('nope', 0.1); tip('Not on the racks yet!', 2.5); return; } }
  G.req.push(h.k === 'bin' ? { k: 'bin' } : { k: h.k, v: h.v });
}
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
    if (G.mode !== 'play' || G.bot) return;
    if (e.button === 2) { G.undo = true; return; }
    const [gx, gy] = toGame(e.clientX, e.clientY);
    if (S.fold) { foldTapAt(e.timeStamp); return; }
    request(hitAt(gx + CAM.x, gy + CAM.y));
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || G.mode !== 'play') { VIEW.hover = null; return; }
    const [gx, gy] = toGame(e.clientX, e.clientY), h = hitAt(gx + CAM.x, gy + CAM.y);
    VIEW.hover = h && (h.k !== 'give' || atCounter(S.slots[h.v])) ? h : null;
    cv.style.cursor = VIEW.hover || S.fold ? 'pointer' : '';
  });
  cv.addEventListener('pointerleave', () => { VIEW.hover = null; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  $('go').addEventListener('click', () => startGame(0));
  $('goOn').addEventListener('click', () => startGame(P.reached));
  $('resume').addEventListener('click', resumeGame);
  $('restartP').addEventListener('click', () => { if (G.mode === 'pause') startHour(S.hour); });
  $('quitP').addEventListener('click', () => { if (G.mode === 'pause') restartEvening(); });
  $('resNext').addEventListener('click', resultNext);
  $('resAgain').addEventListener('click', () => { if (G.mode === 'result') startHour(S.hour); });
  $('wonAgain').addEventListener('click', () => { if (G.mode === 'won') restartEvening(); });
  $('wonHour').addEventListener('click', () => { if (G.mode === 'won') { hideCards(); startHour(3); } });
  $('bPause').addEventListener('click', () => { sfx('click'); if (G.mode === 'play') pauseGame(); else resumeGame(); });
  $('bUndo').addEventListener('click', () => { if (G.mode === 'play') G.undo = true; });
  $('bSound').addEventListener('click', () => { musicToggle(!AU.musicOn); soundBtn(); });
  for (const id of ['bPause', 'bSound', 'bUndo']) $(id).addEventListener('pointerdown', e => e.stopPropagation());
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, c = e.code;
    if (c === 'Space' || c === 'Backspace') e.preventDefault();
    if (e.repeat) return;
    if (G.mode === 'card') { if (k === 'Enter' || k === ' ') { e.preventDefault(); startGame(0); } return; }
    if (c === 'KeyM') { musicToggle(!AU.musicOn); soundBtn(); return; }
    if (G.mode === 'play') {
      if (k === 'Escape' || c === 'KeyP') { e.preventDefault(); pauseGame(); return; }
      if (G.bot) return;
      if (c === 'Space' || k === 'Enter') { if (S.fold) foldTapAt(e.timeStamp); return; }
      if (c === 'Backspace' || c === 'Delete') { G.undo = true; return; }
      const m = KEYS[c];
      if (m) { if (S.fold) { foldTapAt(e.timeStamp); return; } const [kk, v] = m; request(kk === 'give' ? { k: 'give', v } : kk === 'bin' ? { k: 'bin' } : { k: kk, v: [TOYS, PAPERS, RIBBONS][['toy', 'paper', 'ribbon'].indexOf(kk)][v] }); }
      return;
    }
    if (G.mode === 'pause') { if (k === 'Escape' || c === 'KeyP' || k === 'Enter') resumeGame(); else if (c === 'KeyR') startHour(S.hour); return; }
    if (G.mode === 'result') { if (k === 'Enter' || k === ' ') { e.preventDefault(); resultNext(); } else if (c === 'KeyR') startHour(S.hour); return; }
    if (G.mode === 'won') { if (k === 'Enter' && G.santa !== 2) { hideCards(); startHour(3); } else if (k === 'Enter' || c === 'KeyR') restartEvening(); return; }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
  document.addEventListener('gesturestart', e => e.preventDefault());
  soundBtn();
}
// a fold tap, stamped with when it really happened (a stamp that doesn't look like this page's clock is ignored)
function foldTapAt(stamp) { const now = performance.now(); G.taps.push(stamp > now - 250 && stamp <= now + 1 ? stamp : now); }
function readInput() {
  const now = performance.now();
  const inp = { acts: G.req, tap: G.taps.map(st => clamp((now - st) / 1000, 0, 0.1) * G.fast), undo: G.undo };
  G.req = []; G.taps = []; G.undo = false;
  return inp;
}
// a short buzz on phones that can (Android; iPhones ignore it)
function buzz(p) { if (!IN.touch || G.bot || !navigator.vibrate || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return; try { navigator.vibrate(p); } catch (e) {} }
function soundBtn() { $('bSound').classList.toggle('off', !AU.musicOn); }
function controlsText() {
  $('ctl').innerHTML = IN.touch
    ? '<b>Tap</b> the toy, the paper and the ribbon in the order. <b>Tap anywhere</b> in time to fold. <b>Tap</b> the customer to hand it over.'
    : '<b>Click</b> the toy, the paper and the ribbon in the order, click in time to fold, click the customer to hand it over. Or keys: <span class="keys">Q W E</span> toys, <span class="keys">A S D</span> papers, <span class="keys">Z X C</span> ribbons, <span class="keys">Space</span> fold, <span class="keys">1 2 3</span> customers, <span class="keys">B</span> bin.';
  $('go').innerHTML = (IN.touch ? 'Open the stall' : 'Open the stall') + '<kbd>Enter</kbd>';
  const r = P.reached; $('goOn').style.display = r > 0 ? '' : 'none'; $('goOn').textContent = `Start at ${fmtH(HOURS[r].h)}`;
  const tot = P.best.reduce((a, b) => a + b, 0);
  $('bestL').innerHTML = tot ? `Best: ${HOURS.map((H, i) => `${fmtH(H.h)} ${'★'.repeat(P.best[i])}${'☆'.repeat(3 - P.best[i])}`).join(' · ')}` : '';
}

// ---- HUD
const HUD = { cache: {} };
const setTxt = (id, v) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; $(id).textContent = v; } };
const setHtml = (id, v) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; $(id).innerHTML = v; } };
const setW = (id, v) => { const s = Math.round(sat(v) * 1000) / 10 + '%'; if (HUD.cache[id] !== s) { HUD.cache[id] = s; $(id).style.width = s; } };
const setCls = (id, cls, on) => { const k = id + '.' + cls; if (HUD.cache[k] !== on) { HUD.cache[k] = on; $(id).classList.toggle(cls, on); } };
function hudUpdate() {
  if (G.mode === 'card' || !S.H) return;
  const H = S.H, top = H.stars[2] * 1.12;
  setTxt('clk', clockOf()); setTxt('hourN', H.name);
  setW('timeF', S.t / H.len); setCls('timeB', 'low', H.len - S.t < 10 && G.mode === 'play');
  setCls('mS', 'on', !!H.santa); if (H.santa && HUD.cache.mSl !== H.h) { HUD.cache.mSl = H.h; $('mS').style.left = (H.santa / H.len * 100) + '%'; }
  setTxt('coinV', String(S.coins)); setTxt('goalV', `goal ${H.goal}`);
  setW('coinF', S.coins / top); setCls('coinB', 'met', S.coins >= H.goal);
  if (HUD.cache.marks !== H.h) { HUD.cache.marks = H.h; H.stars.forEach((v, k) => { $('m' + k).style.left = (v / top * 100) + '%'; }); }
  const st = starsOf(S); setHtml('hstars', [0, 1, 2].map(k => `<i class="${k < st ? 'on' : ''}">★</i>`).join(''));
  setCls('bUndo', 'hide', !(G.mode === 'play' && S.q.length > 0 && !G.bot));
}

// ---- on a tall phone the HUD comes down out of the empty sky to sit just above the stall, where the eyes are; the tip
// goes above it and the toast at the top (when there's room; on a short screen they keep to the top as before)
function hudPlace() {
  const st = document.body.style, clear = () => { for (const k of ['--hud-top', '--tip-bot', '--toast-top']) st.removeProperty(k); };
  if (R.side) return clear();
  const ph = Math.max($('clockP').offsetHeight, $('coinP').offsetHeight) || 90, safe = R.ins ? R.ins.t : 0;
  const coreTop = R.coreY * R.px, top = Math.round(Math.max(safe + 8, coreTop - ph - 20));
  if (top - safe < 130) return clear();
  st.setProperty('--hud-top', top + 'px');
  st.setProperty('--tip-bot', (innerHeight - top + 10) + 'px');
  st.setProperty('--toast-top', (safe + 12) + 'px');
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
  if (G.mode === 'play' && !S.done) {
    G.acc += dt * G.fast; let n = 0;
    while (G.acc >= 1 / 60 && n++ < 60) {
      G.acc -= 1 / 60;
      step(S, 1 / 60, G.bot ? G.bot(S) : readInput());
      handleEvents();
      if (S.done) break;
    }
    // the last ten seconds tick
    const left = S.H.len - S.t;
    if (left < 10 && left > 0 && Math.ceil(left) !== G.tickT) { G.tickT = Math.ceil(left); sfx('tick', 0.2); }
  }
  // ---- the scene's small lives
  for (const id in VIEW.cust) { const V = VIEW.cust[id]; if (V.moodT > 0) V.moodT -= dt; if (V.pop > 0) V.pop = Math.max(0, V.pop - dt * 4); }
  for (const q of VIEW.taps) q.life -= dt; VIEW.taps = VIEW.taps.filter(q => q.life > 0);
  for (const q of VIEW.flashes) q.life -= dt; VIEW.flashes = VIEW.flashes.filter(q => q.life > 0);
  if (VIEW.bellT > 0) VIEW.bellT -= dt;
  if (G.shake > 0) G.shake -= dt;
  walkersUpdate(dt);
  updateParts(dt, 0.1);
  updateSnow(dt, 46, 0.05, 0.6);
  // ---- sound beds
  const crowd = S.H ? sat((S.slots.filter(Boolean).length + S.line.length) / 5 + (S.rushOn ? 0.4 : 0)) : 0.3;
  bedsSet(G.mode === 'card' ? 0.4 : 0.35 + 0.65 * crowd, dt);
  musicPump(G.mode === 'result' && !S.passed ? 1 : 0);
  // ---- draw
  camPlace();
  if (G.shake > 0) CAM.x += Math.round(vr(-1, 1));
  drawScene(G.t);
  const n = nightK(), amb = [lerp(0.5, 0.3, n), lerp(0.48, 0.32, n), lerp(0.66, 0.52, n)];
  renderFrame({ t: G.t, cam: [CAM.x, CAM.y], amb, ambIn: [0.36, 0.28, 0.24], samb: [0.6, 0.57, 0.62], dusk: 1 - n, lights: sceneLights(G.t), flash: G.flash, dim: G.dim, tint: [1, 1, 1] });
  G.flash = Math.max(0, G.flash - dt * 1.6);
  hudUpdate();
  if (G.tipT > 0) { G.tipT -= dt; if (G.tipT <= 0) $('tip').classList.add('hide'); }
  if (G.toastT > 0) { G.toastT -= dt; if (G.toastT <= 0) $('toast').className = 'hide'; }
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}

window.stats = () => {
  const css = (x, y) => toCss(x - CAM.x, y - CAM.y).map(Math.round), box = (k, v) => { const b = targetBox(k, v); return css(b[0] + b[2] / 2, b[1] + b[3] / 2); };
  return {
    mode: G.mode, hour: S.hour, h: S.H ? S.H.h : 0, t: S.t != null ? +S.t.toFixed(2) : 0, clock: S.H ? clockOf() : '', coins: S.coins, goal: S.H ? S.H.goal : 0, stars: S.H ? starsOf(S) : 0, passed: S.passed, done: S.done,
    q: S.q ? S.q.map(a => a.k + (a.v != null ? ':' + a.v : '')) : [], cur: S.cur ? S.cur.a.k : null, fold: S.fold ? { t: +S.fold.t.toFixed(2), hits: S.fold.hits, miss: S.fold.miss, pos: +foldPos(S.fold).toFixed(3), zone: +S.fold.zone.toFixed(3), w: foldZone(S) } : null,
    table: S.table ? { ...S.table } : null, carry: S.elf ? S.elf.carry && S.elf.carry.t : null,
    slots: S.slots ? S.slots.map(c => c ? { id: c.id, st: c.st, kind: c.kind, hearts: hearts(c), lines: c.lines.map(l => ({ ...l })) } : null) : [], line: S.line ? S.line.length : 0,
    statsH: S.stats ? { ...S.stats } : null, guide: S.H ? guideTarget() : null, ready: S.H ? !!readyGift() : false, best: P.best.slice(), santa: G.santa || 0, sleigh: !!VIEW.sleigh, reached: P.reached, wins: P.wins, tips: Object.keys(G.tips), evening: G.evening.slice(),
    // where things are on screen (CSS px), for the smoke tests to tap
    screen: S.H ? { toy: [0, 1, 2].map(i => box('toy', i)), paper: [0, 1, 2].map(i => box('paper', i)), ribbon: [0, 1, 2].map(i => box('ribbon', i)), bin: box('bin'), table: box('table'), give: [0, 1, 2].map(i => css(SLOT_X[i], COUNTER_Y - 14)), elf: css(S.elf.x, S.elf.y - 10), core: [css(0, 0), css(CW, CH)] } : null,
    layout: { Vw: R.Vw, Vh: R.Vh, dps: R.dps, px: +R.px.toFixed(3), side: R.side, core: [R.coreX, R.coreY] }, audio: audioState(), route: routeState(), music: AU.musicOn, touch: IN.touch,
    perf: { fps: PERF.fps, frameMs: PERF.ms, worstMs: PERF.worst, cpuMs: PERF.cpu, drawCalls: R.draws, quads: R.quads, particles: PARTS.length, res: `${R.Vw}x${R.Vh}`, dps: R.dps, dpr: R.dpr },
  };
};
