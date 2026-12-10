// =====================================================================================
//  The game: modes (card -> play -> over -> results), the deal and reshuffle, turning the
//  rules' events into motion, sparkle and sound, the elf's reactions, the payoff (the tree
//  lights up on the beat of Jingle Bells), the HTML HUD (written only when values change),
//  input (taps, clicks, keys) and stats() for tests and the PR's perf report.
// =====================================================================================
const PERF = { last: 0, acc: 0, frames: 0, fps: 60, ms: 16.7, cpu: 0, worst: 0, worstAcc: 0 };
const G = {
  mode: 'card', t: 0, fast: 1, busy: false, seq: null, hideAt: 0, sel: 0, kbd: false, hover: -1, playT: 0, timing: false, round: 0,
  deco: {}, lights: [null, null, null, null], starLit: null, pay: null, dim: 1, dimTo: 1, glow: 0, flash: 0, snow: 34, glintT: 2, resT: 0,
  elf: { pose: null, until: 0, hopT: -1, hopDur: 0.4, hopH: 0 },
};
const nextSeed = () => (DEV && PARAMS.has('seed') && G.round === 0) ? +PARAMS.get('seed') | 0 : ((Date.now() ^ (G.round * 2654435761)) >>> 0) % 1000000 + 1;

// ---- the deal: cards fly out of the pile one by one; a reshuffle first gathers them (turning face down), riffles, then deals
function beginDeal(gather) {
  G.busy = true; G.seq = { k: gather ? 'gather' : 'deal', t: 0, dealt: false, ticks: 0 };
  if (!gather) { deal(nextSeed()); G.round++; for (const v of V) { v.gather = 1; v.deal = 0; v.f = 0; } }
}
function seqUpdate(dt) {
  const S = G.seq; if (!S) return;
  S.t += dt;
  const DEAL0 = S.k === 'gather' ? 0.95 : 0.15, STAG = 0.045, FLY = 0.3;
  if (S.k === 'gather') {
    for (let i = 0; i < V.length; i++) { const v = V[i], d = 0.12 + (i % 4) * 0.02 + Math.floor(i / 4) * 0.03; v.gather = easeInOut((S.t - d) / 0.32); }
    if (S.t > 0.5 && !S.riffled) { S.riffled = true; sfx('riffle', 0.1); }
    if (S.t > 0.62 && !S.dealt) { S.dealt = true; deal(nextSeed()); G.round++; for (const v of V) { v.deal = 0; v.pop = -1; } }
  }
  if (S.t >= DEAL0) {
    for (let i = 0; i < V.length; i++) {
      const u = (S.t - DEAL0 - i * STAG) / FLY;
      if (u > 0 && V[i].deal === 0) sfx('tick', 0.01, i);
      V[i].deal = u <= 0 ? 0 : easeOut(u);
      if (u > 0) V[i].gather = 0;
    }
    if (S.t >= DEAL0 + (V.length - 1) * STAG + FLY) { for (const v of V) { v.deal = 1; v.gather = 0; } G.seq = null; G.busy = false; }
  }
}
// where each card is drawn this frame: its slot, or on its way to or from the pile in the middle of the board
function placeCards() {
  for (let i = 0; i < V.length; i++) {
    const v = V[i], [sx, sy] = cardXY(i), px = LAY.deck[0] - (i >> 2), py = LAY.deck[1] - (i >> 2);
    if (v.deal < 1 && (v.gather > 0 || G.seq || G.mode === 'card')) {
      if (v.gather > 0 && v.deal === 0 && G.seq && G.seq.k === 'gather' && !G.seq.dealt) { v.x = lerp(sx, px, v.gather); v.y = lerp(sy, py, v.gather) - Math.sin(v.gather * PI) * 6; }
      else { v.x = lerp(px, sx, v.deal); v.y = lerp(py, sy, v.deal) - Math.sin(v.deal * PI) * 8; }
    } else { v.x = sx; v.y = sy; }
  }
}

function startGame() {
  if (G.mode !== 'card') return;
  audioUnlock();
  G.mode = 'play'; document.body.className = 'play' + (IN.touch ? ' touch' : '');
  $('card').classList.add('hide');
  HUD.cache = {};
  beginDeal(false);
}
function restartGame() {
  if (G.mode === 'card' || (G.seq && G.seq.k === 'gather' && !G.seq.dealt)) return;
  audioUnlock();
  stopSong();
  const had = Object.keys(G.deco).length;
  // the tree's ornaments pop off in a puff, the lights go out
  for (const icon in G.deco) for (let k = 0; k < 2; k++) if (G.deco[icon][k] != null) { const [x, y] = slotPos(icon, k); poof(x, y + 3, 3, tint(1, 0.95, 0.85, 0.8), 2); }
  Object.assign(G, { deco: {}, lights: [null, null, null, null], starLit: null, pay: null, dimTo: 1, glow: 0, snow: 34, playT: 0, timing: false, hideAt: 0, resT: 0 });
  MOTES.length = 0; POPS.length = 0;
  G.mode = 'play'; document.body.className = 'play' + (IN.touch ? ' touch' : '');
  $('res').classList.add('hide');
  HUD.cache = {};
  if (had) sfx('whoosh', 0.1);
  beginDeal(true);
}
function tryFlip(i) {
  if (G.mode !== 'play' || G.busy || B.done || i < 0) return;
  const c = B.cards[i];
  if (c.matched || (c.up && B.open.length === 1)) { V[i].shake = 0.18; V[i].shakeD = 0; sfx('nope', 0.12); return; }
  flip(i);
  G.sel = i;
}

// ---- events -> motion, effects and sound
function handleEvents() {
  for (const e of B.ev) {
    switch (e.k) {
      case 'flip':
        sfx('flip', 0.02); if (!G.timing) G.timing = true;
        break;
      case 'hide': sfx('back', 0.02); G.hideAt = 0; break;
      case 'match': {
        const [ax, ay] = cardCenter(e.a), [bx, by] = cardCenter(e.b), pc = C[PANEL[e.icon]];
        V[e.a].pop = V[e.b].pop = 0; V[e.a].popD = 0.16; V[e.b].popD = 0.16;
        for (const [x, y] of [[ax, ay], [bx, by]]) { sparkles(x, y, 10, [tint(1, 0.9, 0.5), WHITE, pc], 40, 0.7); flash(x, y, 16, tint(1, 0.9, 0.6, 0.6), 0.25); }
        cutPops(); pop(NAMES[e.icon] + '!', bx, by - 26, tint(1, 0.86, 0.35));
        if (e.streak >= 2) pop(e.streak + ' IN A ROW!', bx, by - 12, tint(0.6, 1, 0.7), 1, 1.2);
        mote(e.icon, e.a, 0, 0.2); mote(e.icon, e.b, e.icon === 'star' ? 0 : 1, 0.3);
        pairPhrase(e.n); sfx('sparkle', 0.1);
        elfDo('cheer', 0.7, e.streak >= 2 ? 7 : 5);
        bump('pairsP');
        break;
      }
      case 'miss':
        V[e.a].shake = V[e.b].shake = 0.32; V[e.a].shakeD = V[e.b].shakeD = 0.2;
        G.hideAt = G.t + MISS_HOLD;
        setTimeout(() => sfx('miss', 0.1), 170);
        elfDo('think', MISS_HOLD + 0.2, 0);
        pop('?', LAY.elf[0] + 3, LAY.elf[1] - 44, tint(0.85, 0.9, 1), 2, 0.9);
        break;
      case 'win': beginPayoff(); break;
    }
    if (e.k === 'match' || e.k === 'miss') bump('movesP');
  }
  B.ev.length = 0;
}
function landMote(m) {
  const d = G.deco[m.icon] || (G.deco[m.icon] = [null, null]);
  if (d[m.slot] == null) d[m.slot] = G.t;
  const [x, y] = slotPos(m.icon, m.slot);
  sparkles(x, y + 3, 8, [tint(1, 0.9, 0.5), WHITE], 26, 0.5); flash(x, y + 3, 10, tint(1, 0.85, 0.5, 0.6), 0.2);
  if (m.icon === 'gift') sfx('thud', 0.05); else sfx('tink', 0.04, ICONS.indexOf(m.icon) + m.slot * 2);
}
function elfDo(pose, dur, hop) { const E = G.elf; E.pose = pose; E.until = G.t + dur; if (hop) { E.hopT = 0; E.hopH = hop; E.hopDur = 0.36 + hop * 0.012; } }

// ---- the payoff: ornaments land, the cards ripple, the room dims; Jingle Bells; strands on the beats; the star on "way"
const PAY = { song: 1.25, strandBeats: [0, 2, 4, 6], spiral: [8, 12], star: 12, results: 16 };
function beginPayoff() {
  G.mode = 'over'; document.body.className = 'over' + (IN.touch ? ' touch' : '');
  G.timing = false;
  G.pay = { t: 0, ripple: false, song: false, t0: 0, beat: 60 / SONG_BPM, on: 0, star: false, res: false, sp: 0, lastBeat: -1 };
}
function payoffUpdate(dt) {
  const P = G.pay; if (!P) return;
  P.t += dt;
  if (P.t > 0.85 && !P.ripple) {
    P.ripple = true; G.dimTo = 0.62;
    for (let i = 0; i < V.length; i++) V[i].hopT = -((i % COLS) + Math.floor(i / COLS)) * 0.07;
    elfDo('clap', 0.6, 0);
  }
  if (P.t >= PAY.song && !P.song) { P.song = true; P.t0 = P.t; P.beat = payoffSong(); }
  if (!P.song) return;
  const b = (P.t - P.t0) / P.beat;
  // strands light from the bottom up, one on each "jin-" and "bells", bulb by bulb with a rising run of tiny pops
  while (P.on < 4 && b >= PAY.strandBeats[P.on]) {
    const s = 3 - P.on, n = TREE.bulbs.filter(q => q.s === s).length, on = P.on;
    G.lights[s] = G.t;
    for (let k = 0; k < n; k += 2) setTimeout(() => sfx('bulb', 0, [72, 74, 76, 79, 81, 84, 86, 88, 91][(k / 2 + on * 2) % 9]), k * 35 / G.fast);
    P.on++; G.dimTo = 0.62 + P.on * 0.06;
  }
  // "jin-gle all the": a spiral of sparkles climbs the tree
  if (b >= PAY.spiral[0] && b < PAY.spiral[1]) {
    P.sp -= dt;
    if (P.sp <= 0) {
      P.sp = 0.02;
      const u = (b - PAY.spiral[0]) / (PAY.spiral[1] - PAY.spiral[0]), [tx, ty] = LAY.tree, y = ty - 12 - u * 86, w = 30 * (1 - u * 0.85);
      const x = tx + Math.sin(u * TAU * 3.2) * w;
      part({ k: Math.random() < 0.5 ? 'twinkle' : 'spark', x, y, vx: vr(-6, 6), vy: vr(-10, 2), drag: 2, life: vr(0.5, 0.9), c: [tint(1, 0.9, 0.5), WHITE, BULB[(Math.random() * 5) | 0]][(Math.random() * 3) | 0], add: true, s: 2 });
    }
  }
  if (b >= PAY.star && !P.star) {
    P.star = true; G.starLit = G.t; G.flash = 0.85; G.dimTo = 1.06; G.snow = 120;
    const [sx, sy] = slotPos('star', 0);
    sparkles(sx, sy - 6, 40, [tint(1, 0.9, 0.5), WHITE, tint(1, 0.7, 0.3), BULB[3], BULB[4]], 70, 1.4);
    sfx('ignite', 0);
    elfDo('cheer', 1.2, 9);
  }
  if (P.star) {
    G.glow = Math.min(1, G.glow + dt * 1.2);
    // the elf dances on the beat and the lit tree sheds a sparkle now and then
    const beat = Math.floor(b);
    if (beat !== P.lastBeat) { P.lastBeat = beat; if (beat > PAY.star && beat < 32) elfDo(beat % 2 ? 'clap' : 'cheer', P.beat * 0.9, beat % 2 ? 3 : 6); }
    if (Math.random() < dt * 6) { const [tx, ty] = LAY.tree; part({ k: 'twinkle', x: tx + vr(-28, 28), y: ty - vr(14, 96), vx: vr(-4, 4), vy: vr(-8, -2), drag: 1, life: vr(0.6, 1.2), c: [tint(1, 0.9, 0.5), WHITE, BULB[(Math.random() * 5) | 0]][(Math.random() * 3) | 0], add: true, s: Math.random() < 0.4 ? 2 : 1 }); }
  }
  if (b >= PAY.results && !P.res) { P.res = true; showResults(); }
  if (b > 34 && G.snow > 60) G.snow = 60;
}
function showResults() {
  G.mode = 'results'; G.resT = 0; document.body.className = 'results' + (IN.touch ? ' touch' : '');
  const st = starsFor(B.moves), m = Math.floor(G.playT / 60), s = Math.floor(G.playT % 60);
  $('resStars').innerHTML = '★'.repeat(st) + '<i>' + '★'.repeat(3 - st) + '</i>';
  $('resStars').setAttribute('aria-label', st + ' of 3 stars');
  $('resTab').innerHTML = [['Moves', B.moves], ['Time', `${m}:${String(s).padStart(2, '0')}`], ['Best streak', B.bestStreak + (B.bestStreak === 1 ? ' pair' : ' pairs')]].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
  $('resHint').textContent = st === 3 ? 'A perfect tree! Can you match it again?' : st === 2 ? `3 stars at ${STARS.three} moves or fewer` : `2 stars at ${STARS.two} moves or fewer, 3 at ${STARS.three}`;
  $('again').textContent = 'Play again';
  $('res').classList.remove('hide');
}

// ---- input
const IN = { touch: false };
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
  cv.addEventListener('pointerdown', e => {
    if (G.mode !== 'play') return;
    const [gx, gy] = toGame(e.clientX, e.clientY), i = hitCard(gx, gy);
    if (i >= 0) { G.kbd = false; tryFlip(i); }
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const [gx, gy] = toGame(e.clientX, e.clientY), i = hitCard(gx, gy);
    G.hover = i; if (i >= 0) G.kbd = false;
    const pick = G.mode === 'play' && i >= 0 && !B.cards[i].matched; if (HUD.cache.pick !== pick) { HUD.cache.pick = pick; cv.classList.toggle('pick', pick); }
  });
  cv.addEventListener('pointerleave', () => { G.hover = -1; });
  $('restart').addEventListener('pointerdown', e => { e.preventDefault(); restartGame(); });
  $('restart').addEventListener('click', e => e.preventDefault());
  window.addEventListener('keydown', e => {
    const k = e.key;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (G.mode === 'card') { if (k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) startGame(); } return; }
    if (k === 'r' || k === 'R') { e.preventDefault(); if (!e.repeat) restartGame(); return; }
    if (G.mode === 'results') { if ((k === 'Enter' || k === ' ') && G.resT > 0.8 && !e.repeat) { e.preventDefault(); restartGame(); } return; }
    if (G.mode !== 'play') return;
    const mv = { ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], d: [1, 0], D: [1, 0], ArrowUp: [0, -1], w: [0, -1], W: [0, -1], ArrowDown: [0, 1], s: [0, 1], S: [0, 1] }[k];
    if (mv) {
      e.preventDefault();
      if (!G.kbd) { G.kbd = true; return; }        // the first press just shows the frame where it is
      const c = clamp((G.sel % COLS) + mv[0], 0, COLS - 1), r = clamp(Math.floor(G.sel / COLS) + mv[1], 0, ROWS - 1);
      G.sel = r * COLS + c; sfx('tick', 0.02, 4);
      return;
    }
    if (k === 'Enter' || k === ' ' || k === 'Spacebar') { e.preventDefault(); if (e.repeat) return; G.kbd = true; tryFlip(G.sel); }
  });
  document.addEventListener('gesturestart', e => e.preventDefault());
}
function controlsText() {
  $('ctl').innerHTML = IN.touch
    ? '<b>Tap</b> a card to flip it · <b>tap ↻</b> to reshuffle'
    : '<b>Click</b> a card, or choose with the <b>arrow keys</b> / <b>WASD</b> and flip with <b>Enter</b> or <b>Space</b><br><b>R</b> reshuffles';
  $('go').textContent = IN.touch ? 'Tap to start' : 'Click to start';
}

// ---- HUD
const HUD = { cache: {} };
const setTxt = (id, v) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; $(id).textContent = v; } };
function bump(id) { const p = $(id); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
function hudUpdate() {
  if (G.mode === 'card') return;
  setTxt('movesV', String(B.moves)); setTxt('pairsV', `${B.pairs}/${NPAIRS}`);
}

// ---- per-frame updates of the cards, the elf, the glints
function viewUpdate(dt) {
  for (let i = 0; i < V.length; i++) {
    const v = V[i], c = B.cards[i]; if (!c) continue;
    const want = (c.up || c.matched) && !(G.seq && G.seq.k === 'gather' && !G.seq.dealt) ? 1 : 0;
    v.f = want > v.f ? Math.min(want, v.f + dt / 0.2) : Math.max(want, v.f - dt / 0.2);
    if (v.pop >= 0) { if (v.popD > 0) v.popD -= dt; else v.pop += dt; }
    if (v.shake > 0) { if (v.shakeD > 0) v.shakeD -= dt; else v.shake = Math.max(0, v.shake - dt); }
    if (v.hopT !== -1 && v.hopT !== undefined) { v.hopT += dt; v.hop = v.hopT > 0 && v.hopT < 0.32 ? Math.sin(v.hopT / 0.32 * PI) * 6 : 0; if (v.hopT > 0.32) { v.hopT = -1; v.hop = 0; } }
    const hv = G.mode === 'play' && !G.busy && i === G.hover && !c.matched && !c.up ? 1 : 0; v.hov = damp(v.hov, hv, 18, dt); if (Math.abs(v.hov - hv) < 0.05) v.hov = hv;
    if (v.glint >= 0) { v.glint += dt; if (v.glint > 0.4) v.glint = -1; }
  }
  G.glintT -= dt;
  if (G.glintT <= 0) { G.glintT = vr(1.4, 2.8); const pick = V.map((v, i) => i).filter(i => B.cards[i] && !B.cards[i].up && !B.cards[i].matched && V[i].deal >= 1); if (pick.length) V[pick[(Math.random() * pick.length) | 0]].glint = 0; }
  const E = G.elf; if (E.hopT >= 0) { E.hopT += dt; if (E.hopT > E.hopDur) E.hopT = -1; }
}

// ---- the frame
function frame(now) {
  requestAnimationFrame(frame);
  const raw = PERF.last ? (now - PERF.last) / 1000 : 1 / 60; PERF.last = now;
  PERF.acc += raw; PERF.frames++; PERF.worstAcc = Math.max(PERF.worstAcc, raw);
  if (PERF.acc >= 0.5) { PERF.fps = Math.round(PERF.frames / PERF.acc); PERF.ms = +(PERF.acc / PERF.frames * 1000).toFixed(1); PERF.worst = +(PERF.worstAcc * 1000).toFixed(1); PERF.acc = 0; PERF.frames = 0; PERF.worstAcc = 0; }
  if (document.hidden) return;
  const t0 = performance.now(), dt = Math.min(raw, 0.1) * G.fast;
  G.t += dt;
  if (G.timing) G.playT += dt;
  if (G.mode === 'results') G.resT += dt;
  if (DEV && G.bot) devBot(dt);
  seqUpdate(dt);
  handleEvents();
  if (B.open.length === 2 && G.hideAt && G.t >= G.hideAt) { hideOpen(); handleEvents(); }
  viewUpdate(dt); placeCards();
  updateMotes(dt); payoffUpdate(dt); updateParts(dt);
  updateSnow(dt, G.snow, G.pay && G.pay.star ? 0.4 : 0.15);
  G.dim = damp(G.dim, G.dimTo, 3, dt); G.flash = Math.max(0, G.flash - dt * 1.6);
  drawScene();
  const fl = 0.86 + 0.14 * Math.sin(G.t * 9.1) * Math.sin(G.t * 5.3 + 1), [tx, ty] = LAY.tree;
  renderFrame({ t: G.t, floor: LAY.floor, dim: G.dim, lit: G.glow, win: [LAY.glass[0], LAY.glass[1], LAY.glass[0] + LAY.glass[2], LAY.glass[1] + LAY.glass[3]],
    fire: [LAY.spot[0], LAY.spot[1] - 10, fl], tree: [tx, ty - 50, G.glow], flash: G.flash * 0.75, tint: G.glow > 0 ? [1 + 0.05 * G.glow, 1, 1 - 0.06 * G.glow] : [1, 1, 1] });
  hudUpdate();
  fireTick(dt, G.mode !== 'card');
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}

window.stats = () => ({
  mode: G.mode, moves: B.moves, pairs: B.pairs, streak: B.streak, bestStreak: B.bestStreak, done: B.done, busy: G.busy, round: G.round,
  open: B.open.map(i => ({ i, icon: B.cards[i].icon })), sel: G.sel, kbd: G.kbd, time: +G.playT.toFixed(1), stars: B.done ? starsFor(B.moves) : 0,
  cards: B.cards.map((c, i) => { const [x, y] = toCss(...cardCenter(i)); return { x: Math.round(x), y: Math.round(y), up: c.up, matched: c.matched }; }),
  cardSize: [Math.round(CARD_W * R.px), Math.round(CARD_H * R.px)],
  tree: { ornaments: Object.values(G.deco).reduce((n, d) => n + (d[0] != null) + (d[1] != null), 0), strands: G.lights.filter(x => x != null).length, star: G.starLit != null },
  payoff: G.pay ? { t: +G.pay.t.toFixed(2), song: G.pay.song, star: G.pay.star, results: G.pay.res } : null,
  layout: { portrait: LAY.portrait, Vw: R.Vw, Vh: R.Vh, dps: R.dps, px: +R.px.toFixed(3), scene: [LAY.ox, LAY.oy] }, audio: audioState(), route: routeState(), touch: IN.touch,
  perf: { fps: PERF.fps, frameMs: PERF.ms, worstMs: PERF.worst, cpuMs: PERF.cpu, drawCalls: R.draws, quads: R.quads, particles: PARTS.length, res: `${R.Vw}x${R.Vh}`, dps: R.dps, dpr: R.dpr },
});
