// =====================================================================================
//  The house: 10 x 7 m, three areas in a loop. Living room (north-west), kitchen
//  (north-east), hallway (south). Walls with openings, furniture, lights, interactables,
//  collision boxes. Pure data and geometry: runs in node for the data tests.
// =====================================================================================
const CEIL = 2.5, WT = 0.16, HOUSE = { x0: 0, z0: 0, x1: 10, z1: 7 };
const ROOMS = [
  { id: 0, name: 'living', x0: 0, z0: 0, x1: 6, z1: 4.6 },
  { id: 1, name: 'kitchen', x0: 6, z0: 0, x1: 10, z1: 4.6 },
  { id: 2, name: 'hall', x0: 0, z0: 4.6, x1: 10, z1: 7 },
];
// named start views [x, z, yaw degrees] for dev links and tests
const VIEWS = { start: [7.4, 6.0, -78], living: [4.2, 3.6, 20], kitchen: [6.5, 4.0, 60], hall: [1.0, 5.8, 90], tree: [1.5, 4.3, 46], window: [2.5, 1.1, 0], fire: [1.4, 3.4, -115], payoff: [4.3, 2.6, 24] };
const RUGS = [{ x0: 1.15, z0: 1.3, x1: 4.35, z1: 3.4 }, { x0: 1.0, z0: 5.4, x1: 9.2, z1: 6.2 }, { x0: 4.4, z0: 6.35, x1: 5.6, z1: 6.9 }];
function roomAt(x, z) {
  if (x < HOUSE.x0 - .12 || x > HOUSE.x1 + .12 || z < HOUSE.z0 - .12 || z > HOUSE.z1 + .12) return 3;
  x = clamp(x, .01, 9.99); z = clamp(z, .01, 6.99);
  for (const r of ROOMS) if (x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return r.id;
  return 2;
}
function surfaceAt(x, z) {
  for (const r of RUGS) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return 'rug';
  return roomAt(x, z) === 1 ? 'tile' : 'wood';
}
// baked corner darkening: floors darken toward walls, walls toward floor, ceiling and corners
function aoAt(x, y, z, n, room) {
  const R = ROOMS[room]; if (!R) return 1;
  const d = [x - R.x0, R.x1 - x, z - R.z0, R.z1 - z].map(v => Math.max(0, v)).sort((a, b) => a - b);
  const wall = Math.abs(n[1]) < .5, edge = wall ? d[1] : d[0], h = Math.min(y, CEIL - y);
  let a = .62 + .38 * sstep(0, .9, edge);
  if (wall) a *= .7 + .3 * sstep(0, .5, h);
  return a;
}

// walls: [axis, fixed coordinate, from, to, openings [a, b, y0, y1, pass]]
const WALLS = [
  ['z', 0, 0, 10, [[1.4, 3.6, .85, 2.05]]],                                  // north: living room window
  ['z', 7, 0, 10, [[4.5, 5.5, 0, 2.1], [7.3, 8.4, .9, 2.0]]],                  // south: front door, side window
  ['x', 0, 0, 7, [[5.3, 6.3, 0, 2.05]]],                                     // west: bedroom door
  ['x', 10, 0, 7, [[1.4, 3.0, 1.05, 2.0], [5.3, 6.3, 0, 2.05]]],               // east: kitchen window, bathroom door
  ['z', 4.6, 0, 10, [[1.0, 2.0, 0, 2.15, 1]]],                                // living|hall doorway: the only way into the hall
  ['x', 6, 0, 4.6, [[1.6, 2.8, 0, 2.15, 1]]],                                // living|kitchen doorway
];
const WINDOWS = [
  { id: 'livingWin', axis: 'z', at: 0, a: 1.4, b: 3.6, y0: .85, y1: 2.05, out: -1, room: 0 },
  { id: 'kitchenWin', axis: 'x', at: 10, a: 1.4, b: 3.0, y0: 1.05, y1: 2.0, out: 1, room: 1 },
  { id: 'hallWin', axis: 'z', at: 7, a: 7.3, b: 8.4, y0: .9, y1: 2.0, out: 1, room: 2 },
];

// lights: p position, c colour, r radius, w weight per room [living, kitchen, hall, outside], k flicker, on
const LIGHTS = [
  { id: 'fire', p: [.75, .55, 2.3], c: hex('#ff7a2a'), r: 6.0, w: [1, .12, .3, 0], on: 1, k: 1, gain: 1.25 },
  { id: 'lampL', p: [.5, 1.15, .5], c: hex('#ffb860'), r: 6.5, w: [1, .25, .15, 0], on: 1, k: 1, gain: .9 },
  { id: 'tree', p: [5.0, 1.2, 1.0], c: [1, .55, .4], r: 4.2, w: [1, .25, .15, 0], on: 0, k: 1, gain: 1.1 },
  { id: 'livingMoon', p: [2.5, 1.6, .5], c: [.16, .2, .34], r: 4.5, w: [1, 0, 0, 0], on: 1, k: 1, gain: 1 },
  { id: 'lampK', p: [8.0, 2.15, 2.3], c: hex('#ffe0b0'), r: 6.0, w: [.3, 1, .4, 0], on: 1, k: 1, gain: .95 },
  { id: 'kitchenMoon', p: [9.4, 1.6, 2.2], c: [.18, .2, .32], r: 3.8, w: [0, 1, 0, 0], on: 1, k: 1, gain: 1 },
  { id: 'lampH', p: [5.0, 2.2, 5.8], c: hex('#ffcf90'), r: 6.5, w: [.2, .2, 1, 0], on: 1, k: 1, gain: .85 },
  { id: 'hallMoon', p: [5.0, 1.5, 6.6], c: [.14, .17, .28], r: 3.5, w: [0, 0, 1, 0], on: 1, k: 1, gain: 1 },
  // a cold glow at the far end of the hall, only once the hall goes dim: whatever stands there is a black shape against it
  { id: 'hallEnd', p: [9.78, 1.5, 5.8], c: [.3, .36, .55], r: 2.4, w: [0, 0, 1, 0], on: 0, k: 1, gain: 1.1 },
  { id: 'street', p: [22.3, 3.0, 2.2], c: hex('#ffa04a'), r: 11, w: [0, 0, 0, 1], on: 1, k: 1, gain: 1.15 },
  { id: 'porch', p: [5.0, 2.4, 7.6], c: hex('#ffc880'), r: 6.5, w: [0, 0, 0, 1], on: 1, k: 1, gain: .8 },
  { id: 'spillL', p: [2.5, 1.0, -1.2], c: hex('#ffb070'), r: 5, w: [0, 0, 0, 1], on: 1, k: 1, gain: .5 },
  { id: 'spillK', p: [11.2, 1.1, 2.2], c: hex('#ffe0b0'), r: 4.5, w: [0, 0, 0, 1], on: 1, k: 1, gain: .45 },
  { id: 'oven', p: [7.9, .45, .95], c: hex('#ff8a3a'), r: 2.8, w: [0, 1, 0, 0], on: 0, k: 1, gain: .9 },
  { id: 'spillH', p: [7.85, 1.0, 8.2], c: hex('#ffcf90'), r: 4, w: [0, 0, 0, 1], on: 1, k: 1, gain: .4 },
];
// emissive groups: 0 none, 1 always, then switchable ones
const GRP = { none: 0, always: 1, fire: 2, lampL: 3, lampK: 4, lampH: 5, treeR: 6, treeG: 7, treeB: 8, treeY: 9, star: 10, radio: 11, porch: 12, street: 13, frost: 14, moon: 15, winGlowL: 16, winGlowK: 17, winGlowH: 18, oven: 19, die1: 20, die2: 21, die3: 22, die4: 23, die5: 24, die6: 25, die7: 26, wet: 27 };
// tree bulbs that die as the evening goes on: bulb index -> k; it goes out once k + 1 tasks are done (two bulbs a task)
const TREE_DIE = {}, TREE_DIE_COL = []; for (let k = 1; k <= 7; k++) { TREE_DIE[(k * 7) % 36] = k; TREE_DIE[(k * 7 + 20) % 36] = k; TREE_DIE_COL[k] = (k * 7) % 4; }   // a pair shares a colour (20 apart)

// ---- build everything into one static mesh; returns { data, colliders, things, sources }
function buildHouse() {
  const b = new Builder(roomAt, aoAt), colliders = [], things = [], sources = {};
  const solid = (x0, z0, x1, z1, y0 = 0, y1 = CEIL, kind = 'prop') => colliders.push({ x0, z0, x1, z1, y0, y1, kind });
  const C = h => hex(h);
  // ---------------------------------------------------------------- floors and ceilings
  b.set({ ao: true, div: .5, uv: 1, col: [1, 1, 1] });
  for (const R of ROOMS) {
    b.with({ tile: R.name === 'kitchen' ? T.tile : T.plank }, () => b.box(R.x0, -.1, R.z0, R.x1, 0, R.z1, 'px nx pz nz ny'));
    b.with({ tile: T.ceil }, () => b.box(R.x0, CEIL, R.z0, R.x1, CEIL + .1, R.z1, 'px nx pz nz py'));
  }
  // ---------------------------------------------------------------- walls with openings
  for (const [axis, at, from, to, ops] of WALLS) {
    const cuts = [from, to]; for (const o of ops) cuts.push(o[0], o[1]); cuts.sort((a, b) => a - b);
    const ext = at === 0 || at === (axis === 'z' ? 7 : 10);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], c = cuts[i + 1]; if (c - a < .001) continue;
      const op = ops.find(o => o[0] <= a + 1e-6 && o[1] >= c - 1e-6);
      const spans = op ? [[0, op[2]], [op[3], CEIL]] : [[0, CEIL]];
      for (const [y0, y1] of spans) {
        if (y1 - y0 < .01) continue;
        const skip = ext ? (axis === 'z' ? (at === 0 ? 'nz' : 'pz') : (at === 0 ? 'nx' : 'px')) : '';
        const wallTile = (side) => side === 'hall' ? T.panel : T.wallpaper;
        // hall walls get wood panelling below 1 m and wallpaper above; kitchen gets tiles behind the counters
        const piece = (yy0, yy1) => {
          if (yy1 - yy0 < .01) return;
          const mid = axis === 'z' ? [(a + c) / 2, at] : [at, (a + c) / 2];
          const inHall = roomAt(mid[0] + (axis === 'x' ? -.2 : 0), mid[1] + (axis === 'z' ? .2 : 0)) === 2 || roomAt(mid[0] + (axis === 'x' ? .2 : 0), mid[1] - (axis === 'z' ? .2 : 0)) === 2;
          b.with({ tile: yy1 <= 1.0001 && inHall ? T.panel : T.wallpaper }, () => {
            if (axis === 'z') b.box(a, yy0, at - WT / 2, c, yy1, at + WT / 2, skip);
            else b.box(at - WT / 2, yy0, a, at + WT / 2, yy1, c, skip);
          });
        };
        if (y0 < 1 && y1 > 1) { piece(y0, 1); piece(1, y1); } else piece(y0, y1);
        if (!op || !op[4]) {
          if (axis === 'z') solid(a, at - WT / 2 - .02, c, at + WT / 2 + .02, op ? 0 : y0, op ? CEIL : y1, 'wall');
          else solid(at - WT / 2 - .02, a, at + WT / 2 + .02, c, op ? 0 : y0, op ? CEIL : y1, 'wall');
        } else if (y0 > 0) {   // the lintel over a doorway blocks interaction rays but not walking
          if (axis === 'z') colliders.push({ x0: a, z0: at - WT / 2, x1: c, z1: at + WT / 2, y0, y1, kind: 'lintel' });
          else colliders.push({ x0: at - WT / 2, z0: a, x1: at + WT / 2, z1: c, y0, y1, kind: 'lintel' });
        }
      }
    }
  }
  // skirting boards and door frames
  b.set({ ao: false, div: 0, tile: T.woodLight, col: [.9, .88, .85] });
  for (const R of ROOMS) {
    const sk = .08, t = .02;
    b.box(R.x0, 0, R.z0 + WT / 2, R.x1, sk, R.z0 + WT / 2 + t, 'nz ny');
    b.box(R.x0, 0, R.z1 - WT / 2 - t, R.x1, sk, R.z1 - WT / 2, 'pz ny');
    b.box(R.x0 + WT / 2, 0, R.z0, R.x0 + WT / 2 + t, sk, R.z1, 'nx ny');
    b.box(R.x1 - WT / 2 - t, 0, R.z0, R.x1 - WT / 2, sk, R.z1, 'px ny');
  }
  for (const [axis, at, , , ops] of WALLS) for (const o of ops) {
    if (o[2] > 0) continue; const fw = .07, fd = WT + .04;
    if (axis === 'z') { b.box(o[0] - fw, 0, at - fd / 2, o[0], o[3] + fw, at + fd / 2); b.box(o[1], 0, at - fd / 2, o[1] + fw, o[3] + fw, at + fd / 2); b.box(o[0], o[3], at - fd / 2, o[1], o[3] + fw, at + fd / 2); }
    else { b.box(at - fd / 2, 0, o[0] - fw, at + fd / 2, o[3] + fw, o[0]); b.box(at - fd / 2, 0, o[1], at + fd / 2, o[3] + fw, o[1] + fw); b.box(at - fd / 2, o[3], o[0], at + fd / 2, o[3] + fw, o[1]); }
  }
  // rugs
  b.set({ tile: T.rug, col: [1, 1, 1], uv: 2 }); b.box(RUGS[0].x0, 0, RUGS[0].z0, RUGS[0].x1, .012, RUGS[0].z1, 'ny');
  b.set({ tile: T.runner, uvUnit: [1, 8] }); b.box(RUGS[1].x0, 0, RUGS[1].z0, RUGS[1].x1, .012, RUGS[1].z1, 'ny'); b.set({ uvUnit: null, uv: 1 });
  b.set({ tile: T.carpetDark, uv: 2 }); b.box(RUGS[2].x0, 0, RUGS[2].z0, RUGS[2].x1, .015, RUGS[2].z1, 'ny'); b.set({ uv: 1 });

  // ---------------------------------------------------------------- windows: frames, sills, curtains, snow on the outer sill
  for (const W of WINDOWS) {
    const fw = .06, d = WT + .06, mid = (W.a + W.b) / 2;
    const bx = (a0, y0, a1, y1, dd = d, off = 0) => W.axis === 'z' ? b.box(a0, y0, W.at - dd / 2 + off, a1, y1, W.at + dd / 2 + off) : b.box(W.at - dd / 2 + off, y0, a0, W.at + dd / 2 + off, y1, a1);
    b.set({ tile: T.woodLight, col: [.95, .93, .9] });
    bx(W.a, W.y0 - .02, W.b, W.y0 + fw, d + .12, -W.out * .06);            // sill
    bx(W.a, W.y1 - fw, W.b, W.y1); bx(W.a, W.y0, W.a + fw, W.y1); bx(W.b - fw, W.y0, W.b, W.y1);
    bx(mid - .025, W.y0, mid + .025, W.y1, .05);                           // mullions
    bx(W.a, (W.y0 + W.y1) / 2 - .02, W.b, (W.y0 + W.y1) / 2 + .02, .05);
    b.set({ tile: T.snow, col: [.95, .95, 1] });                           // snow drift on the outer sill and in the corners
    const so = W.out * (WT / 2 + .05);
    bx(W.a + .02, W.y0 - .12, W.b - .02, W.y0 - .02 + .07, .14, so);
    bx(W.a + fw, W.y0 + fw, W.a + .22, W.y0 + .1, .03, W.out * .03); bx(W.b - .25, W.y0 + fw, W.b - fw, W.y0 + .09, .03, W.out * .03);
    if (W.id !== 'hallWin') {                                              // curtains, tied back
      b.set({ tile: T.curtain, col: W.id === 'livingWin' ? C('#8a2a30') : C('#d8d0b0') });
      const cd = W.out * -(WT / 2 + .06);
      bx(W.a - .28, W.y0 - .25, W.a + .02, W.y1 + .15, .06, cd); bx(W.b - .02, W.y0 - .25, W.b + .28, W.y1 + .15, .06, cd);
      b.set({ tile: T.woodLight, col: [.5, .4, .3] }); bx(W.a - .35, W.y1 + .15, W.b + .35, W.y1 + .19, .05, cd);
    }
  }

  // ---------------------------------------------------------------- living room
  // fireplace on the west wall: chimney breast, firebox, mantel, hearth, logs and flames
  b.set({ tile: T.brick, col: [1, 1, 1], uv: 1 });
  b.box(WT / 2, 0, 1.45, .62, CEIL, 1.6); b.box(WT / 2, 0, 3.0, .62, CEIL, 3.15); b.box(WT / 2, .95, 1.6, .62, CEIL, 3.0);
  b.box(WT / 2, 0, 1.6, .22, .95, 3.0, 'nx');
  b.set({ tile: T.soot }); b.box(.22, 0, 1.6, .62, .02, 3.0, 'ny'); b.box(.22, .02, 1.6, .58, .95, 1.62); b.box(.22, .02, 2.98, .58, .95, 3.0); b.box(.22, .9, 1.6, .6, .95, 3.0);
  b.set({ tile: T.brick, col: [.8, .78, .76] }); b.box(.62, 0, 1.35, 1.05, .06, 3.25, 'ny');
  b.set({ tile: T.wood, col: [.75, .6, .5] }); b.box(WT / 2, 1.05, 1.32, .8, 1.13, 3.28);
  solid(0, 1.3, 1.05, 3.3, 0, CEIL);
  b.set({ tile: T.bark, col: [.8, .7, .6] });
  b.at(.42, .03, 2.3, 0, () => { b.cbox(0, .06, -.15, .5, .1, .12); b.cbox(0, .06, .15, .5, .1, .12); b.at(0, .14, 0, .5, () => b.cbox(0, 0, 0, .12, .1, .5)); });
  b.set({ tile: T.flat, emis: GRP.fire });
  b.with({ col: C('#ff8a30') }, () => { b.cyl(.42, .12, 2.18, .11, 0, .42, 4); b.cyl(.42, .12, 2.4, .1, 0, .34, 4, 'b', .4); });
  b.with({ col: C('#ffd060') }, () => { b.cyl(.44, .12, 2.3, .09, 0, .5, 4, 'b', .8); b.cyl(.4, .12, 2.06, .06, 0, .22, 4); b.cyl(.4, .12, 2.55, .06, 0, .2, 4); });
  b.with({ col: C('#ff4010') }, () => b.box(.25, .03, 1.75, .58, .06, 2.85, 'ny'));
  b.set({ emis: 0 });
  // mantel things: two candlesticks, a clock-shaped ornament and the family photo above
  b.set({ tile: T.flat, col: C('#c8a040') }); b.cyl(.45, 1.13, 1.55, .03, .03, .22, 5); b.cyl(.45, 1.13, 3.05, .03, .03, .22, 5);
  b.set({ col: C('#f0e8d0') }); b.cyl(.45, 1.35, 1.55, .018, .018, .12, 4); b.cyl(.45, 1.35, 3.05, .018, .018, .12, 4);
  b.set({ tile: T.photo, col: [1, 1, 1], uvUnit: [1, 1] }); b.box(.62, 1.4, 2.02, .66, 1.96, 2.58, 'nx'); b.set({ uvUnit: null });
  b.set({ tile: T.flat, col: C('#2f5a30') });                              // a garland along the mantel
  for (let i = 0; i < 9; i++) b.cbox(.78, 1.1 - Math.sin(i / 8 * PI) * .06, 1.4 + i * .23, .07, .07, .16);
  things.push({ id: 'mantel', name: 'the mantel', box: [0, 1.04, 1.3, .86, 1.5, 3.3], act: 'mantel' });
  things.push({ id: 'fire', name: 'the fire', box: [0, 0, 1.6, .75, 1.0, 3.0], say: 'The fire crackles. Warm on your face.' });

  // the Christmas tree in the north-east corner, with its bulbs in four colour groups
  const TX = 5.15, TZ = .95;
  b.set({ tile: T.bark, col: [.8, .7, .6] }); b.cyl(TX, 0, TZ, .07, .06, .5, 5);
  b.set({ tile: T.wrap, col: C('#8a2020') }); b.cyl(TX, 0, TZ, .3, .26, .28, 6);                   // pot wrapped in red
  b.set({ tile: T.needles, col: [1, 1, 1] });
  const tiers = [[.38, .8, .9], [.85, .66, .75], [1.3, .5, .62], [1.72, .32, .5]];
  for (const [y, r, h] of tiers) b.cyl(TX, y, TZ, r, 0, h, 8, 'b');
  const bulbsAt = b.count; let bi = 0;
  for (const [y, r, h] of tiers) for (let k = 0; k < 9; k++) {
    const t = .18 + (k % 3) * .26, a = k / 9 * TAU + y * 3, rr = r * (1 - t) + .02, yy = y + h * t;
    const ci = bi % 4, g = [GRP.treeR, GRP.treeG, GRP.treeB, GRP.treeY][ci], die = TREE_DIE[bi++];
    b.set({ tile: T.flat, emis: die ? GRP.die1 + die - 1 : g, col: [[1, .25, .2], [.3, 1, .4], [.35, .5, 1], [1, .85, .3]][ci] });
    b.cbox(TX + Math.sin(a) * rr, yy, TZ - Math.cos(a) * rr, .055, .07, .055);
  }
  b.set({ emis: GRP.star, col: C('#ffd24a') }); b.at(TX, 2.27, TZ, 0, () => { b.cbox(0, 0, 0, .16, .05, .05); b.cbox(0, 0, 0, .05, .16, .05); b.cbox(0, 0, 0, .05, .05, .16); b.at(0, 0, 0, PI / 4, () => b.cbox(0, 0, 0, .12, .12, .04)); });
  b.set({ emis: 0 });
  b.set({ tile: T.flat, col: [.15, .14, .12] });                         // the cord running to the wall socket
  b.box(TX + .2, .005, TZ + .05, 5.9, .02, TZ + .08); b.box(5.88, .005, TZ + .08, 5.91, .02, 1.75);
  b.set({ col: C('#e8e2d0') }); b.box(5.88, .22, 1.66, 5.92, .36, 1.84);
  b.set({ col: [.1, .1, .1] }); b.box(5.84, .26, 1.7, 5.88, .32, 1.8);
  const treeAt = [bulbsAt, b.count];
  // presents under the tree
  const gifts = [[4.75, .55, .36, .3, '#2a5a9a', '#e0c050'], [5.5, .45, .3, .22, '#c03030', '#e8e8e8'], [5.05, 1.5, .4, .2, '#2a7a3a', '#c03030'], [4.6, 1.25, .26, .26, '#e0c050', '#c03030']];
  for (const [x, z, s, h, c1, c2] of gifts) {
    b.set({ tile: T.wrap, col: C(c1) }); b.cbox(x, h / 2, z, s, h, s);
    b.set({ tile: T.flat, col: C(c2) }); b.cbox(x, h / 2 + .002, z, s + .01, h + .01, .05); b.cbox(x, h / 2 + .002, z, .05, h + .01, s + .01);
  }
  solid(4.33, 0, 6, 1.8, 0, 2.3);
  things.push({ id: 'tree', name: 'Christmas tree lights', box: [4.35, 0, .12, 5.95, 2.3, 1.78], hi: treeAt, act: 'tree' });
  things.push({ id: 'socket', name: 'Christmas tree lights', box: [5.75, .15, 1.55, 5.95, .45, 1.95], hi: treeAt, act: 'tree' });

  // sofa facing the fire, coffee table, floor lamp, sideboard with the radio, pictures
  b.set({ tile: T.fabric, col: [1, 1, 1] });
  b.at(3.42, 0, 2.4, -PI / 2, () => {                 // a two-seater, authored facing north, turned to face west
    b.box(-.75, .1, -.42, .75, .44, .42); b.box(-.75, .44, .22, .75, .95, .42); b.box(-.9, .1, -.42, -.72, .66, .42); b.box(.72, .1, -.42, .9, .66, .42);
    b.set({ tile: T.fabric, col: [1.08, 1.05, 1] }); b.box(-.7, .44, -.38, -.02, .54, .2); b.box(.02, .44, -.38, .7, .54, .2);
    b.set({ tile: T.wood, col: [.5, .4, .3] }); for (const x of [-.85, .85]) for (const z of [-.37, .37]) b.cbox(x, .05, z, .06, .1, .06);
  });
  solid(2.98, 1.48, 3.86, 3.32, 0, .95);
  b.set({ tile: T.wood, col: [.85, .7, .55] });
  b.box(1.75, .38, 2.0, 2.25, .44, 2.8); for (const x of [1.79, 2.21]) for (const z of [2.04, 2.76]) b.cbox(x, .19, z, .05, .38, .05);
  b.box(1.8, .1, 2.06, 2.2, .13, 2.74);
  solid(1.73, 1.98, 2.27, 2.82, 0, .44);
  things.push({ id: 'coffeeTable', name: 'the coffee table', box: [1.73, .3, 1.98, 2.27, .62, 2.82], act: 'coffee' });
  // floor lamp in the north-west corner, by the armchair
  b.set({ tile: T.flat, col: C('#3a3028') }); b.cyl(.42, 0, .42, .18, .16, .04, 6); b.cyl(.42, .04, .42, .025, .025, 1.36, 4);
  const lampAt = b.count;
  b.set({ tile: T.curtain, col: C('#e8c890'), emis: GRP.lampL }); b.cyl(.42, 1.32, .42, .26, .16, .3, 6, ''); b.set({ emis: 0 });
  things.push({ id: 'lampL', name: 'the lamp', box: [.12, 0, .12, .72, 1.65, .72], hi: [lampAt, b.count], act: 'lampL' });
  solid(.2, .2, .64, .64, 0, 1.6);
  // sideboard against the hall wall, with the radio
  b.set({ tile: T.wood, col: [.8, .62, .46] }); b.box(3.2, .1, 4.12, 4.7, .82, 4.52); b.set({ col: [.6, .46, .34] }); b.box(3.25, .14, 4.1, 3.94, .78, 4.12); b.box(3.96, .14, 4.1, 4.65, .78, 4.12);
  for (const x of [3.25, 4.65]) b.cbox(x, .05, 4.32, .05, .1, .3);
  solid(3.18, 4.08, 4.72, 4.6, 0, .82);
  const radioAt = b.count;
  b.set({ tile: T.wood, col: [.7, .45, .3] }); b.box(3.55, .82, 4.22, 4.15, 1.15, 4.48);
  b.set({ tile: T.grille, col: [1, 1, 1] }); b.box(3.6, .86, 4.205, 3.92, 1.1, 4.22, 'pz px nx py ny');
  b.set({ tile: T.flat, col: C('#ffcf70'), emis: GRP.radio }); b.box(3.96, .98, 4.205, 4.11, 1.06, 4.22, 'pz px nx py ny'); b.set({ emis: 0 });
  b.set({ col: C('#2a2018') }); b.cyl(4.0, .9, 4.21, .025, .025, .02, 5); b.cyl(4.08, .9, 4.21, .025, .025, .02, 5);
  b.set({ col: [.7, .7, .72] }); b.box(4.05, 1.15, 4.4, 4.07, 1.5, 4.42);
  things.push({ id: 'radio', name: 'the radio', box: [3.5, .8, 4.15, 4.2, 1.2, 4.5], hi: [radioAt, b.count], act: 'radio' });
  sources.radio = [3.85, 1.0, 4.3]; sources.fire = [.5, .4, 2.3];
  // a framed picture and the window bench
  b.set({ tile: T.photo, col: [.9, .9, .9], uvUnit: [1, 1] }); b.box(4.85, 1.35, 4.5, 5.45, 1.85, 4.52, 'pz'); b.set({ uvUnit: null });
  // a small armchair by the window
  b.set({ tile: T.fabric, col: C('#a06a50') });
  b.at(1.2, 0, 1.0, PI * .75, () => { b.box(-.4, .1, -.38, .4, .42, .38); b.box(-.4, .42, .22, .4, .9, .38); b.box(-.48, .1, -.38, -.34, .6, .38); b.box(.34, .1, -.38, .48, .6, .38); });
  solid(.75, .55, 1.65, 1.45, 0, .9);

  // ---------------------------------------------------------------- kitchen
  // fridge with the note, against the north wall at the west end
  const fridgeAt = b.count;
  b.set({ tile: T.enamel, col: [1, 1, 1] }); b.box(6.12, 0, WT / 2, 6.85, 1.8, .78); b.set({ col: [.9, .9, .9] }); b.box(6.14, 1.18, .78, 6.83, 1.2, .8);
  b.set({ tile: T.flat, col: [.55, .55, .58] }); b.box(6.76, .6, .78, 6.8, 1.1, .84); b.box(6.76, 1.3, .78, 6.8, 1.6, .84);
  b.set({ tile: T.calendar, col: [1, 1, 1], uvUnit: [1, 1] }); b.box(6.2, .7, .78, 6.5, 1.05, .785, 'nz px nx py ny');
  const noteAt = b.count;
  b.set({ tile: T.note, uvUnit: [1, 1] }); b.box(6.28, 1.3, .78, 6.6, 1.62, .79, 'nz px nx py ny'); b.set({ uvUnit: null });
  b.set({ tile: T.flat, col: C('#d03030') }); b.cbox(6.44, 1.6, .795, .04, .04, .02);
  things.push({ id: 'note', name: 'the note', box: [6.2, 1.2, .7, 6.7, 1.7, .9], hi: [noteAt, b.count], act: 'note' });
  things.push({ id: 'fridge', name: 'the fridge', box: [6.12, 0, .1, 6.85, 1.15, .82], hi: [fridgeAt, noteAt], act: 'fridge', say: 'Milk, butter, a jar of herring. Mum stocked up.' });
  solid(6.08, 0, 6.9, .82);
  sources.fridge = [6.5, .3, .5];
  // counters along the north wall (with the oven) and the east wall (with the sink under the window)
  const counter = (x0, z0, x1, z1, front) => {
    b.set({ tile: T.woodLight, col: C('#9ab0a0') }); b.box(x0, .1, z0, x1, .86, z1);
    b.set({ tile: T.flat, col: [.2, .18, .16] }); b.box(x0 + (front === 'w' ? .05 : 0), 0, z0 + (front === 'n' ? 0 : .05), x1 - (front === 'w' ? 0 : 0), .1, z1 - (front === 'n' ? .05 : 0));
    b.set({ tile: T.counter, col: [1, 1, 1] }); b.box(x0 - (front === 'w' ? .03 : 0), .86, z0, x1, .9, z1 + (front === 'n' ? .03 : 0));
  };
  counter(6.9, WT / 2, 10 - WT / 2, .64, 'n'); counter(9.36, .64, 10 - WT / 2, 3.7, 'w');
  b.set({ tile: T.flat, col: C('#7a9080') });                         // cabinet door lines
  for (let x = 7.0; x < 9.8; x += .6) b.box(x, .14, .64, x + .02, .82, .655);
  for (let z = .75; z < 3.6; z += .6) b.box(9.345, .14, z, 9.36, .82, z + .02);
  b.set({ col: [.75, .75, .7] }); for (let x = 7.25; x < 9.8; x += .6) b.box(x, .7, .655, x + .1, .72, .675);
  solid(6.9, 0, 10, .68, 0, .9); solid(9.32, .64, 10, 3.72, 0, .9);
  // the oven in the north counter
  b.set({ tile: T.enamel, col: [.92, .9, .86] }); b.box(7.55, .1, .6, 8.25, .86, .665);
  b.set({ tile: T.flat, col: [.12, .06, .025], emis: GRP.oven }); b.box(7.65, .28, .665, 8.15, .62, .67, 'nz px nx py ny'); b.set({ emis: 0 });
  b.set({ col: [.7, .7, .7] }); b.box(7.65, .68, .665, 8.15, .7, .7);
  b.set({ col: [.15, .15, .15] }); for (const [x, z] of [[7.72, .2], [8.08, .2], [7.72, .45], [8.08, .45]]) b.cyl(x, .9, z, .09, .09, .01, 6, 't');
  things.push({ id: 'oven', name: 'the oven', box: [7.5, .1, .1, 8.3, .95, .72], act: 'oven', say: 'The oven, still warm from dinner.' });
  things.push({ id: 'tray', name: 'the cookies', box: [8.4, .88, .12, 9.0, 1.02, .55], act: 'tray' });
  sources.oven = [7.9, .5, .6];
  // tiles behind the counters and upper cabinets
  b.set({ tile: T.tilewall, col: [1, 1, 1] }); b.box(6.9, .9, WT / 2, 10 - WT / 2, 1.5, WT / 2 + .01, 'nz'); b.box(10 - WT / 2 - .01, .9, .64, 10 - WT / 2, 1.05, 3.7, 'px');
  b.set({ tile: T.woodLight, col: C('#9ab0a0') }); b.box(6.9, 1.5, WT / 2, 10 - WT / 2, 2.2, .42);
  b.set({ tile: T.flat, col: C('#7a9080') }); for (let x = 7.5; x < 9.8; x += .6) b.box(x, 1.54, .42, x + .02, 2.16, .43);
  // the sink under the window, the tap, a dish rack
  b.set({ tile: T.flat, col: [.7, .72, .75] }); b.box(9.45, .8, 1.7, 9.85, .905, 2.7, 'py'); b.set({ col: [.35, .36, .38] }); b.box(9.5, .8, 1.75, 9.8, .81, 2.65, 'ny');
  b.set({ col: [.75, .76, .8] }); b.cyl(9.86, .9, 2.2, .02, .02, .3, 4); b.box(9.66, 1.17, 2.18, 9.88, 1.2, 2.22);
  sources.tap = [9.7, 1.0, 2.2];
  things.push({ id: 'sink', name: 'the sink', box: [9.4, .8, 1.65, 9.9, 1.25, 2.75], say: 'Drip. Drip. You turn the tap tighter.' });
  // the table and two chairs
  b.set({ tile: T.wood, col: [.95, .85, .7] }); b.box(7.1, .72, 2.55, 8.1, .76, 3.35);
  for (const x of [7.16, 8.04]) for (const z of [2.61, 3.29]) b.cbox(x, .36, z, .05, .72, .05);
  const chair = (x, z, ry) => b.at(x, 0, z, ry, () => { b.set({ tile: T.wood, col: [.8, .6, .4] }); b.box(-.21, .44, -.21, .21, .48, .21); for (const cx of [-.18, .18]) for (const cz of [-.18, .18]) b.cbox(cx, .22, cz, .04, .44, .04); b.box(-.21, .48, .17, .21, .95, .21); });
  chair(7.6, 2.25, PI); chair(7.6, 3.65, 0);
  b.set({ tile: T.flat, col: C('#b03030') }); b.cyl(7.6, .76, 2.95, .14, .12, .05, 6);    // a bowl of apples
  b.set({ col: C('#d04030') }); b.cbox(7.55, .83, 2.92, .07, .07, .07); b.cbox(7.65, .83, 2.98, .07, .07, .07);
  solid(6.95, 1.95, 8.25, 3.95, 0, .95);
  things.push({ id: 'kitchenTable', name: 'the kitchen table', box: [7.1, .7, 2.55, 8.1, .95, 3.35], act: 'table' });
  // the kitchen pendant lamp and a wall calendar-clock
  b.set({ tile: T.flat, col: [.2, .2, .2] }); b.box(7.99, 2.3, 2.29, 8.01, CEIL, 2.31);
  const lampKAt = b.count; b.set({ col: C('#f0e0b0'), emis: GRP.lampK }); b.cyl(8.0, 2.08, 2.3, .28, .07, .22, 6, 'b'); b.set({ emis: 0 });
  // the kitchen light switch, in the corner by the hall wall
  const swK = b.count; b.set({ col: C('#e8e2d0') }); b.box(9.35, 1.15, 4.5, 9.47, 1.31, 4.52); b.set({ col: [.4, .38, .35] }); b.box(9.39, 1.2, 4.49, 9.43, 1.26, 4.5);
  things.push({ id: 'switchK', name: 'the kitchen light', box: [9.25, 1.05, 4.35, 9.55, 1.4, 4.55], hi: [swK, b.count], act: 'lampK', also: [lampKAt, swK] });
  things.push({ id: 'lampK', name: 'the kitchen light', box: [7.7, 2.05, 2.0, 8.3, 2.32, 2.6], hi: [lampKAt, swK], act: 'lampK', far: 1 });

  // ---------------------------------------------------------------- hallway
  // the front door (solid wood, its own mesh so it can swing: buildFrontDoor)
  things.push({ id: 'frontDoor', name: 'the front door', box: [4.5, 0, 6.85, 5.5, 2.1, 7.0], act: 'frontDoor' });
  // bedroom (west) and bathroom (east) doors, closed
  b.set({ tile: T.door, col: [1, .95, .9], uvUnit: [1, 2] }); b.box(-.02, 0, 5.32, .05, 2.03, 6.28, 'nx'); b.box(9.95, 0, 5.32, 10.02, 2.03, 6.28, 'px'); b.set({ uvUnit: null });
  b.set({ tile: T.flat, col: C('#c8a040') }); b.cbox(.08, 1.0, 6.15, .05, .06, .06); b.cbox(9.92, 1.0, 6.15, .05, .06, .06);
  things.push({ id: 'bedroom', name: 'your room', box: [0, 0, 5.3, .12, 2.05, 6.3], act: 'bedroom', say: "Your room. Not until everything's ready for Santa.", sound: 'rattle' });
  things.push({ id: 'bathroom', name: 'the bathroom', box: [9.88, 0, 5.3, 10, 2.05, 6.3], say: 'The bathroom. Nothing to do in there.', sound: 'rattle' });
  // coat rack by the front door with two coats and a scarf
  b.set({ tile: T.wood, col: [.7, .55, .4] }); b.cyl(3.95, 0, 6.72, .16, .14, .04, 6); b.cyl(3.95, 0, 6.72, .025, .025, 1.75, 4);
  b.set({ tile: T.fabric, col: C('#2a3a5a') }); b.box(3.8, .9, 6.6, 4.08, 1.68, 6.82);
  b.set({ col: C('#7a2a2a') }); b.box(3.9, .7, 6.74, 4.12, 1.65, 6.92);
  b.set({ tile: T.knit, col: C('#d0c050') }); b.box(3.86, 1.2, 6.58, 3.92, 1.7, 6.64);
  solid(3.75, 6.5, 4.15, 6.95, 0, 1.8);
  // the closet on the hall side of the north wall
  b.set({ tile: T.woodLight, col: [.95, .9, .82] }); b.box(3.0, 0, 4.68, 4.5, 2.15, 5.25);
  b.set({ tile: T.flat, col: [.55, .45, .35] }); b.box(3.74, .05, 5.25, 3.76, 2.1, 5.26); b.box(3.05, 2.05, 5.25, 4.45, 2.07, 5.26);
  b.set({ col: C('#c8a040') }); b.cbox(3.66, 1.05, 5.27, .03, .14, .03); b.cbox(3.84, 1.05, 5.27, .03, .14, .03);
  things.push({ id: 'closet', name: 'the closet', box: [3.0, 0, 4.68, 4.5, 2.15, 5.3], act: 'closet', say: 'Coats, boots, and a box of decorations on the top shelf.', sound: 'creak' });
  solid(2.98, 4.6, 4.52, 5.28, 0, 2.15);
  // the wall clock (its pendulum swings: a separate moving mesh) and the phone table
  b.set({ tile: T.wood, col: [.6, .42, .28] }); b.box(6.0, 1.05, 4.68, 6.44, 2.0, 4.8);
  b.set({ tile: T.clock, col: [1, 1, 1], uvUnit: [1, 1] }); b.box(6.04, 1.56, 4.8, 6.4, 1.92, 4.81, 'nz px nx py ny'); b.set({ uvUnit: null });
  b.set({ tile: T.glass, col: [.6, .6, .7] }); b.box(6.08, 1.12, 4.8, 6.36, 1.5, 4.805, 'nz px nx py ny');
  b.set({ tile: T.flat, col: [.1, .08, .06] }); b.at(6.22, 1.74, 4.815, 0, () => { b.box(-.006, -.12, 0, .006, .008, .004); for (let i = 0; i < 4; i++) b.cbox(-.018 * i, .018 * i, .002, .014, .014, .004); });   // half past ten
  things.push({ id: 'clock', name: 'the clock', box: [5.95, 1.0, 4.68, 6.5, 2.05, 4.9], say: "Half past ten. Mum and Dad's flight was meant to land at six." });
  sources.clock = [6.22, 1.6, 4.85];
  b.set({ tile: T.wood, col: [.75, .58, .42] }); b.box(6.8, .72, 4.68, 7.55, .76, 5.08); for (const x of [6.84, 7.51]) for (const z of [4.72, 5.04]) b.cbox(x, .36, z, .04, .72, .04);
  const phoneAt = b.count;
  b.set({ tile: T.flat, col: C('#2a2a2a') }); b.box(7.0, .76, 4.76, 7.3, .86, 4.98); b.box(6.98, .88, 4.8, 7.32, .93, 4.88); b.cbox(6.99, .88, 4.84, .06, .06, .1); b.cbox(7.31, .88, 4.84, .06, .06, .1);
  b.set({ col: [.85, .85, .8] }); b.cyl(7.15, .86, 4.92, .06, .06, .005, 8, 't');
  things.push({ id: 'phone', name: 'the phone', box: [6.95, .74, 4.72, 7.35, .98, 5.02], hi: [phoneAt, b.count], say: 'No dial tone. The storm must have taken the line.', sound: 'phone' });
  solid(6.78, 4.6, 7.57, 5.1, 0, .9);
  // hall lamp and its switch by the front door
  b.set({ tile: T.flat, col: [.2, .2, .2] }); b.box(4.99, 2.32, 5.79, 5.01, CEIL, 5.81);
  const lampHAt = b.count; b.set({ col: C('#f0d8a8'), emis: GRP.lampH }); b.cyl(5.0, 2.2, 5.8, .2, .2, .14, 6); b.cyl(5.0, 2.16, 5.8, .14, .2, .04, 6, ''); b.set({ emis: 0 });
  const swH = b.count; b.set({ col: C('#e8e2d0') }); b.box(5.7, 1.15, 6.9, 5.82, 1.31, 6.92); b.set({ col: [.4, .38, .35] }); b.box(5.74, 1.2, 6.89, 5.78, 1.26, 6.9);
  things.push({ id: 'switchH', name: 'the hall light', box: [5.62, 1.05, 6.75, 5.9, 1.4, 6.95], hi: [swH, b.count], act: 'lampH', also: [lampHAt, swH] });
  // a living room switch by its doorway, for the floor lamp
  const swL = b.count; b.set({ col: C('#e8e2d0') }); b.box(2.13, 1.15, 4.5, 2.25, 1.31, 4.52); b.set({ col: [.4, .38, .35] }); b.box(2.17, 1.2, 4.49, 2.21, 1.26, 4.5);
  things.push({ id: 'switchL', name: 'the lamp', box: [2.05, 1.05, 4.35, 2.35, 1.4, 4.55], hi: [swL, b.count], act: 'lampL', also: [lampAt, lampAt] });
  // boots on the mat, melting snow
  b.set({ tile: T.flat, col: C('#3a2a20') }); b.box(4.6, 0, 6.5, 4.75, .22, 6.75); b.box(4.8, 0, 6.48, 4.95, .22, 6.73);
  b.set({ col: [.85, .9, 1] }); b.box(4.62, .015, 6.42, 4.95, .02, 6.5);

  return { data: b.out(), colliders, things, sources };
}

// the front door, knob and letter slot, authored with its hinge (west edge, at FRONT_HINGE) at the origin
const FRONT_HINGE = [4.52, 6.985];
function buildFrontDoor() {
  const b = new Builder(() => 2, null), C = h => hex(h);
  b.set({ room: 2, tile: T.door, col: [1, 1, 1], uvUnit: [1, 2] }); b.box(0, 0, -.035, .96, 2.08, .035); b.set({ uvUnit: null });
  b.set({ tile: T.flat, col: C('#c8a040') }); b.cbox(.84, 1.0, -.055, .06, .06, .05); b.box(.33, .85, -.04, .63, .9, -.035);
  b.cbox(.84, 1.0, .055, .06, .06, .05);
  return b.out();
}
// ---- what the evening leaves behind, drawn once it has happened
// wet boot prints, too big, from the front door down the hall to the living room doorway, snow melting off the first ones
function buildBootprints() {
  const b = new Builder(() => 2, null), pts = [[5.0, 6.72], [3.4, 6.25], [2.3, 5.55], [1.5, 4.7]];
  b.set({ room: 2, tile: T.flat });
  let side = 1, carry = 0, n = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / len, dz = (z1 - z0) / len, ry = Math.atan2(-dx, dz);
    for (let s = carry; s < len; s += .42) {
      const x = x0 + dx * s - dz * .1 * side, z = z0 + dz * s + dx * .1 * side;
      b.at(x, .022, z, ry, () => {
        b.set({ col: [.22, .25, .32], emis: GRP.frost }); b.box(-.065, 0, -.02, .065, .003, .2); b.box(-.055, 0, -.16, .055, .003, -.05);   // sole, heel: meltwater catching the light
        if (n < 4) { b.set({ col: [.8, .85, .95], emis: GRP.frost }); b.box(-.03, 0, .05, .02, .012, .1); b.box(.01, 0, -.13, .04, .01, -.09); }   // snow off the boots
        b.set({ emis: 0 });
      });
      side = -side; n++; carry = s + .42 - len;
    }
  }
  return b.out();
}
// handprints on the living room window, from outside: big palms, long fingers, smears running down
function buildHandprints() {
  const b = new Builder(() => 0, null);
  b.set({ room: 0, tile: T.flat, col: [.62, .68, .76], emis: GRP.wet });
  // x, y, size, which way the hand leans (-1 left, 1 right), how far the smears ran
  for (const [x, y, s, lean, run] of [[1.78, 1.6, .9, -1, .16], [2.1, 1.78, 1, 0, .07], [2.86, 1.66, .95, 1, .2], [3.18, 1.5, .85, 1, .04]]) {
    const z0 = .004, z1 = .007, q = (a, c, w, h) => b.box(x + (a - w / 2) * s, y + c * s, z0, x + (a + w / 2) * s, y + (c + h) * s, z1);
    q(0, -.045, .085, .075); q(0, -.065, .06, .02);                           // palm, its heel
    for (const [fx, fh] of [[-.034, .06], [-.011, .072], [.012, .068], [.034, .052]]) q(fx + lean * (fh * .25), .035 + fh * .1, .013, fh);   // long fingers, splayed
    q(-.058 * (lean >= 0 ? 1 : -1), -.01, .016, .04);                         // thumb
    if (run > .05) { q(-.018, -.065 - run, .009, run); q(.022, -.065 - run * .6, .008, run * .6); }   // meltwater running down
  }
  return b.out();
}
// the family photo above the fireplace, once the cookies are eaten: someone stands behind them now
function buildPhoto2() {
  const b = new Builder(() => 0, null);
  b.set({ room: 0, tile: T.photo2, col: [1, 1, 1], uvUnit: [1, 1] }); b.box(.662, 1.4, 2.02, .666, 1.96, 2.58, 'nx');
  return b.out();
}

// ---- the evening's props: small meshes drawn where the story puts them (counter, oven, tables,
// mantel, under the tree, or in your hands). Authored at the origin, resting on y = 0.
function buildProps() {
  const P = {}, C = h => hex(h), mk = fn => { const b = new Builder(() => 0, null); b.set({ room: 0, tile: T.flat, uv: 1 }); fn(b); return b.out(); };
  P.dough = mk(b => {                                   // a baking tray of pale dough rounds
    b.set({ col: [.55, .56, .6] }); b.box(-.25, 0, -.17, .25, .02, .17); b.box(-.25, .02, -.17, .25, .035, -.155); b.box(-.25, .02, .155, .25, .035, .17);
    b.set({ col: C('#e8d6b0') }); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.cyl(-.18 + i * .12, .02, -.1 + j * .1, .038, .03, .025, 6, 't');
  });
  P.plate = mk(b => {                                   // a plate of warm cookies
    b.set({ col: C('#f2eee4') }); b.cyl(0, 0, 0, .12, .14, .015, 8);
    b.set({ col: C('#c98a42') }); for (const [x, z, y] of [[-.05, -.03, .015], [.05, -.02, .015], [0, .05, .015], [.01, 0, .03]]) b.cyl(x, y, z, .048, .048, .014, 7);
    b.set({ col: C('#4a2a18') }); for (const [x, z] of [[-.06, -.02], [.04, -.03], [.02, .01], [-.01, .04]]) b.cbox(x, .046, z, .014, .006, .014);
  });
  P.glass = mk(b => { b.set({ col: C('#f4f2ea') }); b.cyl(0, 0, 0, .034, .04, .14, 7); b.set({ col: [1.1, 1.1, 1.06] }); b.cyl(0, .14, 0, .034, .034, .004, 7, 't'); });
  P.crumbs = mk(b => {                                  // the same plate, eaten: crumbs and half a cookie
    b.set({ col: C('#f2eee4') }); b.cyl(0, 0, 0, .12, .14, .015, 8);
    b.set({ col: C('#c98a42') }); b.at(.03, .015, .02, .6, () => b.box(-.045, 0, -.02, .02, .014, .03));
    for (const [x, z] of [[-.05, -.03], [-.02, .05], [.06, -.05], [-.07, .03], [.01, -.06], [.05, .05]]) b.cbox(x, .018, z, .012, .006, .012);
  });
  P.glassEmpty = mk(b => { b.set({ col: C('#b8c0c8') }); b.cyl(0, 0, 0, .034, .04, .14, 7, 'b'); b.set({ col: C('#f4f2ea') }); b.cyl(0, .005, 0, .036, .036, .01, 7, 't'); });
  P.stocking = mk(b => {                                // hangs from y = 0, flat in the x-y plane, the foot toward +x
    b.set({ tile: T.knit, col: C('#e8e2d6') }); b.box(-.075, -.09, -.035, .075, 0, .035);
    b.set({ tile: T.knit, col: C('#b8202a') }); b.box(-.06, -.36, -.028, .06, -.09, .028); b.box(-.06, -.46, -.028, .15, -.33, .028);
    b.set({ col: C('#e8e2d6') }); b.box(.09, -.46, -.03, .155, -.37, .03); b.box(-.065, -.47, -.03, -.005, -.4, .03);
    b.set({ tile: T.flat, col: C('#1f6a34') }); b.box(-.04, -.25, -.032, .04, -.17, -.028);
  });
  P.present = mk(b => {                                 // your present, wrapped in purple with a gold ribbon
    b.set({ tile: T.wrap, col: C('#6a3aa0') }); b.cbox(0, .12, 0, .34, .24, .3);
    b.set({ tile: T.flat, col: C('#e8c040') }); b.cbox(0, .121, 0, .35, .245, .05); b.cbox(0, .121, 0, .05, .245, .31);
    b.at(0, .25, 0, PI / 4, () => { b.cbox(-.05, 0, 0, .08, .05, .03); b.cbox(.05, 0, 0, .08, .05, .03); });
  });
  return P;
}
// where the props rest in the house: [x, y, z, ry]
const PROP_AT = {
  doughCounter: [8.7, .9, .33, 0], plateTable: [7.82, .76, 2.78, .3], glassTable: [7.32, .76, 2.8, 0],
  plateFire: [1.98, .44, 2.25, .5], glassFire: [2.06, .44, 2.62, 0], stocking: [.83, 1.1, 2.82, -PI / 2], present: [5.48, 0, 1.56, .25],
};
