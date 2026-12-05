// =====================================================================================
//  The simulation: towers on pads, the night's ten waves on the road, shots, candy canes,
//  the presents under the tree and the clock ticking from 11 pm toward midnight.
//  Pure state and numbers (no GL, no DOM, no audio): the node tests run it directly.
//  Sound and screen effects are requested through G.ev (events the main loop drains).
//  Milestone 2 (the night): whoever reaches the tree grabs a present and runs back down
//  the road; pop the thief and the present flies home, let it escape and it is gone.
// =====================================================================================
const TOWERS = {
  nut: { name: 'Nutcracker Cannon', short: 'Nutcracker', cost: 70, up: 90,
    lv: [{ range: 185, dmg: 42, rate: 1.05, shot: 'walnut', spd: 560 }, { range: 210, dmg: 70, rate: .85, shot: 'walnut', spd: 640 }] },
  gram: { name: 'Snowball Gramophone', short: 'Gramophone', cost: 60, up: 80,
    lv: [{ range: 160, dmg: 9, rate: .3, shot: 'snow', spd: 700 }, { range: 178, dmg: 11, rate: .19, shot: 'snow', spd: 760 }] },
  mint: { name: 'Peppermint Mortar', short: 'Peppermint', cost: 90, up: 110,
    lv: [{ range: 235, dmg: 32, rate: 2.1, shot: 'mint', splash: 74, flight: .85 }, { range: 255, dmg: 52, rate: 1.85, shot: 'mint', splash: 96, flight: .8 }] },
  bell: { name: 'Jingle Bell Tower', short: 'Jingle Bell', cost: 80, up: 90,
    lv: [{ range: 135, dmg: 4, rate: 1.6, slow: .45, slowT: 1.7 }, { range: 160, dmg: 8, rate: 1.25, slow: .6, slowT: 2.1 }] },
};
const TKEYS = ['nut', 'gram', 'mint', 'bell'];
const SELL_BACK = .7;
// r: body radius, h: height (shots aim at about half of it), carry: presents it can grab,
// back: speed on the way back with the loot (goblins sprint), split: what it turns into when popped
const ENEMY = {
  imp: { name: 'Coal imp', hp: 58, spd: 76, reward: 4, r: 17, h: 46, carry: 1, back: 1 },
  brute: { name: 'Snowman brute', hp: 330, spd: 40, reward: 15, r: 26, h: 120, carry: 1, back: 1, split: ['ball', 3] },
  ball: { name: 'Snowball', hp: 30, spd: 98, reward: 1, r: 13, h: 30, carry: 1, back: 1 },
  goblin: { name: 'Gift-bag goblin', hp: 80, spd: 64, reward: 7, r: 16, h: 66, carry: 2, back: 1.55 },
  // the boss: a giant grinning coal head on a parade float; slow, huge, coughs out an imp every few seconds, grabs three
  float: { name: 'Krampus float', hp: 2400, spd: 28, reward: 150, r: 52, h: 165, carry: 3, back: 1, boss: true, spit: 6.5 },
};
const PRESENTS = 8;
const MUZZLE = { nut: 64, gram: 64, mint: 66, bell: 70 };   // shot height above the pad, map units
// The night: a short prep to build, then ten waves. Each wave is groups of [kind, count, gap s, start s].
// The next wave comes by itself a breather after the last of this one has set off; Next wave sends it now.
const NIGHT = { canes: 220, prep: 25, breather: 20, hpGrow: .55, bonusPerSec: 1.2, minutesPerWave: 6 };
const WAVES = [
  [['imp', 8, 1.1, 0]],
  [['imp', 6, .8, 0], ['imp', 8, .7, 8]],
  [['imp', 8, .8, 0], ['brute', 1, 0, 6], ['imp', 6, .7, 12]],
  [['goblin', 4, 1.5, 0], ['imp', 10, .6, 5]],
  [['imp', 10, .6, 0], ['brute', 2, 4, 4], ['goblin', 4, 1.2, 10]],
  [['goblin', 7, 1, 0], ['brute', 2, 3, 6], ['imp', 12, .5, 12]],
  [['imp', 14, .45, 0], ['brute', 3, 3.5, 5], ['imp', 10, .45, 15]],
  [['goblin', 8, .9, 0], ['brute', 3, 3, 4], ['imp', 14, .45, 10], ['goblin', 4, .8, 18]],
  [['brute', 4, 2.5, 0], ['imp', 16, .4, 3], ['goblin', 10, .8, 10], ['brute', 2, 2, 18]],
  [['imp', 16, .4, 0], ['goblin', 8, .8, 5], ['float', 1, 0, 9], ['brute', 4, 2.4, 12], ['goblin', 6, .7, 20], ['imp', 14, .35, 26]],
];
const waveSpan = w => Math.max(...WAVES[w - 1].map(g => g[3] + (g[1] - 1) * g[2]));
// what is new in a wave (for the banner), by the first wave each kind appears in
const FIRST_SEEN = (() => { const m = {}; WAVES.forEach((w, i) => w.forEach(g => { if (!(g[0] in m)) m[g[0]] = i + 1; })); return m; })();

function makeGame(opt = {}) {
  return {
    t: 0, canes: opt.canes ?? NIGHT.canes, kills: 0, spent: 0,
    pads: MAP.pads.map((p, i) => ({ i, x: p[0], y: p[1], tower: null })),
    enemies: [], shots: [], fx: { splats: [], rings: [] },
    // the presents under the tree: 'pile', 'carried', 'flying' (home again) or 'lost'
    presents: Array(PRESENTS).fill('pile'), flying: [],
    wave: 0, waveAt: 0, nextAt: opt.prep ?? NIGHT.prep, queue: [], waves: opt.waves ?? true,
    over: false, overAt: 0, nid: 1, shake: 0, ev: [], grabs: 0, lost: 0, saves: 0,
  };
}
const towerStats = t => TOWERS[t.type].lv[t.lv];
const canBuild = (G, pad, type) => !G.pads[pad].tower && G.canes >= TOWERS[type].cost;
function build(G, pad, type) {
  if (!canBuild(G, pad, type)) return false;
  const T = TOWERS[type]; G.canes -= T.cost; G.spent += T.cost;
  G.pads[pad].tower = { type, lv: 0, cd: .35, paid: T.cost, fire: 0, aim: 0, face: 1, built: 0, swing: 0, id: G.nid++, twin: 0 };
  G.ev.push({ k: 'build', pad, type }); return true;
}
const upgradeCost = t => t.lv === 0 ? TOWERS[t.type].up : 0;
function upgrade(G, pad) {
  const t = G.pads[pad].tower; if (!t || t.lv > 0 || G.canes < TOWERS[t.type].up) return false;
  G.canes -= TOWERS[t.type].up; G.spent += TOWERS[t.type].up; t.paid += TOWERS[t.type].up; t.lv = 1; t.built = 0;
  G.ev.push({ k: 'upgrade', pad, type: t.type }); return true;
}
const sellValue = t => Math.floor(t.paid * SELL_BACK);
function sell(G, pad) {
  const t = G.pads[pad].tower; if (!t) return false;
  G.canes += sellValue(t); G.pads[pad].tower = null; G.ev.push({ k: 'sell', pad, type: t.type }); return true;
}

// ---- the waves and the clock
const presentsHome = G => G.presents.filter(p => p !== 'lost').length;
const presentsInPile = G => G.presents.filter(p => p === 'pile').length;
function startWave(G) {
  if (G.wave >= WAVES.length) return false;
  const w = ++G.wave, hp = 1 + NIGHT.hpGrow * (w - 1);
  G.waveAt = G.t;
  for (const [kind, count, gap, at] of WAVES[w - 1]) for (let i = 0; i < count; i++) G.queue.push({ at: G.t + at + i * gap, kind, hp: Math.round(ENEMY[kind].hp * (ENEMY[kind].boss ? 1 : hp)) });
  G.queue.sort((a, b) => b.at - a.at);              // the next to set off is last
  G.nextAt = w < WAVES.length ? G.t + waveSpan(w) + NIGHT.breather : Infinity;
  G.ev.push({ k: 'wave', n: w, fresh: Object.keys(FIRST_SEEN).filter(k => FIRST_SEEN[k] === w && k !== 'ball') });
  return true;
}
// Next wave is ready once every enemy of this wave has set off (or before the first wave)
const canCallNext = G => !G.over && G.waves && G.wave < WAVES.length && G.queue.length === 0;
const nextBonus = G => canCallNext(G) ? Math.max(0, Math.round((G.nextAt - G.t) * NIGHT.bonusPerSec)) : 0;
function callNext(G) {
  if (!canCallNext(G)) return -1;
  const bonus = nextBonus(G); G.canes += bonus; startWave(G); G.ev.push({ k: 'next', bonus }); return bonus;
}
// minutes past 11 pm: six a wave, sliding while it plays; the last wave stops at 11:59 until the road is clear
function clockMinutes(G) {
  if (G.over) return 60;
  if (G.wave === 0) return 0;
  const M = NIGHT.minutesPerWave, w = G.wave;
  if (w === WAVES.length) return (w - 1) * M + (M - 1) * sat((G.t - G.waveAt) / waveSpan(w));
  return (w - 1) * M + M * sat((G.t - G.waveAt) / (G.nextAt - G.waveAt));
}

// ---- enemies
function spawnEnemy(G, kind, hp, s = 0, off) {
  const D = ENEMY[kind], id = G.nid++;
  const e = { id, kind, s, hp, max: hp, spd: D.spd * (D.boss ? 1 : .94 + .12 * hash2(id, 3)), off: off ?? (D.boss ? 0 : (hash2(id, 9) - .5) * 26), dir: 1, loot: [], spit: D.spit || 0, mouth: 0,
    x: 0, y: 0, dx: 1, dy: 0, slow: 0, slowK: 0, hit: 0, die: 0, dead: false, done: false, run: hash2(id, 4) * 10, hop: 0, turn: 0 };
  placeEnemy(e); G.enemies.push(e);
  if (D.boss) G.ev.push({ k: 'boss', id, x: e.x, y: e.y });
  return e;
}
const bossOf = G => G.enemies.find(e => ENEMY[e.kind].boss && !e.dead) || null;
const spawnImp = (G, hp, s = 0) => spawnEnemy(G, 'imp', hp, s);
const _o = [0, 0, 0, 0];
function placeEnemy(e) { pathAt(e.s, _o); e.x = _o[0] - _o[3] * e.off; e.y = _o[1] + _o[2] * e.off; e.dx = _o[2] * e.dir; e.dy = _o[3] * e.dir; }
const enemySpeed = e => e.spd * (e.dir < 0 ? ENEMY[e.kind].back : 1) * (e.slow > 0 ? 1 - e.slowK : 1);

function damage(G, e, d, kind) {
  if (e.die > 0 || e.dead) return;
  e.hp -= d; e.hit = 1; e.hop = Math.max(e.hop, kind === 'mint' ? 1 : .5);
  G.ev.push({ k: 'hit', kind, x: e.x, y: e.y, id: e.id, enemy: e.kind });
  if (e.hp <= 0) {
    const R = ENEMY[e.kind].reward; e.die = .001; G.kills++; G.canes += R;
    G.ev.push({ k: 'kill', x: e.x, y: e.y, id: e.id, reward: R, enemy: e.kind });
    // a thief drops its loot, and every present flies home to the tree
    for (const idx of e.loot) { G.presents[idx] = 'flying'; G.flying.push({ idx, x0: e.x, y0: e.y, t: 0, T: 1.1 }); G.saves++; G.ev.push({ k: 'drop', x: e.x, y: e.y, idx }); }
    e.loot.length = 0;
  }
}
// the thief nearest to getting away first, then whoever is furthest along the road
const urgency = e => e.dir > 0 ? e.s : 2 * PATH.total - e.s;
// big: the Nutcracker saves its walnuts for the toughest enemy in range (thieves still first)
function target(G, x, y, r, big = false) {
  let best = null, bu = -1;
  for (const e of G.enemies) {
    if (e.dead || e.die !== 0 || e.s < PATH.edge - 30 || (e.x - x) ** 2 + (e.y - y) ** 2 > r * r) continue;
    const u = big ? (e.loot.length ? 1e6 : 0) + e.hp * 10 + e.s * .001 : urgency(e); if (u > bu) { bu = u; best = e; }
  }
  return best;
}
// at the tree: grab what it can carry and turn for home
function grab(G, e) {
  const n = ENEMY[e.kind].carry;
  for (let k = 0; k < n; k++) { const idx = G.presents.indexOf('pile'); if (idx < 0) break; G.presents[idx] = 'carried'; e.loot.push(idx); }
  e.dir = -1; e.s = PATH.total; e.turn = 1; G.grabs += e.loot.length;
  G.ev.push({ k: 'grab', x: e.x, y: e.y, id: e.id, n: e.loot.length, enemy: e.kind, first: G.grabs === e.loot.length && e.loot.length > 0 });
}

// one step of the simulation; beat is true on frames that cross a beat of the music
function step(G, dt, beat = false) {
  G.t += dt;
  if (G.waves && !G.over && G.t >= G.nextAt) startWave(G);
  while (G.queue.length && G.queue[G.queue.length - 1].at <= G.t) { const q = G.queue.pop(); spawnEnemy(G, q.kind, q.hp, (G.t - q.at) * ENEMY[q.kind].spd); }
  // enemies
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.hit = Math.max(0, e.hit - dt * 6); e.hop = Math.max(0, e.hop - dt * 4); e.turn = Math.max(0, e.turn - dt * 2.5);
    if (e.die > 0) {
      e.die += dt;
      if (e.die > .2) {
        e.dead = true; G.ev.push({ k: 'pop', x: e.x, y: e.y, id: e.id, enemy: e.kind });
        const sp = ENEMY[e.kind].split;
        if (sp) for (let i = 0; i < sp[1]; i++) { const b = spawnEnemy(G, sp[0], Math.round(ENEMY[sp[0]].hp * e.max / ENEMY[e.kind].hp), clamp(e.s + (i - 1) * 16 * e.dir, 0, PATH.total), (i - 1) * 15); b.hop = 1; b.dir = e.dir; placeEnemy(b); }
        if (sp) G.ev.push({ k: 'split', x: e.x, y: e.y, n: sp[1] });
        if (ENEMY[e.kind].boss) { G.shake = 1; G.ev.push({ k: 'bossdown', x: e.x, y: e.y }); }
      }
      continue;
    }
    if (e.slow > 0) e.slow -= dt;
    e.mouth = Math.max(0, e.mouth - dt * 2.5);
    // the float coughs out a coal imp every few seconds on its way in
    if (e.spit && e.dir > 0 && e.s > PATH.edge) { e.spit -= dt; if (e.spit <= 0) { e.spit = ENEMY[e.kind].spit; e.mouth = 1;
      const imp = spawnEnemy(G, 'imp', Math.round(ENEMY.imp.hp * (1 + NIGHT.hpGrow * (Math.max(1, G.wave) - 1))), Math.min(PATH.total - 10, e.s + 50)); imp.hop = 1; G.ev.push({ k: 'spit', x: e.x, y: e.y, id: e.id }); } }
    const v = enemySpeed(e); e.s += v * e.dir * dt; e.run += dt * v / 22;
    if (e.dir > 0 && e.s >= PATH.total) grab(G, e);
    placeEnemy(e);
    if (e.dir < 0 && e.s <= PATH.edge - 40) {
      e.dead = true; e.done = true;
      for (const idx of e.loot) { G.presents[idx] = 'lost'; G.lost++; }
      G.ev.push({ k: 'escape', x: e.x, y: e.y, n: e.loot.length, enemy: e.kind });
    }
  }
  G.enemies = G.enemies.filter(e => !e.dead);
  // presents flying home
  for (const f of G.flying) { f.t += dt; if (f.t >= f.T) { G.presents[f.idx] = 'pile'; f.done = true; G.ev.push({ k: 'home', idx: f.idx }); } }
  G.flying = G.flying.filter(f => !f.done);
  // towers
  for (const pad of G.pads) {
    const t = pad.tower; if (!t) continue;
    const S = towerStats(t); t.cd -= dt; t.fire = Math.max(0, t.fire - dt * 3.2); t.built = Math.min(1, t.built + dt * 2.2); t.swing *= Math.exp(-dt * 2.2);
    const e = target(G, pad.x, pad.y, S.range, t.type === 'nut');
    if (e) { t.aim = Math.atan2(e.y - pad.y, e.x - pad.x); const f = Math.sign(scrDX(e.x - pad.x, e.y - pad.y)); if (f) t.face = f; }
    if (t.cd > 0 || !e) continue;
    if (t.type === 'bell') {
      if (!beat) continue;               // the bell rings on the beat
      t.cd = S.rate; t.fire = 1; t.swing = 1;
      for (const o of G.enemies) if (!o.dead && o.die === 0 && (o.x - pad.x) ** 2 + (o.y - pad.y) ** 2 <= S.range * S.range) { o.slow = S.slowT; o.slowK = S.slow; damage(G, o, S.dmg, 'bell'); }
      G.fx.rings.push({ x: pad.x, y: pad.y, r: S.range, t: 0 }); G.ev.push({ k: 'shoot', type: 'bell', pad: pad.i });
      continue;
    }
    t.cd = S.rate; t.fire = 1; t.twin ^= 1;
    const z = MUZZLE[t.type] * (t.lv ? 1.08 : 1);
    if (S.shot === 'mint') {
      // lob to where the enemy will be when the shell lands
      const lead = e.s + enemySpeed(e) * e.dir * S.flight; pathAt(clamp(lead, 0, PATH.total), _o);
      G.shots.push({ kind: 'mint', x0: pad.x, y0: pad.y, z0: z, x1: _o[0] - _o[3] * e.off, y1: _o[1] + _o[2] * e.off, t: 0, T: S.flight, dmg: S.dmg, splash: S.splash, x: pad.x, y: pad.y, z, rot: 0 });
    } else {
      G.shots.push({ kind: S.shot, x: pad.x, y: pad.y, z, tgt: e, tx: e.x, ty: e.y, tz: ENEMY[e.kind].h * .55, spd: S.spd, dmg: S.dmg, rot: 0, side: t.lv && t.twin ? -1 : 1 });
    }
    G.ev.push({ k: 'shoot', type: t.type, pad: pad.i });
  }
  // shots
  for (const s of G.shots) {
    s.rot += dt * 14;
    if (s.kind === 'mint') {
      s.t += dt; const u = Math.min(1, s.t / s.T);
      s.x = lerp(s.x0, s.x1, u); s.y = lerp(s.y0, s.y1, u); s.z = lerp(s.z0, 0, u) + Math.sin(u * PI) * 190;
      if (u >= 1) {
        s.done = true; G.shake = Math.max(G.shake, .55);
        for (const e of G.enemies) { const d = Math.hypot(e.x - s.x, e.y - s.y); if (d <= s.splash + ENEMY[e.kind].r * .5) damage(G, e, s.dmg * (1 - .45 * Math.min(1, d / s.splash)), 'mint'); }
        G.fx.splats.push({ x: s.x, y: s.y, r: s.splash * .45, t: 0, seed: G.nid++, kind: 'mint' }); G.ev.push({ k: 'boom', x: s.x, y: s.y });
      }
      continue;
    }
    const e = s.tgt; if (e && !e.dead && e.die === 0) { s.tx = e.x; s.ty = e.y; s.tz = ENEMY[e.kind].h * .55; }
    const dx = s.tx - s.x, dy = s.ty - s.y, dz = s.tz - s.z, d = Math.hypot(dx, dy, dz), m = s.spd * dt;
    if (d <= m + 6) {
      s.done = true;
      if (e && !e.dead && e.die === 0) damage(G, e, s.dmg, s.kind); else G.ev.push({ k: 'miss', kind: s.kind, x: s.tx, y: s.ty });
    } else { s.x += dx / d * m; s.y += dy / d * m; s.z += dz / d * m; }
  }
  G.shots = G.shots.filter(s => !s.done);
  // fx that the sim owns because they last in the world
  const F = G.fx;
  for (const r of F.rings) r.t += dt; F.rings = F.rings.filter(r => r.t < .6);
  for (const s of F.splats) s.t += dt; F.splats = F.splats.filter(s => s.t < 2.6);
  G.shake = Math.max(0, G.shake - dt * 2.2);
  // midnight: the last wave has set off, the road is clear and every present that can come home has
  if (G.waves && !G.over && G.wave === WAVES.length && !G.queue.length && !G.enemies.length && !G.flying.length) {
    G.over = true; G.overAt = G.t; G.ev.push({ k: 'midnight', saved: presentsHome(G) });
  }
}
