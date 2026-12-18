// =====================================================================================
//  The rules, DOM-free (the tests and the route finder load this file in Node): the streets, how
//  they are built from houses, the physics of one fixed 1/60 s step, presents, checkpoints and the
//  goal, and snapshots of everything that changes (so a search can branch from any moment).
//
//  World units are game pixels; y grows downward. The street (where a fall ends) is at Y_STREET.
//  Santa's body is an 8x14 box. Solid boxes (house bodies, chimneys, the church tower) block from
//  every side; roof slopes and ledges (awnings, snow cornices, stone ledges) only hold you from above.
// =====================================================================================
const DT = 1 / 60;
const Y_STREET = 300;
const PW = 8, PH = 14;
const TUNE = {
  runSpeed: 95, accel: 650, turnMult: 1.6, friction: 900,
  airAccel: 420, airDrag: 90,
  iceAccel: 110, iceFriction: 55,
  slopeSlide: 320,                 // gravity along a slope (times the slope); snow friction beats it, ice doesn't
  jumpVel: 215, gravity: 700, fallMult: 1.45, apexMult: 0.65, maxFall: 300,
  coyote: 0.09, jumpBuffer: 0.11, jumpCut: 0.42, stepUp: 7,
  smokeLift: 1400, smokeMaxRise: 75, smokeSink: 0.25,
  bounce: 300, bounceHeld: 400,    // an awning throws you up (more if jump is held as you land)
  crumble: 0.7, crumbleBack: 3.5,  // a snow cornice gives way this long after you stand on it, and is back after this
  icicleShake: 0.5, icicleReach: 30, icicleGravity: 650,
  respawn: 0.75,                   // seconds from a fall to standing at the checkpoint
  chimH: 12, chimW: 14,
};

// ---- the streets. Each builds itself from houses with a small vocabulary (see build()).
// house(x, w, y, o): a house whose roof is at y (flat) or whose eaves are at y (gable: o.gable, rising o.rise or w/4).
//   o.ice: an icy roof. o.wall: R Y C B G. o.chim: chimneys [dx | { dx, gift (default true), smoke: column height }].
// awning(x, w, y): bouncy. cornice(x, w, y): crumbles. ledge(x, w, y): a stone ledge. garland(x0, x1, y, [icicle xs]).
// cp(x): a checkpoint lantern on the roof at x. goal(x): the street's end (the star house; the bell on the last street).
// tree(x): the market's Christmas tree (decor). start(x).
const STREETS = [
  // Each street teaches one new thing in four beats: meet it where a mistake costs nothing, then where it matters, then a
  // twist on it, then mixed with what came before. A lantern (checkpoint) sits between the beats.
  { name: 'Click, Click, Click', gold: 19, tip: 'Run with {run} and jump with {jump}. Hold {jump} longer to jump higher.',
    hints: [{ near: 'gift', text: 'Land on a glowing chimney to drop its present down.' }],
    build(B) {
      B.start(24);
      // 1. on one long roof: hop a plain chimney, then land on a glowing one
      B.house(0, 200, 160, { wall: 'R', chim: [{ dx: 66, gift: false }, 150] });
      // 2. gaps, a little wider each time, then a step up
      B.house(220, 90, 160, { wall: 'Y' });
      B.house(340, 100, 160, { wall: 'C' });
      B.house(476, 84, 148, { wall: 'G' });
      // 3. a snowy gable with a present on its far slope, down to a low roof and up again
      B.house(590, 130, 166, { wall: 'B', gable: true, rise: 28, chim: [86] });
      B.house(750, 76, 178, { wall: 'R' });
      B.house(858, 120, 160, { wall: 'Y' });
      B.cp(866);
      // 4. narrow houses, one with a present on its chimney, then the star
      B.house(1010, 40, 150, { wall: 'C' });
      B.house(1082, 40, 144, { wall: 'B', chim: [6] });
      B.house(1154, 40, 150, { wall: 'G' });
      B.house(1226, 130, 146, { wall: 'R', goal: true });
    } },
  { name: 'Slippery Slates', gold: 19, tip: 'Icy roofs keep you sliding. Snowy roofs stop you.',
    hints: [{ near: 'iceslope', text: 'An icy slope slides you down it. Run at it to get over the top.' }],
    build(B) {
      B.start(30);
      // 1. a long icy roof that ends at a wall: slide, bump, hop up
      B.house(0, 110, 160, { wall: 'Y' });
      B.house(110, 160, 166, { wall: 'B', ice: true });
      B.house(270, 100, 148, { wall: 'R', chim: [50] });
      // 2. an icy roof with a present on it that ends at a gap
      B.house(404, 150, 156, { wall: 'C', ice: true, chim: [62] });
      B.house(584, 80, 170, { wall: 'G' });
      B.cp(592);
      // 3. an icy gable between two snowy roofs: it slides you back unless you run at it
      B.house(664, 100, 170, { wall: 'Y', gable: true, ice: true, rise: 24 });
      B.house(764, 100, 170, { wall: 'C' });
      // 4. an icy gable across a gap (keep running or it slides you back into the gap), down onto ice, and off the end of
      //    the ice onto a narrow house's chimney
      B.house(894, 120, 160, { wall: 'R', gable: true, ice: true, rise: 22, chim: [86] });
      B.house(1014, 150, 166, { wall: 'B', ice: true });
      B.house(1196, 30, 160, { wall: 'G', chim: [8] });
      B.house(1258, 90, 160, { wall: 'Y' });
      B.cp(1266);
      B.house(1380, 130, 150, { wall: 'C', gable: true, goal: true });
    } },
  { name: 'Smoke Signals', gold: 18, tip: 'Some chimneys puff warm smoke you can ride.',
    hints: [{ near: 'smoke', text: 'Stand in the smoke and hold {jump} to float up. Let go to drift down.' }],
    build(B) {
      B.start(30);
      // 1. smoke beside a tall wall: miss, and you land back on the same roof
      B.house(0, 140, 170, { wall: 'C' });
      B.house(140, 110, 190, { wall: 'R', chim: [{ dx: 70, gift: false, smoke: 120 }] });
      B.house(250, 120, 110, { wall: 'B', chim: [70] });
      // 2. smoke rising out of a gap, from a low house that catches you if you miss
      B.house(400, 70, 200, { wall: 'Y', chim: [{ dx: 36, gift: false, smoke: 130 }] });
      B.house(476, 100, 100, { wall: 'G', chim: [60] });
      // 3. two columns of smoke in a row, the second from a narrow house far below
      B.house(606, 60, 160, { wall: 'R', chim: [{ dx: 20, gift: false, smoke: 100 }] });
      B.cp(642);
      B.house(690, 30, 230, { wall: 'C', chim: [{ dx: 8, gift: false, smoke: 150 }] });
      B.house(740, 110, 96, { wall: 'B', chim: [70] });
      // 4. down onto ice that slides you into a smoking chimney, up onto an icy roof
      B.house(880, 120, 150, { wall: 'Y', ice: true, chim: [{ dx: 90, gift: false, smoke: 110 }] });
      B.house(1008, 100, 84, { wall: 'G', ice: true, chim: [62] });
      B.house(1140, 130, 130, { wall: 'C', gable: true, goal: true });
    } },
  { name: 'Market Square', gold: 19, tip: 'Awnings bounce you up. Hold {jump} as you land on one for a big bounce.',
    hints: [{ near: 'awning', n: 1, text: 'This one needs a big bounce: hold {jump} as you land.' },
            { near: 'smoke', text: 'Smoke again: stand in it and hold {jump} to float up.' }],
    build(B) {
      B.start(30);
      // 1. a gap too wide to jump, with an awning in it: drop on, bounce over
      B.house(0, 130, 170, { wall: 'R' });
      B.awning(150, 44, 224);
      B.house(214, 100, 170, { wall: 'Y', chim: [60] });
      // 2. a tall house only the big bounce reaches (a small one just bounces you again)
      B.awning(340, 44, 232);
      B.house(404, 110, 132, { wall: 'B', chim: [64] });
      // 3. the market: awning to awning to awning, no roof between, then up
      B.awning(546, 44, 236);
      B.awning(616, 44, 228);
      B.tree(668);
      B.awning(696, 44, 236);
      B.house(770, 100, 150, { wall: 'G', chim: [40] });
      B.cp(824);
      // 4. a big bounce onto ice that slides you to a smoking chimney under a tall wall: stand in the smoke and ride it up
      B.awning(900, 44, 230);
      B.house(964, 120, 120, { wall: 'C', ice: true, chim: [{ dx: 72, gift: false, smoke: 110 }] });
      B.house(1084, 106, 44, { wall: 'Y', chim: [50] });
      B.house(1222, 130, 140, { wall: 'R', gable: true, goal: true });
    } },
  { name: 'Icicle Row', gold: 19, tip: 'Icicles shake before they fall. Stop, or run past quickly!',
    hints: [{ near: 'cornice', text: 'Snow ledges give way under you. Keep moving!' },
            { near: 'smoke', text: 'Hold {jump} in the smoke to float up, but mind the icicle above it.' }],
    build(B) {
      B.start(30);
      // 1. icicles over a roof: stop when one shakes and it misses you; run and you're past
      B.house(0, 120, 160, { wall: 'R' });
      B.house(120, 200, 164, { wall: 'B', chim: [170] });
      B.garland(130, 300, 112, [196, 246]);
      // 2. icicles over the gaps, right where you land
      B.house(350, 90, 160, { wall: 'Y' });
      B.garland(306, 370, 108, [362]);
      B.house(470, 90, 150, { wall: 'R', chim: [60] });
      B.garland(426, 490, 100, [482]);
      // 3. a snow ledge over a low roof (fall through and climb back), then one over a gap
      B.house(590, 100, 160, { wall: 'C' });
      B.cp(600);
      B.cornice(690, 50, 160);
      B.house(690, 50, 182, { wall: 'G' });
      B.house(740, 90, 160, { wall: 'Y' });
      B.cornice(830, 40, 160);
      // 4. onto ice under icicles with a present on it, off a ledge at the end, over one more gap
      B.house(900, 110, 156, { wall: 'R', ice: true, chim: [50] });
      B.garland(904, 1006, 104, [940, 972]);
      B.cornice(1010, 40, 156);
      B.house(1080, 110, 146, { wall: 'Y', chim: [{ dx: 70, gift: false, smoke: 120 }] });
      B.garland(1040, 1100, 96, [1092]);
      // and a twist on "keep moving": an icicle over the smoke. Ride straight up and it falls on you; let it fall first
      B.garland(1100, 1200, 60, [1157]);
      B.house(1190, 90, 70, { wall: 'B', chim: [50] });
      B.house(1310, 130, 140, { wall: 'C', goal: true });
    } },
  { name: 'Midnight Bell', gold: 23, tip: 'Last street, and everything at once! Deliver every present, then climb the church tower and ring the bell.',
    hints: [{ near: 'awning', text: 'Hold {jump} as you land on an awning for a big bounce.' },
            { near: 'smoke', text: 'Stand in the smoke and hold {jump} to float up.' },
            { near: 'cornice', text: 'Snow ledges give way under you. Keep moving!' }],
    build(B) {
      B.start(40);
      // 1. a warm-up: ice and chimneys
      B.house(0, 120, 166, { wall: 'C' });
      B.house(150, 110, 160, { wall: 'B', ice: true, chim: [60] });
      // 2. an awning's big bounce up to a smoking chimney, smoke up to a tall house
      B.house(290, 80, 166, { wall: 'R' });
      B.awning(400, 44, 232);
      B.house(464, 90, 132, { wall: 'Y', chim: [{ dx: 50, gift: false, smoke: 120 }] });
      B.house(554, 100, 56, { wall: 'G', chim: [56] });
      // 3. down under icicles, a snow ledge, onto ice
      B.house(684, 110, 140, { wall: 'B' });
      B.cp(692);
      B.garland(700, 790, 92, [740, 770]);
      B.cornice(794, 40, 140);
      B.house(864, 100, 150, { wall: 'R', ice: true, chim: [40] });
      B.garland(870, 960, 100, [910, 940]);
      // 4. an icy gable, an awning, the last present, then the church: up its roof, up the tower's ledges to the bell
      B.house(994, 110, 160, { wall: 'Y', gable: true, ice: true, rise: 24, chim: [80] });
      B.awning(1134, 44, 230);
      B.house(1198, 90, 170, { wall: 'G', chim: [40] });
      B.church(1318);
    } },
];

// ---- building a street into its world: solid boxes, slopes, ledges, chimneys, smoke, icicles, checkpoints, the goal
function build(i) {
  const def = STREETS[i];
  const W = { i, name: def.name, houses: [], sol: [], slo: [], led: [], chim: [], smoke: [], ici: [], gar: [], cps: [], trees: [], lamps: [], goal: null, church: null, width: 0, startX: 40 };
  const B = {
    start(x) { W.startX = x; },
    house(x, w, y, o = {}) {
      const h = { x, w, y, wall: o.wall || 'R', ice: !!o.ice, gable: !!o.gable, rise: o.gable ? (o.rise != null ? o.rise : Math.round(w / 4)) : 0, chims: [], lit: 0, goal: !!o.goal, k: W.houses.length };
      W.houses.push(h);
      W.sol.push({ x, y, w, h: Y_STREET + 40 - y, type: h.ice ? 'ice' : 'snow', house: h });
      if (h.gable) {
        const mx = x + w / 2, top = y - h.rise, type = h.ice ? 'ice' : 'snow';
        W.slo.push({ x0: x, x1: mx, y0: y, y1: top, type, house: h }, { x0: mx, x1: x + w, y0: top, y1: y, type, house: h });
      }
      for (const c of o.chim || []) {
        const d = typeof c === 'number' ? { dx: c } : c, cx = x + d.dx;
        const base = Math.round(h.gable ? roofY(h, cx + TUNE.chimW / 2) : y), top = base - TUNE.chimH;
        const ch = { x: cx, y: top, w: TUNE.chimW, h: y - top + 4, type: 'chimney', gift: d.gift !== false, done: false, house: h, k: W.chim.length, smoke: d.smoke || 0 };
        W.sol.push(ch); W.chim.push(ch); h.chims.push(ch);
        if (ch.smoke) W.smoke.push({ x: cx - 15, y: top - ch.smoke, w: 44, h: ch.smoke, c: ch });
      }
      if (h.goal) W.goal = { x: x + w / 2 - 14, w: 28, y: h.gable ? y - h.rise : y, kind: 'star', house: h };
      return h;
    },
    awning(x, w, y) { W.led.push({ x, y, w, kind: 'awning', st: 0, t: 0 }); },
    cornice(x, w, y) { W.led.push({ x, y, w, kind: 'cornice', st: 0, t: 0 }); },
    ledge(x, w, y) { W.led.push({ x, y, w, kind: 'ledge', st: 0, t: 0 }); },
    garland(x0, x1, y, xs = []) { W.gar.push({ x0, x1, y }); for (const x of xs) W.ici.push({ x, y0: y + 2, y: y + 2, st: 0, t: 0, vy: 0 }); },
    cp(x) { const s = surfaceAt(W, x + 4, -999); W.cps.push({ x, y: s == null ? 150 : s, on: false }); },
    tree(x) { W.trees.push({ x }); },
    // the church: a nave with a gable roof, then the bell tower; stone ledges up the tower's side, the bell on top
    church(x) {
      const nave = B.house(x, 150, 146, { wall: 'C', gable: true, rise: 40 });
      nave.church = true;
      const tx = x + 150, top = 34;
      W.church = { x, tx, tw: 56, top, nave };
      W.sol.push({ x: tx, y: top, w: 56, h: Y_STREET + 40 - top, type: 'snow', tower: true });
      B.ledge(tx - 26, 26, 112); B.ledge(tx - 26, 26, 85); B.ledge(tx - 26, 26, 59);
      W.goal = { x: tx + 14, w: 28, y: top, kind: 'bell' };
    },
  };
  def.build(B);
  let right = 0; for (const s of W.sol) right = Math.max(right, s.x + s.w);
  W.width = right + 40;
  // street lamps down in the alleys between houses, where there's room
  const hs = W.houses.slice().sort((a, b) => a.x - b.x);
  for (let k = 0; k + 1 < hs.length; k++) { const g0 = hs[k].x + hs[k].w, g1 = hs[k + 1].x; if (g1 - g0 >= 30) W.lamps.push({ x: Math.round((g0 + g1) / 2) }); }
  W.gifts = W.chim.filter(c => c.gift).length;
  W.chim.forEach(c => { if (c.gift) c.house.gifts = (c.house.gifts || 0) + 1; });
  return W;
}
// where a street's hint shows: the n-th (from the left) smoking chimney, awning, snow ledge, present chimney or icy gable
function hintSpot(W, near, n = 0) {
  const xs = near === 'smoke' ? W.smoke.map(s => s.x)
    : near === 'awning' || near === 'cornice' ? W.led.filter(l => l.kind === near).map(l => l.x)
    : near === 'gift' ? W.chim.filter(c => c.gift).map(c => c.x)
    : near === 'iceslope' ? W.houses.filter(h => h.ice && h.gable).map(h => h.x) : [];
  xs.sort((a, b) => a - b);
  return xs[n] == null ? null : xs[n];
}
const roofY = (h, x) => h.gable ? h.y - h.rise * (1 - Math.abs(x - (h.x + h.w / 2)) / (h.w / 2)) : h.y;
const slopeY = (s, x) => s.y0 + (s.y1 - s.y0) * (x - s.x0) / (s.x1 - s.x0);
// the highest standing surface at x at or below y (for placing checkpoints and respawns)
function surfaceAt(W, x, y) {
  let best = null;
  for (const s of W.sol) if (x >= s.x && x < s.x + s.w && s.y >= y && (best == null || s.y < best)) best = s.y;
  for (const s of W.slo) if (x >= s.x0 && x <= s.x1) { const v = slopeY(s, x); if (v >= y && (best == null || v < best)) best = v; }
  return best;
}

// ---- the dynamic state: Santa, the clock, presents, checkpoints, cornices and icicles
function newPlayer(x, y) { return { x, y: y - PH, vx: 0, vy: 0, grounded: true, gk: null, face: 1, coyote: 0, buf: 0, jumping: false, cut: false, prev: false, run: 0, smoke: false, dead: 0, air: 0, peak: 0, skid: 0 }; }
function makeWorld(i) {
  const W = build(i);
  W.t = 0; W.time = 0; W.started = false; W.won = false; W.delivered = 0; W.falls = 0; W.missT = 0; W.ev = [];
  W.cpAt = { x: W.startX, y: surfaceAt(W, W.startX + 4, -999), k: -1 };
  W.p = newPlayer(W.cpAt.x, W.cpAt.y);
  return W;
}
const overlap = (a, b) => a.x < b.x + b.w && a.x + PW > b.x && a.y < b.y + b.h && a.y + PH > b.y;
const approach = (v, to, d) => v < to ? Math.min(v + d, to) : Math.max(v - d, to);

function respawn(W) {
  const c = W.cpAt;
  W.p = newPlayer(c.x, c.y);
  // the street resets around you: icicles hang again, snow ledges are back
  for (const i of W.ici) { i.st = 0; i.y = i.y0; i.t = 0; i.vy = 0; }
  for (const l of W.led) { l.st = 0; l.t = 0; }
  W.ev.push({ k: 'respawn' });
}
function die(W, why) {
  const P = W.p; if (P.dead > 0) return;
  P.dead = TUNE.respawn; P.vx = 0; P.vy = 0; W.falls++;
  W.ev.push({ k: 'die', why, x: P.x + PW / 2, y: P.y + PH });
}

// ---- one fixed step. inp = { dir: -1 | 0 | 1, jump: held }
function stepWorld(W, inp) {
  const T = TUNE, dt = DT, P = W.p;
  W.t += dt; if (W.missT > 0) W.missT -= dt;
  // cornices: shaking, falling, gone, back
  for (const l of W.led) {
    if (l.kind !== 'cornice' || l.st === 0) continue;
    l.t -= dt;
    if (l.st === 1 && l.t <= 0) { l.st = 2; l.t = T.crumbleBack; W.ev.push({ k: 'crumble', l }); }
    else if (l.st === 2 && l.t <= 0) { l.st = 0; W.ev.push({ k: 'cornice', l }); }
  }
  // icicles: a shake when Santa passes under, then the fall
  for (const i of W.ici) {
    if (i.st === 1) { i.t -= dt; if (i.t <= 0) { i.st = 2; i.vy = 0; W.ev.push({ k: 'icefall', i }); } }
    else if (i.st === 2) {
      i.vy += T.icicleGravity * dt; i.y += i.vy * dt;
      if (P.dead <= 0 && !W.won && overlap(P, { x: i.x - 2, y: i.y + 2, w: 4, h: 11 })) { i.st = 3; W.ev.push({ k: 'icebreak', i, hit: true }); die(W, 'icicle'); }
      else { for (const s of W.sol) if (i.x >= s.x && i.x < s.x + s.w && i.y + 13 >= s.y) { i.st = 3; W.ev.push({ k: 'icebreak', i }); break; }
        if (i.st === 2) for (const s of W.slo) if (i.x >= s.x0 && i.x <= s.x1 && i.y + 13 >= slopeY(s, i.x)) { i.st = 3; W.ev.push({ k: 'icebreak', i }); break; }
        if (i.y > Y_STREET) i.st = 3; }
    }
  }
  if (W.won) return;
  if (P.dead > 0) { P.dead -= dt; if (P.dead <= 0) respawn(W); return; }
  if (!W.started && (inp.dir || inp.jump)) W.started = true;
  if (W.started) W.time += dt;

  const dir = inp.dir, held = inp.jump, press = held && !P.prev; P.prev = held;
  if (press) P.buf = T.jumpBuffer; else P.buf -= dt;
  P.coyote -= dt;
  if (P.grounded) { P.coyote = T.coyote; P.jumping = false; }
  const g = P.gk, onIce = P.grounded && g && g.type === 'ice';
  // run: quick on snow, slippery on ice; in the air you can steer
  if (P.grounded) {
    const ac = onIce ? T.iceAccel : T.accel, fr = onIce ? T.iceFriction : T.friction;
    // a slope pulls you down it first; then running or friction (snow friction cancels the pull, ice doesn't)
    if (g && g.x0 !== undefined) P.vx += (g.y1 - g.y0) / (g.x1 - g.x0) * T.slopeSlide * dt;
    if (dir) { const turn = Math.sign(P.vx) === -dir ? (onIce ? 1 : T.turnMult) : 1; P.vx = approach(P.vx, dir * T.runSpeed, ac * turn * dt); }
    else P.vx = approach(P.vx, 0, fr * dt);
    P.skid = onIce && (Math.abs(P.vx) > 20) && (!dir || Math.sign(P.vx) !== dir) ? 1 : 0;
  } else {
    if (dir) P.vx = approach(P.vx, dir * T.runSpeed, T.airAccel * dt); else P.vx = approach(P.vx, 0, T.airDrag * dt);
    P.skid = 0;
  }
  if (dir) P.face = dir;
  // jump: buffered a moment before landing, allowed a moment after leaving a ledge; let go early for a short hop
  if (P.buf > 0 && P.coyote > 0) {
    P.vy = -T.jumpVel; P.buf = 0; P.coyote = 0; P.grounded = false; P.jumping = true; P.cut = false;
    if (g && g.kind === 'cornice' && g.st === 0) { g.st = 1; g.t = T.crumble; }
    W.ev.push({ k: 'jump', x: P.x + PW / 2, y: P.y + PH });
  }
  if (P.jumping && !held && P.vy < 0 && !P.cut) { P.vy *= T.jumpCut; P.cut = true; }
  // gravity, lighter at the top of a held jump; chimney smoke lifts you while jump is held
  let inSmoke = false; for (const s of W.smoke) if (overlap(P, s)) { inSmoke = true; break; }
  let gs = 1;
  if (P.vy > 0) gs = T.fallMult; else if (held && Math.abs(P.vy) < 45) gs = T.apexMult;
  if (inSmoke) {
    if (held) { P.vy = Math.max(P.vy - T.smokeLift * dt, -T.smokeMaxRise); P.cut = true; gs = 0; }
    else gs = T.smokeSink;
  }
  if (inSmoke !== P.smoke) W.ev.push({ k: inSmoke ? 'smokeIn' : 'smokeOut' });
  P.smoke = inSmoke;
  P.vy = Math.min(P.vy + T.gravity * gs * dt, T.maxFall);

  // move x (stepping up small ledges), then y
  const px = P.x, prevFeet = P.y + PH, wasG = P.grounded, wasK = P.gk;
  P.x += P.vx * dt;
  for (const s of W.sol) if (overlap(P, s)) {
    if (wasG && P.y + PH - s.y <= T.stepUp && P.y + PH - s.y > 0) { P.y = s.y - PH; continue; }
    if (P.vx > 0) P.x = s.x - PW; else if (P.vx < 0) P.x = s.x + s.w; else P.x = px;
    P.vx = 0;
  }
  if (P.x < 0) { P.x = 0; P.vx = 0; } if (P.x > W.width - PW) { P.x = W.width - PW; P.vx = 0; }
  P.y += P.vy * dt; P.grounded = false; P.gk = null;
  for (const s of W.sol) if (overlap(P, s)) {
    if (P.vy >= 0) { P.y = s.y - PH; P.grounded = true; P.gk = s; } else { P.y = s.y + s.h; W.ev.push({ k: 'bonk' }); }
    P.vy = 0;
  }
  // one-way surfaces: slopes and ledges hold you only from above
  const cx = P.x + PW / 2, pcx = px + PW / 2;
  if (P.vy >= 0) {
    for (const s of W.slo) {
      if (cx < s.x0 || cx > s.x1) continue;
      const surf = slopeY(s, cx), psurf = slopeY(s, clamp(pcx, s.x0, s.x1)), feet = P.y + PH;
      if (feet >= surf && prevFeet <= psurf + 2 && (!P.grounded || surf < P.y + PH)) { P.y = surf - PH; P.vy = 0; P.grounded = true; P.gk = s; }
    }
    for (const l of W.led) {
      if (l.st === 2 || P.x + PW <= l.x || P.x >= l.x + l.w) continue;
      const feet = P.y + PH;
      if (feet >= l.y && prevFeet <= l.y + 0.5) { P.y = l.y - PH; P.vy = 0; P.grounded = true; P.gk = l; }
    }
    // stick to the surface when walking down a slope or over a ridge
    if (!P.grounded && wasG && !P.jumping) {
      let best = null, bk = null;
      for (const s of W.slo) if (cx >= s.x0 && cx <= s.x1) { const v = slopeY(s, cx); if (v >= P.y + PH - 0.01 && v <= P.y + PH + 5 && (best == null || v < best)) { best = v; bk = s; } }
      for (const s of W.sol) if (P.x + PW > s.x && P.x < s.x + s.w && s.y >= P.y + PH - 0.01 && s.y <= P.y + PH + 5 && (best == null || s.y < best)) { best = s.y; bk = s; }
      if (best != null) { P.y = best - PH; P.vy = 0; P.grounded = true; P.gk = bk; }
    }
  }
  const G = P.gk;
  // landing: how hard, and what on
  if (P.grounded && !wasG) {
    W.ev.push({ k: 'land', v: P.peak, on: G.kind || G.type, x: cx, y: P.y + PH });
    if (G.kind === 'awning') {
      P.vy = -(held ? T.bounceHeld : T.bounce); P.grounded = false; P.gk = null; P.jumping = false; P.cut = true;
      W.ev.push({ k: 'bounce', big: held, l: G, x: cx, y: G.y });
    }
    P.peak = 0;
  }
  if (!P.grounded) { P.air += dt; P.peak = Math.max(P.peak, P.vy); } else P.air = 0;
  if (P.grounded && G && G.kind === 'cornice' && G.st === 0) { G.st = 1; G.t = T.crumble; W.ev.push({ k: 'shake', l: G }); }
  if (P.grounded) P.run += Math.abs(P.vx) * dt;
  void wasK;
  // the street below: a fall into the snow
  if (P.y + PH > Y_STREET - 2) { die(W, 'fall'); return; }
  // icicles shake when Santa runs underneath
  for (const i of W.ici) if (i.st === 0 && Math.abs(cx - i.x) < T.icicleReach && P.y > i.y0 - 6 && P.y < i.y0 + 110) { i.st = 1; i.t = T.icicleShake; W.ev.push({ k: 'iceshake', i }); }
  // a present: stand on a glowing chimney. Each one delivered is a checkpoint
  if (P.grounded && G && G.type === 'chimney' && G.gift && !G.done) {
    G.done = true; W.delivered++;
    const h = G.house; h.lit = h.chims.filter(c => c.gift && c.done).length;
    W.cpAt = { x: G.x + (G.w - PW) / 2, y: G.y, k: 100 + G.k };
    W.ev.push({ k: 'deliver', c: G, n: W.delivered, all: W.delivered === W.gifts });
  }
  // checkpoint lanterns
  for (const [k, c] of W.cps.entries()) if (!c.on && P.grounded && cx >= c.x) { c.on = true; if (W.cpAt.k < 100 || W.cpAt.x < c.x) W.cpAt = { x: c.x, y: c.y, k }; W.ev.push({ k: 'cp', c }); }
  // the goal: every present delivered, then stand at the star (or the bell)
  const Gl = W.goal;
  if (Gl && P.grounded && cx > Gl.x && cx < Gl.x + Gl.w && (Gl.kind === 'bell' ? G.tower : G.house === Gl.house)) {
    if (W.delivered === W.gifts) { W.won = true; P.vx = 0; W.ev.push({ k: 'goal' }); }
    else if (W.missT <= 0) { W.missT = 2.5; W.ev.push({ k: 'missed', n: W.gifts - W.delivered }); }
  }
}

// ---- snapshots: everything that changes, so a search can branch from any moment and the game can replay
function snap(W) {
  return { p: Object.assign({}, W.p), t: W.t, time: W.time, started: W.started, won: W.won, delivered: W.delivered, falls: W.falls, missT: W.missT, cpAt: Object.assign({}, W.cpAt),
    chim: W.chim.map(c => c.done), lit: W.houses.map(h => h.lit), cps: W.cps.map(c => c.on), led: W.led.map(l => [l.st, l.t]), ici: W.ici.map(i => [i.st, i.y, i.vy, i.t]) };
}
function restore(W, s) {
  W.p = Object.assign({}, s.p); W.t = s.t; W.time = s.time; W.started = s.started; W.won = s.won; W.delivered = s.delivered; W.falls = s.falls; W.missT = s.missT; W.cpAt = Object.assign({}, s.cpAt);
  W.chim.forEach((c, k) => { c.done = s.chim[k]; }); W.houses.forEach((h, k) => { h.lit = s.lit[k]; }); W.cps.forEach((c, k) => { c.on = s.cps[k]; });
  W.led.forEach((l, k) => { l.st = s.led[k][0]; l.t = s.led[k][1]; }); W.ici.forEach((i, k) => { i.st = s.ici[k][0]; i.y = s.ici[k][1]; i.vy = s.ici[k][2]; i.t = s.ici[k][3]; });
  W.ev.length = 0;
}

// ---- stars for a street: ★ for finishing, ★★ within the silver time, ★★★ within the gold time
const starsFor = (time, gold) => time <= gold ? 3 : time <= silverOf(gold) ? 2 : 1;
const silverOf = gold => Math.ceil(gold * 1.5);
const fmtTime = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); };

// ---- input actions for routes and bots: 0 none, 1 left, 2 right; +3 with jump held
const ACT = [{ dir: 0, jump: false }, { dir: -1, jump: false }, { dir: 1, jump: false }, { dir: 0, jump: true }, { dir: -1, jump: true }, { dir: 1, jump: true }];
