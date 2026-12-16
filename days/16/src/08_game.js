// =====================================================================================
//  The game: modes (card -> play -> fail | take-off -> results), the song clock (the audio output
//  timestamp, or performance.now() when there is no sound), presses turned into bells, light and
//  reindeer, the count-in and section banners, the team lifting with harmony, the fail and the
//  take-off across the moon, the HTML HUD (written only when values change), input (two halves of
//  the screen, F / J and friends) and stats() for tests and perf.
// =====================================================================================
const PERF = { last: 0, acc: 0, frames: 0, fps: 60, ms: 16.7, cpu: 0, worst: 0, worstAcc: 0 };
const G = {
  mode: 'card', t: 0, fast: 1, clock: null, now: null, lastBeat: -99, trackA: 0, beatPulse: 0, winFlash: 0, aur: 0.1, flash: 0, snow: 70,
  resT: 0, res: null, endT: 0, showKeys: false, bot: null, q: [],
  lanes: [0, 1, 2].map(() => ({ v: 0, hold: 0, hit: 0, perfect: false })),
  team: { alt: 0, ph: 0, bob: 0, wave: 0, fly: false, dx: 0, up: 0, pairs: [0, 1, 2].map(() => ({ stomp: 0, alt: false, trip: 0, ring: 0, dy: 0 })) },
};
function later(dt, fn) { G.q.push({ at: G.t + dt, fn }); }
function runLater() { if (!G.q.length) return; const due = G.q.filter(e => e.at <= G.t); G.q = G.q.filter(e => e.at > G.t); for (const e of due) e.fn(); }
// the best score is the one thing kept between visits
const BEST_KEY = 'advent26-day16-best';
function loadBest() { try { S.best = Math.max(0, parseInt(localStorage.getItem(BEST_KEY), 10) || 0); } catch (e) { S.best = 0; } }
function saveBest() { try { localStorage.setItem(BEST_KEY, String(S.best)); } catch (e) {} }

// ---- the song clock: song time (s) at a performance.now() time (ms). With sound it is what you hear; without sound
// it runs on performance.now() and pauses while the tab is hidden.
function songNow(perfMs = performance.now()) {
  const c = G.clock; if (!c) return null;
  // a watchdog: if the audio clock hasn't moved 2.5 s after the start, play on without sound on performance.now()
  if (c.audio && G.t - c.startT > 2.5 && AU.ctx && AU.ctx.currentTime - c.ctx0 < 0.05) { bandStop(0.05); G.clock = { audio: false, p0: performance.now(), paused: 0, hid: 0, from: c.from - 0.35 }; return songNow(perfMs); }
  if (c.audio) { const h = heardAt(perfMs); if (h != null) return h - c.t0; }
  return (perfMs - c.p0 - c.paused) / 1000 * G.fast + c.from;
}
document.addEventListener('visibilitychange', () => {
  const c = G.clock; if (!c || c.audio) return;
  if (document.hidden) c.hid = performance.now(); else if (c.hid) { c.paused += performance.now() - c.hid; c.hid = 0; }
});

// ---- runs
function startGame() {
  if (G.mode !== 'card') return;
  audioUnlock(); windOn();
  $('card').classList.add('hide');
  startRun();
}
function setMode(m) { G.mode = m; document.body.className = m + (IN.touch ? ' touch' : ''); }
// start the song from a beat (0 normally; dev links jump ahead). Bells before it count as Perfect hits.
function startRun(fromBeat = 0) {
  audioUnlock(); windOn(); bandStop(0.05);
  newSong();
  if (fromBeat > 0) { for (const n of S.notes) if (n.beat < fromBeat - 0.01) press(n.lane, n.t - TUNE.offset); S.ev.length = 0; }
  const delay = 0.35;
  const band = live() ? bandStart(delay) : null;
  if (band) { band.e = Math.round(fromBeat * 2); band.t0 -= beatT(fromBeat); G.clock = { audio: true, t0: band.t0, startT: G.t, ctx0: AU.ctx.currentTime, from: beatT(fromBeat) }; CLK.off = null; }
  else G.clock = { audio: false, p0: performance.now() + delay * 1000, paused: 0, hid: 0, from: beatT(fromBeat) };
  Object.assign(G.team, { alt: 0, fly: false, dx: 0, up: 0, wave: 0 });
  for (const p of G.team.pairs) Object.assign(p, { stomp: 0, trip: 0, ring: 0, dy: 0 });
  PARTS.length = 0; POPS.length = 0; G.q = [];
  G.lastBeat = Math.floor(fromBeat) - 1; G.res = null; G.resT = 0; G.snow = 70;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // Space is a lane: never a focused button
  setMode('play');
  $('res').classList.add('hide');
  HUD.cache = {};
}
// a press on lane k at song time t (s): light the pad, ring a bell or stumble
function pressLane(k, t) {
  const L = G.lanes[k]; L.v = 1;
  if (G.mode !== 'play' || t == null) return null;
  const r = press(k, t);
  handleEvents();
  return r;
}

// ---- events -> sound, light, reindeer and pops
const RES_TXT = { perfect: 'PERFECT', good: 'GOOD' };
function handleEvents() {
  for (const e of S.ev) {
    const L = e.lane != null ? G.lanes[e.lane] : null, Pp = e.lane != null ? G.team.pairs[e.lane] : null, x = e.lane != null ? laneX(e.lane) : 0, hy = LAY.track.hit;
    switch (e.k) {
      case 'hit': {
        const n = e.n;
        if (n.m) sfx('bell' + e.lane, 0, n.m, e.res); else sfx('echo' + e.lane, 0, CHORD_OF(n.beat)[1][2] + 12);
        L.hit = 1; L.perfect = e.res === 'perfect';
        Pp.stomp = 0.2; Pp.alt = !Pp.alt; Pp.ring = 1; Pp.dy = 0;
        pop(RES_TXT[e.res], x, hy - 26, e.res === 'perfect' ? tint(1, 0.95, 0.6) : tint(0.75, 0.88, 1), 1, 0.5);
        sparkles(x, hy, e.res === 'perfect' ? 8 : 4, [BELLC[n.dbl ? 3 : e.lane].c, WHITE], 30, 0.45);
        if (e.combo > 0 && e.combo % 25 === 0) { sfx('combo', 0.1, e.combo); pop(`${e.combo} COMBO!`, (laneX(0) + laneX(1)) / 2, hy - 44, tint(1, 0.86, 0.35), 2, 1.1); bump('comboP'); }
        if (e.combo === 20 || (e.combo > 20 && e.combo % 25 === 0)) G.team.wave = 1.2;
        break;
      }
      case 'oops':
        sfx('oops', 0.06); Pp.trip = Math.max(Pp.trip, 0.3); L.hit = 0;
        pop('OOPS', x, hy - 26, tint(1, 0.6, 0.55), 1, 0.5);
        poof(pairPos(e.lane)[0], LAY.team[1] - 2, 3, tint(0.85, 0.9, 1, 0.7), 2);
        break;
      case 'miss':
        sfx('miss', 0.05); Pp.trip = Math.max(Pp.trip, 0.22);
        pop('MISS', x, hy - 26, tint(0.65, 0.66, 0.78), 1, 0.45);
        break;
      case 'fail': beginFail(); break;
      case 'done': beginTakeoff(); break;
    }
  }
  S.ev.length = 0;
}
const pairPos = k => [LAY.team[0] + 44 + k * LAY.gap + Math.round(G.team.dx), LAY.team[1] - Math.round(G.team.alt)];
// the beat: Santa bobs, the rings pulse, hooves stomp in the intro, the count-in, banners before each section
function onBeat(b) {
  if (b >= 0 && b < 4) { const p = G.team.pairs[b % 3]; p.stomp = 0.2; p.alt = !p.alt; }
  const cx = (laneX(0) + laneX(1)) / 2, cy = LAY.track.top + (LAY.track.hit - LAY.track.top) * 0.4;
  if (b >= 4 && b < 8) pop(['3', '2', '1', 'JINGLE!'][b - 4], cx, cy, tint(1, 0.92, 0.6), b === 7 ? 2 : 3, SPB * 0.95);
  for (const sec of SECTIONS) if (b === sec.at - 3 && sec.at > INTRO) pop(sec.name.toUpperCase() + '!', cx, cy, sec.kind === 'hard' ? tint(1, 0.8, 0.4) : tint(0.75, 0.95, 1), 2, SPB * 3);
}

// ---- the end of a song: a fail (the team trips into a snowdrift) or the take-off (up across the moon)
function beginFail() {
  setMode('fail'); G.endT = G.t;
  bandStop(0.5); sfx('trip', 0.1);
  for (const p of G.team.pairs) p.trip = 1.6;
  later(0.55, () => { for (let k = 0; k < 3; k++) { const [px, py] = pairPos(k); poof(px, py - 2, 10, tint(0.9, 0.94, 1, 0.85), 4); } poof(LAY.team[0] + 6, LAY.team[1] - 4, 8, tint(0.9, 0.94, 1, 0.85), 4); });
  later(2.1, () => { if (G.mode === 'fail') showResults('fail'); });
}
function beginTakeoff() {
  G.endT = G.t; G.team.fly = true; saveBest();
  sfx('whoosh', 0.2); later(0.3, () => sfx('sparkle', 0.2));
  G.flash = 0.5; G.winFlash = 1; G.snow = 130;
  later(TAKEOFF.res, () => { if (G.mode === 'play') showResults('done'); });
}
// the take-off path: the team's middle rises to the moon's height and glides level across its face (each sprite turns to a
// silhouette over the moon, see drawTeam), then climbs off the top of the screen. TAKEOFF.cross: when the middle is on the moon (s)
const TAKEOFF = { cross: 2.0, rise: 1.4, climb: 2.7, res: 4.3 };
const teamMid = () => [LAY.team[0] + 50, LAY.team[1] - 14];
function takeoffUpdate(dt) {
  const T = G.team; if (!T.fly || G.mode !== 'play' && G.mode !== 'results') return;
  const s = G.t - G.endT, [mx, my] = LAY.moon, [xs, ys] = teamMid(), v = (mx - xs) / TAKEOFF.cross;
  const y = ys + (my - ys) * easeOut(Math.min(1, s / TAKEOFF.rise)) - (s > TAKEOFF.climb ? 150 * Math.pow(s - TAKEOFF.climb, 2) : 0);
  T.dx = v * s; T.up = ys - y;
}
// ---- results: the song done ('done') or the team in the snowdrift ('fail')
function showResults(kind) {
  setMode('results'); G.resT = 0; G.res = kind;
  const st = stars(), p = Math.round(pct() * 100), nb = S.newBest && kind === 'done', fc = fullCombo();
  $('resD').textContent = kind === 'done' ? (fc ? 'Full combo!' : 'Jingle Bells') : `${Math.round(sat(S.failT / beatT(SONG_END)) * 100)}% of the song`;
  $('resT').textContent = kind === 'fail' ? 'Into the snowdrift!' : st === 3 ? 'Sleigh-tastic!' : st === 2 ? 'Lift-off!' : 'Off they go!';
  $('stars').innerHTML = [0, 1, 2].map(i => `<i class="${i < st ? 'on' : ''}">★</i>`).join('');
  $('resN').textContent = String(S.score);
  $('resNL').textContent = kind === 'done' ? `points · grade ${p}%` : 'points';
  $('resB').innerHTML = kind === 'done' ? `Best ${S.best}` + (nb ? '<span class="nb">New best!</span>' : '') : (S.best ? `Best ${S.best}` : '');
  const c = S.counts;
  $('resC').innerHTML = `Perfect <b>${c.perfect}</b> · Good <b>${c.good}</b> · Miss <b>${c.miss}</b> · Oops <b>${c.oops}</b> · Best combo <b>${S.maxCombo}</b>`;
  $('resHint').textContent = kind === 'fail' ? 'The harmony ran out. Ring each bell as it reaches its ring, and only then.'
    : fc && st === 3 ? 'Not one bell missed. The reindeer are speechless.'
    : st === 3 ? 'Three stars! Now try for a full combo: no misses, no stumbles.'
    : st === 2 ? `${STAR3 * 100}% for three stars.` : `${STAR2 * 100}% for two stars, ${STAR3 * 100}% for three.`;
  $('again').innerHTML = 'Play again<kbd>Enter</kbd>';
  $('res').classList.remove('hide');
}
function primary() { if (G.mode === 'results' && G.resT > 0.4) startRun(); }

// ---- input: the screen's thirds are the three bells; keys F (D, S, ←), Space (G, H, ↓, ↑) and J (K, L, →)
const IN = { touch: false, ptr: new Map(), keys: new Map() };
const KEY_LANE = { KeyF: 0, KeyD: 0, KeyS: 0, ArrowLeft: 0, Space: 1, KeyG: 1, KeyH: 1, ArrowDown: 1, ArrowUp: 1, KeyJ: 2, KeyK: 2, KeyL: 2, ArrowRight: 2 };
// an input event's time (event.timeStamp is on the performance.now() clock in modern browsers)
const evTime = e => { const n = performance.now(), s = e && e.timeStamp; return s > 0 && Math.abs(n - s) < 500 ? s : n; };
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
    if (G.mode !== 'play') return;
    const k = clamp(Math.floor(e.clientX / innerWidth * 3), 0, 2);
    IN.ptr.set(e.pointerId, k); G.lanes[k].hold++;
    pressLane(k, songNow(evTime(e)));
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  });
  const up = e => { const k = IN.ptr.get(e.pointerId); if (k != null) { IN.ptr.delete(e.pointerId); G.lanes[k].hold = Math.max(0, G.lanes[k].hold - 1); } };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, up);
  $('go').addEventListener('click', startGame);
  $('again').addEventListener('click', () => primary());
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, enter = k === 'Enter' || k === ' ' || k === 'Spacebar';
    if (G.mode === 'card') { if (enter) { e.preventDefault(); if (!e.repeat) startGame(); } return; }
    const lane = G.mode === 'play' ? KEY_LANE[e.code] : null;
    if (lane != null) {
      e.preventDefault(); if (e.repeat || IN.keys.has(e.code)) return;
      IN.keys.set(e.code, lane); G.lanes[lane].hold++;
      pressLane(lane, songNow(evTime(e)));
      return;
    }
    if (k === 'Enter') { e.preventDefault(); if (!e.repeat) primary(); return; }
    if ((k === 'r' || k === 'R') && !e.repeat && G.mode === 'results') { e.preventDefault(); primary(); }
  });
  window.addEventListener('keyup', e => { const lane = IN.keys.get(e.code); if (lane != null) { IN.keys.delete(e.code); G.lanes[lane].hold = Math.max(0, G.lanes[lane].hold - 1); } });
  window.addEventListener('blur', () => { IN.keys.clear(); IN.ptr.clear(); for (const L of G.lanes) L.hold = 0; });
  document.addEventListener('gesturestart', e => e.preventDefault());
}
function controlsText() {
  $('ctl').innerHTML = IN.touch
    ? 'Tap the <b class="kl">left</b>, <b class="km">middle</b> or <b class="kr">right</b> third of the screen for a <b class="kl">red</b>, <b class="km">blue</b> or <b class="kr">green</b> bell. Two gold bells: both at once!'
    : '<span class="keys kl">F</span> <span class="keys km">Space</span> <span class="keys kr">J</span> ring the <b class="kl">red</b>, <b class="km">blue</b> and <b class="kr">green</b> bells (or <b>&larr;</b> <b>&darr;</b> <b>&rarr;</b>). Two gold bells: both at once!<br><b>Enter</b> starts and plays again';
  $('go').textContent = IN.touch ? 'Tap to start' : 'Click to start';
}

// ---- HUD
const HUD = { cache: {} };
const setTxt = (id, v) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; $(id).textContent = v; } };
function bump(id) { const p = $(id); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
function hudUpdate() {
  if (G.mode === 'card') return;
  setTxt('scoreV', String(S.score)); setTxt('comboV', String(S.combo));
  const w = Math.round(S.harmony * 100);
  if (HUD.cache.w !== w) { HUD.cache.w = w; $('meterV').style.width = `calc(${w}% - 6px)`; }
  const low = S.harmony < 0.25 && G.mode === 'play' && !G.team.fly;
  if (HUD.cache.low !== low) { HUD.cache.low = low; $('meter').classList.toggle('low', low); }
}

// ---- the team: stomps and trips decay; the team rises with harmony (more as the song goes on), gallops when it flies
function teamUpdate(dt, now) {
  const T = G.team;
  for (const p of T.pairs) { p.stomp = Math.max(0, p.stomp - dt); p.trip = Math.max(0, p.trip - dt); p.ring = Math.max(0, p.ring - dt * 3); }
  T.wave = Math.max(0, T.wave - dt);
  const lift = LAY.portrait ? 24 : 28;
  let to = 0;
  if (G.mode === 'play' && now != null && !T.fly) to = lift * sstep(0.55, 1, S.harmony) * (0.3 + 0.7 * sat(now / beatT(SONG_END)));
  if (G.mode === 'fail') to = 0;
  if (T.fly) to = T.up;
  T.alt = T.fly ? to : damp(T.alt, to, G.mode === 'fail' ? 8 : 1.6, dt);
  T.ph += dt * (T.alt > 3 || T.fly ? 9 : 2);
  T.bob = G.beatPulse;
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
  if (G.mode === 'results') G.resT += dt;
  bandPump();
  const now = G.now = (G.mode === 'play' || G.mode === 'fail') ? songNow() : null;
  if (DEV && G.bot && now != null) devBot(now);
  if (G.mode === 'play' && now != null) { update(now); handleEvents(); }
  runLater();
  // the beat
  if (now != null && G.mode === 'play') {
    const b = Math.floor(now / SPB); while (G.lastBeat < b) { G.lastBeat++; onBeat(G.lastBeat); }
    G.beatPulse = now > 0 ? 1 - sat(((now / SPB) % 1) * 4) : 0;
  } else G.beatPulse = damp(G.beatPulse, 0, 6, dt);
  for (const L of G.lanes) { L.v = L.hold > 0 ? 1 : Math.max(0, L.v - dt / 0.12); L.hit = Math.max(0, L.hit - dt / 0.25); }
  teamUpdate(dt, now); takeoffUpdate(dt); updateParts(dt);
  updateSnow(dt, G.snow, 0.15);
  G.trackA = damp(G.trackA, G.mode === 'play' || G.mode === 'fail' ? 1 : 0, 5, dt);
  G.aur = damp(G.aur, G.team.fly ? 1 : G.mode === 'play' ? 0.12 + 0.88 * sstep(0.4, 1, S.harmony) : 0.15, 1.5, dt);
  G.winFlash = Math.max(0, G.winFlash - dt * 0.8); G.flash = Math.max(0, G.flash - dt * 1.6);
  drawScene(now);
  renderFrame({ t: G.t, hor: LAY.hor, dim: 1, warm: 0.25 + 0.35 * G.aur, aur: G.aur, moon: LAY.moon, lights: sceneLights(),
    amb: [0.6, 0.68, 0.92], samb: [0.76, 0.8, 0.98], flash: G.flash * 0.7, tint: [1, 1, 1] });
  hudUpdate();
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}
// pools of light on the snow: the lanterns, the workshop windows, Rudolph's nose
function sceneLights() {
  const out = [];
  for (const [lx, ly] of LAY.lanterns) out.push([lx, ly + 1, 16, 0.5, 1, 0.75, 0.42]);
  LAY.houses.forEach(h => out.push([h[1], h[2] + 3, h[0] === 'workshop' ? 30 : 18, 0.35 + G.winFlash * 0.4, 1, 0.72, 0.38]));
  const [nx, ny] = pairPos(2); if (G.team.alt < 20) out.push([nx + 16, LAY.team[1] + 1, 10, 0.5, 1, 0.25, 0.2]);
  return out.slice(0, NLIGHT);
}

window.stats = () => ({
  mode: G.mode, phase: S.phase, now: G.now == null ? null : +G.now.toFixed(3), harmony: +S.harmony.toFixed(3), score: S.score, combo: S.combo, maxCombo: S.maxCombo,
  counts: S.counts ? Object.assign({}, S.counts) : null, stars: stars(), pct: +pct().toFixed(3), fc: fullCombo(), best: S.best, newBest: S.newBest, res: G.mode === 'results' ? G.res : null,
  section: G.now != null ? sectionAt(G.now) : '', bells: SONG.chart.length, next: S.notes[S.next] ? { t: S.notes[S.next].t, lane: S.notes[S.next].lane } : null,
  lanes: [0, 1, 2].map(k => { const [x, y] = toCss(laneX(k), LAY.track.hit); return { x: Math.round(x), y: Math.round(y) }; }),
  team: { alt: +G.team.alt.toFixed(1), fly: G.team.fly, dx: Math.round(G.team.dx) },
  layout: { portrait: LAY.portrait, Vw: R.Vw, Vh: R.Vh, dps: R.dps, px: +R.px.toFixed(3), scene: [LAY.ox, LAY.oy] }, audio: audioState(), route: routeState(), clock: G.clock ? (G.clock.audio ? 'audio' : 'perf') : null, touch: IN.touch,
  perf: { fps: PERF.fps, frameMs: PERF.ms, worstMs: PERF.worst, cpuMs: PERF.cpu, drawCalls: R.draws, quads: R.quads, particles: PARTS.length, res: `${R.Vw}x${R.Vh}`, dps: R.dps, dpr: R.dpr },
});
