// =====================================================================================
//  The rules, DOM-free (the tests load this file in Node): the forest, the cabin, the night's clock and
//  weather, walking and bumping, gathering, chopping, the stove and the wood box, warmth and collapsing,
//  tap-to-walk paths, and the players that keep the balance honest.
//
//  The night runs TUNE.night seconds, 15:00 to 08:30. The stove burns fuel all the time (faster as the night
//  gets colder); when it runs dry the night is lost. Outside you get colder (faster far from the cabin, in a
//  gust, much faster in a snowstorm); inside by a burning stove you warm up. At zero warmth you collapse: you
//  lose what you carry, wake by the stove, the fire burns lower, and one of three chances is gone.
//  Everything that the presentation needs to hear about goes into S.ev as { k, ... } events.
// =====================================================================================
const TUNE = {
  night: 360, h0: 15, h1: 32.5,
  speed: 58, cap: 8,                                 // px/s; the sled holds 8 units (a branch is 1, a log 2)
  carrySlow: 0.03, carryDeep: 0.035,                 // slower per unit on the sled: a little on a trail, more in deep snow
  deepSlow: 0.4, deep: [58, 150],                    // fresh deep snow slows you by up to 40%; it gets deep this far out
  pack: 0.05, snowCalm: 1 / 80, snowStorm: 0.22,     // packed per px walked; trails fill back in slowly, and fast in a storm
  chopT: [0, 1.8, 3.2, 4.6], branchFuel: 5, logFuel: 20,   // seconds to fell a tree of 1, 2 or 3 logs
  fuel0: 70, fuelMax: 100, burn: [1.35, 1.9], box: 8, feedGap: 0.18,
  drain: 0.85, drainPerPx: 1 / 100, nearR: 46, gustMul: 1.7, stormMul: 5, heat: 16, heatCold: 3,
  gustEvery: [13, 24], gustLen: 4.5, gustFrom: 28,
  storms: [[95, 16], [185, 18], [296, 40]], stormWarn: 9, greatBurn: 1.2, buyReserve: 70,   // the last is the great storm (bots keep buyReserve fuel when building)
  fire: { life: 70, r: 26, heat: 9, minHome: 60, gap: 30 },   // a fire pit in the forest: a log's worth, a warm spot for a while
  rings: [6, 8, 13],                       // dead trees near (1 log each), middle (2), deep (3)
  chances: 3, blackout: 3, collapseFuel: 12,
  branchEvery: 6, branchMax: 42,
  lantern: 58, lanternStorm: 0.62,
};
// the watches of the night: each one starts a checkpoint (a lost night can be retried from the watch it was lost in)
const WATCHES = [{ h: 15, name: 'Dusk' }, { h: 19, name: 'Evening' }, { h: 23, name: 'Midnight' }, { h: 27, name: 'Small hours' }];
// the workbench: three things to make better, once each (prices in logs, from the wood box, then the sled);
// k is what it multiplies once built: the time to chop, the stove's burning, the cold's bite
const UPG = [
  { id: 'axe', name: 'Steel axe', cost: 3, k: 0.6, text: 'Chop 40% faster.' },
  { id: 'stove', name: 'Tiled stove', cost: 3, k: 0.75, text: 'Burns 25% slower.' },
  { id: 'warm', name: 'Winter clothes', cost: 3, k: 0.65, text: 'Cold bites 35% less.' },
];
const UPG_MAX = 1;
const upLv = (S0, id) => (S0.up && S0.up[id]) || 0;
const upK = (S0, id) => upLv(S0, id) ? UPG.find(u => u.id === id).k : 1;
// the upgrade, if it is still to build (else null)
function nextUp(S0, id) { const u = UPG.find(q => q.id === id), l = upLv(S0, id); return u && l < UPG_MAX ? { id, l, cost: u.cost, name: u.name, text: u.text } : null; }
const capOf = () => TUNE.cap;
const boxCap = () => TUNE.box;
const chopOf = (S0, t) => TUNE.chopT[t.size] * upK(S0, 'axe');
const warnLead = () => TUNE.stormWarn;
const deepK = () => [TUNE.deepSlow, TUNE.carryDeep];
const tOfH = h => (h - TUNE.h0) / (TUNE.h1 - TUNE.h0) * TUNE.night;
const clockH = t => TUNE.h0 + t / TUNE.night * (TUNE.h1 - TUNE.h0);
const watchOf = t => { let w = 0; for (let i = 0; i < WATCHES.length; i++) if (t >= tOfH(WATCHES[i].h) - 1e-6) w = i; return w; };
// the outside temperature (degrees C): -9 at 15:00, the coldest -23 around 05:00, -17 at sunrise
const tempAt = h => h < 29 ? lerp(-9, -23, sstep(15, 29, h)) : lerp(-23, -17, sstep(29, 32.5, h));
const coldK = h => sat((-tempAt(h) - 9) / 14);

// ---- the world, in game px: a square of forest with the cabin in the middle, its door facing south
const WORLD = 720, CX = 360, CY = 360;
const CAB = { x0: 308, y0: 322, x1: 412, y1: 396, side: 6, north: 14, south: 6, door0: 350, door1: 370 };
const WALLS = [
  [CAB.x0, CAB.y0, CAB.x1, CAB.y0 + CAB.north],
  [CAB.x0, CAB.y0, CAB.x0 + CAB.side, CAB.y1],
  [CAB.x1 - CAB.side, CAB.y0, CAB.x1, CAB.y1],
  [CAB.x0, CAB.y1 - CAB.south, CAB.door0, CAB.y1],
  [CAB.door1, CAB.y1 - CAB.south, CAB.x1, CAB.y1],
];
// furniture: the stove against the north wall, the wood box beside it, the bed, the table
const STOVE = { x: 360, y: 342, x0: 352, y0: 336, x1: 368, y1: 347, fx: 360, fy: 354 };
const WOODBOX = { x0: 373, y0: 337, x1: 391, y1: 347 };
const BED = { x0: 314, y0: 336, x1: 331, y1: 364 };
const TABLE = { x0: 389, y0: 364, x1: 405, y1: 376 };
const BENCH = { x0: 315, y0: 375, x1: 336, y1: 385 };
const FURN = [[STOVE.x0, STOVE.y0, STOVE.x1, STOVE.y1], [WOODBOX.x0, WOODBOX.y0, WOODBOX.x1, WOODBOX.y1], [BED.x0, BED.y0, BED.x1, BED.y1], [TABLE.x0, TABLE.y0, TABLE.x1, TABLE.y1], [BENCH.x0, BENCH.y0, BENCH.x1, BENCH.y1]];
const BLOCKS = WALLS.concat(FURN);
const PR = 4;                     // the player's radius
const DOOR = { x: CX, y: CAB.y1 + 10 };
const WAKE = { x: CX - 8, y: 366 };
const inside = (x, y) => x > CAB.x0 + CAB.side - 2 && x < CAB.x1 - CAB.side + 2 && y > CAB.y0 + CAB.north - 2 && y < CAB.y1 + 1;
const atStove = (x, y) => inside(x, y) && Math.hypot(x - STOVE.fx, (y - STOVE.fy) * 1.3) < 20;
const distHome = (x, y) => Math.hypot(x - CX, y - CY);

// seeded random numbers kept in the state (so a checkpoint replays the same weather)
function rnd(S) { S.rs = S.rs + 0x6D2B79F5 | 0; let t = Math.imul(S.rs ^ S.rs >>> 15, 1 | S.rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const rr = (S, a, b) => a + (b - a) * rnd(S);

// ---- the forest: dead trees in three loose rings (the near ones go first, so later trips go deeper and colder),
// living pines everywhere else, thicker toward the edge, a clear yard round the cabin and a path south of the door
const W = { seed: 0, pines: [], grid: null, trees0: [], branches0: [], snow0: null };
const nearCabin = (x, y, m) => x > CAB.x0 - m && x < CAB.x1 + m && y > CAB.y0 - m - 10 && y < CAB.y1 + m;
// ---- the snow's depth, on a grid of 6 px cells: 0 is trodden flat, 1 is fresh deep snow. The yard and the path are
// trodden; out in the forest it's deep. Your steps pack it into trails; it snows them full again, slowly, and in a
// storm fast. The depth where nobody has walked is W.snow0; the night's depth is S.snow.
const SN = 6, SNN = WORLD / SN;
const snowI = (x, y) => clamp(Math.floor(y / SN), 0, SNN - 1) * SNN + clamp(Math.floor(x / SN), 0, SNN - 1);
const depthAt = (S0, x, y) => S0.snow ? S0.snow[snowI(x, y)] : 0;
function snowBase(seed) {
  const a = new Float32Array(SNN * SNN), ph = seed * 1.7;
  for (let j = 0; j < SNN; j++) for (let i = 0; i < SNN; i++) {
    const x = i * SN + SN / 2, y = j * SN + SN / 2;
    let d = sstep(TUNE.deep[0], TUNE.deep[1], distHome(x, y)) * (0.92 + 0.08 * Math.sin(x * 0.021 + y * 0.013 + ph + Math.sin(y * 0.017 - x * 0.007 + ph) * 2.5));
    if (Math.abs(x - CX) < 13 && y > CAB.y1 && y < CAB.y1 + 64) d *= 0.15;     // the path south from the door
    if (nearCabin(x, y, 2)) d = 0;
    a[j * SNN + i] = d;
  }
  return a;
}
// how fast you walk here, with w units on the sled
const speedAt = (S0, x, y, w = weight(S0)) => { const d = depthAt(S0, x, y), k = deepK(S0); return TUNE.speed * (1 - k[0] * d) * (1 - w * (TUNE.carrySlow + k[1] * d)); };
const treeR = t => [3, 3, 3.5, 4.5][t.size];
function genWorld(seed = 21) {
  const r = mulberry32(seed * 7919 + 13), R = (a, b) => a + (b - a) * r();
  W.seed = seed; W.pines = []; W.trees0 = []; W.branches0 = []; W.snow0 = snowBase(seed);
  const trees = W.trees0;
  // dead trees in three rings: small snags near home (1 log), bigger ones farther out (2), old giants deep in (3)
  const ring = (n, r0, r1, a0, size) => {
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 40; k++) {
        const a = a0 + (i / n) * TAU + R(-0.22, 0.22), d = R(r0, r1), x = CX + Math.cos(a) * d, y = CY + Math.sin(a) * d * 0.95;
        if (nearCabin(x, y, 22) || x < 30 || y < 30 || x > WORLD - 30 || y > WORLD - 30) continue;
        if (trees.some(t => Math.hypot(t.x - x, t.y - y) < 26)) continue;
        if (Math.abs(x - CX) < 16 && y > CAB.y1 && y < CAB.y1 + 70) continue;
        trees.push({ x: Math.round(x), y: Math.round(y), s: 0, chop: 0, v: Math.floor(R(0, 3)), size }); break;
      }
    }
  };
  ring(TUNE.rings[0], 98, 128, 0.4, 1); ring(TUNE.rings[1], 165, 215, 0.1, 2); ring(TUNE.rings[2], 240, 305, 0.5, 3);
  for (let k = 0; k < 9000 && W.pines.length < 430; k++) {
    const x = R(8, WORLD - 8), y = R(8, WORLD - 8), dc = Math.hypot(x - CX, y - CY);
    if (dc < 84 || nearCabin(x, y, 34)) continue;
    if (Math.abs(x - CX) < 22 && y > CAB.y1 && y < CAB.y1 + 90) continue;
    if (trees.some(t => Math.hypot(t.x - x, t.y - y) < 20)) continue;
    const minD = dc > 330 ? 15 : dc > 250 ? 22 : 30;
    if (W.pines.some(q => Math.hypot(q.x - x, q.y - y) < minD)) continue;
    W.pines.push({ x: Math.round(x), y: Math.round(y), v: Math.floor(R(0, 3)), k: R(0.85, 1.15) });
  }
  // a bucket grid of the pines (32 px) for bumping
  W.grid = new Map();
  for (const p of W.pines) { const key = (p.x >> 5) + ',' + (p.y >> 5); if (!W.grid.has(key)) W.grid.set(key, []); W.grid.get(key).push(p); }
  const S0 = { rs: seed * 31 + 7, trees: trees.map(t => ({ ...t })) };
  for (let i = 0; i < 26; i++) { const b = branchSpot(S0, true); if (b) W.branches0.push(b); }
  NAV.dirty = true;
  return W;
}
function nearPines(x, y, fn) {
  const gx = x >> 5, gy = y >> 5;
  for (let j = gy - 1; j <= gy + 1; j++) for (let i = gx - 1; i <= gx + 1; i++) { const b = W.grid.get(i + ',' + j); if (b) for (const p of b) fn(p); }
}
function blockedAt(S, x, y, rad) {
  if (x < 12 || y < 12 || x > WORLD - 12 || y > WORLD - 12) return true;
  for (const b of BLOCKS) if (x > b[0] - rad && x < b[2] + rad && y > b[1] - rad && y < b[3] + rad) return true;
  for (const t of S.trees) if (!t.s && Math.abs(t.x - x) < rad + treeR(t) + 0.5 && Math.abs(t.y - y) < rad + treeR(t) + 0.5) return true;
  let hit = false; nearPines(x, y, p => { if (Math.abs(p.x - x) < rad + 3 && Math.abs(p.y - y) < rad + 3) hit = true; });
  return hit;
}
// a fallen branch: somewhere in the forest 64 to 300 px out, not in a tree or the cabin (new ones fall deep in the forest)
function branchSpot(S, initial) {
  for (let k = 0; k < 30; k++) {
    const a = rnd(S) * TAU, d = initial ? (rnd(S) < 0.45 ? rr(S, 64, 150) : rr(S, 150, 300)) : rr(S, 150, 310);
    const x = Math.round(CX + Math.cos(a) * d), y = Math.round(CY + Math.sin(a) * d);
    if (nearCabin(x, y, 8) || blockedAt(S, x, y, 6)) continue;
    return { x, y, a: Math.floor(rnd(S) * 4) };
  }
  return null;
}

// ---- the state of a night
const S = {};
function newNight(seed = 21) {
  if (W.seed !== seed || !W.grid) genWorld(seed);
  for (const k in S) delete S[k];
  Object.assign(S, {
    seed, rs: seed * 977 + 3, t: 0, p: { x: CX - 14, y: 372, face: 0, fx: 1 }, moving: false, walk: 0,
    warmth: 100, fuel: TUNE.fuel0, box: { b: 0, l: 0 }, carry: { b: 0, l: 0 }, chances: TUNE.chances, black: 0,
    gust: 0, nextGust: TUNE.gustFrom, storm: 0, stormIdx: 0, warned: -1,
    chopI: -1, feedCd: 0, pickCd: 0, goal: null, act: false,
    trees: W.trees0.map(t => ({ ...t })), branches: W.branches0.map(b => ({ ...b })), logs: [], respawn: 0,
    snow: Float32Array.from(W.snow0), snowAcc: 0, snowV: 0, up: {}, fires: [],
    hour: 15, watch: 0, low: false, cold: false, dead: '', won: false, aur: false, bells: false, wolves: false, owl: false,
    stats: { logs: 0, felled: 0, branches: 0, walked: 0, collapses: 0, outside: 0, far: 0, fed: 0, deep: 0, built: 0, fires: 0 },
    ev: [],
  });
  NAV.dirty = true;
  return S;
}
const weight = (S0 = S) => S0.carry.b + 2 * S0.carry.l;
const boxUnits = (S0 = S) => S0.box.b + 2 * S0.box.l;
const stormOn = (S0 = S) => S0.storm > 0;
// seconds until the next storm starts (Infinity if none is left), and whether one is near
function nextStorm(S0 = S) { const s = TUNE.storms[S0.stormIdx]; return s && !S0.storm ? s[0] - S0.t : (S0.storm ? 0 : Infinity); }
const lanternR = (S0 = S) => TUNE.lantern * (stormOn(S0) ? TUNE.lanternStorm : 1);
// how fast you get colder out here (warmth per second)
function chillRate(S0, x, y) {
  const d = distHome(x, y);
  let r = (TUNE.drain + Math.max(0, d - TUNE.nearR) * TUNE.drainPerPx) * (0.85 + 0.3 * coldK(clockH(S0.t)));
  if (S0.gust > 0) r *= TUNE.gustMul;
  if (stormOn(S0)) r *= TUNE.stormMul;
  return r * upK(S0, 'warm');
}
const burnRate = (S0 = S) => lerp(TUNE.burn[0], TUNE.burn[1], coldK(clockH(S0.t))) * upK(S0, 'stove') * (S0.storm && S0.stormIdx === TUNE.storms.length - 1 ? TUNE.greatBurn : 1);
// a fire pit near (x, y) that you can warm up by
const fireNear = (S0, x, y) => S0.fires.some(f => Math.hypot(f.x - x, (f.y - y) * 1.2) < TUNE.fire.r);
// the standing tree within reach r of (x, y), measured from the edge of its trunk (a giant is thicker)
function nearestTree(S0, x, y, r) { let b = -1, bd = r; S0.trees.forEach((t, i) => { if (t.s) return; const d = Math.hypot(t.x - x, (t.y - y) * 1.2) - treeR(t) + 3; if (d < bd) { bd = d; b = i; } }); return b; }

// ---- walking: a circle that slides along walls, furniture and trunks
function moveCollide(S0, p, dx, dy) {
  p.x = clamp(p.x + dx, 14, WORLD - 14); p.y = clamp(p.y + dy, 14, WORLD - 14);
  for (let it = 0; it < 2; it++) {
    for (const w of BLOCKS) {
      const nx = clamp(p.x, w[0], w[2]), ny = clamp(p.y, w[1], w[3]), ddx = p.x - nx, ddy = p.y - ny, d = Math.hypot(ddx, ddy);
      if (d < PR) { if (d > 0.001) { p.x = nx + ddx / d * PR; p.y = ny + ddy / d * PR; } else { p.y = w[3] + PR; } }
    }
    const push = (o, r) => { const ddx = p.x - o.x, ddy = p.y - o.y, d = Math.hypot(ddx, ddy); if (d < PR + r && d > 0.001) { p.x = o.x + ddx / d * (PR + r); p.y = o.y + ddy / d * (PR + r); } };
    for (const t of S0.trees) if (!t.s && Math.abs(t.x - p.x) < 12 && Math.abs(t.y - p.y) < 12) push(t, treeR(t));
    nearPines(p.x, p.y, q => { if (Math.abs(q.x - p.x) < 12 && Math.abs(q.y - p.y) < 12) push(q, 3); });
  }
}

// ---- tap-to-walk: A* on a 4 px grid (8 neighbours, no corner cutting; deep snow costs more, so a tap follows your
// trails), then the path pulled straight where it can be without cutting through deeper snow
const NAV = { cs: 4, n: WORLD / 4, block: null, dirty: true, trees: '' };
function navBuild(S0) {
  const n = NAV.n, cs = NAV.cs, B = NAV.block = NAV.block || new Uint8Array(n * n); B.fill(0);
  const stampC = (x, y, r) => { const R2 = (r + PR + 0.5) ** 2; for (let j = Math.floor((y - r - PR) / cs); j <= Math.ceil((y + r + PR) / cs); j++) for (let i = Math.floor((x - r - PR) / cs); i <= Math.ceil((x + r + PR) / cs); i++) { if (i < 0 || j < 0 || i >= n || j >= n) continue; const cx = i * cs + cs / 2, cy = j * cs + cs / 2; if ((cx - x) ** 2 + (cy - y) ** 2 < R2) B[j * n + i] = 1; } };
  const stampR = b => { for (let j = Math.floor((b[1] - PR) / cs); j <= Math.floor((b[3] + PR) / cs); j++) for (let i = Math.floor((b[0] - PR) / cs); i <= Math.floor((b[2] + PR) / cs); i++) { if (i < 0 || j < 0 || i >= n || j >= n) continue; const cx = i * cs + cs / 2, cy = j * cs + cs / 2; if (cx > b[0] - PR && cx < b[2] + PR && cy > b[1] - PR && cy < b[3] + PR) B[j * n + i] = 1; } };
  for (const b of BLOCKS) stampR(b);
  for (const p of W.pines) stampC(p.x, p.y, 3);
  for (const t of S0.trees) if (!t.s) stampC(t.x, t.y, treeR(t));
  for (let i = 0; i < n; i++) { B[i] = B[(n - 1) * n + i] = B[i * n] = B[i * n + n - 1] = 1; }
  NAV.dirty = false; NAV.trees = S0.trees.map(t => t.s).join('');
}
const navFree = (x, y) => { const i = Math.floor(x / NAV.cs), j = Math.floor(y / NAV.cs); return i >= 0 && j >= 0 && i < NAV.n && j < NAV.n && !NAV.block[j * NAV.n + i]; };
function navLine(ax, ay, bx, by) { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 1.5); for (let k = 0; k <= n; k++) { const t = k / Math.max(1, n); if (!navFree(ax + (bx - ax) * t, ay + (by - ay) * t)) return false; } return true; }
// the nearest free cell to a point (a target inside a tree means: the spot beside it)
function navSnap(x, y) {
  const n = NAV.n, cs = NAV.cs, i0 = Math.floor(x / cs), j0 = Math.floor(y / cs);
  for (let r = 0; r < 12; r++) { let best = null, bd = 1e9;
    for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
      if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= n || j >= n || NAV.block[j * n + i]) continue;
      const d = (i * cs + 2 - x) ** 2 + (j * cs + 2 - y) ** 2; if (d < bd) { bd = d; best = [i, j]; } }
    if (best) return best; }
  return null;
}
function navPath(S0, ax, ay, bx, by) {
  if (NAV.dirty || NAV.trees !== S0.trees.map(t => t.s).join('')) navBuild(S0);
  const n = NAV.n, cs = NAV.cs, a = navSnap(ax, ay), b = navSnap(bx, by);
  if (!a || !b) return null;
  const start = a[1] * n + a[0], goal = b[1] * n + b[0];
  const g = new Float32Array(n * n).fill(1e9), from = new Int32Array(n * n).fill(-1), closed = new Uint8Array(n * n);
  const heap = [], push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const hx = b[0], hy = b[1], h = k => { const dx = Math.abs(k % n - hx), dy = Math.abs(((k / n) | 0) - hy); return dx + dy + (1.4142 - 2) * Math.min(dx, dy); };
  g[start] = 0; push(start, h(start)); let found = false, iter = 0;
  while (heap.length && iter++ < 40000) {
    const [, k] = pop(); if (closed[k]) continue; closed[k] = 1;
    if (k === goal) { found = true; break; }
    const x = k % n, y = (k / n) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
      const m = ny * n + nx; if (NAV.block[m] || closed[m]) continue;
      if (dx && dy && (NAV.block[y * n + nx] || NAV.block[ny * n + x])) continue;
      const ng = g[k] + (dx && dy ? 1.4142 : 1) * (1 + 1.3 * S0.snow[snowI(nx * cs + 2, ny * cs + 2)]); if (ng < g[m]) { g[m] = ng; from[m] = k; push(m, ng + h(m)); }
    }
  }
  if (!found) return null;
  const cells = []; for (let k = goal; k !== -1; k = from[k]) cells.push([(k % n) * cs + cs / 2, ((k / n) | 0) * cs + cs / 2]);
  cells.reverse();
  // pull the string: from each point, jump to the farthest point still in plain sight
  const dep = cells.map(c => S0.snow[snowI(c[0], c[1])]);
  const lineDeep = (ax2, ay2, bx2, by2) => { const n = Math.ceil(Math.hypot(bx2 - ax2, by2 - ay2) / 4); let m = 0; for (let k = 0; k <= n; k++) { const t = k / Math.max(1, n); m = Math.max(m, S0.snow[snowI(ax2 + (bx2 - ax2) * t, ay2 + (by2 - ay2) * t)]); } return m; };
  const out = []; let cur = [ax, ay], i = 0;
  while (i < cells.length - 1) {
    let j = cells.length - 1;
    const ok = j2 => { if (!navLine(cur[0], cur[1], cells[j2][0], cells[j2][1])) return false; let m = 0; for (let k = i; k <= j2; k++) m = Math.max(m, dep[k]); return lineDeep(cur[0], cur[1], cells[j2][0], cells[j2][1]) <= m + 0.12; };
    while (j > i + 1 && !ok(j)) j--;
    out.push(cells[j]); cur = cells[j]; i = j;
  }
  if (!out.length) out.push(cells[cells.length - 1]);
  // end on the exact target when it is free
  if (navFree(bx, by) && navLine(out[out.length - 1][0], out[out.length - 1][1], bx, by)) out[out.length - 1] = [bx, by];
  return out;
}
// set where to walk to and what to do there: 'move', 'chop' (a tree index), 'stove'
function setGoal(S0, x, y, act = 'move', ref = -1) {
  let tx = x, ty = y;
  if (act === 'chop') { const t = S0.trees[ref], o = 5 + treeR(t); tx = t.x + (S0.p.x < t.x ? -o : o); ty = t.y + 3; }
  if (act === 'stove') { tx = STOVE.fx; ty = STOVE.fy + 2; }
  const path = navPath(S0, S0.p.x, S0.p.y, tx, ty);
  S0.goal = path ? { x: tx, y: ty, act, ref, path, stuck: 0 } : null;
  return !!path;
}

// ---- one step of the night. inp: { dx, dy } (a direction, keyboard or stick, cancels any goal) and act (chop, held)
function step(S0, dt, inp = {}) {
  if (S0.dead || S0.won) return;
  const E = S0.ev;
  S0.t += dt;
  const h = clockH(S0.t);
  // ---- the clock: hours, watches, the night's moments
  const hr = Math.floor(h); if (hr !== S0.hour) { S0.hour = hr; E.push({ k: 'hour', h: hr % 24 }); }
  const wt = watchOf(S0.t); if (wt !== S0.watch) { S0.watch = wt; E.push({ k: 'watch', i: wt }); }
  if (!S0.owl && h >= 17.5) { S0.owl = true; E.push({ k: 'owl' }); }
  if (!S0.wolves && h >= 24) { S0.wolves = true; E.push({ k: 'wolves' }); }
  if (!S0.aur && h >= 27.6) { S0.aur = true; E.push({ k: 'aurora' }); }
  if (!S0.bells && h >= 32) { S0.bells = true; E.push({ k: 'bells' }); }
  // ---- weather: gusts now and then, three snowstorms with a warning before each
  const st = TUNE.storms[S0.stormIdx];
  if (st) {
    if (S0.warned < S0.stormIdx && S0.t >= st[0] - warnLead(S0)) { S0.warned = S0.stormIdx; E.push({ k: 'warn', i: S0.stormIdx }); }
    if (!S0.storm && S0.t >= st[0] && S0.t < st[0] + st[1]) { S0.storm = 1; S0.gust = 0; const out = S0.fires.length; S0.fires.length = 0; E.push({ k: 'storm', on: true, i: S0.stormIdx, out }); }
    if (S0.storm && S0.t >= st[0] + st[1]) {
      // the storm passes, and buries the logs left lying out in the forest
      const buried = S0.logs.length; S0.logs.length = 0;
      S0.storm = 0; S0.stormIdx++; E.push({ k: 'storm', on: false, buried });
    }
  }
  if (S0.gust > 0) S0.gust -= dt;
  else if (!S0.storm && S0.t > TUNE.gustFrom - 1) { S0.nextGust -= dt; if (S0.nextGust <= 0) { const ns = nextStorm(S0); if (ns > TUNE.gustLen + 2 || ns < 0) { S0.gust = TUNE.gustLen; E.push({ k: 'gust' }); } S0.nextGust = rr(S0, TUNE.gustEvery[0], TUNE.gustEvery[1]); } }
  // ---- you
  const p = S0.p;
  if (S0.black > 0) {
    S0.black -= dt;
    if (S0.black <= 0) { p.x = WAKE.x; p.y = WAKE.y; p.face = 0; S0.warmth = 50; S0.goal = null; S0.chopI = -1; E.push({ k: 'wake' }); }
  } else {
    let dx = inp.dx || 0, dy = inp.dy || 0, act = !!inp.act;
    if (dx || dy) S0.goal = null;
    else if (S0.goal) {
      const G0 = S0.goal, wp = G0.path[0];
      if (wp) {
        const d = Math.hypot(wp[0] - p.x, wp[1] - p.y);
        if (d < 2.5) { G0.path.shift(); }
        else { dx = (wp[0] - p.x) / d; dy = (wp[1] - p.y) / d; }
        if (G0.stuck > 0.8) { if (!setGoal(S0, G0.x, G0.y, G0.act, G0.ref)) S0.goal = null; }
      }
      if (S0.goal && !S0.goal.path.length) {
        if (G0.act === 'move' || G0.act === 'stove') S0.goal = null;
        else if (G0.act === 'chop') {
          const t = S0.trees[G0.ref];
          if (t.s) S0.goal = null;
          else if (nearestTree(S0, p.x, p.y, 15) !== G0.ref) { const d = Math.hypot(t.x - p.x, t.y + 3 - p.y) || 1; dx = (t.x - p.x) / d; dy = (t.y + 3 - p.y) / d; }   // not quite in reach: a step closer
          else { act = true; p.fx = t.x < p.x ? -1 : 1; }
        }
      }
    }
    const m = Math.hypot(dx, dy);
    S0.moving = m > 0.01;
    if (S0.moving) {
      const spd = speedAt(S0, p.x, p.y + 1), ox = p.x, oy = p.y;
      moveCollide(S0, p, dx / m * spd * dt, dy / m * spd * dt);
      const moved = Math.hypot(p.x - ox, p.y - oy);
      S0.stats.walked += moved; S0.walk += moved;
      if (depthAt(S0, p.x, p.y + 1) > 0.5) S0.stats.deep += dt;
      // your steps pack the snow into a trail (the cells within a stride of your feet)
      if (moved > 0 && !inside(p.x, p.y)) {
        const pk = TUNE.pack * moved, fy = p.y + 1, a = S0.snow;
        for (let j = Math.floor((fy - 5) / SN); j <= Math.floor((fy + 5) / SN); j++) for (let i = Math.floor((p.x - 5) / SN); i <= Math.floor((p.x + 5) / SN); i++) {
          if (i < 0 || j < 0 || i >= SNN || j >= SNN) continue;
          const cx = i * SN + SN / 2 - p.x, cy = j * SN + SN / 2 - fy, d2 = cx * cx + cy * cy;
          if (d2 < 30) { const k = j * SNN + i; a[k] = Math.max(0, a[k] - pk * (d2 < 10 ? 1 : 0.5)); }
        }
        S0.snowV++;
      }
      if (S0.goal) S0.goal.stuck = moved < spd * dt * 0.25 ? S0.goal.stuck + dt : 0;
      if (Math.abs(dx) > Math.abs(dy) * 0.6) p.fx = dx < 0 ? -1 : 1;
      p.face = Math.abs(dy) > Math.abs(dx) * 1.1 ? (dy < 0 ? 2 : 0) : 1;
    }
    // ---- gathering: branches come into your arms as you walk over them
    S0.pickCd -= dt;
    if (S0.pickCd <= 0) for (let i = 0; i < S0.branches.length; i++) {
      const b = S0.branches[i];
      if (Math.abs(b.x - p.x) < 7 && Math.abs(b.y - p.y) < 7) {
        if (weight(S0) + 1 <= capOf(S0)) { S0.branches.splice(i, 1); S0.carry.b++; S0.stats.branches++; S0.pickCd = 0.06; E.push({ k: 'pick', x: b.x, y: b.y }); }
        else if (!S0.fullSaid) { S0.fullSaid = true; E.push({ k: 'full' }); }
        break;
      }
    }
    if (S0.pickCd <= 0) for (let i = 0; i < S0.logs.length; i++) {
      const l = S0.logs[i];
      if (Math.abs(l.x - p.x) < 8 && Math.abs(l.y - p.y) < 8) {
        if (weight(S0) + 2 <= capOf(S0)) { S0.logs.splice(i, 1); S0.carry.l++; S0.stats.logs++; S0.pickCd = 0.06; E.push({ k: 'pickLog', x: l.x, y: l.y }); }
        else if (!S0.fullSaid) { S0.fullSaid = true; E.push({ k: 'full' }); }
        break;
      }
    }
    if (weight(S0) < capOf(S0) - 1) S0.fullSaid = false;
    // ---- chopping: hold the action by a dead tree; a felled tree gives its logs (1 to 3, 2 units each) and leaves a
    // stump. The logs go on the sled; what doesn't fit is left lying in the snow by the stump.
    let chopping = false;
    const ins = inside(p.x, p.y);
    if (act && !ins) {
      const ti = nearestTree(S0, p.x, p.y, 15);
      if (ti >= 0) {
        chopping = true; const t = S0.trees[ti];
        if (S0.chopI !== ti) { S0.chopI = ti; E.push({ k: 'chopStart', i: ti }); }
        const was = t.chop; t.chop += dt;
        if (Math.floor(was / 0.42) !== Math.floor(t.chop / 0.42)) E.push({ k: 'chop', i: ti });
        if (t.chop >= chopOf(S0, t)) {
          t.s = 1; t.chop = 0; S0.chopI = -1; S0.stats.felled++; NAV.dirty = true;
          const dir = p.x < t.x ? 1 : -1; let got = 0, left = 0;
          for (let k = 0; k < t.size; k++) {
            if (weight(S0) + 2 <= capOf(S0)) { S0.carry.l++; S0.stats.logs++; got++; }
            else { const q = dropSpot(S0, t.x + dir * (9 + k * 7), t.y + 3 + (k % 2 ? 3 : -2)); S0.logs.push({ x: q[0], y: q[1], a: k % 2 }); left++; }
          }
          E.push({ k: 'fell', i: ti, x: t.x, y: t.y, dir, got, left });
          if (S0.goal && S0.goal.act === 'chop') S0.goal = null;
        }
      }
    }
    if (!chopping) { if (S0.chopI >= 0) S0.chopI = -1; }
    for (const t of S0.trees) if (t.chop > 0 && (!chopping || S0.trees.indexOf(t) !== S0.chopI)) t.chop = Math.max(0, t.chop - dt * 0.6);
    S0.act = chopping;
    // ---- tending the stove: by it, wood goes in by itself, a piece at a time (what doesn't fit is stacked in the wood box,
    // and the box feeds the stove while you're by it)
    S0.feedCd -= dt;
    if (S0.feedCd <= 0) {
      const room = TUNE.fuelMax - S0.fuel, c = S0.carry, bx = S0.box, by = atStove(p.x, p.y);
      let did = '';
      if (by && c.l && room >= TUNE.logFuel) { c.l--; S0.fuel += TUNE.logFuel; did = 'log'; }
      else if (by && c.b && room >= TUNE.branchFuel) { c.b--; S0.fuel += TUNE.branchFuel; did = 'branch'; }
      else if (by && (c.l || c.b) && boxUnits(S0) + (c.l ? 2 : 1) <= boxCap(S0)) { if (c.l) { c.l--; bx.l++; } else { c.b--; bx.b++; } did = 'stack'; }
      else if (bx.b && room >= TUNE.branchFuel) { bx.b--; S0.fuel += TUNE.branchFuel; did = 'branch'; }
      else if (bx.l && room >= TUNE.logFuel) { bx.l--; S0.fuel += TUNE.logFuel; did = 'log'; }
      if (did) { S0.feedCd = TUNE.feedGap; if (did !== 'stack') S0.stats.fed++; E.push({ k: did === 'stack' ? 'stack' : 'feed', kind: did, auto: !by }); }
      else if (by && (c.l || c.b) && !S0.boxFullSaid) { S0.boxFullSaid = true; E.push({ k: 'boxFull' }); }
    }
    if (!atStove(p.x, p.y)) S0.boxFullSaid = false;
    // ---- a fire pit: a log off the sled, out in the forest, to warm up by
    if (inp.fire) lightFire(S0);
    // ---- the workbench: something to build
    if (inp.buy) buy(S0, inp.buy);
  }
  // ---- the stove burns, faster as the night gets colder
  S0.fuel -= burnRate(S0) * dt;
  if (S0.fuel < 22 && !S0.low) { S0.low = true; E.push({ k: 'low' }); }
  if (S0.fuel > 30) S0.low = false;
  if (S0.fuel <= 0) { S0.fuel = 0; S0.dead = 'fire'; E.push({ k: 'lose', why: 'fire' }); return; }
  // ---- warmth: by the fire you thaw (slowly when it's low), out there you freeze
  if (S0.black <= 0) {
    if (inside(p.x, p.y)) { S0.warmth = Math.min(100, S0.warmth + lerp(TUNE.heatCold, TUNE.heat, Math.min(1, S0.fuel / 25)) * dt); }
    else {
      S0.stats.outside += dt; if (distHome(p.x, p.y) > 200) S0.stats.far += dt;
      if (fireNear(S0, p.x, p.y)) S0.warmth = Math.min(100, S0.warmth + TUNE.fire.heat * dt);
      else S0.warmth -= chillRate(S0, p.x, p.y) * dt;
      if (S0.warmth < 30 && !S0.cold) { S0.cold = true; E.push({ k: 'cold' }); }
      if (S0.warmth <= 0) collapse(S0);
    }
    if (S0.warmth > 45) S0.cold = false;
  }
  for (const f of S0.fires) f.life -= dt;
  if (S0.fires.some(f => f.life <= 0)) { S0.fires = S0.fires.filter(f => f.life > 0); E.push({ k: 'fireOut' }); }
  // ---- it keeps snowing: trails fill back in slowly, and a storm buries them (every half second, for speed)
  S0.snowAcc += dt;
  if (S0.snowAcc >= 0.5) {
    const k = 1 - Math.exp(-(stormOn(S0) ? TUNE.snowStorm : TUNE.snowCalm) * S0.snowAcc), a = S0.snow, b = W.snow0;
    for (let i = 0; i < a.length; i++) if (a[i] < b[i]) a[i] += (b[i] - a[i]) * k;
    S0.snowAcc = 0; S0.snowV++;
  }
  // ---- new branches fall now and then
  S0.respawn += dt;
  if (S0.respawn > TUNE.branchEvery) { S0.respawn = 0; if (S0.branches.length < TUNE.branchMax) { const b = branchSpot(S0, false); if (b) S0.branches.push(b); } }
  // ---- dawn
  if (S0.t >= TUNE.night) { S0.won = true; E.push({ k: 'won' }); }
}
function lightFire(S0) {
  const p = S0.p, E = S0.ev, F = TUNE.fire;
  let why = '';
  if (inside(p.x, p.y) || S0.black > 0) why = 'inside';
  else if (!S0.carry.l) why = 'nolog';
  else if (distHome(p.x, p.y) < F.minHome) why = 'home';
  else if (S0.fires.some(f => Math.hypot(f.x - p.x, f.y - p.y) < F.gap)) why = 'near';
  if (why) { E.push({ k: 'noFire', why }); return false; }
  const q = dropSpot(S0, p.x + (p.face === 1 ? p.fx * 9 : 0), p.y + (p.face === 0 ? 8 : p.face === 2 ? -8 : 2));
  S0.carry.l--; S0.fires.push({ x: q[0], y: q[1], life: F.life }); S0.stats.fires++;
  E.push({ k: 'fire', x: q[0], y: q[1] });
  return true;
}
// build an upgrade at the workbench (anywhere in the cabin): logs from the wood box first, then the sled
function buy(S0, id) {
  const u = nextUp(S0, id), E = S0.ev;
  if (!u || !inside(S0.p.x, S0.p.y) || S0.black > 0) return false;
  if (S0.box.l + S0.carry.l < u.cost) { E.push({ k: 'poor', id, name: u.name, cost: u.cost }); return false; }
  let n = u.cost; const fb = Math.min(n, S0.box.l); S0.box.l -= fb; n -= fb; S0.carry.l -= n;
  S0.up[id] = u.l + 1; S0.stats.built++;
  E.push({ k: 'buy', id, lv: u.l + 1, name: u.name, text: u.text });
  return true;
}
function collapse(S0) {
  S0.chances--; S0.warmth = 0; S0.black = TUNE.blackout; S0.goal = null; S0.chopI = -1; S0.stats.collapses++;
  const lost = { b: S0.carry.b, l: S0.carry.l }, p = S0.p; S0.carry.b = 0; S0.carry.l = 0;
  // the sled tips over: what you carried is left in the snow where you fell
  for (let k = 0; k < lost.l + lost.b; k++) { const q = dropSpot(S0, p.x + (k % 3 - 1) * 7, p.y + Math.floor(k / 3) * 5 - 3); if (k < lost.l) S0.logs.push({ x: q[0], y: q[1], a: k % 2 }); else S0.branches.push({ x: q[0], y: q[1], a: k % 4 }); }
  S0.fuel = Math.max(4, S0.fuel - TUNE.collapseFuel);
  S0.ev.push({ k: 'collapse', x: S0.p.x, y: S0.p.y, lost });
  if (S0.chances <= 0) { S0.dead = 'cold'; S0.ev.push({ k: 'lose', why: 'cold' }); }
}
// a free spot on the snow near (x, y), for wood left lying
function dropSpot(S0, x, y) {
  for (let r = 0; r < 24; r += 3) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, qx = Math.round(x + Math.cos(a) * r), qy = Math.round(y + Math.sin(a) * r); if (!blockedAt(S0, qx, qy, 3) && !inside(qx, qy)) return [qx, qy]; if (!r) break; }
  return [Math.round(x), Math.round(y)];
}
// a checkpoint is the whole state, copied (the forest's pines never change, so they're not in it)
const snapshot = S0 => JSON.parse(JSON.stringify({ ...S0, snow: Array.from(S0.snow), ev: [] }));
function restore(snap) { for (const k in S) delete S[k]; Object.assign(S, JSON.parse(JSON.stringify(snap))); S.snow = Float32Array.from(snap.snow); NAV.dirty = true; }
const starsFor = S0 => S0.won ? clamp(S0.chances, 1, 3) : 0;

// =====================================================================================
//  Players, for the balance tests and dev.html?bot=: each returns the input for this step.
//   think    the planner: weighs every standing tree and every log left lying out by the time it costs per log (the
//            walk there through the snow, the chop, the walk home loaded), takes only a trip it has the warmth for
//            (plus a margin), turns home in time, stocks the stove and the box, and times its trips to beat the storms
//   human    the planner played like a person: slower to react, lingers by the fire, picks one of its three best
//            targets, heads home as soon as a storm is announced, a smaller margin
//   sloppy   goes for the best target without checking it has the warmth for the trip, a careless margin, slow to
//            react, and storms only noticed when they hit
//   reckless goes for the nearest tree and loads the sled full; ignores the cold and the storms; never builds
//   (the careful ones build at the workbench in their own order when they have the logs and the fire is high)
//   branches only picks up branches near the cabin (never chops)
//   idle     stays by the stove
//   masher   walks in random directions, changing every second or so, with the action held down
// =====================================================================================
function makeBot(kind, seed = 1) {
  const r = mulberry32(seed * 101 + 9);
  const B = { kind, r, linger: 0, react: 0, dir: [0, 0], dirT: 0, order: kind === 'human' ? ['warm', 'stove', 'axe'] : ['axe', 'warm', 'stove'] };
  return S0 => botStep(B, S0);
}
// the seconds it takes to walk from one point to another with w units on the sled, through the snow as it lies (or,
// trod = 0.5, along the trail you'll have made on the way out)
function walkTime(S0, x0, y0, x1, y1, w, trod = 1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / 24)); let t = 0;
  for (let k = 0; k < n; k++) {
    const f = (k + 0.5) / n, dep = depthAt(S0, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f) * trod;
    const kk = deepK(S0); t += d / n / (TUNE.speed * (1 - kk[0] * dep) * (1 - w * (TUNE.carrySlow + kk[1] * dep)));
  }
  return t;
}
function homeTrip(S0, x, y, w = weight(S0), trod = 1) { return walkTime(S0, x, y, DOOR.x, DOOR.y, w, trod) * 1.2 + 1.5; }
// what a bot could go for from here, cheapest per log first: standing trees, and logs lying in the snow
function targets(S0) {
  const p = S0.p, w = weight(S0), free = capOf(S0) - w, out = [];
  if (free < 2) return out;
  S0.trees.forEach((t, i) => {
    if (t.s) return;
    const n = Math.min(t.size, Math.floor(free / 2)), chop = chopOf(S0, t) - t.chop;
    const go = walkTime(S0, p.x, p.y, t.x, t.y, w), back = homeTrip(S0, t.x, t.y, w + 2 * n, 0.55);
    out.push({ kind: 'tree', i, x: t.x, y: t.y, n, go, chop, back, cost: (go + chop + back * 0.7) / n });
  });
  S0.logs.forEach((l, i) => {
    const go = walkTime(S0, p.x, p.y, l.x, l.y, w), back = homeTrip(S0, l.x, l.y, w + 2, 0.55);
    out.push({ kind: 'log', i, x: l.x, y: l.y, n: 1, go, chop: 0, back, cost: go + back * 0.7 });
  });
  return out.sort((a, b) => a.cost - b.cost);
}
const goHome = S0 => { if (!S0.goal || S0.goal.act !== 'stove') setGoal(S0, 0, 0, 'stove'); return {}; };
function botStep(B, S0) {
  const p = S0.p, ins = inside(p.x, p.y), k = B.kind;
  if (S0.black > 0) return {};
  if (k === 'idle') { if (!atStove(p.x, p.y) && !S0.goal) setGoal(S0, 0, 0, 'stove'); return {}; }
  if (k === 'masher') {
    B.dirT -= 1 / 60;
    if (B.dirT <= 0) { const a = r01(B) * TAU; B.dir = [Math.cos(a), Math.sin(a)]; B.dirT = 0.5 + r01(B) * 1.2; }
    return { dx: B.dir[0], dy: B.dir[1], act: true };
  }
  B.react -= 1 / 60;
  if (B.react > 0) return {};
  B.react = { sloppy: 0.5, human: 0.35 }[k] || 0.15;
  const careful = k === 'think' || k === 'human' || k === 'sloppy' || k === 'branches', checks = k === 'think' || k === 'human';
  const ns = nextStorm(S0), storm = stormOn(S0), trip = homeTrip(S0, p.x, p.y);
  const seesStorm = careful && (storm || (k === 'think' ? ns < trip + 1.5 : k === 'human' ? ns < warnLead(S0) : false));
  const margin = { sloppy: 5, human: 10 }[k] || 16;
  const need = trip * chillRate(S0, p.x, p.y) * (S0.gust > 0 ? 1 : 1.3) + margin;
  const w = weight(S0), free = capOf(S0) - w;
  // inside: tend the fire until warm and unloaded; wait out a storm; then go out
  if (ins) {
    // build: the next thing on its list, when it has the logs and the fire is high (the reckless one never bothers)
    // (never with a storm on the way; from the small hours on, the great storm comes first: only with the box full)
    if (k !== 'reckless' && k !== 'branches' && S0.fuel > 70 && ns > 60 && (S0.watch < 3 || boxUnits(S0) >= boxCap(S0))) {
      const seen = {}, id = B.order.find(q => { seen[q] = (seen[q] || 0) + 1; return upLv(S0, q) < seen[q]; }), u = id && nextUp(S0, id);
      // keep a reserve: after building, the stove and the box together still hold a good while of burning
      const left = S0.fuel + (boxUnits(S0) + 2 * S0.carry.l - 2 * (u ? u.cost : 0)) * TUNE.branchFuel * 2;
      if (u && S0.box.l + S0.carry.l >= u.cost && left > TUNE.buyReserve) return { buy: u.id };
    }
    const loaded = w > 0 && (TUNE.fuelMax - S0.fuel >= TUNE.branchFuel || boxUnits(S0) < boxCap(S0));
    const stay = loaded || S0.warmth < (k === 'human' ? 97 : 92) || seesStorm;
    if (stay) { B.linger = k === 'human' ? 1.5 + r01(B) * 2 : 0; if (!atStove(p.x, p.y) && (!S0.goal || S0.goal.act !== 'stove')) setGoal(S0, 0, 0, 'stove'); return {}; }
    if (B.linger > 0) { B.linger -= B.react; return {}; }
  }
  // outside: go home when cold, loaded, or a storm is coming
  const homeNow = (k !== 'branches' && free < 2) || (careful && S0.warmth < need) || seesStorm || (careful && w > 0 && S0.fuel < trip * burnRate(S0) + 8);
  if (!ins && homeNow) return goHome(S0);
  if (k === 'branches') {
    if (w >= capOf(S0)) return goHome(S0);
    if (!S0.goal || S0.goal.act !== 'move') {
      let best = null, bd = 1e9; for (const b of S0.branches) { const d = Math.hypot(b.x - p.x, b.y - p.y); if (distHome(b.x, b.y) < 130 && d < bd) { bd = d; best = b; } }
      if (best) setGoal(S0, best.x, best.y, 'move'); else if (!ins) goHome(S0);
    }
    return {};
  }
  // keep at the tree or the log already chosen
  if (S0.goal && S0.goal.act === 'chop' && !S0.trees[S0.goal.ref].s) return {};
  if (S0.goal && S0.goal.act === 'move' && B.log && S0.logs.includes(B.log)) return {};
  // choose: the cheapest target per log (the careful ones only take a trip they have the warmth, and the time, for)
  let cand = targets(S0);
  if (k === 'reckless') cand.sort((a, b) => a.go - b.go);
  // the warmth a trip costs: the cold out there (the walk averaged between here and there), a gust's worth of spare
  const chHere = ins ? chillRate(S0, DOOR.x, DOOR.y) : chillRate(S0, p.x, p.y), chHome = chillRate(S0, DOOR.x, DOOR.y);
  if (checks) cand = cand.filter(c => {
    const ch = chillRate(S0, c.x, c.y), cost = c.go * (ch + chHere) / 2 + c.chop * ch + c.back * (ch + chHome) / 2 * 1.3 + margin;
    return (ins ? 100 : S0.warmth) > cost && (k !== 'think' || ns > c.go + c.chop + c.back + 1.5);
  });
  if (!cand.length) { if (!ins) return goHome(S0); return {}; }
  const c = cand[k === 'human' ? Math.floor(r01(B) * Math.min(3, cand.length)) : 0];
  if (c.kind === 'tree') { B.log = null; setGoal(S0, 0, 0, 'chop', c.i); }
  else { B.log = S0.logs[c.i]; setGoal(S0, c.x, c.y, 'move'); }
  return {};
}
const r01 = B => B.r();
// play a whole night with a bot; returns the outcome
function playNight(kind, seed = 21, botSeed = 1, from = null) {
  if (from) restore(from); else newNight(seed);
  const bot = makeBot(kind, botSeed), dt = 1 / 60;
  let n = 0;
  while (!S.dead && !S.won && n++ < 60 * 400) { const inp = bot(S); step(S, dt, inp); S.ev.length = 0; }
  return { won: S.won, dead: S.dead, t: S.t, chances: S.chances, stars: starsFor(S), stats: { ...S.stats }, fuel: S.fuel, h: clockH(S.t) };
}
