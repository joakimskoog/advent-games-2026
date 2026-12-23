// =====================================================================================
//  The rules, without drawing or sound: you, the noise you make, who hears it, the child
//  with the torch, the clock. Steps at a fixed 1/60 s; the tests play whole nights with it.
//  Noise is a radius in metres; a sleeper hears it when the radius passes their distance.
// =====================================================================================
const TUNE = {
  NIGHT: 210, CLOCK0: 4 * 60, CLOCK1: 6 * 60,
  WALK: 1.65, TIPTOE: .72, RADIUS: .25,
  WALK_NOISE: 4.4, TIPTOE_NOISE: .95, RUG: .5, CREAK: 7.2, CREAK_TIPTOE: 3.4, TOY: 7.6, TOY_TIPTOE: 4.2, SPIKE_DECAY: 6.5,
  DELIVER: 1.8, DELIVER_NOISE: 1.0, SNACK_NOISE: 3.2, MILK_NOISE: 1.4,
  DOG_RISE: 1.55, DOG_FALL: .16, DAD_RISE: 1.5, DAD_FALL: .16, KID_RISE: 1.2, KID_FALL: .2,
  SNORE: 4.4, SNORE_ON: 1.9, SNORE_MASK: 2.8,           // a snore every 4.4 s, 1.9 s long: it hides your noise from him
  KID_FIRST: 20, KID_BED: 24, KID_RESTLESS: 5, KID_WAKE: 6, KID_HEARD: 4.6,   // tossing and turning; lamp on until she sets off (by herself, or because she heard you)
   KID_SPEED: .7, KID_RANGE: 4.8, KID_HALF: .42, KID_NEAR: .9,
};
const WALLMUL = 1.35, WALLADD = .9;
// stops [x, z, pause, what she says as she sets off for it]: what she says is where she is going
const KID_ROUTES = [
  [[6.4, 5.4, 0, 'santa'], [3.3, 6.9, 2.4], [3.8, 3.4, 0, 'thirsty'], [2.7, 1.25, 2.6], [6.4, 1.6, 1.2]],
  [[6.4, 1.6, 1.0, 'thirsty'], [3.6, 3.2, 2.0], [2.6, 5.9, 2.4, 'santa'], [6.4, 6.6, 1.6]],
  [[6.4, 6.6, 1.6, 'santa'], [2.6, 6.6, 2.6], [6.4, 4.4, 1.2]],
];
// getting out of bed, by v = seconds left before she sets off: sitting, legs over the side, a hop, three steps, torch at 1
function kidPose(v) {
  const b = sstep(2.9, 2.2, v), h = sat((2.2 - v) / .4), w = sat((1.8 - v) / .8);
  return { x: lerp(11.08, 10.95, b) - .85 * w, z: lerp(.65, 1.12, b) + .43 * h, y: lerp(.12, .25, b) * (1 - h * h) + .07 * Math.sin(PI * h), leg: lerp(1.5, 1.15, b) * (1 - h), side: b > .3 && w <= 0, w };
}
function newNight(seed = 1) {
  const rng = new RNG(seed); rng.next();
  return {
    t: 0, rng, ev: [], out: null,
    P: { x: 1.05, z: 6.7, yaw: PI / 2, pitch: -.04, vx: 0, vz: 0, speed: 0, dist: 0, step: 0, tip: false, moving: false },
    noise: 0, spike: 0, cause: 'step', on: -1, hold: 0, holdId: null, done: {}, count: 0, snack: false, milk: false, peak: 0,
    dog: { m: 0, blame: {} }, dad: { m: 0, blame: {}, ph: 1.2, snoring: false },
    kid: { st: 'bed', tm: TUNE.KID_FIRST + rng.range(-3, 7), x: KID_BED.x, z: KID_BED.z, yaw: -PI / 2, m: 0, blame: {}, seen: 0, torch: false, route: Math.floor(rng.range(0, 3)), leg: 0, path: null, pi: 0, look: 0, base: 0, dist: 0, step: 0, lost: 0, trips: 0, goal: null, after: null, told: false, stirred: false },
  };
}
const nightClock = S => { const m = TUNE.CLOCK0 + (TUNE.CLOCK1 - TUNE.CLOCK0) * Math.min(1, S.t / TUNE.NIGHT); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`; };
function pushOut(P, r) {
  for (let k = 0; k < 3; k++) for (const c of COLL) {
    const nx = clamp(P.x, c.x0, c.x1), nz = clamp(P.z, c.z0, c.z1), dx = P.x - nx, dz = P.z - nz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue;
    if (d2 > 1e-9) { const d = Math.sqrt(d2), q = (r - d) / d; P.x += dx * q; P.z += dz * q; }
    else { const l = P.x - c.x0, R = c.x1 - P.x, t = P.z - c.z0, b = c.z1 - P.z, m = Math.min(l, R, t, b); if (m === l) P.x = c.x0 - r; else if (m === R) P.x = c.x1 + r; else if (m === t) P.z = c.z0 - r; else P.z = c.z1 + r; }
  }
}
// how loud you may be before this listener hears you, in metres
function hearDist(S, who) {
  const L = who === 'dog' ? DOG_AT : who === 'dad' ? DAD_AT : S.kid, d = Math.hypot(S.P.x - L.x, S.P.z - L.z);
  let e = clearLine(S.P.x, S.P.z, L.x, L.z, 1) ? d : d * WALLMUL + WALLADD; if (who === 'dad' && S.dad.snoring) e *= TUNE.SNORE_MASK; return e;
}
const nearTree = P => Math.hypot(P.x - TREE_AT.x, P.z - TREE_AT.z) < 1.7;
const disguised = S => nearTree(S.P) && !S.P.moving && !S.hold;
function kidSees(S) {
  const K = S.kid, P = S.P; if (!K.torch || disguised(S)) return 0;
  const dx = P.x - K.x, dz = P.z - K.z, d = Math.hypot(dx, dz); if (d > TUNE.KID_RANGE) return 0;
  const off = Math.abs(angNorm(Math.atan2(dx, -dz) - K.yaw)); if (off > TUNE.KID_HALF && d > TUNE.KID_NEAR) return 0;
  if (!clearLine(K.x, K.z, P.x, P.z)) return 0; return d < 1.6 ? 1.3 : lerp(1.3, .2, (d - 1.6) / (TUNE.KID_RANGE - 1.6));
}
// what you could do right here: the nearest open spot you face
function spotHere(S) {
  const P = S.P; let best = null, bd = 1.0;
  const list = SPOTS.filter(s => !S.done[s.id]); if (!S.snack) list.push(SNACK); if (!S.milk) list.push(MILK); if (S.count === SPOTS.length) list.push(HOME);
  for (const s of list) { const d = Math.hypot(P.x - s.x, P.z - s.z), a = Math.abs(angNorm(Math.atan2(s.sx - P.x, -(s.sz - P.z)) - P.yaw)); if (d < bd && a < 1.25) { bd = d; best = s; } }
  return best;
}
const WHY = {
  step: 'your footsteps', creak: 'a loose board creak', toy: 'a duck squeak', deliver: 'the wrapping paper rustle', snack: 'you crunching a cookie', milk: 'you slurping milk',
};
function caught(S, who, blame) {
  let why = 'step', b = 0; for (const k in blame || {}) if (blame[k] > b) { b = blame[k]; why = k; }
  S.out = { win: false, who, why }; S.ev.push({ k: 'caught', who, why });
}
function kidGo(S, x, z) { const K = S.kid; K.path = navPath(K.x, K.z, x, z); K.pi = 1; K.goal = [x, z]; }
function kidNext(S) {
  const K = S.kid, R = KID_ROUTES[K.route % KID_ROUTES.length];
  if (K.leg >= R.length) { K.after = 'bed'; K.st = 'walk'; S.ev.push({ k: 'say', what: 'bed' }); kidGo(S, KID_OUT.x, KID_OUT.z); return; }
  const g = R[K.leg++]; if (g[3] && !K.told) S.ev.push({ k: 'say', what: g[3] }); K.told = false; K.after = 'look'; K.pause = g[2]; K.st = 'walk'; kidGo(S, g[0], g[1]);
}
function stepKid(S, dt) {
  const K = S.kid, P = S.P; K.tm -= dt;
  const rate = kidSees(S);
  if (rate) { if (K.seen === 0) S.ev.push({ k: 'huh' }); K.seen += rate * dt; K.lost = 0; if (K.seen >= 1) { K.seen = 1; caught(S, 'kid'); return; } }
  else if (K.seen > 0) { K.lost += dt; if (K.lost > .35) K.seen = Math.max(0, K.seen - .45 * dt); }
  if (K.seen > .12 && K.torch && rate) { K.yaw += clamp(angNorm(Math.atan2(P.x - K.x, -(P.z - K.z)) - K.yaw), -2.2 * dt, 2.2 * dt); K.spot = [P.x, P.z]; return; }
  if (K.spot && K.seen > 0 && K.st !== 'bed' && K.st !== 'rise' && K.st !== 'tuck') { const s = K.spot; K.spot = null; K.st = 'walk'; K.after = 'look'; K.pause = 2; kidGo(S, s[0], s[1]); }
  // a full ear: out of bed, or off to see what that was
  const past = v => K.tm < v && K.tm + dt >= v, turn = (to, r) => { K.yaw = angNorm(K.yaw + clamp(angNorm(to - K.yaw), -r * dt, r * dt)); };
  if (K.m >= 1 && K.st !== 'tuck') { K.m = 0; S.ev.push({ k: 'what' }); K.blame = {}; K.hunt = [P.x, P.z]; K.stirred = false; if (K.st === 'bed') { K.st = 'rise'; K.tm = TUNE.KID_HEARD; S.ev.push({ k: 'lamp', on: true }); } else if (K.st !== 'rise') { K.st = 'walk'; K.after = 'look'; K.pause = 2.4; kidGo(S, P.x, P.z); K.hunt = null; } }
  if (K.st === 'bed') {
    if (K.stirred && K.m < .15) { K.stirred = false; S.ev.push({ k: 'settle' }); }
    if (past(TUNE.KID_RESTLESS)) S.ev.push({ k: 'restless', n: 0 }); if (past(TUNE.KID_RESTLESS * .45)) S.ev.push({ k: 'restless', n: 1 });
    if (K.tm <= 0) { K.st = 'rise'; K.tm = TUNE.KID_WAKE; K.stirred = false; S.ev.push({ k: 'lamp', on: true }, { k: 'yawn' }); }
  } else if (K.st === 'rise') {
    const p = kidPose(K.tm); if (!K.torch) { K.x = p.x; K.z = p.z; turn(p.side ? PI : -PI / 2, 6); } else turn(-PI * .8, 3);
    if (past(3.7) && !K.hunt) { K.told = true; S.ev.push({ k: 'say', what: KID_ROUTES[K.route % KID_ROUTES.length][0][3] }); }
    if (past(1.8)) S.ev.push({ k: 'feet' }); if (past(1.4)) S.ev.push({ k: 'pat', x: K.x, z: K.z });
    if (K.tm < 1 && !K.torch) { K.torch = true; K.x = KID_OUT.x; K.z = KID_OUT.z; S.ev.push({ k: 'torch', on: true }); K.trips++; }
    if (K.tm <= 0) { K.leg = 0; if (K.hunt) { K.st = 'walk'; K.after = 'look'; K.pause = 2.4; kidGo(S, K.hunt[0], K.hunt[1]); K.hunt = null; } else kidNext(S); }
  } else if (K.st === 'tuck') {   // the same way back into bed; the lamp goes out when she lies down
    const p = kidPose(2.9 - K.tm); K.x = p.x; K.z = p.z; turn(p.side ? PI : p.w > 0 ? PI / 2 : -PI / 2, 6);
    if (K.tm <= 0) { K.st = 'bed'; K.tm = TUNE.KID_BED + S.rng.range(-4, 6); K.x = KID_BED.x; K.z = KID_BED.z; K.yaw = -PI / 2; S.ev.push({ k: 'lamp', on: false }, { k: 'sigh' }); }
  } else if (K.st === 'walk') {
    const p = K.path[K.pi];
    if (!p) { if (K.after === 'bed') { K.st = 'tuck'; K.tm = 1.9; K.torch = false; K.route++; K.seen = 0; S.ev.push({ k: 'torch', on: false }); } else { K.st = 'look'; K.tm = K.pause; K.look = 0; K.base = K.yaw; } }
    else {
      const dx = p[0] - K.x, dz = p[1] - K.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, -dz), off = angNorm(want - K.yaw); K.yaw += clamp(off, -3 * dt, 3 * dt);
      const v = TUNE.KID_SPEED * (Math.abs(off) > .7 ? .15 : 1) * dt; if (d <= v + .02) K.pi++; else { K.x += dx / d * v; K.z += dz / d * v; K.dist += v; }
      const st = Math.floor(K.dist / .42); if (st !== K.step) { K.step = st; S.ev.push({ k: 'pat', x: K.x, z: K.z }); }
    }
  } else if (K.st === 'look') { K.look += dt; K.yaw = K.base + Math.sin(K.look * 1.7) * .75; if (K.tm <= 0) kidNext(S); }
}
// one tick. I: { mx, my, tip, act }
function step(S, I, dt) {
  if (S.out) return; const P = S.P; S.t += dt;
  let mx = I.mx, my = I.my; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  P.tip = !!I.tip; const top = P.tip ? TUNE.TIPTOE : TUNE.WALK, sx = Math.sin(P.yaw), cx = Math.cos(P.yaw);
  const k = 1 - Math.exp(-(l > .05 ? 9 : 13) * dt); P.vx += ((sx * my + cx * mx) * top - P.vx) * k; P.vz += ((-cx * my + sx * mx) * top - P.vz) * k;
  const ox = P.x, oz = P.z; P.x += P.vx * dt; P.z += P.vz * dt; pushOut(P, TUNE.RADIUS);
  const mv = Math.hypot(P.x - ox, P.z - oz); P.speed = mv / dt; P.moving = P.speed > .12; P.dist += mv;
  const rug = onRug(P.x, P.z), stp = Math.floor(P.dist / (P.tip ? .42 : .74)); if (stp !== P.step) { P.step = stp; S.ev.push({ k: 'step', tip: P.tip, rug }); }
  // loose boards and ducks, once per visit
  let on = -1; for (let i = 0; i < BOARDS.length; i++) if (inRect(BOARDS[i], P.x, P.z)) on = i;
  for (let i = 0; i < TOYS.length; i++) if (Math.hypot(P.x - TOYS[i].x, P.z - TOYS[i].z) < TOY_R) on = 100 + i;
  if (on !== S.on) { S.on = on; if (on >= 0 && P.moving) { const toy = on >= 100; S.spike = toy ? (P.tip ? TUNE.TOY_TIPTOE : TUNE.TOY) : P.tip ? TUNE.CREAK_TIPTOE : TUNE.CREAK; S.cause = toy ? 'toy' : 'creak'; S.ev.push({ k: S.cause, i: on, tip: P.tip }); } }
  S.spike = Math.max(0, S.spike - TUNE.SPIKE_DECAY * dt * (S.spike < 4 ? .75 : 1));
  // hold to deliver
  const sp = spotHere(S); let base = P.moving ? (P.tip ? TUNE.TIPTOE_NOISE : TUNE.WALK_NOISE * Math.min(1, P.speed / TUNE.WALK)) * (rug ? TUNE.RUG : 1) : 0, cause = 'step';
  if (sp && I.act && l < .1) {
    if (S.holdId !== sp.id) { S.holdId = sp.id; S.hold = 0; } if (S.hold === 0) S.ev.push({ k: 'rustle', id: sp.id }); S.hold += dt / TUNE.DELIVER;
    base = Math.max(base, sp.id === 'snack' ? TUNE.SNACK_NOISE : sp.id === 'milk' ? TUNE.MILK_NOISE : TUNE.DELIVER_NOISE); cause = sp.id === 'snack' || sp.id === 'milk' ? sp.id : 'deliver';
    if (S.hold >= 1) {
      S.hold = 0; if (sp.id === 'home') { S.out = { win: true }; S.ev.push({ k: 'win' }); return; }
      if (sp.id === 'snack' || sp.id === 'milk') { S[sp.id] = true; S.ev.push({ k: sp.id }); } else { S.done[sp.id] = true; S.count++; S.ev.push({ k: 'deliver', id: sp.id, left: SPOTS.length - S.count }); }
    }
  } else S.hold = Math.max(0, S.hold - dt * 3);
  const loud = Math.max(base, S.spike); if (S.spike > base) cause = S.cause; S.noise += (loud - S.noise) * Math.min(1, dt * (loud > S.noise ? 20 : 7));
  // who hears
  const g = S.dad; g.ph += dt; const was = g.snoring; g.snoring = g.ph % TUNE.SNORE < TUNE.SNORE_ON && g.m < .8; if (g.snoring && !was) S.ev.push({ k: 'snore' });
  for (const [who, o, rise, fall] of [['dog', S.dog, TUNE.DOG_RISE, TUNE.DOG_FALL], ['dad', g, TUNE.DAD_RISE, TUNE.DAD_FALL], ['kid', S.kid, TUNE.KID_RISE, TUNE.KID_FALL]]) {
    const d = hearDist(S, who), r = d < S.noise ? rise * (1 - d / S.noise) * dt : 0, b4 = o.m; o.m = clamp(o.m + (r || -fall * dt), 0, 1); o.hears = r > 0;
    if (r) o.blame[cause] = (o.blame[cause] || 0) + r; else for (const c in o.blame) o.blame[c] *= 1 - .25 * dt;
    if (b4 < .5 && o.m >= .5) { if (who !== 'kid') S.ev.push({ k: 'stir', who }); else if (o.st === 'bed' && !o.stirred) { o.stirred = true; S.ev.push({ k: 'stir', who }); } } if (who !== 'kid') S.peak = Math.max(S.peak, o.m);
    if (o.m >= 1 && who !== 'kid') { caught(S, who, o.blame); return; }
  }
  stepKid(S, dt); if (S.out) return; S.peakSeen = Math.max(S.peakSeen || 0, S.kid.seen);
  if (S.t >= TUNE.NIGHT) caught(S, 'dawn');
}
const stars = S => ({ done: true, quiet: S.peak < .5 && (S.peakSeen || 0) < .5, snack: S.snack && S.milk });
