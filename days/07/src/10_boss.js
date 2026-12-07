// =====================================================================================
//  Krampus, on his ice crag above the square. The sleigh circles him. Three phases, each with
//  one glowing weak point (his body only goes "tink"):
//   1 Horns   - two glowing horn tips; he hurls burning coal.
//   2 Lantern - the swinging naughty lantern; he calls ornament swarms, still throws coal.
//   3 Heart   - his chest opens on a coal heart; he winds up a claw swipe you can only stop by
//               hammering the heart. The last hit is the payoff.
// =====================================================================================
const BHP = { horn: 11, lantern: 28, heart: 38 };
const BOSS_MAX = BHP.horn * 2 + BHP.lantern + BHP.heart;
const HORN_TIP = [-1, 1].map(side => { const m = M4.make(); let len = 0.75; for (let i = 0; i < 4; i++) { M4child(m, m.slice(), 0, len * 0.95, 0, 0, -0.28, -0.32 * side); len *= 0.92; } return M4.pt(m, 0, len * 0.45, 0); });
const _K = M4.make(), _KH = M4.make(), _KL = M4.make(), _KR = M4.make(), _KX = M4.make(), _KN = M4.make();

function startBoss() {
  G.boss = { alive: true, phase: 1, p: BOSS.c.slice(), ry: 0, t: 0, st: 0, state: 'intro', hits: [], flash: 0, horns: [BHP.horn, BHP.horn], lantern: BHP.lantern, heart: BHP.heart,
    plates: 0, arm: 0, armL: 0, atk: 3.2, summon: 4, claw: 6, windDmg: 0, rise: 0, lantern_on: 0, look: 0, shake: 0 };
  G.bossFill = 1; $('boss').classList.add('on');
  banner('Final stage', 'Krampus'); music('boss'); SFX.roar(2.4); G.shake = 0.5;
}
function bossHP() { const b = G.boss; return Math.max(0, b.horns[0]) + Math.max(0, b.horns[1]) + Math.max(0, b.lantern) + Math.max(0, b.heart); }
function updateBoss(dt) {
  const b = G.boss; if (!b || !b.alive) return;
  b.t += dt; b.st += dt; b.flash = Math.max(0, b.flash - dt * 6);
  b.ry = faceEye(b.p);
  if (b.state === 'intro') { b.rise = sstep(0, 2.4, b.st); if (b.st > 2.8) { b.state = 'fight'; b.st = 0; callout('Break his <b>glowing horns</b>!', 3); } return; }
  if (b.state === 'stagger') { b.arm = damp(b.arm, 0, 4, dt); b.armL = damp(b.armL, 0, 4, dt); if (b.st > 2.2) { b.state = 'fight'; b.st = 0; } }
  if (b.phase >= 2) b.lantern_on = Math.min(1, b.lantern_on + dt * 1.5);
  if (b.phase === 3) b.plates = Math.min(1, b.plates + dt * 0.8);
  if (b.state === 'fight') {
    // coal throws
    b.atk -= dt;
    if (b.atk < 0.8 && b.atk + dt >= 0.8) { if (G.threat < threatCap()) { b.throwing = true; SFX.warn(); } else b.atk += 0.6; }
    if (b.throwing) b.arm = damp(b.arm, 1, 6, dt); else b.arm = damp(b.arm, 0, 3, dt);
    if (b.atk <= 0) {
      b.atk = b.phase === 1 ? 2.6 : b.phase === 2 ? 3.4 : 3.8;
      if (b.throwing) { const hand = b.hand || V.add(b.p, [3, 8, 0]); fireShot('coal', hand, null); if (b.phase === 3 && G.threat < threatCap()) { const s = fireShot('coal', V.add(hand, [0, 1, 0]), null); s.ox = -s.ox - 0.3; s.dur *= 1.15; } SFX.throw(); }
      b.throwing = false;
    }
    // phase 2: ornament swarms
    if (b.phase === 2) { b.summon -= dt; if (b.summon <= 0) { b.summon = 7.5; summonSwarm(3); } }
    // phase 3: the claw swipe
    if (b.phase === 3 && b.plates > 0.8) { b.claw -= dt; if (b.claw <= 0) { b.state = 'wind'; b.st = 0; b.windDmg = 0; SFX.roar(1.2); callout('Shoot the <b>heart</b> to stop the claw!', 1.6); } }
  }
  if (b.state === 'wind') {
    b.armL = damp(b.armL, 1, 4, dt);
    if (b.windDmg >= 8) { b.state = 'stagger'; b.st = 0; b.claw = 6.5; addScore(500, b.heartPos || b.p, 'BLOCKED!', 'w'); SFX.roar(0.8); sparks(b.heartPos || b.p, 24, GOLD, 12); }
    else if (b.st > 1.8) { b.state = 'swipe'; b.st = 0; SFX.whoosh(); }
  }
  if (b.state === 'swipe') {
    b.armL = 1 - sstep(0, 0.3, b.st) * 2;
    if (b.st > 0.18 && !b.swiped) { b.swiped = true; hurtPlayer('claw'); G.shake = 1; }
    if (b.st > 0.7) { b.state = 'fight'; b.st = 0; b.claw = 7; b.swiped = false; }
  }
  b.wind = b.state === 'wind' ? b.st / 1.8 : 0;
  G.bossFill = bossHP() / BOSS_MAX;
}
function summonSwarm(n) {
  const b = G.boss, toEye = V.norm(V.sub(R.eye, b.p)), side = V.norm(V.cross(toEye, [0, 1, 0]));
  for (let i = 0; i < n; i++) {
    const p = V.add(b.p, V.add(V.mul(side, (i - (n - 1) / 2) * 5), [0, 11 + rr(-1, 2), 0]));
    spawnFoe('orn', V.add(p, V.mul(toEye, 4)), { wait: 1.2 + i * 1.1, rad: 1.5 });
    flare(p, 3, BADC, 0.4);
  }
  SFX.spark();
}
function drawBoss() {
  const b = G.boss; if (!b || !b.alive && !b.dying) return;
  const h = b.hits; h.length = 0;
  const fl = b.flash, breathe = Math.sin(b.t * 1.4) * 0.08, y = b.p[1] - 14 * (1 - b.rise) + 4.2 + breathe;
  const lean = b.state === 'wind' ? -0.15 : b.state === 'swipe' ? 0.25 : b.state === 'stagger' ? Math.sin(b.st * 9) * 0.1 : 0;
  M4.trs(_K, b.p[0], y, b.p[2], b.ry, lean, Math.sin(b.t * 0.9) * 0.03, 1); putMesh(R.dyn, M.kr.torso, _K, fl);
  part(M.kr.leg, _KX, _K, -0.95, 0, 0, 0, 0.05, 0.06, 1, fl); part(M.kr.leg, _KX, _K, 0.95, 0, 0, 0, -0.05, -0.06, 1, fl);
  // chest plates over the heart
  const po = b.plates * 1.9;
  part(M.kr.plate, _KX, _K, -1.6, 2.8, 1.18, -po, 0, 0, 1, fl); part(M.kr.plate, _KX, _K, 1.6, 2.8, 1.18, PI + po, 0, 0, 1, fl);
  if (b.plates > 0.05) {
    const pulse = 1 + Math.sin(b.t * 7) * 0.06;
    part(M.kr.heart, _KX, _K, 0, 2.8, 0.95, 0, 0, 0, pulse, b.heartFlash || 0, 0.3 * Math.sin(b.t * 7));
    b.heartPos = M4.pt(_KX, 0, 0, 0.3); spr(b.heartPos, 2.6 * b.plates, 1, 0.4, 0.1, 0, 0); pointLight(b.heartPos, 12, [1, 0.4, 0.1], b.plates);
    if (b.phase === 3 && b.heart > 0) h.push({ c: b.heartPos, r: 1.05, weak: true, part: 'heart' });
    if (b.state === 'wind') teleRing(b.heartPos, b.wind, 3.2);
  }
  // head and horns
  part(M.kr.head, _KH, _K, 0, 4.0, 0, Math.sin(b.t * 0.7) * 0.1, -0.1 + (b.state === 'stagger' ? 0.2 : 0), 0, 1, fl);
  for (let i = 0; i < 2; i++) {
    if (b.horns[i] <= 0) continue;
    part(M.kr.horn[i], _KN, _KH, i ? 0.55 : -0.55, 1.2, -0.1, 0, 0, 0, 1, fl);
    const tip = M4.pt(_KN, HORN_TIP[i][0], HORN_TIP[i][1], HORN_TIP[i][2]);
    if (b.phase === 1) { h.push({ c: tip, r: 0.95, weak: true, part: 'horn', i }); spr(tip, 1.8, 0.62, 0.2, 1, 0, 0); }
  }
  // arms: the right one throws coal, the left swings the lantern or the claw
  const ar = -b.arm * 2.6, al = b.state === 'wind' ? -2.4 * b.armL : b.state === 'swipe' ? lerp(-2.4, 0.6, sstep(0, 0.3, b.st)) : (b.lantern_on > 0 && b.lantern > 0 ? -0.6 : 0.05);
  part(M.kr.arm, _KR, _K, 2.15, 3.6, 0, 0, ar, -0.12 - b.arm * 0.2, 1, fl);
  b.hand = M4.pt(_KR, 0, -4.1, 0.8);
  if (b.throwing) { M4.trs(_KX, b.hand[0], b.hand[1], b.hand[2], b.t * 4, b.t * 3, 0, 1.4); putMesh(R.dyn, M.coal, _KX, 0, 0.5); spr(b.hand, 2, 1, 0.5, 0.1, 0, 0); teleRing(b.hand, 1 - b.atk / 0.8, 2.4); }
  part(M.kr.arm, _KL, _K, -2.15, 3.6, 0, b.state === 'swipe' ? 0.4 : 0, al, b.state === 'wind' ? 0.5 * b.armL : 0.12, 1, fl);
  if (b.lantern_on > 0 && b.lantern > 0) {
    const hand = M4.pt(_KL, 0, -4.1, 0.8), sw = Math.sin(b.t * 1.25) * 0.75;
    M4.trs(_KX, hand[0], hand[1], hand[2], b.ry, Math.sin(b.t * 0.9) * 0.3, sw, b.lantern_on * 1.45); putMesh(R.dyn, M.kr.lantern, _KX, b.lanternFlash || 0);
    const lp = M4.pt(_KX, 0, -2.75, 0); spr(lp, 3.2, 0.45, 1, 0.25, 0, 0); pointLight(lp, 14, [0.45, 1, 0.3], 1.2);
    if (b.phase === 2) h.push({ c: lp, r: 1.5, weak: true, part: 'lantern' });
  }
  // the body: shots here only "tink"
  h.push({ c: M4.pt(_KH, 0, 0.6, 0.4), r: 1.2 }, { c: M4.pt(_K, 0, 2.7, 0), r: 2.3 }, { c: M4.pt(_K, 0, 0.9, 0), r: 1.6 }, { c: M4.pt(_KR, 0, -2.2, 0.3), r: 0.9 }, { c: M4.pt(_KL, 0, -2.2, 0.3), r: 0.9 });
  // the corrupted glow of the eyes
  spr(M4.pt(_KH, 0, 0.85, 0.8), 1.6, 1, 0.1, 0.1, 0, 0);
  b.heartFlash = Math.max(0, (b.heartFlash || 0) - 0.15); b.lanternFlash = Math.max(0, (b.lanternFlash || 0) - 0.15);
}
function hurtBoss(hit, dmg) {
  const b = G.boss;
  if (b.state === 'intro') return 0;
  if (!hit.weak) { SFX.tink(); sparks(hit.c, 4, [0.8, 0.8, 1], 4); return 0; }
  b.flash = 0.4;
  if (hit.part === 'horn') {
    b.horns[hit.i] -= dmg;
    if (b.horns[hit.i] <= 0) {
      SFX.glass(); SFX.roar(1.4); G.shake = 0.7; debris(M.chip.horn, hit.c, [rr(-4, 4), 8, rr(-4, 4)], 2, 4); sparks(hit.c, 30, BADC, 12); flare(hit.c, 6, BADC, 0.5);
      addScore(1000, hit.c, 'HORN BROKEN!', 'w');
      if (b.horns[0] <= 0 && b.horns[1] <= 0) { b.phase = 2; b.state = 'stagger'; b.st = 0; b.atk = 3.5; b.summon = 3; setTimeout(() => callout('Smash his <b>naughty lantern</b>!', 3), 1500); }
    }
  } else if (hit.part === 'lantern') {
    b.lantern -= dmg; b.lanternFlash = 1;
    if (b.lantern <= 0) {
      SFX.boom(); SFX.roar(1.8); G.shake = 0.9; sparks(hit.c, 40, BADG, 14); flare(hit.c, 9, BADG, 0.6); burst([M.chip.black, M.chip.purple], hit.c, 12, 6, 4);
      addScore(1500, hit.c, 'LANTERN SMASHED!', 'w');
      b.phase = 3; b.state = 'stagger'; b.st = 0; b.claw = 5; b.atk = 4;
      for (const e of G.foes) if (e.alive && e.type === 'orn') hurtFoe(e, 5, false, [0, 1, 0], 'boom');
      setTimeout(() => callout('His chest is open! Hit the <b>coal heart</b>!', 3), 1700);
    }
  } else if (hit.part === 'heart') {
    b.heart -= dmg; b.heartFlash = 1;
    if (b.state === 'wind') b.windDmg += dmg;
    if (b.heart <= 0) { b.heart = 0; G.bossFill = 0; addScore(5000, hit.c, 'KRAMPUS DEFEATED!', 'w'); beginPayoff(); }
  }
  G.bossFill = bossHP() / BOSS_MAX;
  return dmg;
}
// the storm's lightning shows his silhouette in the clouds before the fight
function drawRevealKrampus(alpha) {
  if (alpha <= 0.05) return;
  const p = railAt(Math.min(RAIL.len, G.s + 70)), c = [p[0] + 30, p[1] + 8, p[2] - 10];
  M4.trs(_K, c[0], c[1], c[2], faceEye(c), 0, 0, 2.2); putMesh(R.dyn, M.kr.torso, _K);
  part(M.kr.head, _KH, _K, 0, 4.0, 0); part(M.kr.horn[0], _KN, _KH, -0.55, 1.2, -0.1); part(M.kr.horn[1], _KN, _KH, 0.55, 1.2, -0.1);
  part(M.kr.arm, _KR, _K, 2.15, 3.6, 0, 0, -0.4, -0.2); part(M.kr.arm, _KL, _K, -2.15, 3.6, 0, 0, -0.4, 0.2);
  spr(M4.pt(_KH, 0, 0.85, 0.8), 3, 1, 0.1, 0.1, 0, 0);
}
