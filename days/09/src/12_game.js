// =====================================================================================
//  The game: state, the chase camera (and the Big One's side shot), light by time of day,
//  the HUD and trick call-outs, teaching call-outs, the payoff burst, the finish and results,
//  the attract ride behind the start card, and the frame loop.
// =====================================================================================
const G = {
  mode: 'card', t: 0, P: null, S: null, bot: null, scale: 1, fast: 1, acc: 0, cam: null, shake: 0, flashT: 0, hype: 0, taught: {}, sec: '', big: null, payoff: null,
  finishT: 0, shown: 0, runT: 0, slowK: 1, trickT: 0, burstT: 0, callT: 0, banT: 0, attractN: 0, last: null,
};
function resetRun(z = RUN.start, u = 0) {
  G.P = newRider(z, u); G.S = newScore(); G.t = 0; G.acc = 0; G.shake = 0; G.flashT = 0; G.hype = 0; G.taught = {}; G.sec = ''; G.big = null; G.payoff = null;
  G.finishT = 0; G.shown = 0; G.runT = 0; G.slowK = 1; G.trickT = 0; G.burstT = 0; G.last = null; G.resK = 0;
  FX.parts.length = 0; FX.trail.length = 0;
  G.cam = null; hud.dirty = true;
  for (const id of ['trick', 'burst', 'call', 'banner']) $(id).classList.remove('on');
}
// ---- light by time of day: the sun sinks as you go down the run
const ENV_D = { top: hexc('#3d8ee8'), hor: hexc('#cfe8ff'), fog: [0.84, 0.91, 0.99], sky: [0.6, 0.7, 0.92], ground: [0.64, 0.66, 0.74], sunCol: [0.42, 0.34, 0.2], sunGlow: [1, 0.92, 0.72], cloud: [1, 1, 1], track: [0.74, 0.8, 0.94], glint: 1, el: 50, az: 2.35 };
const ENV_G = { top: hexc('#4c66c8'), hor: hexc('#ffc58e'), fog: [0.98, 0.83, 0.7], sky: [0.56, 0.56, 0.8], ground: [0.66, 0.55, 0.52], sunCol: [0.66, 0.38, 0.13], sunGlow: [1, 0.55, 0.25], cloud: [1, 0.84, 0.78], track: [0.84, 0.74, 0.78], glint: 0.7, el: 11, az: 0.95 };
const ENV = { fogD: 0.0021, flash: 0, bulbs: 0.6, sunDir: [0, 1, 0] };
function envUpdate(z) {
  const k = Math.pow(sstep(250, 1780, z), 1.15);
  for (const key in ENV_D) { const a = ENV_D[key], b = ENV_G[key]; ENV[key] = Array.isArray(a) ? V.lerp(a, b, k) : lerp(a, b, k); }
  const el = ENV.el * DEG, az = ENV.az;
  ENV.sunDir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  ENV.flash = Math.min(1, G.flashT) * (REDUCED ? 0.12 : 0.45);
  ENV.bulbs = G.payoff ? lerp(0.8, 1.8, sat(G.payoff.t / 2)) : 0.4 + k * 0.5;
}

// ---- the chase camera
const UP = [0, 1, 0];
function cameraUpdate(dt) {
  const P = G.P, sp = speedOf(P), vh = [P.v[0], 0, P.v[2]], vl = Math.hypot(vh[0], vh[2]);
  const pf = sat((1 / R.aspect - 1) / 1.1);
  if (!G.cam) { const d = runDir(P.p[2]); G.cam = { dir: d, eye: V.add(V.mad(P.p, d, -6), [0, 2.4, 0]), look: V.mad(P.p, d, 6), roll: 0, side: 0, orbit: 0 }; }
  const c = G.cam;
  if (P.ground && vl > 1.2 && P.state === 'ride') { const want = [vh[0] / vl, 0, vh[2] / vl], k = 1 - Math.exp(-3.4 * dt); c.dir = V.norm(V.lerp(c.dir, want, k)); }
  else if (!P.ground && vl > 1) { const want = [vh[0] / vl, 0, vh[2] / vl]; c.dir = V.norm(V.lerp(c.dir, want, 1 - Math.exp(-0.8 * dt))); }
  const dir = c.dir, air = !P.ground;
  // portrait screens: a higher camera pitched further down, so the slope ahead fills the tall frame
  const dist = lerp(5.4, 7.4, sat(sp / 22)) + pf * 1.2, hgt = 2.15 + pf * 4.2 + (air ? 0.6 : 0);
  let eyeT = V.add(V.mad(P.p, dir, -dist), [0, hgt, 0]);
  let lookT = V.add(V.mad(P.p, dir, (5 + sp * 0.18) * (1 - 0.2 * pf)), [0, 0.6 - pf * 2.6, 0]);
  // the Big One: swing out to a low three-quarter side shot while the rider is in the air
  const side = [dir[2], 0, -dir[0]];
  c.side = damp(c.side, G.big && G.big.air ? 1 : 0, G.big && G.big.air ? 2.2 : 1.4, dt);
  if (c.side > 0.001) {
    const k = sstep(0, 1, c.side), eyeS = V.add(V.add(V.mad(P.p, side, 9.5), V.mul(dir, -4.5)), [0, 0.6, 0]), lookS = V.add(V.mad(P.p, dir, 2.5), [0, 0.6, 0]);
    eyeT = V.lerp(eyeT, eyeS, k); lookT = V.lerp(lookT, lookS, k);
  }
  // finish: a slow orbit round the rider
  if (G.mode === 'finish' || (G.mode === 'results' && G.finishT > 0)) {
    const res = G.mode === 'results' ? 1 : 0; G.resK = damp(G.resK || 0, res, 1.5, dt);
    c.orbit += dt * 0.25; const a = 0.6 + c.orbit, r = lerp(7.5, 12, G.resK), o = [Math.sin(a) * r, lerp(2.6, 3.4, G.resK), -Math.cos(a) * r];
    const k = sstep(0, 2, G.finishT); eyeT = V.lerp(eyeT, V.add(P.p, o), k); lookT = V.lerp(lookT, V.add(P.p, [0, lerp(0.8, 3.6, G.resK), 0]), k);
  }
  const ke = 1 - Math.exp(-(c.side > 0.05 ? 5 : 8) * dt), kl = 1 - Math.exp(-11 * dt);
  c.eye = V.lerp(c.eye, eyeT, ke); c.look = V.lerp(c.look, lookT, kl);
  const floor = groundH(c.eye[0], c.eye[2]) + 0.9; if (c.eye[1] < floor) c.eye[1] = floor;
  let eye = c.eye.slice(), look = V.sub(c.look, eye);
  if (G.camFix) { const o = G.camFix(P, c.dir); eye = o.eye; look = V.sub(o.look, eye); }   // tools/cover.mjs places the camera by hand
  if (G.shake > 0 && !REDUCED) { const k = G.shake * G.shake * 0.18; eye = V.add(eye, [rr(-k, k), rr(-k, k), rr(-k, k)]); }
  c.roll = damp(c.roll, P.ground ? -P.steer * sat(sp / 14) * 0.06 : 0, 4, dt);
  const fwd = V.norm(look), right = V.norm(V.cross(fwd, UP)), up = V.norm(V.add(UP, V.mul(right, Math.sin(c.roll))));
  const base = (60 + 10 * sat((sp - 8) / 14)) * DEG, minH = lerp(66, 52, pf) * DEG;
  const fovY = clamp(Math.max(base, 2 * Math.atan(Math.tan(minH / 2) / R.aspect)), 40 * DEG, lerp(100, 90, pf) * DEG);
  setCamera(eye, fwd, up, fovY);
  setShadow(V.add(P.p, V.mul([fwd[0], 0, fwd[2]], 26)), ENV.sunDir);
}

// ---- the frame's sim steps: physics, score, events
function simStep(dt, inp) {
  const P = G.P, S = G.S;
  riderStep(P, inp, dt);
  if (G.mode === 'play') { G.runT += dt; const b = scoreTick(S, P, dt); if (b) onBank(b, false); }
  for (const e of P.events) onEvent(e);
  if (G.mode === 'finish') { G.finishT += dt; const sp = speedOf(P); if (sp > 0.01) P.v = V.mul(P.v, Math.max(0, sp - (1.5 + sp * 0.35) * dt) / sp); }
}
function onEvent(e) {
  const P = G.P, S = G.S, play = G.mode === 'play';
  if (e.type === 'takeoff') {
    G.trickT = 0;
    if (e.perfect && play) callTrick('Perfect Pop', '', 'stomp', '');
    if (e.kick && e.kick.big && play) { G.big = { air: true, t: 0 }; G.callT = 0.01; SFX.cheer(0.08); G.hype = Math.max(G.hype, 0.7); }
    if (play && !G.taught.air) { G.taught.air = true; callout(IN.touch ? '<b>Hold a side</b> to spin · <b>swipe up / down</b> to flip · <b>let go</b> to land' : '<b>← →</b> spin · <b>↑ ↓</b> flip · <b>let go</b> to land straight', 3.0); }
  } else if (e.type === 'half') { SFX.swish(0.8 + e.n * 0.1); }
  else if (e.type === 'land') {
    landFx(P, e.grade, e.impact); SFX.land(e.grade); G.shake = Math.max(G.shake, e.grade === 'bail' ? 0.8 : sat(e.impact / 14) * 0.45);
    if (!play) return;
    const r = scoreLanding(S, e), tr = r.trick;
    const gText = { stomp: 'Stomped!', clean: 'Clean', sketchy: 'Sketchy', bail: 'Bail!' }[e.grade];
    const bigLand = G.big && e.air.kick && e.air.kick.big && e.grade !== 'bail';
    if (tr && !bigLand) { callTrick(tr.name + (tr.rep ? ' (again)' : ''), (e.grade === 'bail' ? '' : '+' + tr.pts.toLocaleString('en-US')) + (tr.big ? '  ×2 BIG ONE' : ''), e.grade, gText); SFX.trick(tr.halves + tr.flips * 2 + 1); }
    else if (!bigLand && (e.grade === 'sketchy' || e.grade === 'bail')) callTrick('', '', e.grade, gText);
    if (e.grade === 'bail') onLost(r.lost);
    if (r.banked) onBank(r.banked, r.big);
    if (e.grade === 'sketchy' && !G.taught.sketchy) { G.taught.sketchy = true; callout('Sketchy! <b>Let go sooner</b> to land straight', 2.6); }
    if (tr && e.grade !== 'bail' && !r.big && !G.taught.chain) { G.taught.chain = true; callout('Ride it out to <b>bank the combo</b>, or hit the next kicker to grow it', 3.2); }
    if (G.big) { G.big.air = false; bigLanding(e.grade, r); }
  } else if (e.type === 'bail') {
    if (e.why !== 'land') { SFX.bonk(); SFX.bail(); landFx(P, 'bail', 6); G.shake = 0.8; if (play) { const lost = scoreBail(S); callTrick(e.why === 'rock' ? 'Rock!' : 'Tree!', '', 'bail', 'Bail!'); onLost(lost); } }
    else SFX.bail();
    if (play && !G.taught.bail) { G.taught.bail = true; setTimeout(() => callout('Bails lose the combo. <b>Get up and go!</b>', 2.4), 900); }
  } else if (e.type === 'finish' && play) finishRun();
}
function onBank(v, big) {
  if (v <= 0) return;
  G.last = { v, big }; SFX.bank(G.S.maxMult);
  if (!big) burst('COMBO BANKED', '+' + v.toLocaleString('en-US'), 1.6);
}
function onLost(v) { if (v > 0) { SFX.lost(); burst('COMBO LOST', '−' + v.toLocaleString('en-US'), 1.3, true); } }
// ---- the Big One: the drum roll, slow motion, the burst
function bigLanding(grade, r) {
  G.big.done = true;
  if (grade === 'clean' || grade === 'stomp' || grade === 'sketchy') {
    const big = grade !== 'sketchy';
    G.payoff = { t: 0, v: r.banked, big, fw: 0.3, conf: 0 };
    G.slowK = 0.04; G.flashT = big ? 1 : 0.5; G.hype = 1; G.shake = 0.6;
    music('win'); SFX.fanfare(); SFX.cheer(big ? 0.16 : 0.1); SFX.confetti();
    const name = r.trick ? r.trick.name + ' · ' : '';
    burst(name + (big ? 'BIG ONE ×2' : 'BIG ONE · HALF BANKED'), '+' + r.banked.toLocaleString('en-US'), 4.5);
    confettiCannons();
  } else { G.payoff = { t: 0, v: 0, big: false, fw: 99, bail: true }; SFX.aww(); G.hype = 0.4; music('ride'); callout('So close! The crowd still loves you', 2.6); }
}
function confettiCannons() {
  const z = RUN.finish, c = clX(z);
  for (const s of [-1, 1]) { const x = c + s * 11, p = [x, snowH(x, z) + 5.6, z]; confetti(p, 110, [-s * 0.6, 1, -0.5], 10); }
  const P = G.P; confetti(V.add(P.p, [0, 3, 6]), 60, [0, 1, -0.3], 8);
}
function payoffUpdate(dt) {
  const Y = G.payoff; if (!Y) return; Y.t += dt;
  if (Y.bail) return;
  if (Y.t > 0.18 && G.slowK < 1) G.slowK = Math.min(1, G.slowK + dt * 2.5);
  Y.fw -= dt; if (Y.t < 9 && Y.fw <= 0 && Y.big !== null) { Y.fw = rr(0.25, 0.55) * (Y.big ? 1 : 1.8); const c = G.cam, f = V.norm([c.look[0] - c.eye[0], 0, c.look[2] - c.eye[2]]), sd = [f[2], 0, -f[0]], L = V.add(V.add(V.mad(c.eye, f, rr(60, 85)), V.mul(sd, rr(-32, 32))), [0, rr(16, 30), 0]); firework(L); }
  Y.conf += dt; if (Y.conf > 0.7 && Y.t < 4) { Y.conf = 0; const z = RUN.finish, c = clX(z); for (const s of [-1, 1]) confetti([c + s * 11, snowH(c + s * 11, z) + 5.6, z], 30, [-s * 0.6, 1, -0.4], 9); }
}
// ---- the finish and the results
function finishRun() {
  G.mode = 'finish'; G.finishT = 0.001; document.body.classList.remove('play');
  if (G.S.pot > 0) { const v = bank(G.S, 1); onBank(v, false); }
  if (!G.payoff) { SFX.cheer(0.12); G.hype = Math.max(G.hype, 0.8); }
  setTimeout(() => { if (G.mode === 'finish') showResults(); }, G.payoff && !G.payoff.bail ? 4200 : 3000);
}
const RANKS = [[70000, 'S · Shred Legend'], [42000, 'A · Ripper'], [25000, 'B · Shredder'], [12000, 'C · Little Shredder'], [0, 'D · Snow Bunny']];
const rankOf = s => RANKS.find(r => s >= r[0])[1];
function showResults() {
  G.mode = 'results'; const S = G.S;
  $('resScore').textContent = S.score.toLocaleString('en-US'); $('resRank').textContent = 'Rank ' + rankOf(S.score);
  const B = S.bigOne;
  $('resT').textContent = B && (B.grade === 'clean' || B.grade === 'stomp') ? 'Stuck the Big One!' : B && B.grade === 'sketchy' ? 'Rode away from the Big One!' : B ? 'So close on the Big One!' : 'Made it to the lodge!';
  const m = Math.floor(G.runT / 60), s = Math.floor(G.runT % 60);
  const rows = [['Best trick', S.best ? `${S.best.name} (${S.best.pts.toLocaleString('en-US')})` : '-'], ['Biggest air', S.bigAir.toFixed(1) + ' s'], ['Best combo', S.bestCombo.toLocaleString('en-US')], ['Clean landings', `${S.cleans} / ${S.landings}`], ['Bails', S.bails], ['Time', `${m}:${String(s).padStart(2, '0')}`]];
  $('resTab').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
  $('res').classList.remove('hide');
}

// ---- HUD (DOM, written only when something changed)
const hud = { dirty: true, score: -1, combo: '', spd: -1, prog: -1, chain: -1, charge: -1 };
function hudUpdate(dt) {
  const P = G.P, S = G.S;
  if (G.trickT > 0) { G.trickT -= dt; if (G.trickT <= 0) $('trick').classList.remove('on'); }
  if (G.burstT > 0) { G.burstT -= dt; if (G.burstT <= 0) $('burst').classList.remove('on'); }
  if (G.callT > 0) { G.callT -= dt; if (G.callT <= 0) $('call').classList.remove('on'); }
  if (G.banT > 0) { G.banT -= dt; if (G.banT <= 0) $('banner').classList.remove('on'); }
  $('flash').style.opacity = (Math.min(1, G.flashT) * (REDUCED ? 0.2 : 0.7)).toFixed(3);
  if (G.mode !== 'play' && G.mode !== 'finish') return;
  // live spin and flip readout while in the air
  if (P.air && (Math.abs(P.air.spin) > 0.6 * PI || Math.abs(P.air.flip) > 0.6 * TAU) && G.mode === 'play') {
    const txt = trickParts(P.air).name;
    if (txt && $('trickN').textContent !== txt) { $('trickN').textContent = txt; $('trickP').textContent = ''; $('trickG').textContent = ''; $('trickG').className = 'g'; $('trick').classList.add('on'); $('trick').classList.remove('pop'); G.trickT = 0.5; }
  }
  G.shown = G.shown < S.score ? Math.min(S.score, G.shown + Math.max(40, (S.score - G.shown) * 6 * dt)) : S.score;
  const sc = Math.round(G.shown); if (sc !== hud.score) { hud.score = sc; $('scoreV').textContent = sc.toLocaleString('en-US'); }
  const cb = S.pot > 0 ? `${S.pot.toLocaleString('en-US')} <b>×${Math.max(1, S.mult)}</b>` : '';
  if (cb !== hud.combo) { hud.combo = cb; $('comboV').innerHTML = cb; $('combo').classList.toggle('on', !!cb); }
  $('combo').classList.toggle('air', !!(P.air && P.air.kick));
  const ch = S.pot > 0 ? +(sat(S.chainT / PHYS.chain)).toFixed(3) : 0; if (ch !== hud.chain) { hud.chain = ch; $('chainFill').style.transform = `scaleX(${P.air && P.air.kick ? 1 : ch})`; }
  const kmh = Math.round(speedOf(P) * 3.6); if (kmh !== hud.spd) { hud.spd = kmh; $('spdV').textContent = kmh; }
  const pr = +(sat((P.p[2] - RUN.start) / (RUN.finish - RUN.start)) * 100).toFixed(1); if (pr !== hud.prog) { hud.prog = pr; $('barFill').style.width = pr + '%'; }
  const cg = P.charging ? +P.charge.toFixed(2) : 0; if (cg !== hud.charge) { hud.charge = cg; $('charge').classList.toggle('on', cg > 0); $('chargeFill').style.transform = `scaleX(${cg})`; $('jump').style.setProperty('--c', cg); }
  const st = IN.bot ? 0 : readSteerVisual(); $('zl').classList.toggle('on', st < 0); $('zr').classList.toggle('on', st > 0);
}
function readSteerVisual() { let s = 0; for (const p of IN.ptr.values()) if (!p.f) s += p.side; return s; }
function callTrick(name, pts, grade, gText) {
  $('trickN').textContent = name; $('trickP').textContent = pts; $('trickG').textContent = gText || ''; $('trickG').className = 'g ' + grade;
  const el = $('trick'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('on', 'pop'); G.trickT = name ? 1.7 : 1.1;
}
function burst(k, v, t, bad) { $('burstK').textContent = k; $('burstV').textContent = v; $('burstV').style.color = bad ? '#ff5a6a' : ''; $('burst').classList.add('on'); G.burstT = t; }
function callout(html, t = 2.4) { $('call').innerHTML = html; $('call').classList.add('on'); G.callT = t; }
function banner(k, t) { $('bannerK').textContent = k; $('bannerT').textContent = t; $('banner').classList.add('on'); G.banT = 2.6; }
// sections, the first kicker and the Big One's build-up
function progressUpdate() {
  const P = G.P, z = P.p[2], s = sectionAt(z);
  if (s.id !== G.sec) { G.sec = s.id; if (s.k) { banner(s.k, s.name); SFX.blip(); } }
  if (!G.taught.carve && G.runT > 0.6) { G.taught.carve = true; callout(IN.touch ? '<b>Hold left or right</b> to carve' : '<b>A / D</b> or <b>← →</b> to carve', 2.6); }
  const k0 = KICKERS[0];
  if (!G.taught.kick && z > k0.z0 - 45) { G.taught.kick = true; callout(IN.touch ? 'Kicker! <b>Hold JUMP</b> on the ramp: it pops at the lip' : 'Kicker! <b>Hold Space</b> on the ramp: it pops at the lip', 3.2); }
  if (!G.taught.big && z > BIG.z - 140) { G.taught.big = true; banner('Here it comes', 'THE BIG ONE'); callout('Save your <b>biggest spin</b> for it!', 3.2); music('big'); G.hype = 0.4; }
}

// ---- draw
const _R = M4.make(), _R2 = M4.make(), _R3 = M4.make();
// rotation by angle a about the unit axis k through the point piv (column-major, like M4)
function flipMat(o, k, piv, a) {
  const c = Math.cos(a), s = Math.sin(a), t = 1 - c, [x, y, z] = k;
  o[0] = t * x * x + c; o[1] = t * x * y + s * z; o[2] = t * x * z - s * y; o[3] = 0;
  o[4] = t * x * y - s * z; o[5] = t * y * y + c; o[6] = t * y * z + s * x; o[7] = 0;
  o[8] = t * x * z + s * y; o[9] = t * y * z - s * x; o[10] = t * z * z + c; o[11] = 0;
  o[12] = piv[0] - (o[0] * piv[0] + o[4] * piv[1] + o[8] * piv[2]); o[13] = piv[1] - (o[1] * piv[0] + o[5] * piv[1] + o[9] * piv[2]); o[14] = piv[2] - (o[2] * piv[0] + o[6] * piv[1] + o[10] * piv[2]); o[15] = 1;
}
function drawWorld() {
  R.dyn.reset(); R.sb.reset(); R.tr.reset();
  const P = G.P;
  // the rider: board frame from the snow normal and the board's yaw
  const up0 = P.ground || P.state !== 'ride' ? P.n : V.norm(V.lerp(P.n, UP, 0.5));
  let nose = [Math.sin(P.yaw), 0, Math.cos(P.yaw)]; nose = V.norm(V.sub(nose, V.mul(up0, V.dot(nose, up0))));
  const tail = V.mul(nose, -1), toe = V.norm(V.cross(up0, tail)), upv = V.cross(tail, toe);
  M4.basis(_R, V.add(P.p, V.mul(up0, 0.01)), toe, upv, tail);
  if (P.air) { const vh = Math.hypot(P.v[0], P.v[2]), pitch = clamp(Math.atan2(P.v[1], vh) * 0.35, -0.3, 0.3), fwdS = Math.cos(P.air.spin) * (P.air.sw0 ? -1 : 1); M4child(_R2, _R, 0, 0, 0, 0, -pitch * fwdS, 0); _R.set(_R2); }
  // a flip turns the whole rider about the axis across the direction of travel, through the middle of the body
  if (P.air && P.air.flip) { const vl = Math.hypot(P.v[0], P.v[2]) || 1, k = V.norm(V.cross([P.v[0] / vl, 0, P.v[2] / vl], UP)); flipMat(_R2, k, V.add(P.p, [0, 0.62, 0]), P.air.flip); M4.mul(_R3, _R2, _R); _R.set(_R3); }
  if (P.state !== 'ride') { const a = P.state === 'bail' ? P.tumble : 0; M4child(_R2, _R, 0, 0.45, 0, 0, a * 0.3, a); M4child(_R, _R2, 0, -0.45 + (P.state === 'bail' ? 0.15 : 0), 0); }
  else { M4child(_R2, _R, 0, 0, 0, 0, 0, -P.lean); _R.set(_R2); }
  const A = P.air, spinning = A && Math.abs(A.w) > 0.5, flipping = A && Math.abs(A.fw) > 0.5;
  const crouch = P.state !== 'ride' ? 0.3 : P.charging ? 0.3 + P.charge * 0.6 : A ? (flipping ? 0.9 : spinning ? 0.45 : 0.6 + 0.2 * sat(A.t - 0.25)) : 0.22 + P.carve * 0.35 + P.squash * 0.6;
  const arms = P.state === 'bail' || P.wobble > 0 ? 'flail' : (G.mode === 'finish' || G.mode === 'results') && P.ground ? 'up' : A ? (flipping ? 'tuck' : spinning || A.t < 0.3 ? 'out' : 'tuck') : 'ride';
  drawRider(_R, { c: clamp(crouch, 0, 1), lean: P.state === 'ride' ? P.lean * 0.8 : 0, twist: A ? clamp(-A.w * 0.025, -0.3, 0.3) : P.steer * 0.22 * (P.sw ? -1 : 1), arms, look: P.sw ? -1.15 : 1.15, t: G.t, swing: P.steer });
  // the crowd near the camera
  if (R.eye[2] > FENCE_Z0 - 200) {
    const c = G.cam, fx = c.look[0] - c.eye[0], fz = c.look[2] - c.eye[2], fl = Math.hypot(fx, fz) || 1;
    for (const f of CROWD) {
      const dx = f.x - R.eye[0], dz = f.z - R.eye[2], d2 = dx * dx + dz * dz;
      if (d2 > 130 * 130 || (dx * fx + dz * fz) / fl < -3) continue;   // too far, or behind the camera
      drawFan(f, G.t, G.hype, d2 < FAN_NEAR * FAN_NEAR);
    }
  }
  drawTrail(); drawParts(); glintsDraw(G.t, ENV);
}

// ---- the frame
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PERF = { frames: 0, acc: 0, fps: 60, ms: 16.7, last: 0, slowT: 0, cpu: 0 };
function frame(now) {
  requestAnimationFrame(frame);
  const raw = PERF.last ? (now - PERF.last) / 1000 : 1 / 60; PERF.last = now;
  const rdt = Math.min(0.05, raw);
  PERF.acc += raw; PERF.frames++; if (PERF.acc >= 0.5) { PERF.fps = Math.round(PERF.frames / PERF.acc); PERF.ms = +(PERF.acc / PERF.frames * 1000).toFixed(1); PERF.acc = 0; PERF.frames = 0; adaptRes(); }
  const t0 = performance.now();
  tick(rdt);
  drawWorld();
  renderFrame(ENV, G.t);
  hudUpdate(rdt); musicTick();
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}
function tick(rdt) {
  const P = G.P;
  let inp = readInput();
  if (G.mode === 'card') { botThink(P, G.bot, rdt); inp = { steer: G.bot.steer, flip: G.bot.flip, jump: G.bot.jump }; }
  else if (IN.bot && G.mode === 'play') { botThink(P, IN.bot, rdt); inp = readInput(); }
  if (G.mode === 'finish' || G.mode === 'results') inp = { steer: 0, jump: false };
  if (inp.restart && (G.mode === 'play' || G.mode === 'finish')) { startGame(); return; }
  // slow motion for the Big One's flight
  let ts = 1;
  if (G.big && G.big.air && P.air) { const r = predictLanding(P); G.big.t += rdt; ts = lerp(1, 0.5, sstep(0.05, 0.35, G.big.t) * sstep(0.12, 0.5, r)); }
  ts *= G.slowK; G.ts = ts;
  G.acc += rdt * ts * G.fast;
  let n = 0;
  while (G.acc >= PHYS.dt && n < 12 * G.fast) { simStep(PHYS.dt, inp); G.acc -= PHYS.dt; n++; }
  G.t += rdt * ts;
  if (G.mode === 'play') progressUpdate();
  if (G.mode === 'card' && (P.finished || P.p[2] > RUN.finish - 5)) { G.attractN++; resetAttract(); }
  payoffUpdate(rdt);
  updateParts(rdt * ts); sprayFx(P, rdt * ts); trailUpdate(P);
  G.shake = Math.max(0, G.shake - rdt * 2.2); G.flashT = Math.max(0, G.flashT - rdt * 1.4);
  G.hype = G.payoff ? Math.max(0, G.hype - rdt * 0.03) : G.hype;
  envUpdate(P.p[2]);
  cameraUpdate(rdt);
  audioRide(speedOf(P), P.carve, P.ground && P.state === 'ride', G.mode === 'play' || G.mode === 'finish');
}
// drop the resolution a step when frames run long (phones), never below 55%
function adaptRes() {
  if (G.mode !== 'play') return;
  if (PERF.ms > 19 && R.scale > 0.55) { PERF.slowT++; if (PERF.slowT >= 2) { R.scale = Math.max(0.55, R.scale - 0.15); resize(); PERF.slowT = 0; } }
  else PERF.slowT = 0;
}
function resetAttract() { resetRun(RUN.start + 30, 0); G.bot = newBot('attract', 3 + G.attractN); }
function startGame() {
  audioUnlock();
  resetRun();
  G.mode = 'play'; document.body.className = 'play' + (IN.touch ? ' touch' : '');
  $('card').classList.add('hide'); $('res').classList.add('hide');
  music('ride'); SFX.start(); IN.ptr.clear();
}

window.stats = () => {
  const P = G.P, S = G.S, A = P.air;
  return {
    mode: G.mode, z: +P.p[2].toFixed(1), x: +P.p[0].toFixed(2), u: +(P.p[0] - clX(P.p[2])).toFixed(2), y: +P.p[1].toFixed(2), speed: +speedOf(P).toFixed(2), kmh: Math.round(speedOf(P) * 3.6),
    ground: P.ground, state: P.state, sw: P.sw, steer: +P.steer.toFixed(2), charge: +P.charge.toFixed(2), charging: P.charging, section: sectionAt(P.p[2]).id,
    air: A ? { t: +A.t.toFixed(2), spin: +(A.spin / DEG).toFixed(0), w: +A.w.toFixed(2), halves: Math.round(Math.abs(A.spin) / PI), flip: +(A.flip / DEG).toFixed(0), flips: Math.round(Math.abs(A.flip) / TAU), big: !!(A.kick && A.kick.big) } : null,
    last: P.lastLand ? { grade: P.lastLand.grade, dev: +P.lastLand.dev.toFixed(1), airT: +P.lastLand.air.t.toFixed(2), halves: Math.round(Math.abs(P.lastLand.air.spin) / PI), flips: Math.round(Math.abs(P.lastLand.air.flip) / TAU), trick: trickParts(P.lastLand.air).name } : null, start: RUN.start,
    score: S.score, pot: S.pot, mult: S.mult, chain: +S.chainT.toFixed(2), landings: S.landings, cleans: S.cleans, bails: S.bails, tricks: S.tricks, best: S.best, bigAir: +S.bigAir.toFixed(2), bestCombo: S.bestCombo,
    bigOne: S.bigOne ? { grade: S.bigOne.grade, trick: S.bigOne.trick ? S.bigOne.trick.name : null } : null, payoff: G.payoff ? { t: +G.payoff.t.toFixed(2), v: G.payoff.v, bail: !!G.payoff.bail } : null,
    finished: P.finished, runT: +G.runT.toFixed(1), ts: +(G.ts || 1).toFixed(2), rank: G.mode === 'results' ? $('resRank').textContent : null,
    touch: IN.touch, audio: audioState(), route: routeState(), session: navigator.audioSession ? navigator.audioSession.type : 'none', music: MUS.name,
    shake: REDUCED ? 0 : +G.shake.toFixed(3), flash: +(Math.min(1, G.flashT) * (REDUCED ? 0.2 : 0.7)).toFixed(3), shadow: R.shadowOn,
    perf: { fps: PERF.fps, frameMs: PERF.ms, cpuMs: PERF.cpu, drawCalls: R.draws, tris: Math.round(R.tris), dynVerts: R.dyn.n, sprites: R.sb.n, trailVerts: R.tr.n, staticTris: Math.round(R.statN / 3), dpr: +R.dpr.toFixed(2), scale: +R.scale.toFixed(2), canvas: [R.cv.width, R.cv.height] },
  };
};
