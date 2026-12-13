// =====================================================================================
//  The game: start card, the frame loop, the chase camera, pickups (the envelope flies into
//  the roof rack), the payoff at the workshop, the HUD, rendering, stats() for tests and PRs,
//  and dev links (dev.html only; the release build ignores every query parameter).
// =====================================================================================
const params = DEV ? new URLSearchParams(location.search) : new URLSearchParams('');
const $ = id => document.getElementById(id);
let W, SC, van, run, tracks, parts, bot = null;
const game = { mode: 'card', t: 0, frames: [], cpu: [], toastT: 0, toastTxt: '', shake: 0, pay: null, free: false, scale: 1, flights: [], bundles: 0, kids: [], hits: 0, lands: 0, collects: 0, tooFast: 0, resets: 0, lastAct: '', cull: 190, started: false, audio: 'none', sparks: [], drifts: 0, broken: 0, fallen: [], popT: 0 };
const M = {}, B = {};                         // meshes and buffers
const cam = { x: 0, y: 5, z: 0, tx: 0, ty: 0, tz: -10, fov: 64, fovH: 74, roll: 0, yaw: 0, shake: 0, bump: 0, fixed: null };
const FOG_COL = hex('#1f2d5c'), SKY_COL = hex('#060a1e');
const scene = {
  t: 0, fog: FOG_COL, skyTop: SKY_COL, fogD: .0118, ambSky: [.34, .4, .62], ambGround: [.14, .16, .28], moonCol: [.36, .42, .62], moonDir: (() => { const v = [.18, -.48, .86], l = Math.hypot(...v); return v.map(c => c / l); })(),
  headP: [0, 0, 0], headD: [0, 0, -1], headC: [1.4, 1.3, 1.08], affine: 0, fade: 1, snap: 1, aurora: 0, grp: new Float32Array(MAXG), lights: [],
};
const PAY = { fly: [.25, 1.35], windows: [1.6, 3.4], bands: [3.5, .42], star: 7.0, aurora: [7.0, 10], end: 10.5 };

// ---- boot
function boot() {
  W = buildWorld();
  G.init($('gl')); G.atlas(makeAtlas());
  SC = buildScene(W);
  const mk = fn => { const b = new Builder(); const r = fn(b); return [G.mesh(b.out()), r]; };
  [M.van] = mk(buildVan); [M.wheel] = mk(buildWheel); let ranges; [M.bundles, ranges] = mk(buildBundles); M.bundleRanges = ranges;
  [M.env] = mk(buildEnvelope); [M.santa] = mk(buildSanta); [M.santaArm] = mk(buildSantaArm); [M.snowman] = mk(buildSnowman); [M.pine] = mk(b => buildPine(b, 0, 0, 0, 1, .3)); [M.lampPost] = mk(b => buildLamp(b, 0, 0, 0, 0));
  M.workshop = G.mesh(SC.workshop); M.workshop.fogK = .32; M.tree = G.mesh(SC.tree); M.tree.fogK = .32; M.peaks = G.mesh(SC.peaks); M.peaks.fogK = .2;
  for (const p of W.pickups) { const [body] = mk(b => buildKid(b, p.col)), [arm] = mk(b => buildKidArm(b, p.col)); game.kids.push({ p, body, arm, wave: 0, out: 0, y: heightAt(W, p.kidAt.x, p.kidAt.z) }); }
  // glows: static, workshop windows, tree bulbs by band, the star; dynamic (lamps of the van, beacon)
  B.glow = G.buffer(SC.glow, [3, 4, 1]); SC.glow0 = SC.glow.slice();
  { const g = [], ws = W.workshop; for (const row of [3.2, 6.9]) for (let k = 0; k < 12; k++) { const x = -17 + 1.6 + k * 2.85; if ((Math.abs(x) < 3.8 && row < 5) || (Math.abs(x) < 6 && row > 5)) continue; g.push(ws.x - x, ws.y + row, ws.door + .6, 1, .72, .38, .8, 3.2); }
    g.push(ws.x, ws.y + 3.4, ws.door + 1, 1, .75, .4, 1, 7); for (let k = -4; k <= 4; k++) g.push(ws.x - k * 1.15, ws.y + 7.55, ws.door + .8, 1, .85, .4, .8, 1.4);
    B.wglow = G.buffer(new Float32Array(g), [3, 4, 1]); B.wglow.fogK = .32; }
  { const bulbs = SC.treeInfo.bulbs.slice().sort((a, b) => a.band - b.band), g = []; B.bandRange = [];
    for (let k = 0; k < BANDS; k++) { const s = g.length / 8; for (const b of bulbs) if (b.band === k) g.push(b.x, b.y, b.z, ...b.col, 1, 1.5); B.bandRange.push([s, g.length / 8 - s]); }
    const st = SC.treeInfo.star; g.push(st[0], st[1], st[2], 1, .9, .5, 1, 9); B.starAt = g.length / 8 - 1;
    B.tglow = G.buffer(new Float32Array(g), [3, 4, 1]); B.tglow.fogK = .32; }
  B.dglow = G.buffer(new Float32Array(120 * 8), [3, 4, 1], true); B.dglowData = new Float32Array(120 * 8);
  // additive meshes: the beacon, a ring per goal, the headlight beams
  B.beacon = G.buffer(beaconMesh(), [3, 4]); B.beacon.model = new Float32Array(16);
  B.rings = W.pickups.map(p => G.buffer(ringMesh(p.zone.x, p.zone.z, p.zone.r), [3, 4]));
  B.rings.push(G.buffer(ringMesh(W.workshop.zone[0], W.workshop.zone[1], W.workshop.zone[2]), [3, 4]));
  B.beams = G.buffer(beamMesh(), [3, 4]);
  // decals, particles, snowfall
  tracks = makeTracks(); B.tracks = G.buffer(tracks.data, [3, 1, 1], true);
  B.shadowData = new Float32Array(30 * 5); B.shadow = G.buffer(B.shadowData, [3, 1, 1], true);
  parts = makeParts(); B.parts = G.buffer(parts.out, [3, 4, 1], true);
  { const r = new RNG(3), d = new Float32Array(1400 * 3); for (let i = 0; i < d.length; i++) d[i] = r.next(); B.snow = G.buffer(d, [3]); }
  // the van's matrices
  M.vanModel = new Float32Array(16); M.tmp = new Float32Array(16); M.held = new Float32Array(16); M.wheelM = [0, 1, 2, 3].map(() => new Float32Array(16));
  game.santaArm = [new Float32Array(16), new Float32Array(16)]; game.kidArmM = new Float32Array(16);
  newGame();
  IN.init();
  setupCard(); resize();
  addEventListener('resize', resize); if (window.visualViewport) visualViewport.addEventListener('resize', resize);
  // sound starts from a released tap or a key (iPhone Safari needs the tap); caught before any button can stop it
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, () => { Snd.unlock(); game.audio = Snd.ctx ? Snd.ctx.state : 'none'; }, true);
  $('again').addEventListener('click', () => { newGame(); start(); });
  $('keep').addEventListener('click', () => { $('end').classList.remove('on'); game.mode = 'free'; IN.enabled = true; $('hud').classList.add('on'); document.body.classList.remove('nopad'); refreshHud(true); });
  if (DEV) devSetup();
  requestAnimationFrame(frame);
}
function beaconMesh() {
  const v = [], seg = 10, H = 80, rows = [[0, .7], [6, .5], [20, .28], [45, .1], [H, 0]];
  const push = (x, y, z, a, c) => v.push(x, y, z, c[0], c[1], c[2], a);
  for (const [r, col] of [[1.5, [1, .82, .4]], [.5, [1, .95, .8]]]) for (let i = 0; i < seg; i++) for (let k = 0; k < rows.length - 1; k++) {
    const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU, [y0, al0] = rows[k], [y1, al1] = rows[k + 1];
    const P = (a, y) => [Math.sin(a) * r, y, -Math.cos(a) * r];
    const p = [P(a0, y0), P(a1, y0), P(a1, y1), P(a0, y1)], al = [al0, al0, al1, al1];
    for (const j of [0, 1, 2, 0, 2, 3]) push(...p[j], al[j] * (r < 1 ? 1.2 : 1), col);
  }
  return new Float32Array(v);
}
function ringMesh(cx, cz, R) {
  const v = [], seg = 40;
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
    const P = (a, r) => { const x = cx + Math.sin(a) * r, z = cz - Math.cos(a) * r; return [x, heightAt(W, x, z) + .2, z]; };
    const p = [P(a0, R - .7), P(a1, R - .7), P(a1, R), P(a0, R)], al = [0, 0, .9, .9];
    for (const j of [0, 1, 2, 0, 2, 3]) v.push(...p[j], 1, .82, .4, al[j]);
    const q = [P(a0, R), P(a1, R), P(a1, R + .25), P(a0, R + .25)], aq = [.9, .9, 0, 0];
    for (const j of [0, 1, 2, 0, 2, 3]) v.push(...q[j], 1, .9, .6, aq[j]);
  }
  return new Float32Array(v);
}
function beamMesh() {
  const v = [], seg = 8, L = 16, R = 2.6;
  for (const sx of [-.78, .78]) for (let i = 0; i < seg; i++) {
    const a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU, o = [sx, .95, -2.35];
    const P = (a, d, r) => [sx + Math.cos(a) * r, .95 + Math.sin(a) * r * .55 - d * .08, -2.35 - d];
    const p = [o, P(a0, L, R), P(a1, L, R)], al = [.09, 0, 0];
    for (let j = 0; j < 3; j++) v.push(...p[j], 1, .95, .8, al[j]);
  }
  return new Float32Array(v);
}
function setupCard() {
  if (IN.touch) {
    document.body.classList.add('touch');
    $('ctl').innerHTML = '<b>&#9664; &#9654;</b> bottom left to steer · <b>Gas</b> and <b>Brake</b> bottom right<br>Hold <b>Drift</b> and steer to slide through a turn · hit the ramps · <b>Collect</b> pops up when you stop by a house';
    $('go').textContent = 'Tap to start';
  }
  const go = e => { if (e) e.stopPropagation(); if (game.mode === 'card') start(); };
  $('go').addEventListener('click', go); $('card').addEventListener('click', go);
  addEventListener('keydown', e => { if (game.mode === 'card' && (e.code === 'Enter' || e.code === 'Space')) start(); });
}
const MUSIC_VOL = .2;   // the band under the drive (the payoff turns it up)
function start() {
  Snd.unlock(); game.audio = Snd.ctx ? Snd.ctx.state : 'none';
  $('card').classList.add('hide'); $('end').classList.remove('on'); $('hud').classList.add('on'); document.body.classList.remove('nopad');
  game.mode = 'play'; IN.enabled = true; game.started = true; IN.measure();
  if (Snd.on) Snd.musicStart(MUSIC_VOL, 176);
  refreshHud(true);
}
function newGame() {
  run = makeRun(); van = makeVan(W, W.start.x, W.start.z, W.start.heading);
  for (const m of W.snowmen) m.hit = false;
  for (const c of unbreakAll(W)) propShow(c, true); game.fallen.length = 0;
  tracks.n = 0; tracks.head = 0; tracks.last = [null, null]; parts.p.length = 0; game.sparks.length = 0; game.flights.length = 0; game.bundles = 0; game.pay = null; game.free = false;
  for (const k of game.kids) { k.wave = 0; k.out = 0; k.done = false; }
  cam.yaw = van.heading; placeCamera(1, true);
  scene.aurora = 0; scene.fogD = .0118; game.cull = 190; B.glow.fogK = 1;
  if (Snd.on) Snd.musicStart(MUSIC_VOL, 176);
  refreshHud(true);
}
function resize() {
  const w = window.visualViewport ? visualViewport.width : innerWidth, h = window.visualViewport ? visualViewport.height : innerHeight;
  G.resize(w, h); IN.measure();
}

// ---- HUD
function refreshHud(force) {
  const env = $('env');
  if (force || env.children.length !== W.pickups.length) env.innerHTML = W.pickups.map(() => '<i></i>').join('');
  [...env.children].forEach((e, i) => e.classList.toggle('got', i < run.got));
}
function toast(text, sub, secs = 2.6) { const el = $('toast'); el.innerHTML = text + (sub ? `<small>${sub}</small>` : ''); el.classList.add('on'); game.toastT = secs; game.toastTxt = text + (sub ? ' · ' + sub : ''); }
function sparkStep(dt) {
  const S = game.sparks; if (S.length > 110) S.splice(0, S.length - 110);
  for (let i = S.length - 1; i >= 0; i--) { const q = S[i]; q.t += dt; if (q.t >= q.life) { S.splice(i, 1); continue; } q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
}
let hudT = 0;
function updateHud(dt, zone) {
  hudT -= dt;
  const free = game.mode === 'free';
  $('clock').textContent = fmtTime(run.delivered ? run.finalT : run.t);
  $('clock').style.display = free ? 'none' : '';
  const goal = runGoal(run, W);
  if (goal && !free) {
    const a = Math.atan2(goal.x - van.x, -(goal.z - van.z)) - cam.yaw;
    $('arrow').style.transform = `rotate(${a}rad)`;
    if (hudT <= 0) { const d = Math.hypot(goal.x - van.x, goal.z - van.z); $('goaltxt').innerHTML = `${goal.kind === 'deliver' ? 'Deliver to ' : ''}${goal.name}<small>${d < 1000 ? Math.round(d / 5) * 5 + ' m' : ''}</small>`; hudT = .2; }
    $('goalbox').style.display = '';
  } else $('goalbox').style.display = 'none';
  $('kmh').textContent = Math.round(van.speed * 3.6);
  // the collect / deliver prompt
  const show = zone && zone.inside && (game.mode === 'play');
  const label = zone ? (zone.goal.kind === 'deliver' ? 'Deliver the wish lists' : `Collect ${zone.goal.p.kid}'s wish list`) : '';
  const pr = $('prompt'); pr.classList.toggle('on', !!show); pr.classList.toggle('fast', !!(show && !zone.slow));
  if (show) { $('promptTxt').textContent = zone.slow ? label : 'Slow down to ' + (zone.goal.kind === 'deliver' ? 'deliver' : 'collect'); pr.querySelector('.key').style.display = zone.slow ? '' : 'none'; }
  const act = $('b-act'); act.classList.toggle('on', !!show); act.classList.toggle('off', !!(show && !zone.slow));
  if (show) act.textContent = zone.slow ? (zone.goal.kind === 'deliver' ? 'Deliver' : 'Collect') : 'Slow down';
  if (show !== game.actShown) { game.actShown = show; IN.measure(); }
  // stuck?
  const stuck = van.stuck > 2.5 && game.mode !== 'payoff';
  $('hint').textContent = IN.touch ? 'Stuck? Tap ↺ (top right) to reset' : 'Stuck? Press R to reset'; $('hint').classList.toggle('on', stuck);
  if (game.toastT > 0) { game.toastT -= dt; if (game.toastT <= 0) $('toast').classList.remove('on'); }
}

// ---- the chase camera: directly behind, a short spring lag, wider at speed, a lean into turns, kicks on impact
function placeCamera(dt, snap) {
  const spd = van.speed, fx = Math.sin(van.heading), fz = -Math.cos(van.heading);
  // follow the heading, leaning a little toward the way you are actually sliding
  const velYaw = spd > 3 ? Math.atan2(van.vx, -van.vz) : van.heading;
  const fwdMove = van.vf >= -.5;
  const want = fwdMove ? van.heading + angNorm(velYaw - van.heading) * (.35 + .25 * van.dk) : van.heading;
  cam.yaw = snap ? want : cam.yaw + angNorm(want - cam.yaw) * (1 - Math.exp(-(van.air ? 2.5 : 6.5) * dt));
  const tall = sat((1.1 - G.aspect) / .65);   // portrait phones: further back and higher, looking down the road
  const dist = 7.6 + sat(spd / 25) * 1.8 + tall * 2.2, hgt = 3.1 + sat(spd / 25) * .3 + tall * 2.4;
  let px = van.x - Math.sin(cam.yaw) * dist, pz = van.z + Math.cos(cam.yaw) * dist, py = van.y + hgt;
  const gy = heightAt(W, px, pz) + 1.2; if (py < gy) py = gy;
  const k = snap ? 1 : 1 - Math.exp(-14 * dt), ky = snap ? 1 : 1 - Math.exp(-(van.air ? 4 : 9) * dt);
  cam.x += (px - cam.x) * k; cam.z += (pz - cam.z) * k; cam.y += (py - cam.y) * ky;
  cam.x = snap ? px : cam.x; cam.z = snap ? pz : cam.z; cam.y = snap ? py : cam.y;
  const look = 9 + sat(spd / 25) * 5;
  cam.tx = van.x + Math.sin(cam.yaw) * look; cam.tz = van.z - Math.cos(cam.yaw) * look; cam.ty = van.y + 1.3 - tall * 1.6 + cam.bump;
  cam.fov = damp(cam.fov, 62 + sat(spd / 25) * 10, 3, dt);
  cam.roll = damp(cam.roll, clamp(-van.yawRate * van.vf * .0035, -.07, .07), 5, dt);
  cam.bump = damp(cam.bump, 0, 6, dt);
  if (cam.shake > 0) { const s = cam.shake; cam.x += (Math.random() - .5) * s; cam.y += (Math.random() - .5) * s * .7; cam.tx += (Math.random() - .5) * s * .5; cam.shake = Math.max(0, s - dt * 2.2); }
}
// the payoff's camera: three moves, all from fixed points round the yard
function payoffCamera(t, dt) {
  const ws = W.workshop, y = ws.y, [zx, zz] = ws.zone, tr = WORKSHOP.tree;
  const shots = [
    [0, [zx + 10, y + 3.2, zz + 11], [zx - 1, y + 2.4, ws.santa[1]]],
    [3.0, [zx + 12, y + 3.5, zz + 9], [zx - 2, y + 4, ws.santa[1]]],
    [3.6, [tr[0] + 22, y + 3, tr[1] + 18], [tr[0], y + 6, tr[1]]],
    [6.6, [tr[0] + 24, y + 6, tr[1] + 21], [tr[0], y + 15, tr[1]]],
    [7.4, [tr[0] + 22, y + 9, tr[1] + 22], [tr[0], y + 16, tr[1]]],
    [10.5, [tr[0] - 30, y + 20, tr[1] + 30], [tr[0], y + 14, tr[1]]],
    [16, [-62, y + 35, ws.z - 50], [10, y - 17, ws.z + 92]],
  ];
  let i = 0; while (i < shots.length - 2 && t >= shots[i + 1][0]) i++;
  const [t0, p0, l0] = shots[i], [t1, p1, l1] = shots[i + 1], u = sstep(0, 1, (t - t0) / (t1 - t0));
  const px = lerp(p0[0], p1[0], u), py = lerp(p0[1], p1[1], u), pz = lerp(p0[2], p1[2], u);
  cam.x = px; cam.y = py; cam.z = pz; cam.tx = lerp(l0[0], l1[0], u); cam.ty = lerp(l0[1], l1[1], u); cam.tz = lerp(l0[2], l1[2], u);
  cam.yaw = Math.atan2(cam.tx - cam.x, -(cam.tz - cam.z)); cam.roll = 0; cam.fov = damp(cam.fov, 58, 2, dt);
}

// ---- events from the van: sounds and effects
function vanEvents() {
  for (const e of van.events) {
    if (e.type === 'hit') {
      game.hits++; cam.shake = Math.min(.55, .05 * e.s); Snd.thud(e.s / 12); if (e.s > 4) Snd.jingle(.6, 6);
      const top = e.kind === 'tree' ? 5 : 2;
      for (let k = 0; k < Math.min(30, 6 + e.s * 2); k++) partAdd(parts, { x: e.x + (Math.random() - .5) * 2, y: van.y + 1 + Math.random() * top, z: e.z + (Math.random() - .5) * 2, vx: (Math.random() - .5) * 3, vy: Math.random() * 2, vz: (Math.random() - .5) * 3, g: 5, drag: 1.2, life: 1 + Math.random(), size: .16 + Math.random() * .22, col: [.92, .95, 1, .95], ground: true });
    } else if (e.type === 'land') {
      game.lands++; cam.bump = -Math.min(.6, e.s * .07); cam.shake = Math.min(.3, e.s * .025); if (e.s > 2.5) { Snd.thud(e.s / 14); Snd.jingle(.4 + sat(e.s / 10) * .6, 4 + Math.floor(e.s)); }
      for (let k = 0; k < Math.min(40, e.s * 5); k++) { const a = Math.random() * TAU; partAdd(parts, { x: van.x + Math.cos(a) * 1.8, y: van.y + .2, z: van.z + Math.sin(a) * 2.2, vx: Math.cos(a) * 3, vy: 1 + Math.random() * 2.5, vz: Math.sin(a) * 3, g: 6, drag: 2, life: .8 + Math.random() * .5, size: .2 + Math.random() * .25, grow: 1.5, col: [.92, .95, 1, .9] }); }
    } else if (e.type === 'drift') {
      game.drifts++;
    } else if (e.type === 'break') {
      breakProp(e);
    } else if (e.type === 'burst') {
      Snd.poof(1); cam.shake = .15; const m = e.m;
      for (let k = 0; k < 45; k++) partAdd(parts, { x: m.x + (Math.random() - .5), y: m.y + .3 + Math.random() * 2, z: m.z + (Math.random() - .5), vx: van.vx * .4 + (Math.random() - .5) * 5, vy: 2 + Math.random() * 4, vz: van.vz * .4 + (Math.random() - .5) * 5, g: 8, drag: 1.4, life: 1 + Math.random() * .8, size: .16 + Math.random() * .26, col: [.96, .98, 1, 1], ground: true });
    }
  }
  van.events.length = 0;
}
// ---- trees and lamps you knock over: the baked one vanishes from its chunk, a loose one topples and sinks into the snow
function propVerts(c) {
  const b = new Builder();
  if (c.kind === 'tree') { const t = c.tree; buildPine(b, t.x, t.y, t.z, t.s, t.k); } else { const l = c.lamp; buildLamp(b, l.x, l.y, l.z, l.face); }
  return b.out();
}
function propShow(c, on) {
  const o = c.tree || c.lamp; if (!o || !o.chunk) return;
  if (o.light) o.light.off = !on;
  if (!G.gl) return;
  const m = o.chunk.mesh, data = on ? propVerts(c) : new Float32Array(o.vn * m.stride);
  if (data.length === o.vn * m.stride) G.sub(m, o.v0 * m.stride, data);
  if (o.gn) { for (let k = 0; k < o.gn; k++) { const i = (o.g0 + k) * 8 + 6; SC.glow[i] = on ? SC.glow0[i] : 0; } G.sub(B.glow, o.g0 * 8, SC.glow.subarray(o.g0 * 8, (o.g0 + o.gn) * 8)); }
}
function breakProp(e) {
  const c = e.c, tree = c.kind === 'tree', o = tree ? c.tree : c.lamp, s = e.s;
  propShow(c, false); game.broken++;
  if (game.fallen.length >= 14) game.fallen.shift();
  game.fallen.push({ kind: c.kind, x: o.x, y: o.y - .1, z: o.z, yaw: Math.atan2(e.dx, -e.dz) + (Math.random() - .5) * .5, s: tree ? o.s : 1, ang: 0, w: .8 + s * .09, max: 1.42, slide: s * .3, dx: e.dx, dz: e.dz, t: 0 });
  cam.shake = Math.max(cam.shake, tree ? .1 + o.s * .06 : .08);
  if (tree) {
    Snd.crack(Math.min(1, s / 18), o.s);
    for (let k = 0; k < 40; k++) { const hy = 1 + Math.random() * 4 * o.s; partAdd(parts, { x: o.x + (Math.random() - .5) * 2.5, y: o.y + hy, z: o.z + (Math.random() - .5) * 2.5, vx: e.dx * s * .25 + (Math.random() - .5) * 3, vy: Math.random() * 2, vz: e.dz * s * .25 + (Math.random() - .5) * 3, g: 5, drag: 1.6, life: 1.2 + Math.random(), size: .25 + Math.random() * .35, col: [.96, .98, 1, .95], ground: true }); }
  } else {
    Snd.smash(Math.min(1, s / 18));
    const hy = o.y + 3.9;
    for (let k = 0; k < 26; k++) game.sparks.push({ x: o.x, y: hy, z: o.z, vx: e.dx * s * .3 + (Math.random() - .5) * 6, vy: Math.random() * 4, vz: e.dz * s * .3 + (Math.random() - .5) * 6, t: 0, life: .3 + Math.random() * .5, c: [1, .75, .35], s: .22 });
    for (let k = 0; k < 14; k++) partAdd(parts, { x: o.x, y: hy, z: o.z, vx: (Math.random() - .5) * 5, vy: Math.random() * 3, vz: (Math.random() - .5) * 5, g: 9, drag: .6, life: .8 + Math.random() * .5, size: .08 + Math.random() * .08, col: [.85, .92, 1, 1], ground: true });
  }
}
function fallenStep(dt) {
  const F = game.fallen;
  for (let i = F.length - 1; i >= 0; i--) {
    const f = F[i]; f.t += dt;
    if (f.ang < f.max) { f.w += (1.5 + 9 * Math.sin(f.ang)) * dt; f.ang = Math.min(f.max, f.ang + f.w * dt);
      if (f.ang >= f.max) { Snd.thud(f.kind === 'tree' ? .35 * f.s : .2); for (let k = 0; k < 16; k++) { const d = Math.random() * 4 * f.s; partAdd(parts, { x: f.x + Math.sin(f.yaw) * d, y: f.y + .3, z: f.z - Math.cos(f.yaw) * d, vx: (Math.random() - .5) * 2, vy: 1 + Math.random() * 1.5, vz: (Math.random() - .5) * 2, g: 5, drag: 1.5, life: .9 + Math.random() * .5, size: .3 + Math.random() * .3, col: [.95, .97, 1, .9], ground: true }); } } }
    if (f.slide > 0) { f.x += f.dx * f.slide * dt; f.z += f.dz * f.slide * dt; f.y = heightAt(W, f.x, f.z) - .1; f.slide = Math.max(0, f.slide - 10 * dt); }
    if (f.t > 4.5) f.y -= dt * .9 * f.s;
    if (f.t > 7) F.splice(i, 1);
  }
}
// tyre tracks and snow spray from the rear wheels
function wheelFx(dt) {
  const fx = Math.sin(van.heading), fz = -Math.cos(van.heading), rx = -fz, rz = fx, S = SURF[van.surface];
  const slip = sat((Math.abs(van.slip) - .1) / .4);
  let a = 0;
  if (!van.air) { if (van.surface === 'snow') a = .55; else if (van.surface === 'trail') a = .4; else a = slip * .45 + (van.braking && van.speed > 6 ? .25 : 0); if (van.surface === 'ice') a *= .5; }
  for (let w = 0; w < 2; w++) { const sx = w ? .98 : -.98, x = van.x + rx * sx - fx * 1.45, z = van.z + rz * sx - fz * 1.45; trackAdd(tracks, w, x, heightAt(W, x, z), z, a, game.t); }
  // drift sparks from the outside rear wheel
  if (van.drift && !van.air) {
    const c = [1, .72, .3];
    for (let k = 0; k < 2; k++) { const sx = (van.drift > 0 ? -.98 : .98) * (k % 2 ? 1 : .8), x = van.x + rx * sx - fx * 1.5, z = van.z + rz * sx - fz * 1.5;
      game.sparks.push({ x, y: van.y + .15, z, vx: -van.vx * .3 + rx * sx * 2 + (Math.random() - .5) * 3, vy: 1 + Math.random() * 2.5, vz: -van.vz * .3 + rz * sx * 2 + (Math.random() - .5) * 3, t: 0, life: .2 + Math.random() * .2, c, s: .28 }); }
  }
  if (van.air || van.speed < 2) return;
  const rate = (S.spray * van.speed * .9 + slip * van.speed * 1.6) * dt;
  let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
  while (n-- > 0) {
    const sx = Math.random() < .5 ? -.98 : .98, x = van.x + rx * sx - fx * 1.6, z = van.z + rz * sx - fz * 1.6;
    partAdd(parts, { x, y: van.y + .25, z, vx: -van.vx * .12 + rx * sx * (1 + slip * 3) + (Math.random() - .5) * 2, vy: 1.5 + Math.random() * 2.5 + slip * 1.5, vz: -van.vz * .12 + rz * sx * (1 + slip * 3) + (Math.random() - .5) * 2,
      g: 6, drag: 2.2, life: .45 + Math.random() * .5, size: .14 + Math.random() * .2, grow: 1.8, col: [.92, .95, 1, .9] });
  }
}

// ---- the run: collecting, the flying envelope, delivering
function doAct() {
  const r = runAct(run, W, van); game.lastAct = r ? r.type : 'none';
  if (!r) return;
  if (r.type === 'tooFast') { game.tooFast++; Snd.tooFast(); return; }
  if (r.type === 'collect') {
    game.collects++; Snd.pickup(r.n);
    const k = game.kids[r.p.i]; k.done = true; k.wave = 4;
    game.flights.push({ from: [r.p.kidAt.x, k.y + 1.2, r.p.kidAt.z], t: 0, dur: .75, slot: r.n - 1 });
    const next = W.pickups[run.next];
    if (r.last) toast(`${r.p.kid}'s wish list!`, `All ${W.pickups.length}! Now up the mountain to Santa`, 3.4);
    else toast(`${r.p.kid}'s wish list!`, `${r.n} of ${W.pickups.length} · next: ${next.kid}`);
    refreshHud();
  } else if (r.type === 'deliver') startPayoff(r);
}
function slotWorld(slot) {
  const [xs, zs] = BUNDLE_SLOTS[slot] || BUNDLE_SLOTS[0];
  const m = M.vanModel; return [m[0] * xs + m[4] * 2.6 + m[8] * zs + m[12], m[1] * xs + m[5] * 2.6 + m[9] * zs + m[13], m[2] * xs + m[6] * 2.6 + m[10] * zs + m[14]];
}
function updateFlights(dt) {
  for (let i = game.flights.length - 1; i >= 0; i--) {
    const f = game.flights[i]; f.t += dt;
    const u = sat(f.t / f.dur), to = f.to || slotWorld(f.slot), e = u * u * (3 - 2 * u);
    f.p = [lerp(f.from[0], to[0], e), lerp(f.from[1], to[1], e) + Math.sin(u * PI) * (f.arc || 3.2), lerp(f.from[2], to[2], e)];
    f.spin = u * 9;
    if (Math.random() < .6) partAdd(parts, { x: f.p[0], y: f.p[1], z: f.p[2], vx: (Math.random() - .5), vy: Math.random(), vz: (Math.random() - .5), g: -.5, drag: 2, life: .5, size: .22, col: [1, .9, .55, 1] });
    if (u >= 1) {
      game.flights.splice(i, 1);
      if (f.slot >= 0) { game.bundles = Math.max(game.bundles, f.slot + 1); cam.bump = -.12; Snd.jingle(.5, 4); for (let k = 0; k < 14; k++) partAdd(parts, { x: to[0], y: to[1] + .2, z: to[2], vx: (Math.random() - .5) * 3, vy: 1 + Math.random() * 2, vz: (Math.random() - .5) * 3, g: 3, drag: 2, life: .6, size: .25, col: [1, .85, .45, 1] }); }
      if (f.onLand) f.onLand();
    }
  }
}
// ---- the payoff
function startPayoff(r) {
  game.mode = 'payoff'; IN.enabled = false; document.body.classList.add('nopad');
  game.pay = { t: 0, r, bandsLit: 0, starred: false, ended: false, caught: false };
  Snd.deliver(); $('toast').classList.remove('on'); game.toastT = 0;
  const ws = W.workshop;
  game.flights.push({ from: slotWorld(0), to: [ws.santa[0], ws.y + 2.5, ws.santa[1] + .6], t: -PAY.fly[0], dur: PAY.fly[1] - PAY.fly[0], slot: -1, arc: 4, all: true, onLand: () => { game.pay.caught = true; Snd.jingle(1, 10); } });
  game.bundles = 0; game.carry = true;
  scene.fogD = .0118; game.cull = 360;
}
function updatePayoff(dt) {
  const P = game.pay; if (!P) return;
  P.t += dt; const t = P.t;
  const nb = Math.min(BANDS, Math.max(0, Math.floor((t - PAY.bands[0]) / PAY.bands[1]) + 1));
  while (P.bandsLit < nb) { Snd.plink(P.bandsLit); P.bandsLit++; }
  if (!P.starred && t >= PAY.star) {
    P.starred = true; Snd.starBurst(); Snd.musicStart(.42, 168, 'chorus0'); cam.shake = .2;
    const st = SC.treeInfo.star; for (let k = 0; k < 90; k++) { const a = Math.random() * TAU, b = Math.random() * PI - PI / 2, s = 4 + Math.random() * 8; partAdd(parts, { x: st[0], y: st[1], z: st[2], vx: Math.cos(a) * Math.cos(b) * s, vy: Math.sin(b) * s + 2, vz: Math.sin(a) * Math.cos(b) * s, g: 2, drag: 1.2, life: 1.6 + Math.random(), size: .5, col: [[1, .85, .4, 1], [1, .4, .3, 1], [.5, 1, .6, 1], [.5, .7, 1, 1]][k % 4] }); }
  }
  scene.aurora = sstep(PAY.aurora[0], PAY.aurora[1], t);
  scene.fogD = lerp(.0118, .0055, sstep(7, 12, t)); B.glow.fogK = lerp(1, .3, sstep(8, 13, t));   // the fog lifts off the valley's lights
  if (!P.ended && t >= PAY.end) { P.ended = true; showEnd(); }
}
function payLevels() {
  const P = game.pay, t = P ? P.t : -1, done = game.mode === 'free' && run.delivered;
  const win = done ? 1 : P ? sstep(PAY.windows[0], PAY.windows[1], t) : 0;
  const bands = []; for (let k = 0; k < BANDS; k++) bands.push(done ? 1 : P ? sstep(0, .35, t - (PAY.bands[0] + k * PAY.bands[1])) : 0);
  const star = done ? 1 : P ? sstep(PAY.star - .2, PAY.star + .3, t) : 0;
  return { win, bands, star };
}
function showEnd() {
  const t = run.finalT, s = runStars(t);
  $('endTxt').textContent = `All ${W.pickups.length} wish lists reached Santa in ${fmtTime(t)}.`;
  $('stars').innerHTML = [0, 1, 2].map(i => `<span class="${i < s ? '' : 'no'}">★</span>`).join('');
  $('par').textContent = s === 3 ? 'Three stars: a true North Pole courier!' : `Three stars under ${fmtTime(RUN.stars[0])}, two under ${fmtTime(RUN.stars[1])}. Brake late, keep your speed up between houses!`;
  $('end').classList.add('on'); $('hud').classList.remove('on');
}

// ---- lights and glow levels for this frame
const extraLights = [{ p: [0, 0, 0], c: [.8, .1, .08], r: 6, k: 0 }, { p: [0, 0, 0], c: [1.4, .85, .45], r: 30, k: 0 }, { p: [0, 0, 0], c: [1.3, .8, .4], r: 26, k: 0 }, { p: [0, 0, 0], c: [.9, .8, .6], r: 22, k: 0 }];
function updateLights(dt, lv) {
  const g = scene.grp, t = game.t;
  g.fill(0); g[GRP.always] = 1; g[GRP.windows] = 1.05 + .4 * lv.win; g[GRP.lamps] = 1.6; g[GRP.dim] = .45; g[GRP.twinkle] = .8 + .4 * Math.sin(t * 3);
  g[GRP.head] = 1.8; g[GRP.tail] = van.braking ? 2 : .7; g[GRP.reverse] = van.reversing && van.vf < -.2 ? 1.6 : 0;
  g[GRP.workshop] = .28 + lv.win * 1.6; g[GRP.door] = .4 + lv.win * 1.6;
  for (let k = 0; k < BANDS; k++) g[GRP.band0 + k] = .05 + lv.bands[k] * 2.2 * (.85 + .15 * Math.sin(t * 5 + k * 1.7));
  g[GRP.star] = .25 + lv.star * 3.2;
  // the brake light glow behind, and the workshop and tree once they blaze
  const fx = Math.sin(van.heading), fz = -Math.cos(van.heading), ws = W.workshop;
  extraLights[0].p = [van.x - fx * 3.2, van.y + 1, van.z - fz * 3.2]; extraLights[0].k = van.braking ? .8 : 0;
  extraLights[1].p = [ws.x, ws.y + 4, ws.door + 6]; extraLights[1].k = .15 + lv.win * 1.1;
  extraLights[2].p = [WORKSHOP.tree[0] + 4, ws.y + 6, WORKSHOP.tree[1] + 6]; extraLights[2].k = lv.bands.reduce((a, b) => a + b, 0) / BANDS * 1.2;
  extraLights[3].p = [ws.x - 10, ws.y + 4, ws.door + 4]; extraLights[3].k = lv.win * .7;
  const fxc = game.mode === 'payoff' ? cam.tx : van.x, fzc = game.mode === 'payoff' ? cam.tz : van.z;
  pickLights(SC.lights, fxc, fzc, extraLights, scene.lights);
  // headlights
  scene.headP = [van.x + fx * 2.0, van.y + 1.0, van.z + fz * 2.0];
  const dp = -.1 + van.pitch; scene.headD = [fx * Math.cos(dp), Math.sin(dp), fz * Math.cos(dp)];
}
function dynGlows(lv) {
  const d = B.dglowData; let n = 0;
  const put = (p, c, a, s) => { d.set([p[0], p[1], p[2], c[0], c[1], c[2], a, s], n * 8); n++; };
  const m = M.vanModel, wp = (x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
  put(wp(-.78, .96, -2.45), [1, .95, .8], .9, 1.5); put(wp(.78, .96, -2.45), [1, .95, .8], .9, 1.5);
  const ta = van.braking ? .95 : .45; put(wp(-.83, .98, 2.42), [1, .2, .15], ta, van.braking ? 1.2 : .7); put(wp(.83, .98, 2.42), [1, .2, .15], ta, van.braking ? 1.2 : .7);
  if (van.reversing && van.vf < -.2) put(wp(-.58, .9, 2.42), [1, 1, 1], .8, .8);
  const goal = runGoal(run, W);
  if (goal && game.mode !== 'free') put([goal.x, heightAt(W, goal.x, goal.z) + 3, goal.z], [1, .85, .45], .7, 7);
  for (const f of game.flights) if (f.p) put(f.p, [1, .9, .6], .9, 1.2);
  for (const q of game.sparks) { if (n >= 120) break; const f = q.t / q.life; put([q.x, q.y, q.z], q.c, 1 - f, q.s * (1 - f * .5)); }
  G.update(B.dglow, d, n * 8); return n;
}

// ---- render
const _I = M4.ident(new Float32Array(16));
function vanMatrix() {
  M4.trs(M.vanModel, van.x, van.y + van.bob * .5, van.z, van.heading, van.pitch, van.roll);
  M.van.model = M.vanModel; M.bundles.model = M.vanModel;
  for (let i = 0; i < 4; i++) {
    const [wx, wy, wz] = WHEELS[i], front = i < 2, drop = van.air ? .12 : 0;
    M4.trs(M.tmp, wx, wy - drop - van.bob * .5, wz, front ? van.steer : 0, -van.wheel, 0);
    M4.mul(M.wheelM[i], M.vanModel, M.tmp);
  }
}
function render(lv) {
  scene.t = game.t; scene.fade = 1;
  G.begin(Object.assign({}, cam, cam.fixed || {}), scene);
  const cx = G.cam.x, cz = G.cam.z;
  for (const c of SC.chunks) {
    if (Math.hypot(c.cx - cx, c.cz - cz) > game.cull + 46) continue;
    if (!G.visible(...c.box)) continue;
    G.draw(c);
  }
  G.draw(M.peaks); G.draw(M.workshop); G.draw(M.tree);
  // snowmen, kids, Santa
  for (const m of W.snowmen) { if (m.hit || Math.hypot(m.x - cx, m.z - cz) > 140) continue; M4.trs(M.snowman.model, m.x, m.y, m.z, m.face); G.draw(M.snowman); }
  for (const f of game.fallen) { const M_ = f.kind === 'tree' ? M.pine : M.lampPost; M4.trs(M_.model, f.x, f.y, f.z, f.yaw, -f.ang, 0, f.s); G.draw(M_); }
  for (const k of game.kids) {
    const p = k.p.kidAt; if (Math.hypot(p.x - cx, p.z - cz) > 120) continue;
    const step = k.out * .9, x = p.x - Math.sin(p.face) * -step, z = p.z + Math.cos(p.face) * -step;
    const bounce = Math.abs(Math.sin(game.t * 7)) * .08 * (k.wave > 0 ? 1 : 0);
    M4.trs(k.body.model, x, k.y + bounce, z, p.face); G.draw(k.body);
    const ang = k.wave > 0 ? 2.5 + Math.sin(game.t * 11) * .45 : .15;
    const sx = .29, R = [Math.cos(p.face), Math.sin(p.face)];
    M4.trs(k.arm.model, x + R[0] * sx, k.y + bounce + .88, z + R[1] * sx, p.face, 0, ang); G.draw(k.arm);
  }
  { const ws = W.workshop, s = ws.santa, P = game.pay, lift = P ? sstep(1.0, 1.5, P.t) : 0, cheer = P && P.caught ? Math.sin(P.t * 6) * .15 : 0;
    M4.trs(M.santa.model, s[0], ws.y, s[1], PI); G.draw(M.santa);
    for (const side of [-1, 1]) {
      const R = [Math.cos(PI), Math.sin(PI)], a = lerp(.12, 2.75 + cheer * side, lift), m = M.santaArm;
      M4.trs(m.model, s[0] + R[0] * .52 * side, ws.y + 1.52, s[1] + R[1] * .52 * side, PI, a, -.15 * side * (1 - lift)); G.draw(m);
    }
    if (P && P.caught) { // the bundle, held high
      const lift2 = sstep(1.3, 1.8, P.t); M4.trs(M.held, s[0], ws.y + lerp(-.6, .45, lift2) + (P.t > 2 ? Math.sin(P.t * 6) * .08 : 0), s[1] + 1.45, PI); M.bundles.model = M.held; G.draw(M.bundles); M.bundles.model = M.vanModel;
    } }
  // the van
  G.draw(M.van);
  for (let i = 0; i < 4; i++) { M.wheel.model = M.wheelM[i]; G.draw(M.wheel); }
  if (game.bundles > 0) { let n = 0; for (let k = 0; k < game.bundles; k++) n += M.bundleRanges[k][1]; G.draw(M.bundles, n); }
  for (const f of game.flights) {
    if (!f.p) continue;
    if (f.all) { M4.trs(M.held, f.p[0], f.p[1] - 2.6, f.p[2] + .85, PI + f.spin * .2); M.bundles.model = M.held; G.draw(M.bundles); M.bundles.model = M.vanModel; }
    else { M4.trs(M.env.model, f.p[0], f.p[1], f.p[2], f.spin, f.spin * .7); G.draw(M.env); }
  }
  // decals: tyre tracks, the van's shadow
  if (tracks.dirty) { G.update(B.tracks, tracks.data, tracks.n * 30); B.tracks.count = tracks.n * 6; tracks.dirty = false; }
  G.decals(B.tracks, B.tracks.count, game.t, TRACKS.life, [.36, .42, .6]);
  { // a soft blob: dark in the middle, fading to nothing at a rounded rim
    const fx = Math.sin(van.heading), fz = -Math.cos(van.heading), rx = -fz, rz = fx, d = B.shadowData, lift = van.y - heightAt(W, van.x, van.z), a = .6 * sat(1 - lift / 6);
    const P = (sx, sz) => { const x = van.x + rx * sx + fx * sz, z = van.z + rz * sx + fz * sz; return [x, heightAt(W, x, z) + .05, z]; };
    const c = P(0, 0); let k = 0;
    for (let i = 0; i < 10; i++) { const a0 = i / 10 * TAU, a1 = (i + 1) / 10 * TAU, p0 = P(Math.sin(a0) * 1.45, Math.cos(a0) * 2.7), p1 = P(Math.sin(a1) * 1.45, Math.cos(a1) * 2.7);
      for (const [p, al] of [[c, a], [p1, 0], [p0, 0]]) { d.set([...p, game.t, al], k * 5); k++; } }
    G.update(B.shadow, d, k * 5); G.decals(B.shadow, k, game.t, 1e6, [.08, .1, .2]); }
  // additive: headlight beams, the goal's ring and beacon
  G.additive(B.beams, M.vanModel, [1, 1, 1, 1]);
  const goal = runGoal(run, W);
  if (goal && game.mode !== 'free' && game.mode !== 'card' && !game.noGoal) {
    const z = runZone(run, W, van), pulse = .75 + .25 * Math.sin(game.t * 5), hot = z && z.can ? 1.6 : 1;
    G.additive(B.rings[goal.kind === 'deliver' ? B.rings.length - 1 : run.next], null, [1, 1, 1, pulse * hot]);
    M4.trs(B.beacon.model, goal.x, heightAt(W, goal.x, goal.z), goal.z, game.t * .3);
    const near = Math.hypot(goal.x - van.x, goal.z - van.z);
    G.additive(B.beacon, B.beacon.model, [1, 1, 1, .08 + .92 * sat((near - 10) / 40)], .25);
  }
  // glows
  G.points(B.glow, B.glow.count, true, true);
  G.points(B.wglow, B.wglow.count, true, true, .25 + lv.win * .75);
  for (let k = 0; k < BANDS; k++) G.points(B.tglow, B.bandRange[k][1], true, true, lv.bands[k], B.bandRange[k][0]);
  G.points(B.tglow, 1, true, true, .15 + lv.star * .85, B.starAt);
  const nd = dynGlows(lv); G.points(B.dglow, nd, true, true);
  // particles and snowfall
  const np = partStep(parts, 0, null); G.update(B.parts, parts.out, np * 8); G.points(B.parts, np, false, false);
  G.snowfall(B.snow, game.t);
}

// ---- the frame loop
let lastNow = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const t0 = performance.now(), rawDt = (now - lastNow) / 1000; lastNow = now;
  const dt = clamp(rawDt, 0, .05) * game.scale;
  game.t += dt;
  if (game.mode !== 'card' && rawDt > 0) { game.frames.push(rawDt * 1000); if (game.frames.length > 240) game.frames.shift(); }
  const driving = game.mode === 'play' || game.mode === 'free';
  let inp = { throttle: 0, brake: 0, steer: 0, hb: false };
  if (driving) {
    if (bot && game.mode === 'play') { inp = botInput(bot, W, van, run, dt); if (inp.reset) { vanReset(van, W); game.resets++; } if (inp.act) doAct(); }
    else { inp = IN.drive(); if (IN.takeReset()) { vanReset(van, W); game.resets++; cam.yaw = van.heading; placeCamera(dt, true); Snd.jingle(.4, 3); } if (IN.takeAct()) doAct(); }
  } else if (game.mode === 'payoff') inp = { throttle: 0, brake: van.vf > .3 ? 1 : 0, steer: 0, hb: false };   // stop and stay parked
  if (game.drive) inp = game.drive(inp, dt);     // dev: a scripted driver (the trailer)
  else { IN.takeAct(); IN.takeReset(); }
  if (game.mode === 'card') {   // attract: idle on the start line, the camera drifting round
    vanUpdate(van, W, inp, dt);
  } else vanUpdate(van, W, inp, dt);
  vanEvents();
  if (game.mode === 'play') runTick(run, dt, inp.throttle > 0 || inp.brake > 0 || van.speed > .5);
  const zone = game.mode === 'play' ? runZone(run, W, van) : null;
  // kids come out when you are near, and wave you off
  for (const k of game.kids) {
    const d = Math.hypot(k.p.zone.x - van.x, k.p.zone.z - van.z), mine = run.next === k.p.i && game.mode === 'play';
    k.out = damp(k.out, mine && d < 45 ? 1 : 0, 3, dt); if (mine && d < 45) k.wave = Math.max(k.wave, .5); if (k.wave > 0) k.wave -= dt;
  }
  wheelFx(dt); partStep(parts, dt, W); sparkStep(dt); fallenStep(dt); updateFlights(dt);
  if (game.mode === 'payoff') updatePayoff(dt);
  // camera
  if (game.mode === 'payoff') payoffCamera(game.pay.t, dt);
  else if (game.mode === 'card') { const a = game.t * .12; cam.x = van.x + Math.sin(a) * 9; cam.z = van.z + Math.cos(a) * 9; cam.y = van.y + 3.2; cam.tx = van.x; cam.ty = van.y + 1.2; cam.tz = van.z; cam.yaw = Math.atan2(cam.tx - cam.x, -(cam.tz - cam.z)); cam.fov = 60; cam.roll = 0; }
  else placeCamera(dt, false);
  if (game.shoot) game.shoot(dt);                // dev: a scripted camera (the trailer), through cam.fixed
  const lv = payLevels();
  updateLights(dt, lv); vanMatrix();
  render(lv);
  if (game.mode !== 'card') updateHud(dt, zone);
  Snd.drive(van, dt, driving || game.mode === 'payoff'); if (Snd.ctx) game.audio = Snd.ctx.state;
  if (DEV) devFrame(dt);
  game.cpu.push(performance.now() - t0); if (game.cpu.length > 240) game.cpu.shift();
}

// ---- stats() for the tests and every PR
const pct = (a, q) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(2); };
window.stats = () => {
  const z = runZone(run, W, van), goal = runGoal(run, W);
  return {
    mode: game.mode, t: +game.t.toFixed(2), audio: game.audio, touch: IN.touch,
    van: { x: +van.x.toFixed(2), y: +van.y.toFixed(2), z: +van.z.toFixed(2), heading: +van.heading.toFixed(3), speed: +van.speed.toFixed(2), kmh: Math.round(van.speed * 3.6), surface: van.surface, air: van.air, airMax: +van.airMax.toFixed(2), slip: +van.slip.toFixed(3), drift: van.drift, dk: +van.dk.toFixed(2), steer: +van.steer.toFixed(3), hb: van.hb, braking: van.braking, reversing: van.reversing, gear: van.gear, rpm: +van.rpm.toFixed(2), stuck: +van.stuck.toFixed(2), odo: Math.round(van.odo) },
    run: { next: run.next, got: run.got, t: +run.t.toFixed(2), started: run.started, delivered: run.delivered, finalT: +run.finalT.toFixed(2), stars: run.delivered ? runStars(run.finalT) : 0, splits: run.splits },
    goal: goal ? { kind: goal.kind, name: goal.name, d: +Math.hypot(goal.x - van.x, goal.z - van.z).toFixed(1) } : null,
    zone: z ? { inside: z.inside, slow: z.slow, can: z.can } : null,
    bundles: game.bundles, flights: game.flights.length, hits: game.hits, lands: game.lands, drifts: game.drifts, broken: game.broken, collects: game.collects, tooFast: game.tooFast, resets: game.resets, lastAct: game.lastAct,
    toast: game.toastT > 0 ? game.toastTxt : '', payoff: game.pay ? { t: +game.pay.t.toFixed(2), bands: game.pay.bandsLit, star: game.pay.starred, caught: game.pay.caught, ended: game.pay.ended } : null,
    tracks: tracks.n, particles: parts.p.length, snowmenHit: W.snowmen.filter(m => m.hit).length, cam: { x: +cam.x.toFixed(2), y: +cam.y.toFixed(2), z: +cam.z.toFixed(2), yaw: +cam.yaw.toFixed(3), fov: +cam.fov.toFixed(1) },
    perf: { fps: +(1000 / (pct(game.frames, .5) || 16.7)).toFixed(1), frameMs: { p50: pct(game.frames, .5), p95: pct(game.frames, .95) }, cpuMs: { p50: pct(game.cpu, .5), p95: pct(game.cpu, .95) },
      drawCalls: G.calls, tris: Math.round(G.tris), lights: G.nLights, canvas: [G.w, G.h], dpr: window.devicePixelRatio || 1 },
  };
};
