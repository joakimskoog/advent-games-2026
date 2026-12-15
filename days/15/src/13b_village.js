// =====================================================================================
//  More of the village: Pepper the dog, who lives in the kennel by the cottages and now and then
//  bolts out onto the ice after the puck or after you (and can't stop on it: on the ice she slides,
//  scrabbles and spins out); and two kids on sleds going down the hill on the left bank, out across
//  the ice, and walking back up again; and a spare sled at the top for you. Drawn into the folk's batch.
// =====================================================================================
const V = { dog: null, sledders: [] };
const DOG_LEGS = [[-.08, -.2], [.08, -.2], [-.08, .2], [.08, .2]];   // where the legs join the body (x, z)
function villageInit(W) {
  const h = W.dogHome, R = { root: new Float32Array(16), head: new Float32Array(16), tail: new Float32Array(16), legs: DOG_LEGS.map(() => new Float32Array(16)) };
  V.dog = { x: h.x, z: h.z, y: groundAt(W, h.x, h.z), vx: 0, vz: 0, h: faceTo(h.x, h.z, 0, 0), st: 'home', t: 18 + Math.random() * 12, gait: 0, spin: 0, lie: 1, look: 0, wag: 0, pick: 0, kind: 'dog', R,
    tpl: { body: tplOf('dogb', buildDogBody), head: tplOf('dogh', buildDogHead), leg: tplOf('dogl', buildDogLeg), tail: tplOf('dogt', buildDogTail) } };
  // two kids with sleds, taking turns down the hill
  const looks = [{ coat: '#4a7fd0', trim: PAL.cream, scarf: PAL.red, hat: 'beanie', hatC: PAL.red, hatT: PAL.cream, mit: PAL.red, legs: '#2f3f6e', boots: '#5a3a2a', k: .7, headK: 1.15 },
    { coat: '#e47fa2', trim: PAL.cream, scarf: PAL.mustard, hat: 'tomte', hatC: '#3f8f5e', hatT: PAL.cream, mit: '#3f8f5e', legs: '#3a3a4a', boots: '#b04a3a', k: .66, headK: 1.18 }];
  looks.forEach((o, i) => {
    const Ls = makeLook(Object.assign({}, o, { seat: .17 })), Lw = makeLook(Object.assign({}, o, { seat: 0 }));
    V.sledders.push({ i, Ls, Lw, k: Ls.k, tall: Ls.tall, headK: Ls.headK, sled: tplOf('sled' + i, b => buildSled(b, i ? PAL.green : PAL.red)), R: makeRig(), sledM: new Float32Array(16),
      st: i ? 'climb' : 'top', s: i ? 4 : -.15, lat: i ? 1.5 : -.5, v: 0, t: i ? 0 : 1.5, x: 0, y: 0, z: 0, h: 0, pitch: 0, yaw: 0, nod: 0, wave: 0, busy: 0, cheer: 0, bob: 0 });
  });
  for (const k of V.sledders) sledPlace(k);
  mySledInit();
}
const near2 = (o, r) => Math.hypot(o.x - pl.x, o.z - pl.z) < r;
function villageStep(dt) { dogStep(V.dog, dt); for (const k of V.sledders) sledStep(k, dt); mySledStep(dt); }

// ---- the dog
function dogStep(d, dt) {
  d.t -= dt; d.pick -= dt;
  const P = F.puck, home = W.dogHome, sp = Math.hypot(d.vx, d.vz), ice = onIce(d.x, d.z), dp = Math.hypot(pl.x - d.x, pl.z - d.z);
  let tx = d.x, tz = d.z, go = 0;
  if (F.gather && d.st !== 'gather') { d.st = 'gather'; const a = PI / 4 + 1.9; d.gx = ISLE.x + Math.cos(a) * (ISLE.r + 1.2); d.gz = ISLE.z + Math.sin(a) * (ISLE.r + 1.2); }
  if (d.st === 'home') {   // lying by the kennel; she perks up when you come by
    d.lie = damp(d.lie, dp < 4 ? .4 : 1, 3, dt); d.wag = dp < 4 ? 1 : .2;
    d.look = damp(d.look, dp < 6 ? clamp(angNorm(faceTo(d.x, d.z, pl.x, pl.z) - d.h), -1, 1) : 0, 4, dt);
    if (d.t < 0 && EV.phase !== 'off' || d.t < -20) { d.st = 'out'; d.t = 24 + Math.random() * 14; d.pick = 0; bark(d); }
  } else if (d.st === 'gather') { tx = d.gx; tz = d.gz; go = 1; if (Math.hypot(tx - d.x, tz - d.z) < .6) { go = 0; d.lie = damp(d.lie, .5, 2, dt); d.h += angNorm(faceTo(d.x, d.z, W.xmas.x, W.xmas.z) - d.h) * (1 - Math.exp(-3 * dt)); } }
  else {
    d.lie = damp(d.lie, 0, 6, dt); d.wag = 1;
    if (d.st === 'out') {
      // what to chase: you if you're quick about it, the puck, or just somewhere fun out on the ice
      if (d.pick < 0) { d.pick = 3 + Math.random() * 3; const r = Math.random();
        d.aim = pl.speed > 1.8 && dp < 18 && r < .45 ? 'you' : r < .75 && !P.goalT && Math.hypot(P.x - RINK.x, P.z - RINK.z) < 10 ? 'puck' : 'roam';
        if (d.aim === 'roam') { const a = Math.random() * TAU, rr = 4.5 + Math.random() * 11; d.rx = Math.cos(a) * rr; d.rz = Math.sin(a) * rr; } }
      if (d.aim === 'you') { tx = pl.x + pl.vx * .5; tz = pl.z + pl.vz * .5; } else if (d.aim === 'puck') { tx = P.x; tz = P.z; } else { tx = d.rx; tz = d.rz; }
      go = d.aim === 'you' && dp < 1.1 ? .3 : 1;
      if (d.aim === 'roam' && Math.hypot(tx - d.x, tz - d.z) < 1) d.pick = Math.min(d.pick, .4);
      if (d.t < 0) d.st = 'back';
      if (Math.random() < dt * .22) bark(d);
    } else {   // back to the kennel for a lie down
      tx = home.x; tz = home.z; go = 1;
      if (Math.hypot(tx - d.x, tz - d.z) < .5 && sp < 1.2) { d.st = 'home'; d.t = 35 + Math.random() * 30; d.vx = d.vz = 0; }
    }
  }
  // moving: sure-footed on the snow; on the ice she can't grip, so she slides wide, scrabbles and now and then spins out
  const dx = tx - d.x, dz = tz - d.z, dl = Math.hypot(dx, dz) || 1, top = ice ? 4.6 : 3.8, want = go * Math.min(top, dl * 2.2);
  const wx = dx / dl * want, wz = dz / dl * want, acc = d.spin > 0 ? 0 : ice ? 2.6 : 16;
  let ex = wx - d.vx, ez = wz - d.vz; const el = Math.hypot(ex, ez), lim = acc * dt; if (el > lim) { ex *= lim / el; ez *= lim / el; }
  d.vx += ex; d.vz += ez; if (ice) { const k = Math.exp(-.3 * dt); d.vx *= k; d.vz *= k; }
  if (ice && d.spin <= 0 && sp > 2.8 && want > 1 && (wx * d.vx + wz * d.vz) / (want * sp) < -.2 && Math.random() < dt * 3) {
    d.spin = .9 + Math.random() * .4; d.spinDir = Math.random() < .5 ? -1 : 1; spray(d.x, d.z, 8, .8, false, d); if (near(d.x, d.z) > .3) { Snd.bump(.3 * near(d.x, d.z)); } if (Math.random() < .5) sayFolkNear(d, ['Pepper!', 'Ha! Silly dog!', 'Whoops, Pepper!']); }
  if (d.spin > 0) { d.spin -= dt; d.h += d.spinDir * 9 * dt; }
  else if (want > .2) { const face = ice ? Math.atan2(wx, -wz) : sp > .3 ? Math.atan2(d.vx, -d.vz) : Math.atan2(wx, -wz); d.h += angNorm(face - d.h) * (1 - Math.exp(-(ice ? 6 : 10) * dt)); }
  d.x += d.vx * dt; d.z += d.vz * dt;
  const c = collide(W, d.x, d.z, .26); if (c.hit) { d.x = c.x; d.z = c.z; const vn = d.vx * c.nx + d.vz * c.nz; if (vn < 0) { d.vx -= 1.4 * vn * c.nx; d.vz -= 1.4 * vn * c.nz; } }
  d.y = heightAt(W, d.x, d.z);
  const nsp = Math.hypot(d.vx, d.vz), scrabble = ice && want > 1 && Math.abs(want - nsp) > .8;
  d.gait += dt * (nsp * 5.5 + (scrabble ? 12 : 0)); d.scrabble = scrabble;
  if (ice && nsp > 1.5 && Math.random() < dt * 4) spray(d.x, d.z, 1, .4, false, d);
  // the puck: she noses it about (and the teenagers yell)
  if (P.goalT <= 0) { const ox = P.x - d.x, oz = P.z - d.z, od = Math.hypot(ox, oz); if (od < .38 && od > 1e-4) {
    const nx = ox / od, nz = oz / od; P.x = d.x + nx * .38; P.z = d.z + nz * .38; P.vx = d.vx * 1.1 + nx * 1.6; P.vz = d.vz * 1.1 + nz * 1.6; P.cool = .3; if (P.owner) { P.owner.cool = 1; P.owner = null; }
    if (!(F.cool.dogpuck > F.t)) { F.cool.dogpuck = F.t + 6; const t = F.skaters.find(o => o.role === 'hockey'); if (t) sayAbove(t.p, pick(['Pepper! Drop it!', 'Get the dog!', 'Not again, Pepper!']), 2.2, near(t.p.x, t.p.z) > .2); } } }
  // you: she bounds up to you and bumps you, wagging
  if (dp < .55 && dp > 1e-4) { const nx = (d.x - pl.x) / dp, nz = (d.z - pl.z) / dp; d.x = pl.x + nx * .55; d.z = pl.z + nz * .55; const vn = (d.vx - pl.vx) * nx + (d.vz - pl.vz) * nz; if (vn < 0) { d.vx -= 1.5 * vn * nx; d.vz -= 1.5 * vn * nz; pl.vx += vn * nx * .25; pl.vz += vn * nz * .25; if (-vn > 2) { Snd.bump(.4); bark(d, true); } } }
  d.look = d.st === 'home' ? d.look : damp(d.look, 0, 4, dt);
}
function bark(d, force) { if (!force && F.cool.bark > F.t) return; F.cool.bark = F.t + 2.5; Snd.bark(near(d.x, d.z), panOf(d.x, d.z)); d.barkT = .3; if (Math.random() < .6) say(d.x, d.y + .9, d.z, pick(['Woof!', 'Woof woof!', 'Arf!']), 1.4); }
function sayFolkNear(o, lines) { let best = null, bd = 9; for (const s of [...F.sitters, ...F.skaters.map(s => s.p)]) { const d = Math.hypot(s.x - o.x, s.z - o.z); if (d < bd) { bd = d; best = s; } } if (best) sayAbove(best, pick(lines)); }
function poseDog(d, R, t) {
  const sp = Math.hypot(d.vx, d.vz), run = sat(sp / 2.5), lie = d.lie, spin = d.spin > 0 ? 1 : 0, sc = d.scrabble ? 1 : 0;
  d.barkT = Math.max(0, (d.barkT || 0) - 1 / 60);
  const bob = Math.abs(Math.sin(d.gait)) * .05 * run * (1 - lie);
  M4.trs(R.root, d.x, d.y + bob - lie * .17, d.z, d.h, -run * .06 + (d.barkT > 0 ? .08 : 0), spin * .25 * (d.spinDir || 1), 1);
  rel(R.head, R.root, 0, .48 - lie * .03, -.3, d.look + Math.sin(t * 1.7) * .1 * (1 - run), -.1 + (d.barkT > 0 ? .3 : 0) + lie * .2, 0);
  DOG_LEGS.forEach(([lx, lz], i) => {
    const ph = d.gait + (i === 1 || i === 2 ? PI : 0), front = lz < 0;
    let pitch = Math.sin(ph) * .75 * Math.max(run, sc) * (1 - lie), roll = 0;
    if (lie > .05) pitch = lerp(pitch, front ? -1.45 : 1.45, lie);
    if (spin || sc) roll = (lx < 0 ? -1 : 1) * (.5 * spin + .25 * sc);
    rel(R.legs[i], R.root, lx, .3, lz, 0, pitch, roll);
  });
  rel(R.tail, R.root, 0, .45, .3, 0, -.25, Math.sin(t * (8 + 6 * d.wag)) * .55 * d.wag);
}

// ---- the sledders: s is the distance down the run from the top of the hill (it carries on out over the ice)
function sledPos(k, s, lat) { const H = W.hill; return { x: H.x + H.u[0] * s + H.v[0] * lat, z: H.z + H.u[1] * s + H.v[1] * lat }; }
function sledPlace(k) { const q = sledPos(k, k.s, k.lat); k.x = q.x; k.z = q.z; k.y = groundAt(W, q.x, q.z); if (onIce(q.x, q.z)) k.y = ICE.y; }
function sledStep(k, dt) {
  const H = W.hill, down = Math.atan2(H.u[0], -H.u[1]), lane = k.i ? .55 : -.55;
  k.t -= dt; k.cheer = Math.max(0, k.cheer - dt); k.wave = Math.max(0, k.wave - dt);
  const hAt = s => { const q = sledPos(k, s, k.lat); return onIce(q.x, q.z) ? ICE.y : groundAt(W, q.x, q.z); };
  if (k.st === 'top') {   // on the sled at the top, waiting for a clear run (and for the other one to be out of the way)
    k.lat = damp(k.lat, lane, 3, dt); k.s = damp(k.s, -.15, 3, dt); k.h = down; k.v = 0;
    const blocked = sledClear(k, 0, 9) === false || V.sledders.some(o => o !== k && o.st === 'ride' && o.s < 6);
    if (blocked && near2(k, 7) && !(F.cool['sledwait' + k.i] > F.t)) { F.cool['sledwait' + k.i] = F.t + 9; sayAbove(k, pick(['Out of the way!', 'Move, please!', 'Watch out below!'])); }
    if (k.t < 0 && !blocked) { k.st = 'ride'; k.v = 1.7; /* a shove off with both hands */ if (near2(k, 13)) { sayAbove(k, pick(['Wheeee!', 'Wheee!', 'Here I go!'])); Snd.whee(near(k.x, k.z), panOf(k.x, k.z)); } }
  } else if (k.st === 'ride') {
    const slope = (hAt(k.s - .25) - hAt(k.s + .25)) / .5, q = sledPos(k, k.s, k.lat), ice = onIce(q.x, q.z);
    k.v = Math.max(0, k.v + (9.8 * slope * .9 - (ice ? 1.1 : .5) - (ice ? .05 : .02) * k.v * k.v) * dt);
    k.s += k.v * dt; k.pitch = Math.atan(-slope); k.cheer = k.v > 3.5 ? .3 : 0;
    if (ice && Math.random() < dt * k.v * 3) spray(k.x, k.z, 1, .4, false, { vx: H.u[0] * k.v, vz: H.u[1] * k.v, speed: k.v });
    // you in the way: a bump, and a word
    const dp = Math.hypot(pl.x - k.x, pl.z - k.z);
    if (dp < .7 && k.v > .8) { pl.vx += H.u[0] * k.v * .7; pl.vz += H.u[1] * k.v * .7; k.v *= .3; Snd.bump(.5); sayAbove(k, pick(['Look out!', 'Sorry!!', 'Oops!']), 2, true); }
    if (k.v <= .05 || blockedAt(W, k.x, k.z, .3)) { k.v = 0; k.st = 'stop'; k.t = 1.2 + Math.random(); if (near2(k, 13) && Math.random() < .6) sayAbove(k, pick(['Again!', 'That was fast!', 'Woo!'])); }
  } else if (k.st === 'stop') { k.pitch = 0; if (k.t < 0) { k.st = 'climb'; k.lat = lane * 2.6; } }
  else if (k.st === 'climb') {   // walking back up beside the run, pulling the sled
    k.lat = damp(k.lat, lane * 2.6, 2, dt); const q = sledPos(k, k.s, k.lat), ice = onIce(q.x, q.z);
    k.s -= (ice ? 1 : .75) * dt; k.h = down + PI; k.bob += dt * 7; k.pitch = 0;
    if (k.s < -.1) { k.st = 'top'; k.t = 1 + Math.random() * 2.5; }
  }
  sledPlace(k);
}
// is the run clear of you from s0 to s1?
function sledClear(k, s0, s1) { const H = W.hill, dx = pl.x - H.x, dz = pl.z - H.z, s = dx * H.u[0] + dz * H.u[1], l = dx * H.v[0] + dz * H.v[1]; return !(s > s0 && s < s1 && Math.abs(l - k.lat) < 1.1); }
function poseSledder(k, R, t) {
  const H = W.hill;
  if (k.st === 'climb') {
    // standing, walking up, the sled behind on its rope
    const b = Math.abs(Math.sin(k.bob)) * .03;
    M4.trs(R.root, k.x, k.y + b, k.z, k.h, -.12, Math.sin(k.bob) * .05, k.k);
    rel(R.body, R.root, 0, 0, 0); rel(R.legs, R.root, 0, 0, 0); rel(R.head, R.root, 0, .64 * k.tall, 0, 0, -.05, 0, k.headK);
    rel(R.mitL, R.root, -.24, .36 + Math.sin(k.bob) * .04, -.1); rel(R.mitR, R.root, .2, .3, .22);
    const q = sledPos(k, k.s + 1.1, k.lat), y = onIce(q.x, q.z) ? ICE.y : groundAt(W, q.x, q.z), yb = onIce(k.x, k.z) ? ICE.y : groundAt(W, k.x, k.z);
    M4.trs(k.sledM, q.x, y, q.z, k.h, Math.atan2(yb - y, 1.1), 0); return 'walk';
  }
  M4.trs(k.sledM, k.x, k.y, k.z, k.h, k.pitch, 0);
  M4.trs(TMPM, 0, .17, .08, 0, 0, 0, k.k); M4.mul(R.root, k.sledM, TMPM);
  rel(R.body, R.root, 0, 0, 0); rel(R.legs, R.root, 0, .1, 0); rel(R.head, R.root, 0, .64 * k.tall, 0, 0, .1, 0, k.headK);
  const up = sat(k.cheer * 3) * (k.st === 'ride' ? 1 : 0);
  for (const [m, side] of [[R.mitL, -1], [R.mitR, 1]]) rel(m, R.root, side * lerp(.24, .3, up), lerp(.12, .9 * k.tall, up), lerp(-.22, -.05, up));
  return 'sit';
}
function villageRender(t) {
  const d = V.dog; if (folkVisible(d.x, d.z)) { const R = d.R; poseDog(d, R, t); Crowd.put(d.tpl.body, R.root); Crowd.put(d.tpl.head, R.head); Crowd.put(d.tpl.tail, R.tail); for (const m of R.legs) Crowd.put(d.tpl.leg, m); }
  for (const k of V.sledders) {
    if (!folkVisible(k.x, k.z)) continue;
    const R = k.R, how = poseSledder(k, R, t), L = how === 'walk' ? k.Lw : k.Ls;
    Crowd.put(L.body, R.body); Crowd.put(L.head, R.head); Crowd.put(L.mit, R.mitL); Crowd.put(L.mit, R.mitR); Crowd.put(L.legs, R.legs); Crowd.put(k.sled, k.sledM);
  }
  mySledRender();
}
function villageBlobs(add) {
  const d = V.dog; if (folkVisible(d.x, d.z)) add(d.x, d.z, heightAt(W, d.x, d.z), .36, .32);
  for (const k of V.sledders) if (folkVisible(k.x, k.z)) add(k.x, k.z, k.y, .42, .3);
  if (PS.st !== 'ride' && folkVisible(PS.x, PS.z)) add(PS.x, PS.z, PS.y, .42, .28);
}

// ---- your sled: a spare one at the top of the hill that nobody's using. E (or the button) at the
// top sits you on it and off you go: steer with the stick, pull back to dig your heels in. It carries
// on out over the ice, and when it stops you get up. Anywhere else, E takes it by its rope and it
// trails behind you; tow it back up the hill and E again to sled down. E while you're on it: get off.
const PS = { st: 'idle', x: 0, z: 0, y: 0, h: 0, pitch: 0, still: 0, M: new Float32Array(16), rope: new Float32Array(16), tpl: null, ropeTpl: null };
const hillS = (x, z) => { const H = W.hill; return { s: (x - H.x) * H.u[0] + (z - H.z) * H.u[1], l: (x - H.x) * H.v[0] + (z - H.z) * H.v[1] }; };
const hillDown = () => Math.atan2(W.hill.u[0], -W.hill.u[1]);
const atTop = (x, z) => { const q = hillS(x, z); return onHill(W, x, z) && q.s < .6 && q.s > -3; };
function mySledInit() {
  const q = sledPos(null, -.6, 0); PS.x = q.x; PS.z = q.z; PS.h = hillDown(); PS.st = 'idle';
  PS.tpl = tplOf('sledYou', b => buildSled(b, '#3f7fd0'));
  PS.ropeTpl = tplOf('rope', b => b.set({ ol: false }).c(PAL.cream).cbox(0, -.5, 0, .018, 1, .018).set({ ol: true }));
}
// what E would do with the sled just now (or null): { act, label, short }
function sledAction() {
  if (game.mode !== 'play') return null;
  if (PS.st === 'ride') return { act: 'off', label: 'get off', short: 'Get off' };
  if (PS.st === 'tow') return onHill(W, pl.x, pl.z) && !pl.air ? { act: 'ride', label: 'sled down!', short: 'Sled!' } : { act: 'drop', label: 'let go of the sled', short: 'Let go' };
  if (pl.air || Math.hypot(pl.x - PS.x, pl.z - PS.z) > 1.5) return null;
  return atTop(PS.x, PS.z) ? { act: 'ride', label: 'sled down!', short: 'Sled!' } : { act: 'tow', label: 'take the sled', short: 'Take it' };
}
function sledDo(act) {
  if (act === 'tow') { PS.st = 'tow'; Snd.step(); return; }
  if (act === 'drop') { PS.st = 'idle'; Snd.step(); return; }
  if (act === 'off') { sledGetOff(); return; }
  // sit down on it, pointing down the hill, and shove off
  if (PS.st === 'idle') { pl.x = PS.x; pl.z = PS.z; }
  { const q = hillS(pl.x, pl.z); if (q.s < .25) { const r = sledPos(null, .25, clamp(q.l, -1.5, 1.5)); pl.x = r.x; pl.z = r.z; } }   // from just over the top, or it rolls back down the far side
  PS.st = 'ride'; PS.h = hillDown(); PS.still = 0;
  Object.assign(pl, { air: false, h: .17, charge: 0, stop: false, back: false, stroke: 0, pushing: 0, crouch: 0, lean: 0, carve: 0, vang: 0, stepT: 0, fall: 1, heading: PS.h });
  for (const g of pl.legs) { g.yaw = 0; g.y = 0; g.on = false; }
  pl.vx = Math.sin(PS.h) * 1.7; pl.vz = -Math.cos(PS.h) * 1.7;
  if (F.puck.owner === PLS) F.puck.owner = null;
  sayAbove(pl, pick(['Wheeee!', 'Here I go!', 'Woohoo!']), 1.6, true); Snd.whee(1, 0);
}
function sledGetOff() {
  PS.st = 'idle'; pl.fall = 0; pl.h = 0;
  const sx = Math.cos(PS.h) * .55, sz = Math.sin(PS.h) * .55, c = collide(W, pl.x + sx, pl.z + sz, SK.r);   // step off to the side
  pl.x = c.x; pl.z = c.z; pl.vx *= .3; pl.vz *= .3; pl.surface = surfaceAt(W, pl.x, pl.z); pl.y = heightAt(W, pl.x, pl.z);
  Snd.step();
}
// you on the sled: in place of the skating, this frame
function sledRide(dt, inp) {
  const p = pl; p.events.length = 0;
  const e = .3, gx = (heightAt(W, p.x + e, p.z) - heightAt(W, p.x - e, p.z)) / (2 * e), gz = (heightAt(W, p.x, p.z + e) - heightAt(W, p.x, p.z - e)) / (2 * e), ice = onIce(p.x, p.z);
  let vx = p.vx - 9.8 * .9 * gx * dt, vz = p.vz - 9.8 * .9 * gz * dt, s = Math.hypot(vx, vz), va = s > 1e-4 ? Math.atan2(vx, -vz) : PS.h;
  // steer with the stick; pull it back against your way to dig your heels in
  const m = Math.min(1, Math.hypot(inp.sx || 0, inp.sy || 0)); let brake = false;
  if (m > .15 && s > .2) {
    const [dx, dz] = stickToWorld(inp.sx, inp.sy), d = angNorm(Math.atan2(dx, -dz) - va);
    if (Math.abs(d) > 2.3) brake = true; else PS.h += clamp(angNorm(Math.atan2(dx, -dz) - PS.h), -1.7 * m * dt, 1.7 * m * dt);
  } else if (s > .3) PS.h += angNorm(va - PS.h) * (1 - Math.exp(-1.5 * dt));
  // the runners: the way you go follows the sled round (they grip in the snow, slip on the ice)
  if (s > .05) { const back = Math.cos(angNorm(PS.h - va)) < 0, fwd = back ? PS.h + PI : PS.h; va += angNorm(fwd - va) * (1 - Math.exp(-(ice ? 1.4 : 5) * dt)); }
  s = Math.max(0, s - ((ice ? .8 : .45) + (ice ? .035 : .02) * s * s + (brake ? 4.5 : 0)) * dt);
  vx = Math.sin(va) * s; vz = -Math.cos(va) * s;
  const c = collide(W, p.x + vx * dt, p.z + vz * dt, .38);
  if (c.hit) { const vn = vx * c.nx + vz * c.nz; if (vn < 0) { vx -= 1.5 * vn * c.nx; vz -= 1.5 * vn * c.nz; if (vn < -1.2) { Snd.bump(sat(-vn / 4)); snowPuff(c.x, c.z, 8); p.bump = .3; } } }
  p.x = c.x; p.z = c.z; p.vx = vx; p.vz = vz; p.speed = Math.hypot(vx, vz); p.odo += p.speed * dt;
  p.surface = surfaceAt(W, p.x, p.z); p.y = heightAt(W, p.x, p.z); p.heading = PS.h; p.fall = 1; p.h = .17; p.cheer = p.speed > 4.2 ? .4 : 0;
  // snow off the runners, ice spray on the pond, heels in the snow
  if (Math.random() < dt * p.speed * (brake ? 8 : 2)) { if (ice) spray(p.x, p.z, 2, .5, true); else snowPuff(p.x - Math.sin(PS.h) * .3, p.z + Math.cos(PS.h) * .3, brake ? 3 : 1); }
  // stopped: get up
  if (p.speed < .08) { PS.still += dt; if (PS.still > .6) sledGetOff(); } else PS.still = 0;
}
// the sled itself: under you, on its rope behind you, or lying where you left it
function mySledStep(dt) {
  if (PS.st === 'ride') { PS.x = pl.x + Math.sin(PS.h) * .12; PS.z = pl.z - Math.cos(PS.h) * .12; }
  else if (PS.st === 'tow') {
    const dx = PS.x - pl.x, dz = PS.z - pl.z, d = Math.hypot(dx, dz), L = 1.25;
    if (d > L) { const c = collide(W, pl.x + dx / d * L, pl.z + dz / d * L, .25); PS.x = c.x; PS.z = c.z; }
    if (d > .3) PS.h = faceTo(PS.x, PS.z, pl.x, pl.z);
    if (d > 4) PS.st = 'idle';   // caught on something: it slips out of your hand
  }
  PS.y = heightAt(W, PS.x, PS.z);
  const fx = Math.sin(PS.h) * .3, fz = -Math.cos(PS.h) * .3, slope = (heightAt(W, PS.x - fx, PS.z - fz) - heightAt(W, PS.x + fx, PS.z + fz)) / .6;
  PS.pitch = damp(PS.pitch, Math.atan(-slope), 10, dt);
}
function mySledRender() {
  if (!folkVisible(PS.x, PS.z)) return;
  M4.trs(PS.M, PS.x, PS.y, PS.z, PS.h, PS.pitch, 0); Crowd.put(PS.tpl, PS.M);
  if (PS.st !== 'tow') return;
  // the rope: from your right mitten to the front of the sled
  const mm = M.mitR.model, a = [mm[12], mm[13], mm[14]], b = [PS.x + Math.sin(PS.h) * .45, PS.y + .17, PS.z - Math.cos(PS.h) * .45], v = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  let x = [v[2], 0, -v[0]]; const xl = Math.hypot(x[0], x[2]) || 1; x = [x[0] / xl, 0, x[2] / xl];
  const vl = Math.hypot(v[0], v[1], v[2]) || 1, z = [(x[1] * v[2] - x[2] * v[1]) / vl, (x[2] * v[0] - x[0] * v[2]) / vl, (x[0] * v[1] - x[1] * v[0]) / vl];
  PS.rope.set([x[0], x[1], x[2], 0, v[0], v[1], v[2], 0, z[0], z[1], z[2], 0, a[0], a[1], a[2], 1]); Crowd.put(PS.ropeTpl, PS.rope);
}
// E's prompt: a chip over the sled (or you), and the touch button's word; a favour asking comes first
function sledHud() {
  const a = EV.near ? null : sledAction(), btn = $('b-help'), chip = $('act');
  btn.classList.toggle('on', !!(EV.near || a)); const word = EV.near ? 'Help!' : a ? a.short : ''; if (btn.textContent !== word && word) btn.textContent = word;
  chip.classList.toggle('on', !!a && !(PS.st === 'ride' && pl.speed > 1.5)); if (!a) return;   // (no need to say "get off" all the way down)
  const html = `<b>E</b> ${a.label}`; if (chip.innerHTML !== html) chip.innerHTML = html;
  const o = PS.st === 'idle' ? { x: PS.x, y: PS.y + .7, z: PS.z } : { x: pl.x, y: pl.y + 1.9, z: pl.z }, p = G.project(o.x, o.y, o.z), w = G.cssW || innerWidth, h = G.cssH || innerHeight;
  chip.style.transform = `translate(${((p[0] * .5 + .5) * w).toFixed(1)}px, ${((-p[1] * .5 + .5) * h).toFixed(1)}px) translate(-50%, -100%)`;
}
