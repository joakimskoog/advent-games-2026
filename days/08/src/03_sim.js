// =====================================================================================
//  The battle simulation. No DOM and no drawing: tools/test.mjs runs it in Node.
//  Units walk toward the other workshop, stop behind allies that have stopped, and fight
//  the nearest foe ahead (or the workshop). Melee hits land a moment into the swing;
//  snowmen lob shots that follow their target. Things that the screen and the speakers
//  care about are pushed to G.ev as small events.
// =====================================================================================
const G = { mode: 'card', units: [], shots: [], ev: [], side: [], t: 0 };
const counterOf = type => ORDER.find(k => UNITS[k].counter === type);
const alive = u => u.state !== 'die';
const fair = u => u.state !== 'die' && u.state !== 'cheer' && u.state !== 'drop';     // can be hit right now
function ev(k, o) { if (G.ev.length < 400) { o = o || {}; o.k = k; G.ev.push(o); } }

function newBattle(seed = 8, opts = {}) {
  rnd = mulberry32(seed);
  const side = team => ({ team, candy: team ? AI.start : ECON.start, hp: BASE.hp, cd: { elf: 0, snowman: 0, reindeer: 0 }, santa: team ? 0 : SANTA.start, hero: null, cannons: [{ cd: 0.5 }], built: 0,
    deployed: 0, kills: 0, lost: 0, dmg: 0, earned: 0, botT: 0, calls: 0, sent: { elf: 0, snowman: 0, reindeer: 0 } });
  Object.assign(G, {
    t: 0, units: [], shots: [], ev: [], nid: 1, side: [side(0), side(1)], over: null, attract: !!opts.attract, god: !!opts.god, bot0: !!opts.bot0, botSkill: opts.skill || 1,
    // Jack's mind. defT counts down to his next look at the lane (1e9 switches him off: tests, cover shots, the trailer)
    ai: { defT: 0, nextPush: AI.firstPush, pushes: 0, plan: [], fury: false, furyT: 0 }, recent: [],
  });
}

function stepBattle(dt) {
  G.t += dt;
  for (const s of G.side) { for (const k of ORDER) s.cd[k] = Math.max(0, s.cd[k] - dt); if (s.hero && s.hero.state === 'die') s.hero = null; }
  if (!G.over) {
    G.side[0].candy += ECON.trickle * dt;
    aiStep(dt);
    if (G.bot0) botStep(0, dt);
  }
  stepUnits(dt); stepShots(dt); stepTurrets(dt);
  let n = 0; for (const u of G.units) if (!(u.state === 'die' && u.t > 0.8)) G.units[n++] = u; G.units.length = n;
}

// ---- deploying
function countAlive(team) { let n = 0; for (const u of G.units) if (u.team === team && alive(u)) n++; return n; }
function canDeploy(team, type) {
  const s = G.side[team], d = UNITS[type];
  if (!d || G.over) return 'over';
  if (s.cd[type] > 0) return 'cooldown';
  if (s.candy < d.cost) return 'candy';
  if (countAlive(team) >= MAXU) return 'full';
  return null;
}
function deploy(team, type, tag) {
  const why = canDeploy(team, type);
  if (why) { if (team === 0) ev('nope', { why, type }); return why; }
  const s = G.side[team], d = UNITS[type];
  s.candy -= d.cost;
  s.cd[type] = d.cd; s.deployed++; s.sent[type]++;
  const u = spawn(team, type);
  if (team === 0) { G.recent.push(type); if (G.recent.length > 6) G.recent.shift(); }
  if (tag === 'guard') u.guard = true;
  ev('deploy', { team, type, x: u.x, tag });
  return null;
}
function spawn(team, type) {
  const d = UNITS[type];
  const hp = team && !G.attract ? Math.round(d.hp * aiTough()) : d.hp;
  const u = { id: G.nid++, type, team, x: team ? FIELD.foeDoor : FIELD.youDoor, y: rr(0, FIELD.depth), hp, max: hp, state: 'walk', t: 0, anim: rr(0, 30),
    atk: 0.15, flash: 0, kx: 0, hit: null, walked: 0, charged: !!d.charge, swing: 9, hop: 0 };
  G.units.push(u); return u;
}
// ---- building workshop cannons
const cannonCost = team => CANNON.costs[G.side[team].cannons.length];
function canBuild(team) {
  const s = G.side[team];
  if (G.over) return 'over';
  if (s.cannons.length >= CANNON.max) return 'max';
  if (s.candy < cannonCost(team)) return 'candy';
  return null;
}
function buildCannon(team) {
  const why = canBuild(team);
  if (why) { if (team === 0) ev('nope', { why, type: 'cannon' }); return why; }
  const s = G.side[team], cost = cannonCost(team);
  s.candy -= cost;
  s.cannons.push({ cd: 0.6 }); s.built++;
  ev('build', { team, slot: s.cannons.length - 1 });
  return null;
}
const cannonX = (team, slot) => team ? FIELD.foeFront + cslot(1, slot).dx : FIELD.youFront - cslot(0, slot).dx;
// ---- calling Santa
function canCall(team) {
  const s = G.side[team];
  if (G.over) return 'over';
  if (s.hero) return 'here';
  if (s.santa < SANTA.full) return 'charge';
  return null;
}
function callSanta(team) {
  if (canCall(team)) return false;
  const s = G.side[team], dir = team ? -1 : 1, home = team ? FIELD.foeFront : FIELD.youFront;
  // just ahead of your front unit, or just in front of the nearest foe if one is closer to home (so nobody slips past him)
  let lead = null, foe = null;
  for (const u of G.units) {
    if (!fair(u)) continue;
    const g = (u.x - home) * dir;
    if (u.team === team) { if (lead == null || g > lead) lead = g; } else if (foe == null || g < foe) foe = g;
  }
  const near = foe != null ? foe - 12 : null;
  let g = lead != null ? lead + 12 : near != null ? near : 40; if (near != null) g = Math.min(g, near);
  g = clamp(g, 18, (FIELD.foeFront - FIELD.youFront) * SANTA.reach);
  const u = spawn(team, 'santa'); u.x = home + dir * g; u.y = FIELD.depth * 0.5; u.state = 'drop'; u.t = 0;
  s.santa = 0; s.hero = u; s.calls++;
  ev('santa', { team, x: u.x }); return true;
}
// he lands with a stomp that hurts and knocks back every foe around him
function stomp(u) {
  for (const e of G.units) {
    if (e.team === u.team || !fair(e) || Math.abs(e.x - u.x) > SANTA.stompR) continue;
    e.kx = (e.x >= u.x ? 1 : -1) * 110; e.charged = false; e.walked = 0;
    damage(e, SANTA.stomp, u.team, 'stomp', true);
  }
  ev('stomp', { team: u.team, x: u.x, y: u.y });
}

// ---- units
function stepUnits(dt) {
  const U = G.units;
  for (const u of U) {
    u.t += dt;
    if (u.state === 'die') continue;
    if (u.state === 'cheer') { u.anim += dt * 20; continue; }
    if (u.state === 'drop') { if (u.t >= SANTA.drop) { u.state = 'walk'; u.t = 0; u.stay = SANTA.stay; stomp(u); } continue; }
    if (u.stay != null && (u.stay -= dt) <= 0) { u.state = 'die'; u.t = 0; u.hit = null; u.left = true; ev('leave', { team: u.team, x: u.x, y: u.y }); continue; }   // Santa's visit is over: back to the sleigh
    const d = UNITS[u.type], dir = u.team ? -1 : 1;
    u.flash = Math.max(0, u.flash - dt * 5); u.swing += dt;
    if (u.kx) { u.x += u.kx * dt; u.kx *= Math.exp(-9 * dt); if (Math.abs(u.kx) < 3) u.kx = 0; u.x = clamp(u.x, 24, FIELD.W - 24); }
    if (u.hit) { u.hit.t -= dt; if (u.hit.t <= 0) { const h = u.hit; u.hit = null; resolveHit(u, h); if (G.over) continue; } }
    // the nearest foe ahead, and the workshop
    let tgt = null, gap = 1e9;
    for (const e of U) {
      if (e.team === u.team || !fair(e)) continue;
      const g = (e.x - u.x) * dir - (d.w + UNITS[e.type].w) * 0.5;
      if (g > -10 && g < gap) { gap = g; tgt = e; }
    }
    const bgap = (u.team ? u.x - FIELD.youFront : FIELD.foeFront - u.x) - d.w * 0.5;
    u.atk = Math.max(0, u.atk - dt);
    let fight = null;
    if (tgt && gap <= d.range) fight = tgt;
    else if (bgap <= d.range && (!tgt || gap > bgap)) fight = 'base';
    if (fight && !G.over) {
      u.state = 'fight'; u.walked = 0;
      if (u.atk <= 0 && !u.hit) {
        const charge = !!(d.charge && u.charged && fight !== 'base');
        u.atk = d.rate * rr(0.92, 1.08); u.swing = 0;
        u.hit = { t: charge ? 0.05 : d.hitAt, tgt: fight, charge };
        if (charge) u.charged = false;
      }
    } else {
      // walk on, unless a melee ally just ahead has stopped (anyone may pass a snowman)
      let block = false;
      for (const a of U) {
        if (a === u || a.team !== u.team || a.state === 'die' || a.state === 'walk' || a.state === 'drop') continue;
        if (UNITS[a.type].ranged && !d.ranged) continue;
        const g = (a.x - u.x) * dir;
        if (g > 0 && g < (d.w + UNITS[a.type].w) * 0.42 + 1) { block = true; break; }
      }
      if (block) u.state = 'idle';
      else {
        u.state = 'walk';
        const s = d.speed * dt; u.x += dir * s; u.walked += s; u.anim += s;
        if (d.charge && u.walked > 50) u.charged = true;
      }
    }
  }
}
function resolveHit(u, h) {
  const d = UNITS[u.type], dir = u.team ? -1 : 1;
  if (h.tgt !== 'base' && h.tgt.state === 'die') return;
  if (d.ranged) {
    const base = h.tgt === 'base', tx = base ? (u.team ? FIELD.youFront - 8 : FIELD.foeFront + 8) : h.tgt.x;
    const dist = Math.abs(tx - u.x);
    G.shots.push({ team: u.team, kind: u.team ? 'ice' : 'snow', src: u.type, dmg: d.dmg, tgt: h.tgt, t: 0, T: clamp(dist / 105, 0.3, 0.75),
      sx: u.x + dir * 5, sy: u.y, sz: d.throwH, tx, ty: base ? 4 : h.tgt.y, tz: base ? 26 : 8, arc: 8 + dist * 0.12, x: u.x, y: u.y, z: d.throwH });
    ev('throw', { team: u.team, x: u.x });
    return;
  }
  if (h.tgt === 'base') { hitBase(1 - u.team, d.dmg * (d.siege || BASE.siege), u.x + dir * 8, u.team); ev('melee', { team: u.team, x: u.x + dir * 8, base: true }); return; }
  const e = h.tgt;
  const g = (e.x - u.x) * dir - (d.w + UNITS[e.type].w) * 0.5;
  if (g > d.range + 8) return;                  // knocked out of reach mid-swing
  if (d.splash) {
    // Santa's sack: every foe in reach takes the hit and is shoved back a little
    ev('melee', { team: u.team, x: e.x, y: e.y, type: u.type, sack: true });
    for (const o of G.units) {
      if (o.team === u.team || !fair(o)) continue;
      const og = (o.x - u.x) * dir - (d.w + UNITS[o.type].w) * 0.5;
      if (og > -8 && og <= d.range + d.splash) { o.kx = dir * 45; damage(o, d.dmg, u.team, null, true); }
    }
    return;
  }
  let dmg = d.dmg, tag = null;
  if (d.counter === e.type) { dmg *= COUNTER; tag = 'super'; }
  if (h.charge) { dmg *= d.charge; if (!UNITS[e.type].hero) e.kx = dir * 120; tag = 'charge'; }
  ev('melee', { team: u.team, x: e.x, y: e.y, type: u.type, charge: h.charge });
  damage(e, dmg, u.team, tag);
}
// santa: Santa's own hits pay no bounty, so his visit can't snowball the candy
function damage(e, dmg, by, tag, santa) {
  if (e.state === 'die') return;
  e.hp -= dmg; e.flash = 1;
  const s = G.side[by]; s.dmg += dmg;
  if (!s.hero && !G.over) s.santa = Math.min(SANTA.full, s.santa + dmg * SANTA.perDmg / (1 + SANTA.tire * s.calls));
  ev('hit', { x: e.x, y: e.y, team: e.team, type: e.type, tag, dmg });
  if (e.hp <= 0) kill(e, by, santa);
}
function kill(e, by, santa) {
  e.state = 'die'; e.t = 0; e.hit = null; e.hp = 0;
  G.side[e.team].lost++;
  let bounty = 0;
  if (by != null && !G.over) {
    const s = G.side[by]; s.kills++;
    if (by === 0 && !santa) { bounty = Math.round(UNITS[e.type].bounty * (e.guard ? AI.guardBounty : 1)); s.candy += bounty; s.earned += bounty; }
    if (by === 1) s.candy += UNITS[e.type].bounty * AI.bounty;
    if (!s.hero) s.santa = Math.min(SANTA.full, s.santa + SANTA.perKill / (1 + SANTA.tire * s.calls));
  }
  ev('die', { x: e.x, y: e.y, team: e.team, type: e.type, bounty });
}
function hitBase(team, dmg, x, by) {
  if (G.over) return;
  const s = G.side[team];
  s.hp -= dmg; G.side[by].dmg += dmg; s.hitAt = G.t;
  if (G.attract || (G.god && team === 0)) s.hp = Math.max(s.hp, BASE.hp * 0.4);
  ev('base', { team, x, dmg });
  if (s.hp <= 0) { s.hp = 0; endBattle(1 - team); }
}
function endBattle(winner) {
  G.over = { winner, t: G.t };
  for (const u of G.units) {
    if (u.state === 'die') continue;
    if (u.team === winner) { u.state = 'cheer'; u.hit = null; u.anim = rr(0, 10); }
    else { u.state = 'die'; u.t = -rr(0.1, 0.9); u.shatter = true; G.side[u.team].lost++; }
  }
  G.shots.length = 0;
  ev('over', { winner });
}

// ---- shots: lobbed snowballs, ice shards and cannonballs that follow their target
function stepShots(dt) {
  for (const s of G.shots) {
    s.t += dt;
    if (s.tgt !== 'base' && s.tgt.state !== 'die') { s.tx = s.tgt.x; s.ty = s.tgt.y; }
    const p = Math.min(1, s.t / s.T);
    s.x = lerp(s.sx, s.tx, p); s.y = lerp(s.sy, s.ty, p); s.z = lerp(s.sz, s.tz, p) + s.arc * 4 * p * (1 - p);
    if (p >= 1) { s.done = true; land(s); if (G.over) return; }
  }
  let n = 0; for (const s of G.shots) if (!s.done) G.shots[n++] = s; G.shots.length = n;
}
function land(s) {
  if (s.tgt === 'base') { hitBase(1 - s.team, s.dmg, s.x, s.team); ev('splash', { x: s.x, y: s.y, z: s.z, kind: s.kind, base: true }); return; }
  let e = s.tgt.state !== 'die' ? s.tgt : null;
  if (!e) { let bd = 9; for (const u of G.units) if (u.team !== s.team && fair(u) && Math.abs(u.x - s.x) < bd) { bd = Math.abs(u.x - s.x); e = u; } }
  ev('splash', { x: s.x, y: s.y, z: s.z, kind: s.kind });
  if (!e) return;
  let dmg = s.dmg, tag = null;
  if (s.src !== 'base' && UNITS[s.src].counter === e.type) { dmg *= COUNTER; tag = 'super'; e.kx = (s.team ? -1 : 1) * 70; e.charged = false; e.walked = 0; }  // snowball to the face: knocked back, charge lost
  damage(e, dmg, s.team, tag);
}

// ---- each workshop's cannons cover the ground in front of its door; each one fires on its own
function stepTurrets(dt) {
  if (G.over) return;
  for (const s of G.side) {
    const front = s.team ? FIELD.foeFront : FIELD.youFront, dir = s.team ? -1 : 1;
    s.cannons.forEach((c, i) => {
      c.cd = Math.max(0, c.cd - dt);
      if (c.cd > 0) return;
      let best = null, bd = BASE.range;
      for (const e of G.units) if (e.team !== s.team && fair(e)) { const g = (e.x - front) * dir; if (g < bd) { bd = g; best = e; } }
      if (!best) return;
      c.cd = BASE.rate * rr(0.95, 1.1);
      const x = cannonX(s.team, i) + dir * 5, z = cslot(s.team, i).z + 3;
      G.shots.push({ team: s.team, kind: s.team ? 'icecannon' : 'cannon', src: 'base', dmg: BASE.dmg, tgt: best, t: 0, T: 0.45 + z * 0.003, sx: x, sy: 0, sz: z, tx: best.x, ty: best.y, tz: 8, arc: 10, x, y: 0, z });
      ev('cannon', { team: s.team, x, z, slot: i });
    });
  }
}

// ---- Jack Frost: a second player (see AI in 02_data.js)
const aiTough = () => 1 + AI.hpGrow * G.t / 60 + (G.ai.fury ? AI.rage * (G.t - G.ai.furyT) / 60 : 0);
// your army as he reads it: what's on the lane counts double, what you've sent lately once
function aiRead() {
  const n = { elf: 0, snowman: 0, reindeer: 0 };
  for (const u of G.units) if (u.team === 0 && fair(u) && n[u.type] != null) n[u.type] += 2;
  for (const t of G.recent) n[t]++;
  let top = null; for (const k of ORDER) if (n[k] && (!top || n[k] > n[top])) top = k;
  return top;
}
// a group of troops worth about `value` candy: `lean` of them the counter to `top` (your troop he's answering), the rest any type
function aiPlan(value, top, lean) {
  const plan = [];
  for (let i = 0; i < 40 && value >= UNITS.elf.cost; i++) {
    const t = top && rnd() < lean ? counterOf(top) : ORDER[Math.floor(rnd() * 3)];
    if (UNITS[t].cost <= value) { plan.push(t); value -= UNITS[t].cost; }
  }
  return plan;
}
function aiStep(dt) {
  const A = G.ai, s = G.side[1];
  s.candy += (AI.income + AI.ramp * (G.attract ? 25 : G.t)) * (A.fury ? 1 + AI.furyIncome * (G.t - A.furyT) / 60 : 1) * dt;
  if (!A.fury && !G.attract && G.t >= AI.patience && A.defT < 1e8) { A.fury = true; A.furyT = G.t; ev('fury'); }
  if ((A.defT -= dt) > 0) return;
  A.defT = rr(AI.think[0], AI.think[1]);
  const home = FIELD.foeFront, w = { elf: 0, snowman: 0, reindeer: 0 };
  let threat = 0, near = 1e9, army = 0;
  for (const u of G.units) {
    if (!fair(u)) continue;
    if (u.team === 1) { army += UNITS[u.type].cost * u.hp / u.max; continue; }
    const g = home - u.x; if (g > AI.alert) continue;
    const v = UNITS[u.type].hero ? 120 : UNITS[u.type].cost;
    threat += v; near = Math.min(near, g);
    if (w[u.type] != null) w[u.type] += v * (1.5 - g / AI.alert);
  }
  // a cannon when it's time (the second one sooner once his workshop is hurt): built the moment he can pay, even under
  // attack, and saved for before his next push
  const n = s.cannons.length, due = !G.attract && n < CANNON.max && (G.t >= AI.buildAt[n - 1] || (n < 2 && s.hp < BASE.hp * AI.buildHurt));
  if (due && canBuild(1) === null) { buildCannon(1); return; }
  const need = threat * AI.defRatio - army;
  // defend first: your troops are close and his army out there can't hold them. Any planned push is dropped, and he
  // answers with the troop that beats what's coming hardest as soon as he can pay for it (`miss` of the time he misreads it)
  // halfway to a cannon that's due, he holds the candy back unless your troops are near his door
  const saving = due && s.candy >= cannonCost(1) * 0.5 && near > AI.door * 3;
  if (need > 0 && !saving) {
    A.plan.length = 0;
    // the counter to the hardest threat, or while that one's cooling down, the counter to the next
    const pick = rnd() < AI.miss ? [ORDER[Math.floor(rnd() * 3)]] : ORDER.filter(k => w[k] > 0).sort((a, b) => w[b] - w[a]).map(counterOf);
    const t = pick.find(k => canDeploy(1, k) === null) || (near < AI.door && ORDER.find(k => canDeploy(1, k) === null));   // at his door: anything ready
    if (t) deploy(1, t, 'guard');
    return;
  }
  if (need > 0) return;
  // the push he's sending goes out as the cooldowns allow, whatever's ready first
  if (A.plan.length) {
    const i = A.plan.findIndex(t => canDeploy(1, t) === null);
    if (i >= 0) deploy(1, A.plan.splice(i, 1)[0]);
    if (!A.plan.length) A.nextPush = G.t + rr(AI.pushRest[0], AI.pushRest[1]);
    return;
  }
  if (due) return;   // saving for that cannon first
  // attack: the lane is quiet (or he's well ahead there) and the candy is saved, so out goes a push
  if (G.t >= A.nextPush && (army >= threat || s.candy > AI.pushMax)) {
    const size = G.attract ? 60 : Math.min(AI.pushMax, AI.push + AI.pushGrow * G.t / 60);
    if (s.candy >= size || G.attract) {
      A.plan = aiPlan(size, aiRead(), AI.counterShare); A.pushes++;
      const c = {}; let theme = null; for (const t of A.plan) { c[t] = (c[t] || 0) + 1; if (c[t] > A.plan.length * 0.55) theme = t; }
      ev('push', { n: A.pushes, theme });
    }
  }
}

// ---- a simple commander for your side: the attract battle behind the start card, and the balance tests
function botStep(team, dt) {
  const s = G.side[team]; s.botT -= dt; if (s.botT > 0) return;
  s.botT = rr(0.35, 0.7) / G.botSkill;
  const dir = team ? -1 : 1, home = team ? FIELD.foeFront : FIELD.youFront;
  let threat = null, td = 1e9, near = 0, foes = 0;
  for (const u of G.units) {
    if (!alive(u) || u.team === team) continue;
    foes++; const g = (u.x - home) * dir;
    if (g < td) { td = g; threat = u; }
    if (g < 170) near++;
  }
  let mine = 0, lead = -1e9; for (const u of G.units) if (alive(u) && u.team === team) { mine++; lead = Math.max(lead, (u.x - home) * dir); }
  if (canCall(team) === null && (near >= 2 || foes >= 4 || (lead > 300 && mine >= 3))) callSanta(team);
  // another cannon once the purse allows, sooner when the workshop is under pressure
  const n = s.cannons.length;
  if (!G.attract && n < CANNON.max && s.candy >= cannonCost(team) + 20 && (near >= 3 || s.hp < BASE.hp * 0.85 || G.t > 55 * n)) { buildCannon(team); return; }
  // nothing coming: save up and send a group rather than one unit at a time
  if (!threat || td > 260) { if (s.candy < 75 && mine < 3) return; }
  const want = threat ? counterOf(threat.type) : s.candy >= 45 ? 'reindeer' : s.candy >= 30 ? 'snowman' : 'elf';
  if (canDeploy(team, want) === null) deploy(team, want);
  else if (threat && td < 120 && canDeploy(team, 'elf') === null) deploy(team, 'elf');
}
