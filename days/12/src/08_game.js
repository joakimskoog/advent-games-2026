// =====================================================================================
//  The game: modes (card -> play -> pay -> results -> play), clicks turned into squash, crumbs,
//  +N and sound, purchases turned into a growing bakery and busy elves, golden cookies, the
//  payoff (the North Pole lights up and Santa collects the delivery to Jingle Bells), the HTML
//  counter and cards (written only when values change), input and stats() for tests and perf.
// =====================================================================================
const PERF = { last: 0, acc: 0, frames: 0, fps: 60, ms: 16.7, cpu: 0, worst: 0, worstAcc: 0 };
const G = {
  mode: 'card', t: 0, fast: 1, q: [],
  built: {}, strOn: [null, null, null, null], litK: 0.85, payGlow: 0, payGlowTo: 0, party: false, pileN: 0, pileExtra: null,
  elves: [], snowmen: [], express: [], tossAcc: 0, expAcc: 0, gold: null, sleigh: null, pay: null,
  ck: { q: 0, v: 0, s: 1, sTo: 1, hover: 0, flash: 0, ring: -1, held: 0 },
  combo: 0, lastClick: -9, shown: 0, bump: 0, bumpV: 0,
  aur: 0, aurTo: 0, gold2: 0, warm: 0, warmTo: 0, dim: 1, dimTo: 1, flash: 0, snow: 70,
  resT: 0, res: null, best: null, newBest: false, delivered: false, games: 0,
  smokeAcc: 0, flyAcc: 0, attract: 0, showKeys: true, bot: null,
};
const nextSeed = () => (DEV && PARAMS.has('seed') && G.games === 0) ? +PARAMS.get('seed') | 0 : ((Date.now() ^ (G.games * 2654435761)) >>> 0) % 1000000 + 1;
// a tiny scheduler on the game clock (follows ?fast, pauses with the tab)
function later(dt, fn) { G.q.push({ at: G.t + dt, fn }); }
function runLater() { if (!G.q.length) return; const due = G.q.filter(e => e.at <= G.t); G.q = G.q.filter(e => e.at > G.t); for (const e of due) e.fn(); }
// the best delivery time is the one thing kept between visits
const BEST_KEY = 'advent26-day12-best';
function loadBest() { try { const v = parseFloat(localStorage.getItem(BEST_KEY)); G.best = v > 0 ? v : null; } catch (e) { G.best = null; } }
function saveBest() { try { localStorage.setItem(BEST_KEY, String(G.best)); } catch (e) {} }

// ---- runs
function startGame() {
  if (G.mode !== 'card') return;
  audioUnlock(); windOn();
  $('card').classList.add('hide');
  newRun();
}
function setMode(m) { G.mode = m; document.body.className = m + (IN.touch ? ' touch' : '') + (LAY.portrait ? ' port' : ''); }
function newRun() {
  audioUnlock(); windOn(); stopSong();
  // the bakery shrinks back to the tiny kitchen in a puff of snow
  for (const name of Object.keys(G.built)) if (name !== 'hut') { const dx = (BUILDINGS.find(b => b[0] === name) || [0, 0])[1]; poof(bx(dx), LAY.gy - 10, 6, tint(0.9, 0.93, 1, 0.8), 4); }
  for (const m of G.snowmen) { const p = LAY.snowmen[m.slot]; if (p) poof(p[0], p[1] - 8, 5, tint(0.92, 0.95, 1, 0.85), 3); }
  newGame(nextSeed()); G.games++;
  Object.assign(G, { built: { hut: -9 }, strOn: [null, null, null, null], litK: 0.85, payGlow: 0, payGlowTo: 0, party: false, pileN: 0, pileExtra: null, elves: [], snowmen: [], express: [], tossAcc: 0, expAcc: 0, gold: null, sleigh: null, pay: null,
    combo: 0, lastClick: -9, shown: 0, aurTo: 0, warmTo: 0, dimTo: 1, snow: 70, resT: 0, res: null, newBest: false, delivered: false, q: [] });
  buildStrings();
  setMode('play');
  $('res').classList.add('hide');
  HUD.cache = {};
  cardsUpdate(true);
}

// ---- the giant cookie: a click (pointer at gx, gy, or a key: somewhere on the cookie)
function clickCookie(gx, gy) {
  if (G.mode !== 'play' && G.mode !== 'pay') return 0;
  const [cx, cy] = LAY.cookie;
  if (gx == null) { const a = vr(0, TAU), r = vr(0, 30); gx = cx + Math.cos(a) * r; gy = cy + Math.sin(a) * r; }
  const n = click(), K = G.ck;
  // squash at once, then the spring bounces it back (smaller when the click didn't count)
  K.q = n ? 0.11 : 0.05; K.v = 0; K.flash = n ? 1 : 0.4; K.ring = n ? 0 : K.ring;
  if (!n) return 0;
  G.combo = G.t - G.lastClick < 0.42 ? Math.min(G.combo + 1, COMBO.length - 1) : 0; G.lastClick = G.t;
  sfx('crunch', 0.035, G.combo, E.frenzy > 0);
  const fz = E.frenzy > 0;
  pop('+' + fmtS(n), gx + vr(-4, 4), gy - 6, fz ? tint(1, 0.86, 0.3) : tint(1, 0.96, 0.84), 2, 0.85, true, -46);
  // crumbs: fly out from where it was hit, bounce on the snow under the cookie and settle
  const m = 4 + Math.min(6, Math.floor(Math.log10(n + 1) * 2)) + (fz ? 3 : 0);
  for (let i = 0; i < m; i++) {
    const dx = gx - cx, dy = gy - cy, d = Math.max(1, Math.hypot(dx, dy)), out = vr(25, 70);
    const cc = [C.dough, C.doughL, C.doughD, C.doughLL, C.icing][Math.random() < 0.12 ? 4 : (Math.random() * 4) | 0];
    part({ k: 'crumb', x: gx + vr(-3, 3), y: gy + vr(-3, 3), vx: dx / d * out + vr(-30, 30), vy: -vr(50, 110), g: 330, drag: 0.6, life: vr(1.1, 1.9), c: cc, s: Math.random() < 0.35 ? 2 : 1, floor: LAY.cookie[1] + 44 + vr(0, 9) });
  }
  if (fz) sparkles(gx, gy, 3, [tint(1, 0.9, 0.5), WHITE], 30, 0.5);
  G.bump = 1;
  return n;
}
function cookieUpdate(dt) {
  const K = G.ck;
  // a bouncy spring: squash q pulls back to the press depth (pressed in while held)
  const target = K.held > 0 ? 0.035 : 0;
  const a = -420 * (K.q - target) - 13 * K.v; K.v += a * dt; K.q += K.v * dt;
  K.s = damp(K.s, K.sTo, 14, dt);
  K.flash = Math.max(0, K.flash - dt * 6);
  if (K.ring >= 0) { K.ring += dt; if (K.ring > 0.3) K.ring = -1; }
  if (G.t - G.lastClick > 0.6) G.combo = 0;
}

// ---- the cards
function buyCard(i) {
  if (G.mode !== 'play') return false;
  if (!buy(i)) { sfx('nope', 0.1); shakeCard(i); return false; }
  return true;
}

// ---- events -> light, effects and sound
function handleEvents() {
  for (const e of E.ev) {
    switch (e.k) {
      case 'buy': bought(e); break;
      case 'stage': grow(e.n); break;
      case 'lights': lightString(e.n - 1); break;
      case 'see': discover(e.i); break;
      case 'gold': spawnGold(e); break;
      case 'frenzy': break;
      case 'frenzyEnd': sfx('frenzyEnd', 0.2); setTxt('fzt', ''); break;
      case 'goal': later(0.15, beginPayoff); break;
    }
  }
  E.ev.length = 0;
}
function bought(e) {
  sfx('buy' + e.i, 0.04, e.n);
  bumpCard(e.i);
  const [cx, cy] = LAY.cookie;
  if (e.i === 0) {
    // a candy cane: the cookie sparkles and its clicks double
    sparkles(cx, cy, 16, [C.red, WHITE, tint(1, 0.9, 0.6)], 50, 0.7);
    G.ck.q = -0.08; G.ck.v = 0;
    pop('CLICKS X2!', cx, cy - 56, tint(1, 0.8, 0.8), 1, 1.2);
  } else if (e.i === 1) {
    // an oven: a puff of warm smoke from the bakery and a cookie or two straight out of it
    const ch = chimneys(); if (ch.length) { const [x, y] = ch[(Math.random() * ch.length) | 0]; poof(x, y, 4, tint(0.8, 0.82, 0.95, 0.6), 3); flyCookie(x, y); }
    pop('+OVEN', bx(0), LAY.gy - 56, tint(1, 0.78, 0.5), 1, 1);
  } else if (e.i === 2) {
    // an elf: one hops out of the door (until ten are out; then the ones out cheer)
    const want = elvesWanted();
    if (G.elves.length < want) addElf(true); else { const el = G.elves[(Math.random() * G.elves.length) | 0]; if (el) { el.hop = 0.4; } }
    pop('+ELF', bx(0), LAY.gy - 56, tint(0.7, 1, 0.7), 1, 1);
  } else if (e.i === 3) {
    // a snowman baker: pops up out of the snow (until six stand there; then one of them tosses a cookie)
    if (G.snowmen.length < Math.min(LAY.snowmen.length, E.lv[3])) addSnowman(true);
    else { const m = G.snowmen[(Math.random() * G.snowmen.length) | 0]; if (m) tossCookie(m); }
    const p = LAY.snowmen[Math.min(E.lv[3], LAY.snowmen.length) - 1] || LAY.snowmen[0];
    pop('+SNOWMAN', p[0], p[1] - 34, tint(0.85, 0.95, 1), 1, 1);
  } else {
    // a reindeer: leaps off the roof with a sack of cookies, sleigh bells and all
    launchExpress();
    pop('+REINDEER', bx(0), LAY.gy - 64, tint(1, 0.8, 0.7), 1, 1);
  }
}
// a card discovered: it flips from ??? to what it is, with a chime and a pop over the bakery
function discover(i) {
  const el = $('c' + i); el.classList.remove('new'); void el.offsetWidth; el.classList.add('new');
  paintIcon(i);
  HUD.cache = {}; cardsUpdate(false);
  if (G.mode !== 'play') return;
  sfx('unlock', 0.3);
  pop('NEW: ' + UPS[i].name.toUpperCase() + '!', LAY.portrait ? bx(0) : bx(-10), LAY.gy - (LAY.portrait ? 76 : 70), tint(1, 0.92, 0.6), 1, 2.2);
}
// the card icons: what it is, or a dark silhouette until it is discovered
const ICONS = () => [ICON.cane, ICON.oven, ICON.elf, ICON.snowman, ICON.deer];
function paintIcon(i) { const p = E.seen[i] ? ICONS()[i] : silhouette(ICONS()[i]); $('i' + i).getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.d.buffer.slice(0)), p.w, p.h), 0, 0); }
// the bakery grows (stage n): 1 the brick oven, 2 the shop, 3 a second floor and lamps, 4 the factory
function grow(n) {
  const name = ['oven', 'shop', 'hut2', 'factory'][n - 1]; if (!name) return;
  G.built[name] = G.t + 0.1;
  if (name === 'hut2') buildStrings();
  const dx = name === 'hut2' ? 0 : (BUILDINGS.find(b => b[0] === name) || [0, 0])[1], x = bx(dx), y = LAY.gy;
  later(0.1, () => { poof(x, y - 4, 10, tint(0.92, 0.95, 1, 0.85), 4); sparkles(x, y - 30, 14, [WHITE, tint(1, 0.9, 0.5)], 40, 0.8); });
  sfx('grow', 0.3);
  pop(['BRICK OVEN!', 'COOKIE SHOP!', 'BIG BAKERY!', 'COOKIE FACTORY!'][n - 1], x, LAY.gy - (name === 'factory' ? 80 : 60), tint(1, 0.9, 0.55), 1, 1.8);
}
// the North Pole lights up: string k switches on bulb by bulb
function lightString(k) {
  if (k < 0 || k >= STRINGS.length || G.strOn[k] != null) return;
  G.strOn[k] = G.t;
  sfx('lights', 0.1, k);
  const st = STRING_BULBS[k], mid = st.pts[st.pts.length >> 1];
  later(0.3, () => sparkles(bx(mid.x), LAY.gy + mid.y, 10, [WHITE, tint(1, 0.9, 0.5)], 30, 0.6));
  if (G.mode === 'play') pop(`${Math.round(LIGHTS[k] * 100)}% OF THE DELIVERY!`, LAY.portrait ? bx(0) : bx(-10), LAY.gy + mid.y - 12, tint(1, 0.92, 0.6), 1, 1.6);
}

// ---- golden cookies
function spawnGold(e) {
  if (G.mode !== 'play' || G.gold) return;
  const Z = LAY.gold;
  G.gold = { x: Math.round(Z.x + e.u * Z.w), y: Math.round(Z.y + e.v * Z.h), t0: G.t, life: e.life, caught: false, ct: 0 };
  sfx('goldIn', 0.2);
}
function goldUpdate(dt) {
  const g = G.gold; if (!g) return;
  if (g.caught ? G.t - g.ct > 0.3 : G.t - g.t0 > g.life) G.gold = null;
  else if (!g.caught && Math.random() < dt * 9) part({ k: 'twinkle', x: g.x + vr(-12, 12), y: g.y + vr(-10, 10), vx: vr(-4, 4), vy: vr(-10, -2), drag: 1, life: vr(0.4, 0.8), c: tint(1, 0.9, 0.5), add: true, s: 1 });
}
function catchGoldAt() {
  const g = G.gold; if (!g || g.caught || G.mode !== 'play') return false;
  g.caught = true; g.ct = G.t;
  const r = catchGold();
  sfx('goldGet', 0.1);
  sparkles(g.x, g.y, 30, [tint(1, 0.9, 0.4), WHITE, tint(1, 0.7, 0.3)], 60, 1);
  G.flash = 0.35;
  if (r.kind === 'frenzy') { pop(`FRENZY! X${FRENZY_MUL}`, g.x, g.y - 22, tint(1, 0.88, 0.3), 2, 1.8); elvesHop(); }
  else pop('LUCKY! +' + fmtS(r.n), g.x, g.y - 22, tint(1, 0.88, 0.3), 2, 1.8);
  return true;
}

// ---- elves: one walks out of the door for every elf bought (ten at most), carries trays to the pile and back
const elvesWanted = () => Math.min(10, E.lv[2]) + (G.mode === 'pay' || G.mode === 'results' || G.delivered ? 3 : 0);
// hop: one comes out of the door with a puff; else (many at once) they start spread along the path
function addElf(hop) {
  const k = G.elves.length, door = elfDoor(), pe = elfPileX(), u = hop ? 0 : Math.random();
  G.elves.push({ x: lerp(door, pe, u), dir: pe < door ? -1 : 1, carry: Math.random() < 0.5 || hop, frame: k, ft: vr(0, 4), lane: k % 3, speed: vr(12, 17), hop: hop ? 0.4 : 0, pose: 'walk', wait: hop ? 0 : vr(0, 0.6) });
  if (hop) poof(door, LAY.gy + 2, 3, tint(0.9, 0.93, 1, 0.7), 2);
}
function elvesHop() { G.elves.forEach((e, k) => later(k * 0.06, () => { e.hop = 0.4; })); }
function elvesUpdate(dt) {
  const want = elvesWanted();
  while (G.elves.length < want) addElf(G.mode === 'play' && want - G.elves.length === 1);
  const door = elfDoor(), pileEnd = elfPileX();
  const party = G.mode === 'pay' || G.mode === 'results';
  const busy = (1 + Math.min(10, E.lv[2]) * 0.04) * (E.frenzy > 0 ? 1.7 : 1);
  for (const e of G.elves) {
    if (e.hop > 0) e.hop = Math.max(0, e.hop - dt);
    if (party) {
      e.pose = G.sleigh && G.sleigh.phase === 'hover' ? 'wave' : 'cheer'; e.dir = G.sleigh ? (G.sleigh.x < e.x ? -1 : 1) : e.dir;
      if (e.hop <= 0 && Math.random() < dt * 0.8) e.hop = 0.4;
      continue;
    }
    e.pose = 'walk';
    if (e.wait > 0) { e.wait -= dt; continue; }
    const tx = e.carry ? pileEnd : door;
    e.dir = tx < e.x ? -1 : 1;
    e.x += e.dir * e.speed * busy * dt;
    e.ft += dt * e.speed * busy / 2.2; e.frame = Math.floor(e.ft);
    if ((e.dir < 0 && e.x <= tx) || (e.dir > 0 && e.x >= tx)) {
      e.x = tx;
      if (e.carry) { e.carry = false; e.wait = vr(0.1, 0.4); const [px, py] = LAY.pile; sparkles(px + vr(-8, 8), py - 14, 2, [WHITE], 14, 0.4); }
      else { e.carry = true; e.wait = vr(0.2, 0.9); }
    }
  }
}

// ---- snowman bakers: one pops up for every snowman bought (six at most) and they toss cookies onto the pile, more the more there are
function addSnowman(fresh) {
  const slot = G.snowmen.length, p = LAY.snowmen[slot]; if (!p) return;
  G.snowmen.push({ slot, t0: fresh ? G.t : G.t - 9, toss: 0 });
  if (fresh) { poof(p[0], p[1] - 4, 8, tint(0.92, 0.95, 1, 0.85), 3); sparkles(p[0], p[1] - 16, 6, [WHITE], 30, 0.5); }
}
function tossCookie(m) {
  const p = LAY.snowmen[m.slot]; if (!p) return;
  m.toss = 0.45; flyCookie(p[0] + (p[0] < LAY.cookie[0] ? 4 : -4), p[1] - 24);
}
function snowmenUpdate(dt) {
  const want = Math.min(LAY.snowmen.length, E.lv[3]);
  while (G.snowmen.length < want) addSnowman(G.mode === 'play' && want - G.snowmen.length === 1);
  for (const m of G.snowmen) if (m.toss > 0) m.toss -= dt;
  if ((G.mode === 'play' || G.mode === 'pay') && G.snowmen.length) {
    G.tossAcc += dt * Math.min(2.2, 0.3 + 0.1 * E.lv[3]) * (E.frenzy > 0 ? 2 : 1);
    while (G.tossAcc >= 1) { G.tossAcc -= 1; const m = G.snowmen[(Math.random() * G.snowmen.length) | 0]; if (G.t - m.t0 > 0.7 && m.toss <= 0) tossCookie(m); }
  }
}
// ---- the Reindeer Express: flights leave the roof more often the more reindeer you have (three in the air at most)
function launchExpress() {
  if (G.express.length >= 3) return;
  const dir = Math.random() < 0.5 ? -1 : 1, x0 = bx(vr(-14, 14)), y0 = LAY.gy - vr(36, 46), S = LAY.sky;
  const x3 = dir > 0 ? Math.max(LAY.ox + (LAY.portrait ? 150 : 250), x0) + 40 : LAY.ox - 40, y3 = vr(S.y0, S.y1);
  G.express.push({ dir, a: 0, T: vr(2.6, 3.4), ph: Math.random() * 9, p0: [x0, y0], p1: [x0 + dir * 10, y0 - 30], p2: [lerp(x0, x3, 0.55), y3 - 8], p3: [x3, y3] });
  if (G.mode === 'play') sfx('buy4', 0.6);
}
function expressUpdate(dt) {
  for (const f of G.express) {
    f.a += dt;
    if (Math.random() < dt * 16) { const [x, y] = expressAt(f); part({ k: Math.random() < 0.4 ? 'twinkle' : 'spark', x: x - f.dir * 12, y: y - 8 + vr(-2, 2), vx: -f.dir * vr(2, 8), vy: vr(-2, 6), drag: 1.5, life: vr(0.4, 0.8), c: [tint(1, 0.9, 0.5), WHITE][(Math.random() * 2) | 0], add: true, s: 1 }); }
  }
  G.express = G.express.filter(f => f.a < f.T);
  const n = E.lv[4];
  if (n > 0 && (G.mode === 'play' || G.mode === 'pay')) {
    G.expAcc += dt * Math.min(0.9, 0.16 + 0.06 * n);
    if (G.expAcc >= 1) { G.expAcc -= 1; launchExpress(); }
  }
}

// ---- the bakery at work: smoke from every chimney and cookies flying out of them onto the pile, more the more it bakes
function flyCookie(x, y, to, spr) {
  const [px, py] = to || LAY.pile, tx = px + vr(-10, 10), ty = py - vr(4, 14), T = vr(0.7, 1.0), g = 220;
  part({ k: 'sprite', spr: spr || SPR.mini[(Math.random() * 3) | 0], x, y, vx: (tx - x) / T, vy: (ty - y) / T - 0.5 * g * T, g, life: T });
}
function bakeryUpdate(dt) {
  const rate = cps(), ch = chimneys(), lg = Math.log10(rate + 1);
  G.smokeAcc += dt * ch.length * (0.5 + 0.45 * lg);
  while (G.smokeAcc >= 1) { G.smokeAcc -= 1; const [x, y] = ch[(Math.random() * ch.length) | 0]; part({ k: 'puff', x: x + vr(-1, 1), y, vx: vr(2, 7), vy: vr(-9, -5), drag: 0.25, life: vr(1.6, 2.8), c: tint(0.62, 0.66, 0.82, 0.32), s: Math.random() < 0.5 ? 2 : 3 }); }
  if (G.mode === 'play' && rate > 0) {
    G.flyAcc += dt * Math.min(12, 0.4 + 2.2 * lg);
    while (G.flyAcc >= 1) { G.flyAcc -= 1; const [x, y] = ch[(Math.random() * ch.length) | 0]; flyCookie(x, y); }
  }
  G.pileN = pileWant();
  // ambience: the fire crackles more with more ovens; a music-box note now and then
  if (G.mode !== 'card' && Math.random() < dt * (1.5 + Math.min(6, E.lv[1] * 0.15))) sfx('crackle', 0.02);
  if (G.mode === 'play' && Math.random() < dt / 7) sfx('chime', 2);
}

// ---- the payoff: the North Pole lights up, Santa flies in to Jingle Bells, the cookies fly into his sack, he waves and flies off
const PAY = { song: 0.9, arrive: [1.0, 3.6], ho: 4.0, depart: [7.6, 10.4], res: 10.6 };
function beginPayoff() {
  if (G.mode !== 'play') return;
  setMode('pay'); G.delivered = true; G.gold = null;
  G.pay = { t: 0, song: false, ho: false, res: false, fly: 0 };
  G.flash = 0.7; G.aurTo = 1; G.warmTo = 0.45; G.payGlowTo = 1; G.party = true; G.snow = 130; G.litK = 1.15; G.pileExtra = G.t + 0.4;
  for (let k = 0; k < STRINGS.length; k++) if (G.strOn[k] == null) later(k * 0.25, () => lightString(k));
  const [cx, cy] = LAY.cookie;
  sfx('ignite', 0); sparkles(cx, cy, 40, [tint(1, 0.9, 0.5), WHITE, C.red, C.green], 80, 1.3);
  pop(fmt(GOAL) + '!', cx, cy - 58, tint(1, 0.9, 0.5), 2, 2.4);
  elvesHop();
  const ins = $('cards'); ins.classList.add('off');
}
// a point on a cubic curve
const bez = (p0, p1, p2, p3, u) => { const v = 1 - u; return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3; };
function sleighPath() {
  const P = LAY.portrait, H = P ? [bx(44), LAY.gy - 50] : [bx(34), LAY.gy - 46];
  const inA = [R.Vw + 80, LAY.oy - 20], inB = [bx(110), LAY.oy + 6], inC = [H[0] + 70, H[1] - 14];
  const outB = [H[0] - 40, H[1] - 50], outC = [LAY.moon[0] + 20, LAY.moon[1] + 10], outD = [-90, LAY.oy - 30];
  return { H, inA, inB, inC, outB, outC, outD };
}
function payoffUpdate(dt) {
  const P = G.pay; if (!P) return;
  P.t += dt;
  if (!P.song && P.t >= PAY.song) { P.song = true; AU.song = playSong(0.02); }
  const W = sleighPath();
  if (P.t >= PAY.arrive[0] && P.t < PAY.depart[1]) {
    if (!G.sleigh) { G.sleigh = { x: W.inA[0], y: W.inA[1], dir: -1, phase: 'in', wave: false }; sfx('whoosh', 0.2); }
    const S = G.sleigh;
    if (P.t < PAY.arrive[1]) { const u = easeInOut((P.t - PAY.arrive[0]) / (PAY.arrive[1] - PAY.arrive[0])); S.x = bez(W.inA[0], W.inB[0], W.inC[0], W.H[0], u); S.y = bez(W.inA[1], W.inB[1], W.inC[1], W.H[1], u); S.phase = 'in'; }
    else if (P.t < PAY.depart[0]) { S.x = W.H[0]; S.y = W.H[1] + Math.sin((P.t - PAY.arrive[1]) * 3) * 2; S.phase = 'hover'; }
    else { const u = sat((P.t - PAY.depart[0]) / (PAY.depart[1] - PAY.depart[0])); const e = u * u * (3 - 2 * u); S.x = bez(W.H[0], W.outB[0], W.outC[0], W.outD[0], e); S.y = bez(W.H[1], W.outB[1], W.outC[1], W.outD[1], e); S.phase = 'out'; if (P.t - dt < PAY.depart[0]) sfx('whoosh', 0.2); }
    S.wave = P.t >= PAY.ho && P.t < PAY.ho + 1.4;
    // a trail of sparkles behind the sleigh
    if (S.phase !== 'hover' && Math.random() < dt * 40) part({ k: Math.random() < 0.4 ? 'twinkle' : 'spark', x: S.x + 20 + vr(-3, 3), y: S.y - 2 + vr(-3, 3), vx: vr(-6, 6), vy: vr(-4, 8), drag: 1.5, life: vr(0.5, 1), c: [tint(1, 0.9, 0.5), WHITE, MINI[(Math.random() * 5) | 0].c][(Math.random() * 3) | 0], add: true, s: Math.random() < 0.4 ? 2 : 1 });
    // the mountains of cookies fly up into Santa's sack
    if (S.phase === 'hover') {
      P.fly += dt;
      while (P.fly > 0.07) { P.fly -= 0.07; const m = (Math.random() * 3) | 0, [px, py] = pileAt(m === 0 ? 0 : m); flyCookie(px + vr(-8, 8), py - 8, [S.x + 12, S.y - 16], Math.random() < 0.35 ? SPR.ginger : null); }
    }
  } else if (P.t >= PAY.depart[1]) G.sleigh = null;
  if (!P.ho && P.t >= PAY.ho) { P.ho = true; sfx('ho', 1); pop('HO HO HO!', W.H[0] - 14, LAY.portrait ? W.H[1] + 14 : W.H[1] - 34, tint(1, 0.95, 0.9), 2, 1.8); }
  if (!P.res && P.t >= PAY.res) { P.res = true; showResults(); }
  if (Math.random() < dt * 6) part({ k: 'twinkle', x: bx(vr(-70, 70)), y: LAY.gy - vr(10, 90), vx: vr(-4, 4), vy: vr(-8, -2), drag: 1, life: vr(0.6, 1.2), c: [tint(1, 0.9, 0.5), WHITE, MINI[(Math.random() * 5) | 0].c][(Math.random() * 3) | 0], add: true, s: Math.random() < 0.4 ? 2 : 1 });
}
function skipPayoff() { const P = G.pay; if (!P || P.res || P.t < PAY.ho + 0.5) return; P.res = true; showResults(); }

// ---- the results card: the delivery time and the best, then keep baking or bake again
function showResults() {
  setMode('results'); G.resT = 0;
  const s = E.goalAt;
  G.newBest = G.best == null || s < G.best;
  const hadBest = G.best != null;
  if (G.newBest) { G.best = s; saveBest(); }
  $('resN').textContent = fmtTime(s);
  $('resB').innerHTML = `Best ${fmtTime(G.best)}` + (G.newBest && hadBest ? '<span class="nb">New best!</span>' : '');
  const L = E.lv, pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  $('resHint').textContent = `${pl(E.counted, 'click', 'clicks')} · ${pl(L[1], 'oven', 'ovens')} · ${pl(L[2], 'elf', 'elves')} · ${pl(L[3], 'snowman', 'snowmen')} · ${L[4]} reindeer · ${pl(E.caught, 'golden cookie', 'golden cookies')}`;
  $('res').classList.remove('hide');
}
function primary() { if (G.mode === 'results' && G.resT > 0.35) keepBaking(); }
function keepBaking() {
  if (G.mode !== 'results') return;
  audioUnlock(); fadeOut(AU.song, 0.9); AU.song = null;
  $('res').classList.add('hide'); $('cards').classList.remove('off');
  setMode('play'); G.party = false; G.aurTo = 0.35; G.snow = 90; G.pay = null; G.sleigh = null;
  HUD.cache = {}; cardsUpdate(true);
}
function bakeAgain() { if (G.mode !== 'results') return; $('cards').classList.remove('off'); newRun(); }

// ---- input
const IN = { touch: false, ptr: new Map() };
function initInput() {
  IN.touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  const setTouch = on => { IN.touch = on; document.body.classList.toggle('touch', on); G.showKeys = !on; controlsText(); };
  setTouch(IN.touch);
  window.addEventListener('pointerdown', e => {
    audioUnlock();
    if (e.pointerType === 'touch' && !IN.touch) setTouch(true);
    else if (e.pointerType === 'mouse' && IN.touch) setTouch(false);
  }, { passive: true, capture: true });
  const cv = $('gl');
  cv.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    if (G.mode === 'pay') { const [gx, gy] = toGame(e.clientX, e.clientY); if (overCookie(gx, gy)) { clickCookie(gx, gy); hold(e); } else skipPayoff(); return; }
    if (G.mode !== 'play') return;
    const [gx, gy] = toGame(e.clientX, e.clientY);
    if (overGold(gx, gy)) { catchGoldAt(); return; }
    if (overCookie(gx, gy)) { clickCookie(gx, gy); hold(e); }
  });
  const hold = e => { IN.ptr.set(e.pointerId, 1); G.ck.held++; try { cv.setPointerCapture(e.pointerId); } catch (err) {} };
  const up = e => { if (IN.ptr.has(e.pointerId)) { IN.ptr.delete(e.pointerId); G.ck.held = Math.max(0, G.ck.held - 1); } };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, up);
  cv.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const [gx, gy] = toGame(e.clientX, e.clientY), onC = (G.mode === 'play' || G.mode === 'pay') && overCookie(gx, gy), pick = onC || (G.mode === 'play' && overGold(gx, gy));
    G.ck.sTo = onC ? 1.035 : 1;
    if (HUD.cache.pick !== pick) { HUD.cache.pick = pick; cv.classList.toggle('pick', pick); }
  });
  cv.addEventListener('pointerleave', () => { G.ck.sTo = 1; });
  // cards buy on press (quick on phones, and works while another finger is on the cookie)
  for (let i = 0; i < UPS.length; i++) $('c' + i).addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); buyCard(i); });
  $('go').addEventListener('click', startGame);
  $('again').addEventListener('click', () => { if (G.resT > 0.35) primary(); });
  $('over2').addEventListener('click', () => { if (G.resT > 0.35) bakeAgain(); });
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, code = e.code || '';
    if (G.mode === 'card') { if (k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) startGame(); } return; }
    // Space bakes; holding it down counts once (no auto-repeat clicking)
    if (k === ' ' || k === 'Spacebar' || code === 'Space') {
      e.preventDefault(); if (e.repeat) return;
      if (G.mode === 'play' || G.mode === 'pay') { clickCookie(); G.ck.held = 1; }
      return;
    }
    const m = /^(?:Digit|Numpad)([1-5])$/.exec(code) || (/^[1-5]$/.test(k) ? [0, k] : null);
    if (m) { e.preventDefault(); if (!e.repeat && G.mode === 'play') buyCard(+m[1] - 1); return; }
    if (k === 'Enter') {
      e.preventDefault(); if (e.repeat) return;
      if (G.mode === 'pay') { skipPayoff(); return; }
      primary(); return;
    }
    if ((k === 'r' || k === 'R') && !e.repeat && G.mode === 'results' && G.resT > 0.35) { e.preventDefault(); bakeAgain(); }
  });
  window.addEventListener('keyup', e => { if (e.key === ' ' || e.code === 'Space') G.ck.held = 0; });
  window.addEventListener('blur', () => { IN.ptr.clear(); G.ck.held = 0; });
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('contextmenu', e => e.preventDefault());
}
function controlsText() {
  $('ctl').innerHTML = IN.touch
    ? '<b>Tap the giant cookie</b> to bake. <b>Tap a card</b> to buy an upgrade.<br>Tap the <b>golden cookie</b> when it appears!'
    : '<b>Click the giant cookie</b> or press <b>Space</b> to bake.<br><b>Click a card</b> or press <b>1</b> to <b>5</b> to buy. Catch the <b>golden cookie</b>!';
  $('go').textContent = IN.touch ? 'Tap to start' : 'Click to start';
}

// ---- the counter and the cards (DOM writes only when something changed)
const HUD = { cache: {} };
const setTxt = (id, v, html) => { if (HUD.cache[id] !== v) { HUD.cache[id] = v; const el = $(id); if (html) el.innerHTML = v; else el.textContent = v; } };
const setCls = (el, c, on) => { const k = el.id + '.' + c; if (HUD.cache[k] !== on) { HUD.cache[k] = on; el.classList.toggle(c, on); } };
function bumpCard(i) { const p = $('c' + i); p.classList.remove('bought'); void p.offsetWidth; p.classList.add('bought'); }
function shakeCard(i) { const p = $('c' + i); p.classList.remove('no'); void p.offsetWidth; p.classList.add('no'); }
function hudUpdate(dt) {
  if (G.mode === 'card') return;
  // the count rolls up to the real number quickly, so big jumps read as a roll
  const target = E.cookies;
  G.shown = Math.abs(target - G.shown) < 1 ? target : target > G.shown ? Math.min(target, G.shown + Math.max(1, (target - G.shown) * (1 - Math.exp(-14 * dt)))) : target;
  setTxt('cv', fmt(G.shown));
  setTxt('cl', Math.floor(G.shown) === 1 ? 'cookie' : 'cookies');
  setTxt('rv', fmtRate(cps()));
  // the counter bumps with every click (a spring, written as a transform)
  const a = -500 * G.bump - 18 * G.bumpV; G.bumpV += a * dt; G.bump += G.bumpV * dt;
  const sc = 1 + clamp(G.bump, -0.2, 1) * 0.08, sk = Math.round(sc * 1000);
  if (HUD.cache.sc !== sk) { HUD.cache.sc = sk; $('cv').style.transform = `scale(${sc.toFixed(3)})`; }
  // the delivery: how full Santa's sleigh is
  const pct = sat(E.baked / GOAL), pk = Math.floor(pct * 1000);
  if (HUD.cache.pct !== pk) { HUD.cache.pct = pk; $('gbar').style.width = (pct * 100).toFixed(1) + '%'; }
  setTxt('gl2', G.delivered ? 'Delivered! Keep baking' : `Santa's sleigh ${Math.floor(pct * 100)}%`);
  setCls($('hud'), 'fz', E.frenzy > 0);
  if (E.frenzy > 0) setTxt('fzt', `Frenzy x${FRENZY_MUL} · ${Math.ceil(E.frenzy)}s`);
  cardsUpdate(false);
}
function cardsUpdate(force) {
  if (force) { HUD.cache = {}; for (let i = 0; i < UPS.length; i++) paintIcon(i); }
  for (let i = 0; i < UPS.length; i++) {
    const c = cost(i), el = $('c' + i), seen = E.seen[i], can = seen && E.cookies >= c && G.mode === 'play';
    setCls(el, 'can', can); setCls(el, 'lock', !seen); setCls(el, 'fresh', seen && i >= 3 && E.lv[i] === 0);
    if (i >= 3) setTxt('n' + i, seen ? UPS[i].name : '???');
    setTxt('p' + i, c < (LAY.compact ? 1e4 : 1e6) ? commas(c) : fmtS(c));
    setTxt('o' + i, seen && i >= 3 && E.lv[i] === 0 ? 'NEW' : String(E.lv[i]));
    const fk = can ? 100 : Math.floor(sat(E.cookies / c) * 50) * 2;
    if (HUD.cache['fl' + i] !== fk) { HUD.cache['fl' + i] = fk; $('fl' + i).style.width = fk + '%'; }
    const fx = !seen ? 'Keep baking to find out' : i === 0 ? `Clicks x2 <small>now ${fmtS(Math.pow(2, E.lv[0]))} a click</small>` : i === 1 ? `+${fmtRate(ovenRate())} cookies/s <small>each</small>`
      : i === 2 ? `Ovens bake 30% faster <small>${fmtRate(E.lv[1] * ovenRate() * ELF_BOOST)}/s more</small>` : `+${fmtRate(UPS[i].cps)} cookies/s <small>each, ${i === 3 ? 'out in the snow' : 'flown in by sleigh'}</small>`;
    setTxt('x' + i, fx, true);
  }
}

// ---- the frame
function frame(now) {
  requestAnimationFrame(frame);
  const raw = PERF.last ? (now - PERF.last) / 1000 : 1 / 60; PERF.last = now;
  PERF.acc += raw; PERF.frames++; PERF.worstAcc = Math.max(PERF.worstAcc, raw);
  if (PERF.acc >= 0.5) { PERF.fps = Math.round(PERF.frames / PERF.acc); PERF.ms = +(PERF.acc / PERF.frames * 1000).toFixed(1); PERF.worst = +(PERF.worstAcc * 1000).toFixed(1); PERF.acc = 0; PERF.frames = 0; PERF.worstAcc = 0; }
  if (document.hidden) return;
  const t0 = performance.now(), dt = Math.min(raw, 0.1) * G.fast;
  G.t += dt;
  if (G.mode === 'results') G.resT += dt;
  if (DEV && G.bot) devBot(dt);
  runLater();
  if (G.mode === 'play' || G.mode === 'pay' || G.mode === 'results') tick(dt, G.mode === 'play');
  handleEvents();
  payoffUpdate(dt);
  // behind the start card the cookie bounces now and then, crumbs and all (silent)
  if (G.mode === 'card') { G.attract -= dt; if (G.attract <= 0) { G.attract = vr(0.5, 1.1); attractClick(); } }
  cookieUpdate(dt); goldUpdate(dt); elvesUpdate(dt); snowmenUpdate(dt); expressUpdate(dt); bakeryUpdate(dt); updateParts(dt);
  updateSnow(dt, G.snow, G.party ? 0.3 : 0.15);
  G.dim = damp(G.dim, G.dimTo, 3, dt); G.aur = damp(G.aur, Math.max(G.aurTo, E.frenzy > 0 ? 0.55 : 0), 1.2, dt); G.warm = damp(G.warm, G.warmTo, 1.5, dt);
  G.gold2 = damp(G.gold2, E.frenzy > 0 ? 1 : 0, 3, dt); G.payGlow = damp(G.payGlow, G.payGlowTo, 2, dt);
  G.flash = Math.max(0, G.flash - dt * 1.6);
  drawScene();
  renderFrame({ t: G.t, hor: LAY.hor, dim: G.dim, warm: G.warm, aur: G.aur, gold: G.gold2, moon: LAY.moon, lights: sceneLights(),
    amb: [lerp(0.6, 0.95, G.warm), lerp(0.66, 0.86, G.warm), lerp(0.92, 0.74, G.warm)],
    samb: [lerp(0.8, 1.02, G.warm), lerp(0.82, 0.96, G.warm), lerp(0.98, 0.86, G.warm)],
    flash: G.flash * 0.7, tint: G.warm > 0 ? [1 + 0.05 * G.warm, 1, 1 - 0.06 * G.warm] : [1, 1, 1] });
  hudUpdate(dt);
  PERF.cpu = +(performance.now() - t0).toFixed(2);
}
function attractClick() {
  const [cx, cy] = LAY.cookie, a = vr(0, TAU), r = vr(0, 26), gx = cx + Math.cos(a) * r, gy = cy + Math.sin(a) * r;
  G.ck.q = 0.09; G.ck.v = 0;
  for (let i = 0; i < 5; i++) part({ k: 'crumb', x: gx, y: gy, vx: vr(-50, 50), vy: -vr(50, 100), g: 330, drag: 0.6, life: vr(1, 1.6), c: [C.dough, C.doughL, C.doughD][i % 3], s: 1 + (i % 2), floor: cy + 44 + vr(0, 8) });
}
// pools of light on the snow: the bakery's windows and oven, the lamps, the lit strings, the golden cookie, the cookie in a frenzy
function sceneLights() {
  const out = [], gy = LAY.gy;
  const has = n => G.built[n] != null && G.t >= G.built[n];
  if (has('hut')) out.push([bx(0), gy + 2, 26, 0.32 * G.litK, 1, 0.72, 0.38]);
  if (has('oven')) out.push([bx(-42), gy + 1, 22, 0.5 + 0.08 * Math.sin(G.t * 11), 1, 0.5, 0.18]);
  if (has('shop')) out.push([bx(42), gy + 2, 22, 0.3 * G.litK, 1, 0.75, 0.42]);
  if (has('factory')) out.push([bx(0), gy - 2, 60, 0.15 * G.litK, 1, 0.7, 0.36]);
  if (has('hut2')) for (const lx of LAY.lamps) out.push([lx + 4, gy + 3, 18, 0.45, 1, 0.78, 0.42]);
  G.strOn.forEach((s, k) => { if (s != null && G.t >= s) { const st = STRINGS[k]; out.push([bx((st[0] + st[2]) / 2), gy + 3, 30, 0.18, 0.9, 0.7, 0.8]); } });
  if (G.gold) out.push([G.gold.x, G.gold.y + 30, 24, 0.5, 1, 0.85, 0.4]);
  if (E.frenzy > 0) out.push([LAY.cookie[0], LAY.cookie[1] + 44, 40, 0.5, 1, 0.82, 0.35]);
  if (G.payGlow > 0.02) out.push([bx(0), gy + 4, 80, 0.3 * G.payGlow, 1, 0.75, 0.45]);
  return out.slice(0, NLIGHT);
}

window.stats = () => {
  const cards = UPS.map((u, i) => { const r = $('c' + i).getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), w: Math.round(r.width), h: Math.round(r.height), cost: cost(i), own: E.lv[i], can: canBuy(i), seen: E.seen[i], name: $('c' + i).querySelector('.nm').textContent }; });
  const [ccx, ccy] = toCss(...LAY.cookie), gold = G.gold && !G.gold.caught ? (([x, y]) => ({ x: Math.round(x), y: Math.round(y), r: Math.round(GOLD_HIT * R.px) }))(toCss(G.gold.x, G.gold.y)) : null;
  return {
    mode: G.mode, cookies: Math.floor(E.cookies), baked: Math.floor(E.baked), cps: +cps().toFixed(2), clickPower: clickPower(), lv: E.lv.slice(), clicks: E.clicks, counted: E.counted,
    frenzy: +E.frenzy.toFixed(2), caught: E.caught, golds: E.golds, gold, goal: GOAL, goalAt: E.goalAt, t: +E.t.toFixed(2), stage: E.stage, lights: E.lights,
    built: Object.keys(G.built).filter(k => G.built[k] != null && G.t >= G.built[k]), elves: G.elves.length, snowmen: G.snowmen.length, express: G.express.length, cardMode: ['g6', 'g2'].find(c => $('cards').classList.contains(c)) || 'col', pile: G.pileN, best: G.best, newBest: G.newBest, delivered: G.delivered,
    shown: $('cv').textContent, rate: $('rv').textContent, goalText: $('gl2').textContent,
    cookie: { x: Math.round(ccx), y: Math.round(ccy), r: Math.round(COOKIE_HIT * R.px) }, cards,
    payoff: G.pay ? { t: +G.pay.t.toFixed(2), song: G.pay.song, sleigh: G.sleigh ? G.sleigh.phase : null, ho: G.pay.ho, results: G.pay.res } : null,
    layout: { portrait: LAY.portrait, Vw: R.Vw, Vh: R.Vh, dps: R.dps, px: +R.px.toFixed(3), scene: [LAY.ox, LAY.oy] }, audio: audioState(), route: routeState(), touch: IN.touch,
    perf: { fps: PERF.fps, frameMs: PERF.ms, worstMs: PERF.worst, cpuMs: PERF.cpu, drawCalls: R.draws, quads: R.quads, particles: PARTS.length, res: `${R.Vw}x${R.Vh}`, dps: R.dps, dpr: R.dpr },
  };
};
