// =====================================================================================
//  The evening. The village lights its Christmas tree tonight, five minutes from now, and six
//  people could use a hand first. Every favour you do lights one more band of the tree's lights:
//    the grandma at the picnic: take cocoa out to the old men fishing, without spilling it
//    the red team: they're one short at hockey; score a goal
//    the lady skating laps: draw a figure eight through the two rings on the ice
//    the kids: show them a jump with a spin in it, then a bigger one
//    the little one, lost and crying: help her up (come gently) and take her back to her papa
//    the man at the first table: circle the snow lantern three times, close, to light it again
//  A "!" hangs over whoever needs a hand; skate up to them and press E (or tap Help) to hear what. When the time's up (or all
//  six are done) everyone gathers round the tree, counts down, and the star is lit; the ice sings;
//  with every light on, fireworks. Then a card with how the evening went.
//  Also here: the night slowly deepening, and the thin ice creaking under you.
// =====================================================================================
const EV = { phase: 'off', t: 0, T: 300, favs: [], lit: 0, tier: new Float32Array(BANDS), tierT: new Float32Array(BANDS), star: 0, wish: 0, night: 0, camK: 0, cur: null,
  dots: [], rockets: [], pt: 0, creakT: 0, cocoa: { carry: false, level: 0, acc: 0, pvx: 0, pvz: 0, jolt: 0 }, warned: false, allT: 0, endShown: false, base: null, near: null };
const TREE_LIGHT = 27;   // the tree's own warm light (its glow group): brighter with every band, full with the star
const COCOA = { ok: 3.6, k: .2 };   // how hard you can speed up, slow down or turn (m/s²) before it slops over, and how fast
const dist = o => Math.hypot(o.x - pl.x, o.z - pl.z);
const mid = list => ({ x: list.reduce((a, o) => a + o.x, 0) / list.length, z: list.reduce((a, o) => a + o.z, 0) / list.length, y: ICE.y });

function evInit() {
  const fishers = () => F.sitters.filter(f => f.kind === 'fish'), kidsP = () => F.kids.map(s => s.p);
  const red = F.skaters.find(s => s.role === 'hockey' && s.team === 0 && !s.goalie), granny = F.sitters[4], tableMan = F.sitters[0];
  EV.favs = [
    { id: 'cocoa', title: 'Cocoa for the fishermen', who: () => granny, askR: 4.8, line: 'Take the old men some cocoa? Gently now!',
      start() { cocoaFill(); },
      step() {
        const c = EV.cocoa;
        if (!c.carry) { if (dist(granny) < 4.8) { cocoaFill(); sayAbove(granny, pick(['Here, a fresh cup.', 'Another one! Slowly this time.']), 2.6, true); } return false; }
        for (const f of fishers()) if (dist(f) < 2.4 && pl.speed < 2.8) {
          c.carry = false; for (const g of fishers()) { g.mug = true; g.cheer = 1.4; }
          sayAbove(f, pick(['Ahh, cocoa! Bless you.', 'Now that warms the bones!']), 3, true); return true;
        }
        return false;
      },
      task: () => EV.cocoa.carry ? `Carry the cocoa out to the fishermen. Gently: no hard stops, no jumps <span class="cup"><i style="width:${Math.round(EV.cocoa.level * 100)}%"></i></span>` : 'Spilled! Fetch another cup from the picnic.',
      where: () => EV.cocoa.carry ? mid(fishers()) : granny },
    { id: 'hockey', title: 'One short at hockey', who: () => red.p, askR: 3.8, line: "We're one short! Score one for us?",
      start() { F.join = true; EV.goals0 = game.goals || 0; },
      step() {
        if ((game.goals || 0) <= EV.goals0) return false;
        F.join = false; for (const s of F.skaters) if (s.role === 'hockey' && s.team === 0) s.p.cheer = 2.2; sayAbove(red.p, pick(['Welcome to the team!', 'What a goal!']), 3, true); return true;
      },
      task: () => F.puck.owner === PLS ? `You've got it! Skate at a goal and ${IN.touch ? 'tap the jump button' : 'press <b>Space</b>'} to shoot` : 'Score a goal for the reds: skate onto the puck to take it (they\'ll pass to you too)',
      where: () => F.puck },
    { id: 'eight', title: 'A figure eight', who: () => F.her.p, askR: 3.8, line: 'We used to skate figure eights here. Draw us one?',
      start() { EV.dots = []; for (const c of W.eight.c) for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; EV.dots.push({ x: c.x + Math.cos(a) * W.eight.r, z: c.z + Math.sin(a) * W.eight.r, t: 0, ring: EV.dots.length < 18 ? 0 : 1 }); } },
      step(dt) {
        let n = [0, 0];
        for (const d of EV.dots) { if (!pl.air && Math.hypot(pl.x - d.x, pl.z - d.z) < .8) { if (d.t <= 0) Snd.tag(.35); d.t = 20; } d.t = Math.max(0, d.t - dt); if (d.t > 0) n[d.ring]++; }
        EV.eightN = n[0] + n[1];
        if (n[0] < 16 || n[1] < 16) return false;
        for (const d of EV.dots) d.t = 1.4; F.her.p.cheer = 2; F.him.p.cheer = 2; sayAbove(F.her.p, 'Just like our first winter!', 3, true); return true;
      },
      task: () => `Skate round both rings to draw a figure eight: ${EV.eightN || 0} of 36 lights`,
      where: () => mid(W.eight.c) },
    { id: 'spins', title: 'A spin for the kids', who: () => F.kids[0].p, askR: 3.8, line: 'Can you do a spin? Show us!',
      start() { EV.spin = 0; },
      land(e) {
        if (!e.clean || !kidsP().some(p => dist(p) < 11)) return;
        if (EV.spin === 0 && e.spins >= 1) { EV.spin = 1; sayAbove(F.kids[1].p, pick(['Whoa!! Now a bigger one!', 'Cool! Can you do two?']), 2.8, true); }
        else if (EV.spin === 1 && e.spins >= 1.5) EV.spin = 2;
      },
      step() {
        if (EV.spin !== 2) return false;
        for (const s of F.kids) s.p.cheer = 2; sayAbove(F.kids[0].p, 'Amazing! My turn!', 2.6, true); F.kids[0].tryJ = 2.4; F.kids[0].freeze = 0; return true;
      },
      task: () => EV.spin ? 'Now a bigger one for them: an Axel or a Double (hold jump longer)' : 'Show the kids a jump with a spin in it (hold jump, then let go)',
      where: () => mid(kidsP()) },
    { id: 'tot', title: 'The lost little one', who: () => F.tot.p, askR: 3.6, line: "Waaah! I can't find my papa!",
      start() { EV.totSt = 'up'; },
      step(dt) {
        const t = F.tot, d = dist(t.p), dad = F.dad;
        if (EV.totSt === 'up') {
          if (d < 1.4 && pl.speed < 1.8) { t.role = 'follow'; t.lead = PLS; t.fallT = 0; EV.totSt = 'tow'; EV.letGo = 0; dad.role = 'wait'; sayAbove(t.p, '*sniff* Thank you...', 2.5, true); Snd.ding(true); }
          else if (d < 3 && pl.speed > 3 && !(F.cool.tooFast > F.t)) { F.cool.tooFast = F.t + 3; sayAbove(t.p, 'Waaah! Too fast!', 2, true); Snd.cry(1, 0); }
          return false;
        }
        if (Math.hypot(t.p.x - dad.p.x, t.p.z - dad.p.z) < 2.4) {
          t.lead = dad; dad.role = 'lap'; dad.want = 1.6; t.p.cheer = 2; dad.p.cheer = 2; sayAbove(dad.p, 'There you are! Thank you!', 3, true); return true;
        }
        if (Math.hypot(t.p.x - pl.x, t.p.z - pl.z) > 4.2) EV.letGo += dt; else EV.letGo = 0;
        if (EV.letGo > 1) { t.role = 'lost'; t.fallT = 99; EV.totSt = 'up'; dad.role = 'search'; sayAbove(t.p, 'Wait for me! Waaah!', 2.5, true); Snd.cry(near(t.p.x, t.p.z), panOf(t.p.x, t.p.z)); }
        if (dist(dad.p) < 11 && !(F.cool.dadCall > F.t)) { F.cool.dadCall = F.t + 6; sayAbove(dad.p, pick(['Over here!', "Papa's here!", 'Oh, thank goodness!'])); dad.p.wave = 1.2; }
        return false;
      },
      task: () => EV.totSt === 'tow' ? 'Take her back to her papa, up by the cottages. Not too fast!' : 'Help the little one up: skate close, slowly',
      where: () => EV.totSt === 'tow' ? F.dad.p : F.tot.p },
    { id: 'wish', title: 'The snow lantern', who: () => tableMan, askR: 4.8, line: 'Our snow lantern went out. Circle it three times, close!',
      start() { EV.lap = 0; EV.la = null; },
      step() {
        const d = Math.hypot(pl.x - W.wish.x, pl.z - W.wish.z);
        if (d < 2.6 && d > .45) { const a = Math.atan2(pl.z - W.wish.z, pl.x - W.wish.x); if (EV.la !== null) EV.lap += angNorm(a - EV.la); EV.la = a; }
        else { EV.la = null; if (d > 3.4) { if (Math.abs(EV.lap) > 2 && !(F.cool.closer > F.t)) { F.cool.closer = F.t + 5; toast('Closer!', 'stay right round the lantern'); } EV.lap = 0; } }
        if (Math.abs(EV.lap) < 3 * TAU) return false;
        EV.wishOn = true; sparkle(W.wish.x, ICE.y + .4, W.wish.z, 40, .8); sayAbove(tableMan, pick(['It lit! Good luck to us all!', 'Look at that! Lucky!']), 3, true); tableMan.cheer = 2; return true;
      },
      task: () => `Circle the snow lantern three times, close: ${Math.min(3, Math.abs(EV.lap || 0) / TAU).toFixed(1)} of 3`,
      where: () => W.wish },
  ];
  // markers over whoever needs a hand, and over where to go
  const hud = $('hud');
  for (const f of EV.favs) { f.st = 'idle'; f.mk = document.createElement('div'); f.mk.className = 'mk'; f.mk.innerHTML = '<span>!</span><em><b>E</b> help</em>'; hud.appendChild(f.mk); }
  $('pips').innerHTML = EV.favs.map(() => '<i></i>').join('');
  SC.tree.g = TREE_LIGHT; SC.tree.k = 1.1;
  EV.base = { ambSky: scene.ambSky.slice(), ambGround: scene.ambGround.slice(), moonCol: scene.moonCol.slice(), bgTop: scene.bgTop.slice(), bgBot: scene.bgBot.slice(), bgGlow: scene.bgGlow.slice() };
  scene.thin = [W.thin.x, W.thin.z, W.thin.r];
  B.guideData = new Float32Array(64 * 9); B.guide = G.buffer(B.guideData, [3, 4, 1, 1], true);
  $('again').addEventListener('click', e => { e.stopPropagation(); again(); });
  $('keep').addEventListener('click', e => { e.stopPropagation(); keepSkating(); });
}
function evStart() {
  EV.phase = 'play'; EV.t = 0; EV.lit = 0; EV.tier.fill(0); EV.star = 0; $('ev').classList.add('on');
  setTimeout(() => { if (EV.phase === 'play') { toast('Tonight the tree gets lit', IN.touch ? 'skate up to a <b>!</b> and tap <b>Help</b>' : 'skate up to a <b>!</b> and press <b>E</b> to help', 4.5); Snd.bell(.7); } }, 900);
}
function cocoaFill() { const c = EV.cocoa; c.carry = true; c.level = 1; c.acc = 0; c.pvx = pl.vx; c.pvz = pl.vz; c.jolt = 0; Snd.ding(true); }

// ---- every frame
function evUpdate(dt) {
  thinStep(dt); rocketsStep(dt);
  for (let i = 0; i < BANDS; i++) if (EV.tierT[i] > 0) { EV.tierT[i] += dt; EV.tier[i] = Math.min(1, EV.tierT[i] / .8) + Math.max(0, .8 - Math.abs(EV.tierT[i] - .5)) * .6; if (EV.tierT[i] > 1.6) EV.tierT[i] = -1; }
  EV.wish = damp(EV.wish, EV.wishOn ? 1 : 0, 2, dt);
  if (EV.favs.length && EV.favs.find(f => f.id === 'eight').st === 'done') for (const d of EV.dots) d.t = Math.max(0, d.t - dt);   // the figure eight's lights blink and go out once it's drawn
  if (EV.phase === 'off') return;
  if (EV.phase === 'play') EV.t += dt;
  EV.night = damp(EV.night, EV.phase === 'free' || EV.phase === 'end' ? 1 : sat(EV.t / EV.T), 1, dt);
  cocoaStep(dt);
  // the favours: whoever needs a hand asks when you come up to them and press E (or tap Help), then followed until done
  const open = EV.phase === 'play' || EV.phase === 'free';
  EV.near = null;
  if (open && PS.st !== 'ride') { let bk = 1; for (const f of EV.favs) if (f.st === 'idle') { const k = dist(f.who()) / f.askR; if (k < bk) { bk = k; EV.near = f; } } }
  if (game.talk && EV.near) { game.talk = false; const f = EV.near; f.st = 'on'; EV.cur = f; EV.near = null; sayAbove(f.who(), f.line, 4, true); if (f.start) f.start(); Snd.tag(.6); }
  if (open) for (const f of EV.favs) if (f.st === 'on' && f.step(dt)) favDone(f);
  // the little one cries while she's lost
  if (F.tot.role === 'lost' && dist(F.tot.p) < 14 && !(F.cool.cry > F.t)) { F.cool.cry = F.t + 4.5 + Math.random() * 3; if (sayAbove(F.tot.p, pick(['Waaah!', '*sniff*', 'Papaaa!']), 1.8)) Snd.cry(near(F.tot.p.x, F.tot.p.z) * .8, panOf(F.tot.p.x, F.tot.p.z)); }
  if (EV.phase === 'play') {
    if (!EV.warned && EV.t > EV.T - 60) { EV.warned = true; toast('One minute to the tree lighting!'); Snd.bell(.8); }
    if (EV.lit === BANDS && !EV.allT) { EV.allT = .001; toast("Everyone's ready!", 'time to light the tree'); }
    if (EV.allT) EV.allT += dt;
    if (EV.t >= EV.T || EV.allT > 3.5) gatherStart();
  } else if (EV.phase === 'gather') {
    EV.pt += dt; const d = Math.hypot(pl.x - W.xmas.x, pl.z - W.xmas.z);
    EV.camK = damp(EV.camK, d < 10 || EV.pt > 9 ? 1 : 0, 1.2, dt);
    if ((d < 7.5 && EV.pt > 4) || EV.pt > 15) { EV.phase = 'count'; EV.pt = 0; EV.cnt = 0; }
  } else if (EV.phase === 'count') {
    EV.pt += dt; EV.camK = damp(EV.camK, 1, 1.5, dt);
    if (EV.pt > EV.cnt * 1.1 + .4 && EV.cnt < 3) { const n = 3 - EV.cnt; EV.cnt++; toast(String(n)); if (Snd.on) Snd.tine(Snd.ctx.currentTime, [72, 74, 76][3 - n], .08, Snd.wet);
      const who = F.skaters[(EV.cnt * 3) % F.skaters.length]; say(who.p.x, who.p.y + 1.6, who.p.z, ['Three!', 'Two!', 'One!'][3 - n], 1, true); }
    if (EV.pt > 3.8) lightStar();
  } else if (EV.phase === 'lit' || EV.phase === 'end') {
    EV.pt += dt; EV.star = damp(EV.star, 1, 3, dt); EV.camK = damp(EV.camK, EV.phase === 'end' ? 0 : 1, .8, dt);
    if (EV.lit === BANDS && EV.pt > 1.6 && EV.pt < 12 && (EV.fwT -= dt) < 0) { EV.fwT = .45 + Math.random() * .5; launch(); }
    if (Snd.on && [1.2, 3, 5.5].some(s => EV.pt - dt < s && EV.pt >= s)) Snd.sing(Snd.ctx.currentTime + .05, 1.4);
    if (EV.pt > (EV.lit === BANDS ? 13 : 9) && !EV.endShown) showEnd();
  } else if (EV.phase === 'free') { EV.camK = damp(EV.camK, 0, 1, dt); EV.star = damp(EV.star, 1, 3, dt); }
}
function favDone(f) {
  f.st = 'done'; const i = EV.lit++; EV.tierT[i] = .001;
  Snd.tier(i); Snd.clap(.5); const b = W.xmas, y = b.y + b.h * (.16 + (i + .5) / BANDS * .7);
  sparkle(b.x, y, b.z, 50, b.h * .3 * (1 - (i + .5) / BANDS * .75) + .3);
  toast(f.title + ' ✓', EV.lit === BANDS ? 'every light on the tree is ready!' : `${EV.lit} of ${BANDS} bands of lights on the tree`, 3);
  if (EV.cur === f) EV.cur = EV.favs.find(o => o.st === 'on') || null;
}
function gatherStart() {
  EV.phase = 'gather'; EV.pt = 0; folkGather(); EV.cocoa.carry = false; F.join = false;
  toast('Time to light the tree!', 'everyone to the island', 3.5); Snd.bell(1);
}
function lightStar() {
  EV.phase = 'lit'; EV.pt = 0; EV.fwT = 1; Snd.star(); Snd.musicVol(.6, 1);
  const b = W.xmas; sparkle(b.x, b.y + b.h * .95, b.z, 90, .8);
  for (let i = 0; i < BANDS; i++) if (EV.tier[i] > 0) EV.tierT[i] = .5;
  toast(EV.lit === BANDS ? 'The whole tree is lit!' : 'The star is lit!', EV.lit === BANDS ? 'every light, thanks to you' : `${EV.lit} of ${BANDS} bands of lights`, 4);
  for (const s of F.skaters) s.p.cheer = 3; for (const f of F.sitters) f.cheer = 3; setTimeout(() => Snd.clap(1), 300); setTimeout(() => Snd.clap(.8), 1500);
  const s = F.skaters[Math.floor(Math.random() * F.skaters.length)]; say(s.p.x, s.p.y + 1.6, s.p.z, pick(['Hooray!', 'Merry Christmas!', 'Ooooh!']), 2.4, true);
}

// ---- the cocoa: it slops over if you speed up, slow down or turn too hard (and a jump spills a lot)
function cocoaStep(dt) {
  const c = EV.cocoa; if (!c.carry || dt <= 0) return;
  const a = Math.hypot(pl.vx - c.pvx, pl.vz - c.pvz) / dt; c.pvx = pl.vx; c.pvz = pl.vz;
  c.acc = damp(c.acc, Math.min(a, 30), 10, dt);
  const spill = Math.max(0, c.acc - COCOA.ok) * COCOA.k * dt + c.jolt; c.jolt = 0;
  if (spill > 0) {
    c.level -= spill; c.sl = (c.sl || 0) + spill;
    if (c.sl > .03) { c.sl = 0; const m = M.mug.model; for (let k = 0; k < 2; k++) spawn({ x: m[12], y: m[13] + .1, z: m[14], vx: pl.vx * .8 + (Math.random() - .5), vy: 1 + Math.random(), vz: pl.vz * .8 + (Math.random() - .5), life: .5, size: .05, col: [.42, .24, .12, 1], grav: 7, drag: 1 }); if (Math.random() < .3) Snd.slosh(.6); }
  }
  if (c.level <= 0) { c.carry = false; toast('Spilled it all!', 'go back to the picnic for another cup', 3); Snd.nope(); }
}
function evEvent(e) {
  const c = EV.cocoa;
  if (c.carry) { if (e.type === 'jump') c.jolt += .35 + e.charge * .3; if (e.type === 'land') c.jolt += .15; if (e.type === 'bump') c.jolt += .25; }
  if (e.type === 'land') { for (const f of EV.favs) if (f.st === 'on' && f.land) f.land(e); if (e.surface === 'ice' && Math.hypot(e.x - W.thin.x, e.z - W.thin.z) < W.thin.r) { Snd.creak(1); crackStar(e.x, e.z, .55); game.shake = .4; thinShout(); } }
}

// ---- thin ice: it groans under you if you go over it fast (and cracks if you really go for it)
function thinStep(dt) {
  EV.creakT -= dt; const d = Math.hypot(pl.x - W.thin.x, pl.z - W.thin.z);
  if (pl.surface !== 'ice' || pl.air || d > W.thin.r * .9 || pl.speed < 2.4 || EV.creakT > 0) return;
  const k = sat((pl.speed - 2) / 4); EV.creakT = .8 + Math.random() * .6; Snd.creak(.6 + .4 * k, 0); game.shake = Math.max(game.shake, .1 + .2 * k);
  for (let i = 0; i < 3; i++) { let a = Math.random() * TAU, x = pl.x, z = pl.z; for (let s = 0; s < 3; s++) { a += (Math.random() - .5) * .9; const nx = x + Math.cos(a) * .25, nz = z + Math.sin(a) * .25; markSeg(x, z, nx, nz, .01, [0, 0, .55]); x = nx; z = nz; } }
  if (pl.speed > 5.2) crackStar(pl.x, pl.z, .45);
  thinShout();
}
function thinShout() { if (F.cool.thin > F.t) return; F.cool.thin = F.t + 14; const f = F.sitters.find(f => f.kind === 'fish'); if (f && dist(f) < 14) { f.fist = 1.5; sayAbove(f, pick(['Careful! That ice is thin!', 'Mind the dark ice!', 'Off the thin ice, you!']), 2.6, true); } }

// ---- sparkles and fireworks
function sparkle(x, y, z, n, r) {
  for (let k = 0; k < n; k++) { const a = Math.random() * TAU, h = (Math.random() - .5) * .6;
    spawn({ x: x + Math.cos(a) * r, y: y + h, z: z + Math.sin(a) * r, vx: Math.cos(a) * .6, vy: .4 + Math.random() * .9, vz: Math.sin(a) * .6, life: .8 + Math.random() * .7, size: .1, col: [1, .86, .5, 1], add: true, drag: 2, grav: .3 }); }
}
const FW = [[1, .45, .35], [1, .85, .4], [.5, .95, .55], [.55, .75, 1], [.95, .6, 1], [1, 1, .95]];
function launch() {
  const a = -3 * PI / 4 + (Math.random() - .5) * 2.4, r = 3 + Math.random() * 5;   // from behind the tree, so they climb into view
  EV.rockets.push({ x: Math.cos(a) * r, y: ICE.y + .2, z: Math.sin(a) * r, vx: (Math.random() - .5) * .8, vy: 10 + Math.random() * 2.5, vz: (Math.random() - .5) * .8, col: FW[Math.floor(Math.random() * FW.length)] });
  Snd.launch();
}
function rocketsStep(dt) {
  for (let i = EV.rockets.length - 1; i >= 0; i--) {
    const r = EV.rockets[i]; r.vy -= 7 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
    spawn({ x: r.x, y: r.y, z: r.z, vx: 0, vy: 0, vz: 0, life: .35, size: .08, col: [1, .8, .5, .9], add: true, drag: 3 });
    if (r.vy > 1.5) continue;
    EV.rockets.splice(i, 1); const n = 70, c2 = FW[Math.floor(Math.random() * FW.length)];
    for (let k = 0; k < n; k++) { const u = Math.random() * 2 - 1, a = Math.random() * TAU, q = Math.sqrt(1 - u * u), s = 3.2 + Math.random() * .8, c = k & 1 ? r.col : c2;
      spawn({ x: r.x, y: r.y, z: r.z, vx: q * Math.cos(a) * s, vy: u * s, vz: q * Math.sin(a) * s, life: 1.3 + Math.random() * .7, size: .15, col: [c[0], c[1], c[2], 1], add: true, drag: 1.3, grav: 1.4 }); }
    Snd.boom(.8, clamp(toM(r.x - cam.tx, r.z - cam.tz).mx / 10, -1, 1));
  }
}

// ---- drawing: the guide lights on the ice (the figure-eight rings, the ring round the snow lantern)
function guideUpload() {
  const d = B.guideData; let n = 0, t = game.t;
  const add = (x, z, col, a, size) => { if (n >= 64) return; const o = n * 9; d[o] = x; d[o + 1] = ICE.y + size * .62; /* lifted, so the ice doesn't cut the sprite */ d[o + 2] = z; d[o + 3] = col[0]; d[o + 4] = col[1]; d[o + 5] = col[2]; d[o + 6] = a; d[o + 7] = size; d[o + 8] = GRP.on; n++; };
  const eight = EV.favs.find(f => f.id === 'eight'), wish = EV.favs.find(f => f.id === 'wish');
  if (eight && (eight.st === 'on' || EV.dots.some(o => o.t > 0))) for (const o of EV.dots) { const on = o.t > 0, blink = on && o.t < 3 ? .5 + .5 * Math.sin(t * 12) : 1; add(o.x, o.z, on ? [1, .62, .22] : [.6, .8, 1], on ? .9 * blink : .35 + .1 * Math.sin(t * 3 + o.x), on ? .55 : .32); }
  if (wish && wish.st === 'on') { const q = Math.min(3, Math.abs(EV.lap || 0) / TAU) / 3; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, on = i / 16 < q; add(W.wish.x + Math.cos(a) * 1.5, W.wish.z + Math.sin(a) * 1.5, on ? [1, .8, .45] : [.6, .8, 1], on ? .85 : .3, on ? .45 : .28); } }
  G.update(B.guide, d, n * 9); return n;
}
// the hero's mug, in the right hand
function mugMatrix() {
  M4.trs(M.tmp, .02, -.03, -.03, 0, 0, 0); M4.mul(M.mug.model, M.mitR.model, M.tmp); M4.mul(M.mugMir.model, MIR, M.mug.model);
  const m = M.mug.model; if (Math.random() < .12) spawn({ x: m[12], y: m[13] + .17, z: m[14], vx: pl.vx * .7, vy: .35, vz: pl.vz * .7, life: 1, size: .06, grow: .12, col: [.95, .95, 1, .45], drag: 2.5 });   // steam
}

// ---- the night, the tree's lights, the camera
function evScene() {
  const k = EV.night, b = EV.base; if (!b) return;
  scene.ambSky = mul3(b.ambSky, 1 - .3 * k); scene.ambGround = mul3(b.ambGround, 1 - .26 * k); scene.moonCol = mul3(b.moonCol, 1 - .18 * k);
  scene.bgTop = mul3(b.bgTop, 1 - .35 * k); scene.bgBot = mul3(b.bgBot, 1 - .3 * k); scene.bgGlow = mix3(mul3(b.bgGlow, 1 - .2 * k), [.55, .42, .3], EV.star * .25);
}
function evGlow(g, t) {
  for (let i = 0; i < BANDS; i++) { const tw = EV.phase === 'lit' || EV.phase === 'end' || EV.phase === 'free' ? .62 + .38 * sstep(0, .25, ((t * .7 - i * .14) % 1 + 1) % 1) * (1 - sstep(.5, .75, ((t * .7 - i * .14) % 1 + 1) % 1)) : .78 + .22 * Math.sin(t * 2.3 + i * 1.7);
    g[GRP.tier + i] = EV.tier[i] * tw; }
  g[GRP.star] = EV.star * (.9 + .1 * Math.sin(t * 2.1)); g[GRP.wish] = EV.wish * (.84 + .16 * Math.sin(t * 11) * Math.sin(t * 6.3));
  g[TREE_LIGHT] = .12 + .45 * (EV.lit / BANDS) + .6 * EV.star;
}
function evCamera(c) {   // pull the view over to the tree for the lighting
  const k = sstep(0, 1, EV.camK); if (k <= 0) return c;
  return { x: lerp(c.x, W.xmas.x + .6, k), z: lerp(c.z, W.xmas.z + .6, k), y: lerp(c.y, 2.6, k), hh: lerp(c.hh, Math.max(10.5, 7.2 / G.aspect), k) };
}

// ---- HUD: the clock, the bands of lights, what you're doing, the markers
function evHud(dt) {
  if (EV.phase === 'off') return;
  const clock = EV.phase === 'play' ? `Tree lighting in ${fmtTime(EV.T - EV.t)}` : EV.phase === 'free' ? 'The tree is lit' : 'The tree lighting';
  if (clock !== EV.clockTxt) { EV.clockTxt = clock; $('clock').textContent = clock; $('clock').classList.toggle('soon', EV.phase === 'play' && EV.T - EV.t < 60); }
  if (EV.lit !== EV.pipN) { EV.pipN = EV.lit; [...$('pips').children].forEach((e, i) => e.classList.toggle('lit', i < EV.lit)); }
  const cur = EV.cur && EV.cur.st === 'on' ? EV.cur : EV.favs.find(f => f.st === 'on');
  const others = EV.favs.filter(f => f.st === 'on' && f !== cur).length;
  const txt = EV.phase === 'gather' ? 'Skate over to the tree on the island' : cur && (EV.phase === 'play' || EV.phase === 'free') ? `<b>${cur.title}</b><br>${cur.task()}` + (others ? `<small>+ ${others} more on the go</small>` : '') : '';
  if (txt !== EV.taskTxt) { EV.taskTxt = txt; $('task').innerHTML = txt; $('task').classList.toggle('on', !!txt); }
  const w = G.cssW || innerWidth, h = G.cssH || innerHeight, show = EV.phase === 'play' || EV.phase === 'free';
  const keep = [$('ev'), $('task'), $('speed'), $('b-pause'), $('b-fresh'), $('hint')].filter(e => e.offsetWidth && (e.id !== 'task' || e.classList.contains('on')) && !e.classList.contains('gone')).map(e => e.getBoundingClientRect());   // markers stay out from under the panels
  for (const f of EV.favs) {
    const on = show && f.st !== 'done' && (f.st === 'idle' || f === cur);
    f.mk.classList.toggle('on', on); if (!on) continue;
    const o = f.st === 'idle' ? f.who() : f.where(), y = (o.y !== undefined ? o.y : ICE.y) + (f.st === 'idle' ? (o.k || 1) * 1.55 * (o.tall || 1) + .55 : 1.1);
    const p = G.project(o.x, y, o.z); let sx = (p[0] * .5 + .5) * w, sy = (-p[1] * .5 + .5) * h; const m = 26, edge = sx < m || sx > w - m || sy < m + 40 || sy > h - m;
    sx = clamp(sx, m, w - m); sy = clamp(sy, m + 40, h - m);
    for (const r of keep) if (sx > r.left - 16 && sx < r.right + 16 && sy > r.top - 16 && sy < r.bottom + 16) sy = r.top > h / 2 ? r.top - 18 : r.bottom + 18;
    f.mk.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`; f.mk.classList.toggle('edge', edge); f.mk.classList.toggle('go', f.st === 'on'); f.mk.classList.toggle('ask', f === EV.near);
    const ic = f.st === 'on' ? '★' : '!'; if (f.mk.dataset.ic !== ic) { f.mk.dataset.ic = ic; f.mk.firstChild.textContent = ic; }
  }
}
function showEnd() {
  EV.endShown = true; EV.phase = 'end';
  const n = EV.lit;
  $('endH').textContent = n === BANDS ? 'The whole tree is lit!' : n >= 4 ? 'The tree is lit!' : 'The star is lit';
  $('endP').textContent = n === BANDS ? 'Every light on it, thanks to you. The whole village will remember the skater who helped.' : n >= 4 ? 'A lovely evening on the ice. You lit ' + n + ' of the ' + BANDS + ' bands of lights.' : 'It shines anyway. Next year, maybe a few more lights: you lit ' + n + ' of ' + BANDS + '.';
  $('endList').innerHTML = EV.favs.map(f => `<li class="${f.st === 'done' ? 'ok' : ''}">${f.st === 'done' ? '✓' : '○'} ${f.title}</li>`).join('');
  $('endStats').textContent = `Top speed ${game.top} km/h` + (game.best ? ` · best jump: ${TRICK[game.best]}` : '') + ` · birds scattered: ${game.scared || 0}`;
  $('end').classList.add('on'); IN.release(); Snd.musicVol(.25, 1);
}
function keepSkating() { $('end').classList.remove('on'); EV.phase = 'free'; F.gather = false; for (const s of F.skaters) { s.slot = null; s.faceTo = undefined; } Snd.musicVol(.42, 1); }
function again() {
  try { sessionStorage.setItem('oHolyIceAgain', '1'); } catch (e) {}
  location.reload();
}
function evSkipCard() { try { if (sessionStorage.getItem('oHolyIceAgain')) { sessionStorage.removeItem('oHolyIceAgain'); return true; } } catch (e) {} return false; }
