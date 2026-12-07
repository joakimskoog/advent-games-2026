// =====================================================================================
//  The game: state, the sleigh camera, the blaster (and the shotgun power-up and star blast
//  that come out of presents), scoring, the HUD,
//  checkpoints and continues, the payoff wave of light, the results beat, and the frame loop.
// =====================================================================================
// you carry the blaster; the shotgun is a power-up from a candy-cane present: unlimited shells for POWER_T seconds
const GUNS = [
  { id: 'blaster', name: 'Snowball Blaster', mag: 20, rate: 0.115, reload: 0.75, pellets: 1, spread: 0, dmg: 1, kick: 0.35 },
  { id: 'shotgun', name: 'Candy Cane Shotgun', mag: Infinity, rate: 0.5, reload: 0, pellets: 8, spread: 0.032, dmg: 1, kick: 1 },
];
const POWER_T = 8;
const G = {
  mode: 'card', t: 0, s: 0, speed: 0, sec: 0, encI: 0, active: [], foes: [], shots: [], props: [], debris: [], parts: [], pickups: [], mine: [], lights: [],
  score: 0, streak: 0, best: 0, hurtBy: [], stall: 0, stallMax: 0, stallAt: "", hearts: 5, maxHearts: 5, gun: 0, ammo: 20, powerT: 0, empty: 0, reloadT: 0, cool: 0, swapT: 0, invul: 0, kick: 0,
  shake: 0, hurt: 0, flashT: 0, threat: 0, boss: null, bossFill: 1, payoff: null, slow: 1, god: false,
  kills: 0, shots_fired: 0, shots_hit: 0, weak_hits: 0, props_hit: 0, shotDown: 0, booms: 0, taken: 0, continues: 0, specials: 0,
  look: null, lookW: 0, rollV: 0, roll: 0, eyeS: [0, 0, 0], camT: 0, reveal: 0, flash: 0, lightning: 0,
};
function resetRun() {
  Object.assign(G, { t: 0, s: 0, speed: 6, sec: -1, encI: 0, active: [], foes: [], shots: [], debris: [], parts: [], pickups: [], mine: [], lights: [],
    score: 0, streak: 0, best: 0, hearts: 5, gun: 0, ammo: GUNS[0].mag, powerT: 0, empty: 0, reloadT: 0, cool: 0, swapT: 0, invul: 0, kick: 0,
    shake: 0, hurt: 0, threat: 0, boss: null, bossFill: 1, payoff: null, slow: 1,
    kills: 0, shots_fired: 0, shots_hit: 0, weak_hits: 0, props_hit: 0, shotDown: 0, booms: 0, taken: 0, hurtBy: [], continues: 0, specials: 0, stall: 0, stallMax: 0, stallRun: 0, stallAt: '', look: null, lookW: 0, reveal: 0, lightning: 0 });
  rnd = mulberry32(PARAMS.has('seed') ? +PARAMS.get('seed') : (Math.random() * 1e9) | 0);
  spawnProps(); $('boss').classList.remove('on');
  hud.dirty = true;
}

// ---- scoring
const mult = () => Math.min(5, 1 + Math.floor(G.streak / 5));
function addScore(pts, p, tag, cls) {
  const m = mult(), v = Math.round(pts * m); G.score += v; hud.dirty = true;
  popup(p, (tag ? tag + ' ' : '') + '+' + v, cls);
}
function registerHit(weak) {
  G.shots_hit++; if (weak) G.weak_hits++;
  const before = mult(); G.streak++; G.best = Math.max(G.best, G.streak);
  if (mult() > before) { callout(`<b>x${mult()}</b> streak!`, 1); SFX.chime(); }
  hud.dirty = true;
}
function breakStreak() { if (G.streak >= 5) callout('Streak lost', 0.8); G.streak = 0; hud.dirty = true; }

// ---- the player
function hurtPlayer(kind) {
  if (G.mode !== 'play' || G.invul > 0 || G.god) { if (G.invul > 0 || G.god) puff(eyeTarget(0, 0, 1.5), 6, SNOWC, 2, 0.3, 0.4, { shape: 4, a: 0.7 }); return; }
  G.hearts--; G.taken++; G.hurtBy.push(kind + '@' + (G.boss ? 'boss' : SECTIONS[Math.max(0, G.sec)].id)); G.invul = 1.2; G.hurt = 1; G.shake = Math.max(G.shake, 0.8); breakStreak(); SFX.hurt(); hud.dirty = true; hud.heartPop = G.hearts;
  if (kind === 'ball') puff(eyeTarget(0, 0, 1.2), 14, SNOWC, 3, 0.5, 0.8, { shape: 4, a: 0.9, grow: 2 });
  if (G.hearts <= 0) { G.mode = 'cont'; document.body.className = document.body.className.replace(/\bplay\b/, 'cont'); $('cont').classList.remove('hide'); IN.fire = false; music(''); }
}
function collect(kind) {
  SFX.pickup();
  if (kind === 'cocoa') { G.hearts = Math.min(G.maxHearts, G.hearts + 1); callout('Hot cocoa! <b>+1 heart</b>', 1.2); hud.heartPop = G.hearts - 1; }
  else if (kind === 'star') { callout('<b>STAR BLAST!</b>', 1.2); starBlast(); }
  else { // the candy cane: the shotgun for a few seconds (another one tops the timer up)
    if (G.gun !== 1) { G.swapT = 0.28; G.cool = Math.max(G.cool, 0.2); SFX.click(0, 2200, 0.2); }
    G.gun = 1; G.powerT = POWER_T; G.reloadT = 0; callout('<b>Candy Cane Shotgun!</b>', 1.2);
  }
  hud.dirty = true;
}
function continueRun() {
  $('cont').classList.add('hide');
  G.continues++; G.hearts = G.maxHearts; G.streak = 0; G.invul = 2; G.threat = 0;
  for (const e of G.foes) e.alive = false; G.foes = []; G.shots = []; G.active = []; G.pickups = [];
  if (G.boss) { G.boss.atk = 3; G.boss.claw = 6; if (G.boss.state === 'wind' || G.boss.state === 'swipe') { G.boss.state = 'fight'; G.boss.swiped = false; } G.foes = []; }
  else {
    const sec = SECTIONS[Math.max(0, G.sec)]; G.s = sec.s; G.encI = ENCS.findIndex(e => e.s >= sec.s - 0.01); if (G.encI < 0) G.encI = ENCS.length;
  }
  G.mode = 'play'; document.body.className = document.body.className.replace(/\bcont\b/, 'play'); music(G.boss ? 'boss' : G.sec >= 3 ? 'storm' : 'ride'); hud.dirty = true;
}

// ---- guns
function gunUpdate(dt, inp) {
  const g = GUNS[G.gun];
  G.cool -= dt; G.kick = damp(G.kick, 0, 14, dt);
  // a tap that lands while the gun is busy (shotgun pump, reload) is kept for a moment and fired when it is ready
  if (inp.fireEdge) G.buf = 0.5; else G.buf = Math.max(0, (G.buf || 0) - dt);
  if (G.swapT > 0) G.swapT -= dt;
  // the shotgun power-up runs out: back to the blaster, freshly loaded
  if (G.gun === 1) { G.powerT -= dt; if (G.powerT <= 0) { G.gun = 0; G.powerT = 0; G.ammo = GUNS[0].mag; G.swapT = 0.28; G.cool = Math.max(G.cool, 0.2); SFX.click(0, 1600, 0.2); hud.dirty = true; return; } }
  else {
    if (G.reloadT > 0) { G.reloadT -= dt; if (G.reloadT <= 0) { G.ammo = g.mag; hud.dirty = true; } return; }
    if (G.empty > 0) { G.empty -= dt; if (G.empty <= 0) startReload(); return; }
    if (inp.reload && G.ammo < g.mag) { startReload(); return; }
  }
  const want = IN.fire || G.buf > 0;
  if (want && G.cool <= 0 && G.swapT <= 0) {
    G.cool = g.rate; G.buf = 0; G.kick = g.kick; hud.dirty = true;
    fire(g);
    // an empty blaster reloads itself after a beat
    if (G.gun === 0 && --G.ammo <= 0) G.empty = 0.15;
  }
}
function startReload() { if (G.reloadT > 0 || G.gun !== 0) return; G.empty = 0; G.reloadT = GUNS[0].reload; SFX.reload(GUNS[0].reload); hud.dirty = true; }
function muzzleWorld() { return G.vm ? viewPt(G.vm.fx - 0.14, G.vm.fy + 0.12, 1) : viewPt(0.52, -0.6, 1); }
function fire(g) {
  G.shots_fired++;
  g.id === 'shotgun' ? SFX.shotgun() : SFX.blaster();
  const mz = muzzleWorld(); pointLightFx(mz, g.id === 'shotgun' ? 9 : 5, [1, 0.85, 0.6], 0.08);
  let anyHit = false, anyWeak = false;
  const assistPx = IN.touch ? 44 : 8;
  const seen = new Set();
  for (let i = 0; i < g.pellets; i++) {
    let sx = IN.ax, sy = IN.ay;
    if (g.spread) { const a = rr(0, TAU), r = Math.sqrt(rnd()) * g.spread * R.H / (2 * Math.tan(R.fovY / 2)) * (i === 0 ? 0 : 1); sx += Math.cos(a) * r; sy += Math.sin(a) * r; }
    const d = screenRay(sx, sy);
    let hit = raycast(R.eye, d);
    if (!hit && i === 0) hit = assist(sx, sy, assistPx);
    const end = hit ? V.mad(R.eye, d, hit.t) : V.mad(R.eye, d, 70);
    G.mine.push({ a: mz, b: end, t: 0, dur: Math.min(0.12, V.dist(mz, end) / 220), big: g.id === 'shotgun', hit: !!hit });
    if (!hit) continue;
    const dmg = applyHit(hit, g.dmg, d);
    if (hit.kind !== 'boss' || hit.h.weak) { anyHit = true; if (hit.h.weak) anyWeak = true; }
    else anyHit = true;
    seen.add(hit.obj);
  }
  // a miss costs nothing but the shot: only getting hit breaks your streak
  if (anyHit) { registerHit(anyWeak); xhair(anyWeak ? 'weak' : 'hit'); if (anyWeak) SFX.weak(); else SFX.hit(); }
}
function applyHit(hit, dmg, d) {
  const { kind, obj, h } = hit;
  if (kind === 'foe') { if (h.weak) { sparks(h.c, 8, GOLD, 6); } else sparks(h.c, 4, WHITE, 4); return hurtFoe(obj, dmg, h.weak, d); }
  if (kind === 'shot') { hurtShot(obj, dmg); return dmg; }
  if (kind === 'prop') { hurtProp(obj, dmg, d); return dmg; }
  if (kind === 'boss') { if (h.weak) sparks(h.c, 10, GOLD, 7); return hurtBoss(h, dmg); }
  return 0;
}
// the star blast: a star from a present bursts as it reaches the sleigh and hits everything in front of you
function starBlast() {
  if (G.mode !== 'play' || G.payoff) return;
  G.specials++; hud.dirty = true; SFX.star(); G.flashT = 0.6; G.shake = Math.max(G.shake, 0.5);
  const c = V.mad(R.eye, R.fwd, 12);
  ringFx(c, 14, GOLD, 0.7); flare(c, 16, [1, 0.9, 0.5], 0.5); puff(c, 60, GOLD, 22, 0.25, 1.0, { shape: 3, g: 2, drag: 1.5 });
  let n = 0;
  for (const s of G.shots) if (s.alive) { endShot(s); sparks(s.p, 8, GOLD); n++; }
  for (const e of G.foes) if (e.alive && inFront(e.p, 0) && V.dist(e.p, R.eye) < 75) { hurtFoe(e, 30, false, R.fwd, 'star'); n++; }
  for (const o of G.props) if (o.alive && o.type !== 'bell' && !(o.type === 'swag' && o.broken) && inFront(o.p, 0) && V.dist(o.p, R.eye) < 45) hurtProp(o, 5, R.fwd);
  if (G.boss && G.boss.alive && G.boss.state !== 'intro') {
    const b = G.boss, wp = b.hits.find(h => h.weak);
    if (wp) { const dmg = wp.part === 'heart' ? 10 : wp.part === 'lantern' ? 9 : 6; hurtBoss(wp, dmg); if (b.state === 'wind') { b.windDmg += 8; } }
  }
}

// ---- the camera: rail, boss orbit or payoff
const _up = [0, 1, 0];
function vmScale() { const tv = Math.tan(R.fovY / 2); return { x: tv * R.aspect, y: tv }; }
// a point in view space at screen fraction (fx, fy in -1..1) and depth z
function viewPt(fx, fy, z) { return V.add(R.eye, V.add(V.add(V.mul(R.right, fx * vmScale().x * z), V.mul(R.up, fy * vmScale().y * z)), V.mul(R.fwd, z))); }
function cameraUpdate(dt) {
  let eye, look;
  if (G.payoff) { const P = payoffCam(dt); eye = P.eye; look = P.look; }
  else if (G.boss) {
    const b = G.boss, a = Math.sin(G.t * 0.11) * 0.55 + Math.sin(G.t * 0.043) * 0.25;
    const r = BOSS.r * clamp(R.aspect / 1.3, 0.72, 1) + Math.sin(G.t * 0.3) * 2;
    G.bossCam = G.bossCam === undefined ? 0 : damp(G.bossCam, 1, 0.6, dt);
    const orbit = [BOSS.c[0] + Math.sin(a) * r, BOSS.c[1] + BOSS.h + Math.sin(G.t * 0.7) * 0.6, BOSS.c[2] + Math.cos(a) * r];
    eye = V.lerp(railAt(RAIL.len), orbit, G.bossCam);
    look = V.sub(V.add(BOSS.c, [0, 6.5 - (b.state === 'intro' ? 2 * (1 - b.rise) : 0), 0]), eye);
  } else {
    G.s = Math.min(RAIL.len, G.s + G.speed * dt);
    eye = railAt(G.s);
    const ahead = V.sub(railAt(G.s + 16), eye), low = G.s < sAt(LOW_END);
    look = V.norm(V.add(V.norm(ahead), [0, low ? -0.14 : -0.04, 0]));
    const pull = encounterPull();
    G.speed = damp(G.speed, pull.speed, pull.speed < G.speed ? 1.6 : 0.8, dt);
    if (pull.focus) G.look = G.look ? V.lerp(G.look, pull.focus, 1 - Math.exp(-3 * dt)) : pull.focus.slice();
    G.lookW = damp(G.lookW, pull.w, pull.w ? 1.8 : 1.2, dt);
    if (G.look && G.lookW > 0.01) look = V.lerp(look, V.norm(V.sub(G.look, eye)), G.lookW * 0.85);
    // bank into curves
    const t0 = railTan(G.s), t1 = railTan(G.s + 6), turn = t0[0] * t1[2] - t0[2] * t1[0];
    G.roll = damp(G.roll, clamp(-turn * 2.2, -0.3, 0.3), 2, dt);
  }
  // the sleigh's sway, aim drift (the camera leans a touch toward the crosshair) and shake
  const bob = Math.sin(G.t * 1.9) * 0.18, nx = (IN.ax / R.W - 0.5), ny = (IN.ay / R.H - 0.5);
  eye = V.add(eye, [0, bob, 0]);
  look = V.norm(look);
  const right0 = V.norm(V.cross(look, _up)), up0 = V.cross(right0, look);
  look = V.norm(V.add(look, V.add(V.mul(right0, nx * 0.07), V.mul(up0, -ny * 0.05))));
  if (G.shake > 0) { const k = G.shake * G.shake * 0.35 * (REDUCED ? 0 : 1); eye = V.add(eye, [rr(-k, k), rr(-k, k), rr(-k, k)]); look = V.norm(V.add(look, [rr(-k, k) * 0.05, rr(-k, k) * 0.05, 0])); }
  const roll = G.payoff || G.boss ? Math.sin(G.t * 0.5) * 0.03 : G.roll + Math.sin(G.t * 1.3) * 0.015;
  const up = V.norm(V.add(_up, V.mul(right0, Math.sin(roll))));
  setCamera(eye, look, up);
}

// ---- environment by place: lighting, fog, storm
const ENV_N = { top: hexc('#070a22'), hor: hexc('#2b2058'), fog: hexc('#1d1a44'), fogD: 0.0042, sky: [0.36, 0.38, 0.62], ground: [0.26, 0.22, 0.36], sunCol: [0.55, 0.6, 0.85], storm: 0, aurora: 0.35, snow: 0.45 };
const ENV_S = { top: hexc('#050410'), hor: hexc('#191428'), fog: hexc('#151226'), fogD: 0.0125, sky: [0.25, 0.25, 0.4], ground: [0.2, 0.17, 0.28], sunCol: [0.3, 0.32, 0.5], storm: 1, aurora: 0, snow: 1 };
const ENV_B = { top: hexc('#060514'), hor: hexc('#22183a'), fog: hexc('#1a1530'), fogD: 0.0062, sky: [0.3, 0.28, 0.48], ground: [0.22, 0.18, 0.32], sunCol: [0.45, 0.45, 0.7], storm: 0.8, aurora: 0, snow: 0.8 };
const ENV_P = { top: hexc('#050a2a'), hor: hexc('#261c50'), fog: hexc('#151236'), fogD: 0.0022, sky: [0.2, 0.21, 0.36], ground: [0.13, 0.11, 0.2], sunCol: [0.26, 0.28, 0.46], storm: 0, aurora: 1, snow: 0.5 };
const ENV = { boost: 1, sunDir: V.norm([-0.35, -0.8, -0.45]), moon: V.norm([0.35, 0.42, 0.84]), rest: [SQUARE[0], 0, SQUARE[2], 0], drift: [0, 0, 0], flash: 0 };
function mixEnv(a, b, t) { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? V.lerp(a[k], b[k], t) : lerp(a[k], b[k], t); return o; }
function envUpdate(dt) {
  let e;
  if (G.payoff) e = mixEnv(ENV_B, ENV_P, sstep(0.5, 4, G.payoff.t));
  else if (G.boss) e = ENV_B;
  else { const k = sstep(sAt(18), sAt(20), G.s), k2 = sstep(sAt(24), RAIL.len, G.s); e = mixEnv(mixEnv(ENV_N, ENV_S, k), ENV_B, k2); }
  // lightning in the storm
  if (e.storm > 0.5 && !G.payoff) {
    G.lightning -= dt;
    if (G.lightning <= 0) { G.lightning = rr(2.5, 6); G.flash = 1; SFX.thunder(); if (!G.boss && G.s > sAt(22, 20) && G.s < sAt(24) && !G.revealed) { G.reveal = 1.2; G.revealed = true; } G.bolt = boltPath(); }
  }
  G.flash = Math.max(0, G.flash - dt * 3); G.reveal = Math.max(0, G.reveal - dt);
  const fl = (REDUCED ? 0.3 : 1) * G.flash * G.flash * (0.6 + 0.4 * Math.sin(G.t * 60));
  Object.assign(ENV, e); ENV.flash = fl + G.flashT * 0.5;
  const wind = e.storm * 9 + 1.2;
  ENV.drift = V.add(ENV.drift, [wind * dt * 0.6, 2.2 * dt * (1 + e.storm), wind * dt * 0.3]);
  ENV.boost = G.payoff ? lerp(1, 2.6, sstep(2, 5, G.payoff.t)) : 1;
  if (G.payoff) ENV.rest = [SQUARE[0], 0, SQUARE[2], G.payoff.wave];
  else ENV.rest = [SQUARE[0], 0, SQUARE[2], 0];
}
function boltPath() { const p = V.add(R.eye, V.add(V.mul(R.fwd, rr(60, 120)), V.add(V.mul(R.right, rr(-60, 60)), [0, rr(20, 40), 0]))); const pts = [p]; for (let i = 0; i < 7; i++) pts.push(V.add(pts[pts.length - 1], [rr(-6, 6), -rr(5, 9), rr(-6, 6)])); return pts; }

// ---- the payoff: Krampus bursts, the storm opens, and the lights of the whole village ignite in a wave from the great tree
function beginPayoff() {
  document.body.classList.add('payoff');
  const b = G.boss; b.alive = false; b.dying = true;
  G.payoff = { t: 0, wave: 0, from: R.eye.slice(), look0: V.add(R.eye, R.fwd), ign: 0, fw: 0, shown: false };
  G.slow = 0.25; G.flashT = 1; G.shake = 1.2;
  for (const e of G.foes) e.alive = false; G.foes = []; for (const s of G.shots) endShot(s); G.shots = []; G.threat = 0;
  SFX.boom(1.2); setTimeout(() => SFX.boom(1), 250); SFX.roar(2.6);
  const c = V.add(b.p, [0, 7, 0]);
  for (let i = 0; i < 14; i++) debris(i % 3 ? M.chip.fur : M.chip.coal, V.add(c, [rr(-2, 2), rr(-3, 3), rr(-2, 2)]), [rr(-10, 10), rr(4, 16), rr(-10, 10)], 1.6, 5);
  sparks(c, 80, GOLD, 22); puff(c, 30, BADC, 12, 1, 1.4, { shape: 0, drag: 2 }); flare(c, 30, [1, 0.9, 0.7], 1);
  $('boss').classList.remove('on'); music('');
}
const PAY_EYE = [SQUARE[0] + 30, 118, SQUARE[2] + 175], PAY_LOOK = [SQUARE[0] - 4, 4, SQUARE[2] - 30];
function payoffCam(dt) {
  const P = G.payoff, k = sstep(1.2, 6.5, P.t);
  const mid = V.add(V.lerp(P.from, PAY_EYE, 0.5), [0, 20, 0]);
  const eye = bez(P.from, mid, PAY_EYE, k), look = V.sub(V.lerp(P.look0, PAY_LOOK, sstep(0.8, 5, P.t)), eye);
  return { eye, look };
}
function payoffUpdate(dt) {
  const P = G.payoff; P.t += dt;
  G.slow = P.t < 1.1 ? 0.3 : damp(G.slow, 1, 3, dt);
  if (P.t > 0.6 && G.boss) G.boss.dying = false;
  if (P.t > 2.2 && !P.music) { P.music = true; music('win'); banner('The storm breaks', 'Light up Christmas!'); }
  // the wave
  if (P.t > 3.4) { P.wave = Math.min(480, P.wave + dt * lerp(30, 110, sstep(3.4, 7, P.t))); if (!P.chimed) { P.chimed = true; SFX.chime(); } }
  const ring = Math.floor(P.wave / 22); if (ring > P.ign) { P.ign = ring; SFX.ignite(ring); }
  // fireworks over the square once the wave is out
  if (P.t > 4.5) { P.fw -= dt; if (P.fw <= 0) { P.fw = rr(0.25, 0.6); firework(); } }
  if (P.t > 5.6 && !P.saved) { P.saved = true; banner('Christmas Eve', 'The night is saved!'); }
  if (P.t > 12.5 && !P.shown) { P.shown = true; showResults(); }
}
function firework() {
  const p = [SQUARE[0] + rr(-40, 40), rr(35, 60), SQUARE[2] + rr(-40, 30)], cols = [RED, GOLD, BADG, [0.3, 0.6, 1], [1, 0.5, 0.9], WHITE], c = cols[Math.floor(rr(0, cols.length))];
  puff(p, 50, c, rr(14, 22), 0.9, 1.6, { shape: 3, g: 4, drag: 1.6, grow: 0.6 }); flare(p, 14, c, 0.6); SFX.pop();
}

// ---- results
function rank() {
  const acc = G.shots_hit / Math.max(1, G.shots_fired);
  let r = G.score >= 150000 ? 0 : G.score >= 110000 ? 1 : G.score >= 70000 ? 2 : 3;
  if (acc > 0.75 && r > 0) r--;
  r = Math.min(3, r + G.continues);
  return ['S · Nicest of All', 'A · Very Nice', 'B · Nice', 'C · A Little Naughty'][r];
}
function showResults() {
  G.mode = 'results'; document.body.className = document.body.className.replace(/\bplay\b/, 'card');
  const acc = Math.round(100 * G.shots_hit / Math.max(1, G.shots_fired));
  $('resScore').textContent = G.score.toLocaleString('en-US');
  $('resRank').textContent = 'Rank ' + rank();
  const rows = [['Accuracy', acc + '%'], ['Weak-point hits', G.weak_hits], ['Best streak', G.best], ['Toys freed', G.kills], ['Presents & props', G.props_hit], ['Hits taken', G.taken]];
  if (G.continues) rows.push(['Continues', G.continues]);
  $('resTab').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
  $('res').classList.remove('hide');
}

// ---- HUD (DOM, updated only when something changed)
const hud = { dirty: true, heartPop: -1, xt: 0, xc: '', callT: 0, banT: 0 };
function hudUpdate(dt) {
  // crosshair
  const cr = $('cross'); cr.style.transform = `translate3d(${IN.ax}px, ${IN.ay}px, 0)`;
  hud.xt -= dt; const xc = hud.xt > 0 ? hud.xc : '';
  const tgt = G.mode === 'play' && hoverTarget();
  const cls = [xc, G.reloadT > 0 ? 'rel' : '', !xc && tgt ? (tgt.kind === 'shot' ? 'shot' : 'foe') : ''].filter(Boolean).join(' ');
  if (cr.className !== cls) cr.className = cls;
  if (G.reloadT > 0) cr.style.setProperty('--p', (1 - G.reloadT / GUNS[0].reload).toFixed(3));
  if (G.gun === 1) $('pwFill').style.transform = `scaleX(${sat(G.powerT / POWER_T).toFixed(3)})`;
  // call-outs and banner
  if (hud.callT > 0) { hud.callT -= dt; if (hud.callT <= 0) $('call').classList.remove('on'); }
  if (hud.banT > 0) { hud.banT -= dt; if (hud.banT <= 0) $('banner').classList.remove('on'); }
  $('hurt').style.opacity = (G.hurt * 0.9).toFixed(3); $('flash').style.opacity = (Math.min(1, G.flashT) * (REDUCED ? 0.25 : 0.85)).toFixed(3);
  $('bossFill').style.transform = `scaleX(${G.bossFill.toFixed(3)})`;
  if (!hud.dirty) return; hud.dirty = false;
  $('scoreV').textContent = G.score.toLocaleString('en-US');
  const m = mult(); $('multV').textContent = G.streak >= 2 ? `x${m} · streak ${G.streak}` : ''; $('multV').className = 'm' + (m >= 3 ? ' hot' : '');
  let hh = '';
  for (let i = 0; i < G.maxHearts; i++) hh += `<div class="heart${i < G.hearts ? '' : ' off'}${i === hud.heartPop ? ' pop' : ''}"></div>`;
  $('hearts').innerHTML = hh; hud.heartPop = -1;
  const g = GUNS[G.gun]; $('gunN').textContent = g.name; $('gunN').className = 'n' + (G.gun ? ' sg' : '');
  $('gun').classList.toggle('pw', G.gun === 1);
  if (G.gun === 0) { let am = ''; for (let i = 0; i < g.mag; i++) am += `<i${i < G.ammo ? '' : ' class="e"'}></i>`; $('ammo').innerHTML = am; }
  $('lowAmmo').classList.toggle('on', G.gun === 0 && (G.reloadT > 0 || G.ammo <= 0));
}
function hoverTarget() { const h = raycast(R.eye, screenRay(IN.ax, IN.ay)); return h && (h.kind === 'foe' || h.kind === 'shot' || (h.kind === 'boss' && h.h.weak)) ? h : null; }
function xhair(c) { hud.xc = c; hud.xt = c === 'weak' ? 0.14 : 0.08; }
function callout(html, t = 2) { const el = $('call'); el.innerHTML = html; el.classList.add('on'); hud.callT = t; }
function banner(k, t) { $('bannerK').textContent = k; $('bannerT').textContent = t; $('banner').classList.add('on'); hud.banT = 2.6; }
// score popups: a small pool of DOM labels pinned to world points
const POPS = [];
function popup(p, text, cls = '') {
  let o = POPS.find(q => q.life <= 0);
  if (!o) { if (POPS.length >= 16) o = POPS.reduce((a, b) => a.life < b.life ? a : b); else { const el = document.createElement('div'); el.className = 'pop'; $('pops').appendChild(el); o = { el, life: 0 }; POPS.push(o); } }
  o.p = p.slice(); o.life = 0.9; o.max = 0.9; o.el.textContent = text; o.el.className = 'pop ' + cls;
}
function popsUpdate(dt) {
  for (const o of POPS) {
    if (o.life <= 0) continue; o.life -= dt;
    const q = project(o.p), u = 1 - o.life / o.max;
    if (!q || o.life <= 0) { o.el.style.opacity = 0; continue; }
    o.el.style.opacity = (u < 0.15 ? u / 0.15 : 1 - sstep(0.6, 1, u)).toFixed(2);
    o.el.style.transform = `translate3d(${(q[0]).toFixed(1)}px, ${(q[1] - 20 - u * 40).toFixed(1)}px, 0) translate(-50%, -50%) scale(${(1 + (1 - Math.min(1, u * 5)) * 0.4).toFixed(2)})`;
  }
}

// ---- sections: banners, music, checkpoints
function sectionUpdate() {
  if (G.boss || G.payoff) return;
  let i = 0; for (let k = 0; k < SECTIONS.length - 1; k++) if (G.s >= SECTIONS[k].s) i = k;
  if (i !== G.sec) { G.sec = i; const S = SECTIONS[i]; banner(S.k, S.name); music(i >= 3 ? 'storm' : 'ride'); if (i === 3) SFX.whoosh(); }
  if (G.s >= RAIL.len - 0.3 && !G.boss) { G.sec = 4; startBoss(); }
}

// ---- draw: everything dynamic, the gun in your hands
function drawWorld() {
  R.dyn.reset(); R.vm.reset(); R.sb.reset(); R.pl.length = 0;
  for (const L of G.lights) pointLight(L.p, L.r, L.c, L.life / L.max);
  const eye = R.eye;
  for (const e of G.foes) drawFoe(e);
  for (const s of G.shots) drawShot(s);
  for (const o of G.props) {
    if (!o.alive) { o.hits.length = 0; continue; }
    const dx = o.p[0] - eye[0], dz = o.p[2] - eye[2], d2 = dx * dx + dz * dz + (o.p[1] - eye[1]) ** 2;
    if (d2 > 120 * 120 || !inFront(o.p, -3)) { o.hits.length = 0; continue; }
    drawProp(o);
  }
  for (const k of G.pickups) drawPickup(k);
  for (const d of G.debris) drawDebris(d);
  if (G.boss) { drawBoss(); if (G.boss.alive) pointLight(V.add(G.boss.p, V.add(V.mul(V.norm(V.sub(R.eye, G.boss.p)), 12), [0, 9, 0])), 34, [0.55, 0.4, 0.8], 1); }
  if (G.reveal > 0) drawRevealKrampus(G.reveal);
  drawTreeStar();
  // your snowballs and pellets
  for (const m of G.mine) {
    const u = Math.min(1, m.t / Math.max(0.01, m.dur)), p = V.lerp(m.a, m.b, u);
    if (m.big) { streak(V.lerp(m.a, m.b, Math.max(0, u - 0.25)), p, 0.05, 1, 0.5, 0.6, 0); spr(p, 0.18, 1, 0.9, 0.9, 0, 0); }
    else { M4.trs(_a, p[0], p[1], p[2], 0, 0, 0, 1); putMesh(R.dyn, M.mine, _a); streak(V.lerp(m.a, m.b, Math.max(0, u - 0.2)), p, 0.06, 0.8, 0.9, 1, 0); }
  }
  drawParts();
  drawClouds();
  if (G.bolt && G.flash > 0.3) { const k = G.flash; for (let i = 0; i < G.bolt.length - 1; i++) streak(G.bolt[i], G.bolt[i + 1], 1.2, 0.8 * k, 0.85 * k, 1 * k, 0); }
  drawViewModel();
}
function drawTreeStar() {
  const p = [SQUARE[0], 21.4, SQUARE[2]], q = G.payoff ? sstep(0, 25, G.payoff.wave) : 0;
  const d = V.dist(R.eye, p); if (d > 600) return;
  M4.trs(_a, p[0], p[1], p[2], G.t * 0.6, 0, 0, 3.2); putMesh(R.dyn, M.starP, _a, 0, q > 0 ? q * 1.5 : -0.6);
  const c = q > 0 ? GOLD : BADC; spr(p, 4 + q * 9, c[0], c[1], c[2], 0, 0); if (q > 0) spr(p, 6 + q * 8, 1, 0.9, 0.6, 0, 3, G.t * 0.3);
}
function drawClouds() {
  const k = G.payoff ? 1 - sstep(0.5, 4, G.payoff.t) : sstep(sAt(17), sAt(19), G.s) || (G.boss ? 1 : 0);
  if (k <= 0.01) return;
  const eye = R.eye, fl = G.flash;
  for (const c of CLOUDS) {
    const dx = c[0] - eye[0], dy = c[1] - eye[1], dz = c[2] - eye[2], d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > 320 * 320 || d2 < c[3] * c[3] * 0.8) continue;
    if (dx * R.fwd[0] + dy * R.fwd[1] + dz * R.fwd[2] < -c[3]) continue;
    const sh = c[4] * 0.3 + 0.12 + fl * 0.4, a = 0.82 * k * Math.min(1, Math.sqrt(d2) / 30);
    spr(c, c[3], sh * 0.85, sh * 0.75, sh * 1.1 + 0.05, a, 4, c[3]);
  }
}
const _v = M4.make(), _v2 = M4.make();
function drawViewModel() {
  if (G.payoff || G.mode === 'results') return;
  const S = vmScale(), r = R.right, u = R.up, f = R.fwd, back = V.mul(f, -1);
  const reload = G.reloadT > 0 ? Math.sin(sat(1 - G.reloadT / GUNS[0].reload) * PI) : 0, sw = G.swapT > 0 ? Math.sin(sat(G.swapT / 0.28) * PI) : 0;
  const dip = reload * 0.18 + sw * 0.3, nx = IN.ax / R.W - 0.5, ny = IN.ay / R.H - 0.5;
  // G.vm (set by tools/cover.mjs) places the gun for a still: { fx, fy, s, yaw, pitch }
  const o = G.vm, z = 0.9, fx = (o ? o.fx : IN.touch && R.aspect < 1 ? 0.4 : 0.56) + nx * 0.08, fy = (o ? o.fy : IN.touch ? -0.82 : -0.74) - dip * 2 + Math.sin(G.t * 1.9) * 0.01, gx = fx * S.x * z, gy = fy * S.y * z, gz = z + G.kick * 0.06;
  const p = viewPt(fx, fy, gz);
  // the gun turns toward the crosshair
  const aim = screenRay(IN.ax, IN.ay), yaw = Math.atan2(V.dot(aim, r), V.dot(aim, f)) - Math.atan2(gx, gz) * 0.7, pitch = Math.atan2(V.dot(aim, u), V.dot(aim, f)) - Math.atan2(gy, gz) * 0.6;
  M4.basis(_v, p, r, u, back, o ? o.s : 0.42);
  M4child(_v2, _v, 0, 0, 0, -yaw + (o && o.yaw || 0), pitch + (o && o.pitch || 0) + G.kick * 0.25 - reload * 0.9, reload * 0.6);
  putMesh(R.vm, G.gun ? M.shotgun : M.blaster, _v2);
  if (G.kick > 0.2) { const mz = M4.pt(_v2, 0, 0.02, G.gun ? -0.72 : -0.48); spr(mz, 0.08 * G.kick + 0.03, 1, 0.9, 0.7, 0, 3, G.t * 20); }
  // the sleigh's sides and Santa up front, mostly below the frame
  for (const s of [-1, 1]) { M4.basis(_v, viewPt(s * 1.0, -1.16, 1.6), r, u, back, 0.55); M4child(_v2, _v, 0, 0, 0, s * 0.1, 0, s * -0.12); putMesh(R.vm, M.sleighL, _v2); }
  M4.basis(_v, viewPt(-0.6, -1.02 + Math.abs(Math.sin(G.t * 3.8)) * 0.012, 3.2), r, u, back, 0.75); M4child(_v2, _v, 0, 0, 0, 0.25, 0, Math.sin(G.t * 1.9) * 0.05); putMesh(R.vm, M.santa, _v2);
}

// ---- the frame
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PERF = { frames: 0, acc: 0, fps: 60, ms: 16.7, last: 0, slowT: 0 };
function frame(now) {
  requestAnimationFrame(frame);
  const raw = PERF.last ? (now - PERF.last) / 1000 : 1 / 60; PERF.last = now;
  const rdt = Math.min(0.05, raw);
  PERF.acc += raw; PERF.frames++; if (PERF.acc >= 0.5) { PERF.fps = Math.round(PERF.frames / PERF.acc); PERF.ms = +(PERF.acc / PERF.frames * 1000).toFixed(1); PERF.acc = 0; PERF.frames = 0; adaptRes(); }
  const t0 = performance.now();
  for (let i = 0; i < (G.fast || 1); i++) step(rdt);
  drawWorld();
  renderFrame(ENV, G.t);
  hudUpdate(rdt); popsUpdate(rdt); musicTick();
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}
function step(rdt) {
  const dt = rdt * G.slow;
  G.t += dt;
  if (G.mode === 'play') {
    const inp = takeInput();
    G.invul = Math.max(0, G.invul - rdt);
    if (!G.payoff) gunUpdate(rdt, inp); else takeInput();
    updateEncounters(dt); sectionUpdate(); stallUpdate(dt);
    if (G.boss) updateBoss(dt);
    if (G.payoff) payoffUpdate(rdt);
  } else if (G.mode === 'results') { takeInput(); if (G.payoff) payoffUpdate(rdt); }
  else takeInput();
  if (G.mode !== 'cont') {
    if (G.mode !== 'card') { updateFoes(dt); updateShots(dt); }
    updateProps(dt); updatePickups(dt); updateDebris(dt); updateParts(dt);
    for (const m of G.mine) m.t += dt; G.mine = G.mine.filter(m => m.t < m.dur + 0.02);
    for (const L of G.lights) L.life -= dt; G.lights = G.lights.filter(L => L.life > 0);
  }
  G.shake = Math.max(0, G.shake - rdt * 2.2); G.hurt = Math.max(0, G.hurt - rdt * 2); G.flashT = Math.max(0, G.flashT - rdt * 1.6);
  if (G.mode === 'card') cardCam(rdt); else cameraUpdate(dt);
  envUpdate(rdt);
}
// dead time: the sleigh crawling at an encounter with nothing on screen to shoot (measured, so tests can keep it low)
function stallUpdate(dt) {
  if (G.boss || G.payoff || G.speed > 2.5) { if (G.stallRun > 1.5 && DEV) (G.stallLog ||= []).push(`${G.stallWhere} ${G.stallRun.toFixed(1)}s ${G.stallWhy} -> drove on`); G.stallRun = 0; return; }
  const busy = G.foes.some(e => e.alive && onScreen(e.p)) || G.shots.some(q => q.alive) || G.props.some(o => o.air && o.alive);
  if (busy) { if (G.stallRun > 1.5 && DEV) (G.stallLog ||= []).push(`${G.stallWhere} ${G.stallRun.toFixed(1)}s ${G.stallWhy}`); G.stallRun = 0; return; }
  if (!G.stallRun) { G.stallWhere = SECTIONS[Math.max(0, G.sec)].id + '@' + G.s.toFixed(0); }
  G.stallWhy = G.foes.filter(e => e.alive).map(e => e.type + ':' + e.state + (e.offT > 0 ? '(off)' : '')).join(',') || (G.active.map(A => 'enc t' + A.t.toFixed(1) + ' next ' + A.next + '/' + (A.def.spawns || []).length).join(',') || 'no enc');
  G.stallRun = (G.stallRun || 0) + dt; G.stall += dt; if (G.stallRun > G.stallMax) { G.stallMax = G.stallRun; G.stallAt = SECTIONS[Math.max(0, G.sec)].id + '@' + G.s.toFixed(0); }
}
// behind the start card: a slow drift through the yard
function cardCam(dt) {
  G.cardT = (G.cardT || 0) + dt;
  const s = 24 + (G.cardT * 3) % 120, eye = V.add(railAt(s), [0, 2, 0]), look = V.sub(railAt(s + 20), eye);
  look[1] -= 4; setCamera(eye, V.norm(look), _up);
}
// drop the resolution a step when frames run long (phones), raise it back when there is room
function adaptRes() {
  if (G.mode !== 'play') return;
  if (PERF.ms > 19 && R.scale > 0.55) { PERF.slowT++; if (PERF.slowT >= 2) { R.scale = Math.max(0.55, R.scale - 0.15); resize(); PERF.slowT = 0; } }
  else PERF.slowT = 0;
}

function startGame() {
  audioUnlock();
  resetRun();
  G.mode = 'play'; document.body.className = 'play' + (IN.touch ? ' touch' : ''); G.bossCam = undefined;
  $('card').classList.add('hide'); $('res').classList.add('hide'); $('cont').classList.add('hide');
  music('ride'); IN.fire = false; IN.drag = null; IN.fingers.clear();
}

window.stats = () => {
  const vis = [];
  for (const e of G.foes) if (e.alive && e.hits.length) { const q = project(e.hits[e.type === 'snow' ? 0 : Math.min(1, e.hits.length - 1)].c); if (q && q[0] > 0 && q[0] < R.W && q[1] > 0 && q[1] < R.H) vis.push({ type: e.type, state: e.state, x: Math.round(q[0]), y: Math.round(q[1]), weak: (() => { const w = project(e.hits[0].c); return w ? [Math.round(w[0]), Math.round(w[1])] : null; })() }); }
  for (const s of G.shots) if (s.alive) { const q = project(s.p); if (q) vis.push({ type: 'shot:' + s.kind, x: Math.round(q[0]), y: Math.round(q[1]) }); }
  const b = G.boss;
  return {
    mode: G.mode, section: SECTIONS[Math.max(0, G.sec)].id, s: +G.s.toFixed(1), railLen: +RAIL.len.toFixed(1), speed: +G.speed.toFixed(2),
    score: G.score, streak: G.streak, best: G.best, mult: mult(), hearts: G.hearts, gun: GUNS[G.gun].id, ammo: G.gun ? null : G.ammo, power: +G.powerT.toFixed(2), reloading: G.reloadT > 0, specials: G.specials,
    foes: G.foes.filter(e => e.alive).length, shotsInFlight: G.shots.length, threat: G.threat, props: G.props.filter(o => o.alive && !o.broken).length, encounters: G.active.length, encI: G.encI,
    targets: vis, fired: G.shots_fired, hit: G.shots_hit, weakHits: G.weak_hits, kills: G.kills, taken: G.taken, hurtBy: G.hurtBy.slice(-12), stall: { total: +G.stall.toFixed(1), longest: +G.stallMax.toFixed(1), at: G.stallAt, log: DEV ? (G.stallLog || []).slice(-40) : [] }, continues: G.continues,
    boss: b ? { phase: b.phase, state: b.state, hp: bossHP(), max: BOSS_MAX, horns: b.horns.slice(), lantern: b.lantern, heart: b.heart, alive: b.alive, weak: (b.hits.filter(h => h.weak).map(h => { const q = project(h.c); return q ? [Math.round(q[0]), Math.round(q[1]), h.part] : null; })) } : null,
    payoff: G.payoff ? { t: +G.payoff.t.toFixed(2), wave: +G.payoff.wave.toFixed(1) } : null,
    results: G.mode === 'results' ? { score: $('resScore').textContent, rank: $('resRank').textContent } : null,
    aim: [Math.round(IN.ax), Math.round(IN.ay)], touch: IN.touch, shake: REDUCED ? 0 : +G.shake.toFixed(3), flash: +(Math.min(1, G.flashT) * (REDUCED ? 0.25 : 0.85)).toFixed(3),
    audio: audioState(), route: routeState(), session: navigator.audioSession ? navigator.audioSession.type : 'none', music: MUS.name,
    perf: { fps: PERF.fps, frameMs: PERF.ms, cpuMs: PERF.cpu, drawCalls: R.draws, tris: Math.round(R.tris), dynVerts: R.dyn.n, sprites: R.sb.n, bulbs: R.lightN, staticTris: Math.round(R.statN / 3), dpr: +R.dpr.toFixed(2), scale: +R.scale.toFixed(2), canvas: [R.cv.width, R.cv.height] },
  };
};
