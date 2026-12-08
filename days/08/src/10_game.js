// =====================================================================================
//  The game: modes (card -> play -> over -> results), a fixed 60 Hz battle step, events turned
//  into particles, pops and sound, the camera, the HTML HUD (written only when values change),
//  hints, the payoff (the Frost Workshop collapses into presents and fireworks under the
//  aurora), and stats() for tests and the PR's perf report.
// =====================================================================================
const STEP = 1 / 60;
const PERF = { last: 0, acc: 0, frames: 0, fps: 60, ms: 16.7, cpu: 0, worst: 0, worstAcc: 0 };
Object.assign(G, { vt: 0, acc: 0, slow: 1, fast: 1, flash: 0, payoff: null, resT: 0, seed: 8, hints: {}, aurora: 0.22, smokeT: 0, sleighs: [] });

function startGame() {
  audioUnlock();
  newBattle(G.seed, { god: DEV && PARAMS.has('god') });
  PARTS.length = 0; POPS.length = 0;
  for (const b of BASES) Object.assign(b, { gone: false, sink: 0, shake: 0, flash: 0, chunkT: 0 });
  Object.assign(G, { mode: 'play', slow: 1, payoff: null, flash: 0, acc: 0, hints: {}, aurora: 0.22, resT: 0, sleighs: [] });
  document.body.className = 'play' + (IN.touch ? ' touch' : '');
  $('card').classList.add('hide'); $('res').classList.add('hide');
  CAM.vx = 0; CAM.x = camClamp(0); IN.keys.l = IN.keys.r = false;
  HUD.cache = {};
  music(true);
  tip(IN.touch ? 'Tap a unit button to send troops down the lane' : 'Press 1, 2 or 3 (or click a button) to send troops', 6, 'start');
}
function tryDeploy(type) {
  if (G.mode !== 'play') return;
  const b = $('b_' + type);
  const why = deploy(0, type);
  b.classList.remove('go', 'no'); void b.offsetWidth; b.classList.add(why ? 'no' : 'go');
}
function tryBuild() {
  if (G.mode !== 'play') return;
  const b = $('b_cannon'), why = buildCannon(0);
  b.classList.remove('go', 'no'); void b.offsetWidth; b.classList.add(why ? 'no' : 'go');
}
function trySanta() {
  if (G.mode !== 'play') return;
  const why = canCall(0);
  if (why === 'charge') tip('Santa comes when the meter is full: it fills as your army fights', 2.2);
  else if (why === 'here') tip('Santa is already on the lane', 1.6);
  else if (!why) callSanta(0);
}
// sleighs crossing the sky leave a trail of sparkles
function sleighUpdate(dt) {
  let n = 0;
  for (const sl of G.sleighs) {
    sl.t += dt; if (sl.t > 3.2) continue; G.sleighs[n++] = sl;
    sl.sp -= dt;
    if (sl.sp <= 0) {
      sl.sp = 0.03;
      const x = sl.x + (sl.t - SLEIGH.over) * SLEIGH.speed - 12, y = -sleighAlt() - Math.max(0, sl.t - SLEIGH.over) * 26 + 3;
      part({ k: 'spark', x: x + vr(-2, 2), y: y + vr(-2, 2), vx: vr(-20, -5), vy: vr(-4, 10), g: 12, life: vr(0.5, 0.9), c: [tint(1, 0.85, 0.3), tint(1, 1, 1), tint(1, 0.4, 0.4)][(Math.random() * 3) | 0], add: true, twinkle: true });
    }
  }
  G.sleighs.length = n;
}

// ---- events -> effects and sound
const DIE_COLS = { elf: [C.green, C.red, C.skin, C.snow], snowman: [C.snow, C.snowS, C.coal, C.red], reindeer: [C.wood, C.tan, C.red, C.gold], santa: [C.red, C.snow, C.gold, C.tan] };
function handleEvents() {
  const quiet = G.mode === 'card';
  for (const e of G.ev) {
    const y = e.y != null ? 3 + e.y : 0;
    switch (e.k) {
      case 'deploy':
        poof(e.x + (e.team ? -4 : 4), y - 2, 5, tint(0.95, 0.97, 1, 0.8), 3);
        if (!quiet) { if (e.team === 0) { sfx('deploy', 0.03, e.type); G.hints.start = true; hideTip('start'); } else { sfx('enemy', 0.2); if (!G.hints.frost) { G.hints.frost = true; banner('Here comes the frost!', 'Answer each frost troop with the one that beats it', 'frost', 2.4); sfx('wave', 1); } if (e.tag === 'guard' && !G.hints.guard) { G.hints.guard = true; tip('Jack Frost answers your troops with the ones that beat them', 3.2); } else enemyHint(e.type); } }
        break;
      case 'nope':
        if (e.why === 'candy') tip(e.type === 'cannon' ? `A cannon costs ${cannonCost(0)} candy canes` : 'Not enough candy canes yet: defeat frost troops to earn more', 2.2);
        else if (e.why === 'max') tip(`Your workshop already has all ${CANNON.max} cannons`, 2);
        else if (e.why === 'full') tip(`The lane is full (${MAXU} troops)`, 2);
        if (!quiet) sfx('nope', 0.15);
        break;
      case 'throw': if (!quiet) sfx('throw', 0.06); break;
      case 'melee':
        if (e.sack) { burst(e.x, y - 6, 12, [C.tan, C.snow, C.white, C.gold], 55, 40, 200, 0.5); CAM.shake = Math.max(CAM.shake, 1); poof(e.x, y - 2, 4, WHITE, 3); if (!quiet) sfx('sack', 0.08); break; }
        burst(e.x, (e.y != null ? y : 3) - 8, e.charge ? 14 : 4, [C.snow, C.white, C.snowS], e.charge ? 50 : 25, 20, 160, 0.4);
        if (e.charge) { CAM.shake = Math.max(CAM.shake, 1.6); pop('CHARGE!', e.x, y - 30, tint(1, 0.85, 0.35)); poof(e.x, y - 2, 6, WHITE, 4); }
        if (!quiet) sfx(e.charge ? 'charge' : 'melee', 0.05, e.base);
        break;
      case 'hit':
        if (e.tag === 'super') { pop('SUPER!', e.x, y - 30, tint(1, 0.6, 0.25)); if (!quiet) sfx('super', 0.1); }
        break;
      case 'splash': {
        const ice = e.kind === 'ice' || e.kind === 'icecannon';
        burst(e.x, (e.y != null ? 3 + e.y : 3) - e.z, e.base ? 10 : 6, ice ? [C.ice, C.cyan, C.white] : [C.white, C.snow, C.snowS], 35, 25, 180, 0.45);
        if (e.base) flash(e.x, 3 - e.z, 10, ice ? tint(0.4, 0.8, 1, 0.6) : tint(1, 1, 1, 0.5));
        if (!quiet) sfx('splash', 0.05, ice);
        break;
      }
      case 'die':
        if (e.team === 1) {
          burst(e.x, y - 10, 14, [C.ice, C.cyan, C.white, C.ice2], 45, 40, 200, 0.7);
          poof(e.x, y - 6, 5, tint(0.8, 0.95, 1, 0.8), 3);
          if (e.bounty && !quiet) { pop('+' + e.bounty, e.x, y - 26, tint(1, 0.88, 0.45), SPR.candy); sfx('candy', 0.05); }
        } else if (e.type === 'santa') {
          // Santa isn't beaten, just worn out: a puff of snow and he's whisked home
          poof(e.x, y - 12, 14, WHITE, 4); burst(e.x, y - 14, 18, DIE_COLS.santa, 50, 50, 200, 0.8);
          if (!quiet) tip('Jack Frost\'s troops wore Santa out. Fill the meter to call him again', 3);
        } else burst(e.x, y - 8, 12, DIE_COLS[e.type], 40, 35, 200, 0.7);
        if (!quiet) sfx('die', 0.06, e.team);
        break;
      case 'base': {
        const b = BASES[e.team]; b.shake = 0.18; b.flash = 0.6;
        burst(e.x, -vr(6, 40), 5, e.team ? [C.ice, C.white, C.ice2] : [C.red, C.snow, C.woodD], 35, 25, 200, 0.5);
        if (!quiet) { sfx('base', 0.12); if (e.team === 0) { const p = $('youB'); p.classList.remove('hit'); void p.offsetWidth; p.classList.add('hit'); } else { const p = $('foeB'); p.classList.remove('hit'); void p.offsetWidth; p.classList.add('hit'); } }
        break;
      }
      case 'cannon': poof(e.x, -e.z, 3, tint(0.9, 0.95, 1, 0.7), 3); flash(e.x, -e.z, 8, e.team ? tint(0.5, 0.9, 1, 0.5) : tint(1, 0.8, 0.4, 0.5), 0.1); if (!quiet) sfx('cannon', 0.12); break;
      case 'build': {
        const x = cannonX(e.team, e.slot), z = cslot(e.team, e.slot).z;
        poof(x, -z, 8, WHITE, 3); burst(x, -z - 2, 12, e.team ? [C.ice, C.cyan, C.white] : [C.gold, C.red, C.white], 40, 30, 160, 0.6, -z + 2);
        if (!quiet) { sfx('build', 0.1); if (e.team === 0) pop('CANNON!', x, -z - 14, tint(1, 0.85, 0.35)); else tip('Jack Frost built another cannon on his workshop', 2.4); }
        break;
      }
      case 'santa':
        G.sleighs.push({ x: e.x, t: 0, sp: 0 });
        if (!quiet) { tip('Here comes Santa! Look up', 1.6); sfx('sleigh', 1); }
        break;
      case 'stomp':
        CAM.shake = Math.max(CAM.shake, 3); G.flash = Math.max(G.flash, 0.3);
        poof(e.x, y - 2, 16, WHITE, 4); burst(e.x, y - 4, 26, [C.snow, C.white, C.gold, C.red], 90, 70, 220, 0.8); flash(e.x, y - 10, 30, tint(1, 0.85, 0.5, 0.7), 0.25);
        pop('HO HO HO!', e.x, y - 40, tint(1, 0.4, 0.35));
        if (!quiet) { sfx('stomp', 0.2); if (e.team === 0) banner('Santa is here!', 'His sack hits every frost troop in reach', 'santa', 1.8); }
        break;
      case 'leave':
        G.sleighs.push({ x: e.x, t: 0.05, sp: 0 }); poof(e.x, y - 6, 8, WHITE, 3);
        if (!quiet) { pop('MERRY CHRISTMAS!', e.x, y - 40, tint(1, 0.85, 0.35)); sfx('sleigh', 1); }
        break;
      case 'push': if (!quiet) {
        // Jack sends a group: name it when it leans on one type, so reading it and sending the counter pays off
        const who = { elf: 'Frost Imps', snowman: 'Ice Snowmen', reindeer: 'Frost Elk' }[e.theme], beat = { elf: 'Reindeer', snowman: 'Elves', reindeer: 'Snowmen' }[e.theme];
        if (who && G.hints.frost) { banner(`Jack Frost attacks: ${who}!`, `Send ${beat}`, 'frost', 2); sfx('wave', 1); }
      } break;
      case 'fury': if (!quiet) { banner('Jack Frost lost his patience!', 'His troops get tougher every minute now: break through!', 'frost', 2.8); sfx('fury', 1); } break;
    }
  }
  G.ev.length = 0;
}
// the first time each frost unit shows up, say what beats it
function enemyHint(type) {
  const k = 'e_' + type; if (G.hints[k] || G.t < 3) return; G.hints[k] = true;
  const txt = { elf: 'Frost Imps! Reindeer trample them', snowman: 'Ice Snowmen throw from afar: Elves chop them', reindeer: 'Frost Elk charge in: Snowmen pelt them' }[type];
  tip(txt, 3.4);
}

// ---- the end: payoff or defeat
function beginOver() {
  const win = G.over.winner === 0;
  G.mode = 'over'; G.payoff = { t: 0, win, fw: 1.4, gifts: false, fan: false };
  G.slow = 0.3; G.flash = 0.9; CAM.shake = 3; CAM.vx = 0; document.body.classList.add('over');
  // the loser's cannons are blown off the walls
  const lt = win ? 1 : 0, cs = SPR['cannon' + lt];
  G.side[lt].cannons.forEach((c, i) => part({ k: 'chunk', spr: cs, x: cannonX(lt, i), y: 3 - cslot(lt, i).z, vx: (win ? 1 : -1) * vr(20, 70), vy: vr(-150, -80), g: 260, vr: vr(-10, 10), life: 3, floor: vr(3, 12), bounce: 0.4 }));
  G.side[lt].cannons.length = 0;
  music(false); sfx('crash', 0);
  const b = BASES[win ? 1 : 0];
  b.shake = 99;
  hideTip(); banner(win ? 'The Frost Workshop is falling!' : 'Santa\'s Workshop is freezing!', '', win ? 'warm' : 'frost', 2);
  // the losing army shatters
  for (const u of G.units) if (u.shatter) {
    const y = 3 + u.y;
    if (u.team === 1) burst(u.x, y - 10, 16, [C.ice, C.cyan, C.white, C.ice2], 55, 50, 220, 0.9); else burst(u.x, y - 8, 12, DIE_COLS[u.type], 45, 40, 200, 0.8);
  }
}
function payoffUpdate(dt) {
  const P = G.payoff; if (!P) return;
  P.t += dt;
  const b = BASES[P.win ? 1 : 0], B = P.win ? SPR.fortress : SPR.workshop, s = B.s;
  if (P.t > 0.7 && G.slow < 1) { G.slow = 1; sfx('rumble', 0, 2.6); }
  // collapse: shake, sink, chunks flying, snow billowing
  if (P.t > 0.8 && !b.gone) {
    b.sink = Math.min(s.h, (P.t - 0.8) ** 2 * 22);
    b.chunkT -= dt;
    if (b.chunkT <= 0) {
      b.chunkT = 0.05;
      const cw = 8, ch = 8, sx = Math.floor(Math.random() * (s.w / cw)) * cw, sy = Math.floor(Math.random() * Math.max(1, (s.h - b.sink) / ch)) * ch;
      if (s.pix.get(sx + 4, sy + 4)) part({ k: 'chunk', spr: s, src: [s.x + sx, s.y + sy, cw, ch], x: b.x - s.ax + sx + 4, y: 5 - s.ay + sy + 8 + b.sink, vx: vr(-60, 60), vy: vr(-120, -40), g: 260, vr: vr(-8, 8), life: vr(1.4, 2.2), floor: vr(2, 14), bounce: 0.35 });
      poof(b.x + vr(-34, 34), vr(0, 6), 2, tint(0.92, 0.95, 1, 0.85), 4);
      CAM.shake = Math.max(CAM.shake, 1.2);
    }
    if (b.sink >= s.h) { b.gone = true; sfx('crash', 0); poof(b.x, 4, 24, WHITE, 4); CAM.shake = 3; }
  }
  if (P.win) {
    G.aurora = Math.min(1, G.aurora + dt * 0.3);
    // presents burst out of the ruins
    if (P.t > 1.3 && !P.gifts) {
      P.gifts = true; G.flash = 0.5;
      for (let i = 0; i < 70; i++) part({ k: 'gift', spr: SPR.gifts[i % SPR.gifts.length], x: b.x + vr(-20, 20), y: -vr(4, 30), vx: vr(-95, 70), vy: vr(-200, -90), g: 240, vr: vr(-9, 9), life: vr(5, 8), floor: vr(4, 13), bounce: 0.45 });
      for (let i = 0; i < 40; i++) part({ k: 'spark', x: b.x + vr(-25, 25), y: -vr(5, 40), vx: vr(-60, 60), vy: vr(-130, -40), g: 60, drag: 1, life: vr(1, 2), c: [tint(1, 0.3, 0.3), tint(0.3, 1, 0.4), tint(1, 0.85, 0.3), tint(0.4, 0.6, 1)][i % 4], add: true, twinkle: true });
    }
    if (P.t > 1.8 && !P.fan) { P.fan = true; sfx('fanfare', 0); banner('Merry Christmas!', 'The Frost Workshop is presents now', 'warm', 3); }
    // fireworks over the field
    P.fw -= dt;
    if (P.t > 1.6 && P.fw <= 0) {
      P.fw = vr(0.2, 0.42);
      const cols = [tint(1, 0.35, 0.35), tint(0.35, 1, 0.5), tint(1, 0.85, 0.3), tint(0.45, 0.7, 1), tint(1, 0.5, 0.9), tint(0.6, 1, 1)];
      const x = CAM.x + vr(R.Vw * 0.1, R.Vw * 0.9), top = -(LAY.gy - 14);
      rocket(x, 0, top * vr(0.45, 0.85), cols[(Math.random() * cols.length) | 0]);
    }
    if (P.t > 5.6 && G.mode === 'over') showResults(true);
  } else {
    if (P.t > 1.2 && !P.fan) { P.fan = true; sfx('lose', 0); }
    if (P.t > 4 && G.mode === 'over') showResults(false);
  }
}
function showResults(win) {
  G.mode = 'results'; G.resT = 0; document.body.className = 'results' + (IN.touch ? ' touch' : '');
  const s0 = G.side[0], m = Math.floor(G.over.t / 60), sec = Math.floor(G.over.t % 60);
  const hp = Math.round(s0.hp / BASE.hp * 100);
  $('res').classList.toggle('lose', !win);
  $('resD').textContent = 'Day 8 · ' + (win ? 'Victory' : 'Defeat');
  $('resT').textContent = win ? 'Merry Christmas!' : 'Frozen solid!';
  $('resS').textContent = win ? 'Jack Frost\'s workshop is a pile of presents.' : 'Jack Frost froze Santa\'s Workshop. Warm up and try again!';
  const stars = win ? (hp >= 70 ? 3 : hp >= 35 ? 2 : 1) : 0;
  $('resStars').textContent = win ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
  const rows = [['Battle time', `${m}:${String(sec).padStart(2, '0')}`], ['Troops sent', s0.deployed], ['Frost troops defeated', s0.kills], ['Troops lost', s0.lost], ['Cannons built', s0.built], ['Candy canes earned', Math.round(s0.earned)], ['Workshop health', hp + '%']];
  $('resTab').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
  $('again').textContent = win ? 'Battle again' : 'Try again';
  $('res').classList.remove('hide');
}

// ---- camera
function cameraUpdate(dt) {
  let target;
  if (G.mode === 'card') target = (Math.sin(G.vt * 0.08 - 1.2) * 0.5 + 0.5) * (FIELD.W - R.Vw);
  else if (G.payoff) target = BASES[G.payoff.win ? 1 : 0].x - R.Vw / 2 + (G.payoff.win ? -R.Vw * 0.12 : R.Vw * 0.12);
  if (target != null) CAM.x = damp(CAM.x, target, G.payoff ? 1.6 : 1.8, dt);
  else {
    // during a battle the camera only moves when you move it: held keys, and the glide after a flick
    const k = (IN.keys.r ? 1 : 0) - (IN.keys.l ? 1 : 0);
    if (k) { CAM.x += k * PAN_SPEED * dt; CAM.vx = 0; }
    if (CAM.vx && IN.drag == null) { CAM.x += CAM.vx * dt; CAM.vx *= Math.exp(-4 * dt); if (Math.abs(CAM.vx) < 8) CAM.vx = 0; }
  }
  const was = CAM.x; CAM.x = camClamp(CAM.x); if (was !== CAM.x) CAM.vx = 0;
  CAM.shake = Math.max(0, CAM.shake - dt * 5);
}

// ---- HUD
const HUD = { cache: {}, tipT: 0, tipId: null, banT: 0 };
const setTxt = (id, v) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; $(id).textContent = v; } };
const setCls = (el, k, on) => { const key = el.id + '.' + k; if (HUD.cache[key] !== on) { HUD.cache[key] = on; el.classList.toggle(k, on); } };
const setTf = (el, v) => { if (HUD.cache[el.id || el.className] !== v) { HUD.cache[el.id || el.className] = v; el.style.transform = v; } };
function hudUpdate(dt) {
  if (HUD.banT > 0) { HUD.banT -= dt; if (HUD.banT <= 0) $('banner').classList.remove('on'); }
  if (HUD.tipT > 0) { HUD.tipT -= dt; if (HUD.tipT <= 0) $('tip').classList.remove('on'); }
  if (G.mode !== 'play' && G.mode !== 'over') return;
  const s0 = G.side[0], s1 = G.side[1];
  setTxt('candyV', String(Math.floor(s0.candy)));
  setTxt('youV', String(Math.ceil(s0.hp))); setTxt('foeV', String(Math.ceil(s1.hp)));
  setTf($('youF'), `scaleX(${(s0.hp / BASE.hp).toFixed(3)})`); setTf($('foeF'), `scaleX(${(s1.hp / BASE.hp).toFixed(3)})`);
  for (const k of ORDER) {
    const b = $('b_' + k), d = UNITS[k];
    setCls(b, 'poor', s0.candy < d.cost);
    const cd = b.querySelector('.cd'), v = `scaleY(${(s0.cd[k] / d.cd).toFixed(2)})`;
    if (HUD.cache['cd' + k] !== v) { HUD.cache['cd' + k] = v; cd.style.transform = v; }
  }
  const cb = $('b_cannon'), full = s0.cannons.length >= CANNON.max;
  setCls(cb, 'max', full); setCls(cb, 'poor', !full && s0.candy < cannonCost(0));
  setTxt('cannonC', full ? 'Max' : String(cannonCost(0)));
  const st = $('santa'), on = !!s0.hero, ready = !on && s0.santa >= SANTA.full && !G.over;
  setCls(st, 'ready', ready); setCls(st, 'on', on);
  setTxt('santaN', on ? 'Ho ho ho!' : ready ? 'CALL SANTA' : `Santa ${Math.floor(s0.santa)}%`);
  const fv = `scaleY(${(on ? 0 : s0.santa / SANTA.full).toFixed(2)})`; if (HUD.cache.sf !== fv) { HUD.cache.sf = fv; st.querySelector('.fill').style.transform = fv; }
  if (ready && !HUD.cache.wasReady) { sfx('ready', 0.5); if (!G.hints.santa) { G.hints.santa = true; tip(IN.touch ? 'Santa is ready! Tap him to call him in' : 'Santa is ready! Press Space to call him in', 3.5); } }
  HUD.cache.wasReady = ready;
}
function banner(t, s, cls, dur) { $('bannerT').textContent = t; $('bannerS').textContent = s || ''; $('banner').className = 'on ' + cls; HUD.banT = dur; }
function tip(t, dur, id = null) { $('tip').textContent = t; $('tip').classList.add('on'); HUD.tipT = dur; HUD.tipId = id; }
function hideTip(id) { if (id && HUD.tipId !== id) return; HUD.tipT = 0; $('tip').classList.remove('on'); }

// ---- the frame
function frame(now) {
  requestAnimationFrame(frame);
  const raw = PERF.last ? (now - PERF.last) / 1000 : STEP; PERF.last = now;
  PERF.acc += raw; PERF.frames++; PERF.worstAcc = Math.max(PERF.worstAcc, raw);
  if (PERF.acc >= 0.5) { PERF.fps = Math.round(PERF.frames / PERF.acc); PERF.ms = +(PERF.acc / PERF.frames * 1000).toFixed(1); PERF.worst = +(PERF.worstAcc * 1000).toFixed(1); PERF.acc = 0; PERF.frames = 0; PERF.worstAcc = 0; }
  if (document.hidden) return;
  const t0 = performance.now(), dt = Math.min(raw, 0.1);
  G.acc += dt * G.slow * G.fast;
  let n = 0;
  while (G.acc >= STEP && n < 10 * G.fast) { G.acc -= STEP; stepBattle(STEP); handleEvents(); n++; if (G.mode === 'play' && G.over) beginOver(); }
  if (G.acc > STEP * 3) G.acc = 0;
  const vdt = dt * G.slow; G.vt += vdt;
  if (G.mode === 'results') G.resT += dt;
  payoffUpdate(dt);
  for (const b of BASES) { b.shake = Math.max(0, b.shake - dt); b.flash = Math.max(0, b.flash - dt * 4); }
  G.flash = Math.max(0, G.flash - dt * 1.8);
  // chimney smoke
  G.smokeT -= vdt;
  if (G.smokeT <= 0 && !BASES[0].sink) { G.smokeT = 0.22; const w = SPR.workshop; part({ k: 'puff', x: BASES[0].x - w.s.ax + w.smoke[0] + vr(-1, 1), y: 5 - w.s.ay + w.smoke[1], vx: vr(4, 10), vy: vr(-9, -5), life: vr(1.6, 2.4), c: tint(0.75, 0.78, 0.9, 0.5), s: 3 }); }
  sleighUpdate(vdt); updateParts(vdt);
  cameraUpdate(dt);
  drawScene(vdt);
  renderFrame({ t: G.vt, aurora: G.aurora, cam: CAM.x, hor: LAY.hor, flash: G.flash * 0.7, tint: [1, 1, 1] });
  hudUpdate(dt);
  musicTick(G.ai && G.ai.fury);
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}

window.stats = () => {
  const s0 = G.side[0] || {}, s1 = G.side[1] || {}, cnt = t => G.units.filter(u => u.team === t && u.state !== 'die').length;
  return {
    mode: G.mode, t: +G.t.toFixed(1), candy: Math.floor(s0.candy || 0), santa: Math.floor(s0.santa || 0), santaOn: !!s0.hero, santaHp: s0.hero ? Math.ceil(s0.hero.hp) : 0, calls: s0.calls || 0,
    hp: { you: Math.ceil(s0.hp || 0), foe: Math.ceil(s1.hp || 0) }, units: { you: cnt(0), foe: cnt(1) }, pushes: G.ai ? G.ai.pushes : 0, fury: !!(G.ai && G.ai.fury),
    over: G.over ? { winner: G.over.winner, t: +G.over.t.toFixed(1) } : null, payoff: G.payoff ? { t: +G.payoff.t.toFixed(2), win: G.payoff.win, gone: !!BASES[G.payoff.win ? 1 : 0].gone } : null,
    deployed: s0.deployed || 0, cannons: [(s0.cannons || []).length, (s1.cannons || []).length], kills: s0.kills || 0, lost: s0.lost || 0, shots: G.shots.length, cam: Math.round(CAM.x),
    layout: { gy: LAY.gy, Vw: R.Vw, Vh: R.Vh, dps: R.dps, portrait: LAY.portrait }, audio: audioState(), route: routeState(), touch: IN.touch,
    perf: { fps: PERF.fps, frameMs: PERF.ms, worstMs: PERF.worst, cpuMs: PERF.cpu, drawCalls: R.draws, quads: R.quads, particles: PARTS.length, res: `${R.Vw}x${R.Vh}`, dps: R.dps, dpr: R.dpr },
  };
};
