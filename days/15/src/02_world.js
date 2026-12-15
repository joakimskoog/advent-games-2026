// =====================================================================================
//  The pond: a big frozen pond in a clearing in the pines, with a little fishing village on
//  its banks. A snowy island in the middle with a Christmas tree and a lantern; red cottages
//  up the far bank; picnic tables and a fire on the right bank; two old men ice fishing on the
//  left; pond hockey goals up on the left; lanterns round the shore; rocks and bushes; a sledding hill
//  on the left bank; a patch of thin dark ice by the fishing holes; a snow lantern on the ice by the picnic;
//  a dog's kennel by the cottages; the places the evening's favours happen.
//  The ice sits a little below the snow; the banks rise from its edge. Round it all, mountains; toward
//  the camera a channel runs out of the pond to a fjord, under a footbridge, past a boat frozen into the ice, to a
//  pressure ridge where its ice meets the half-frozen sea; a lighthouse on the headland.
//  DOM-free (the Node tests load it).
// =====================================================================================
const DISC_R = 32;                           // the walkable top of the plinth
const GLOBE = { cy: 3, r: 400, y0: -2.2 };   // only the snowfall reads this (there is no glass here)
const ICE = { r: 19.5, y: -.14 };
const ISLE = { x: 0, z: 0, r: 3.4 };
const SEA_Y = ICE.y - .05;                   // the open water past the ice
const CHAN = { hw: 3.3, end: 31.75 };        // the channel down the screen to the fjord: half its width, where its ice ends
// where things are, in map coordinates (mx to the right of the screen, my up it); angles round the pond for the banks
const SPOT = { start: [0, -10.5], rink: [-8.8, 8.6], fish: [-10.8, -5.4], kids: [7.6, 3.6], village: -3 * PI / 4, picnic: -PI / 4 + .1,
  thin: [-14.6, -3.9], tot: [6.5, -15], dad: [1, 13.4], finch: [4.2, 9.6], eight: [[3.6, -8.6], [8.2, -8.6]], hill: 3 * PI / 4 + .07 };
const RINK = (() => { const c = toW(...SPOT.rink); return { x: c.x, z: c.z, u: [SQ2, -SQ2], v: [-SQ2, -SQ2], half: 4.7, w: 3 }; })();   // u along the rink (screen right), v across it (screen up)

// the pond's own shore at an angle: round, with a few gentle bays
function pondRad(a) { return ICE.r * (1 + .06 * Math.sin(2 * a + 1) + .04 * Math.sin(3 * a + .4) + .025 * Math.sin(5 * a + 2)); }
// the channel: straight down the screen (along x = z), its walls CHAN.hw either side, its ice ending in a broken edge
function chanRad(a, wider = 0) {
  const da = angNorm(a - PI / 4); if (Math.abs(da) >= PI / 2) return 0;
  const end = CHAN.end + .45 * (vnoise(da * 30 + 3, 1.5, 77) - .5) + .25 * (vnoise(da * 110, 4.5, 78) - .5);
  return Math.min(end, (CHAN.hw + wider) / Math.max(1e-4, Math.abs(Math.sin(da))));
}
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; };
const smin = (a, b, k) => -smax(-a, -b, k);
// the shore's radius at an angle: the pond and the channel (the corners only just rounded, as the banks are)
function iceRad(a) { return smax(pondRad(a), chanRad(a), .4); }
// like iceE, but for how the banks rise: the channel's as gentle as the pond's
function bankE(x, z) {
  const pe = Math.hypot(x, z) / pondRad(Math.atan2(z, x)), s = (x + z) * SQ2; if (s < 8) return pe;
  return smin(pe, 1 + (Math.abs((x - z) * SQ2) - CHAN.hw) / 8, .08);
}
// the sea toward the camera: a bay between the mountains, its shore a few metres past the pond's edge, curving out
// toward the sides; the channel runs into it. s along the channel (down the screen), l across; metres from the
// water (< 0 in it)
function fjordD(x, z) {
  const s = (x + z) * SQ2, l = (x - z) * SQ2, al = Math.abs(l), b = Math.max(0, 24 - s);
  const chan = al - CHAN.hw + b * b;
  const front = s - Math.sqrt(Math.max(0, 36 * 36 - l * l)), coast = 3 + 5 * vnoise(l * .09, 3, 64) + 55 * Math.pow(sstep(18, 58, al), 1.4);
  return smin(chan, coast - front, 2.5);
}
// open water: in the fjord, past the channel's ice
function seaAt(x, z) { return (x + z) * SQ2 > 26 && fjordD(x, z) < 0 && iceE(x, z) >= 1; }
// mountain ridges: folded noise, sharp crests
function ridged(x, z) { let a = 0, w = .55, f = 1; for (let o = 0; o < 4; o++) { const n = 1 - Math.abs(2 * vnoise(x * f, z * f, 50 + o) - 1); a += n * n * w; w *= .42; f *= 2.1; } return a / .9; }
// the land past the pond's woods: it rises into the forest at the edge, foothills, then the mountains; low in front of
// the pond (so it never hides it from the camera); the fjord cut through it down to the sea
function landAt(h, x, z, r) {
  const s = (x + z) * SQ2, l = (x - z) * SQ2, fd = fjordD(x, z);
  const rise = sstep(DISC_R - 5, DISC_R + 3, r), foot = sstep(DISC_R, DISC_R + 16, r), peak = sstep(DISC_R + 5, DISC_R + 42, r);
  let H = rise * 1.3 + foot * 6 * vnoise(x * .07 + 9, z * .07, 61) + peak * (5 + 42 * Math.pow(ridged(x * .02, z * .02), 1.7)) * (1 + .8 * sstep(60, 140, r));
  // (in the columns of the screen the pond is in, and in front of it: low, rolling, down to the shore)
  const w = (1 - sstep(34, 50, Math.abs(l))) * sstep(-12, 0, s);
  if (w > 0) { const front = s - Math.sqrt(Math.max(0, 36 * 36 - l * l)); H = lerp(H, Math.min(H, 1.3 + Math.max(0, front) * .1 + 1.2 * vnoise(x * .12, z * .12, 63)), w); }
  H = Math.min(H, Math.max(0, fd) * lerp(1.5, .45, w));   // the shores: steep under the mountains, gentle in front
  let y = h + H;
  if (r > DISC_R - 2.5 && fd < 1.5) y = lerp(SEA_Y - .45 - Math.min(2.5, Math.max(0, -fd) * .2), y, sstep(-2.5, 1.5, fd));   // its shores slope into the water
  return y;
}
// < 1 on the pond (island included), 1 at the shore
function iceE(x, z) { return Math.hypot(x, z) / iceRad(Math.atan2(z, x)); }
function isleD(x, z) { return Math.hypot(x - ISLE.x, z - ISLE.z) / ISLE.r; }
function onIce(x, z) { return iceE(x, z) < 1 && isleD(x, z) > 1; }
// a point on the bank at angle a, d metres back from the shore
function bankAt(a, d) { const r = iceRad(a) + d; return { x: Math.cos(a) * r, z: Math.sin(a) * r }; }
const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, -(tz - z));   // the heading from (x, z) toward (tx, tz)

function buildWorld() {
  const W = { circles: [], trees: [], rocks: [], bushes: [], lanterns: [], casters: [], flats: [], cottages: [], boats: [], woodpiles: [], tables: [], fishers: [], goals: [], presents: [], snowmen: [] };
  // the sledding hill: a long smooth slope down the left bank to the ice (u: down it, toward the pond; v: across it)
  { const a = SPOT.hill, top = bankAt(a, 7.4), u = [-Math.cos(a), -Math.sin(a)]; W.hill = { x: top.x, z: top.z, u, v: [-u[1], u[0]], L: 7.4, H: 2.5, w: 2.5 }; }
  const rng = new RNG(15);
  const s = toW(...SPOT.start); W.start = { x: s.x, z: s.z, heading: -PI / 4 };   // near the bottom of the screen, facing up it
  const circ = (x, z, r, kind) => W.circles.push({ x, z, r, kind });
  // ---- the village: red fishing cottages along the far bank, facing the pond, with rowboats turned over for the winter
  [[-1.02, 5.6], [-.58, 6.4], [-.12, 5.2], [.34, 6.2], [.8, 5.5]].forEach(([da, d], i) => {
    const a = SPOT.village + da, p = bankAt(a, d), h = faceTo(p.x, p.z, 0, 0), big = i === 2;
    const c = { x: p.x, z: p.z, h, w: big ? 3.2 : 2.6, d: big ? 2.6 : 2.2, H: big ? 2 : 1.7, i };
    W.cottages.push(c); W.flats.push({ x: c.x, z: c.z, r: 3.4 });
    const ux = Math.cos(h), uz = Math.sin(h); for (const o of [-.6, .6]) circ(c.x + ux * o * c.w * .5, c.z + uz * o * c.w * .5, c.d * .55, 'house');
  });
  for (const [da, d] of [[-.8, 2.4], [.57, 2.2]]) { const a = SPOT.village + da, p = bankAt(a, d); W.boats.push({ x: p.x, z: p.z, h: a + PI / 2 + .3 }); circ(p.x, p.z, .8, 'boat'); }
  { const c = W.cottages[3], ux = Math.cos(c.h), uz = Math.sin(c.h); W.woodpiles.push({ x: c.x + ux * (c.w * .5 + .7), z: c.z + uz * (c.w * .5 + .7), h: c.h + PI / 2 }); circ(W.woodpiles[0].x, W.woodpiles[0].z, .5, 'wood'); }
  // ---- the picnic: three tables round a fire on the right bank, and a snowman
  { const p = bankAt(SPOT.picnic, 4.6), out = Math.atan2(p.z, p.x); W.fire = { x: p.x, z: p.z }; W.flats.push({ x: p.x, z: p.z, r: 5.8 }); circ(p.x, p.z, .55, 'fire');
    [[-1.45, 2.8], [0, 2.9], [1.45, 2.7]].forEach(([da, r], i) => { const a = out + da, tx = p.x + Math.cos(a) * r, tz = p.z + Math.sin(a) * r;
      W.tables.push({ x: tx, z: tz, h: a + PI / 2, i }); circ(tx, tz, 1, 'table'); });
    const a = out + PI - .75, sm = { x: p.x + Math.cos(a) * 2.6, z: p.z + Math.sin(a) * 2.6 }; W.snowmen.push(sm); circ(sm.x, sm.z, .42, 'snowman');
  }
  // ---- the fishermen: two holes in the ice, two buckets to sit on, a sled with their things
  for (const [o, h] of [[-1.05, PI / 4 + .55], [1.05, 5 * PI / 4 - .55]]) {   // facing each other across their holes, a little toward you
    const p = toW(SPOT.fish[0] + o, SPOT.fish[1]), fx = Math.sin(h), fz = -Math.cos(h);
    const f = { x: p.x, z: p.z, h, hole: { x: p.x + fx * .62, z: p.z + fz * .62 } }; W.fishers.push(f); circ(p.x, p.z, .42, 'fisher'); circ(f.hole.x, f.hole.z, .22, 'hole');
  }
  { const sl = toW(SPOT.fish[0], SPOT.fish[1] + .9); W.sled = { x: sl.x, z: sl.z, h: PI / 4 + .2 }; circ(sl.x, sl.z, .4, 'sled'); }
  // ---- thin ice by the old fishing holes (dark, it creaks); the snow lantern on the ice by the picnic; the figure-eight rings
  { const p = toW(...SPOT.thin); W.thin = { x: p.x, z: p.z, r: 2.1 }; }
  { const a = SPOT.picnic + .3, r = iceRad(a) * .74; W.wish = { x: Math.cos(a) * r, z: Math.sin(a) * r }; circ(W.wish.x, W.wish.z, .42, 'snowlant'); }
  W.eight = { r: 2.2, c: SPOT.eight.map(m => toW(...m)) };
  // ---- the dog's kennel, by the cottage left of the big one
  { const c = W.cottages[1], ux = Math.cos(c.h), uz = Math.sin(c.h), fx = Math.sin(c.h), fz = -Math.cos(c.h), x = c.x - ux * (c.w * .5 + 1.1) + fx * .4, z = c.z - uz * (c.w * .5 + 1.1) + fz * .4;
    W.kennel = { x, z, h: c.h + .35 }; circ(x, z, .5, 'kennel'); W.dogHome = { x: x + Math.sin(c.h + .35) * 1.05, z: z - Math.cos(c.h + .35) * 1.05 }; }
  // ---- pond hockey: two little goals facing each other
  for (const sgn of [-1, 1]) { const R = RINK, x = R.x + R.u[0] * R.half * sgn, z = R.z + R.u[1] * R.half * sgn, h = faceTo(x, z, R.x, R.z);
    const g = { x, z, h, sgn }; W.goals.push(g); const bx = -Math.sin(h), bz = Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
    circ(x + bx * .32, z + bz * .32, .3, 'goal'); for (const o of [-.62, .62]) circ(x + rx * o, z + rz * o, .07, 'goal'); }
  // ---- the island: a Christmas tree, presents under it, a lantern
  W.xmas = { x: ISLE.x + .1, z: ISLE.z - .15, h: 7.8 }; circ(W.xmas.x, W.xmas.z, 1.5, 'xmas');
  for (const [a, r, s, c] of [[.6, 1.95, .4, 0], [1.05, 2.05, .3, 1], [.15, 2.05, .34, 2], [1.5, 1.85, .26, 3], [.85, 2.45, .22, 1]]) { const x = W.xmas.x + Math.cos(a) * r, z = W.xmas.z + Math.sin(a) * r; W.presents.push({ x, z, s, c, rot: a * 2 }); }
  { const a = PI * .5 + .9, x = ISLE.x + Math.cos(a) * 2.6, z = ISLE.z + Math.sin(a) * 2.6; W.lanterns.push({ x, z }); }
  // ---- lanterns round the shore, kept clear of the village and the picnic
  for (let k = 0; k < 14; k++) {
    const a = PI * .25 + k / 14 * TAU + .1, p = bankAt(a, 1.3);
    if (iceRad(a) > pondRad(a) + .2) continue;   // (not in the channel)
    if (W.circles.some(c => Math.hypot(p.x - c.x, p.z - c.z) < c.r + 1.2) || onHill(W, p.x, p.z, 1.2)) continue;
    W.lanterns.push(p);
  }
  // and a pair either side of the channel's mouth, like a harbour's
  for (const sg of [-1, 1]) { const s = pondRad(PI / 4) + 1.4, l = sg * (CHAN.hw + 1.5); W.lanterns.push({ x: (s + l) * SQ2, z: (s - l) * SQ2 }); }
  for (const l of W.lanterns) { l.y = groundAt(W, l.x, l.z); circ(l.x, l.z, .13, 'lantern'); }
  // ---- down the channel (s along it, l across): a little arched footbridge over it near the pond, an old fishing boat
  // frozen in near its end, and past the boat a pressure ridge, the ice heaped up in slabs where it meets the sea (this
  // is where you stop); on the headland past it, a lighthouse. (Their own RNG, so the woods stay where they were.)
  { const at = (s, l) => ({ x: (s + l) * SQ2, z: (s - l) * SQ2 }), r2 = new RNG(1515);
    { const s = 24.6, L = 6.6, a = at(s, -L), b = at(s, L), y0 = Math.max(groundAt(W, a.x, a.z), groundAt(W, b.x, b.z)) - .05;
      W.bridge = { ...at(s, 0), s, L, w: 1.3, y0, rise: 2.1, h: -PI / 4 };
      for (const sg of [-1, 1]) for (let l = CHAN.hw + .85; l < L + .4; l += .55) { const p = at(s, sg * l); circ(p.x, p.z, .68, 'bridge'); } }
    W.slabs = [];
    const slab = (s, l, w, d, tilt, y) => { const p = at(s, l); W.slabs.push({ x: p.x, z: p.z, y, w, d, th: .1 + r2.next() * .1, tilt, yaw: r2.next() * TAU, roll: (r2.next() - .5) * .5, snow: r2.next() < .55, seed: r2.next() * 1000 | 0 }); };
    for (let k = 0; k < 36; k++) {
      const s = 29.4 + r2.next() * 2.4, l = (r2.next() * 2 - 1) * (CHAN.hw + .6), mid = 1 - Math.min(1, Math.abs(s - 30.5) / 1.4) * (.4 + .6 * sstep(CHAN.hw - 1, CHAN.hw + .6, Math.abs(l)));
      const w = .55 + r2.next() * (.4 + .8 * mid), tilt = .3 + r2.next() * (.4 + .7 * mid);
      slab(s, l, w, .4 + r2.next() * .55, tilt, ICE.y - .06 + Math.sin(tilt) * w * .32 + mid * .25 * r2.next());
    }
    for (let l = -CHAN.hw - .2; l <= CHAN.hw + .21; l += (CHAN.hw + .2) / 4) { const p = at(30.25, l); circ(p.x, p.z, .78, 'ridge'); }
    // the boat: a double-ender, listing, jammed against the ridge
    { const c = at(28.2, -1.45), dir = [Math.cos(.7) * SQ2 + Math.sin(.7) * SQ2, Math.cos(.7) * SQ2 - Math.sin(.7) * SQ2];
      W.wreck = { x: c.x, z: c.z, y: ICE.y - .16, h: Math.atan2(-dir[0], dir[1]), pitch: .06, roll: -.24 };
      for (const o of [-1.15, 0, 1.15]) circ(c.x + dir[0] * o, c.z + dir[1] * o, .72, 'wreck');
      for (let k = 0; k < 9; k++) {   // (broken ice round its hull)
        const a = k / 9 * TAU + r2.next() * .4, ox = Math.cos(a) * .95, oz = Math.sin(a) * 2.05, ch = Math.cos(W.wreck.h), sh = Math.sin(W.wreck.h), p = { x: c.x + ch * ox - sh * oz, z: c.z + sh * ox + ch * oz };
        W.slabs.push({ x: p.x, z: p.z, y: ICE.y - .02, w: .35 + r2.next() * .35, d: .3 + r2.next() * .25, th: .08, tilt: .15 + r2.next() * .4, yaw: r2.next() * TAU, roll: 0, snow: r2.next() < .5, seed: r2.next() * 1000 | 0 }); } }
    { const p = at(38.6, 6.6); W.lighthouse = { x: p.x, z: p.z, y: groundAt(W, p.x, p.z), h: faceTo(p.x, p.z, 0, 0) }; }
  }
  // ---- pines round the bank, kept off the ice and away from everything; small ones near the camera
  const addTree = (x, z, h) => { const t = { x, z, h, r: h * .21, seed: rng.next() * 1000 | 0, y: groundAt(W, x, z) }; W.trees.push(t); circ(x, z, Math.max(.25, h * .07), 'tree'); return t; };
  const clearOf = (x, z, r) => {
    if (bankE(x, z) < 1.1 + (r + .6) / ICE.r) return false;
    for (const c of W.circles) if (Math.hypot(x - c.x, z - c.z) < c.r + r + (c.kind === 'tree' ? .35 : 1.1)) return false;
    for (const f of W.flats) if (Math.hypot(x - f.x, z - f.z) < f.r * .75) return false;
    if (onHill(W, x, z, r + 1)) return false;
    return Math.hypot(x, z) < DISC_R - .8;
  };
  for (let tries = 0; tries < 4000 && W.trees.length < 105; tries++) {
    const a = rng.next() * TAU, r = lerp(ICE.r + 2, DISC_R - .9, Math.sqrt(rng.next())), x = Math.cos(a) * r, z = Math.sin(a) * r;
    const my = toM(x, z).my, low = my < -14;
    if (low && rng.next() < .6) continue;
    const h = low ? 1.5 + rng.next() * 1.1 : 2.6 + rng.next() * 2.6 + (r > DISC_R - 5 ? 1.2 : 0);
    if (!clearOf(x, z, h * .2)) continue;
    addTree(x, z, h);
  }
  // rocks and round bushes on the banks
  for (let tries = 0; tries < 600 && W.rocks.length < 18; tries++) {
    const a = rng.next() * TAU, r = lerp(ICE.r + .6, DISC_R - 1, rng.next()), x = Math.cos(a) * r, z = Math.sin(a) * r, sz = .25 + rng.next() * .4;
    if (bankE(x, z) < 1.04) continue;
    if (W.circles.some(c => Math.hypot(x - c.x, z - c.z) < c.r + sz + (c.kind === 'tree' ? .2 : .9))) continue;
    if (W.flats.some(f => Math.hypot(x - f.x, z - f.z) < f.r * .8) || onHill(W, x, z, 1)) continue;
    W.rocks.push({ x, z, s: sz, rot: rng.next() * TAU, y: groundAt(W, x, z) }); circ(x, z, sz * .85, 'rock');
  }
  for (let tries = 0; tries < 600 && W.bushes.length < 22; tries++) {
    const a = rng.next() * TAU, r = lerp(ICE.r + 1.2, DISC_R - 1, rng.next()), x = Math.cos(a) * r, z = Math.sin(a) * r, sz = .35 + rng.next() * .3;
    if (!clearOf(x, z, sz)) continue;
    W.bushes.push({ x, z, s: sz, y: groundAt(W, x, z) }); circ(x, z, sz * .8, 'bush');
  }
  // heights for the things placed before the ground was settled
  // ---- the woods go on past the edge, and up the lower slopes of the mountains (no colliders: you can't get there)
  W.farTrees = [];
  const gAt = (x, z) => groundAt(W, x, z);
  for (let tries = 0; tries < 12000 && W.farTrees.length < 320; tries++) {
    const a = rng.next() * TAU, r = DISC_R + .2 + Math.pow(rng.next(), 1.7) * 80, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (vnoise(x * .07, z * .07, 71) < (r < DISC_R + 7 ? .4 : .5) || fjordD(x, z) < 1.5) continue;   // in stands
    if (Math.hypot(x - W.lighthouse.x, z - W.lighthouse.z) < 3.4) continue;
    const y = gAt(x, z); if (y < SEA_Y + .3 || y > 12 + vnoise(x * .1, z * .1, 72) * 6) continue;
    if (Math.abs(gAt(x + .6, z) - y) + Math.abs(gAt(x, z + .6) - y) > .65) continue;   // not on the steeps
    const s = (x + z) * SQ2, l = (x - z) * SQ2, front = s - Math.sqrt(Math.max(0, 38 * 38 - l * l));
    let h = 2.4 + rng.next() * 3.2;
    if (s > 0 && front < 14) { if (front < 3) continue; h = Math.min(h, 1 + front * .2); }   // small in front of the pond
    if (W.farTrees.some(t => Math.hypot(t.x - x, t.z - z) < (t.h + h) * .14)) continue;
    W.farTrees.push({ x, z, y, h, seed: rng.next() * 1000 | 0 });
  }
  // ---- broken floes in the fjord, crowded at the ice's edge, thinning out toward the sea
  W.floes = [];
  for (let tries = 0; tries < 800 && W.floes.length < 34; tries++) {
    const s = 31.8 + Math.pow(rng.next(), 1.6) * 16, l = (rng.next() * 2 - 1) * (CHAN.hw + (s - 31.8) * 1.3), x = (s + l) * SQ2, z = (s - l) * SQ2, rad = .45 + rng.next() * (1 - (s - 31.8) / 22) * 1.1;
    if (!seaAt(x, z) || fjordD(x, z) > -rad * .6 || iceE(x, z) < 1 + (rad + .3) / 30) continue;
    if (W.floes.some(f => Math.hypot(f.x - x, f.z - z) < (f.r + rad) * .85)) continue;
    W.floes.push({ x, z, r: rad, rot: rng.next() * TAU, seed: rng.next() * 1000 | 0, tx: (rng.next() - .5) * .14, tz: (rng.next() - .5) * .14 });
  }
  for (const o of [...W.cottages, ...W.boats, ...W.woodpiles, ...W.tables, ...W.snowmen, ...W.presents, W.fire, W.xmas, W.kennel]) o.y = groundAt(W, o.x, o.z);
  // ---- where the birds feed: crumbs round the picnic, under the Christmas tree, by the fishermen, by the woodpile
  W.birdSpots = [];
  const spot = (x, z, grp) => W.birdSpots.push({ x, z, grp });
  for (const t of W.tables) for (let k = 0; k < 4; k++) { const a = rng.next() * TAU, r = 1.4 + rng.next() * .9; spot(t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, 'picnic'); }
  for (let k = 0; k < 7; k++) { const a = PI * .05 + k * .4, r = 2.35 + rng.next() * .6; spot(ISLE.x + Math.cos(a) * r, ISLE.z + Math.sin(a) * r, 'isle'); }
  for (let k = 0; k < 6; k++) { const p = toW(SPOT.fish[0] + (rng.next() - .5) * 4, SPOT.fish[1] + 1.5 + rng.next() * 1.6); spot(p.x, p.z, 'fish'); }
  { const w = W.woodpiles[0]; for (let k = 0; k < 5; k++) { const a = rng.next() * TAU; spot(w.x + Math.cos(a) * 1.5, w.z + Math.sin(a) * 1.5, 'village'); } }
  W.birdSpots = W.birdSpots.filter(b => !blockedAt(W, b.x, b.z, .2) && Math.hypot(b.x, b.z) < DISC_R - 1.5);
  // ---- shadow casters for the baked moonlight: horizontal slices (discs and boxes) at a height
  const K = W.casters, disc = (x, z, y, r) => K.push({ d: [x, z, r], y });
  const rect = (x, z, h, w, d, y) => { const c = Math.cos(h), s = Math.sin(h), P = (u, v) => [x + c * u - s * v, z + s * u + c * v]; K.push({ p: [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)], y }); };
  for (const t of W.trees) { const n = 12; for (let k = 0; k <= n; k++) { const f = k / n; disc(t.x, t.z, t.y + t.h * (.18 + .82 * f), t.r * (1 - f * .92) * 1.05); } disc(t.x, t.z, t.y + .3, .14); }
  { const t = W.xmas; for (let k = 0; k <= 16; k++) { const f = k / 16; disc(t.x, t.z, t.y + t.h * (.1 + .85 * f), t.h * .3 * (1 - f * .9)); } }
  for (const r of W.rocks) for (let y = .05; y < r.s; y += .12) disc(r.x, r.z, r.y + y, r.s * (1 - y / r.s * .5));
  for (const b of W.bushes) for (let y = .05; y < b.s * 1.4; y += .12) disc(b.x, b.z, b.y + y, b.s * Math.sqrt(Math.max(0, 1 - Math.pow((y - b.s * .6) / (b.s * .9), 2))));
  for (const l of W.lanterns) for (let y = .1; y < 1.05; y += .25) disc(l.x, l.z, l.y + y, y > .7 ? .13 : .05);
  for (const c of W.cottages) { for (let y = .1; y < c.H; y += .3) rect(c.x, c.z, c.h, c.w, c.d, c.y + y); for (let k = 0; k < 5; k++) rect(c.x, c.z, c.h, c.w + .3, (c.d + .4) * (1 - k / 5), c.y + c.H + k * .2); }
  for (const t of W.tables) { rect(t.x, t.z, t.h, 1.8, .8, t.y + .72); rect(t.x, t.z, t.h, 1.8, 1.6, t.y + .42); }
  for (const b of W.boats) for (let y = .05; y < .45; y += .12) rect(b.x, b.z, b.h, .9 * (1 - y), 2.6 * (1 - y * .6), b.y + y);
  for (const s of W.snowmen) for (const [y, r] of [[.25, .38], [.7, .28], [1.05, .2]]) disc(s.x, s.z, s.y + y, r);
  for (const [y, r] of [[.1, .4], [.3, .3], [.5, .18]]) disc(W.wish.x, W.wish.z, ICE.y + y, r);
  { const k = W.kennel; for (let y = .1; y < .7; y += .2) rect(k.x, k.z, k.h, .8, .9, k.y + y); }
  { const B = W.bridge, c = Math.cos(B.h), s = Math.sin(B.h);   // the deck, and its rails
    for (let l = -B.L + .25; l < B.L; l += .5) { const y = B.y0 + B.rise * (1 - (l / B.L) ** 2); rect(B.x + c * l, B.z + s * l, B.h, .55, B.w, y); rect(B.x + c * l, B.z + s * l, B.h, .55, B.w + .1, y + .72); } }
  for (const o of W.slabs) disc(o.x, o.z, o.y + Math.sin(o.tilt) * o.w * .4, Math.max(o.w, o.d) * .42);
  { const o = W.wreck; for (let y = .1; y < .5; y += .12) rect(o.x, o.z, o.h, 1.25 * (1 - y * .4), 3.6 * (1 - y * .3), o.y + .3 + y); rect(o.x, o.z, o.h, .8, .9, o.y + 1.2); }
  { const o = W.lighthouse; for (let y = .4; y < 5.6; y += .3) disc(o.x, o.z, o.y + y, .8 - y * .055); }
  return W;
}
// ---- queries
// the snow's surface: gentle bumps, the banks rising from the ice, the island's mound, flat yards; past the edge, the land
function groundAt(W, x, z) {
  const e = bankE(x, z), di = isleD(x, z);
  let h = (vnoise(x * .16 + 40, z * .16 + 40, 7) - .5) * .5 + (vnoise(x * .45, z * .45, 9) - .5) * .14 + .12;
  if (W && W.flats) for (const f of W.flats) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r) h = lerp(.1, h, sstep(f.r * .55, f.r, d)); }
  h = lerp(ICE.y - .08, h, sstep(.97, 1.13, e));   // the bank meets the ice just past its edge
  if (W && W.hill) h += hillAt(W.hill, x, z);
  h = lerp(ICE.y - .08, h, sstep(.97, 1.13, e));   // (again: the hill runs right down to the ice)
  if (di < 1.4) h = Math.max(h, ICE.y - .1 + .7 * (1 - sstep(0, 1.15, di)));   // the island: a low dome of snow
  const r = Math.hypot(x, z);
  return r > DISC_R - 5 ? landAt(h, x, z, r) : h;
}
// the sledding hill's height over the bank: a rounded top, a long even slope down to the shore
function hillAt(H, x, z) {
  const dx = x - H.x, dz = z - H.z, s = dx * H.u[0] + dz * H.u[1], l = dx * H.v[0] + dz * H.v[1];
  if (s < -3.2 || s > H.L + .5 || Math.abs(l) > H.w * 1.5) return 0;
  const prof = s < 0 ? 1 - sstep(0, 3, -s) : 1 - sstep(-.6, H.L, s);
  return H.H * prof * (1 - sstep(H.w * .55, H.w * 1.45, Math.abs(l)));
}
function onHill(W, x, z, pad = 0) { const H = W.hill; if (!H) return false; const dx = x - H.x, dz = z - H.z, s = dx * H.u[0] + dz * H.u[1], l = dx * H.v[0] + dz * H.v[1]; return s > -3.4 - pad && s < H.L + pad && Math.abs(l) < H.w * 1.4 + pad; }
function heightAt(W, x, z) { return onIce(x, z) ? ICE.y : groundAt(W, x, z); }   // where the blades stand
function surfaceAt(W, x, z) { return onIce(x, z) ? 'ice' : 'snow'; }
// push a circle at (x, z) out of every collider; returns the corrected position and the last contact normal
function collide(W, x, z, r) {
  let nx = 0, nz = 0, hit = false;
  for (let it = 0; it < 3; it++) {
    let moved = false;
    for (const c of W.circles) {
      const dx = x - c.x, dz = z - c.z, m = c.r + r; if (dx > m || dx < -m || dz > m || dz < -m) continue;
      const d = Math.hypot(dx, dz);
      if (d < m && d > 1e-6) { x = c.x + dx / d * m; z = c.z + dz / d * m; nx = dx / d; nz = dz / d; moved = hit = true; }
    }
    const R = Math.hypot(x, z), lim = DISC_R - .7;
    if (R > lim) { x *= lim / R; z *= lim / R; nx = -x / lim; nz = -z / lim; moved = hit = true; }
    if (!moved) break;
  }
  return { x, z, nx, nz, hit };
}
function blockedAt(W, x, z, r) { const c = collide(W, x, z, r); return Math.hypot(c.x - x, c.z - z) > .02; }
