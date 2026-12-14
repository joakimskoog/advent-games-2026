// =====================================================================================
//  The world: one round diorama clearing on a plinth. The path, the trails, the frozen pond,
//  the cabin (walls, door, porch, the room inside), trees, props, colliders (circles and wall
//  segments), the ground height, surfaces, the places you can interact with, and the shadow
//  casters baked into the moonlight. DOM-free (the Node tests load it).
// =====================================================================================
const DISC_R = 26;                     // the walkable top of the plinth
// the snow globe's glass: a sphere around the clearing, meeting the wooden base at y0 (radius r0 there)
const GLOBE = { cy: 3, r: 28.2, y0: -2.2 }; GLOBE.r0 = Math.sqrt(GLOBE.r * GLOBE.r - (GLOBE.y0 - GLOBE.cy) ** 2);
const CABIN = { hx: 3.2, hz: 2.5, wall: .3, eave: 2.7, ridge: 4.5, floor: .32, doorX: 1.3, doorW: 1.5, doorH: 2.05 };
{ const c = toW(0, 12.5); CABIN.x = c.x; CABIN.z = c.z; }
const POND = (() => { const c = toW(-12, -3.5); return { x: c.x, z: c.z, rx: 6.2, rz: 4.6, rot: .55 }; })();
// the path up from the bottom edge (map coordinates), ending on the porch steps
const PATH_M = [[3.8, -26.5], [3.6, -22], [1.0, -17.6], [-2.2, -14.0], [-1.6, -9.6], [2.2, -5.9], [2.7, -1.6], [0.2, 2.2], [-1.6, 5.6]];
const TRAILS_M = [
  [[2.6, -1.4], [-1.5, -.2], [-5.5, 1.4], [-9.5, 3.0], [-12.6, 4.6]],          // to the woodpile, along the top of the pond
  [[2.2, -5.6], [5.8, -3.6], [9.6, -.6], [12.2, 3.4], [13.6, 7.0]],            // to the old sled
];
const SPOTS_M = {   // where the things you can interact with stand
  sign: [1.0, -20.6], lamp: [6.0, -21.4], bell: [-4.9, -12.6], robin: [6.2, -9.6], snowman: [6.4, 1.6],
  rabbit: [13.4, -9.4], sled: [14.6, 8.6], woodpile: [-14.0, 5.6], shed: [-16.4, 7.6], bigPine: [16.9, 10.6], gardenPine: [-4.3, 10.9],
  // the hand-made ornaments, the snow-angel field and the bench under the stars (at the far edge, looking out)
  cane: [4.6, -16.6], bow: [17.5, -4.5], bauble: [-13.6, -4.4], angel: [-10.5, -12.0], bench: [6.5, 20.6],
};
const PL = { speed: 3.0, snowMul: .84, r: .3, accel: 16, decel: 20, iceAccel: 3.0, iceFric: .55, iceMax: 4.8, turn: 14, stride: .56 };

function catmull(pts, step) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(2, Math.ceil(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, t = L ? clamp(((px - ax) * dx + (pz - az) * dz) / L, 0, 1) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
function polyDist(poly, x, z) { let d = 1e9; for (let i = 0; i + 1 < poly.length; i++) d = Math.min(d, segDist(x, z, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1])); return d; }
// the pond as an ellipse value: < 1 inside
function pondE(x, z) {
  const dx = x - POND.x, dz = z - POND.z, c = Math.cos(POND.rot), s = Math.sin(POND.rot);
  const u = dx * c + dz * s, v = -dx * s + dz * c; return (u * u) / (POND.rx * POND.rx) + (v * v) / (POND.rz * POND.rz);
}
const GRID = { x0: -28, n: 224, s: .25 };   // a lookup grid for path distances (fast height and surface queries)

function buildWorld() {
  const W = { circles: [], segs: [], trees: [], rocks: [], bushes: [], fences: [], casters: [], spots: {}, inter: {} };
  const spot = k => { const p = toW(...SPOTS_M[k]); return { x: p.x, z: p.z }; };
  for (const k in SPOTS_M) W.spots[k] = spot(k);
  // ---- the cabin and its door
  const C = CABIN, cx = C.x, cz = C.z;
  W.door = { x: cx + C.doorX, z: cz + C.hz, open: 0 };
  W.porch = { x0: cx - .7, x1: cx + 3.3, z0: cz + C.hz + C.wall / 2, z1: cz + C.hz + 1.7, y: .3 };
  const doorFront = toM(W.door.x, W.porch.z1 + .9);
  // ---- path and trails (world coordinates), and the distance grid
  W.path = catmull([...PATH_M, [doorFront.mx, doorFront.my]], .5).map(([mx, my]) => { const p = toW(mx, my); return [p.x, p.z]; });
  W.trails = TRAILS_M.map(t => catmull(t, .5).map(([mx, my]) => { const p = toW(mx, my); return [p.x, p.z]; }));
  // distances to the path and trails, only near them (further than 3 m reads as 99)
  W.pathD = new Float32Array(GRID.n * GRID.n).fill(99); W.trailD = new Float32Array(GRID.n * GRID.n).fill(99);
  const stamp = (arr, poly) => {
    for (let k = 0; k + 1 < poly.length; k++) {
      const [ax, az] = poly[k], [bx, bz] = poly[k + 1];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - 3 - GRID.x0) / GRID.s)), i1 = Math.min(GRID.n - 1, Math.floor((Math.max(ax, bx) + 3 - GRID.x0) / GRID.s));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - 3 - GRID.x0) / GRID.s)), j1 = Math.min(GRID.n - 1, Math.floor((Math.max(az, bz) + 3 - GRID.x0) / GRID.s));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = segDist(GRID.x0 + (i + .5) * GRID.s, GRID.x0 + (j + .5) * GRID.s, ax, az, bx, bz); if (d < 3 && d < arr[j * GRID.n + i]) arr[j * GRID.n + i] = d; }
    }
  };
  stamp(W.pathD, W.path); for (const tr of W.trails) stamp(W.trailD, tr);
  W.start = (() => { const p = toW(3.3, -21.8); return { x: p.x, z: p.z, heading: PI * .75 - .5 }; })();   // facing the camera, to say hello
  // walls: segments (with a gap for the door) in the cabin's frame
  const wx0 = cx - C.hx, wx1 = cx + C.hx, wz0 = cz - C.hz, wz1 = cz + C.hz, r = C.wall / 2;
  const dl = W.door.x - C.doorW / 2, dr = W.door.x + C.doorW / 2;
  W.segs.push({ ax: wx0, az: wz0, bx: wx1, bz: wz0, r, kind: 'wall' }, { ax: wx0, az: wz0, bx: wx0, bz: wz1, r, kind: 'wall' }, { ax: wx1, az: wz0, bx: wx1, bz: wz1, r, kind: 'wall' },
    { ax: wx0, az: wz1, bx: dl, bz: wz1, r, kind: 'wall' }, { ax: dr, az: wz1, bx: wx1, bz: wz1, r, kind: 'wall' });
  // chimney outside the north wall, porch posts, the room's furniture
  W.circles.push({ x: cx + .8, z: wz0 - .55, r: .75, kind: 'chimney' });
  W.circles.push({ x: W.porch.x0 + .15, z: W.porch.z1 - .15, r: .14, kind: 'post' }, { x: W.porch.x1 - .15, z: W.porch.z1 - .15, r: .14, kind: 'post' });
  W.room = {
    fire: { x: cx + .7, z: wz0 + .55 }, tree: { x: cx - 2.35, z: wz0 + .95 }, chair: { x: cx + .7, z: cz - .1 }, table: { x: cx - .3, z: cz + .1 },   // the armchair right in front of the hearth (about 1.2 m back), the little table at its side
    shelf: { x: wx0 + .3, z: cz + .2 }, rug: { x: cx + .7, z: cz - .45 },
  };
  { const c = W.room.chair, f = W.room.fire; c.face = Math.atan2(f.x - c.x, -(f.z - c.z)); }   // the armchair faces the fire
  W.segs.push({ ax: cx - .35, az: wz0 + .45, bx: cx + 1.75, bz: wz0 + .45, r: .38, kind: 'fireplace' });
  W.circles.push({ x: W.room.tree.x, z: W.room.tree.z, r: .62, kind: 'tree' }, { x: W.room.chair.x, z: W.room.chair.z, r: .5, kind: 'chair' }, { x: W.room.table.x, z: W.room.table.z, r: .38, kind: 'table' },
    { x: W.room.shelf.x, z: W.room.shelf.z, r: .42, kind: 'shelf' });
  // ---- props
  const sp = W.spots;
  W.circles.push({ x: sp.lamp.x, z: sp.lamp.z, r: .18, kind: 'lamp' }, { x: sp.sign.x, z: sp.sign.z, r: .16, kind: 'sign' });
  W.bellPost = { x: sp.bell.x, z: sp.bell.z }; W.circles.push({ x: sp.bell.x - .55, z: sp.bell.z, r: .14, kind: 'post' }, { x: sp.bell.x + .55, z: sp.bell.z, r: .14, kind: 'post' });
  W.circles.push({ x: sp.robin.x, z: sp.robin.z, r: .16, kind: 'feeder' });
  W.circles.push({ x: sp.sled.x, z: sp.sled.z, r: .7, kind: 'sled' });
  W.circles.push({ x: sp.woodpile.x, z: sp.woodpile.z, r: .85, kind: 'woodpile' });
  W.shed = { x: sp.shed.x, z: sp.shed.z, hx: 1.25, hz: 1.0 };
  W.segs.push({ ax: W.shed.x - .3, az: W.shed.z, bx: W.shed.x + .3, bz: W.shed.z, r: 1.05, kind: 'shed' });
  W.burrow = { x: sp.rabbit.x, z: sp.rabbit.z };
  W.circles.push({ x: sp.rabbit.x - .9, z: sp.rabbit.z - .9, r: .55, kind: 'mound' });
  W.snowmanAt = { x: sp.snowman.x, z: sp.snowman.z };
  // lanterns along the path, on alternating sides
  W.lanterns = [];
  { const P = W.path, L = [0]; for (let k = 1; k < P.length; k++) L.push(L[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
    [.15, .31, .47, .63, .79].forEach((f, i) => {
      const k = Math.max(1, L.findIndex(v => v >= f * L[L.length - 1])), [x0, z0] = P[k - 1], [x1, z1] = P[k], tl = Math.hypot(x1 - x0, z1 - z0) || 1, side = i & 1 ? 1 : -1;
      const x = x0 - (z1 - z0) / tl * 1.4 * side, z = z0 + (x1 - x0) / tl * 1.4 * side; W.lanterns.push({ x, z, y: groundAt(W, x, z) });
    }); }
  for (const l of W.lanterns) W.circles.push({ x: l.x, z: l.z, r: .13, kind: 'lantern' });
  // the bench, facing out over the edge (up the screen); you sit on it from the camera's side
  { const h = -PI / 4, fx = Math.sin(h), fz = -Math.cos(h); W.bench = { x: sp.bench.x, z: sp.bench.z, heading: h, y: groundAt(W, sp.bench.x, sp.bench.z), stand: { x: sp.bench.x - fx * .75, z: sp.bench.z - fz * .75 } };
    W.segs.push({ ax: sp.bench.x - SCR_R[0] * .75, az: sp.bench.z - SCR_R[1] * .75, bx: sp.bench.x + SCR_R[0] * .75, bz: sp.bench.z + SCR_R[1] * .75, r: .26, kind: 'bench' }); }
  // a drift of clean snow by the porch (for the kettle), with a shovel in it; a crate of bird seed by the shed door
  W.drift = { x: W.porch.x1 + 1.35, z: W.porch.z1 - .3 }; W.drift.y = groundAt(W, W.drift.x, W.drift.z); W.circles.push({ x: W.drift.x, z: W.drift.z, r: .55, kind: 'drift' });
  W.crate = { x: W.shed.x - .65, z: W.shed.z + W.shed.hz + .42 }; W.crate.y = groundAt(W, W.crate.x, W.crate.z); W.circles.push({ x: W.crate.x, z: W.crate.z, r: .32, kind: 'crate' });
  W.room.kettle = { x: W.room.fire.x + .8, z: W.room.fire.z + .35 };
  // a short fence by the start and a garden fence west of the cabin
  const fence = (pts) => { for (let i = 0; i + 1 < pts.length; i++) { const a = toW(...pts[i]), b = toW(...pts[i + 1]); W.fences.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z }); W.segs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, r: .12, kind: 'fence' }); } };
  fence([[5.6, -18.6], [4.6, -16.4], [3.1, -14.2], [1.9, -12.4]]);
  fence([[-8.6, 9.0], [-8.4, 12.6], [-7.6, 15.6]]);
  // ---- trees: a ring round the edge and a few clumps, kept off the path, trails, pond, cabin and spots
  const rng = new RNG(1414);
  const clearOf = (x, z, rr) => {
    if (Math.hypot(x, z) > DISC_R - .9) return false;
    const pd = pathDistAt(W, x, z), td = trailDistAt(W, x, z);
    if (pd < 2.1 + rr || td < 1.3 + rr) return false;
    if (pondE(x, z) < 1.35) return false;
    if (x > wx0 - 2.2 - rr && x < wx1 + 2.2 + rr && z > wz0 - 2.4 - rr && z < W.porch.z1 + 2.2 + rr) return false;
    { const bx = x - sp.bench.x, bz = z - sp.bench.z, along = (bx + bz) * SQ2, lat = Math.abs((bx - bz) * SQ2); if (along > -1.5 && along < 9 && lat < 3.4) return false; }   // keep the view of the bench open
    for (const k in sp) if (k !== 'bigPine' && k !== 'gardenPine' && Math.hypot(x - sp[k].x, z - sp[k].z) < 2.6 + rr) return false;
    for (const o of W.circles) if (Math.hypot(x - o.x, z - o.z) < o.r + rr + .5) return false;
    for (const s of W.segs) if (segDist(x, z, s.ax, s.az, s.bx, s.bz) < s.r + rr + .4) return false;
    return true;
  };
  const addTree = (x, z, h, force) => {
    const rr = h * .21;
    if (!force && !clearOf(x, z, rr * .75)) return false;
    const t = { x, z, h, r: rr, seed: rng.next() * 1000 | 0, y: groundAt(W, x, z) }; W.trees.push(t);
    W.circles.push({ x, z, r: Math.max(.3, rr * .45), kind: 'pine' });
    return true;
  };
  addTree(sp.bigPine.x, sp.bigPine.z, 6.4, true);
  addTree(sp.gardenPine.x, sp.gardenPine.z, 2.9, true); W.gardenPine = W.trees[W.trees.length - 1];
  for (let a = 0; a < TAU; a += .24 + rng.next() * .14) {
    const rad = DISC_R - 1.6 - rng.next() * 2.2, x = Math.cos(a) * rad, z = Math.sin(a) * rad, my = toM(x, z).my;
    const low = my < -12;                 // trees near the camera stay small so they don't hide the clearing
    if (low && rng.next() < .45) continue;
    addTree(x, z, low ? 2.0 + rng.next() * 1.1 : 3.6 + rng.next() * 2.4);
    if (!low && rng.next() < .55) { const a2 = a + .1, r2 = rad - 2 - rng.next() * 2; addTree(Math.cos(a2) * r2, Math.sin(a2) * r2, 2.8 + rng.next() * 2); }
  }
  for (const [mx, my, n] of [[-9, -17, 3], [10.5, -16.5, 3], [-19, -7, 3], [-20, 11, 3], [-9, 18, 4], [8, 18, 4], [19.5, -3, 3], [-5.5, -5.5, 1], [8.5, -12.5, 2], [17, 5, 2], [-12.5, 13, 2], [4.5, 10, 1]]) {
    const c = toW(mx, my);
    for (let k = 0, tries = 0; k < n && tries < 30; tries++) { const x = c.x + (rng.next() - .5) * 5, z = c.z + (rng.next() - .5) * 5; if (addTree(x, z, my < -12 ? 2.2 + rng.next() : 2.6 + rng.next() * 2.6)) k++; }
  }
  // rocks and round bushes, scattered
  for (let tries = 0; tries < 400 && W.rocks.length < 16; tries++) {
    const a = rng.next() * TAU, rad = 4 + rng.next() * (DISC_R - 5.5), x = Math.cos(a) * rad, z = Math.sin(a) * rad, s = .3 + rng.next() * .45;
    if (!clearOf(x, z, s)) continue; W.rocks.push({ x, z, s, rot: rng.next() * TAU, y: groundAt(W, x, z) }); W.circles.push({ x, z, r: s * .85, kind: 'rock' });
  }
  for (let tries = 0; tries < 400 && W.bushes.length < 18; tries++) {
    const a = rng.next() * TAU, rad = 3 + rng.next() * (DISC_R - 4.5), x = Math.cos(a) * rad, z = Math.sin(a) * rad, s = .45 + rng.next() * .35;
    if (!clearOf(x, z, s)) continue; W.bushes.push({ x, z, s, y: groundAt(W, x, z), seed: rng.next() * 100 | 0 }); W.circles.push({ x, z, r: s * .8, kind: 'bush' });
  }
  // ---- the things you can interact with (reach: how close you must be)
  const I = W.inter, at = (k, dx = 0, dz = 0) => ({ x: sp[k].x + dx, z: sp[k].z + dz });
  I.sign = { ...at('sign'), reach: 1.5 }; I.bell = { ...at('bell'), reach: 1.7 }; I.robin = { ...at('robin'), reach: 1.9 };
  I.snowman = { ...at('snowman'), reach: 1.9 }; I.rabbit = { ...at('rabbit'), reach: 2.0 }; I.box = { ...at('sled'), reach: 1.8 };
  I.wood = { ...at('woodpile'), reach: 1.9 };
  I.fire = { x: W.room.fire.x, z: W.room.fire.z + .5, reach: 1.6 }; I.tree = { x: W.room.tree.x + .3, z: W.room.tree.z + .3, reach: 1.7 };
  W.lanterns.forEach((l, i) => { I['lant' + i] = { x: l.x, z: l.z, reach: 2.0 }; });
  for (const k of ORN) I[k] = { ...at(k), reach: k === 'bauble' ? 1.8 : 1.6 };
  I.cane.x += SQ2 * 1.5; I.cane.z += SQ2 * 1.5;   // out in the open snow in front of the fence, where you can see it
  I.angel = { ...at('angel'), reach: 1.9 }; I.bench = { x: W.bench.x, z: W.bench.z, reach: 1.7 }; I.drift = { x: W.drift.x, z: W.drift.z, reach: 1.7 }; I.seeds = { x: W.crate.x, z: W.crate.z, reach: 1.6 };
  I.kettle = { x: W.room.kettle.x, z: W.room.kettle.z + .3, reach: 1.3 }; I.chair = { x: W.room.chair.x, z: W.room.chair.z, reach: 1.4 };
  // ---- shadow casters for the baked moonlight: horizontal slices (discs and convex polygons) at a height
  const K = W.casters, disc = (x, z, y, r) => K.push({ d: [x, z, r], y }), poly = (pts, y) => K.push({ p: pts, y });
  for (const t of W.trees) { const y0 = t.y, n = 12; for (let k = 0; k <= n; k++) { const f = k / n, y = y0 + t.h * (.18 + .82 * f); disc(t.x, t.z, y, t.r * (1 - f * .92) * 1.05); } disc(t.x, t.z, y0 + .3, .14); }
  for (let y = .1; y <= C.eave; y += .3) poly([[wx0 - .35, wz0 - .35], [wx1 + .35, wz0 - .35], [wx1 + .35, wz1 + .35], [wx0 - .35, wz1 + .35]], y);
  for (let k = 0; k <= 8; k++) { const f = k / 8, y = C.eave + (C.ridge - C.eave) * f, hz = (C.hz + 1.0) * (1 - f); poly([[wx0 - .8, cz - hz], [wx1 + .8, cz - hz], [wx1 + .8, cz + hz], [wx0 - .8, cz + hz]], y); }
  for (let y = .2; y < C.ridge + 1; y += .3) disc(cx + .8, wz0 - .55, y, .55);
  { const s = W.shed; for (let y = .1; y < 2.4; y += .3) poly([[s.x - s.hx, s.z - s.hz], [s.x + s.hx, s.z - s.hz], [s.x + s.hx, s.z + s.hz], [s.x - s.hx, s.z + s.hz]], y); }
  for (let y = .1; y < .9; y += .2) disc(sp.woodpile.x, sp.woodpile.z, y, .8);
  for (const r of W.rocks) for (let y = .05; y < r.s; y += .12) disc(r.x, r.z, r.y + y, r.s * (1 - y / r.s * .5));
  for (const b of W.bushes) for (let y = .05; y < b.s * 1.4; y += .12) disc(b.x, b.z, b.y + y, b.s * Math.sqrt(Math.max(0, 1 - Math.pow((y - b.s * .6) / (b.s * .9), 2))));
  for (const f of W.fences) for (let y = .1; y < .9; y += .25) { const nx = -(f.bz - f.az), nz = f.bx - f.ax, l = Math.hypot(nx, nz) || 1, ox = nx / l * .06, oz = nz / l * .06; poly([[f.ax - ox, f.az - oz], [f.bx - ox, f.bz - oz], [f.bx + ox, f.bz + oz], [f.ax + ox, f.az + oz]], y); }
  for (const k of ['lamp', 'sign', 'robin']) for (let y = .1; y < 2.2; y += .3) disc(sp[k].x, sp[k].z, y, .1);
  for (let y = .1; y < 2.4; y += .3) { disc(sp.bell.x - .55, sp.bell.z, y, .1); disc(sp.bell.x + .55, sp.bell.z, y, .1); }
  for (let y = .1; y < .6; y += .2) disc(sp.sled.x, sp.sled.z, y, .6);
  for (const l of W.lanterns) for (let y = .1; y < 1.05; y += .25) disc(l.x, l.z, l.y + y, y > .7 ? .13 : .05);
  for (let y = .2; y < 1; y += .25) disc(W.bench.x, W.bench.z, W.bench.y + y, .55);
  for (let y = .05; y < .5; y += .15) disc(W.drift.x, W.drift.z, W.drift.y + y, .6 - y);
  return W;
}
// ---- queries
function gridAt(arr, x, z) {
  const i = Math.floor((x - GRID.x0) / GRID.s), j = Math.floor((z - GRID.x0) / GRID.s);
  if (i < 0 || j < 0 || i >= GRID.n || j >= GRID.n) return 99; return arr[j * GRID.n + i];
}
function pathDistAt(W, x, z) { return W.pathD ? gridAt(W.pathD, x, z) : polyDist(W.path, x, z); }
function trailDistAt(W, x, z) { return W.trailD ? gridAt(W.trailD, x, z) : 99; }
// the snow's surface (no cabin): gentle bumps, the path pressed in, the pond flat, a lip at the edge
function groundAt(W, x, z) {
  let h = (vnoise(x * .16 + 40, z * .16 + 40, 7) - .5) * .5 + (vnoise(x * .45, z * .45, 9) - .5) * .14;
  const pd = pathDistAt(W, x, z), td = trailDistAt(W, x, z);
  h -= .1 * (1 - sstep(.7, 1.6, pd)) + .05 * (1 - sstep(.4, 1.0, td));
  const pe = pondE(x, z); if (pe < 1.6) h = lerp(-.16, h, sstep(.92, 1.6, pe));
  const r = Math.hypot(x, z); h += sstep(DISC_R - 4, DISC_R, r) * .35;
  return h;
}
function inRoom(x, z, m = 0) { return Math.abs(x - CABIN.x) < CABIN.hx - m && Math.abs(z - CABIN.z) < CABIN.hz - m; }
function onPorch(W, x, z) { const p = W.porch; return x > p.x0 && x < p.x1 && z > p.z0 - .3 && z < p.z1; }
// where feet stand
function heightAt(W, x, z) {
  if (inRoom(x, z, -.2)) return CABIN.floor;
  if (onPorch(W, x, z)) return W.porch.y;
  return groundAt(W, x, z);
}
function surfaceAt(W, x, z) {
  if (inRoom(x, z, -.2)) return 'floor';
  if (onPorch(W, x, z)) return 'wood';
  if (pondE(x, z) < 1) return 'ice';
  if (pathDistAt(W, x, z) < .95 || trailDistAt(W, x, z) < .6) return 'path';
  return 'snow';
}
// push a circle at (x, z) out of every collider; returns the corrected position and the last contact normal
function collide(W, x, z, r) {
  let nx = 0, nz = 0, hit = false;
  for (let it = 0; it < 3; it++) {
    let moved = false;
    for (const c of W.circles) {
      const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
      if (d < m && d > 1e-6) { x = c.x + dx / d * m; z = c.z + dz / d * m; nx = dx / d; nz = dz / d; moved = hit = true; }
    }
    for (const s of W.segs) {
      const ex = s.bx - s.ax, ez = s.bz - s.az, L = ex * ex + ez * ez, t = L ? clamp(((x - s.ax) * ex + (z - s.az) * ez) / L, 0, 1) : 0;
      const qx = s.ax + ex * t, qz = s.az + ez * t, dx = x - qx, dz = z - qz, d = Math.hypot(dx, dz), m = s.r + r;
      if (d < m && d > 1e-6) { x = qx + dx / d * m; z = qz + dz / d * m; nx = dx / d; nz = dz / d; moved = hit = true; }
    }
    const R = Math.hypot(x, z), lim = DISC_R - .7;
    if (R > lim) { x *= lim / R; z *= lim / R; nx = -x / lim; nz = -z / lim; moved = hit = true; }
    if (!moved) break;
  }
  return { x, z, nx, nz, hit };
}
function blockedAt(W, x, z, r) { const c = collide(W, x, z, r); return Math.hypot(c.x - x, c.z - z) > .02; }
