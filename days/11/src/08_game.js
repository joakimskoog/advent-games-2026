// =====================================================================================
//  The game: modes (card -> play -> over | pay -> results), the playback of each round, turning
//  presses into light and sound, a strand lit for every cleared round, the gentle end of a run,
//  the payoff (the tree lights up to O Tannenbaum), the HTML HUD and status line (written only
//  when values change), input (taps, clicks, number keys) and stats() for tests and perf.
// =====================================================================================
const PERF = { last: 0, acc: 0, frames: 0, fps: 60, ms: 16.7, cpu: 0, worst: 0, worstAcc: 0 };
const G = {
  mode: 'card', t: 0, fast: 1, round: 0, seq: null, played: [], q: [],
  strand: new Array(GOAL).fill(null), full: new Array(GOAL).fill(null), balls: new Array(PERFECT - GOAL).fill(null), perfect: null,
  win: [], lamps: null, starLit: null, treeLit: false,
  glow: 0, glowTo: 0, warm: 0, warmTo: 0, focus: 1, focusTo: 1, dim: 1, dimTo: 1, flash: 0, snow: 80, pay: null,
  overT: 0, resT: 0, res: null, attract: 1, showKeys: false,
  helper: { pose: null, until: 0, hopT: -1, hopDur: 0.4, hopH: 0, face: 1 },
};
// each bulb's look: v (how lit, 0..1), hold (fingers or keys on it), until (lit until), t0 (last press, for the pop), ring, dull (wrong), shake
const BL = [...Array(NB)].map(() => ({ v: 0, hold: 0, until: 0, t0: -9, kick: 1, ring: -1, dull: 0, shake: 0 }));
const nextSeed = () => (DEV && PARAMS.has('seed') && G.round === 0) ? +PARAMS.get('seed') | 0 : ((Date.now() ^ (G.round * 2654435761)) >>> 0) % 1000000 + 1;
// a tiny scheduler on the game clock (follows ?fast, pauses with the tab)
function later(dt, fn) { G.q.push({ at: G.t + dt, fn }); }
function runLater() { if (!G.q.length) return; const due = G.q.filter(e => e.at <= G.t); G.q = G.q.filter(e => e.at > G.t); for (const e of due) e.fn(); }
// the best is the one thing kept between visits
const BEST_KEY = 'advent26-day11-best';
function loadBest() { try { S.best = Math.max(0, parseInt(localStorage.getItem(BEST_KEY), 10) || 0); } catch (e) { S.best = 0; } }
function saveBest() { try { localStorage.setItem(BEST_KEY, String(S.best)); } catch (e) {} }

// ---- a bulb lights: its note, a pop and a ring (sound: false for the silent attract glow, vol for the softer "it was this one")
function lightBulb(i, dur, o = {}) {
  const L = BL[i]; L.until = Math.max(L.until, G.t + dur); L.t0 = G.t; L.kick = o.kick != null ? o.kick : 1; L.ring = o.ring === false ? -1 : 0; L.dull = 0;
  if (o.sound !== false) sfx('bulb', 0, i, o.vol != null ? o.vol : 1);
}
function bulbsUpdate(dt) {
  // once the star is lit, the six bulbs chase softly round the tree (until you play on)
  const party = G.starLit != null && (G.mode === 'pay' || G.mode === 'results');
  BL.forEach((L, i) => {
    const on = L.hold > 0 || G.t < L.until;
    L.v = on ? 1 : Math.max(0, L.v - dt / 0.09);
    if (party) L.v = Math.max(L.v, sat(0.5 + 0.7 * Math.sin(G.t * 3.2 - [0, 1, 5, 2, 3, 4][i] * 1.05)));
    if (L.ring >= 0) { L.ring += dt; if (L.ring > 0.35) L.ring = -1; }
    if (L.dull > 0) L.dull = Math.max(0, L.dull - dt * 0.6);
    if (L.shake > 0) L.shake = Math.max(0, L.shake - dt);
  });
}

// ---- runs and rounds
function startGame() {
  if (G.mode !== 'card') return;
  audioUnlock(); windOn();
  $('card').classList.add('hide');
  startRun();
}
function setMode(m) { G.mode = m; document.body.className = m + (IN.touch ? ' touch' : ''); }
function startRun() {
  audioUnlock(); windOn(); stopSong();
  // a fresh, dark tree (lit strands of the last run fizz out on the way)
  for (let k = 0; k < GOAL; k++) if (G.strand[k] != null) { const st = TREE.strands[k]; for (const b of st.bulbs) if (Math.random() < 0.3) part({ k: 'spark', x: LAY.tree[0] + b.x, y: LAY.tree[1] + b.y, vx: vr(-8, 8), vy: vr(-10, 4), life: vr(0.2, 0.5), c: MINI[b.c].c, add: true }); }
  G.balls.forEach((at, k) => { if (at != null) { const o = TREE.balls[k]; poof(LAY.tree[0] + o.x, LAY.tree[1] + o.y + 7, 3, tint(1, 0.85, 0.5, 0.6), 2); } });
  Object.assign(G, { strand: new Array(GOAL).fill(null), full: new Array(GOAL).fill(null), balls: new Array(PERFECT - GOAL).fill(null), perfect: null, win: [], lamps: null, starLit: null, treeLit: false, glowTo: 0, warmTo: 0, focusTo: 1, dimTo: 1, snow: 80, pay: null, overT: 0, resT: 0, res: null, q: [], played: [] });
  for (const L of BL) { L.until = 0; L.dull = 0; L.shake = 0; }
  newRun(nextSeed()); G.round++;
  setMode('play');
  $('res').classList.add('hide');
  HUD.cache = {};
  G.seq = { k: 'next', t: 0, wait: 0.8 };
  setStatus('watch', 'Watch the tree');
}
// the tree plays the sequence; then it's your turn. Every SPEED_EVERY rounds it says "Faster!" and plays a step quicker.
function beginShow() {
  if (!nextRound()) return;
  const n = S.seq.length, faster = n > 1 && speedTier(n) > speedTier(n - 1), tm = showTiming(n);
  if (faster) tm.lead += 0.55;
  G.seq = { k: 'show', t: 0, i: 0, tm, n }; G.played = [];
  setStatus('watch', faster ? 'Faster!' : 'Watch');
  bump('roundP');
  if (faster) { sfx('whoosh', 0.1); const [tx, ty] = LAY.tree; pop('FASTER!', tx, bannerY(), tint(1, 0.8, 0.45), 2, 1.1); elfDo('look', 0.8, 4); }
}
function seqUpdate(dt) {
  const Q = G.seq; if (!Q) return;
  Q.t += dt;
  if (Q.k === 'next') { if (Q.t >= Q.wait) beginShow(); return; }
  if (Q.k === 'show') {
    const { on, gap, lead } = Q.tm;
    while (Q.i < Q.n && Q.t >= lead + Q.i * (on + gap)) { const b = S.seq[Q.i]; lightBulb(b, on, { kick: 0.6 }); G.played.push(b); G.helper.face = bulbPos(b)[0] < LAY.helper[0] ? -1 : 1; Q.i++; }
    if (Q.t >= lead + Q.n * on + (Q.n - 1) * gap + 0.1) { G.seq = null; beginInput(); setStatus('you', 'Your turn'); }
  }
}
// a press: true when it counted and the bulb may stay lit while held (not during playback, not a wrong bulb)
function pressBulb(i) {
  if (G.mode !== 'play') return false;
  if (S.phase !== 'input') { if (S.phase === 'show') { sfx('nope', 0.15); nudgeStatus(); } return false; }
  const r = press(i);
  if (r === 'wrong') { const L = BL[i]; L.until = G.t + 0.4; L.t0 = G.t; L.kick = 1; L.ring = -1; L.dull = 0.9; L.shake = 0.4; return false; }
  lightBulb(i, 0.2);
  return true;
}

// ---- events -> light, effects and sound
function handleEvents() {
  for (const e of S.ev) {
    switch (e.k) {
      case 'ok': {
        const [x, y] = bulbCenter(e.b);
        sparkles(x, y, 6, [BULB[e.b].c, WHITE], 26, 0.45);
        break;
      }
      case 'clear': roundCleared(e); break;
      case 'best':
        later(0.45, () => { sfx('best', 0.2); const [tx, ty] = LAY.tree; pop('NEW BEST!', tx, ty - 142, tint(1, 0.86, 0.35), 2, 1.6); bump('bestP'); });
        break;
      case 'wrong': beginOver(e); break;
    }
  }
  S.ev.length = 0;
}
function roundCleared(e) {
  if (S.score > 0) saveBest();
  setStatus('done', e.goal ? 'The tree!' : ['Well done!', 'Lovely!', 'Nice!', 'Bravo!'][e.n % 4]);
  const n = e.n, [tx, ty] = LAY.tree;
  elfDo('cheer', 0.7, n >= 5 ? 7 : 5);
  if (e.goal) { G.seq = null; later(0.25, beginPayoff); return; }
  if (e.perfect) { G.seq = null; later(0.2, perfectTree); return; }
  if (n <= GOAL) {
    // the strand for this round switches on, bulb by bulb, with a rising run of pops
    const si = n - 1, st = TREE.strands[si];
    later(0.22, () => {
      G.strand[si] = G.t; sfx('clear', 0.1, n);
      st.bulbs.forEach((b, j) => later(j * 0.035, () => { if (j % 2 === 0) sfx('pop', 0, 72 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][(j / 2 + si) % 10]); }));
      const mid = st.bulbs[st.bulbs.length >> 1];
      sparkles(tx + mid.x, ty + mid.y, 8, [WHITE, tint(1, 0.9, 0.5)], 30, 0.6);
      pop(`${n}/${GOAL}`, tx, ty + mid.y - 12, tint(1, 0.92, 0.6), 1, 0.9);
    });
  } else if (n <= PERFECT) {
    // past the goal: a golden ball drops onto the tree
    const k = n - GOAL - 1, o = TREE.balls[k];
    later(0.2, () => { sfx('clear', 0.1, n); hangBall(k); pop(`${n}/${PERFECT}`, tx + o.x, ty + o.y - 8, tint(1, 0.9, 0.5), 1, 0.9); });
  } else {
    // past a perfect tree: the star throws a shower of sparkles
    later(0.2, () => { sfx('clear', 0.1, n); sfx('sparkle', 0.1); const sx = tx + TREE.star[0], sy = ty + TREE.star[1] - 10; sparkles(sx, sy, 22, [tint(1, 0.9, 0.5), WHITE, BULB[n % 6].c], 50, 1); pop(String(n) + '!', sx, sy - 22, tint(1, 0.9, 0.5), 2, 0.9); });
  }
  G.seq = { k: 'next', t: 0, wait: n <= GOAL ? 1.2 : 1.0 };
}
// where a big word ("FASTER!", "PERFECT TREE!") pops: the sky above the star in portrait; in landscape there is no sky
// above it, so just under the star, over the tree's tip
const bannerY = () => LAY.tree[1] + (LAY.portrait ? -184 : -118);
function hangBall(k) {
  if (k < 0 || k >= TREE.balls.length || G.balls[k] != null) return;
  G.balls[k] = G.t;
  const o = TREE.balls[k], [tx, ty] = LAY.tree;
  later(0.25, () => { sfx('pop', 0, 84 + (k % 5)); sparkles(tx + o.x, ty + o.y + 7, 6, [tint(1, 0.9, 0.5), WHITE], 26, 0.5); });
}
// ---- a perfect tree (the last golden ball): every ball shines bottom to top, the star bursts again, then the results
function perfectTree() {
  hangBall(PERFECT - GOAL - 1);
  setStatus('done', 'Perfect!');
  G.perfect = G.t + 0.5;
  later(0.5, () => {
    sfx('ignite', 0); sfx('bells', 0.1, 0.07);
    G.flash = 0.6; G.snow = 170; G.glowTo = 1; G.warmTo = 1;
    const [tx, ty] = LAY.tree, sx = tx + TREE.star[0], sy = ty + TREE.star[1] - 10;
    TREE.balls.forEach((o, k) => later(k * 0.07, () => { sparkles(tx + o.x, ty + o.y + 7, 4, [tint(1, 0.9, 0.5), WHITE], 22, 0.6); if (k % 2 === 0) sfx('pop', 0, 76 + [0, 2, 4, 7, 9, 12][(k / 2) % 6]); }));
    sparkles(sx, sy, 44, [tint(1, 0.9, 0.5), WHITE, tint(1, 0.7, 0.3), MINI[3].c, MINI[4].c], 75, 1.4);
    pop('PERFECT TREE!', tx, bannerY(), tint(1, 0.9, 0.5), 2, 2.2);
    elfDo('cheer', 1.4, 9);
  });
  later(3, () => { if (G.mode === 'play') showResults('perfect'); });
}
// ---- a wrong bulb: the bonk, the right one blinks, the run's strands fizz out, the results card
function beginOver(e) {
  setMode('over'); G.overT = 0; G.seq = null;
  sfx('wrong', 0.1);
  elfDo('oops', 1.8, 0);
  setStatus('oops', 'Oops!');
  const [wx, wy] = bulbCenter(e.b); poof(wx, wy, 5, tint(0.7, 0.72, 0.8, 0.7), 3);
  // show the one it should have been
  later(0.5, () => lightBulb(e.want, 0.22, { vol: 0.55, kick: 0.5 }));
  later(0.86, () => lightBulb(e.want, 0.34, { vol: 0.55, kick: 0.5 }));
  let end = 1.35;
  if (!G.treeLit) {
    const lit = []; for (let k = GOAL - 1; k >= 0; k--) if (G.strand[k] != null) lit.push(k);
    lit.forEach((si, k) => later(1.25 + k * 0.1, () => {
      const st = TREE.strands[si], [tx, ty] = LAY.tree; G.strand[si] = null; sfx('fizz', 0, k);
      for (const b of st.bulbs) if (Math.random() < 0.4) part({ k: 'spark', x: tx + b.x, y: ty + b.y, vx: vr(-6, 6), vy: vr(-8, 6), life: vr(0.2, 0.45), c: MINI[b.c].c, add: true });
    }));
    end = 1.3 + lit.length * 0.1 + 0.2;
    G.dimTo = 0.88;
  }
  later(end, () => { if (G.mode === 'over') showResults(G.treeLit ? 'end' : 'fail'); });
}
function skipOver() { if (G.mode !== 'over') return; for (const e of G.q) e.fn(); G.q = []; if (G.mode === 'over') showResults(G.treeLit ? 'end' : 'fail'); }

// ---- the payoff: the bulbs chase, a breath, O Tannenbaum; the strands flare over the first eight notes, windows on the next, the star on the downbeat
// the beats before the song: the bulbs chase `chase` times, the square dims at `dimAt`, the song starts at `lead` (s)
const PAY = { chase: 2, dimAt: 1.25, lead: 1.75 };
function beginPayoff() {
  setMode('pay'); G.treeLit = true; G.seq = null;
  G.pay = { t: 0, song: false, t0: 0, beat: 60 / OT_BPM, note: 0, star: false, res: false, lastBeat: -1 };
  // the strand for the last round lights first, then the six bulbs chase up the scale twice
  G.strand[GOAL - 1] = G.t + 0.05;
  for (let k = 0; k < 6 * PAY.chase; k++) later(0.2 + k * 0.075, () => lightBulb(5 - k % 6, 0.14, { vol: 0.55, kick: 0.8 }));
  later(PAY.dimAt, () => { G.dimTo = 0.62; elfDo('clap', 0.6, 0); });
  setStatus('done', 'The tree!');
}
function payoffUpdate(dt) {
  const P = G.pay; if (!P || P.done) return;
  P.t += dt;
  if (!P.song && P.t >= PAY.lead) { P.song = true; P.t0 = P.t; AU.song = playSong(0.02); }
  if (!P.song) return;
  const b = (P.t - P.t0) / P.beat;
  while (P.note < OT.length && b >= OT_ON[P.note]) {
    const k = P.note++, N = TREE.strands.length;
    if (k < 8) { const a = Math.floor(k * N / 8), z = Math.floor((k + 1) * N / 8); for (let s = a; s < z; s++) later((s - a) * 0.09, () => flareStrand(s)); }
    else lightHouse(k - 8);
  }
  if (!P.star && b >= 13) igniteStar();
  if (P.star) {
    const beat = Math.floor(b);
    if (beat !== P.lastBeat) { P.lastBeat = beat; if (beat > 13 && beat < 26) { elfDo(beat % 2 ? 'clap' : 'cheer', P.beat * 0.9, beat % 2 ? 3 : 6); G.helper.face = beat % 2 ? 1 : -1; } }
    if (Math.random() < dt * 7) { const [tx, ty] = LAY.tree; part({ k: 'twinkle', x: tx + vr(-50, 50), y: ty - vr(24, 150), vx: vr(-4, 4), vy: vr(-8, -2), drag: 1, life: vr(0.6, 1.2), c: [tint(1, 0.9, 0.5), WHITE, MINI[(Math.random() * 5) | 0].c][(Math.random() * 3) | 0], add: true, s: Math.random() < 0.4 ? 2 : 1 }); }
  }
  if (!P.res && b >= 17.5) { P.res = true; showResults('goal'); }
  if (b > 27) { P.done = true; if (G.snow > 110) G.snow = 110; }
}
function flareStrand(k) {
  if (G.strand[k] == null) G.strand[k] = G.t;
  G.full[k] = G.t;
  const st = TREE.strands[k], [tx, ty] = LAY.tree;
  for (const b of st.bulbs) if (Math.random() < 0.5) sparkles(tx + b.x, ty + b.y, 1, [MINI[b.c].c, WHITE], 18, 0.5);
  G.dimTo = Math.min(0.9, G.dimTo + 0.024); G.glowTo = Math.min(0.55, (k + 1) / TREE.strands.length * 0.55);
}
// the cottages light up nearest the tree first; the note after the last cottage turns the lamps on
function lightHouse(k) {
  const order = LAY.houses.map((h, i) => i).sort((a, b) => Math.abs(LAY.houses[a][1] - LAY.tree[0]) - Math.abs(LAY.houses[b][1] - LAY.tree[0]));
  if (k < order.length) { const i = order[k]; if (G.win[i] == null) { G.win[i] = G.t; sfx('window', 0, k); } }
  else if (G.lamps == null) G.lamps = G.t;
}
function igniteStar() {
  const P = G.pay; P.star = true;
  G.starLit = G.t; G.flash = 0.85; G.dimTo = 1.04; G.warmTo = 1; G.glowTo = 1; G.snow = 170;
  if (G.lamps == null) G.lamps = G.t;
  LAY.houses.forEach((h, i) => { if (G.win[i] == null) G.win[i] = G.t; });
  for (let k = 0; k < TREE.strands.length; k++) if (G.full[k] == null) flareStrand(k);
  const [tx, ty] = LAY.tree, sx = tx + TREE.star[0], sy = ty + TREE.star[1] - 10;
  sparkles(sx, sy, 44, [tint(1, 0.9, 0.5), WHITE, tint(1, 0.7, 0.3), MINI[3].c, MINI[4].c], 75, 1.4);
  sfx('ignite', 0);
  elfDo('cheer', 1.2, 9);
}

// ---- the results card: a run that ended early ('fail'), the tree lit ('goal'), a perfect tree ('perfect'), or a run
// that ended after the tree was lit ('end')
function showResults(kind) {
  setMode('results'); G.resT = 0; G.res = kind;
  const n = S.score, best = S.best, nb = S.newBest && S.bestAtStart > 0, balls = G.balls.filter(b => b != null).length, more = kind === 'goal' || kind === 'perfect';
  $('resD').textContent = kind === 'goal' ? `All ${GOAL} strands lit` : kind === 'perfect' ? `All ${PERFECT} lights` : `Round ${S.seq.length}`;
  $('resT').textContent = kind === 'goal' ? 'The tree is lit!' : kind === 'perfect' ? 'A perfect tree!' : kind === 'end' ? (nb ? 'What a glow!' : 'The tree stays lit') : 'The lights went out';
  $('resN').textContent = String(n);
  $('resNL').textContent = n === 1 ? 'light repeated' : 'lights repeated';
  $('resB').innerHTML = `Best ${best}` + (nb ? '<span class="nb">New best!</span>' : '');
  $('resHint').textContent = kind === 'goal' ? `Keep going: every light hangs a golden ball. ${PERFECT} makes a perfect tree.`
    : kind === 'perfect' ? 'Keep going for a new best.'
    : kind === 'end' ? (n >= PERFECT ? 'Start over to light the tree again.' : `${balls} golden ball${balls === 1 ? '' : 's'} hung. ${PERFECT - n} more for a perfect tree.`)
    : GOAL - n === 1 ? 'Just 1 more to light the whole tree!' : `${GOAL - n} more to light the whole tree.`;
  $('again').innerHTML = (more ? 'Keep going' : kind === 'end' ? 'Play again' : 'Try again') + '<kbd>Enter</kbd>';
  $('over2').innerHTML = 'Start over<kbd>R</kbd>';
  $('over2').style.display = more ? '' : 'none';
  $('res').classList.remove('hide');
  setStatus('', '');
}
function primary() {
  if (G.mode === 'results' && G.resT > 0.35) { if (G.res === 'goal' || G.res === 'perfect') keepGoing(); else startRun(); }
}
function keepGoing() {
  if (G.mode !== 'results' || (G.res !== 'goal' && G.res !== 'perfect')) return;
  audioUnlock();
  fadeOut(AU.song, 0.9); AU.song = null;
  if (G.pay) G.pay.done = true;
  $('res').classList.add('hide');
  setMode('play'); G.focusTo = 0.55; G.dimTo = 1; G.snow = 110;
  G.seq = { k: 'next', t: 0, wait: 0.6 };
  setStatus('watch', 'Watch');
}

// ---- input
const IN = { touch: false, ptr: new Map(), keys: new Set() };
function initInput() {
  IN.touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  const setTouch = on => { IN.touch = on; document.body.classList.toggle('touch', on); G.showKeys = !on; controlsText(); };
  setTouch(IN.touch);
  window.addEventListener('pointerdown', e => {
    audioUnlock();
    if (e.pointerType === 'touch' && !IN.touch) setTouch(true);
    else if (e.pointerType === 'mouse' && IN.touch) setTouch(false);
  }, { passive: true, capture: true });
  const cv = $('gl');
  cv.addEventListener('pointerdown', e => {
    if (G.mode === 'over') { if (G.overT > 0.45) skipOver(); return; }
    if (G.mode === 'pay') { if (G.pay && G.pay.star && !G.pay.res) { G.pay.res = true; showResults('goal'); } return; }
    if (G.mode !== 'play') return;
    const [gx, gy] = toGame(e.clientX, e.clientY), i = hitBulb(gx, gy);
    if (i < 0) return;
    if (!pressBulb(i)) return;
    IN.ptr.set(e.pointerId, i); BL[i].hold++;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  });
  const up = e => { const i = IN.ptr.get(e.pointerId); if (i != null) { IN.ptr.delete(e.pointerId); BL[i].hold = Math.max(0, BL[i].hold - 1); } };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, up);
  cv.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const [gx, gy] = toGame(e.clientX, e.clientY), pick = G.mode === 'play' && hitBulb(gx, gy) >= 0;
    if (HUD.cache.pick !== pick) { HUD.cache.pick = pick; cv.classList.toggle('pick', pick); }
  });
  $('go').addEventListener('click', startGame);
  $('again').addEventListener('click', () => { if (G.resT > 0.35) primary(); });
  $('over2').addEventListener('click', () => { if (G.resT > 0.35) startRun(); });
  const keyBulb = e => { const m = /^(?:Digit|Numpad)([1-6])$/.exec(e.code || ''); if (m) return +m[1] - 1; return /^[1-6]$/.test(e.key) ? +e.key - 1 : -1; };
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, enter = k === 'Enter' || k === ' ' || k === 'Spacebar';
    if (G.mode === 'card') { if (enter) { e.preventDefault(); if (!e.repeat) startGame(); } return; }
    const b = keyBulb(e);
    if (b >= 0) {
      e.preventDefault(); if (e.repeat || IN.keys.has(b)) return;
      if (G.mode !== 'play') return;
      IN.keys.add(b); if (pressBulb(b)) BL[b].hold++; else IN.keys.delete(b);
      return;
    }
    if (enter) {
      e.preventDefault(); if (e.repeat) return;
      if (G.mode === 'over' && G.overT > 0.45) { skipOver(); return; }
      if (G.mode === 'pay' && G.pay && G.pay.star && !G.pay.res) { G.pay.res = true; showResults('goal'); return; }
      primary(); return;
    }
    if ((k === 'r' || k === 'R') && !e.repeat && G.mode === 'results' && G.resT > 0.35) { e.preventDefault(); startRun(); }
  });
  window.addEventListener('keyup', e => { const b = keyBulb(e); if (b >= 0 && IN.keys.has(b)) { IN.keys.delete(b); BL[b].hold = Math.max(0, BL[b].hold - 1); } });
  window.addEventListener('blur', () => { IN.keys.clear(); IN.ptr.clear(); for (const L of BL) L.hold = 0; });
  document.addEventListener('gesturestart', e => e.preventDefault());
}
function controlsText() {
  $('ctl').innerHTML = IN.touch
    ? '<b>Tap the big bulbs</b> on the tree in the order they lit'
    : '<b>Click the bulbs</b> or press <b>1</b>&ndash;<b>6</b> (numbered under each bulb)<br><b>Enter</b> starts and restarts';
  $('go').textContent = IN.touch ? 'Tap to start' : 'Click to start';
}

// ---- HUD and the status line
const HUD = { cache: {} };
const setTxt = (id, v, html) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; if (html) $(id).innerHTML = v; else $(id).textContent = v; } };
function bump(id) { const p = $(id); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
function setStatus(kind, text) { const st = $('status'); st.className = (LAY.status && LAY.status.dir === 'row' ? 'row ' : '') + kind; setTxt('stT', text); HUD.cache.dots = null; }
function nudgeStatus() { const st = $('status'); st.classList.remove('nope'); void st.offsetWidth; st.classList.add('nope'); }
function hudUpdate() {
  if (G.mode === 'card') return;
  const n = S.seq.length;
  setTxt('roundV', n <= GOAL ? `${Math.max(1, n)}<small>/${GOAL}</small>` : n <= PERFECT ? `${n}<small>/${PERFECT}</small>` : String(n), true);
  setTxt('bestV', String(S.best));
  // one dot per light in the sequence: white as the tree plays them, the bulb's colour as you repeat them
  let key, html;
  if (S.phase === 'show') {
    const k = G.played.length; key = 's' + n + '/' + k;
    html = n > 14 ? `${k}/${n}` : Array.from({ length: n }, (_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('');
  } else if (S.phase === 'input' || S.phase === 'clear' || S.phase === 'over') {
    const k = S.step; key = S.phase[0] + n + '/' + k;
    html = n > 14 ? `${k}/${n}` : Array.from({ length: n }, (_, i) => i < k ? `<i style="background:${BULB[S.seq[i]].hex}"></i>` : `<i class="${i === k && S.phase === 'input' ? 'cur' : ''}"></i>`).join('');
  } else { key = 'none'; html = ''; }
  if (HUD.cache.dots !== key) { HUD.cache.dots = key; $('dots').innerHTML = html; }
}

// ---- the helper's reactions
function elfDo(pose, dur, hop) { const E = G.helper; E.pose = pose; E.until = G.t + dur; if (hop) { E.hopT = 0; E.hopH = hop; E.hopDur = 0.36 + hop * 0.012; } }
function helperUpdate(dt) { const E = G.helper; if (E.hopT >= 0) { E.hopT += dt; if (E.hopT > E.hopDur) E.hopT = -1; } }

// ---- the frame
function frame(now) {
  requestAnimationFrame(frame);
  const raw = PERF.last ? (now - PERF.last) / 1000 : 1 / 60; PERF.last = now;
  PERF.acc += raw; PERF.frames++; PERF.worstAcc = Math.max(PERF.worstAcc, raw);
  if (PERF.acc >= 0.5) { PERF.fps = Math.round(PERF.frames / PERF.acc); PERF.ms = +(PERF.acc / PERF.frames * 1000).toFixed(1); PERF.worst = +(PERF.worstAcc * 1000).toFixed(1); PERF.acc = 0; PERF.frames = 0; PERF.worstAcc = 0; }
  if (document.hidden) return;
  const t0 = performance.now(), dt = Math.min(raw, 0.1) * G.fast;
  G.t += dt;
  if (G.mode === 'over') G.overT += dt;
  if (G.mode === 'results') G.resT += dt;
  if (DEV && G.bot) devBot(dt);
  runLater();
  seqUpdate(dt);
  handleEvents();
  payoffUpdate(dt);
  // behind the start card, the bulbs glow softly one after another (silent)
  if (G.mode === 'card') { G.attract -= dt; if (G.attract <= 0) { G.attract = 0.75; lightBulb((Math.random() * NB) | 0, 0.4, { sound: false, ring: false, kick: 0.4 }); } }
  bulbsUpdate(dt); helperUpdate(dt); updateParts(dt);
  updateSnow(dt, G.snow, G.starLit != null ? 0.35 : 0.15);
  G.dim = damp(G.dim, G.dimTo, 3, dt); G.glow = damp(G.glow, G.glowTo, 2, dt); G.warm = damp(G.warm, G.warmTo, 1.5, dt); G.focus = damp(G.focus, G.focusTo, 3, dt);
  G.flash = Math.max(0, G.flash - dt * 1.6);
  drawScene();
  renderFrame({ t: G.t, hor: LAY.hor, dim: G.dim, warm: G.warm, moon: LAY.moon, lights: sceneLights(),
    amb: [lerp(0.6, 0.95, G.warm), lerp(0.66, 0.86, G.warm), lerp(0.92, 0.74, G.warm)],
    samb: [lerp(0.74, 1.02, G.warm), lerp(0.78, 0.96, G.warm), lerp(0.96, 0.86, G.warm)],
    flash: G.flash * 0.7, tint: G.warm > 0 ? [1 + 0.05 * G.warm, 1, 1 - 0.06 * G.warm] : [1, 1, 1] });
  hudUpdate();
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}
// pools of light on the snow: lit bulbs (under the tree, in their colour), the tree, lamps and lit cottages
function sceneLights() {
  const out = [], [tx, ty] = LAY.tree;
  for (let i = 0; i < NB; i++) { const v = BL[i].v; if (v > 0.02) { const [x] = bulbPos(i), c = BULB[i].rgb; out.push([x, ty + 3, 30 + (i < 3 ? 6 : 0), 0.9 * v, c[0], c[1], c[2]]); } }
  const lit = G.strand.filter(s => s != null && G.t >= s).length;
  const tg = Math.max(G.glow, lit * 0.03);
  if (tg > 0.01) out.push([tx, ty + 2, 50 + 40 * G.glow, 0.2 + 0.25 * G.glow, WARM[0] * tg, WARM[1] * tg, WARM[2] * tg]);
  if (G.lamps != null && G.t >= G.lamps) for (const [lx, ly] of LAY.lamps) out.push([lx, ly + 1, 22, 0.55, 1, 0.75, 0.42]);
  LAY.houses.forEach((h, i) => { if (G.win[i] != null && G.t >= G.win[i]) out.push([h[1], h[2] + 3, 20, 0.4, 1, 0.72, 0.38]); });
  return out.slice(0, NLIGHT);
}

window.stats = () => ({
  mode: G.mode, phase: S.phase, round: S.seq.length, step: S.step, score: S.score, best: S.best, newBest: S.newBest, goal: GOAL, perfect: PERFECT,
  speed: speedTier(Math.max(1, S.seq.length)), timing: showTiming(Math.max(1, S.seq.length)),
  played: G.played.slice(), seq: S.phase === 'over' || G.mode === 'results' ? S.seq.slice() : undefined,
  lit: BL.map(L => L.v > 0.5), status: $('stT').textContent, res: G.mode === 'results' ? G.res : null,
  bulbs: BL.map((L, i) => { const [x, y] = toCss(...bulbCenter(i)); return { x: Math.round(x), y: Math.round(y) }; }),
  hitSize: Math.round(HIT_R * 2 * R.px),
  tree: { strands: G.strand.filter(s => s != null && G.t >= s).length, full: G.full.filter(s => s != null).length, windows: G.win.filter(w => w != null).length, star: G.starLit != null, lit: G.treeLit, balls: G.balls.filter(b => b != null).length, perfect: G.perfect != null },
  payoff: G.pay ? { t: +G.pay.t.toFixed(2), song: G.pay.song, star: G.pay.star, results: G.pay.res } : null,
  layout: { portrait: LAY.portrait, Vw: R.Vw, Vh: R.Vh, dps: R.dps, px: +R.px.toFixed(3), scene: [LAY.ox, LAY.oy] }, audio: audioState(), route: routeState(), touch: IN.touch,
  perf: { fps: PERF.fps, frameMs: PERF.ms, worstMs: PERF.worst, cpuMs: PERF.cpu, drawCalls: R.draws, quads: R.quads, particles: PARTS.length, res: `${R.Vw}x${R.Vh}`, dps: R.dps, dpr: R.dpr },
});
