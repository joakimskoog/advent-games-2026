// =====================================================================================
//  The toy: the start card (the whole pond, a skater gliding about behind it), the frame loop,
//  the iso camera, the skater's animation, the marks the blades leave in the ice (scratches,
//  shavings, cracks), sprays and snow puffs, the reflection under the ice, the little HUD
//  (speed, trick names), and stats() for the tests. The folk and the birds live in 13_folk.js, the
//  dog and the sledders in 13b_village.js, the evening (favours, the tree lighting) in 13c_evening.js,
//  dev links in 14_dev_dev.js.
// =====================================================================================
const params = DEV ? new URLSearchParams(location.search) : new URLSearchParams('');
const $ = id => document.getElementById(id);
let W, SC, pl;
const game = { mode: 'card', t: 0, frames: [], cpu: [], scale: 1, toastT: 0, quality: [], paused: false, auto: null, started: false, audio: 'none',
  blades: [null, null], mk: [], fadeT: 0, prints: 0, tricks: 0, best: 0, top: 0, cracks: 0, shake: 0, moved: false };
const M = {}, B = {};
const cam = { tx: 0, ty: 0, tz: 0, yaw: 0, pitch: 38 * PI / 180, halfH: 20 };
const scene = {
  t: 0, fade: 1, warm: 0, bgTop: hex('#0b1230'), bgBot: hex('#1f2f63'), bgGlow: hex('#2c3f80'), haze: hex('#2d3c72'),
  ambSky: [.34, .4, .66], ambGround: [.22, .24, .42], moonDir: MOON_DIR, moonCol: [.33, .32, .4], outCol: hex('#1d1a33'), backCol: hex('#3a2622'), silCol: hex('#5a4a9a'),
  glow: new Float32Array(MAXG), shK: .5, shXf: [1 / SH.size, 1 / SH.size, -SH.x0 / SH.size, -SH.x0 / SH.size], outlinePx: 1.6, lights: [],
};
const MK = { n: 2048, x0: -25.5, size: 51 };   // the marks texture over the pond and the channel
const MIR = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * ICE.y, 0, 1]);   // reflect in the ice
const MIR_TINT = [.6, .7, .88];

// ---- boot
function boot() {
  W = buildWorld();
  G.init($('gl'));
  SC = buildScene(W); G.shadowTex(SC.shadow, SH.n); G.marksInit(MK.n, MK.x0, MK.size);
  folkInit(W); villageInit(W);
  const mk = fn => { const b = new Builder(); fn(b); return G.mesh(b.out()); }, inst = m => Object.assign({}, m, { model: M4.ident(new Float32Array(16)) });
  M.world = G.mesh(SC.world); M.ice = G.mesh(SC.ice); M.ice.outline = false; M.sea = G.mesh(SC.sea); M.sea.outline = false;
  M.worldMir = Object.assign({}, M.world, { model: MIR, tint: MIR_TINT, moonK: .8 });
  M.land = G.mesh(SC.land); M.land.outline = false; M.landMir = Object.assign({}, M.land, { model: MIR, tint: MIR_TINT, moonK: .8 });
  M.body = mk(buildHeroBody); M.head = mk(buildHeroHead); M.pom = mk(buildHeroPom);
  M.skateL = mk(buildSkate); M.skateR = inst(M.skateL); M.mitL = mk(buildMitten); M.mitR = inst(M.mitL); M.scarf = mk(buildScarfTail);
  M.hero = [M.body, M.head, M.pom, M.skateL, M.skateR, M.mitL, M.mitR, M.scarf];
  M.heroMir = M.hero.map(m => Object.assign({}, m, { model: new Float32Array(16), tint: MIR_TINT, moonK: .8 }));
  M.mug = mk(buildMug); M.mugMir = Object.assign({}, M.mug, { model: new Float32Array(16), tint: MIR_TINT, moonK: .8 });
  M.root = new Float32Array(16); M.tmp = new Float32Array(16);
  M.rig = { root: M.root, body: M.body.model, head: M.head.model, pom: M.pom.model, mitL: M.mitL.model, mitR: M.mitR.model, skL: M.skateL.model, skR: M.skateR.model, scarf: M.scarf.model };
  B.glow = G.buffer(SC.glow, [3, 4, 1, 1]); B.glowMir = G.buffer(SC.glowMir, [3, 4, 1, 1]); B.beamData = new Float32Array(BEAM.n * 2 * 9); B.beam = G.buffer(B.beamData, [3, 4, 1, 1], true);
  B.partData = new Float32Array(1200 * 9); B.parts = G.buffer(B.partData, [3, 4, 1, 1], true);
  B.printData = new Float32Array(200 * 6 * 5); B.prints = G.buffer(B.printData, [3, 1, 1], true); B.prints.count = 0;
  B.blobData = new Float32Array(64 * 24 * 5); B.blobs = G.buffer(B.blobData, [3, 1, 1], true);
  { const r = new RNG(3), d = new Float32Array(2900 * 3); for (let i = 0; i < d.length; i++) d[i] = r.next(); B.snow = G.buffer(d, [3]); }
  game.parts = [];
  evInit();
  newGame(true);
  IN.init();
  setupCard(); resize();
  addEventListener('resize', resize); if (window.visualViewport) visualViewport.addEventListener('resize', resize);
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, () => { Snd.unlock(); game.audio = Snd.ctx ? Snd.ctx.state : 'none'; }, true);
  $('resume').addEventListener('click', () => setPause(false));
  if (DEV) devSetup();
  if (game.mode === 'card' && evSkipCard()) start();   // "another evening": straight back on the ice
  requestAnimationFrame(frame);
}
function setupCard() {
  if (IN.touch) {
    document.body.classList.add('touch');
    $('ctl').innerHTML = 'Put your <b>thumb down on the left</b> and drag to skate<br><b>Hold</b> the big button and <b>let go</b> to jump';
    $('go').textContent = 'Tap to start';
  }
  const go = e => { if (e) e.stopPropagation(); if (game.mode === 'card') start(); };
  $('go').addEventListener('click', go); $('card').addEventListener('click', go);
  addEventListener('keydown', e => { if (game.mode === 'card' && (e.code === 'Enter' || e.code === 'Space')) { IN.keys.Space = false; start(); } });
}
function start() {
  Snd.unlock(); game.audio = Snd.ctx ? Snd.ctx.state : 'none';
  newGame(false);   // the demo skater's marks go: first ice
  $('card').classList.add('hide'); $('hud').classList.add('on'); document.body.classList.remove('nopad');
  game.mode = 'play'; IN.enabled = true; game.started = true; game.auto = DEV && params.get('demo') ? makeAuto() : null;
  Snd.musicStart(.42);
  evStart();
}
function newGame(demo) {
  pl = makeSkater(W, W.start.x, W.start.z, W.start.heading); Object.assign(pl, { k: 1, tall: 1, headK: 1, pomV: [0, 0], scarfOn: true });
  game.blades = [null, null]; game.parts.length = 0; game.tricks = 0; game.best = 0; game.top = 0; game.cracks = 0;
  B.prints.count = 0; game.prints = 0;
  G.clearMarks(); oldCracks();
  if (demo) game.auto = makeAuto();
  placeCamera(1, true);
}
function setPause(on) {
  if (on && game.mode === 'play') { game.mode = 'pause'; $('pause').classList.add('on'); IN.release(); if (Snd.ctx) Snd.musicVol(.15, .3); }
  else if (!on && game.mode === 'pause') { game.mode = 'play'; $('pause').classList.remove('on'); if (Snd.ctx) Snd.musicVol(.42, .3); }
}
function resize() {
  const w = window.visualViewport ? visualViewport.width : innerWidth, h = window.visualViewport ? visualViewport.height : innerHeight;
  G.resize(w, h);
}

// ---- the camera: the fixed iso angle, following you (a little ahead, a little wider when you're fast)
function viewHalfH(A, shortMin) {
  const a = G.aspect; let h = Math.sqrt(A / a) / 2;
  if (h * a * 2 < shortMin) h = shortMin / 2 / a;
  if (h * 2 < shortMin) h = shortMin / 2;
  return h;
}
function placeCamera(dt, snap) {
  let tx = pl.x + pl.vx * .4, tz = pl.z + pl.vz * .4, ty = pl.y + .5, hh = viewHalfH(180, 10.5) * (1 + .14 * sat(pl.speed / SK.max));
  const m = toM(tx, tz), visY = hh / Math.sin(cam.pitch), visX = hh * G.aspect, edge = DISC_R + 1.5;
  const lx = Math.max(0, edge - visX * .62), ly = Math.max(0, edge - visY * .58);
  const q = toW(clamp(m.mx, -lx, lx), clamp(m.my, -ly, ly)); tx = q.x; tz = q.z;
  ({ x: tx, z: tz, y: ty, hh } = evCamera({ x: tx, z: tz, y: ty, hh }));
  const k = snap ? 1 : 1 - Math.exp(-2.8 * dt);
  cam.tx += (tx - cam.tx) * k; cam.tz += (tz - cam.tz) * k; cam.ty += (ty - cam.ty) * k;
  cam.halfH += (hh - cam.halfH) * (snap ? 1 : 1 - Math.exp(-1.6 * dt));
  cam.yaw = damp(cam.yaw, 0, 2, dt);
}
function overviewCamera(t) { cam.tx = 0; cam.tz = 0; cam.ty = 0; cam.yaw = Math.sin(t * .08) * .45; cam.halfH = Math.max(DISC_R * .98, DISC_R * 1.2 / G.aspect); }   // (a little wider than the pond: the mountains round it, the fjord)

// ---- a skater who goes round by itself: behind the title card (and ?demo=1). Figure eights round two
// points either side of the middle, a push now and then, a jump now and then.
function makeAuto() { return { t: 0, lobe: 1, jumpT: 4 + Math.random() * 3, hold: 0, glideT: 0 }; }
function autoInput(a, dt) {
  a.t += dt;
  const ctr = toW(a.lobe * 5.6, -6.6), R = 3.6, dx = pl.x - ctr.x, dz = pl.z - ctr.z, d = Math.hypot(dx, dz) || 1;
  // round the lobe's centre (one way round on one, the other way on the other), pulled back onto the circle
  const dir = a.lobe, k = clamp((R - d) * .45, -2.5, 2.5), tx = -dz / d * dir + dx / d * k, tz = dx / d * dir + dz / d * k;
  if (a.t > 3.5 && toM(pl.x, pl.z).mx * a.lobe < 1.8) { a.lobe = -a.lobe; a.t = 0; }   // through the middle: over to the other lobe
  let [sx, sy] = worldToStick(tx, tz); const l = Math.hypot(sx, sy) || 1; sx /= l; sy /= l;
  a.glideT -= dt; if (a.glideT < -2.4) a.glideT = .5 + Math.random() * .6;   // let go now and then, and glide
  const go = !(a.glideT > 0 && pl.speed > 3);
  a.jumpT -= dt; let jump = false;
  if (a.jumpT < 0 && pl.surface === 'ice' && pl.speed > 3.5) { a.hold += dt; jump = a.hold < .2 + (a.lobe > 0 ? .32 : .05); if (!jump) { a.jumpT = 5 + Math.random() * 4; a.hold = 0; } }
  return { sx: go ? sx : 0, sy: go ? sy : 0, jump };
}

// ---- the frame loop
let lastNow = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const t0 = performance.now(), rawDt = (now - lastNow) / 1000; lastNow = now;
  const dt = clamp(rawDt, 0, .05) * game.scale;
  if (game.mode !== 'card' && rawDt > 0) { game.frames.push(rawDt * 1000); if (game.frames.length > 240) game.frames.shift(); }
  if (IN.takePause()) setPause(game.mode !== 'pause');
  if (IN.takeEsc()) setPause(game.mode !== 'pause');
  if (game.mode === 'pause') { render(); return; }
  game.t += dt; scene.t = game.t;
  let inp = { sx: 0, sy: 0, jump: false };
  if (game.mode === 'card' || game.auto) inp = autoInput(game.auto || (game.auto = makeAuto()), dt);
  else { inp = IN.read(); if (inp.sx || inp.sy) { $('stickHint').classList.add('gone'); if (!game.moved) { game.moved = true; setTimeout(() => $('hint').classList.add('gone'), 9000); } } }
  if (game.drive) inp = game.drive(dt, inp);   // dev: a scripted skater
  // with the puck on your skates, the jump button shoots instead (until you let go of it)
  if (inp.jump && !game.jumpWas && F.puck.owner === PLS && playerShoot()) game.eatJump = true;
  game.jumpWas = inp.jump; if (game.eatJump) { if (inp.jump) inp = Object.assign({}, inp, { jump: false }); else game.eatJump = false; }
  if (IN.takeFresh()) freshIce();
  game.talk = IN.takeTalk();   // E: used by whoever's asking for a hand first (13c_evening.js), then by the sled (13b_village.js)
  if (PS.st === 'ride') sledRide(dt, inp); else skaterUpdate(pl, W, inp, dt);
  for (const e of pl.events) { onEvent(e); evEvent(e); }
  folkUpdate(dt); villageStep(dt); evUpdate(dt);
  if (game.talk) { const a = sledAction(); if (a) sledDo(a.act); game.talk = false; }
  bladeMarks(pl, game.blades, 1);
  game.fadeT += dt; if (game.fadeT > 1.5) { game.fadeT = 0; G.fadeMarks(1 / 255); }
  flushMarks();
  if (game.mode === 'card' || game.over) overviewCamera(game.over ? 0 : game.t); else placeCamera(dt, false);
  if (game.shoot) game.shoot(dt);   // dev: a scripted camera (the trailer)
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 2.5);
  partsStep(dt);
  render();
  if (game.mode !== 'card') updateHud(dt);
  const sled = PS.st === 'ride';
  Snd.tick(dt, { glide: pl.surface === 'ice' && !pl.air ? sat(pl.speed / SK.max) * (sled ? .6 : 1) : 0, sled: sled && pl.surface !== 'ice' ? sat(pl.speed / 5) : 0, carve: pl.carve, stop: pl.stop ? sat(pl.speed / 4) : 0, fire: sat(1 - Math.hypot(pl.x - W.fire.x, pl.z - W.fire.z) / 9), chat: sat(1.15 - Math.hypot(pl.x - W.fire.x, pl.z - W.fire.z) / 13) * (EV.phase === 'lit' ? .3 : 1) });
  if (Snd.ctx) game.audio = Snd.ctx.state;
  adaptQuality(rawDt);
  if (DEV) devFrame(dt);
  game.cpu.push(performance.now() - t0); if (game.cpu.length > 240) game.cpu.shift();
}
function adaptQuality(rawDt) {
  if (game.mode === 'card' || game.mode === 'pause' || rawDt <= 0 || rawDt > .2) return;
  game.quality.push(rawDt * 1000); if (game.quality.length < 120) return;
  const med = game.quality.slice().sort((a, b) => a - b)[60]; game.quality.length = 0;
  if (med > 19.5 && G.quality > .6) { G.quality = +(G.quality - .15).toFixed(2); resize(); }
}
function freshIce() { G.clearMarks(); oldCracks(); Snd.fresh(); toast('Fresh ice'); game.blades = [null, null]; game.cracks = 0;
  for (let k = 0; k < 40; k++) { const a = Math.random() * TAU, r = Math.random() * ICE.r; spawn({ x: Math.cos(a) * r, y: ICE.y + .1, z: Math.sin(a) * r, vx: 0, vy: .4, vz: 0, life: .8, size: .14, col: [1, .95, .8, 1], add: true, drag: 2 }); } }

// ---- what the skater did: sounds, sprays, marks, trick names
function onEvent(e) {
  const k = sat(pl.speed / SK.max);
  switch (e.type) {
    case 'stroke': Snd.stroke(.5 + .5 * k, e.side); break;
    case 'stopStart': Snd.stopStart(sat(e.speed / 4)); break;
    case 'jump': Snd.jump(e.charge); markDisc(e.x, e.z, .07, [0, .35, 0]); spray(e.x, e.z, 6, .8); break;
    case 'land': {
      const pw = sat((e.power - 2) / 4);
      Snd.land(pw, e.clean);
      if (!e.clean) { snowPuff(e.x, e.z, 16); break; }
      markDisc(e.x, e.z, .18 + .14 * pw, [.15, .5 + .3 * pw, 0]);
      const vx = pl.vx / (pl.speed || 1), vz = pl.vz / (pl.speed || 1); markSeg(e.x, e.z, e.x + vx * .5, e.z + vz * .5, .03, [.6, .2, 0]);
      spray(e.x, e.z, 10 + 14 * pw, 1.2 + pw);
      if (e.spins >= 1) folkCheer(e.x, e.z, e.spins);
      if (e.spins >= 1) { Snd.trick(e.spins); game.tricks++; game.best = Math.max(game.best, e.spins); toast(TRICK[e.spins] + '!', e.spins % 1 ? 'skating backwards' : ''); }
      else if (e.spins === .5) toast('Half turn', 'skating backwards');
      if (e.spins >= 1.5 && pw > .75) { crackStar(e.x, e.z, .7 + .3 * pw); Snd.crack(pw); game.shake = .6; game.cracks++; }
      break;
    }
    case 'bump': Snd.bump(sat(e.speed / 4)); snowPuff(pl.x, pl.z, 10); break;
    case 'flump': snowPuff(e.x, e.z, 18); break;
    case 'plough': if (Math.random() < .5) { snowPuff(pl.x, pl.z, 2); if (Math.random() < .15) Snd.plough(sat(e.speed / 5)); } break;
    case 'step': Snd.step(); addPrint(e.x, e.z, e.heading, .25); break;
  }
}

// ---- the marks: collected over the frame, drawn into the ice's texture at the end of it
function markSeg(x0, z0, x1, z1, w, col) {
  const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); if (l < 1e-4) return;
  const nx = -dz / l * w, nz = dx / l * w, ex = dx / l * w * .5, ez = dz / l * w * .5, d = game.mk;   // a little past each end, so strokes join
  const a = [x0 - ex + nx, z0 - ez + nz, 1], b = [x0 - ex - nx, z0 - ez - nz, -1], c = [x1 + ex - nx, z1 + ez - nz, -1], e = [x1 + ex + nx, z1 + ez + nz, 1];
  for (const v of [a, b, c, a, c, e]) d.push(v[0], v[1], v[2], col[0], col[1], col[2]);
}
function markDisc(x, z, r, col, n = 12) {
  const d = game.mk;
  for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU;
    d.push(x, z, 0, col[0], col[1], col[2], x + Math.cos(a0) * r, z + Math.sin(a0) * r, 1, col[0], col[1], col[2], x + Math.cos(a1) * r, z + Math.sin(a1) * r, 1, col[0], col[1], col[2]); }
}
function flushMarks() {
  const d = game.mk; if (!d.length) return;
  if (!B.mkArr || B.mkArr.length < d.length) B.mkArr = new Float32Array(Math.max(d.length, 6 * 1024));
  B.mkArr.set(d); G.marks(B.mkArr, d.length / 6); d.length = 0;
}
// each blade on the ice draws a line from where it was; harder on a push, a carve or a stop (the folk's a little lighter)
function bladeMarks(p, blades, K) {
  const h = p.heading, k = p.k || 1, rx = Math.cos(h) * k, rz = Math.sin(h) * k, bx = -Math.sin(h) * k, bz = Math.cos(h) * k;
  const pushSide = Math.floor(p.stroke) ? 1 : -1, u = p.stroke % 1;
  p.legs.forEach((g, i) => {
    const x = p.x + rx * g.x + bx * g.z, z = p.z + rz * g.x + bz * g.z, L = blades[i];
    if (!g.on || p.speed < .15 && !p.stop || p.fall > .3) { blades[i] = g.on ? { x, z } : null; return; }
    if (!L) { blades[i] = { x, z }; return; }
    const d = Math.hypot(x - L.x, z - L.z); if (d < .03) return;
    if (d > 1.2) { blades[i] = { x, z }; return; }   // jumped (a dev teleport): don't draw across
    const side = i ? 1 : -1, push = side === pushSide && u < .72 ? p.pushing * Math.sin(u / .72 * PI) : 0;
    if (p.stop) {
      const q = sat(p.speed / 4);
      markSeg(L.x, L.z, x, z, .05 + .05 * q, [.35 * K, (.22 + .25 * q) * K, 0]);
      if (Math.random() < .5) spray(x, z, 2 + 3 * q, .6 + q, true, p);
    } else markSeg(L.x, L.z, x, z, .015 + .006 * push, [(.24 + .34 * push + .25 * p.carve) * K, (.03 * push + .06 * p.carve) * K, 0]);
    blades[i] = { x, z };
  });
}
// cracks: jagged lines from a point (dark in the ice), with a faint white bruise
function crackStar(x, z, k) {
  const n = 5 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    let a = i / n * TAU + Math.random() * .6, px = x, pz = z; const len = (.6 + Math.random() * 1.6) * k, steps = 4 + Math.floor(Math.random() * 4);
    for (let s = 0; s < steps; s++) {
      a += (Math.random() - .5) * .9; const l = len / steps, qx = px + Math.cos(a) * l, qz = pz + Math.sin(a) * l;
      if (!onIce(qx, qz)) break;
      markSeg(px, pz, qx, qz, .012 * (1 - s / steps * .5), [0, 0, .9]); markSeg(px, pz, qx, qz, .05, [.1, 0, 0]);
      if (Math.random() < .3) { const b = a + (Math.random() < .5 ? 1 : -1) * (.6 + Math.random() * .6); markSeg(qx, qz, qx + Math.cos(b) * l * .6, qz + Math.sin(b) * l * .6, .009, [0, 0, .75]); }
      px = qx; pz = qz;
    }
  }
  markDisc(x, z, .22, [.4, .3, .4]);
}
// a few old cracks run through the ice from the start (and stay when the ice is made fresh)
function oldCracks() {
  const rng = new RNG(1515);
  for (let i = 0; i < 6; i++) {
    let a = rng.next() * TAU, r = rng.next() * ICE.r * .7, px = Math.cos(a) * r, pz = Math.sin(a) * r, h = rng.next() * TAU;
    for (let s = 0; s < 14; s++) {
      h += (rng.next() - .5) * .7; const qx = px + Math.cos(h) * .55, qz = pz + Math.sin(h) * .55; if (!onIce(qx, qz)) break;
      markSeg(px, pz, qx, qz, .011, [0, 0, .42]); if (rng.next() < .25) { const b = h + (rng.next() < .5 ? 1 : -1) * 1.1; markSeg(qx, qz, qx + Math.cos(b) * .4, qz + Math.sin(b) * .4, .008, [0, 0, .32]); }
      px = qx; pz = qz;
    }
  }
  flushMarks();
}

// ---- particles: ice sprays, snow puffs, sparkles
function spawn(o) { if (game.parts.length < 1150) game.parts.push(Object.assign({ age: 0, grav: 0, drag: 1.5, grow: 0, add: false }, o)); }
// ice shavings thrown off the blades: forward with your momentum and out to the side you skid toward
function spray(x, z, n, v, side, p = pl) {
  const s = p.speed || 1, ux = p.vx / s, uz = p.vz / s;
  for (let k = 0; k < n; k++) {
    const a = Math.random() * TAU, r = Math.random() * v;
    spawn({ x, y: ICE.y + .05, z, vx: Math.cos(a) * r + (side ? ux * v * 1.2 : 0), vy: .6 + Math.random() * 1.4 * v, vz: Math.sin(a) * r + (side ? uz * v * 1.2 : 0), life: .4 + Math.random() * .3, size: .045 + Math.random() * .05, col: [.93, .97, 1, .95], grav: 6, drag: 2.2 });
  }
}
function snowPuff(x, z, n) { for (let k = 0; k < n; k++) spawn({ x: x + (Math.random() - .5) * .4, y: groundAt(W, x, z) + .1, z: z + (Math.random() - .5) * .4, vx: (Math.random() - .5) * 1.6, vy: .8 + Math.random() * 1.2, vz: (Math.random() - .5) * 1.6, life: .6, size: .1, col: [.95, .97, 1, .9], grav: 4.5 }); }
function partsStep(dt) {
  // your breath in the cold, puffing faster when you work
  game.breathT = (game.breathT || 1) - dt * (1 + pl.pushing);
  if (game.breathT < 0) { game.breathT = 2.2 + Math.random(); const h = pl.heading; for (let k = 0; k < 3; k++) spawn({ x: pl.x + Math.sin(h) * .28, y: pl.y + pl.h + .95, z: pl.z - Math.cos(h) * .28, vx: Math.sin(h) * .3 + pl.vx * .8, vy: .15, vz: -Math.cos(h) * .3 + pl.vz * .8, life: 1.1, size: .09, grow: .14, col: [.95, .97, 1, .55], drag: 2 }); }
  // smoke from the chimneys, sparks from the fire (only where you can see them)
  game.smokeT = (game.smokeT || 0) - dt;
  if (game.smokeT < 0) { game.smokeT = .3;
    for (const c of SC.chimneys) if (folkVisible(c[0], c[2], 4)) spawn({ x: c[0] + (Math.random() - .5) * .1, y: c[1], z: c[2], vx: .25 + Math.random() * .1, vy: .45 + Math.random() * .15, vz: .1, life: 3.2, size: .22, grow: .3, col: [.62, .64, .78, .4], drag: .4 }); }
  if (folkVisible(W.fire.x, W.fire.z) && Math.random() < dt * 9) spawn({ x: W.fire.x + (Math.random() - .5) * .25, y: W.fire.y + .35, z: W.fire.z + (Math.random() - .5) * .25, vx: (Math.random() - .5) * .4, vy: 1.1 + Math.random() * 1.2, vz: (Math.random() - .5) * .4, life: .7 + Math.random() * .6, size: .06, col: [1, .62, .25, 1], add: true, drag: 1 });
  const P = game.parts;
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.age += dt; if (p.age >= p.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
    const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt;
    if (p.grav > 0 && p.y < ICE.y + .02 && onIce(p.x, p.z)) { p.y = ICE.y + .02; p.vy = 0; p.vx *= .5; p.vz *= .5; }
  }
}
function partsUpload() {
  const P = game.parts, d = B.partData; let n = 0;
  for (const add of [false, true]) { if (add) B.addFirst = n; for (const p of P) { if (p.add !== add) continue; const f = 1 - p.age / p.life, o = n * 9; d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = p.col[0]; d[o + 4] = p.col[1]; d[o + 5] = p.col[2]; d[o + 6] = p.col[3] * (add ? f : Math.min(1, f * 2)); d[o + 7] = p.size; d[o + 8] = 0; n++; } }
  G.update(B.parts, d, n * 9); return n;
}
function addPrint(x, z, h, a) {
  const i = game.prints % 200, c = Math.cos(h), s = Math.sin(h), y = groundAt(W, x, z) + .015, L = .16, Wd = .05;
  const P = (u, v) => [x + c * u - s * -v, y, z + s * u + c * -v];
  const q = [P(-Wd, -L), P(Wd, -L), P(Wd, L), P(-Wd, L)], d = [];
  for (const j of [0, 1, 2, 0, 2, 3]) d.push(q[j][0], q[j][1], q[j][2], game.t, a);
  B.printData.set(d, i * 30);
  const gl = G.gl; gl.bindBuffer(gl.ARRAY_BUFFER, B.prints.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, i * 30 * 4, new Float32Array(d));
  game.prints++; B.prints.count = Math.min(200, game.prints) * 6;
}
function blobsUpload() {
  const d = B.blobData; let n = 0;
  const add = (x, z, y, r, a) => {
    if (n + 24 > d.length / 5) return; y += .02;
    for (let k = 0; k < 8; k++) { const a0 = k / 8 * TAU, a1 = (k + 1) / 8 * TAU; for (const [px, pz, al] of [[x, z, a], [x + Math.cos(a1) * r, z + Math.sin(a1) * r, 0], [x + Math.cos(a0) * r, z + Math.sin(a0) * r, 0]]) { const o = n * 5; d[o] = px; d[o + 1] = y; d[o + 2] = pz; d[o + 3] = game.t - 1; d[o + 4] = al; n++; } }
  };
  add(pl.x, pl.z, pl.surface === 'ice' ? ICE.y : groundAt(W, pl.x, pl.z), .42 * (1 - sat(pl.h / 1.2) * .45), .4 * (1 - sat(pl.h / 1.2) * .5));
  folkBlobs(add);
  G.update(B.blobs, d, n * 5); return n;
}
function toast(a, b, dur = 1.8) { $('toast').innerHTML = a + (b ? `<small>${b}</small>` : ''); $('toast').classList.add('on'); game.toastT = dur; }

// ---- the skater's matrices (posed by poseSkater in 13_folk.js), and the same again under the ice
function heroMatrices() { poseSkater(pl, M.rig, game.t); for (let i = 0; i < M.hero.length; i++) M4.mul(M.heroMir[i].model, MIR, M.hero[i].model); if (EV.cocoa.carry) mugMatrix(); }

// ---- rendering: the world, the skater, outlines; under the ice: deep water and the reflection; then the ice
function render() {
  glowLevels(); sceneLights(); evScene();
  scene.fade = game.mode === 'card' ? .8 : 1;
  const sh = game.shake, ox = cam.tx, oz = cam.tz; if (sh > 0) { cam.tx += (Math.random() - .5) * .12 * sh; cam.tz += (Math.random() - .5) * .12 * sh; }
  G.begin(cam, scene);
  heroMatrices(); folkRender(game.t);
  G.draw(M.world, 0); G.draw(M.land, 0); G.draw(Crowd.mesh, 0);
  const mug = EV.cocoa.carry;
  G.mark(true); for (const m of M.hero) G.draw(m, 0); if (mug) G.draw(M.mug, 0); G.mark(false);
  G.draw(M.world, 1); G.draw(Crowd.mesh, 1); for (const m of M.hero) G.draw(m, 1); if (mug) G.draw(M.mug, 1);
  G.endMain();
  G.ice(M.ice, false); G.ice(M.sea, false);
  G.mirror(true, ICE.y); G.draw(M.worldMir, 0); G.draw(M.landMir, 0); G.draw(Crowd.mir, 0); for (const m of M.heroMir) G.draw(m, 0); if (mug) G.draw(M.mugMir, 0); G.mirror(false); G.endMain();
  G.points(B.glowMir, B.glowMir.count, true, true);
  G.ice(M.sea, true); G.ice(M.ice, true);
  G.decals(B.prints, B.prints.count, game.t, 40, [.36, .42, .7]);
  G.decals(B.blobs, blobsUpload(), game.t, 1e6, [.14, .18, .4]);
  if (game.mode !== 'card') G.silhouette([M.body, M.head, M.pom]);
  G.points(B.glow, B.glow.count, true, true);
  G.points(B.beam, BEAM.n * 2, true, true);
  G.points(B.guide, guideUpload(), true, true);
  const n = partsUpload(); if (B.addFirst) G.points(B.parts, B.addFirst, false, false); if (n > B.addFirst) G.points(B.parts, n - B.addFirst, true, true, B.addFirst);
  game.snowClock = (game.snowClock || 0) + (1 / 60) * (game.mode === 'pause' ? 0 : 1);
  G.snowfall(B.snow, game.snowClock, .8, 62, 18);
  cam.tx = ox; cam.tz = oz;
  bubblesPlace(game.mode === 'pause' ? 0 : 1 / 60);
}
function glowLevels() {
  const g = scene.glow, t = game.t; g.fill(0); g[GRP.on] = 1; g[GRP.ground] = 0;
  for (let i = 0; i < W.lanterns.length; i++) g[GRP.lant + i] = .84 + .16 * Math.sin(t * 9 + i * 2) * Math.sin(t * 5.3 + i);
  g[GRP.win] = .88 + .04 * Math.sin(t * 1.3); g[GRP.star] = .9 + .1 * Math.sin(t * 2.1);
  evGlow(g, t);   // the tree's lights (as many bands as you've lit), its star, the snow lantern
  beamUpdate(g, t);
  g[GRP.fire] = .78 + .14 * Math.sin(t * 13) * Math.sin(t * 7.7 + 1) + .08 * Math.sin(t * 23);
}
// the lighthouse: two beams turning slowly, each a line of soft glows fading out along it, a pool of light sweeping
// over the ice and the sea under each; the lamp flares when a beam swings toward you
const BEAM = { n: 30, period: 14, len: 19 };
function beamUpdate(g, t) {
  const L = SC.lamp, d = B.beamData, az = PI * .75 + cam.yaw, ex = Math.sin(az), ez = -Math.cos(az); let flare = 0;
  for (let k = 0; k < 2; k++) {
    const a = t / BEAM.period * TAU + k * PI, dx = Math.cos(a), dz = Math.sin(a); flare = Math.max(flare, Math.pow(Math.max(0, dx * ex + dz * ez), 8));
    for (let i = 0; i < BEAM.n; i++) {
      const f = (i + .5) / BEAM.n, r = .5 + f * BEAM.len, o = (k * BEAM.n + i) * 9;
      d[o] = L[0] + dx * r; d[o + 1] = L[1] - f * 1.2; d[o + 2] = L[2] + dz * r;
      d[o + 3] = 1; d[o + 4] = .9; d[o + 5] = .66; d[o + 6] = .2 * Math.pow(1 - f, 1.4) + .02; d[o + 7] = .7 + f * 4.2; d[o + 8] = GRP.on;
    }
    const pool = SC.beams[k].p; pool[0] = L[0] + dx * 9; pool[1] = SEA_Y + 2.6; pool[2] = L[2] + dz * 9;
  }
  G.update(B.beam, d, d.length);
  g[GRP.beacon] = .8 + .2 * flare;
}
// the warm lights nearest the middle of the view (the far ones fade out before they're dropped)
function sceneLights() {
  const L = scene.lights, card = game.mode === 'card'; L.length = 0;
  const night = 1 + .4 * EV.night;   // the lights count for more as the night deepens
  for (const l of SC.lights) { const d = l.keep && card ? 0 : Math.hypot(l.p[0] - cam.tx, l.p[2] - cam.tz), f = card ? 1 : 1 - sstep(cam.halfH * 1.6, cam.halfH * 2.4, d); if (f > 0) L.push({ p: l.p, c: l.c, r: l.r, k: scene.glow[l.g] * l.k * f * night, d }); }
  if (L.length > MAXL) { L.sort((a, b) => a.d - b.d); L.length = MAXL; }
}

// ---- HUD: your speed (and the best jump so far), trick names
function updateHud(dt) {
  const kmh = Math.round(pl.speed * 3.6); game.top = Math.max(game.top, kmh);
  const txt = `${kmh} km/h` + (game.best ? ` · best ${TRICK[game.best].toLowerCase()}` : '');
  if (txt !== game.hudTxt) { game.hudTxt = txt; $('speed').textContent = txt; }
  if (game.toastT > 0) { game.toastT -= dt; if (game.toastT <= 0) $('toast').classList.remove('on'); }
  evHud(dt); sledHud();
}

// ---- stats() for the tests
const pct = (a, q) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(2); };
window.stats = () => ({
  mode: game.mode, t: +game.t.toFixed(2), audio: game.audio, touch: IN.touch,
  skater: { x: +pl.x.toFixed(2), z: +pl.z.toFixed(2), speed: +pl.speed.toFixed(2), heading: +pl.heading.toFixed(3), surface: pl.surface, air: pl.air, stop: pl.stop, back: pl.back, charge: +pl.charge.toFixed(2), odo: Math.round(pl.odo) },
  tricks: game.tricks, best: game.best, cracks: game.cracks, top: game.top, particles: game.parts.length, goals: game.goals || 0, scared: game.scared || 0,
  folk: { skaters: F.skaters.map(s => ({ role: s.role, x: +s.p.x.toFixed(1), z: +s.p.z.toFixed(1), v: +s.p.speed.toFixed(1), surf: s.p.surface, fall: s.fallT > 0 })), score: F.score.slice(), puck: { x: +F.puck.x.toFixed(1), z: +F.puck.z.toFixed(1), owner: F.puck.owner ? F.puck.owner.id : null },
    birds: F.birds.reduce((a, b) => (a[b.st] = (a[b.st] || 0) + 1, a), {}), verts: Crowd.n / VSTRIDE, dog: { st: V.dog.st, x: +V.dog.x.toFixed(1), z: +V.dog.z.toFixed(1) }, sleds: V.sledders.map(k => k.st + ' ' + k.s.toFixed(1)), mySled: { st: PS.st, x: +PS.x.toFixed(1), z: +PS.z.toFixed(1) } },
  ev: { phase: EV.phase, t: +EV.t.toFixed(1), lit: EV.lit, favs: Object.fromEntries(EV.favs.map(f => [f.id, f.st])), cocoa: EV.cocoa.carry ? +EV.cocoa.level.toFixed(2) : null, star: +EV.star.toFixed(2) },
  cam: { x: +cam.tx.toFixed(2), z: +cam.tz.toFixed(2), halfH: +cam.halfH.toFixed(2) },
  perf: { fps: +(1000 / (pct(game.frames, .5) || 16.7)).toFixed(1), frameMs: { p50: pct(game.frames, .5), p95: pct(game.frames, .95) }, cpuMs: { p50: pct(game.cpu, .5), p95: pct(game.cpu, .95) },
    drawCalls: G.calls, tris: Math.round(G.tris), lights: G.nLights, canvas: [G.w, G.h], dpr: +(window.devicePixelRatio || 1).toFixed(2), quality: G.quality },
});
