// =====================================================================================
//  The game: the start card (the whole snow globe turning slowly), the frame loop, the iso
//  camera, the traveler's animation, the animals, the cabin's cutaway, the fire, the tree,
//  the payoff, captions and the HUD, particles and footprints, rendering, and stats() for the
//  tests and every PR. Dev links live in 14_dev_dev.js (dev.html only).
// =====================================================================================
const params = DEV ? new URLSearchParams(location.search) : new URLSearchParams('');
const $ = id => document.getElementById(id);
let W, SC, pl, st, bot = null;
const game = { mode: 'card', t: 0, frames: [], cpu: [], scale: 1, cut: 0, pick: null, payT: -1, ended: false, free: false, toastT: 0, breathT: 1, snowClock: 0, snowSpeed: 1,
  started: false, audio: 'none', door: 0, prints: 0, quality: [], qT: 0, lastCaption: '', sparkT: 0, overview: 1, stepN: 0, acts: 0, paused: false };
const M = {}, B = {};
const cam = { tx: 0, ty: 0, tz: 0, yaw: 0, pitch: 38 * PI / 180, halfH: 30, fixed: null };
const scene = {
  t: 0, fade: 1, warm: 0, bgTop: hex('#0b1230'), bgBot: hex('#1f2f63'), bgGlow: hex('#2c3f80'),
  ambSky: [.34, .4, .66], ambGround: [.22, .24, .42], moonDir: MOON_DIR, moonCol: [.33, .32, .4], outCol: hex('#1d1a33'), backCol: hex('#3a2622'), silCol: hex('#5a4a9a'),
  glow: new Float32Array(MAXG), shK: .5, shXf: [1 / SH.size, 1 / SH.size, -SH.x0 / SH.size, -SH.x0 / SH.size], outlinePx: 1.6, lights: [],
};
// the payoff's timeline (seconds after you switch the lights on)
const PAY = { bandIn: [.4, .32], starIn: 2.2, walk: [2.8, 5.4], eaves: [5.6, .085], win: [5.6, 6.6], bandOut: [7.0, .26], starOut: 8.5, crane: [8.4, 15], end: 14.6 };

// ---- boot
function boot() {
  W = buildWorld();
  G.init($('gl'));
  SC = buildScene(W); G.shadowTex(SC.shadow, SH.n);
  const mk = fn => { const b = new Builder(); fn(b); const d = b.out(), m = G.mesh(d); m.src = d; return m; }, inst = m => Object.assign({}, m, { model: M4.ident(new Float32Array(16)) });
  M.world = G.mesh(SC.world);
  M.back = G.mesh(SC.back); M.back.moonK = .3;
  M.front = G.mesh(SC.front); M.front.cutMode = 1;
  M.roof = G.mesh(SC.roof); M.roof.cutMode = 2;
  M.door = mk(buildDoor); M.door.cutMode = 1;
  M.deco = G.mesh(SC.deco.data); M.garden = G.mesh(SC.gardenDeco);
  M.flames = mk(buildFlames);
  M.bell = mk(buildBell); M.robin = mk(buildRobin); M.wings = mk(buildRobinWings); M.rabbit = mk(buildRabbit); M.carrot = mk(buildCarrot);
  M.snow = [mk(b => buildSnowBall(b, .42)), mk(b => buildSnowBall(b, .31, 'mid')), mk(b => buildSnowBall(b, .22, 'head'))];
  M.box = mk(b => buildBox(b)); M.boxCarry = inst(M.box); M.logs = mk(buildLogBundle);
  M.body = mk(buildHeroBody); M.head = mk(buildHeroHead); M.pom = mk(buildHeroPom);
  M.bootL = mk(buildBoot); M.bootR = inst(M.bootL); M.mitL = mk(buildMitten); M.mitR = inst(M.mitL); M.scarf = mk(buildScarfTail);
  M.kettle = mk(buildKettle); M.mug = mk(buildMug); M.tin = mk(buildTin);
  M.ornW = {}; M.ornT = {}; for (const k of ORN) { M.ornW[k] = mk(b => buildOrnament(b, k)); M.ornT[k] = inst(M.ornW[k]); }
  M.birds = [[PAL.tit, PAL.titHead, PAL.titBelly], [PAL.sparrow, PAL.sparrow, PAL.sparrowBelly], [PAL.tit, PAL.titHead, PAL.titBelly]].map(c => mk(b => buildBird(b, ...c)));
  M.birdWings = M.birds.map((m, i) => mk(b => b.c(i === 1 ? PAL.sparrow : PAL.tit).cbox(-.07, .09, .01, .025, .05, .09).cbox(.07, .09, .01, .025, .05, .09)));
  M.root = new Float32Array(16); M.tmp = new Float32Array(16);
  // glows, particles, footprints, blobs, snowfall
  B.glow = G.buffer(SC.glow, [3, 4, 1, 1]); B.glass = G.buffer(buildGlass(), [3, 3]);
  B.partData = new Float32Array(900 * 9); B.parts = G.buffer(B.partData, [3, 4, 1, 1], true);
  B.printData = new Float32Array(260 * 6 * 5); B.prints = G.buffer(B.printData, [3, 1, 1], true); B.prints.count = 0;
  B.blobData = new Float32Array(12 * 24 * 5); B.blobs = G.buffer(B.blobData, [3, 1, 1], true);
  B.angelData = new Float32Array(200 * 5); B.angel = G.buffer(B.angelData, [3, 1, 1], true); B.angel.count = 0;
  B.skateData = new Float32Array(240 * 6 * 5); B.skate = G.buffer(B.skateData, [3, 1, 1], true); B.skate.count = 0;
  { const r = new RNG(3), d = new Float32Array(900 * 3); for (let i = 0; i < d.length; i++) d[i] = r.next(); B.snow = G.buffer(d, [3]); }
  game.parts = [];
  newGame();
  IN.init();
  setupCard(); resize();
  addEventListener('resize', resize); if (window.visualViewport) visualViewport.addEventListener('resize', resize);
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, () => { Snd.unlock(); game.audio = Snd.ctx ? Snd.ctx.state : 'none'; }, true);
  $('again').addEventListener('click', () => { newGame(); start(); });
  $('keep').addEventListener('click', keepWandering);
  $('resume').addEventListener('click', () => setPause(false));
  if (DEV) devSetup();
  requestAnimationFrame(frame);
}
function setupCard() {
  if (IN.touch) {
    document.body.classList.add('touch');
    $('ctl').innerHTML = 'Put your <b>thumb down on the left</b> and drag to walk<br>Tap the big <b>button</b> on the right to interact';
    $('go').textContent = 'Tap to start';
  }
  const go = e => { if (e) e.stopPropagation(); if (game.mode === 'card') start(); };
  $('go').addEventListener('click', go); $('card').addEventListener('click', go);
  addEventListener('keydown', e => { if (game.mode === 'card' && (e.code === 'Enter' || e.code === 'Space')) { IN.act = false; start(); } });
}
function start() {
  Snd.unlock(); game.audio = Snd.ctx ? Snd.ctx.state : 'none';
  // from the title (or the end card) the camera takes its time: the whole snow globe, then down through the glass to you
  game.intro = (game.mode === 'card' || game.mode === 'end') && !game.noIntro ? { t: 0, hold: .7, dur: 5.2, from: { tx: cam.tx, tz: cam.tz, ty: cam.ty, yaw: cam.yaw, hh: cam.halfH }, chimed: false } : null;
  $('card').classList.add('hide'); $('end').classList.remove('on'); $('hud').classList.toggle('on', !game.intro); document.body.classList.toggle('nopad', !!game.intro);
  game.mode = game.free ? 'free' : 'play'; IN.enabled = true; game.started = true; IN.act = false;
  Snd.musicStart(.42);
  refreshHud(true);
}
function newGame() {
  pl = makePlayer(W, W.start.x, W.start.z, W.start.heading); st = makeStory();
  game.cut = 0; game.payT = -1; game.ended = false; game.free = false; game.door = 0; game.parts.length = 0; game.snowSpeed = 1; scene.warm = 0;
  B.prints.count = 0; game.prints = 0; B.printData.fill(0); G.update(B.prints, B.printData, B.printData.length); B.prints.count = 0;
  game.robin = { x: W.spots.robin.x, y: 0, z: W.spots.robin.z, yaw: PI * .75, hopT: 2, flap: 0 };
  game.rabbit = { out: 0 };
  game.birds = M.birds.map(() => ({ on: false, x: 0, y: 0, z: 0, yaw: 0, flap: 0, t: 0, hopT: Math.random() * 2 }));
  game.pose = null; game.lantAt = [0, 0, 0, 0, 0]; game.walkI = 0; game.walkPts = null; game.skateN = 0; game.skateLast = null;
  B.angel.count = 0; B.skate.count = 0; B.skateData.fill(0); G.update(B.skate, B.skateData, B.skateData.length); B.skate.count = 0;
  Snd.layer = 0; Snd.fire = 0; if (Snd.on) Snd.musicVol(.42);
  if (game.mode !== 'card' && game.mode !== 'end') placeCamera(1, true);   // from the end card the camera is already out at the globe: start() flies back in
  refreshHud(true);
}
function keepWandering() {
  $('end').classList.remove('on'); game.mode = 'free'; game.free = true; IN.enabled = true; $('hud').classList.add('on'); document.body.classList.remove('nopad');
  refreshHud(true);
}
function setPause(on) {
  if (on && (game.mode === 'play' || game.mode === 'free')) { game.prevMode = game.mode; game.mode = 'pause'; $('pause').classList.add('on'); IN.release(); if (Snd.ctx) Snd.musicVol(.15, .3); }
  else if (!on && game.mode === 'pause') { game.mode = game.prevMode; $('pause').classList.remove('on'); if (Snd.ctx) Snd.musicVol(Snd.layer >= 2 ? .6 : .42, .3); }
}
function resize() {
  const w = window.visualViewport ? visualViewport.width : innerWidth, h = window.visualViewport ? visualViewport.height : innerHeight;
  G.resize(w, h);
}

// ---- the camera: a fixed iso angle; follows you outside, frames the room inside
function viewHalfH(A, shortMin) {
  const a = G.aspect; let h = Math.sqrt(A / a) / 2;
  if (h * a * 2 < shortMin) h = shortMin / 2 / a;
  if (h * 2 < shortMin) h = shortMin / 2;
  return h;
}
function placeCamera(dt, snap) {
  const inside = game.cut > .5;
  let tx, tz, ty, hh;
  if (snap && game.intro) { game.intro = null; $('hud').classList.add('on'); document.body.classList.remove('nopad'); }
  const ps = game.pose;
  if (ps && ps.kind === 'bench') { const B = W.bench; tx = B.x + SCR_U[0] * 1.5; tz = B.z + SCR_U[1] * 1.5; ty = B.y + 2.6; hh = viewHalfH(150, 11.5); }
  else if (inside) { tx = lerp(CABIN.x, pl.x, .25); tz = lerp(CABIN.z, pl.z, .25); ty = CABIN.floor + .6; hh = viewHalfH(90, 9.6) * (ps && ps.kind === 'chair' ? .85 : 1); }
  else {
    tx = pl.x + pl.vx * .28; tz = pl.z + pl.vz * .28; ty = pl.y + .5; hh = viewHalfH(250, 12);
    // keep most of the view on the diorama: limit the target in screen-aligned map space
    const m = toM(tx, tz), visY = hh / Math.sin(cam.pitch), visX = hh * G.aspect, edge = DISC_R + 1.5;
    const lx = Math.max(0, edge - visX * .62), ly = Math.max(0, edge - visY * .58);
    const q = toW(clamp(m.mx, -lx, lx), clamp(m.my, -ly, ly)); tx = q.x; tz = q.z;
    if (ps && ps.kind === 'angel') { tx = lerp(tx, ps.x, .6); tz = lerp(tz, ps.z, .6); hh *= .72; }
  }
  const I = game.intro;
  if (I && !snap) {   // the opening descent: ease from the whole globe to the play view (which follows you if you already walk)
    I.t += dt; const u = clamp((I.t - I.hold) / I.dur, 0, 1), e = u * u * (3 - 2 * u), f = I.from;
    const ez = 1 - Math.pow(1 - e, 1.6);   // the zoom leads a little, so you sink through the glass before the view settles
    cam.tx = lerp(f.tx, tx, e); cam.tz = lerp(f.tz, tz, e); cam.ty = lerp(f.ty, ty, e);
    cam.halfH = Math.exp(lerp(Math.log(f.hh), Math.log(hh), ez)); cam.yaw = f.yaw * (1 - sstep(0, .45, u));
    if (!I.chimed && cam.halfH < 22) { I.chimed = true; Snd.glassIn(); }
    if (u > .82 && !$('hud').classList.contains('on')) { $('hud').classList.add('on'); document.body.classList.remove('nopad'); }
    if (u >= 1) game.intro = null;
    return;
  }
  const k = snap ? 1 : 1 - Math.exp(-(inside ? 4 : 3.2) * dt);
  cam.tx += (tx - cam.tx) * k; cam.tz += (tz - cam.tz) * k; cam.ty += (ty - cam.ty) * k;
  cam.halfH += (hh - cam.halfH) * (snap ? 1 : 1 - Math.exp(-2.2 * dt));
  cam.yaw = damp(cam.yaw, 0, 2, dt);
}
function overviewCamera(t) {
  cam.tx = 0; cam.tz = 0; cam.ty = 4.2; cam.yaw = Math.sin(t * .08) * .5; cam.halfH = Math.max(31.5, 33 / G.aspect);   // the whole globe
}

// ---- the frame loop
let lastNow = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const t0 = performance.now(), rawDt = (now - lastNow) / 1000; lastNow = now;
  const dt = clamp(rawDt, 0, .05) * game.scale;
  if (game.mode !== 'card' && rawDt > 0) { game.frames.push(rawDt * 1000); if (game.frames.length > 240) game.frames.shift(); }
  if (IN.takePause()) setPause(game.mode !== 'pause');
  if (IN.takeEsc()) { if (st.captionT > 0 && game.mode !== 'pause') { st.captionT = 0; st.caption = ''; } else if (game.mode === 'pause') setPause(false); else setPause(true); }
  if (game.mode === 'pause') { render(); game.cpu.push(performance.now() - t0); if (game.cpu.length > 240) game.cpu.shift(); return; }
  game.t += dt; scene.t = game.t;
  const walking = game.mode === 'play' || game.mode === 'free';
  let inp = { sx: 0, sy: 0 };
  if (walking) {
    if (game.drive) { inp = game.drive(dt); IN.takeAct(); }   // dev: a scripted walker (the trailer)
    else if (bot) { inp = botInput(bot, W, st, pl, dt); if (inp.act) doAct(); IN.takeAct(); }
    else { inp = IN.move(); if (IN.takeAct()) doAct(); }
    if (inp.sx || inp.sy) $('stickHint').classList.add('gone');
  } else { IN.takeAct(); if (game.mode === 'payoff') inp = payoffWalk(dt); }
  playerUpdate(pl, W, inp, dt);
  for (const e of pl.events) onStep(e);
  skateMarks();
  if (game.pose) { game.pose.t += dt; poseTick(dt); if (game.pose.t >= game.pose.dur) endPose(); }
  storyTick(st, W, pl, dt);
  for (const e of st.events) onStory(e); st.events.length = 0;
  game.pick = walking && pl.lock <= 0 ? pickInter(W, st, pl) : null;
  // the cabin opens up when you're inside
  game.cut = damp(game.cut, inRoom(pl.x, pl.z, -.05) && game.mode !== 'card' ? 1 : 0, 5, dt);
  const nearDoor = Math.hypot(pl.x - W.door.x, pl.z - W.door.z);
  const doorWas = game.door; game.door = damp(game.door, nearDoor < 2.3 ? 1 : 0, 6, dt); if (doorWas < .1 && game.door >= .1) Snd.door();
  animals(dt); fireAndTree(dt);
  if (game.mode === 'payoff') payoffTick(dt); else if (game.mode === 'end') game.payT += dt;   // the camera keeps rising behind the end card
  if (game.mode === 'card') overviewCamera(game.t);
  else if (game.mode === 'payoff' || game.mode === 'end') payoffCamera(dt);
  else placeCamera(dt, false);
  if (game.shoot) game.shoot(dt);   // dev: a scripted camera (the trailer)
  partsStep(dt);
  render();
  if (game.mode !== 'card') updateHud(dt);
  Snd.tick(dt, { inside: game.cut > .5, song: game.mode === 'payoff' || game.mode === 'end' || game.trailerSong, calm: game.payT > 5 ? 1 : 0, fireNear: st.fire ? clamp(1 - Math.hypot(pl.x - W.room.fire.x, pl.z - W.room.fire.z) / 9, .15, 1) : 0, slide: pl.surface === 'ice' ? clamp(pl.speed / 3, 0, 1) * (pl.walk < .3 ? 1 : .3) : 0 });
  if (Snd.ctx) game.audio = Snd.ctx.state;
  adaptQuality(rawDt);
  if (DEV) devFrame(dt);
  game.cpu.push(performance.now() - t0); if (game.cpu.length > 240) game.cpu.shift();
}
// drop the resolution a notch if frames run long for a while (phones), never back up
function adaptQuality(rawDt) {
  if (game.mode === 'card' || game.mode === 'pause' || rawDt <= 0 || rawDt > .2) return;
  game.quality.push(rawDt * 1000); if (game.quality.length < 120) return;
  const med = game.quality.slice().sort((a, b) => a - b)[60]; game.quality.length = 0;
  if (med > 19.5 && G.quality > .6) { G.quality = +(G.quality - .15).toFixed(2); resize(); }
}
function doAct() {
  const p = pickInter(W, st, pl); if (!p || pl.lock > 0) return;
  if (storyAct(st, W, p.id)) { pl.lock = st.lockNext || STORY_T.lockShort; game.acts++; game.actAt = { x: W.inter[p.id].x, z: W.inter[p.id].z, t: game.t };
    const it = W.inter[p.id]; pl.heading += angNorm(Math.atan2(it.x - pl.x, -(it.z - pl.z)) - pl.heading) * .8; }
}
// ---- steps: a print, a crunch, a puff
function onStep(e) {
  game.stepN++;
  const s = e.surface;
  Snd.step(s, clamp(e.speed / PL.speed, .4, 1));
  if (s === 'snow' || s === 'path') addPrint(e.x, e.z, e.heading, s === 'snow' ? .32 : .2);
  if (s === 'snow') for (let k = 0; k < 3; k++) spawn({ x: e.x, y: pl.y + .05, z: e.z, vx: (Math.random() - .5) * .8, vy: .6 + Math.random() * .6, vz: (Math.random() - .5) * .8, life: .45, size: .09, col: [.95, .97, 1, .9], grav: 4 });
}
function addPrint(x, z, h, a) {
  const i = game.prints % 260, c = Math.cos(h), s = Math.sin(h), y = groundAt(W, x, z) + .015, L = .13, Wd = .075;
  const P = (u, v) => [x + c * u - s * -v, y, z + s * u + c * -v];   // u across, v along the heading
  const q = [P(-Wd, -L), P(Wd, -L), P(Wd, L), P(-Wd, L)], d = [];
  for (const j of [0, 1, 2, 0, 2, 3]) d.push(q[j][0], q[j][1], q[j][2], game.t, a);
  B.printData.set(d, i * 30);
  const gl = G.gl; gl.bindBuffer(gl.ARRAY_BUFFER, B.prints.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, i * 30 * 4, new Float32Array(d));
  game.prints++; B.prints.count = Math.min(260, game.prints) * 6;
}
// ---- the story's events: sounds, particles, toasts, poses
function onStory(e) {
  const at = W.inter[e.type], burst = (x, y, z, n, col = [1, 1, 1, .9]) => { for (let k = 0; k < n; k++) spawn({ x, y, z, vx: (Math.random() - .5) * 2, vy: .8 + Math.random() * 1.2, vz: (Math.random() - .5) * 2, life: .7, size: .11, col, grav: 5 }); };
  switch (e.type) {
    case 'bell': Snd.bellRing(); for (let k = 0; k < 14; k++) spawn({ x: W.bellPost.x + (Math.random() - .5) * 1.4, y: groundAt(W, W.bellPost.x, W.bellPost.z) + 2.5, z: W.bellPost.z + (Math.random() - .5) * .6, vx: 0, vy: -.2, vz: 0, life: 1.2, size: .1, col: [1, 1, 1, .9], grav: 3.5 }); break;
    case 'robin':
      if (e.seeds) { Snd.seeds(); const f = W.spots.robin; for (let k = 0; k < 18; k++) spawn({ x: pl.x, y: pl.y + .6, z: pl.z, vx: (f.x - pl.x) * .9 + (Math.random() - .5) * 1.6, vy: 1.2 + Math.random(), vz: (f.z - pl.z) * .9 + (Math.random() - .5) * 1.6, life: .8, size: .05, col: [.95, .8, .4, 1], grav: 5, drag: 1 }); birdsArrive(); }
      else Snd.chirp();
      break;
    case 'snowman': Snd.pat(e.stage); burst(W.snowmanAt.x, groundAt(W, W.snowmanAt.x, W.snowmanAt.z) + .3 + e.stage * .45, W.snowmanAt.z, 12); break;
    case 'rabbit': Snd.look(); break;
    case 'wood': Snd.take('wood'); break;
    case 'box': Snd.take('box'); break;
    case 'seeds': Snd.take('box'); break;
    case 'drift': Snd.fill(); burst(W.drift.x, W.drift.y + .5, W.drift.z, 10); break;
    case 'lant': { const l = W.lanterns[e.i]; Snd.lantern(e.i); game.lantAt[e.i] = game.t; spawnSpark(l.x, l.y + .9, l.z, 6); break; }
    case 'orn': { const it = W.inter[e.k]; Snd.take('orn'); spawnSpark(it.x, groundAt(W, it.x, it.z) + .4, it.z, 10); break; }
    case 'kettle': if (e.look) Snd.look(); else if (e.pour) { Snd.pour(); } else Snd.clank(); break;
    case 'whistle': Snd.whistle(); break;
    case 'angel': startPose('angel', STORY_T.angel); break;
    case 'bench': startPose('bench', STORY_T.bench); break;
    case 'chair': startPose('chair', STORY_T.chair); if (e.cocoa) Snd.sip(); break;
    case 'cocoaDone': Snd.layer = Math.max(Snd.layer, 1); break;
    case 'fire': if (e.look) Snd.look(); else { Snd.fireStart(); Snd.layer = Math.max(Snd.layer, 1); for (let k = 0; k < 24; k++) spawnEmber(1.4); } break;
    case 'tree':
      if (e.look) Snd.look();
      else if (e.hang) { e.hang.forEach((k, i) => setTimeout(() => Snd.plink(4 + i * 2), i * 220)); const tr = W.room.tree; spawnSpark(tr.x + .4, CABIN.floor + 1.2, tr.z + .4, 8); }
      else if (!st.lights) Snd.take('box');
      else { Snd.click(); endPose(); game.mode = 'payoff'; game.payT = 0; IN.enabled = false; IN.release(); document.body.classList.add('nopad'); $('hud').classList.remove('on'); }
      break;
    case 'sign': Snd.look(); break;
    case 'visit': break;
    case 'moment': Snd.moment(e.n); toast('A little moment', `${e.n} of ${MOMENTS.length}`); if (e.k === 'birds') Snd.birds(); break;
  }
}
// ---- poses: lying in the snow (an angel), sitting on the bench, sitting in the armchair with cocoa
function startPose(kind, dur) {
  const ps = { kind, t: 0, dur, x: pl.x, z: pl.z, h: pl.heading };
  if (kind === 'angel') { ps.h = PI * .75; }   // face the camera, then lie back
  if (kind === 'bench') { const B = W.bench; Object.assign(ps, { x: B.x, z: B.z, h: B.heading, seatY: B.y + .5, gy: B.y, sx: B.stand.x, sz: B.stand.z }); }
  if (kind === 'chair') { const c = W.room.chair, fx = Math.sin(c.face), fz = -Math.cos(c.face); Object.assign(ps, { x: c.x + fx * .08, z: c.z + fz * .08, h: c.face, seatY: CABIN.floor + .45, gy: CABIN.floor, sx: c.x + fx * .86, sz: c.z + fz * .86 }); }
  if (ps.sx !== undefined) { pl.x = ps.sx; pl.z = ps.sz; pl.vx = pl.vz = 0; }
  ps.from = { x: pl.x, z: pl.z, h: pl.heading };
  game.pose = ps;
}
function poseTick(dt) {
  const ps = game.pose, t = ps.t;
  if (ps.kind === 'angel') {
    for (const [a, b] of [[.7, 0], [1.3, 1], [1.9, 2], [2.5, 3]]) if (t >= a && t - dt < a) { Snd.swish(b); for (let k = 0; k < 6; k++) spawn({ x: ps.x + (Math.random() - .5) * 1.4, y: pl.y + .1, z: ps.z + (Math.random() - .5) * 1.4, vx: (Math.random() - .5) * 1.5, vy: .8 + Math.random(), vz: (Math.random() - .5) * 1.5, life: .6, size: .1, col: [1, 1, 1, .9], grav: 5 }); }
    if (t >= 2.7 && t - dt < 2.7) { const d = angelDecal(W, ps.x, ps.z, ps.h, game.t); B.angelData.set(d.slice(0, B.angelData.length)); G.update(B.angel, B.angelData, Math.min(d.length, B.angelData.length)); B.angel.count = Math.min(d.length, B.angelData.length) / 5; }
  }
  if (ps.kind === 'bench') {
    game.snowSpeed = lerp(1, .45, sstep(.3, 1.4, t) * (1 - sstep(ps.dur - 1, ps.dur, t)));
    if (t >= 1.6 && t - dt < 1.6) Snd.shootingStar();
    if (t > 1.6 && t < 2.7) {   // a shooting star, inside the glass, high over the edge
      const u = (t - 1.6) / 1.1, B = W.bench, R3 = [SCR_R[0], 0, SCR_R[1]];
      const x = B.x + SCR_U[0] * 3 + R3[0] * (-7 + 14 * u), z = B.z + SCR_U[1] * 3 + R3[2] * (-7 + 14 * u), y = B.y + 7.2 - 2.4 * u;
      for (let k = 0; k < 3; k++) spawn({ x, y, z, vx: -R3[0] * 1.5 + (Math.random() - .5) * .3, vy: .3, vz: -R3[2] * 1.5, life: .55, size: k ? .16 : .38, col: [1, .95, .78, 1], add: true, drag: 2 });
    }
  }
  if (ps.kind === 'chair' && st.cocoa !== true && t > 1.5 && Math.floor(t / 1.8) !== Math.floor((t - dt) / 1.8)) Snd.sip();
}
function endPose() {
  const ps = game.pose; if (!ps) return;
  if (ps.kind === 'angel') { const c = collide(W, ps.x + Math.sin(ps.h) * .75, ps.z - Math.cos(ps.h) * .75, PL.r); pl.x = c.x; pl.z = c.z; pl.heading = ps.h + PI; pl.vx = pl.vz = 0; }   // step off and turn to look at it
  if (ps.sx !== undefined) { pl.x = ps.sx; pl.z = ps.sz; } if (ps.kind !== 'angel') pl.heading = ps.kind === 'bench' ? ps.h + PI : ps.kind === 'chair' ? ps.h : pl.heading; pl.lock = 0;
  game.pose = null; if (game.mode !== 'payoff') game.snowSpeed = 1;
}
// skate marks: two thin lines behind you while you glide over the ice
function skateMarks() {
  if (pl.surface !== 'ice' || pl.speed < 1) { game.skateLast = null; return; }
  const L = game.skateLast; if (!L) { game.skateLast = { x: pl.x, z: pl.z }; return; }
  const d = Math.hypot(pl.x - L.x, pl.z - L.z); if (d < .35) return;
  const nx = -(pl.z - L.z) / d, nz = (pl.x - L.x) / d, y = groundAt(W, pl.x, pl.z) + .015, out = [];
  for (const sd of [-.11, .11]) { const w = .025, a = [L.x + nx * (sd - w), y, L.z + nz * (sd - w)], b = [L.x + nx * (sd + w), y, L.z + nz * (sd + w)], c = [pl.x + nx * (sd + w), y, pl.z + nz * (sd + w)], e = [pl.x + nx * (sd - w), y, pl.z + nz * (sd - w)];
    for (const q of [a, b, c, a, c, e]) out.push(q[0], q[1], q[2], game.t, .5); }
  const i = game.skateN % 120; B.skateData.set(out, i * 60);
  const gl = G.gl; gl.bindBuffer(gl.ARRAY_BUFFER, B.skate.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, i * 60 * 4, new Float32Array(out));
  game.skateN++; B.skate.count = Math.min(120, game.skateN) * 12; game.skateLast = { x: pl.x, z: pl.z };
}
// the little birds: they flutter down to the seeds under the feeder
function birdsArrive() {
  const f = W.spots.robin;
  game.birds.forEach((bd, i) => { const a = i * 2.1 + .4, r = .7 + i * .25, gx = f.x + Math.sin(a) * r, gz = f.z - Math.cos(a) * r;
    Object.assign(bd, { on: true, t: -i * .35, from: { x: f.x + Math.sin(a) * 5, y: groundAt(W, f.x, f.z) + 5 + i, z: f.z - Math.cos(a) * 5 }, to: { x: gx, y: groundAt(W, gx, gz), z: gz }, dur: 1.6 }); });
}
function toast(a, b) { $('toast').innerHTML = a + (b ? `<small>${b}</small>` : ''); $('toast').classList.add('on'); game.toastT = 2.4; }

// ---- the animals, the bell, the snowman
function animals(dt) {
  const R = game.robin, f = W.spots.robin, fy = groundAt(W, f.x, f.z) + 1.47, t = st.robinT;
  if (t < STORY_T.robinAway) {
    if (t < .6) { R.x = f.x; R.z = f.z; R.y = fy + Math.abs(Math.sin(t * 14)) * .06; R.flap = 0; R.tilt = Math.sin(t * 9) * .4; const a = Math.atan2(pl.x - f.x, -(pl.z - f.z)); R.yaw = a; }
    else if (t < 3.0) { const u = (t - .6) / 2.4, a = u * TAU * 1.15 + PI * .5; R.x = f.x + Math.sin(a) * 1.4 * Math.sin(u * PI); R.z = f.z - Math.cos(a) * 1.4 * Math.sin(u * PI); R.y = fy + Math.sin(u * PI) * 1.3; R.yaw = a + PI / 2; R.flap = 1; R.tilt = 0; if (t - dt < .6) Snd.flutter(); }
    else { const u = (t - 3) / (STORY_T.robinAway - 3); R.x = f.x; R.z = f.z; R.y = fy + (1 - u) * .15; R.flap = u < .6 ? 1 : 0; R.tilt = 0; }
  } else {
    R.x = f.x; R.z = f.z; R.y = fy; R.flap = 0;
    R.hopT -= dt; const d = Math.hypot(pl.x - f.x, pl.z - f.z);
    if (R.hopT < 0) { R.hopT = 1.2 + Math.random() * 2.5; R.hop = 0; R.yaw = d < 4 ? Math.atan2(pl.x - f.x, -(pl.z - f.z)) : R.yaw + (Math.random() - .5) * 2; }
    if (R.hop !== undefined && R.hop < 1) { R.hop += dt * 5; R.y += Math.sin(Math.min(1, R.hop) * PI) * .06; }
    R.tilt = Math.sin(game.t * 1.3) * .25;
  }
  // the rabbit: ears peek from the burrow; after a carrot, it hops out, nibbles, thumps, and stays out
  const bw = W.burrow, hole = { x: bw.x - .9 + SQ2 * .8, z: bw.z - .9 + SQ2 * .8 }, carrot = { x: bw.x + .15, z: bw.z + .15 }, rb = game.rabbit, rt = st.rabbitT;
  rb.carrot = 0;
  const sit = { x: hole.x + .55, z: hole.z + .25 };
  if (rt < STORY_T.rabbitBusy) {
    rb.carrot = rt < 1.6 ? clamp(rt / .3, 0, 1) : clamp(1 - (rt - 1.6) / 3.2, .0, 1);
    if (rt < .8) { Object.assign(rb, { x: hole.x, z: hole.z, dy: -.32 + Math.sin(rt * 6) * .04, yaw: PI * .75, hop: 0 }); }
    else if (rt < 1.6) { const u = (rt - .8) / .8; Object.assign(rb, { x: lerp(hole.x, carrot.x - .3, u), z: lerp(hole.z, carrot.z - .3, u), dy: Math.abs(Math.sin(u * PI * 3)) * .22 - (1 - Math.min(1, u * 3)) * .3, yaw: Math.atan2(carrot.x - hole.x, -(carrot.z - hole.z)) }); }
    else if (rt < 4.8) { rb.dy = Math.abs(Math.sin(rt * 22)) * .015; rb.nod = Math.sin(rt * 22) * .08; if (Math.floor(rt * 1.2) !== Math.floor((rt - dt) * 1.2)) Snd.nibble(); }
    else if (rt < 5.3) { rb.dy = Math.abs(Math.sin((rt - 4.8) / .5 * PI * 2)) * .15; rb.nod = 0; if (rt - dt < 4.85 && rt >= 4.85) Snd.thump(); }
    else { const u = (rt - 5.3) / (STORY_T.rabbitBusy - 5.3), a = u * TAU; Object.assign(rb, { x: lerp(carrot.x - .3, sit.x, u) + Math.sin(a) * .6, z: lerp(carrot.z - .3, sit.z, u) - Math.cos(a) * .6 + .6 * (1 - Math.cos(a)) * 0, dy: Math.abs(Math.sin(u * PI * 5)) * .18, yaw: a + PI / 2 }); }
  } else if (st.moments.rabbit) {
    Object.assign(rb, { x: sit.x, z: sit.z, dy: 0, nod: Math.sin(game.t * 3) * .03 }); rb.yaw = damp(rb.yaw || 0, Math.atan2(pl.x - sit.x, -(pl.z - sit.z)), 3, dt);
  } else {
    const c = (game.t % 7) / 7, peek = sstep(.5, .6, c) * (1 - sstep(.85, .95, c));
    Object.assign(rb, { x: hole.x, z: hole.z, dy: -.52 + peek * .2, yaw: PI * .75 + Math.sin(game.t) * .2, nod: 0 });
  }
  rb.y = groundAt(W, rb.x, rb.z);
  // the birds at the seeds: flutter down, then peck and hop
  for (const bd of game.birds) {
    if (!bd.on) continue; bd.t += dt;
    if (bd.t < 0) { bd.vis = false; continue; } bd.vis = true;
    if (bd.t < bd.dur) { const u = sstep(0, 1, bd.t / bd.dur); bd.x = lerp(bd.from.x, bd.to.x, u); bd.z = lerp(bd.from.z, bd.to.z, u); bd.y = lerp(bd.from.y, bd.to.y, u) + Math.sin(u * PI) * .6; bd.yaw = Math.atan2(bd.to.x - bd.from.x, -(bd.to.z - bd.from.z)); bd.flap = 1; bd.nod = 0; }
    else { bd.flap = 0; bd.hopT -= dt; bd.nod = Math.max(0, Math.sin(game.t * 9 + bd.x * 7)) * .5;
      if (bd.hopT < 0) { bd.hopT = .8 + Math.random() * 2; bd.hop = 0; bd.yaw += (Math.random() - .5) * 2.5; }
      bd.y = bd.to.y + (bd.hop !== undefined && bd.hop < 1 ? Math.sin((bd.hop += dt * 5) * PI) * .05 : 0); }
  }
  // the ending: the friends you made come to the porch to see the lights
  if (st.lights && game.payT > 0) {
    const p = W.porch, R = game.robin, tt = game.payT - PAY.walk[0];
    if (st.moments.robin) { const k = clamp((tt - 1.2) / 2.2, 0, 1), f = W.spots.robin, fy = groundAt(W, f.x, f.z) + 1.47, post = [p.x0 + .15, p.y + 1.55, p.z1 - .15], u = sstep(0, 1, k);
      if (k > 0) { R.x = lerp(f.x, post[0], u); R.z = lerp(f.z, post[2], u); R.y = lerp(fy, post[1], u) + Math.sin(u * PI) * 3; R.flap = k < 1 ? 1 : 0; R.yaw = k < 1 ? Math.atan2(post[0] - f.x, -(post[2] - f.z)) : PI * .75; R.tilt = k < 1 ? 0 : Math.sin(game.t * 1.3) * .2; } }
    if (st.moments.rabbit) { const k = clamp((tt - .4) / 3.6, 0, 1), from = { x: p.x1 + 3.2, z: p.z1 + 2.6 }, to = { x: W.door.x + 1.15, z: p.z1 + .95 };
      if (k > 0) { rb.x = lerp(from.x, to.x, k); rb.z = lerp(from.z, to.z, k); rb.dy = k < 1 ? Math.abs(Math.sin(k * PI * 6)) * .2 : 0; rb.yaw = k < 1 ? Math.atan2(to.x - from.x, -(to.z - from.z)) : PI * .75; rb.nod = k < 1 ? 0 : Math.sin(game.t * 3) * .03; rb.y = groundAt(W, rb.x, rb.z); rb.carrot = 0; } }
    game.birds.forEach((bd, i) => { if (!bd.on || bd.t < bd.dur) return; const k = clamp((tt - 1.8 - i * .3) / 1.8, 0, 1); if (k <= 0) return;
      const to = { x: W.door.x - .55 + i * .45, y: .19, z: p.z1 + .22 }, u = sstep(0, 1, k);
      bd.x = lerp(bd.to.x, to.x, u); bd.z = lerp(bd.to.z, to.z, u); bd.y = lerp(bd.to.y, to.y, u) + Math.sin(u * PI) * 2.5; bd.flap = k < 1 ? 1 : 0; bd.yaw = k < 1 ? Math.atan2(to.x - bd.to.x, -(to.z - bd.to.z)) : PI * .75; bd.nod = 0; });
  }
}
function fireAndTree(dt) {
  const fireK = st.fire ? sstep(0, .8, st.fireT) : 0, flick = .85 + .15 * Math.sin(game.t * 13) * Math.sin(game.t * 7.3 + 1);
  game.fireK = fireK * flick;
  scene.warm = damp(scene.warm, st.lights ? 1 : st.fire ? .4 : 0, 1.5, dt);
  const tw = 1 - .3 * (1 - fireK); M.back.tint = [lerp(.72, 1, fireK), lerp(.74, .96, fireK), lerp(.88, .88, fireK)];
  if (st.fire && Math.random() < dt * 6 * fireK) spawnEmber(.5);
  if (st.fire && Math.random() < dt * 4) { const s = SC.smoke; spawn({ x: s[0] + (Math.random() - .5) * .3, y: s[1], z: s[2], vx: .15 + Math.random() * .1, vy: .5 + Math.random() * .2, vz: -.1, life: 3.2, size: .35, grow: .5, col: [.78, .8, .9, .45], grav: -.05 }); }
  // baubles appear bottom to top, one plink each
  if (st.tree) { const n = SC.deco.items.length, k = Math.min(n, Math.floor(st.treeT / 1.5 * n)); if (k > (game.decoK || 0) && k <= n) { Snd.plink(k); const it = SC.deco.items[k - 1]; spawnSpark(it.x, it.y, it.z, 3); } game.decoK = k; }
  else game.decoK = 0;
  // sparkle the things you still need
  game.sparkT -= dt;
  if (game.sparkT < 0 && game.mode !== 'card') { game.sparkT = .35;
    if (!st.wood && !st.fire && st.visited) { const s = W.spots.woodpile; spawnSpark(s.x + (Math.random() - .5), groundAt(W, s.x, s.z) + .5 + Math.random() * .6, s.z + (Math.random() - .5), 1); }
    if (!st.box && !st.tree && st.visited) { const s = W.spots.sled; spawnSpark(s.x + (Math.random() - .5) * .6, groundAt(W, s.x, s.z) + .5 + Math.random() * .5, s.z + (Math.random() - .5) * .6, 1); }
    game.ornSpark = (game.ornSpark || 0) + 1;
    if (game.ornSpark % 3 === 0) for (const k of ORN) if (st.orn[k] === 0) { const o = ornWorldPos(k); spawnSpark(o[0] + (Math.random() - .5) * .3, o[1] + .1 + Math.random() * .3, o[2] + (Math.random() - .5) * .3, 1); }
    if (st.kettle === 1 && game.ornSpark % 2 === 0) spawnSpark(W.drift.x + (Math.random() - .5) * .6, W.drift.y + .5, W.drift.z + (Math.random() - .5) * .6, 1);
  }
  // the kettle steams as it heats, and puffs when it whistles
  if ((st.kettle === 3 || st.kettle === 4) && Math.random() < dt * (st.kettle === 4 ? 14 : 2 + st.kettleT * 1.2)) { const f = W.room.fire; spawn({ x: f.x + .2, y: CABIN.floor + .75, z: f.z + .12, vx: .25 + Math.random() * .2, vy: .5 + Math.random() * .4, vz: .1, life: 1.1, size: .1, grow: .25, col: [.95, .97, 1, .5], grav: -.1 }); }
}

// ---- the payoff
function payoffWalk(dt) {
  const t = game.payT; if (t < PAY.walk[0] || t > PAY.walk[1] + 1.5) return { sx: 0, sy: 0 };
  if (!game.walkPts) {   // round the furniture to the door, then out onto the porch
    const inDoor = [W.door.x, CABIN.z + CABIN.hz - .9], route = navPath(W, pl.x, pl.z, inDoor[0], inDoor[1]) || [];
    game.walkPts = [...route.slice(1, -1), inDoor, [W.door.x, W.porch.z1 + 1.7]]; game.walkI = 0;
  }
  const pts = game.walkPts;
  if (!game.walkI) game.walkI = 0;
  const w = pts[Math.min(game.walkI, pts.length - 1)], d = Math.hypot(w[0] - pl.x, w[1] - pl.z);
  if (d < .3) { if (game.walkI < pts.length - 1) game.walkI++; else { pl.heading += angNorm(0 - pl.heading) * Math.min(1, dt * 6); return { sx: 0, sy: 0 }; } }
  const [sx, sy] = worldToStick(w[0] - pl.x, w[1] - pl.z), l = Math.hypot(sx, sy) || 1; return { sx: sx / l * .75, sy: sy / l * .75 };
}
function payoffTick(dt) {
  const t0 = game.payT, t = (game.payT += dt);
  const crossed = x => t0 < x && t >= x;
  for (let k = 0; k < 5; k++) if (crossed(PAY.bandIn[0] + k * PAY.bandIn[1])) Snd.pop(k * 2);
  if (crossed(PAY.starIn)) { Snd.starShine(); spawnSpark(...SC.deco.star, 14); }
  if (crossed(PAY.walk[0])) { game.walkI = 0; game.walkPts = null; }
  for (let i = 0; i < GRP.nEaves; i++) if (crossed(PAY.eaves[0] + i * PAY.eaves[1])) { Snd.pop(i); spawnSpark(...SC.eaveBulbs[i].p, 2); }
  if (crossed(PAY.eaves[0])) { Snd.layer = 2; Snd.musicVol(.62, 1.5); }
  for (let k = 0; k < 5; k++) if (crossed(PAY.bandOut[0] + k * PAY.bandOut[1])) Snd.pop(k + 5);
  if (crossed(PAY.starOut)) { Snd.starShine(); spawnSpark(...SC.gardenStar, 16); }
  game.snowSpeed = lerp(1, .45, sstep(PAY.crane[0], PAY.crane[1], t));
  if (t >= PAY.end && !game.ended) { game.ended = true; game.mode = 'end'; showEnd(); }
}
function payoffCamera(dt) {
  const t = game.payT, C = CABIN;
  let tx, tz, ty, hh, yaw = 0;
  if (t < PAY.walk[0]) { tx = lerp(C.x, W.room.tree.x, .45); tz = lerp(C.z, W.room.tree.z, .45); ty = C.floor + 1; hh = viewHalfH(60, 7.5); }
  else if (t < PAY.crane[0]) { tx = lerp(C.x + .6, pl.x, .35); tz = lerp(C.z + 1.5, pl.z, .35); ty = 1.4; hh = viewHalfH(150, 11); }
  else { const u = sstep(PAY.crane[0], PAY.crane[1] + 2, t); tx = lerp(C.x + .6, 0, u); tz = lerp(C.z + 1.5, 0, u); ty = lerp(1.4, 4.2, u); hh = lerp(viewHalfH(150, 11), Math.max(31.5, 33 / G.aspect), u * u); yaw = Math.sin(Math.max(0, t - PAY.crane[0]) * .07) * .5; }   // up and out to the whole snow globe
  const k = 1 - Math.exp(-2.2 * dt);
  cam.tx += (tx - cam.tx) * k; cam.tz += (tz - cam.tz) * k; cam.ty += (ty - cam.ty) * k; cam.halfH += (hh - cam.halfH) * k; cam.yaw += (yaw - cam.yaw) * k;
}
function showEnd() {
  const n = momentsFound(st);
  $('endTxt').textContent = 'The fire is crackling, the cocoa is warm and the lights are on. The cabin is ready for Christmas.';
  const N = MOMENTS.length; $('endSub').textContent = n === N ? `You found all ${N} little moments.` : `You found ${n} of ${N} little moments.` + (n < N ? ' The others are still out there.' : '');
  $('end').classList.add('on');
}
// glow levels per group, every frame
function glowLevels() {
  const g = scene.glow, t = game.payT, lit = st.lights, fl = .9 + .1 * Math.sin(game.t * 11);
  g.fill(0); g[GRP.on] = 1;
  g[GRP.fire] = st.fire ? game.fireK : 0;
  const winBase = st.fire ? .3 * game.fireK : 0;
  g[GRP.win] = lit ? lerp(winBase, 1, sstep(PAY.win[0], PAY.win[1], t)) : winBase;
  g[GRP.porch] = lit ? sstep(PAY.eaves[0], PAY.eaves[0] + .3, t) * fl : 0;
  for (let k = 0; k < 5; k++) { g[GRP.bandIn + k] = lit ? sstep(0, .15, t - (PAY.bandIn[0] + k * PAY.bandIn[1])) * (.85 + .15 * Math.sin(game.t * 3 + k)) : 0; g[GRP.bandOut + k] = lit ? sstep(0, .15, t - (PAY.bandOut[0] + k * PAY.bandOut[1])) * (.85 + .15 * Math.sin(game.t * 2.6 + k * 1.7)) : 0; }
  g[GRP.starIn] = lit ? sstep(0, .2, t - PAY.starIn) * (.9 + .1 * Math.sin(game.t * 4)) : 0;
  g[GRP.starOut] = lit ? sstep(0, .2, t - PAY.starOut) * (.9 + .1 * Math.sin(game.t * 4.5)) : 0;
  for (let i = 0; i < 5; i++) g[GRP.lant + i] = st.lant[i] ? sstep(0, .5, game.t - game.lantAt[i]) * (.82 + .18 * Math.sin(game.t * 9 + i * 2) * Math.sin(game.t * 5.3 + i)) : 0;
  for (let i = 0; i < GRP.nEaves; i++) g[GRP.eaves + i] = lit ? sstep(0, .08, t - (PAY.eaves[0] + i * PAY.eaves[1])) * (.85 + .15 * Math.sin(game.t * 2 + i * 1.3)) : 0;
}
function sceneLights() {
  const L = scene.lights; L.length = 0; const g = scene.glow, C = CABIN, sp = W.spots;
  L.push({ p: [sp.lamp.x, groundAt(W, sp.lamp.x, sp.lamp.z) + 2.1, sp.lamp.z], c: [.7, .4, .16], r: 5, k: 1 });
  if (st.fire) L.push({ p: [W.room.fire.x, C.floor + .8, W.room.fire.z + .9], c: [1.1, .55, .24], r: 6.4, k: game.fireK });
  if (g[GRP.win] > .01) { L.push({ p: [C.x - 1.65, 1.4, C.z + C.hz + 1.2], c: [1, .62, .3], r: 4.4, k: g[GRP.win] * .5 }); L.push({ p: [C.x + C.hx + 1.2, 1.4, C.z - .4], c: [1, .62, .3], r: 4.4, k: g[GRP.win] * .5 }); }
  if (g[GRP.bandIn + 2] > .01) L.push({ p: [W.room.tree.x + .5, C.floor + 1.2, W.room.tree.z + .5], c: [1, .55, .6], r: 3.2, k: g[GRP.bandIn + 2] * .6 });
  if (g[GRP.porch] > .01) L.push({ p: [W.door.x, 1.6, W.porch.z1 + .4], c: [1, .66, .36], r: 4.2, k: g[GRP.porch] * .45 });
  if (g[GRP.eaves + 12] > .01) L.push({ p: [C.x, C.eave - .4, C.z + C.hz + 1.6], c: [1, .6, .45], r: 6.2, k: g[GRP.eaves + 12] * .35 });
  const gp = W.gardenPine; if (g[GRP.bandOut + 2] > .01) L.push({ p: [gp.x + .6, gp.y + 1.4, gp.z + .6], c: [.9, .55, .7], r: 3.4, k: g[GRP.bandOut + 2] * .45 });
  W.lanterns.forEach((l, i) => { if (g[GRP.lant + i] > .01) L.push({ p: [l.x, l.y + 1.1, l.z], c: [.8, .48, .2], r: 3.2, k: g[GRP.lant + i] * .65 }); });
  // only so many lights: keep the ones nearest the view's centre
  if (L.length > MAXL) { const d = l => Math.hypot(l.p[0] - cam.tx, l.p[2] - cam.tz) - l.r * .5; L.sort((a, b) => d(a) - d(b)); L.length = MAXL; }
}
function ornWorldPos(k) { const it = W.inter[k], y = groundAt(W, it.x, it.z); return [it.x, k === 'cane' ? y + .45 : k === 'bauble' ? y + .14 : y + .2, it.z]; }
const ORN_SLOT = { cane: [.45, 1.05], bow: [-.1, 1.85], bauble: [-.4, 1.3] };   // angle round from the camera's side, height on the tree

// ---- particles: snow puffs, breath, smoke, embers, sparkles
function spawn(o) { if (game.parts.length < 880) game.parts.push(Object.assign({ age: 0, grav: 0, drag: 1.5, grow: 0, add: false }, o)); }
function spawnEmber(v) { const f = W.room.fire; spawn({ x: f.x + (Math.random() - .5) * .5, y: CABIN.floor + .35, z: f.z + .25, vx: (Math.random() - .5) * .4 * v, vy: .8 + Math.random() * v, vz: (Math.random() - .1) * .3, life: .9, size: .06, col: [1, .6, .2, 1], add: true, grav: -.2 }); }
function spawnSpark(x, y, z, n) { for (let k = 0; k < n; k++) spawn({ x: x + (Math.random() - .5) * .2, y: y + (Math.random() - .5) * .2, z: z + (Math.random() - .5) * .2, vx: (Math.random() - .5) * .8, vy: (Math.random() - .3) * .8, vz: (Math.random() - .5) * .8, life: .7 + Math.random() * .4, size: .16, col: [1, .86, .5, 1], add: true, drag: 3 }); }
function partsStep(dt) {
  // breath puffs in the cold
  if (game.mode !== 'card' && game.cut < .5) { game.breathT -= dt; if (game.breathT < 0) { game.breathT = 2.2 + Math.random(); const h = pl.heading; for (let k = 0; k < 3; k++) spawn({ x: pl.x + Math.sin(h) * .28, y: pl.y + .82, z: pl.z - Math.cos(h) * .28, vx: Math.sin(h) * .3 + pl.vx * .8, vy: .15, vz: -Math.cos(h) * .3 + pl.vz * .8, life: 1.1, size: .09, grow: .14, col: [.95, .97, 1, .55], drag: 2 }); } }
  const P = game.parts;
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.age += dt; if (p.age >= p.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
    const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt;
  }
}
function partsUpload() {
  const P = game.parts, d = B.partData; let n = 0;
  for (const add of [false, true]) { if (add) B.addFirst = n; for (const p of P) { if (p.add !== add) continue; const f = 1 - p.age / p.life, o = n * 9; d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = p.col[0]; d[o + 4] = p.col[1]; d[o + 5] = p.col[2]; d[o + 6] = p.col[3] * (add ? f : Math.min(1, f * 2)); d[o + 7] = p.size; d[o + 8] = 0; n++; } }
  G.update(B.parts, d, n * 9); return n;
}
// soft dark blobs under things that move
function blobsUpload() {
  const d = B.blobData; let n = 0;
  const blob = (x, z, r, a) => { const y = heightAt(W, x, z) + .02; for (let k = 0; k < 8; k++) { const a0 = k / 8 * TAU, a1 = (k + 1) / 8 * TAU; for (const [px, pz, al] of [[x, z, a], [x + Math.cos(a1) * r, z + Math.sin(a1) * r, 0], [x + Math.cos(a0) * r, z + Math.sin(a0) * r, 0]]) { const o = n * 5; d[o] = px; d[o + 1] = y; d[o + 2] = pz; d[o + 3] = game.t - 1; d[o + 4] = al; n++; } } };
  const hx = game.heroXZ || [pl.x, pl.z]; blob(hx[0], hx[1], .42, .42);
  for (const bd of game.birds) if (bd.on && bd.vis) blob(bd.x, bd.z, .1, .2);
  const rb = game.rabbit; if (rb.dy > -.2) blob(rb.x, rb.z, .26, .3);
  if (st.snow > 0) blob(W.snowmanAt.x, W.snowmanAt.z, .55, .3);
  const R = game.robin; if (R.y > groundAt(W, R.x, R.z) + 1.6 || st.robinT < STORY_T.robinAway) blob(R.x, R.z, .14, .25);
  G.update(B.blobs, d, n * 5); return n;
}

// ---- the traveler's matrices: a root (position, heading, lean, waddle) and parts on it
function part(mesh, x, y, z, yaw = 0, pitch = 0, roll = 0, s = 1) { M4.trs(M.tmp, x, y, z, yaw, pitch, roll, s); M4.mul(mesh.model, M.root, M.tmp); }
function heroMatrices() {
  const w = Math.min(1, pl.walk), ph = pl.phase * TAU, bal = pl.balance, t = game.t, act = pl.lock > 0 && !game.pose ? Math.sin(clamp(1 - pl.lock / STORY_T.lockShort, 0, 1) * PI) : 0;
  const bob = Math.abs(Math.sin(ph)) * .05 * w, breathe = Math.sin(t * 2.2) * .008 * (1 - w);
  let rx = pl.x, ry = pl.y + bob + breathe, rz = pl.z, rh = pl.heading, rp = -.1 * w - .18 * act, rr = Math.sin(ph) * .07 * w + Math.sin(t * 7) * .06 * bal;
  // a pose: k blends from standing (0) to the pose (1) and back at the end
  const ps = game.pose; let k = 0, sweep = 0, headUp = 0, sip = 0;
  if (ps) {
    const u = ps.t, d = ps.dur; k = sstep(0, .45, u) * (1 - sstep(d - .5, d, u));
    rh = ps.from.h + angNorm(ps.h - ps.from.h) * sstep(0, .35, u);
    if (ps.kind === 'angel') { rx = ps.x; rz = ps.z; rp = lerp(rp, PI / 2, k); ry = lerp(ry, pl.y + .3, k); rr = 0; sweep = k > .95 ? Math.sin((u - .5) * 5.2) * .5 + .5 : 0; }
    else { rx = lerp(ps.from.x, ps.x, k); rz = lerp(ps.from.z, ps.z, k); ry = lerp(ry, ps.seatY - .12, k); rp = lerp(rp, 0, k); rr = lerp(rr, 0, k); headUp = ps.kind === 'bench' ? sstep(1, 1.6, u) * (1 - sstep(d - 1.2, d - .5, u)) * .45 : 0;
      if (ps.kind === 'chair' && st.sipping) { const c = (u - 1) % 1.8; sip = u > 1 && c < .6 ? Math.sin(c / .6 * PI) : 0; } }
  }
  M4.trs(M.root, rx, ry, rz, rh, rp, rr); game.heroXZ = [rx, rz];
  part(M.body, 0, 0, 0);
  // the head looks at what you could use (or up at the sky, or into the mug)
  let look = 0; if (game.pick && !ps) { const it = W.inter[game.pick.id]; look = clamp(angNorm(Math.atan2(it.x - pl.x, -(it.z - pl.z)) - pl.heading), -.7, .7); }
  game.look = damp(game.look || 0, look, 6, 1 / 60);
  const hp = Math.sin(ph * 2) * .03 * w - .15 * act + headUp - sip * .25;
  part(M.head, 0, .64, 0, game.look, hp, 0);
  const sp = game.pomV || (game.pomV = [0, 0]); const tgtZ = Math.min(.12, pl.speed * .03) + Math.abs(Math.sin(ph)) * .02, tgtY = -bob * .5;
  sp[0] = damp(sp[0], tgtZ, 10, 1 / 60); sp[1] = damp(sp[1], tgtY, 14, 1 / 60);
  { const hm = M.head.model; M4.trs(M.tmp, 0, .44 + sp[1], .02 + sp[0], 0, 0, 0); M4.mul(M.pom.model, hm, M.tmp); }
  // boots: walking on the ground, or out in front when sitting, or swept apart in the angel
  const seatDrop = ps && ps.seatY ? ps.seatY - .12 - ps.gy : 0;
  for (const [m, side, off] of [[M.bootL, -1, 0], [M.bootR, 1, PI]]) {
    const s = Math.sin(ph + off), c = Math.cos(ph + off);
    let bx = side * .11, by = Math.max(0, c) * .1 * w - bob - breathe, bz = -s * .17 * w, bp = -s * .35 * w;
    if (ps && ps.kind === 'angel') bx = side * (.11 + .12 * sweep * k);
    else if (ps) { bx = lerp(bx, side * .13, k); by = lerp(by, -seatDrop + .02, k); bz = lerp(bz, -.3, k); bp = lerp(bp, 0, k); }
    part(m, bx, by, bz, 0, bp, 0);
  }
  // mittens: swinging, or holding what you carry, or posed
  const hold = st.kettle === 1 || st.kettle === 2, mug = st.mug || (ps && ps.kind === 'chair' && st.sipping), tin = st.seeds === 1;
  for (const [m, side, off] of [[M.mitL, -1, PI], [M.mitR, 1, 0]]) {
    const s = Math.sin(ph + off);
    let mx = side * (.29 + bal * .14), my = .3 + bal * .3 + act * .12, mz = -s * .13 * w - act * .18;
    if (mug) { mx = side * .085; my = .36 + sip * .2; mz = -.26 + sip * .06; }
    else if (hold && side > 0) { mx = .3; my = .45; mz = -.1; }
    else if (tin && side < 0) { mx = -.3; my = .42; mz = -.08; }
    if (ps && ps.kind === 'angel') { mx = lerp(mx, side * (.34 + .2 * sweep), k); my = lerp(my, .32 + .32 * sweep, k); mz = lerp(mz, -.02, k); }
    else if (ps && !mug) { mx = lerp(mx, side * .17, k); my = lerp(my, .27, k); mz = lerp(mz, -.2, k); }
    part(m, mx, my, mz, 0, 0, 0);
  }
  part(M.scarf, .11, .62, .17, 0, .25 + Math.min(.7, pl.speed * .18) + Math.sin(t * 8) * .06 * w, Math.sin(t * 3) * .1);
  part(M.logs, 0, .63, .25);
  part(M.boxCarry, 0, st.wood ? .2 : .56, st.wood ? .4 : .26, 0, 0, 0, .7);
  if (hold) part(M.kettle, .3, .09, -.1, PI / 2);
  if (mug) part(M.mug, 0, .3 + sip * .2, -.3 + sip * .06, -PI / 2);
  if (tin) part(M.tin, -.3, .3, -.08);
}
// ---- rendering
function render() {
  glowLevels(); sceneLights();
  scene.fade = game.mode === 'card' ? .8 : 1;
  G.begin(cam, scene);
  // the cabin cutaway
  const c = game.cut, cutOn = c > .002;
  M.front.cut = cutOn ? 1 : 0; M.front.cutY = lerp(6, CABIN.floor + .62, sstep(0, 1, c)); M.door.cut = M.front.cut; M.door.cutY = M.front.cutY;
  M.roof.cut = c;
  M4.trs(M.door.model, W.door.x - CABIN.doorW / 2 + .02, CABIN.floor, CABIN.z + CABIN.hz, -game.door * 1.75);
  // props that move
  const list = [M.world, M.back, M.front, M.door, M.garden];
  if (c < .995) list.push(M.roof);
  if (st.tree) { const n = Math.min(SC.deco.marks.length, game.decoK || 0); M.deco.drawN = n ? SC.deco.marks[n - 1] : 0; if (st.treeT > 1.5) M.deco.drawN = M.deco.count; if (M.deco.drawN) list.push(M.deco); }
  if (st.fire) { const f = W.room.fire, s = sstep(0, .5, st.fireT) * (1 + Math.sin(game.t * 17) * .07 + Math.sin(game.t * 23) * .05); M4.trs(M.flames.model, f.x, CABIN.floor + .22, f.z + .18, Math.sin(game.t * 5) * .3, 0, 0, s); list.push(M.flames); }
  { const b = W.bellPost, a = st.bellT < 4 ? Math.sin(st.bellT * 8) * Math.exp(-st.bellT * 1.1) * .55 : 0; M4.trs(M.bell.model, b.x, groundAt(W, b.x, b.z) + 2.05, b.z, PI * .75, 0, a); list.push(M.bell); }
  { const R = game.robin; M4.trs(M.robin.model, R.x, R.y, R.z, R.yaw, 0, R.tilt || 0); list.push(M.robin); if (R.flap) { M4.trs(M.tmp, 0, 0, 0, 0, 0, Math.sin(game.t * 40) * .5); M4.mul(M.wings.model, M.robin.model, M.tmp); list.push(M.wings); } }
  { const rb = game.rabbit; M4.trs(M.rabbit.model, rb.x, rb.y + rb.dy, rb.z, rb.yaw, rb.nod || 0, 0); list.push(M.rabbit);
    if (rb.carrot > .01) { const bw = W.burrow; M4.trs(M.carrot.model, bw.x + .15, groundAt(W, bw.x + .15, bw.z + .15), bw.z + .15, PI * .3, 0, 0, rb.carrot); list.push(M.carrot); } }
  { const s = W.snowmanAt, y0 = groundAt(W, s.x, s.z) - .04, hs = [0, .42 * 2 * .9, .42 * 2 * .9 + .31 * 2 * .88];
    for (let k = 0; k < Math.min(3, st.snow); k++) { const age = k === st.snow - 1 ? st.snowT : 9, sc = age < .5 ? 1 + Math.sin(age / .5 * PI) * .15 - (1 - sstep(0, .25, age)) : 1; M4.trs(M.snow[k].model, s.x, y0 + hs[k], s.z, PI * .8, 0, 0, Math.max(.01, sc)); list.push(M.snow[k]); } }
  if (!st.box && !st.tree) { const s = W.spots.sled; M4.trs(M.box.model, s.x, groundAt(W, s.x, s.z) + .27, s.z, PI * .75 + .5); list.push(M.box); }
  // the hand-made ornaments: on the snow (turning gently) until found, on the tree once hung
  for (const k of ORN) {
    if (st.orn[k] === 0) { const o = ornWorldPos(k); M4.trs(M.ornW[k].model, o[0], o[1] + Math.sin(game.t * 2 + o[0]) * .03, o[2], game.t * .7, 0, 0, k === 'cane' ? 3 : 2.2); list.push(M.ornW[k]); }
    else if (st.orn[k] === 2) { const tr = W.room.tree, [a0, h] = ORN_SLOT[k], a = PI * .75 + a0, r = .72 * (1 - (h - .5) / 1.9 * .82) + .1, age = st.hangT < 2 ? sstep(0, .35, st.hangT) : 1;
      M4.trs(M.ornT[k].model, tr.x + Math.sin(a) * r, CABIN.floor + .55 + h, tr.z - Math.cos(a) * r, a + PI, 0, 0, Math.max(.01, age)); list.push(M.ornT[k]); }
  }
  // the kettle: on the hearth, over the fire, or (below) in your hand; the tin of seed on its crate
  if (st.kettle === 0 || st.kettle === 5) { const k = W.room.kettle; M4.trs(M.kettle.model, k.x, CABIN.floor + .06, k.z, .4); list.push(M.kettle); }
  else if (st.kettle >= 3) { const f = W.room.fire, j = st.kettle === 4 ? Math.sin(game.t * 40) * .02 : 0; M4.trs(M.kettle.model, f.x + j, CABIN.floor + .42, f.z + .05, .4); list.push(M.kettle); }
  if (st.seeds === 0) { M4.trs(M.tin.model, W.crate.x + .1, W.crate.y + .44, W.crate.z - .05, 0); list.push(M.tin); }
  game.birds.forEach((bd, i) => { if (!bd.on || !bd.vis) return; M4.trs(M.birds[i].model, bd.x, bd.y, bd.z, bd.yaw, bd.nod || 0, 0); list.push(M.birds[i]); if (bd.flap) { M4.trs(M.tmp, 0, 0, 0, 0, 0, Math.sin(game.t * 44 + i) * .6); M4.mul(M.birdWings[i].model, M.birds[i].model, M.tmp); list.push(M.birdWings[i]); } });
  heroMatrices();
  const hero = [M.body, M.head, M.pom, M.bootL, M.bootR, M.mitL, M.mitR, M.scarf];
  if (st.wood) hero.push(M.logs); if (st.box) hero.push(M.boxCarry);
  if (st.kettle === 1 || st.kettle === 2) hero.push(M.kettle); if (st.mug || (game.pose && game.pose.kind === 'chair' && st.sipping)) hero.push(M.mug); if (st.seeds === 1) hero.push(M.tin);
  for (const m of list) G.draw(m, 0, m === M.deco ? m.drawN : undefined);
  G.mark(true); for (const m of hero) G.draw(m, 0); G.mark(false);
  for (const m of list) G.draw(m, 1, m === M.deco ? m.drawN : undefined);
  for (const m of hero) G.draw(m, 1);
  G.endMain();
  G.decals(B.prints, B.prints.count, game.t, 45, [.36, .42, .7]);
  if (B.skate.count) G.decals(B.skate, B.skate.count, game.t, 60, [.86, .95, 1]);
  if (B.angel.count) G.decals(B.angel, B.angel.count, game.t, 1e6, [.5, .56, .82]);
  G.decals(B.blobs, blobsUpload(), game.t, 1e6, [.18, .2, .42]);
  if (game.mode !== 'card') G.silhouette([M.body, M.head, M.pom]);
  G.points(B.glow, B.glow.count, true, true);
  const n = partsUpload(); if (B.addFirst) G.points(B.parts, B.addFirst, false, false); if (n > B.addFirst) G.points(B.parts, n - B.addFirst, true, true, B.addFirst);
  game.snowClock += (1 / 60) * game.snowSpeed * (game.mode === 'pause' ? 0 : 1);
  G.snowfall(B.snow, game.snowClock, 1, DISC_R, 20);
  G.glass(B.glass, sstep(16, 28, cam.halfH));
}

// ---- HUD
function refreshHud(force) { game.hudKey = ''; if (force) updateHud(0); }
function updateHud(dt) {
  const inside = game.cut > .5, hint = storyHint(st, inRoom(pl.x, pl.z, -.2)), pick = game.pick;
  const carried = ORN.filter(k => st.orn[k] === 1).length;
  const key = hint + '|' + st.wood + st.box + carried + st.kettle + st.mug + st.seeds + '|' + momentsFound(st) + '|' + (pick ? pick.label : '') + '|' + game.mode;
  if (key !== game.hudKey) {
    game.hudKey = key;
    $('taskTxt').textContent = hint; $('iWood').classList.toggle('on', st.wood); $('iBox').classList.toggle('on', st.box);
    $('iOrn').classList.toggle('on', carried > 0); $('iOrnN').textContent = carried; $('iKettle').classList.toggle('on', st.kettle === 1 || st.kettle === 2);
    $('iMug').classList.toggle('on', st.mug); $('iTin').classList.toggle('on', st.seeds === 1);
    $('momN').textContent = momentsFound(st);
    const can = !!pick && (game.mode === 'play' || game.mode === 'free');
    $('prompt').classList.toggle('on', can); $('promptTxt').textContent = pick ? pick.label : '';
    $('b-act').classList.toggle('on', can); $('b-act').textContent = pick ? pick.label : '';
  }
  if (st.caption !== game.lastCaption) { game.lastCaption = st.caption; if (st.caption) $('caption').textContent = st.caption; }
  $('caption').classList.toggle('on', st.captionT > 0 && !!st.caption);
  if (game.toastT > 0) { game.toastT -= dt; if (game.toastT <= 0) $('toast').classList.remove('on'); }
}

// ---- stats() for the tests and every PR
const pct = (a, q) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(2); };
window.stats = () => ({
  mode: game.mode, intro: !!game.intro, t: +game.t.toFixed(2), audio: game.audio, music: Snd.on ? { song: +Snd.songMix.toFixed(2), base: Snd.musBase } : null, touch: IN.touch,
  player: { x: +pl.x.toFixed(2), y: +pl.y.toFixed(2), z: +pl.z.toFixed(2), heading: +pl.heading.toFixed(3), speed: +pl.speed.toFixed(2), surface: pl.surface, inside: pl.inside, odo: Math.round(pl.odo), steps: game.stepN, walk: +pl.walk.toFixed(2) },
  story: { visited: st.visited, wood: st.wood, box: st.box, fire: st.fire, tree: st.tree, lights: st.lights, snow: st.snow, moments: Object.assign({}, st.moments), found: momentsFound(st), acts: game.acts,
    orn: Object.assign({}, st.orn), hung: ornHung(st), lanterns: lantLit(st), kettle: st.kettle, mug: st.mug, cocoa: st.cocoa, seeds: st.seeds, skateD: +st.skateD.toFixed(1), ready: lightsReady(st) },
  pose: game.pose ? game.pose.kind : '', birds: game.birds.filter(b => b.on).length,
  hint: storyHint(st, inRoom(pl.x, pl.z, -.2)), pick: game.pick ? game.pick.label : '', caption: st.captionT > 0 ? st.caption : '',
  cut: +game.cut.toFixed(2), door: +game.door.toFixed(2), prints: Math.min(260, game.prints), particles: game.parts.length,
  payoff: game.payT >= 0 ? { t: +game.payT.toFixed(2), ended: game.ended } : null,
  cam: { x: +cam.tx.toFixed(2), z: +cam.tz.toFixed(2), halfH: +cam.halfH.toFixed(2), yaw: +cam.yaw.toFixed(3) },
  perf: { fps: +(1000 / (pct(game.frames, .5) || 16.7)).toFixed(1), frameMs: { p50: pct(game.frames, .5), p95: pct(game.frames, .95) }, cpuMs: { p50: pct(game.cpu, .5), p95: pct(game.cpu, .95) },
    drawCalls: G.calls, tris: Math.round(G.tris), lights: G.nLights, canvas: [G.w, G.h], dpr: +(window.devicePixelRatio || 1).toFixed(2), quality: G.quality },
});
