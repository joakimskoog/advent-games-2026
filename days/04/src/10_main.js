// =====================================================================================
//  Main: start card, frame loop, lights and flicker, interactions, the note, toasts,
//  the evening's tasks and props, Santa's sightings and what they do to the house, the payoff and the chase,
//  the cut to black and the end card, stats() for tests and PRs, and dev links (dev.html only).
// =====================================================================================
const $ = id => document.getElementById(id);
const game = { coach: { walk: false, look: false, use: false, turned: 0, walked: 0 }, ember: 1, bulbT: [], jolts: [], gutter: 0, santaEvents: [], chaseEvents: [], outcome: null, radioStuck: false, dip: 0, mode: 'card', t: 0, fade: 0, steps: 0, acts: 0, frames: [], cpu: [], target: null, toastT: 0, last: '', allowRun: false };
const S = { tree: false, lampL: true, lampK: true, lampH: true, radio: false, fire: true, fridge: true, clock: true, porch: true, oven: false, warp: 0, hush: false, cry: false };
const EV = makeEvening(), SA = makeSanta(), CH = makeChase();
const lights = LIGHTS.map(l => Object.assign({}, l, { p: l.p.slice(), c: l.c.slice(), cur: l.on }));
const LI = Object.fromEntries(lights.map((l, i) => [l.id, l]));
const grp = new Float32Array(MAXG);
const scene = {
  lights, grp, amb: new Float32Array([.05, .045, .06, .05, .05, .06, .04, .036, .046, .13, .145, .2]),
  moonDir: new Float32Array([-.3, -.8, .5]), moonCol: new Float32Array([.17, .19, .3]), fog: new Float32Array([.075, .085, .125]), fogIn: new Float32Array([.02, .02, .03]), fogD: .042, affine: .35, fade: 0, hiAmt: 0, shad: new Float32Array([.42, -99, 0]),
};
let P, house, outside, pend, snow, frontDoor, prints, hands, photo2, props = {}, TH = {}, santa, santaShadow, santaFixed = null, cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
const params = DEV ? new URLSearchParams(location.search) : new URLSearchParams('');

function boot() {
  const canvas = $('gl');
  G.init(canvas); G.atlas(makeAtlas());
  const H = buildHouse(); house = G.mesh(H.data); house.things = H.things; house.colliders = H.colliders; house.sources = H.sources;
  outside = G.mesh(buildOutside()); pend = G.mesh(buildPendulum()); snow = G.snowMesh(1400);
  const PR = buildProps(); for (const k in PR) props[k] = G.mesh(PR[k]);
  for (const th of house.things) TH[th.id] = th;
  santa = G.mesh(buildSanta(3)); santaShadow = G.mesh(buildSantaShadow(3));
  frontDoor = G.mesh(buildFrontDoor()); prints = G.mesh(buildBootprints()); hands = G.mesh(buildHandprints()); photo2 = G.mesh(buildPhoto2());
  if (params.get('santa')) {            // dev: Santa standing still at a spot, the sightings switched off
    const s = params.get('santa'), p = SANTA_SPOTS[s] || s.split(',').map(Number), r = roomAt(p[0], p[1]);
    santaFixed = [p[0], r === 3 ? groundH(p[0], p[1]) : 0, p[1]];
  }
  const v = VIEWS[params.get('room')] || VIEWS.start; P = makePlayer(v[0], v[1], v[2] * PI / 180);
  if (params.get('at')) { const a = params.get('at').split(',').map(Number); P = makePlayer(a[0], a[1], (a[2] || 0) * PI / 180, (a[3] || 0) * PI / 180); }
  if (params.get('lights') === 'on') { S.tree = true; S.radio = false; } if (params.get('lights') === 'off') S.tree = S.lampL = S.lampK = S.lampH = false;
  game.allowRun = params.get('run') === '1';
  if (params.get('oven')) EV.ovenSecs = Math.max(.1, +params.get('oven'));
  if (params.get('task')) { evSkipTo(EV, params.get('task')); if (EV.tree) S.tree = true; }
  if (params.get('payoff') === '1') {   // dev: carrying the present, Santa already beside the tree
    evSkipTo(EV, 'present'); EV.present = EV.done = true; EV.n = TASKS.length; S.tree = true; SA.clockStopped = true; S.clock = false;   // dev: the present just put under the tree
    if (!params.get('at') && !params.get('room')) P = makePlayer(...VIEWS.payoff.slice(0, 2), VIEWS.payoff[2] * PI / 180);
  }
  // dev links that start later in the evening: what has already happened stays happened (no phone, no door again)
  if (EV.tree) SA.rang = true; if (EV.placed) SA.hands = true; if (EV.stocking) SA.slammed = SA.prints = true; if (EV.stocking) game.ember = .22; if (EV.present) SA.rattled = true;
  IN.init(canvas, $('touch')); IN.onUnlock = () => { if (game.mode === 'play' && !IN.touch) { game.mode = 'pause'; $('pause').classList.add('on'); } };
  layoutCard(); resize();
  addEventListener('resize', resize); if (window.visualViewport) visualViewport.addEventListener('resize', resize);
  $('go').addEventListener('click', start);
  $('again').addEventListener('click', () => location.reload());
  $('pause').addEventListener('click', () => { $('pause').classList.remove('on'); game.mode = 'play'; IN.lock(canvas); });
  $('note').addEventListener('pointerdown', e => { e.stopPropagation(); closeNote(); });
  canvas.addEventListener('mousedown', () => { if (game.mode === 'note') closeNote(); });
  // the iPhone rule: sound may only start from a released tap (pointerup, touchend, click) or a key, never a touchstart;
  // caught on the document before any button can stop it, and tried again on every one until it runs (as days 2 and 3)
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, e => { Snd.lastTap = e.type; Snd.unlock(); }, true);
  if (location.hash === '#sound') soundCheck();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) Snd.unlock(); });
  if (params.get('skip') === '1') start();
  if (params.get('hud') === '1') $('hud').classList.add('on');
  requestAnimationFrame(frame);
}
// open the page with #sound for what this device reports about its sound, and a test beep
function soundCheck() {
  const el = document.createElement('div'); el.id = 'soundCheck';
  el.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:20;background:rgba(0,0,0,.85);color:#ffe6b8;font:13px/1.45 monospace;padding:10px;border-radius:8px;white-space:pre-wrap';
  const beep = document.createElement('button'); beep.textContent = 'Test beep'; beep.style.cssText = 'font:inherit;font-size:16px;margin-top:8px;padding:8px 16px';
  beep.addEventListener('click', e => { e.stopPropagation(); Snd.unlock(); Snd.tone(660, .4, .5, 'sine', .05); Snd.tone(990, .4, .35, 'sine', .3); });
  const txt = document.createElement('div'); el.append(txt, beep); document.body.append(el);
  const show = () => { const c = Snd.ctx, r = Snd.route, A = navigator.audioSession;
    txt.textContent = `sound check
in a frame: ${window.self !== window.top}
audio: ${c ? c.state + ', ' + c.sampleRate + ' Hz' : 'not made yet (tap)'}
audioSession: ${A ? A.type + ' / ' + A.state : 'none'}
silent loop: ${r ? (r.paused ? 'paused' : 'playing') : 'none'}${Snd.routeErr ? ' (' + Snd.routeErr + ')' : ''}
last tap event: ${Snd.lastTap || '-'}
${navigator.userAgent}`; };
  show(); setInterval(show, 500);
}
function layoutCard() {
  const t = IN.touch; document.body.classList.toggle('touch', t);
  $('ctl').innerHTML = t ? '<b>Left thumb</b> to walk · <b>swipe</b> on the right to look · tap <b>Use</b>' : '<b>W A S D</b> to walk · <b>mouse</b> to look · <b>E</b> to use';
  $('go').textContent = t ? 'Tap to start' : 'Click to start';
  document.querySelector('#note .tap').textContent = t ? 'tap to put it back' : 'click or press E to put it back';
}
function resize() { const w = window.visualViewport ? visualViewport.width : innerWidth, h = window.visualViewport ? visualViewport.height : innerHeight; G.resize(w, h); }
function start() {
  if (game.mode !== 'card') return;
  Snd.unlock(); layoutCard();
  $('card').classList.add('hide'); game.mode = 'play'; IN.enabled = true; game.startT = game.t;
  if (!IN.touch) IN.lock($('gl'));
  setTimeout(() => softToast('Christmas Eve. Home alone.'), 900);
  setTimeout(() => { if (game.mode !== 'end' && !game.chaseAt) { updateTask(true); $('task').classList.add('on'); } }, 2600);
}
function toast(text, sec = 3.6) { const el = $('toast'); el.textContent = text; el.classList.add('on'); game.toastT = sec; game.last = text; }
// a scene-setting line that never covers what an interaction just said
function softToast(text) { if (params.get('quiet') === '1') return; if (game.toastT <= 0 && game.mode === 'play') toast(text); }
// reading the note, the radio in the living room switches itself on, and from then on it will not switch off
function openNote() { $('note').classList.add('on'); game.mode = 'note'; Snd.paper(); if (!game.radioStuck) { game.radioStuck = true; S.radio = true; game.radioSeen = true; } }
function closeNote() { if (game.mode !== 'note') return; $('note').classList.remove('on'); game.mode = 'play'; Snd.paper(); }

// ---- what each interactable does
function use(th) {
  game.acts++;
  const r = evAct(EV, th.act);
  if (r.spent) { if (r.sound && Snd[r.sound]) Snd[r.sound](); if (r.say) toast(r.say, 4.2); if (r.done) taskDone(); return; }
  if (r.done) taskDone();
  switch (th.act) {
    case 'tree':
      S.tree = !S.tree; Snd.plug();
      if (S.tree && !game.treeSeen) { game.treeSeen = true; toast('The tree lights blink on.'); }
      if (evLit(EV, S.tree)) taskDone();
      return;
    case 'lampL': case 'lampK': case 'lampH': S[th.act] = !S[th.act]; Snd.click(); return;
    case 'radio': if (game.radioStuck) { Snd.knob(); toast("It won't turn off."); return; } S.radio = !S.radio; Snd.knob(); if (S.radio && !game.radioSeen) { game.radioSeen = true; toast('A music box carol, very quietly.'); } return;
    case 'note': openNote(); return;
    case 'frontDoor': if (SA.doorT >= 0) { toast("The cold pours in. You can't make yourself go to it."); return; } Snd.rattle(); toast(SA.slammed ? "Shut tight again. Locked." : "It's snowing too hard to go out."); return;
  }
  if (th.id === 'phone' && SA.rang) { Snd.phone(); toast('Nothing. Not even a dial tone.'); return; }
  if (th.id === 'bedroom' && SA.rattled) { toast("Silence now. You don't open it."); return; }
  if (th.id === 'clock' && SA.clockStopped) { Snd.knob(); toast("The clock has stopped. Twenty to eleven."); return; }
  if (th.sound && Snd[th.sound]) Snd[th.sound](); else Snd.knob();
  if (th.say) toast(th.say);
}

// ---- the evening: the corner task line, what is in your hands, and the end
function taskDone() {
  Snd.chime(); updateTask(true);
  if (EV.done && !game.endAt && santaFixed) game.endAt = game.t + 3.2;   // only with Santa frozen by a dev link; otherwise he comes
}
function updateTask(bump) {
  const txt = evText(EV), carry = EV.carry ? 'Carrying ' + CARRY_NAME[EV.carry] : '';
  if (txt !== game.taskTxt) { game.taskTxt = txt; $('taskTxt').textContent = txt; }
  if (carry !== game.carryTxt) { game.carryTxt = carry; $('carry').textContent = carry; $('carry').classList.toggle('on', !!carry); }
  if (bump) { const t = $('task'), x = $('taskTxt'); t.classList.add('bump'); x.classList.remove('done'); void x.offsetWidth; x.classList.add('done'); setTimeout(() => t.classList.remove('bump'), 260); }
}
// ---- Santa: what each sighting event does to the house
function santaEvents(evs) {
  for (const e of evs) switch (e) {
    case 'jingle': { const f = santaFeet(SA.at), dx = f[0] - P.x, dz = f[2] - P.z; Snd.jingle(clamp((dx * Math.cos(P.yaw) + dz * Math.sin(P.yaw)) / (Math.hypot(dx, dz) + .01), -1, 1)); break; }
    case 'radioDies': if (S.radio) Snd.radioDie(); S.radio = false; break;
    case 'clockStops': S.clock = false; Snd.clockStop(); game.dip = .35; break;
    case 'footstep': { const d = Math.hypot(SA.walkX - P.x, SA.walkZ - P.z); Snd.roofStep(pan(SA.walkX, SA.walkZ) * sat(d / 2), 1.3 / (1 + d * d / 22)); break; }   // overhead: barely panned when right above you
    case 'knock': {   // loud enough to carry through the house; near the door, each blow jolts you
      const d = Math.hypot(5 - P.x, 6.9 - P.z), r = roomAt(P.x, P.z), ts = Snd.knock(pan(5, 6.9), SA.knockLoud * (.7 + .3 * ROOM_HEAR[2][r]) / (1 + d * d / 80), SA.knockN, SA.knockG);
      const amp = (.4 + .6 * SA.knockG) * clamp(1 - d / 7, 0, 1) * (r === 2 ? 1 : .4); if (amp > .02) for (const t of ts) game.jolts.push([game.t + t, amp]);
      break;
    }
    case 'chimney': { const d = Math.hypot(.5 - P.x, 2.3 - P.z); Snd.chimney(pan(.5, 2.3), ROOM_HEAR[0][roomAt(P.x, P.z)] * 1.4 / (1 + d * d / 12)); game.gutter = 1.6; break; }
    case 'stare': Snd.flicker(); break;
    case 'doorOpen': { const d = Math.hypot(5 - P.x, 6.9 - P.z); Snd.doorOpen(pan(5, 6.9), (.6 + .4 * ROOM_HEAR[2][roomAt(P.x, P.z)]) * 1.5 / (1 + d * d / 40)); game.gutter = 1.6; break; }   // the draught flattens the fire
    case 'doorSlam': { const d = Math.hypot(5 - P.x, 6.9 - P.z); Snd.doorSlam(pan(5, 6.9), (.7 + .3 * ROOM_HEAR[2][roomAt(P.x, P.z)]) * 1.8 / (1 + d * d / 60)); game.dip = .3;
      const amp = clamp(1 - d / 9, 0, 1); if (amp > .02) game.jolts.push([game.t, amp]); break; }
    case 'bedroomRattle': { const d = Math.hypot(.05 - P.x, 6.15 - P.z); Snd.bedroomRattle(pan(.05, 6.15), 1.5 / (1 + d * d / 12)); let t = 0; for (let i = 0; i < 8; i++) { game.jolts.push([game.t + t, .25]); t += .22; } break; }
    case 'dark': Snd.lightsOut(); break;
  }
  for (const e of evs) game.santaEvents.push(e);
}
// ---- the payoff and the chase
const pan = (x, z) => { const dx = x - P.x, dz = z - P.z; return clamp((dx * Math.cos(P.yaw) + dz * Math.sin(P.yaw)) / (Math.hypot(dx, dz) + .01), -1, 1); };
function chaseEvents(evs) {
  for (const e of evs) {
    switch (e) {
      case 'appear': {   // behind you: the radio cuts out, the house goes quiet, and he laughs
        S.radio = false; S.hush = true; S.fridge = false; game.chaseAt = game.t; $('task').classList.remove('on'); $('toast').classList.remove('on');
        const d = Math.hypot(CH.x - P.x, CH.z - P.z); Snd.hoho(pan(CH.x, CH.z), 1.3 / (1 + d * d / 30)); break;
      }
      case 'payoff': game.payoffAt = game.t; break;
      case 'chase': { const d = Math.hypot(CH.x - P.x, CH.z - P.z); Snd.scream(pan(CH.x, CH.z), 1.2 / (1 + d * d / 30)); break; }
      case 'thud': { const d = Math.hypot(CH.x - P.x, CH.z - P.z); Snd.santaStep(pan(CH.x, CH.z), ROOM_HEAR[roomAt(CH.x, CH.z)][roomAt(P.x, P.z)] * 1.4 / (1 + d * d / 14)); break; }
      case 'caught': cutToBlack(e); break;
    }
    game.chaseEvents.push(e);
  }
}
// the cut: everything black and silent at once; his laugh again in the dark, then the end card
function cutToBlack(outcome) {
  game.mode = 'end'; game.outcome = outcome; IN.enabled = false; game.target = null; updatePrompt(null);
  $('cut').classList.add('on'); for (const id of ['task', 'toast']) $(id).classList.remove('on');
  if (document.exitPointerLock && IN.locked) document.exitPointerLock();
  S.fire = S.clock = S.oven = S.radio = S.fridge = S.ring = false; S.hush = true; S.tree = S.lampL = S.lampK = S.lampH = false;
  Snd.cut();
  setTimeout(() => Snd.lastLaugh(), 1100);
  setTimeout(() => { $('endTitle').textContent = 'Merry Christmas.'; $('endSub').textContent = 'Day 4 · Santa Claws'; $('end').classList.add('on'); Snd.fadeOut(); }, 4600);
}
// interactables that only matter at some point in the evening
// first-time touch coaching: walk and look a moment after the start, use when the Use button first shows; each goes once done
function updateCoach(dt) {
  const K = game.coach, t = IN.touch && game.mode === 'play' && game.t - game.startT > 1.2 && !game.chaseAt;
  if (IN.stick) K.walked += dt;
  if (!K.walk && K.walked > 1.2) K.walk = true;
  if (!K.look && K.turned > .9) K.look = true;
  if (!K.use && game.acts > 0) K.use = true;
  $('coachWalk').classList.toggle('on', t && !K.walk); $('hint').classList.toggle('on', t && !K.walk);
  $('coachLook').classList.toggle('on', t && !K.look);
  $('coachUse').classList.toggle('on', t && !K.use && $('act').classList.contains('on'));
}
function updateThings() {
  const c = EV.carry;
  TH.tray.off = !(EV.oven === 0 && !EV.baked && c !== 'tray');
  TH.kitchenTable.off = !((EV.out || EV.milk) && !EV.placed && c !== 'plate');
  TH.coffeeTable.off = c !== 'plate' && !SA.eaten; TH.coffeeTable.say = SA.eaten ? 'Crumbs. The milk is gone.' : undefined;
  TH.mantel.off = c !== 'stocking';
}
function endGame() {
  game.mode = 'end'; IN.enabled = false; game.target = null; updatePrompt(null);
  $('task').classList.remove('on'); $('end').classList.add('on'); $('toast').classList.remove('on');
  if (document.exitPointerLock && IN.locked) document.exitPointerLock();
  Snd.fadeOut();
}

// ---- lights: switch states, flicker and the glow they leave on the snow outside
const _tc = [0, 0, 0]; let lL0 = 1, lK0 = 1, lH0 = 1;
function updateLights(t, dt) {
  const fire = .78 + .22 * vnoise(t * 7, .5, 9) - .12 * vnoise(t * 19, 1.5, 9);
  const on = (id, want, rate = 14) => { const l = LI[id]; l.cur = damp(l.cur, want ? 1 : 0, rate, dt); return l.cur; };
  LI.fire.on = 1; LI.fire.k = LI.fire.gain * fire;
  const lL = on('lampL', S.lampL), lK = on('lampK', S.lampK), lH = on('lampH', S.lampH), tr = on('tree', S.tree, 9);
  // the tree: four colour groups that blink in a slow chase
  let tw = 0; _tc[0] = _tc[1] = _tc[2] = 0;
  const cols = [[1, .25, .2], [.3, 1, .4], [.35, .5, 1], [1, .8, .3]];
  for (let i = 0; i < 4; i++) {
    const b = .25 + .75 * sstep(-.25, .25, Math.sin(t * 1.4 - i * PI / 2));
    grp[GRP.treeR + i] = tr * b * 1.3; tw += b;
    _tc[0] += cols[i][0] * b; _tc[1] += cols[i][1] * b; _tc[2] += cols[i][2] * b;
  }
  // bulbs die as the evening goes on, two a task, each sputtering out; at the end the last ones blink unevenly
  let dead = 0;
  for (let k = 1; k <= 7; k++) {
    const g = GRP.die1 + k - 1, alive = grp[GRP.treeR + TREE_DIE_COL[k]];
    if (EV.n < k + 1) { grp[g] = alive; continue; }
    if (game.bulbT[k] === undefined) game.bulbT[k] = game.t > 1 ? t : -9; dead++;
    grp[g] = t - game.bulbT[k] < 1.2 && vnoise(t * 30, k, 7) > .45 ? alive : 0;
  }
  if (EV.stocking) for (let i = 0; i < 4; i++) grp[GRP.treeR + i] *= vnoise(t * 7, i, 21) > .38 ? 1 : .12;
  if (EV.stocking) for (let k = 1; k <= 7; k++) if (EV.n < k + 1) grp[GRP.die1 + k - 1] *= vnoise(t * 7, k + 4, 21) > .38 ? 1 : .12;
  const tree = LI.tree; tree.c[0] = _tc[0] / tw; tree.c[1] = _tc[1] / tw; tree.c[2] = _tc[2] / tw; tree.on = tr; tree.k = tree.gain * (.7 + .3 * tw / 4) * (1 - .4 * dead / 7);
  for (const [id, v] of [['lampL', lL], ['lampK', lK], ['lampH', lH]]) { LI[id].on = v; LI[id].k = LI[id].gain; }
  // when he steps or vanishes every lamp stutters; once he is at the door, the hall light keeps doing it
  const dip = game.dip > 0 ? (vnoise(t * 38, 1, 5) > .45 ? .12 : .6) : 1;
  const hs = SA.stutter ? (vnoise(t * 5, 2, 13) > .64 ? (vnoise(t * 41, 3, 13) > .5 ? .25 : .55) : 1) : 1;
  const sd = 1 - santaDark(SA, t);
  for (const id of ['lampL', 'lampK', 'lampH', 'tree', 'fire']) LI[id].k *= dip * sd;
  // when you go for your present the hall is dim; something comes down the chimney and the fire gutters
  const hd = SA.hallDim ? .2 : 1, gut = game.gutter > 0 ? 1 - .75 * Math.sin(PI * sat(game.gutter / 1.6)) : 1;
  LI.lampH.k *= hs * hd; lH0 = lH * dip * hs * sd * hd; lL0 = lL * dip * sd; lK0 = lK * dip * sd; LI.fire.k *= gut * game.ember;
  LI.street.k = LI.street.gain * (vnoise(t * 3, 7, 2) > .93 ? .55 : 1) * sd;
  LI.spillL.on = 1; LI.spillL.k = LI.spillL.gain * sat(lL * .7 + fire * .35 * game.ember + tr * .4);
  LI.spillK.on = 1; LI.spillK.k = LI.spillK.gain * sat(lK * .9 + .05);
  LI.spillH.on = 1; LI.spillH.k = LI.spillH.gain * sat(lH * .8 + .05);
  for (const id of ['livingMoon', 'kitchenMoon', 'hallMoon', 'porch']) LI[id].k = LI[id].gain;
  const he = on('hallEnd', SA.hallDim, 2); LI.hallEnd.on = he; LI.hallEnd.k = LI.hallEnd.gain * (.85 + .15 * vnoise(t * .7, 4, 6)) * sd;
  grp[GRP.always] = 1; grp[GRP.fire] = 1.25 * fire * (.25 + .75 * game.ember); grp[GRP.lampL] = lL0 * 1.15; grp[GRP.lampK] = lK0 * 1.1; grp[GRP.lampH] = lH0 * 1.1;
  grp[GRP.star] = tr * 1.2; grp[GRP.radio] = S.radio ? .9 : 0; grp[GRP.porch] = 1.3; grp[GRP.street] = 1.5 * (LI.street.k / LI.street.gain); grp[GRP.frost] = .55; grp[GRP.wet] = .22;
  const ov = on('oven', EV.oven > 0, 3); LI.oven.on = ov; LI.oven.k = LI.oven.gain * (.85 + .15 * vnoise(t * 2, 3, 4)); grp[GRP.oven] = ov * 7;
}

// ---- the frame loop
let lastNow = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const t0 = performance.now(), rawDt = (now - lastNow) / 1000, dt = clamp(rawDt, 0, .1); lastNow = now; game.t += dt;
  if (game.mode !== 'card' && rawDt > 0) { game.frames.push(rawDt * 1000); if (game.frames.length > 240) game.frames.shift(); }
  const playing = game.mode === 'play';
  // look and move
  const [lx, ly] = IN.takeLook();
  if (playing) { P.yaw = angNorm(P.yaw + lx); P.pitch = clamp(P.pitch - ly, -1.3, 1.3); game.coach.turned += Math.abs(lx) + Math.abs(ly); }
  const [mx, my] = playing ? IN.axes() : [0, 0];
  const run = playing && game.allowRun && IN.run;
  playerStep(P, mx, my, run, dt, house.colliders, (surf, k) => { game.steps++; Snd.step(surf, k, P.x, P.z, run); });
  // what is in front of us, and using it
  if ((playing || game.mode === 'note') && evTick(EV, dt)) { Snd.ding(); toast('Ding! The cookies are ready.'); }
  S.oven = EV.oven > 0;
  if (playing && !santaFixed) santaEvents(santaUpdate(SA, EV, eyeOf(P), P.yaw, P.pitch, G, dt));
  if (playing && !santaFixed) chaseEvents(chaseUpdate(CH, EV, eyeOf(P), P.yaw, P.pitch, G, P.x, P.z, dt, house.colliders));
  S.warp = SA.warp; S.cry = SA.at === 'hallEnd' && !game.outcome; S.ring = SA.ringing && !game.outcome;
  game.ember = damp(game.ember, EV.stocking ? .22 : 1, .12, dt); S.ember = game.ember; if (game.dip > 0) game.dip -= dt; if (game.gutter > 0) game.gutter -= dt;
  updateThings(); updateCoach(dt);
  if (DEV && game.hook) game.hook(game.t, dt);   // dev: the trailer drives the camera and the house from here
  // once he has been seen, nothing can be used but the front door (and that only once he comes)
  let th = playing ? pickThing(P, house.things, house.colliders) : null;
  if (th && CH.phase !== 'off') th = null;
  const label = th ? evLabel(EV, th.act) || th.name : '';
  if (th !== game.target || label !== game.label) { game.target = th; game.label = label; updatePrompt(th, label); }
  const actPressed = IN.takeAct();
  if (actPressed) { if (game.mode === 'note') closeNote(); else if (playing && th) use(th); }
  house.hi = th && th.hi ? th.hi : [-1, -1]; scene.hiAmt = th ? .55 + .45 * Math.sin(game.t * 6) : 0;
  // lights, fade, render
  updateLights(game.t, dt);
  game.fade = game.mode === 'card' ? .55 : game.outcome ? 0 : damp(game.fade, 1, 1.4, dt); scene.fade = game.fade * (1 - .45 * santaDark(SA, game.t));
  if (!game.outcome) render();   // nothing to draw under the black
  // sound
  const L = { x: P.x, z: P.z, yaw: P.yaw, room: roomAt(P.x, P.z) };
  Snd.update(game.t, dt, L, S);
  // ui timers
  if ((game.mode === 'play' || game.mode === 'note') && !game.chaseAt) updateTask(false);
  if (game.endAt && game.t > game.endAt && game.mode === 'play') endGame();
  if (game.toastT > 0) { game.toastT -= dt; if (game.toastT <= 0) $('toast').classList.remove('on'); }
  if (DEV && $('hud').classList.contains('on') && Math.floor(game.t * 2) !== Math.floor((game.t - dt) * 2)) { const s = stats().perf; $('hud').textContent = `${s.fps} fps · p95 ${s.frameMs.p95} ms · cpu ${s.cpuMs.p50} ms · ${s.drawCalls} draws · ${s.tris} tris · ${s.canvas.join('x')}`; }
  game.cpu.push(performance.now() - t0); if (game.cpu.length > 240) game.cpu.shift();
}
function render() {
  const e = eyeOf(P); cam.x = e[0]; cam.y = e[1]; cam.z = e[2]; cam.yaw = P.yaw; cam.pitch = P.pitch; cam.roll = P.roll;
  if (game.jolts.length) {   // the blows on the front door: a short, sharp shake
    let j = 0; for (const [t0, a] of game.jolts) { const u = game.t - t0; if (u >= 0 && u < .3) j += a * Math.exp(-u * 16) * Math.sin(u * 80); }
    cam.y += j * .014; cam.pitch += j * .006; cam.roll += j * .008; game.jolts = game.jolts.filter(q => game.t - q[0] < .3);
  }
  if (game.mode === 'card') cam.yaw = P.yaw + Math.sin(game.t * .1) * .08;
  G.begin(cam, scene);
  G.draw(house); G.draw(outside);
  if (SA.prints) G.draw(prints); if (SA.hands) G.draw(hands); if (SA.eaten) G.draw(photo2);
  let sp = santaFixed || (SA.at ? santaFeet(SA.at) : null), bob = 0;
  if (CHASE_LIVE[CH.phase]) { _sp3[0] = CH.dx; _sp3[1] = 0; _sp3[2] = CH.dz; sp = _sp3; if (CH.phase === 'chase') bob = Math.abs(Math.sin(CH.dist / CHASE.stride * PI)) * .07; }
  const m = !CHASE_LIVE[CH.phase] && SA.at === 'hallEnd' ? santaShadow : santa;   // at the end of the hall he is only a shadow
  if (sp) { M4.trs(m.model, sp[0], sp[1] + bob, sp[2], Math.atan2(-(P.x - sp[0]), -(P.z - sp[2]))); m.room = roomAt(sp[0], sp[2]); G.draw(m); }
  { // the front door: shut, or swinging in on its own (the latch, open, held by the wind, slammed)
    const u = SA.doorT, a = u < .25 ? 0 : u < 1.6 ? 1.25 * sstep(0, 1, (u - .25) / 1.35) : u < 4.2 ? 1.25 + .05 * Math.sin(u * 3) : 1.25 * Math.max(0, 1 - ((u - 4.2) / .3) ** 2);
    M4.trs(frontDoor.model, FRONT_HINGE[0], 0, FRONT_HINGE[1], u >= 0 ? a : 0); frontDoor.room = 2; G.draw(frontDoor);
  }
  M4.trs(pend.model, 6.22, 1.5, 4.83, PI / 2, Math.sin(game.t * PI) * .22 * (S.clock ? 1 : 0)); G.draw(pend);
  drawProps();
  G.drawSnow(snow, cam, game.t, scene);
  drawHeld();
}
const _sp3 = [0, 0, 0];
function placeProp(m, a, dx = 0, dz = 0) { M4.trs(m.model, a[0] + dx, a[1], a[2] + dz, a[3]); m.room = roomAt(a[0], a[2]); G.draw(m); }
function drawProps() {
  const c = EV.carry, A = PROP_AT;
  if (EV.oven === 0 && !EV.baked && c !== 'tray') placeProp(props.dough, A.doughCounter);
  if (EV.placed) { placeProp(SA.eaten ? props.crumbs : props.plate, A.plateFire); placeProp(SA.eaten ? props.glassEmpty : props.glass, A.glassFire); }
  else if (c !== 'plate') { if (EV.out) placeProp(props.plate, A.plateTable); if (EV.milk) placeProp(props.glass, A.glassTable); }
  if (EV.stocking) placeProp(props.stocking, A.stocking);
  if (EV.present) placeProp(props.present, A.present);
}
// what you carry, in the camera's frame (drawn last, over the world, so it never sinks into a wall)
function heldAt(m, lx, ly, lz, ry = 0) {
  const o = M4.trs(m.model, cam.x, cam.y, cam.z, -cam.yaw, cam.pitch), y = ly + Math.sin(game.t * 1.3) * .006;
  const x = cam.x + o[0] * lx + o[4] * y + o[8] * lz, yy = cam.y + o[1] * lx + o[5] * y + o[9] * lz, z = cam.z + o[2] * lx + o[6] * y + o[10] * lz;
  M4.trs(o, x, yy, z, -cam.yaw + ry, cam.pitch);
  m.room = roomAt(P.x, P.z); G.draw(m);
}
function drawHeld() {
  const c = EV.carry; if (!c || game.mode === 'end') return;
  G.again(); G.gl.clear(G.gl.DEPTH_BUFFER_BIT);
  if (c === 'tray') heldAt(props.dough, .02, -.36, -.6);
  if (c === 'plate') { heldAt(props.plate, .02, -.3, -.56); heldAt(props.glass, .07, -.285, -.6); }
  if (c === 'stocking') heldAt(props.stocking, .24, .02, -.72, .3);
  if (c === 'present') heldAt(props.present, .04, -.5, -.82, .2);
}
// render cost without the browser's frame pacing: n frames back to back, each waited for on the GPU
function bench(n = 120) {
  const gl = G.gl, px = new Uint8Array(4), y0 = P.yaw, t0 = performance.now();
  for (let i = 0; i < n; i++) { P.yaw = y0 + i / n * TAU; render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  P.yaw = y0; return +((performance.now() - t0) / n).toFixed(3);
}
function updatePrompt(th, name) {
  name = name || (th ? th.name : ''); const label = name ? name.charAt(0).toUpperCase() + name.slice(1) : '';
  $('promptName').textContent = label; $('prompt').classList.toggle('on', !!th && !IN.touch);
  $('act').textContent = label || 'Use'; $('act').classList.toggle('on', !!th && IN.touch);
  $('dot').classList.toggle('hot', !!th);
}

// ---- stats() for the tests and every PR
const pct = (a, p) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2); };
window.stats = () => ({
  mode: game.mode, t: +game.t.toFixed(2), pos: { x: +P.x.toFixed(3), z: +P.z.toFixed(3) }, yaw: +P.yaw.toFixed(3), pitch: +P.pitch.toFixed(3),
  room: ROOMS[roomAt(P.x, P.z)] ? ROOMS[roomAt(P.x, P.z)].name : 'outside', surface: surfaceAt(P.x, P.z), target: game.target ? game.target.id : null,
  steps: game.steps, acts: game.acts, toast: game.last, task: evTask(EV), taskText: evText(EV), carry: EV.carry, tasksDone: EV.n, oven: +EV.oven.toFixed(1),
  santa: { stage: SANTA_STAGES[SA.stage] ? SANTA_STAGES[SA.stage].id : null, at: SA.at, visible: SA.visible, sightings: SA.sightings, warp: +SA.warp.toFixed(2), radioStuck: game.radioStuck, hallDim: SA.hallDim, shadowSeen: SA.shadowSeen, knocks: SA.knocks, knockDone: SA.knockDone, ringing: SA.ringing, rang: SA.rang, door: SA.doorT >= 0 ? 'open' : SA.slammed ? 'slammed' : 'shut', prints: SA.prints, hands: SA.hands, rattled: SA.rattled, ember: +game.ember.toFixed(2), bulbsDead: game.bulbT.filter(v => v !== undefined).length, walk: SA.walkX === null ? null : [+SA.walkX.toFixed(2), +SA.walkZ.toFixed(2)], clockStopped: SA.clockStopped, blackouts: SA.blackouts, dark: +santaDark(SA, game.t).toFixed(2), eaten: SA.eaten, events: game.santaEvents.slice() },
  chase: { phase: CH.phase, t: +CH.t.toFixed(2), x: +CH.x.toFixed(2), z: +CH.z.toFixed(2), d: +CH.d.toFixed(2), v: +CH.v.toFixed(2), outcome: CH.outcome, events: game.chaseEvents.slice() }, touch: IN.touch, coach: { walk: $('coachWalk').classList.contains('on'), look: $('coachLook').classList.contains('on'), use: $('coachUse').classList.contains('on') }, locked: IN.locked, state: Object.assign({}, S), audio: Snd.ctx ? Snd.ctx.state : 'none',
  perf: { fps: +(1000 / (pct(game.frames, .5) || 16.7)).toFixed(1), frameMs: { p50: pct(game.frames, .5), p95: pct(game.frames, .95) }, cpuMs: { p50: pct(game.cpu, .5), p95: pct(game.cpu, .95) },
    drawCalls: G.calls, tris: Math.round(G.tris), lights: G.nLights, canvas: [G.w, G.h], dpr: window.devicePixelRatio || 1 },
});
if (DEV) window.dev = { get P() { return P; }, set P(v) { P = v; }, S, game, house: () => house, outside: () => outside, G, IN, use, makePlayer, pickThing, LI, VIEWS, bench, EV, TH, props, SA, CH };
boot();
