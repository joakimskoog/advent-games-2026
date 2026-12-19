// =====================================================================================
//  The rules, DOM-free (the tests load this file in Node): the eight sleighs, the crane, the
//  presents, a small rigid-box physics engine (Box2D-lite style: oriented boxes, clipped contact
//  points, warm-started sequential impulses with friction, sleeping), wind gusts, the bobbing
//  sleigh, the line and the hold, lives, and the take-off.
//
//  World units are metres; y grows downward. The game draws M game pixels to the metre.
//  One fixed step is 1/120 s. Everything random comes from the world's own seeded generator,
//  so a seed and a list of drop times always play out the same.
// =====================================================================================
const DT = 1 / 120;
const M = 14;                                   // game pixels per metre
const GROUND_Y = 13.3, DECK_TOP = 12.2, SLEIGH_X = 10, HOOK_Y = 3.4, ROPE = 0.8, RAIL_Y = 2.0;
const TUNE = {
  gravity: 10,
  swingAmp: 4.6,          // the crane swings this far either side of the sleigh's middle (m)
  inherit: 0.45,          // a dropped present keeps this much of the hook's speed
  reload: 0.9,            // seconds for the next present to come out to the hook
  lives: 3,               // presents you may lose in the snow
  holdTime: 3,            // seconds the pile must stay still above the line
  stillV: 0.12,           // "still": slower than this (m/s, rad/s) relative to the sleigh
  friction: 0.6, foilFriction: 0.05, deckFriction: 0.9,
  bounce: 0, jackBounce: 0.28,
  iterations: 14,
  sleepT: 0.6,
  intro: 1.8,             // the sleigh trots in
  windWarn: 1.5,          // the windsock turns this long before a gust arrives
  windRate: 1.6,          // how fast the wind changes (m/s^2 per second)
  takeoff: 3.2,           // seconds from the win until the sleigh is gone
};
// ---- the presents' shapes: [width, height] in metres
const SHAPES = {
  box: [1.4, 1.0], cube: [1.0, 1.0], long: [2.0, 0.7], tall: [1.0, 1.4], big: [1.2, 1.2],
  wide: [1.6, 0.9], small: [1.1, 0.6], plank: [2.4, 0.6], crate: [1.3, 1.3], flat: [1.8, 0.5],
};
const KINDS = ['plain', 'foil', 'jack'];
// ---- the eight sleighs. Each brings one new thing; the last mixes them all.
//  line: the gold line (world y; the deck is at 12.2, smaller is higher). period: seconds for a full swing of the crane.
//  deck: the deck's half-width (m). bob: [amplitude m, period s] (restless reindeer). wind: strongest gust (m/s^2).
//  foil, jack: the share of slippery foil presents and springy jack-in-the-boxes. force: { nth present: kind }.
//  bag: the shapes, shuffled and dealt out in turn, then shuffled again. deer: reindeer in harness. santa: he rides along.
//  tip: shown as the sleigh arrives. {drop} becomes the key or "tap".
const LEVELS = [
  { name: 'First Load', line: 9.5, period: 5.6, deck: 3.0, deer: 2, bag: 'box wide crate big box wide long cube',
    tip: '{drop} drops the present. Stack them above the gold line, then hold the pile steady.' },
  { name: 'Odd Sizes', line: 9.1, period: 5.2, deck: 3.0, deer: 2, bag: 'box cube long tall big wide small plank crate flat',
    tip: 'Long ones make good bridges. Tall ones like a wide present under them. The next one waits by the door.' },
  { name: 'Restless Reindeer', line: 9.1, period: 5.2, deck: 3.0, deer: 2, bob: [0.28, 3.0], bag: 'box cube long big wide small crate tall',
    tip: 'The reindeer are stamping to go, and the sleigh bobs. Keep the pile low and wide.' },
  { name: 'Gusty Night', line: 9.1, period: 5.2, deck: 3.0, deer: 2, wind: 1.8, bag: 'box cube long big wide small crate tall',
    tip: 'Gusts push falling presents. The windsock turns just before a gust: aim into the wind.' },
  { name: 'Tinsel and Foil', line: 9.2, period: 5.2, deck: 3.0, deer: 2, foil: 0.3, force: { 1: 'foil' }, bag: 'box cube long big wide small crate tall flat',
    tip: 'Shiny foil presents are slippery. Give them a flat place to land.' },
  { name: 'The Little Sled', line: 9.5, period: 4.5, deck: 2.0, deer: 1, bag: 'box cube long big wide small crate tall',
    tip: 'A little sled and a quicker crane. There is less room, so build up, not out.' },
  { name: 'Jack-in-the-Box', line: 9.4, period: 5.2, deck: 3.0, deer: 2, jack: 0.25, force: { 1: 'jack' }, bag: 'box cube long big wide small crate tall',
    tip: 'Jack-in-the-boxes are springy: they bounce, and so does whatever lands on them.' },
  { name: 'Christmas Eve', line: 8.6, period: 4.8, deck: 3.4, deer: 4, santa: true, bob: [0.2, 3.4], wind: 1.0, foil: 0.15, jack: 0.12,
    bag: 'box cube long big wide small crate tall plank', tip: "Santa's own sleigh, and everything at once. The highest line yet!" },
];

// =====================================================================================
//  Physics: oriented boxes. A body: x, y (centre), a (angle), vx, vy, w (spin), hw, hh (half sizes).
// =====================================================================================
function mkBody(W, o) {
  const b = Object.assign({ x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, hw: 1, hh: 1, mu: 0.6, rest: TUNE.bounce, dyn: true, kin: false,
    asleep: false, sleepT: 0, lost: false, fade: 0, touch: false, id: W.nextId++ }, o);
  if (b.dyn) { const m = 4 * b.hw * b.hh; b.invM = 1 / m; b.invI = 12 / (m * (4 * b.hw * b.hw + 4 * b.hh * b.hh)); }
  else { b.invM = 0; b.invI = 0; }
  W.bodies.push(b); return b;
}
function incident(h, hw, hh, nx, ny) {
  const c = Math.cos(h.a), s = Math.sin(h.a);
  const lx = -(c * nx + s * ny), ly = -(-s * nx + c * ny);
  let c0, c1;
  if (Math.abs(lx) > Math.abs(ly)) {
    if (lx > 0) { c0 = [hw, -hh]; c1 = [hw, hh]; } else { c0 = [-hw, hh]; c1 = [-hw, -hh]; }
  } else {
    if (ly > 0) { c0 = [hw, hh]; c1 = [-hw, hh]; } else { c0 = [-hw, -hh]; c1 = [hw, -hh]; }
  }
  return [c0, c1].map(p => [h.x + c * p[0] - s * p[1], h.y + s * p[0] + c * p[1]]);
}
function clip(v, nx, ny, off) {
  const d0 = nx * v[0][0] + ny * v[0][1] - off, d1 = nx * v[1][0] + ny * v[1][1] - off, out = [];
  if (d0 <= 0) out.push(v[0]);
  if (d1 <= 0) out.push(v[1]);
  if (d0 * d1 < 0) { const t = d0 / (d0 - d1); out.push([v[0][0] + t * (v[1][0] - v[0][0]), v[0][1] + t * (v[1][1] - v[0][1])]); }
  return out;
}
// box against box: up to two contact points, the normal pointing from A to B
function collide(A, B) {
  const ca = Math.cos(A.a), sa = Math.sin(A.a), cb = Math.cos(B.a), sb = Math.sin(B.a);
  const dpx = B.x - A.x, dpy = B.y - A.y;
  const dAx = ca * dpx + sa * dpy, dAy = -sa * dpx + ca * dpy;
  const dBx = cb * dpx + sb * dpy, dBy = -sb * dpx + cb * dpy;
  const acd = Math.abs(Math.cos(B.a - A.a)), asd = Math.abs(Math.sin(B.a - A.a));
  const fAx = Math.abs(dAx) - A.hw - (acd * B.hw + asd * B.hh);
  const fAy = Math.abs(dAy) - A.hh - (asd * B.hw + acd * B.hh);
  if (fAx > 0 || fAy > 0) return null;
  const fBx = Math.abs(dBx) - (acd * A.hw + asd * A.hh) - B.hw;
  const fBy = Math.abs(dBy) - (asd * A.hw + acd * A.hh) - B.hh;
  if (fBx > 0 || fBy > 0) return null;
  let axis = 0, sep = fAx, nx, ny;
  if (dAx > 0) { nx = ca; ny = sa; } else { nx = -ca; ny = -sa; }
  const rel = 0.95, ab = 0.01;
  if (fAy > rel * sep + ab * A.hh) { axis = 1; sep = fAy; if (dAy > 0) { nx = -sa; ny = ca; } else { nx = sa; ny = -ca; } }
  if (fBx > rel * sep + ab * B.hw) { axis = 2; sep = fBx; if (dBx > 0) { nx = cb; ny = sb; } else { nx = -cb; ny = -sb; } }
  if (fBy > rel * sep + ab * B.hh) { axis = 3; sep = fBy; if (dBy > 0) { nx = -sb; ny = cb; } else { nx = sb; ny = -cb; } }
  let fx, fy, front, sx, sy, neg, pos, inc;
  if (axis === 0) { fx = nx; fy = ny; front = A.x * fx + A.y * fy + A.hw; sx = -sa; sy = ca; const sd = A.x * sx + A.y * sy; neg = -sd + A.hh; pos = sd + A.hh; inc = incident(B, B.hw, B.hh, fx, fy); }
  else if (axis === 1) { fx = nx; fy = ny; front = A.x * fx + A.y * fy + A.hh; sx = ca; sy = sa; const sd = A.x * sx + A.y * sy; neg = -sd + A.hw; pos = sd + A.hw; inc = incident(B, B.hw, B.hh, fx, fy); }
  else if (axis === 2) { fx = -nx; fy = -ny; front = B.x * fx + B.y * fy + B.hw; sx = -sb; sy = cb; const sd = B.x * sx + B.y * sy; neg = -sd + B.hh; pos = sd + B.hh; inc = incident(A, A.hw, A.hh, fx, fy); }
  else { fx = -nx; fy = -ny; front = B.x * fx + B.y * fy + B.hh; sx = cb; sy = sb; const sd = B.x * sx + B.y * sy; neg = -sd + B.hw; pos = sd + B.hw; inc = incident(A, A.hw, A.hh, fx, fy); }
  const c1 = clip(inc, -sx, -sy, neg); if (c1.length < 2) return null;
  const c2 = clip(c1, sx, sy, pos); if (c2.length < 2) return null;
  const out = [];
  for (const p of c2) {
    const s = fx * p[0] + fy * p[1] - front;
    if (s <= 0) out.push({ x: p[0] - s * fx, y: p[1] - s * fy, sep: s, nx, ny, Pn: 0, Pt: 0 });
  }
  return out.length ? out : null;
}
function applyP(ar, c, px, py) {
  const A = ar.A, B = ar.B;
  A.vx -= ar.iM1 * px; A.vy -= ar.iM1 * py; A.w -= ar.iI1 * (c.r1x * py - c.r1y * px);
  B.vx += ar.iM2 * px; B.vy += ar.iM2 * py; B.w += ar.iI2 * (c.r2x * py - c.r2y * px);
}
const spd = b => Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.w) * Math.max(b.hw, b.hh);
// one physics step: gravity (and wind on presents in the air), contacts, impulses, then move and maybe sleep
function physics(W, dt) {
  const bodies = W.bodies, n = bodies.length;
  for (const b of bodies) {
    if (!b.dyn || b.asleep) continue;
    b.vy += TUNE.gravity * dt;
    if (W.wind && b.present && !b.touch && !b.lost) b.vx += W.wind * dt;
  }
  for (const b of bodies) b.touch = false;
  const cache = new Map(), arbs = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const A = bodies[i], B = bodies[j];
    if ((A.lost && !B.ground) || (B.lost && !A.ground)) continue;      // a present in the snow only lies on the ground
    const sA = !A.dyn || A.asleep, sB = !B.dyn || B.asleep;
    if (sA && sB) {
      // both still; a moving sleigh still wakes a sleeper
      if (A.asleep && B.kin && (B.vx || B.vy)) A.asleep = false; else if (B.asleep && A.kin && (A.vx || A.vy)) B.asleep = false; else continue;
    }
    if (!A.ground && !B.ground && Math.abs(A.x - B.x) > A.hw + A.hh + B.hw + B.hh + 0.2) continue;
    if (!A.ground && !B.ground && Math.abs(A.y - B.y) > A.hw + A.hh + B.hw + B.hh + 0.2) continue;
    const cs = collide(A, B);
    if (!cs) continue;
    if (A.asleep && B.dyn && !B.asleep && spd(B) > 0.25) { A.asleep = false; A.sleepT = 0; }
    if (B.asleep && A.dyn && !A.asleep && spd(A) > 0.25) { B.asleep = false; B.sleepT = 0; }
    A.touch = B.touch = true;
    const key = A.id * 4096 + B.id, prev = W.cache.get(key);
    for (const c of cs) {
      c.isNew = true;
      if (prev) for (const p of prev) if (Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < 0.12) { c.Pn = p.Pn; c.Pt = p.Pt; c.isNew = false; break; }
    }
    cache.set(key, cs); arbs.push({ A, B, cs, mu: Math.sqrt(A.mu * B.mu), rest: Math.max(A.rest, B.rest) });
  }
  W.cache = cache;
  const inv = 1 / dt;
  for (const ar of arbs) {
    const A = ar.A, B = ar.B;
    ar.iM1 = A.asleep ? 0 : A.invM; ar.iI1 = A.asleep ? 0 : A.invI;
    ar.iM2 = B.asleep ? 0 : B.invM; ar.iI2 = B.asleep ? 0 : B.invI;
    for (const c of ar.cs) {
      c.r1x = c.x - A.x; c.r1y = c.y - A.y; c.r2x = c.x - B.x; c.r2y = c.y - B.y;
      const rn1 = c.r1x * c.nx + c.r1y * c.ny, rn2 = c.r2x * c.nx + c.r2y * c.ny;
      const kn = ar.iM1 + ar.iM2 + ar.iI1 * (c.r1x * c.r1x + c.r1y * c.r1y - rn1 * rn1) + ar.iI2 * (c.r2x * c.r2x + c.r2y * c.r2y - rn2 * rn2);
      c.mN = kn > 0 ? 1 / kn : 0;
      c.tx = c.ny; c.ty = -c.nx;
      const rt1 = c.r1x * c.tx + c.r1y * c.ty, rt2 = c.r2x * c.tx + c.r2y * c.ty;
      const kt = ar.iM1 + ar.iM2 + ar.iI1 * (c.r1x * c.r1x + c.r1y * c.r1y - rt1 * rt1) + ar.iI2 * (c.r2x * c.r2x + c.r2y * c.r2y - rt2 * rt2);
      c.mT = kt > 0 ? 1 / kt : 0;
      let bias = Math.min(-0.2 * inv * Math.min(0, c.sep + 0.01), 1.5);
      const dvx = B.vx - B.w * c.r2y - A.vx + A.w * c.r1y, dvy = B.vy + B.w * c.r2x - A.vy - A.w * c.r1x;
      const vn0 = dvx * c.nx + dvy * c.ny;
      if (vn0 < -2) bias = Math.max(bias, -ar.rest * vn0);
      if (c.isNew && vn0 < -1.2 && c === ar.cs[0]) {
        const p = A.present ? A : B.present ? B : null;
        if (p && !p.lost) W.ev.push({ k: 'thunk', v: -vn0, x: c.x, y: c.y, b: p, on: (p === A ? B : A), jack: ar.rest > TUNE.bounce + 0.01 && -vn0 > 2 });
      }
      c.bias = bias;
      applyP(ar, c, c.Pn * c.nx + c.Pt * c.tx, c.Pn * c.ny + c.Pt * c.ty);
    }
  }
  for (let it = 0; it < TUNE.iterations; it++) for (const ar of arbs) {
    const A = ar.A, B = ar.B;
    for (const c of ar.cs) {
      let dvx = B.vx - B.w * c.r2y - A.vx + A.w * c.r1y, dvy = B.vy + B.w * c.r2x - A.vy - A.w * c.r1x;
      const vn = dvx * c.nx + dvy * c.ny;
      let dP = c.mN * (-vn + c.bias); const P0 = c.Pn;
      c.Pn = Math.max(P0 + dP, 0); dP = c.Pn - P0;
      applyP(ar, c, dP * c.nx, dP * c.ny);
      dvx = B.vx - B.w * c.r2y - A.vx + A.w * c.r1y; dvy = B.vy + B.w * c.r2x - A.vy - A.w * c.r1x;
      const vt = dvx * c.tx + dvy * c.ty;
      let dT = c.mT * -vt; const mx = ar.mu * c.Pn, T0 = c.Pt;
      c.Pt = Math.max(-mx, Math.min(mx, T0 + dT)); dT = c.Pt - T0;
      applyP(ar, c, dT * c.tx, dT * c.ty);
    }
  }
  const canSleep = !W.moving;
  for (const b of bodies) {
    if (!b.dyn) { if (b.kin) { b.x += b.vx * dt; b.y += b.vy * dt; } continue; }
    if (b.asleep) continue;
    b.w *= 1 - 0.3 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
    if (canSleep) {
      if (Math.abs(b.vx) < 0.1 && Math.abs(b.vy) < 0.1 && Math.abs(b.w) < 0.1) { b.sleepT += dt; if (b.sleepT > TUNE.sleepT) { b.asleep = true; b.vx = b.vy = b.w = 0; } }
      else b.sleepT = 0;
    }
  }
}

// =====================================================================================
//  The yard: one sleigh under the crane.
// =====================================================================================
function makeWorld(i, seed = 1) {
  const L = LEVELS[i];
  const W = { i, L, name: L.name, seed, rng: mulberry32(seed * 7919 + i * 104729 + 17), t: 0, bodies: [], cache: new Map(), nextId: 1,
    state: 'intro', lives: TUNE.lives, lost: 0, dropped: 0, held: null, queue: [], bag: [], made: 0, reload: TUNE.reload * 0.5,
    hold: 0, top: 99, above: false, moving: true, still: false, hookX: 0, hookVx: 0, offX: -17, offY: 0, vX: 0, vY: 0,
    wind: 0, windTo: 0, wph: 'calm', windT: 6, won: false, wonT: 0, carry: null, ev: [], sleigh: [], deckHW: L.deck, line: L.line };
  W.ground = mkBody(W, { x: SLEIGH_X, y: GROUND_Y + 1, hw: 40, hh: 1, dyn: false, mu: 0.5, ground: true });
  const hw = L.deck;
  W.sleigh = [
    mkBody(W, { x: SLEIGH_X, y: DECK_TOP + 0.55, hw, hh: 0.55, dyn: false, kin: true, mu: TUNE.deckFriction, deck: true }),
    mkBody(W, { x: SLEIGH_X - hw + 0.15, y: DECK_TOP - 0.3, hw: 0.15, hh: 0.3, dyn: false, kin: true, mu: TUNE.deckFriction }),
    mkBody(W, { x: SLEIGH_X + hw - 0.15, y: DECK_TOP - 0.3, hw: 0.15, hh: 0.3, dyn: false, kin: true, mu: TUNE.deckFriction }),
  ];
  for (const b of W.sleigh) { b.bx = b.x; b.by = b.y; }
  W.queue.push(nextPresent(W), nextPresent(W));
  placeSleigh(W);
  swing(W);
  return W;
}
// the next present off the elves' bench: a shape from the shuffled bag, a kind, a wrapping
function nextPresent(W) {
  const L = W.L, r = W.rng;
  if (!W.bag.length) {
    const b = L.bag.split(' ');
    for (let k = b.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [b[k], b[j]] = [b[j], b[k]]; }
    // never the same shape twice in a row across a reshuffle
    if (W.lastShape && b[b.length - 1] === W.lastShape && b.length > 1) [b[0], b[b.length - 1]] = [b[b.length - 1], b[0]];
    W.bag = b;
  }
  const shape = W.bag.pop(); W.lastShape = shape;
  const n = W.made++, roll = r();
  let kind = L.force && L.force[n] ? L.force[n] : roll < (L.foil || 0) ? 'foil' : roll < (L.foil || 0) + (L.jack || 0) ? 'jack' : 'plain';
  if (n === 0) kind = 'plain';
  const [w, h] = SHAPES[shape];
  return { shape, hw: w / 2, hh: h / 2, kind, col: Math.floor(r() * 6), pat: Math.floor(r() * 4), id: n };
}
// the crane: a sine swing either side of the sleigh's middle, starting at the left end
function swing(W) {
  const w = TAU / W.L.period, a = w * W.t - PI / 2;
  W.hookX = SLEIGH_X + TUNE.swingAmp * Math.sin(a);
  W.hookVx = TUNE.swingAmp * w * Math.cos(a);
}
// the sleigh's offset: trotting in, the reindeer stamping (bob), the take-off
function placeSleigh(W) {
  const L = W.L;
  let ox = 0, oy = 0, vx = 0, vy = 0;
  if (W.state === 'intro') {
    const u = sat(W.t / TUNE.intro), k = 1 - u;
    ox = -17 * k * k * k; vx = 17 * 3 * k * k / TUNE.intro;
  }
  if (L.bob && W.state !== 'intro') { const w = TAU / L.bob[1], t = W.t - TUNE.intro; oy = L.bob[0] * Math.sin(w * t); vy = L.bob[0] * w * Math.cos(w * t); }
  if (W.won) {
    // a little crouch, then up and away to the right, faster and faster
    const k = W.wonT, run = Math.max(0, k - 0.35);
    oy = W.wonOY + 0.12 * Math.sin(Math.min(k, 0.35) / 0.35 * PI) - 0.5 * run * run * 2.6;
    ox = 0.5 * run * run * 4.2; vx = run * 4.2; vy = -run * 2.6;
  }
  W.offX = ox; W.offY = oy; W.vX = vx; W.vY = vy;
  for (const b of W.sleigh) { b.x = b.bx + ox; b.y = b.by + oy; b.vx = vx; b.vy = vy; }
  W.moving = W.state === 'intro' || !!L.bob || W.won;
}
const extent = b => b.hw * Math.abs(Math.sin(b.a)) + b.hh * Math.abs(Math.cos(b.a));
const presents = W => W.bodies.filter(b => b.present);
const onBoard = W => W.bodies.filter(b => b.present && !b.lost);
// above the line the elf holds on (no dropping into your own hold), unless the pile has wobbled there a long while
const canDrop = W => W.state === 'play' && !!W.held && (!W.above || W.wobT > 5);

// one fixed step. drop: the drop button went down this step
function stepWorld(W, drop) {
  W.t += DT;
  const L = W.L;
  swing(W);
  if (W.state === 'intro' && W.t >= TUNE.intro) { W.state = 'play'; W.ev.push({ k: 'arrive' }); }
  placeSleigh(W);
  if (W.won) {
    // the load rides along with the sleigh, every present where it was
    W.wonT += DT;
    const s = W.sleigh[0];
    for (const c of W.carry) { const ca = Math.cos(W.tilt), sa = Math.sin(W.tilt); c.b.x = s.x + c.dx * ca - c.dy * sa; c.b.y = s.y + c.dx * sa + c.dy * ca; c.b.a = c.a + W.tilt; }
    W.tilt = -0.18 * sstep(0.3, 1.2, W.wonT);
    if (W.wonT >= TUNE.takeoff && !W.gone) { W.gone = true; W.ev.push({ k: 'gone' }); }
    for (const b of W.bodies) if (b.lost) b.fade += DT;
    return;
  }
  // wind: calm, then the sock turns (a warning), then the gust, then calm again
  if (L.wind && W.state === 'play') {
    W.windT -= DT;
    if (W.windT <= 0) {
      if (W.wph === 'calm') { const s = W.rng() < 0.5 ? -1 : 1; W.windTo = s * L.wind * (0.6 + 0.4 * W.rng()); W.wph = 'warn'; W.windT = TUNE.windWarn; W.ev.push({ k: 'windWarn', to: W.windTo }); }
      else if (W.wph === 'warn') { W.wph = 'gust'; W.windT = 4 + 3 * W.rng(); W.ev.push({ k: 'gust', to: W.windTo }); }
      else { W.wph = 'calm'; W.windTo = 0; W.windT = 3.5 + 3 * W.rng(); W.ev.push({ k: 'calm' }); }
    }
    const want = W.wph === 'gust' ? W.windTo : W.wph === 'calm' ? 0 : W.wind;
    W.wind += clamp(want - W.wind, -TUNE.windRate * DT, TUNE.windRate * DT);
  }
  // the next present comes out to the hook (not while the pile is being held above the line)
  if (W.state === 'play' && !W.held && W.hold <= 0) {
    W.reload -= DT;
    if (W.reload <= 0) { W.held = W.queue.shift(); W.queue.push(nextPresent(W)); W.ev.push({ k: 'hook', p: W.held }); }
  }
  if (drop && canDrop(W) && W.top > HOOK_Y + ROPE + 2 * W.held.hh + 0.6) {
    const h = W.held;
    const b = mkBody(W, { x: W.hookX, y: HOOK_Y + ROPE + h.hh, hw: h.hw, hh: h.hh, mu: h.kind === 'foil' ? TUNE.foilFriction : TUNE.friction,
      rest: h.kind === 'jack' ? TUNE.jackBounce : TUNE.bounce, present: true, kind: h.kind, col: h.col, pat: h.pat, shape: h.shape, pid: h.id });
    b.vx = W.hookVx * TUNE.inherit;
    W.held = null; W.reload = TUNE.reload; W.dropped++;
    W.ev.push({ k: 'drop', b });
  }
  physics(W, DT);
  // the pile: lost presents, the top, whether it is still
  const deckTop = DECK_TOP + W.offY;
  let top = 99, moving = false, any = false;
  for (const b of W.bodies) {
    if (!b.present) continue;
    if (b.lost) { b.fade += DT; continue; }
    if (b.y > deckTop + 0.25 || Math.abs(b.x - SLEIGH_X) > 12) {
      b.lost = true; b.asleep = false;
      if (W.state !== 'play') continue;                // after a fail, the rest just fall
      W.lost++; W.lives--;
      W.ev.push({ k: 'lost', b, x: b.x });
      if (W.lives <= 0) { W.state = 'fail'; W.ev.push({ k: 'fail' }); }
      continue;
    }
    const rel = Math.hypot(b.vx - W.vX, b.vy - W.vY);
    if (rel > TUNE.stillV || Math.abs(b.w) > TUNE.stillV) moving = true;
    if (!b.touch && !b.asleep) continue;             // still falling: not part of the pile yet
    any = true;
    top = Math.min(top, b.y - extent(b));
  }
  W.bodies = W.bodies.filter(b => !(b.lost && b.fade > 2.5));
  W.top = top; W.still = !moving;
  const wasAbove = W.above;
  W.above = W.state === 'play' && any && top < W.line;
  if (W.above && !wasAbove) W.ev.push({ k: 'above' });
  W.wobT = W.above && moving ? (W.wobT || 0) + DT : 0;
  if (W.above) {
    if (moving) { if (W.hold > 0) W.ev.push({ k: 'wobble' }); W.hold = 0; }
    else {
      const was = W.hold; W.hold += DT;
      if (Math.floor(was) !== Math.floor(W.hold)) W.ev.push({ k: 'tick', n: Math.floor(W.hold) });
      if (W.hold >= TUNE.holdTime) win(W);
    }
  } else { if (W.hold > 0 && wasAbove) W.ev.push({ k: 'below' }); W.hold = 0; }
}
function win(W) {
  W.state = 'won'; W.won = true; W.wonT = 0; W.wonOY = W.offY; W.tilt = 0; W.hold = TUNE.holdTime;
  const s = W.sleigh[0];
  W.carry = onBoard(W).map(b => ({ b, dx: b.x - s.x, dy: b.y - s.y, a: b.a }));
  W.loaded = W.carry.length;
  W.ev.push({ k: 'win', stars: starsFor(W.lost) });
}
// stars: three for a sleigh loaded without losing a present, two with one lost, one with two
const starsFor = lost => clamp(3 - lost, 1, 3);
// the top of the pile (or the deck, or the ground) under [x - hw, x + hw]
function surfaceUnder(W, x, hw) {
  let y = Math.abs(x - SLEIGH_X) < W.deckHW + hw * 0.6 ? DECK_TOP + W.offY : GROUND_Y;
  for (const b of W.bodies) {
    if (!b.present || b.lost || (!b.touch && !b.asleep)) continue;
    const ex = b.hw * Math.abs(Math.cos(b.a)) + b.hh * Math.abs(Math.sin(b.a));
    if (b.x + ex < x - hw || b.x - ex > x + hw) continue;
    y = Math.min(y, b.y - extent(b));
  }
  return y;
}
// the path a present dropped now would fall (the swing it keeps, gravity, the wind), as [x, y of its bottom] every dt s
function landingPath(W, dt = 0.05) {
  const h = W.held; if (!h) return [];
  let x = W.hookX, y = HOOK_Y + ROPE + 2 * h.hh, vx = W.hookVx * TUNE.inherit, vy = 0;
  const out = [[x, y]];
  for (let k = 0; k < 80; k++) {
    vy += TUNE.gravity * dt; vx += W.wind * dt; x += vx * dt; y += vy * dt;
    const s = surfaceUnder(W, x, h.hw);
    if (y >= s) { out.push([x, s]); break; }
    out.push([x, y]);
  }
  return out;
}
