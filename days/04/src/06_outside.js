// =====================================================================================
//  Outside, seen only through the windows: the back garden and the forest (north), the
//  road with its one street lamp and the mailbox (east), the front path, gate and a
//  snowman (south). Snow ground with gentle drifts; fog does the rest.
// =====================================================================================
const GROUND_Y = -0.2;
function groundH(x, z) {
  const dHouse = Math.max(HOUSE.x0 - x, x - HOUSE.x1, HOUSE.z0 - z, z - HOUSE.z1, 0);
  const road = x > 21.6 && x < 28.4 ? 0 : 1, path = Math.abs(x - 5) < .6 && z > 7 && z < 15.5 ? .3 : 1;
  const drift = (vnoise(x * .25, z * .25, 3) - .3) * .5 + (vnoise(x * .9, z * .9, 4) - .5) * .12;
  return GROUND_Y + drift * sstep(0, 3, dHouse) * road * path - (road ? 0 : .05);
}
function buildOutside() {
  const b = new Builder(() => 3, null), C = h => hex(h), r = new RNG(1224);
  b.set({ room: 3 });
  // ---- snow ground: a grid with drifts, skipping the cells under the house
  const S = 2, X0 = -40, X1 = 50, Z0 = -50, Z1 = 42;
  for (let z = Z0; z < Z1; z += S) for (let x = X0; x < X1; x += S) {
    if (x >= 0 && x + S <= 10 && z >= 0 && z + S <= 7) continue;
    const onRoad = x >= 22 && x + S <= 28, onPath = x >= 4 && x + S <= 6 && z >= 7 && z < 15;
    b.set({ tile: onRoad ? T.road : T.snow, col: onPath ? [.82, .84, .9] : [1, 1, 1], uv: onRoad ? 1 / 6 : .5 });
    const P = (px, pz) => [px, groundH(px, pz), pz], U = (px, pz) => onRoad ? [(px - 22) / 6, pz / 6] : [px * .5, pz * .5];
    b.quad(P(x, z + S), P(x + S, z + S), P(x + S, z), P(x, z), U(x, z + S), U(x + S, z + S), U(x + S, z), U(x, z));
  }
  // snowbanks along the plowed road
  b.set({ tile: T.snow, col: [.95, .96, 1], uv: .5 });
  for (let z = Z0; z < Z1; z += 4) { const h = .35 + .25 * vnoise(z * .3, 1, 5); b.box(21.2, GROUND_Y - .1, z, 22.0, GROUND_Y + h, z + 4.2); b.box(28, GROUND_Y - .1, z + 1, 28.8, GROUND_Y + h * .9, z + 5); }
  // ---- the forest: dark pines, denser and taller further back
  const pine = (x, z, s, far) => {
    const y = groundH(x, z);
    b.set({ tile: T.bark, col: [.6, .5, .45], uv: 1 }); b.cyl(x, y, z, .14 * s, .1 * s, 1.2 * s, 5, '');
    b.set({ tile: T.needles, col: far ? [.55, .62, .6] : [.75, .8, .78] });
    const tiers = far ? [[.8, 1.5, 3.2], [2.6, 1.0, 2.6]] : [[.7, 1.6, 2.6], [2.0, 1.25, 2.3], [3.2, .85, 2.0]];
    for (const [ty, tr, th] of tiers) b.cyl(x, y + ty * s, z, tr * s, 0, th * s, far ? 5 : 6, 'b', r.next() * TAU);
    b.set({ tile: T.snow, col: [.9, .92, 1] }); b.cyl(x, y + (far ? 1.6 : 1.6) * s, z, (far ? 1.0 : 1.05) * s, 0, .5 * s, 5, 'b');
  };
  const placed = [];
  const tryTree = (x, z, s, far) => { if (placed.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < (2.2 * s) ** 2)) return; placed.push([x, z]); pine(x, z, s, far); };
  for (let i = 0; i < 260 && placed.length < 110; i++) {           // the treeline behind the garden
    const x = r.range(-34, 44), z = r.range(-46, -17); if (x > 20 && x < 30) continue;
    tryTree(x, z, r.range(.9, 1.5) * (z < -30 ? 1.2 : 1), z < -26);
  }
  for (let i = 0; i < 120; i++) { const x = r.range(-36, -14), z = r.range(-16, 36); tryTree(x, z, r.range(.9, 1.4), x < -22); }   // west woods
  for (let i = 0; i < 90; i++) { const x = r.range(32, 48), z = r.range(-16, 36); if (Math.abs(z + 5) < 6 && x < 42) continue; tryTree(x, z, r.range(.9, 1.4), true); }   // beyond the road
  tryTree(-3.5, -4.5, 1.1, false); tryTree(13.5, 9, 1.0, false); tryTree(-4, 12, 1.2, false);   // a few garden trees
  // ---- fences: the back garden (north) and the front garden (south) with its gate
  const fence = (x0, z0, x1, z1, gap) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 2), dx = (x1 - x0) / len, dz = (z1 - z0) / len;
    for (let i = 0; i < n; i++) {
      const a = i * 2, c = Math.min(len, a + 2), ax = x0 + dx * a, az = z0 + dz * a, cx = x0 + dx * c, cz = z0 + dz * c;
      if (gap && ((ax + cx) / 2 > gap[0] && (ax + cx) / 2 < gap[1])) continue;
      const y = groundH(ax, az);
      b.set({ tile: T.fence, col: [1, 1, 1], uv: 1 });
      if (dz === 0) b.box(Math.min(ax, cx), y, az - .03, Math.max(ax, cx), y + 1.1, az + .03); else b.box(ax - .03, y, Math.min(az, cz), ax + .03, y + 1.1, Math.max(az, cz));
      b.set({ tile: T.wood, col: [.55, .45, .38] }); b.cbox(ax, y + .6, az, .12, 1.3, .12);
      b.set({ tile: T.snow, col: [.95, .96, 1] }); b.cbox(ax, y + 1.27, az, .16, .06, .16);
      if (dz === 0) b.box(Math.min(ax, cx), y + 1.1, az - .05, Math.max(ax, cx), y + 1.15, az + .05);
    }
  };
  fence(-7, -9, 17, -9); fence(-7, -9, -7, 15); fence(-7, 15, 17, 15, [3.9, 6.1]);   // the east side lies open to the road
  b.set({ tile: T.wood, col: [.55, .45, .38] }); b.cbox(4.0, GROUND_Y + .7, 15, .14, 1.5, .14); b.cbox(6.0, GROUND_Y + .7, 15, .14, 1.5, .14);
  b.set({ tile: T.fence, col: [.9, .9, .9] }); b.at(4.05, GROUND_Y, 15, -1.0, () => b.box(0, .05, -.03, 1.9, 1.1, .03));   // the gate, left open
  // ---- the street lamp, mailbox, a dark neighbour's house far across the road
  b.set({ tile: T.flat, col: [.22, .22, .25], uv: 1 }); b.cyl(21.3, GROUND_Y, 2.2, .09, .07, 3.7, 5); b.box(21.3, 3.45, 2.15, 22.5, 3.55, 2.25);
  b.set({ col: C('#ffc070'), emis: GRP.street }); b.box(22.0, 3.25, 2.0, 22.6, 3.45, 2.4); b.set({ emis: 0 });
  b.set({ col: [.3, .3, .32] }); b.box(21.95, 3.45, 1.95, 22.65, 3.52, 2.45);
  b.set({ tile: T.flat, col: C('#3a4a6a') }); b.box(20.3, GROUND_Y + .9, .3, 20.8, GROUND_Y + 1.2, .7); b.set({ col: C('#c03030') }); b.box(20.78, GROUND_Y + 1.05, .62, 20.8, GROUND_Y + 1.3, .66);
  b.set({ tile: T.wood, col: [.5, .4, .3] }); b.cbox(20.55, GROUND_Y + .45, .5, .08, .9, .08);
  b.set({ tile: T.snow, col: [.95, .96, 1] }); b.box(20.25, GROUND_Y + 1.2, .25, 20.85, GROUND_Y + 1.28, .75);
  b.set({ tile: T.panel, col: [.55, .5, .55], uv: .5 }); b.box(36, GROUND_Y, -10, 43, 3.0, -3);
  b.set({ tile: T.snow, col: [.9, .92, 1] });
  b.quad([35.6, 3.0, -2.6], [43.4, 3.0, -2.6], [43.4, 5.2, -6.5], [35.6, 5.2, -6.5], [0, 0], [4, 0], [4, 2], [0, 2]);
  b.quad([43.4, 3.0, -10.4], [35.6, 3.0, -10.4], [35.6, 5.2, -6.5], [43.4, 5.2, -6.5], [0, 0], [4, 0], [4, 2], [0, 2]);
  b.set({ tile: T.flat, col: [.05, .06, .08] }); for (const x of [37, 40.5]) b.box(x - .02, 1.0, -3.01, x + 1.2, 2.1, -2.99);
  // ---- the garden shed in the back garden
  b.set({ tile: T.fence, col: [.75, .55, .45], uv: 1 }); b.box(11.5, GROUND_Y, -7.5, 14.5, 2.2, -5.0);
  b.set({ tile: T.snow, col: [.9, .92, 1] }); b.quad([11.3, 2.2, -4.8], [14.7, 2.2, -4.8], [14.7, 2.7, -6.25], [11.3, 2.7, -6.25], [0, 0], [2, 0], [2, 1], [0, 1]); b.quad([14.7, 2.2, -7.7], [11.3, 2.2, -7.7], [11.3, 2.7, -6.25], [14.7, 2.7, -6.25], [0, 0], [2, 0], [2, 1], [0, 1]);
  b.set({ tile: T.flat, col: [.08, .07, .07] }); b.box(12.5, GROUND_Y + .05, -5.01, 13.4, 1.9, -4.99);
  // ---- the front: a porch roof, the porch lamp, the path's edging stones, a snowman by the path
  b.set({ tile: T.woodLight, col: [.8, .75, .7] }); b.box(4.1, 2.45, 7.0, 5.9, 2.55, 8.0); b.cbox(4.2, 1.2, 7.9, .1, 2.5, .1); b.cbox(5.8, 1.2, 7.9, .1, 2.5, .1);
  b.set({ tile: T.snow, col: [.95, .96, 1] }); b.box(4.05, 2.55, 6.95, 5.95, 2.68, 8.05);
  b.set({ tile: T.flat, col: C('#ffd080'), emis: GRP.porch }); b.box(5.75, 2.0, 7.08, 5.95, 2.3, 7.24); b.set({ emis: 0 });
  b.set({ tile: T.snow, col: [1, 1, 1] }); b.cyl(2.6, GROUND_Y, 10.5, .5, .42, .75, 7); b.cyl(2.6, GROUND_Y + .7, 10.5, .38, .3, .55, 7); b.cyl(2.6, GROUND_Y + 1.2, 10.5, .25, .2, .4, 6);
  b.set({ tile: T.flat, col: [.08, .08, .08] }); b.cyl(2.6, GROUND_Y + 1.58, 10.5, .2, .2, .04, 6); b.cyl(2.6, GROUND_Y + 1.6, 10.5, .13, .13, .25, 6);
  b.set({ col: C('#e06020') }); b.at(2.6, GROUND_Y + 1.4, 10.5 - .22, 0, () => b.box(-.025, -.025, -.14, .025, .025, 0));
  b.set({ col: [.05, .05, .05] }); b.cbox(2.52, GROUND_Y + 1.48, 10.29, .04, .04, .03); b.cbox(2.68, GROUND_Y + 1.48, 10.29, .04, .04, .03);
  return b.out();
}
// the clock's pendulum: a separate small mesh that swings in the plane of the wall
function buildPendulum() {
  const b = new Builder(() => 2, null); b.set({ room: 2, tile: T.flat, col: hex('#c8a040') });
  b.box(-.006, -.3, -.006, .006, 0, .006); b.box(-.006, -.36, -.04, .006, -.28, .04);
  return b.out();
}
