// =====================================================================================
//  Models, all from boxes, cones, cylinders and low-poly balls: the plinth and the snowy
//  banks, the ice (its own mesh, drawn see-through), pines, rocks, bushes, lanterns, the
//  village (red cottages, rowboats, a woodpile), the picnic (tables, a fire, a snowman), the
//  island's Christmas tree, the fishermen's things, the hockey goals; down the channel the footbridge,
//  the pressure ridge's slabs, the frozen-in boat, the lighthouse; and the people and birds,
//  in parts (the skater is the traveler from Day 14 in white skates). Props face north (-z).
// =====================================================================================
const PAL = {
  snow: '#e6edfb', snowSide: '#dfe7f8', ice: '#a6d2ea', iceShore: '#dceaf6',
  pine: '#2f6b57', pineD: '#285e50', trunk: '#6b4a3a', stone: '#8f93a8', stoneD: '#777b93',
  wood: '#8a5a3c', woodL: '#b8834f', woodD: '#5e3b2a', cream: '#f4ead2',
  win: '#ffc86e', red: '#d04a3c', mustard: '#eab040', green: '#3f8f5e', skin: '#f4cba4', cheek: '#ee9a8a', dark: '#2a2433',
  gold: '#f2c14e', brass: '#d9a441', iron: '#3a3a4a', base: '#6a3426', baseL: '#8a4a32', baseD: '#4a2219',
  skate: '#f6efe2', lace: '#c9b7a0', blade: '#c4cede',
  falu: '#a8382c', faluD: '#8e2e25', trim: '#f1ebe0', roof: '#3b3a4c', door: '#3f5a74', brick: '#8a4a3a', boatA: '#3f7393', boatB: '#5f8a55',
  cloth: '#c8463a', bucket: '#d9e0ea', bucketB: '#5b8fc9', goal: '#d23a30', net: '#e3e9f3', xmas: '#2d6b4a', xmasD: '#235a3e', hole: '#0b1a30', slush: '#eef4fb',
  coal: '#26222e', carrot: '#ef7d2e', flame: '#ffb347', flameY: '#ffe28a', kettle: '#2f2f3d',
};
const BANDS = 6;   // the tree's lights come in this many bands, one for each favour
const GRP = { on: 0, ground: 1, win: 2, star: 3, fire: 8, lant: 9, wish: 28, tier: 30, beacon: 36 };   // emissive groups (the lighthouse's lamp: beacon); the tree's lights are in BANDS bands up it (tier .. tier + BANDS - 1), lit one by one through the evening
const P = k => hex(PAL[k]);

// ---- the banks: a square grid squeezed into the disc, one colour per triangle. Under the ice and the sea the
// grid drops away (they're their own meshes), so the shore slopes down into the water. Past the disc's edge, rings
// out to the mountains, stitched to the grid's rim.
function buildGround(b, W, land) {
  const N = 176, R = DISC_R + .02, V = [], ICEV = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const u = i / N * 2 - 1, v = j / N * 2 - 1, x = u * Math.sqrt(1 - v * v / 2) * R, z = v * Math.sqrt(1 - u * u / 2) * R;
    const wet = onIce(x, z) || seaAt(x, z); ICEV.push(wet);
    V.push([x, wet ? Math.min(groundAt(W, x, z), ICE.y - .4 * sstep(.9, .7, iceE(x, z)) * sstep(1, 1.8, isleD(x, z))) - .02 : groundAt(W, x, z), z]);
  }
  const H = W.hill, track = hex('#b4c2e4');
  const VC = V.map(([x, , z], k) => {
    if (ICEV[k]) return mix3(P('ice'), P('snowSide'), .3);
    const dx = x - H.x, dz = z - H.z, hs = dx * H.u[0] + dz * H.u[1], hl = dx * H.v[0] + dz * H.v[1];   // the sled tracks down the hill
    if (hs > -.6 && hs < H.L + 1 && Math.min(Math.abs(hl - .55), Math.abs(hl + .55)) < .2) return mix3(P('snow'), track, .75);
    const n = vnoise(x * .35, z * .35, 5); return n > .7 ? mix3(P('snow'), [1, 1, 1], .4) : P('snow'); });
  const at = (i, j) => V[j * (N + 1) + i], ac = (i, j) => VC[j * (N + 1) + i], wet = (i, j) => ICEV[j * (N + 1) + i];
  b.set({ mat: GRP.ground, ol: false });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (wet(i, j) && wet(i + 1, j) && wet(i + 1, j + 1) && wet(i, j + 1)) continue;
    const a = at(i, j), c = at(i + 1, j), d = at(i + 1, j + 1), e = at(i, j + 1), A = ac(i, j), Cc = ac(i + 1, j), D = ac(i + 1, j + 1), E = ac(i, j + 1);
    if ((i + j) & 1) { b.triC(a, e, d, A, E, D); b.triC(a, d, c, A, D, Cc); } else { b.triC(a, e, c, A, E, Cc); b.triC(c, e, d, Cc, E, D); }
  }
  // the rim, in order round the disc (4N points), then the land beyond it
  const rim = [];
  for (let i = 0; i < N; i++) rim.push(at(i, 0)); for (let j = 0; j < N; j++) rim.push(at(N, j));
  for (let i = N; i > 0; i--) rim.push(at(i, N)); for (let j = N; j > 0; j--) rim.push(at(0, j));
  rim.sort((p, q) => Math.atan2(p[2], p[0]) - Math.atan2(q[2], q[0]));
  buildLand(land, W, rim);
}
// the land: rings from the rim out to 150 m (closer near the edge), every other rim angle; coloured by slope and height
function buildLand(b, W, rim) {
  const NA = rim.length / 2, NR = 56, ang = [], rings = [rim];
  for (let k = 0; k < NA; k++) ang.push(Math.atan2(rim[2 * k][2], rim[2 * k][0]));
  for (let j = 1; j <= NR; j++) {
    const r = DISC_R + .02 + 118 * Math.pow(j / NR, 1.55), ring = [];
    for (let k = 0; k < NA; k++) {
      let x = Math.cos(ang[k]) * r, z = Math.sin(ang[k]) * r;
      // near the channel, the columns run along it (constant distance across it) so its straight banks don't step
      const sn = Math.sin(angNorm(PI / 4 - ang[k])); /* (r sn: across the channel) */ if (Math.abs(sn) < .5 && (x + z) > 0) {
        const l = lerp(33 * sn, r * sn, sstep(7, 12, Math.abs(r * sn))), sa = Math.sqrt(r * r - l * l); x = (sa + l) * SQ2; z = (sa - l) * SQ2;
      }
      ring.push([x, groundAt(W, x, z), z]);
    }
    rings.push(ring);
  }
  const rock = hex('#6e7598'), shore = hex('#4f5573'), snow = P('snow');
  b.set({ ol: false });
  const tri = (p, q, r) => {
    if (p[1] < SEA_Y - .03 && q[1] < SEA_Y - .03 && r[1] < SEA_Y - .03) return;   // under the sea: its own mesh
    let n = b.normal(p, q, r); if (n[1] < 0) { const t = q; q = r; r = t; n = [-n[0], -n[1], -n[2]]; }
    const x = (p[0] + q[0] + r[0]) / 3, y = (p[1] + q[1] + r[1]) / 3, z = (p[2] + q[2] + r[2]) / 3, v = vnoise(x * .35, z * .35, 81);
    const snowy = n[1] + .16 * sstep(6, 26, y) + (vnoise(x * .06, z * .06, 82) - .5) * .12 > .6;
    let c = (snowy ? snow : rock).map(k => k * (.95 + .07 * v));
    if (y < SEA_Y + .35) c = mix3(shore, c, sstep(SEA_Y, SEA_Y + .35, y));
    b.o.mat = Math.abs(x) < 33.5 && Math.abs(z) < 33.5 ? GRP.ground : MAT_LAND;   // (the baked shadows reach this far)
    b.c(c).tri(p, q, r);
  };
  // the rim (2 points per angle) to the first ring
  { const A = rings[0], B = rings[1], n = A.length; for (let k = 0; k < NA; k++) { const a0 = A[2 * k], a1 = A[2 * k + 1], a2 = A[(2 * k + 2) % n], b0 = B[k], b1 = B[(k + 1) % NA]; tri(a0, a1, b0); tri(a1, a2, b1); tri(a1, b1, b0); } }
  for (let j = 1; j < NR; j++) { const A = rings[j], B = rings[j + 1]; for (let k = 0; k < NA; k++) { const k1 = (k + 1) % NA; if ((j + k) & 1) { tri(A[k], A[k1], B[k1]); tri(A[k], B[k1], B[k]); } else { tri(A[k], A[k1], B[k]); tri(A[k1], B[k1], B[k]); } } }
  b.set({ mat: 0, ol: true });
}
// the sea in the fjord: rings, wherever there's open water; each corner carries how much of it is frozen (red)
function buildSea(b) {
  const NA = 420, NR = 70, rs = []; for (let j = 0; j <= NR; j++) rs.push(29 + 123 * Math.pow(j / NR, 1.5));
  const icy = (x, z) => { const s = (x + z) * SQ2, l = (x - z) * SQ2; return clamp(clamp(1.1 - Math.max(0, Math.hypot(s - 30, l * .8) - 2) / 40, 0, 1) * .9 + sstep(-8, 0, fjordD(x, z)) * .45 + (vnoise(x * .06, z * .06, 91) - .5) * .35, 0, 1); };
  const pt = (k, j) => { const a = k / NA * TAU, x = Math.cos(a) * rs[j], z = Math.sin(a) * rs[j]; return [x, SEA_Y, z]; };
  b.set({ mat: MAT_SEA, ol: false });
  for (let j = 0; j < NR; j++) for (let k = 0; k < NA; k++) {
    const a = pt(k, j), c = pt(k + 1, j), d = pt(k + 1, j + 1), e = pt(k, j + 1);
    if (![a, c, d, e].some(p => seaAt(p[0], p[2]))) continue;
    const col = p => [icy(p[0], p[2]), 0, 0];
    b.triC(a, c, d, col(a), col(c), col(d)); b.triC(a, d, e, col(a), col(d), col(e));
  }
}
// the ice's broken edge where the channel opens to the sea: a thin white face down to the water
function buildIceEdge(b) {
  b.set({ ol: false }).c(hex('#cfe2f2'));
  const lim = Math.asin(CHAN.hw / CHAN.end) * 1.15, n = 60;
  for (let i = 0; i < n; i++) {
    const a0 = PI / 4 - lim + 2 * lim * i / n, a1 = PI / 4 - lim + 2 * lim * (i + 1) / n, r0 = iceRad(a0), r1 = iceRad(a1);
    if (r0 < CHAN.end - 1 || r1 < CHAN.end - 1) continue;
    const p0 = [Math.cos(a0) * r0, ICE.y, Math.sin(a0) * r0], p1 = [Math.cos(a1) * r1, ICE.y, Math.sin(a1) * r1];
    b.quad(p1, p0, [p0[0], SEA_Y - .08, p0[2]], [p1[0], SEA_Y - .08, p1[2]]);
  }
  b.set({ ol: true });
}
// a floe: a flat, broken plate of ice, snow on top, tipped a little
function buildFloe(b, f) {
  const rng = new RNG(f.seed + 7), n = 5 + (rng.next() * 3 | 0), th = .1 + f.r * .06, top = [], bot = [];
  for (let i = 0; i < n; i++) {
    const a = f.rot + i / n * TAU + (rng.next() - .5) * .5, r = f.r * (.7 + rng.next() * .4), dx = Math.cos(a) * r, dz = Math.sin(a) * r, dy = dx * f.tx + dz * f.tz;
    top.push([f.x + dx, SEA_Y + th + dy, f.z + dz]); bot.push([f.x + dx * 1.04, SEA_Y - .06 + dy * .5, f.z + dz * 1.04]);
  }
  const c = [f.x, SEA_Y + th + .02, f.z];
  b.c(rng.next() > .4 ? PAL.slush : PAL.snow); for (let i = 0; i < n; i++) b.tri(c, top[(i + 1) % n], top[i]);
  b.c(hex('#a9cbe4')); for (let i = 0; i < n; i++) { const i1 = (i + 1) % n; b.quad(top[i], top[i1], bot[i1], bot[i]); }
}
// draw fn's pieces about the origin, then tip them (roll about z, pitch about x), turn them (yaw, as at() does) and
// set them down at (x, y, z): for things that lean (slabs in the ridge, the boat listing in the ice)
function tilted(b, x, y, z, yaw, pitch, roll, fn) {
  const keep = b.fr, n0 = b.v.length; b.fr = [0, 0, 0, 0]; fn(); b.fr = keep;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const rot = (vx, vy, vz) => { const x1 = vx * cr - vy * sr, y1 = vx * sr + vy * cr, y2 = y1 * cp - vz * sp, z2 = y1 * sp + vz * cp; return [x1 * cy - z2 * sy, y2, x1 * sy + z2 * cy]; };
  const v = b.v; for (let i = n0; i < v.length; i += VSTRIDE) {
    const p = rot(v[i], v[i + 1], v[i + 2]), n = rot(v[i + 3], v[i + 4], v[i + 5]);
    v[i] = p[0] + x; v[i + 1] = p[1] + y; v[i + 2] = p[2] + z; v[i + 3] = n[0]; v[i + 4] = n[1]; v[i + 5] = n[2];
  }
  return b;
}
// a slab of the pressure ridge: a broken plate of ice, stood up on edge
function buildSlab(b, o) {
  const rng = new RNG(o.seed + 3), n = 5 + (rng.next() * 2 | 0), top = [], bot = [], h = o.th / 2;
  for (let i = 0; i < n; i++) { const a = i / n * TAU + (rng.next() - .5) * .6, r = .75 + rng.next() * .3; top.push([Math.cos(a) * r * o.w / 2, h, Math.sin(a) * r * o.d / 2]); }
  for (const p of top) bot.push([p[0] * 1.03, -h, p[2] * 1.03]);
  tilted(b, o.x, o.y, o.z, o.yaw, o.tilt, o.roll, () => {
    b.c(o.snow ? PAL.snow : PAL.iceShore); for (let i = 0; i < n; i++) b.tri([0, h + .02, 0], top[(i + 1) % n], top[i]);
    b.c(hex('#8fbbdc')); for (let i = 0; i < n; i++) b.tri([0, -h, 0], bot[i], bot[(i + 1) % n]);
    for (let i = 0; i < n; i++) { const i1 = (i + 1) % n; b.c(i & 1 ? hex('#a9cbe4') : hex('#c3dcee')).quad(top[i], top[i1], bot[i1], bot[i]); }
  });
}
// the boat frozen into the channel: a red double-ender with a little wheelhouse, its hull half under the ice, snow in it
function buildWreck(b, o) {
  tilted(b, o.x, o.y, o.z, o.h, o.pitch, o.roll, () => {
    const L = 3.3, B = 1.15;
    b.c(PAL.falu).lathe(0, 0, 0, [[0, 0], [.3, .05], [.48, .26], [.56, .62]], 10, B, L);
    b.c(PAL.trim).lathe(0, 0, 0, [[.56, .62], [.585, .67], [.575, .73]], 10, B, L);
    b.c(PAL.woodD).lathe(0, 0, 0, [[.575, .73], [.47, .73]], 10, B, L);
    b.c(PAL.snow).lathe(0, .73, 0, [[.47, 0], [.3, .09], [0, .13]], 10, B, L);
    b.c(PAL.trim).cbox(0, 1.02, .55, .78, .7, .86);
    b.c(PAL.dark).face(-.24, .95, .24, 1.2, .55 - .435);
    b.c(PAL.roof).cbox(0, 1.41, .55, .92, .08, 1.02); b.c(PAL.snow).cbox(0, 1.48, .55, .86, .07, .96);
    b.c(PAL.woodD).cbox(0, 1.3, -.7, .08, 1.3, .08); b.c(PAL.snow).cbox(0, 1.97, -.7, .12, .05, .12);
    b.set({ ol: false }).c(PAL.dark).spike(0, 1.9, -.7, 0, .78, -1.8, .012, 3).set({ ol: true });
  });
}
// the footbridge: an arched wooden deck on two curved beams, rails either side, stone feet on the banks, snow on it.
// Built along local x (across the channel), the deck's top at y0 + rise * (1 - (x / L)^2)
function buildBridge(b, B) {
  const n = 16, Y = l => B.rise * (1 - (l / B.L) ** 2), hw = B.w / 2;
  // a bent bar from l0 to l1: its top following the arch (raised dy), th thick, from z0 to z1
  const bar = (l0, l1, dy, th, z0, z1, ends) => {
    const a = Y(l0) + dy, c = Y(l1) + dy;
    b.lquad([l0, a, z1], [l1, c, z1], [l1, c, z0], [l0, a, z0]);
    b.lquad([l0, a - th, z0], [l1, c - th, z0], [l1, c - th, z1], [l0, a - th, z1]);
    b.lquad([l1, c - th, z0], [l0, a - th, z0], [l0, a, z0], [l1, c, z0]);
    b.lquad([l0, a - th, z1], [l1, c - th, z1], [l1, c, z1], [l0, a, z1]);
    if (ends & 1) b.lquad([l0, a - th, z0], [l0, a - th, z1], [l0, a, z1], [l0, a, z0]);
    if (ends & 2) b.lquad([l1, c - th, z1], [l1, c - th, z0], [l1, c, z0], [l1, c, z1]);
  };
  b.at(B.x, B.y0, B.z, B.h, () => {
    for (let i = 0; i < n; i++) {
      const l0 = -B.L + 2 * B.L * i / n, l1 = -B.L + 2 * B.L * (i + 1) / n, e = (i === 0 ? 1 : 0) | (i === n - 1 ? 2 : 0);
      b.c(i & 1 ? PAL.wood : PAL.woodL); bar(l0, l1, 0, .1, -hw, hw, e);
      b.c(PAL.snow); bar(l0 + .02, l1 - .02, .05, .05, -hw * .72, hw * .72, e);
      b.c(PAL.woodD); for (const s of [-1, 1]) bar(l0, l1, -.1, .2, s * hw - .07, s * hw + .07, e);
      b.c(PAL.woodL); for (const s of [-1, 1]) bar(l0, l1, .78, .07, s * hw - .04, s * hw + .04, e);
      b.c(PAL.snow); for (const s of [-1, 1]) bar(l0, l1, .82, .04, s * hw - .035, s * hw + .035, e);
    }
    b.c(PAL.woodD); for (let i = 0; i <= n; i += 2) { const l = -B.L + 2 * B.L * i / n; for (const s of [-1, 1]) b.cbox(l, Y(l) + .38, s * hw, .08, .8, .08); }
    for (const sg of [-1, 1]) {   // the stone feet
      const l = sg * (B.L - .55); b.c(PAL.stone).cbox(l, Y(l) * .5 - .25, 0, 1.1, Y(l) + .5, B.w + .35); b.c(PAL.stoneD).cbox(l - sg * .5, Y(l) * .5 - .25, 0, .12, Y(l) + .45, B.w + .38);
    }
  });
}
// the lighthouse on the headland: a white tower with red bands on a snowy rock, a gallery, the lamp, a red cap; a
// keeper's shed beside it. Returns the lamp's position
function buildLighthouse(b, o) {
  const { x, y, z } = o, H = 4.6, r0 = .82, r1 = .52, R = f => lerp(r0, r1, f);
  b.c(PAL.stone).lathe(x, y - .3, z, [[0, 0], [1.5, .05], [1.35, .55], [.9, .85], [0, .9]], 7, 1.1, .95, .3);
  b.c(PAL.snow).lathe(x, y + .42, z, [[1.15, 0], [.9, .25], [0, .35]], 7, 1.1, .95, .3);
  const bands = [0, .28, .45, .68, .84, 1];
  for (let i = 0; i < bands.length - 1; i++) b.c(i & 1 ? PAL.red : PAL.trim).cyl(x, y + .5 + H * bands[i], z, R(bands[i]), R(bands[i + 1]), H * (bands[i + 1] - bands[i]), 10, i ? (i === bands.length - 2 ? 't' : '') : 'b');
  b.at(x, y + .5, z, o.h, () => { b.c(PAL.door).cbox(0, .45, -r0 + .02, .4, .8, .14); b.c(PAL.dark).cbox(0, H * .6, -R(.6) + .01, .18, .26, .1); });
  const g = y + .5 + H;
  b.c(PAL.iron).cyl(x, g, z, .78, .78, .08, 10);
  b.c(PAL.snow).cyl(x, g + .08, z, .76, .7, .04, 10, 't');
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; b.c(PAL.iron).cbox(x + Math.cos(a) * .72, g + .28, z + Math.sin(a) * .72, .04, .4, .04); }
  b.set({ col: P('win'), mat: GRP.beacon }).cyl(x, g + .08, z, .36, .36, .62, 8, '').set({ mat: 0 });
  b.c(PAL.iron).cyl(x, g + .08, z, .4, .4, .08, 8).cyl(x, g + .66, z, .42, .42, .06, 8);
  b.c(PAL.red).cyl(x, g + .72, z, .5, 0, .48, 8, 'b');
  b.c(PAL.snow).cyl(x, g + .86, z, .3, 0, .3, 8, 'b');
  b.c(PAL.iron).ball(x, g + 1.24, z, .06, 5, 3);
  // the keeper's shed, toward the channel
  b.at(x, y, z, o.h, () => b.at(-1.9, 0, -.2, .3, () => {
    b.c(PAL.falu).cbox(0, .45, 0, 1.3, 1.1, 1);
    b.c(PAL.falu).gable(-.65, -.5, .5, 1, .4, -1).gable(.65, -.5, .5, 1, .4, 1);
    b.c(PAL.roof).roof(-.78, .78, -.65, .65, .98, .42, .08); b.c(PAL.snow).roof(-.8, .8, -.68, .68, 1.05, .42, .07);
    b.c(PAL.trim).face(-.2, 0, .2, .75, -.505); b.c(PAL.dark).face(-.15, 0, .15, .7, -.512);
  }));
  return [x, g + .38, z];
}
// a pine far off: three cones, no trunk
function buildFarPine(b, t) {
  const { x, y, z, h } = t, r = h * .24, a = t.seed;
  b.c(PAL.pineD).cyl(x, y - .1, z, r, 0, h * .62, 5, '', a); b.c(PAL.pine).cyl(x, y + h * .36, z, r * .72, 0, h * .6, 5, '', a + 1); b.c(PAL.snow).cyl(x, y + h * .6, z, r * .42, 0, h * .4, 5, '', a + 2);
}
// the ice: a disc of rings out to just past the shore (under the banks), the channel too (exactly to its broken end),
// whiter near the banks and at the end (vertex colour tells the shader where the shore is)
function buildIce(b) {
  const nR = 18, out = a => smax(pondRad(a) * 1.03, chanRad(a, .4), .4);
  b.set({ mat: MAT_ICE, ol: false });
  const endCap = a => chanRad(a) > pondRad(a) + .5 ? chanRad(a) : 1e9;
  // the angles: even steps, and one right on each corner where the channel meets the pond (or a step there cuts
  // across the corner and the ice shows above the bank)
  const A = []; for (let k = 0; k < 420; k++) A.push(k / 420 * TAU);
  for (const sg of [-1, 1]) {
    let lo = PI / 4 + sg * .05, hi = PI / 4 + sg * .45; const f = a => chanRad(a, .4) - pondRad(a) * 1.03;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
    A.push((lo + hi) / 2);
  }
  A.sort((p, q) => p - q); const nA = A.length; A.push(A[0] + TAU);
  // (out to just under the banks: 3% past the pond's shore, .4 m past the channel's walls)
  const pt = (k, j) => { const a = A[k], r = Math.min(out(a) * j / nR, endCap(a)); return [Math.cos(a) * r, ICE.y, Math.sin(a) * r]; };
  const shoreK = p => {
    const x = p[0], z = p[2], s = (x + z) * SQ2, l = Math.abs((x - z) * SQ2), pe = Math.hypot(x, z) / pondRad(Math.atan2(z, x));
    const inChan = s > 0 && l < CHAN.hw + .2;
    return Math.max(Math.min(sstep(.82, 1, pe), inChan ? sstep(CHAN.hw - 1.2, CHAN.hw, l) : 1), inChan ? sstep(CHAN.end - 1.1, CHAN.end - .2, s) : 0);
  };
  const colP = p => mix3(P('ice'), P('iceShore'), shoreK(p));
  for (let j = 0; j < nR; j++) for (let k = 0; k < nA; k++) {
    const a = pt(k, j), c = pt(k + 1, j), d = pt(k + 1, j + 1), e = pt(k, j + 1);
    if (j === 0) b.triC(a, d, e, colP(a), colP(d), colP(e));   // the centre: a fan
    else b.triC(a, d, e, colP(a), colP(d), colP(e)), b.triC(a, c, d, colP(a), colP(c), colP(d));
  }
}
function buildPine(b, x, y, z, h, seed) {
  const rng = new RNG(seed + 1), r = h * .21, tiers = h > 3.4 ? 4 : 3, a0 = rng.next();
  b.c(PAL.trunk).cyl(x, y - .1, z, r * .22, r * .18, h * .22, 6);
  for (let k = 0; k < tiers; k++) {
    const f = k / tiers, rr = r * (1 - f * .62), y0 = y + h * (.14 + f * .64), th = h * (.5 - f * .12), a = a0 + k * .7;
    b.c(k & 1 ? PAL.pineD : PAL.pine).cyl(x, y0, z, rr, 0, th, 7, 'b', a);
    b.c(PAL.snow).cyl(x, y0 + th * .46, z, rr * .6, 0, th * .58, 7, 'b', a + .2);
  }
}
function buildRock(b, r) { b.c(PAL.stone).lathe(r.x, r.y - .1, r.z, [[0, 0], [r.s, .05], [r.s * .95, r.s * .45], [r.s * .5, r.s * .75], [0, r.s * .8]], 6, 1.1, .9, r.rot); b.c(PAL.snow).lathe(r.x, r.y + r.s * .55, r.z, [[r.s * .7, 0], [r.s * .45, r.s * .2], [0, r.s * .3]], 6, 1.1, .9, r.rot); }
function buildBush(b, o) { b.c(PAL.pineD).ball(o.x, o.y + o.s * .5, o.z, o.s, 7, 4, .85); b.c(PAL.snow).lathe(o.x, o.y + o.s * .75, o.z, [[o.s * .78, 0], [o.s * .5, o.s * .28], [0, o.s * .36]], 7); }
function buildLantern(b, l, i) {
  const { x, y, z } = l;
  b.c(PAL.wood).cbox(x, y + .36, z, .09, .76, .09);
  b.c(PAL.iron).cbox(x, y + .74, z, .27, .04, .27).cbox(x, y + 1.0, z, .25, .04, .25).cyl(x, y + 1.02, z, .18, 0, .14, 4, 'b', PI / 4);
  b.set({ col: P('win'), mat: GRP.lant + i }).cbox(x, y + .87, z, .19, .23, .19).set({ mat: 0 });
  b.c(PAL.snow).cyl(x, y + 1.07, z, .11, 0, .08, 4, 'b', PI / 4);
}
// ---- the skater: parts drawn with their own matrices
function buildHeroBody(b) {
  b.c(PAL.red).lathe(0, 0, 0, [[0, .12], [.25, .12], [.29, .2], [.28, .36], [.24, .52], [.17, .62], [0, .64]], 8, 1, .92);
  b.c(PAL.cream).lathe(0, 0, 0, [[.255, .11], [.295, .19], [.25, .21]], 8, 1, .92);
  b.c(PAL.dark).cbox(0, .44, -.265, .05, .05, .03).cbox(0, .32, -.28, .05, .05, .03);
  b.c(PAL.green).lathe(0, 0, 0, [[0, .57], [.2, .57], [.215, .63], [.19, .69], [0, .69]], 8);
}
function buildHeroHead(b) {   // origin at the neck
  b.c(PAL.skin).ball(0, .19, 0, .2, 9, 5);
  b.c(PAL.dark).cbox(-.075, .21, -.185, .04, .055, .03).cbox(.075, .21, -.185, .04, .055, .03);
  b.c(PAL.cheek).cbox(-.12, .15, -.165, .06, .03, .03).cbox(.12, .15, -.165, .06, .03, .03);
  b.c(PAL.mustard).lathe(0, 0, 0, [[.215, .2], [.22, .27], [.19, .35], [.12, .4], [0, .42]], 9);
  b.c(PAL.cream).lathe(0, 0, 0, [[.21, .17], [.225, .19], [.225, .25], [.21, .26], [0, .26]], 9);
}
function buildHeroPom(b) { b.c(PAL.cream).ball(0, 0, 0, .075, 6, 4); }
// a white skate: origin at the bottom of the blade, toe toward -z
function buildSkate(b) {
  b.c(PAL.blade).cbox(0, .022, -.01, .018, .044, .3);
  b.c(PAL.iron).cbox(0, .052, -.12, .04, .02, .05).cbox(0, .052, .1, .04, .02, .05);
  b.c(PAL.skate).lathe(0, .058, -.02, [[0, 0], [.075, 0], [.08, .05], [.065, .13], [.055, .17], [0, .17]], 6, 1, 1.4);
  b.c(PAL.lace).cbox(0, .14, -.07, .05, .02, .05);
}
function buildMitten(b) { b.c(PAL.mustard).ball(0, 0, 0, .065, 6, 3); }
function buildScarfTail(b) { b.c(PAL.green).box(-.05, -.26, -.02, .05, 0, .02).c(PAL.cream).box(-.052, -.2, -.022, .052, -.16, .022).c(PAL.green).box(-.06, -.3, -.025, .06, -.25, .025); }

// ---- the village, the picnic, the island, the fishermen, the rink. Builders return what the scene needs to know
// (where the lights and chimneys are). loc(): a prop's local point (x right, z back) in the world.
function loc(o, lx, ly, lz) { const c = Math.cos(o.h), s = Math.sin(o.h); return [o.x + lx * c - lz * s, o.y + ly, o.z + lx * s + lz * c]; }
function buildCottage(b, c) {
  const { w, d, H } = c, rh = d * .5, out = { lights: [], chimney: null };
  const win = (wx, wy, z) => {   // a lit window with white frames and a cross, on the -z face at depth z
    b.c(PAL.trim).face(wx - .3, wy - .3, wx + .3, wy + .3, z - .005);
    b.set({ col: P('win'), mat: GRP.win }).face(wx - .23, wy - .23, wx + .23, wy + .23, z - .012).set({ mat: 0 });
    b.c(PAL.trim).cbox(wx, wy, z - .02, .04, .46, .02).cbox(wx, wy, z - .02, .46, .04, .02);
    b.c(PAL.snow).cbox(wx, wy - .34, z - .06, .66, .07, .14);
  };
  b.at(c.x, c.y, c.z, c.h, () => {
    b.c(PAL.falu).cbox(0, H / 2 - .25, 0, w, H + .5, d);
    b.c(PAL.trim); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cbox(sx * w / 2, H / 2 - .25, sz * d / 2, .1, H + .5, .1);
    b.c(PAL.trim).cbox(0, H - .04, 0, w + .06, .08, d + .06);
    b.c(PAL.falu).gable(-w / 2, -d / 2, d / 2, H, rh, -1).gable(w / 2, -d / 2, d / 2, H, rh, 1);
    b.c(PAL.roof).roof(-w / 2 - .22, w / 2 + .22, -d / 2 - .28, d / 2 + .28, H - .02, rh + .03, .12);
    b.c(PAL.snow).roof(-w / 2 - .25, w / 2 + .25, -d / 2 - .3, d / 2 + .3, H + .09, rh + .03, .1);
    // the door, a step, windows either side (and one round the side)
    b.c(PAL.trim).face(-.4, -.2, .4, 1.3, -d / 2 - .005); b.c(PAL.door).face(-.32, -.2, .32, 1.22, -d / 2 - .012);
    b.c(PAL.gold).cbox(.2, .6, -d / 2 - .03, .05, .05, .03);
    b.c(PAL.wood).cbox(0, -.04, -d / 2 - .25, 1, .16, .5);
    for (const wx of [-w * .31, w * .31]) win(wx, .95, -d / 2);
    b.at(w / 2, 0, 0, PI / 2, () => win(0, .95, 0));
    b.at(-w / 2, 0, 0, -PI / 2, () => win(0, .95, 0));
    // the chimney
    b.c(PAL.brick).cbox(w * .26, H + rh * .62, d * .14, .32, .9, .32); b.c(PAL.snow).cbox(w * .26, H + rh * .62 + .47, d * .14, .38, .06, .38);
  });
  out.chimney = loc(c, c.w * .26, c.H + c.d * .5 * .62 + .55, c.d * .14);
  for (const wx of [-w * .31, w * .31]) out.lights.push(loc(c, wx, .95, -d / 2 - .1));
  out.porch = loc(c, 0, 1.6, -d / 2 - 1.1);
  return out;
}
function buildBoat(b, o, col) {
  b.at(o.x, o.y, o.z, o.h, () => {
    b.c(col).lathe(0, -.06, 0, [[.5, 0], [.5, .2], [.34, .38], [0, .43]], 8, .95, 2.5);
    b.c(PAL.trim).lathe(0, -.06, 0, [[.52, .12], [.52, .17], [.5, .2]], 8, .95, 2.5);
    b.c(PAL.woodD).cbox(0, .37, 0, .07, .07, 2.4);
    b.c(PAL.snow).lathe(0, .24, 0, [[.36, 0], [.26, .1], [0, .15]], 8, .95, 2.5);
  });
}
function buildWoodpile(b, o) {
  b.at(o.x, o.y, o.z, o.h, () => {
    for (let r = 0; r < 3; r++) { const n = 4 - r; for (let i = 0; i < n; i++) b.c(i & 1 ? PAL.wood : PAL.woodL).xcyl(0, .1 + r * .19, (i - (n - 1) / 2) * .21, .1, .5, 6); }
    b.c(PAL.snow).cbox(0, .62, 0, 1, .06, .26);
  });
}
function buildTable(b, t) {
  b.at(t.x, t.y, t.z, t.h, () => {
    b.c(PAL.woodL).cbox(0, .72, 0, 1.8, .06, .78);
    b.c(PAL.wood); for (const s of [-1, 1]) b.cbox(0, .42, s * .64, 1.8, .05, .3);
    b.c(PAL.woodD); for (const ex of [-.7, .7]) { b.cbox(ex, .36, -.22, .08, .72, .08).cbox(ex, .36, .22, .08, .72, .08).cbox(ex, .2, 0, .07, .07, 1.5); for (const s of [-1, 1]) b.cbox(ex, .2, s * .64, .07, .4, .07); }
    if (t.i === 1) b.c(PAL.cloth).cbox(0, .755, 0, 1.4, .014, .84);
    // the picnic: a thermos, cups, a basket, plates, a loaf
    b.c(PAL.red).cyl(.55, .75, .05, .055, .055, .26, 6); b.c(PAL.cream).cyl(.55, 1.01, .05, .045, .035, .05, 6);
    b.c(PAL.cream).cyl(.3, .75, -.2, .04, .045, .08, 6).cyl(-.25, .75, .22, .04, .045, .08, 6);
    b.c(PAL.woodL).cbox(-.5, .84, -.08, .34, .18, .24); b.c(PAL.wood).cbox(-.5, .99, -.08, .03, .12, .2);
    b.c(PAL.trim); for (const [px, pz] of [[-.35, .25], [.35, .25], [-.35, -.25], [.35, -.25]]) b.cyl(px, .75, pz, .11, .11, .012, 7);
    b.c(PAL.mustard).lathe(.05, .75, 0, [[0, 0], [.08, 0], [.09, .05], [0, .08]], 6, 1, 1.8);
  });
}
function buildFirePit(b, f) {
  const { x, y, z } = f;
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; b.c(k & 1 ? PAL.stone : PAL.stoneD).ball(x + Math.cos(a) * .44, y + .04, z + Math.sin(a) * .44, .13, 6, 3, .7); }
  b.at(x, y, z, .5, () => b.c(PAL.woodD).xcyl(0, .07, 0, .07, .34, 6)); b.at(x, y, z, 2.1, () => b.c(PAL.wood).xcyl(0, .1, 0, .07, .32, 6));
  b.set({ col: P('flame'), mat: GRP.fire, ol: false }).cyl(x, y + .06, z, .22, 0, .55, 6).set({ col: P('flameY') }).cyl(x + .05, y + .06, z - .04, .12, 0, .36, 5).set({ mat: 0, ol: true });
  // a tripod and a kettle over it
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .4; b.c(PAL.woodD).spike(x + Math.cos(a) * .55, y, z + Math.sin(a) * .55, x, y + 1.2, z, .03, 4); }
  b.c(PAL.iron).cbox(x, y + 1.02, z, .015, .3, .015);
  b.c(PAL.kettle).lathe(x, y + .66, z, [[0, 0], [.13, .02], [.15, .12], [.1, .2], [.04, .22], [0, .22]], 7);
  return [x, y + .4, z];
}
function buildSnowman(b, s) {
  const { x, y, z } = s, h = 3 * PI / 4 - .3, f = [Math.sin(h), -Math.cos(h)], r = [Math.cos(h), Math.sin(h)];
  b.c(PAL.snow).ball(x, y + .28, z, .38, 8, 5).ball(x, y + .76, z, .28, 8, 5).ball(x, y + 1.13, z, .2, 8, 5);
  const P2 = (u, v, yy) => [x + r[0] * u + f[0] * v, y + yy, z + r[1] * u + f[1] * v];
  b.c(PAL.coal); for (const u of [-.07, .07]) { const p = P2(u, .17, 1.18); b.cbox(p[0], p[1], p[2], .04, .04, .04); }
  for (const yy of [.68, .8]) { const p = P2(0, .27, yy); b.cbox(p[0], p[1], p[2], .05, .05, .05); }
  { const a = P2(0, .18, 1.12), t = P2(0, .4, 1.1); b.c(PAL.carrot).spike(a[0], a[1], a[2], t[0], t[1], t[2], .04, 5); }
  b.c(PAL.coal).cyl(x, y + 1.27, z, .2, .2, .03, 8).cyl(x, y + 1.29, z, .13, .13, .2, 8);
  b.c(PAL.red).lathe(x, y + .9, z, [[.2, 0], [.22, .04], [.2, .08], [0, .08]], 8);
  for (const u of [-1, 1]) { const a = P2(u * .24, 0, .82), t = P2(u * .62, -.05, 1.05); b.c(PAL.woodD).spike(a[0], a[1], a[2], t[0], t[1], t[2], .022, 4); }
}
// the island's tree: fuller and darker than the pines, hung with baubles and lights (in BANDS bands, bottom to top), a star
// on top. Returns the lights.
function buildXmas(b, t) {
  const { x, y, z, h } = t, R = h * .3, lights = [], bauble = [PAL.red, PAL.gold, '#4a7fd0', '#e8e4f0'], lc = [[1, .84, .5], [1, .38, .3], [.45, .9, .45], [.5, .7, 1]];
  b.c(PAL.trunk).cyl(x, y - .1, z, .2, .16, h * .16, 7);
  const tiers = 6;
  for (let k = 0; k < tiers; k++) {
    const f = k / tiers, rr = R * (1 - f * .8), y0 = y + h * (.12 + f * .7), th = h * (.3 - f * .12), a = k * .55;
    b.c(k & 1 ? PAL.xmasD : PAL.xmas).cyl(x, y0, z, rr, 0, th, 9, 'b', a);
    b.c(PAL.snow).cyl(x, y0 + th * .62, z, rr * .3, 0, th * .38, 9, 'b', a + .3);
    for (const [q, kind] of [[.1, 0], [.42, 1]]) {
      const n = Math.max(4, Math.round(rr * (kind ? 4 : 6))), r = rr * (1 - q) + .04, yy = y0 + th * q;
      for (let j = 0; j < n; j++) {
        const aa = a + (j + kind * .5) / n * TAU + k * .3, px = x + Math.sin(aa) * r, pz = z - Math.cos(aa) * r;
        if (kind === 0 && j % 2 === 0) b.c(bauble[(j / 2 + k) % 4]).ball(px, yy - .04, pz, .1, 6, 4);
        else { const c = lc[(j + k) % 4], g = GRP.tier + clamp(Math.floor((yy - y - h * .12) / (h * .72) * BANDS), 0, BANDS - 1); b.set({ col: c, mat: g }).ball(px, yy, pz, .055, 5, 3).set({ mat: 0 }); lights.push({ p: [px, yy, pz], c, g }); }
      }
    }
  }
  // the star, flat to the camera
  const sy = y + h * .95, rv = [SQ2, 0, -SQ2];
  b.set({ col: P('gold'), mat: GRP.star });
  b.ball(x, sy, z, .16, 6, 4);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, d = [rv[0] * Math.sin(a), Math.cos(a), rv[2] * Math.sin(a)]; b.spike(x, sy, z, x + d[0] * .46, sy + d[1] * .46, z + d[2] * .46, .12, 4); }
  b.set({ mat: 0 });
  return { lights, star: [x, sy, z] };
}
function buildPresent(b, p) {
  const [box, rib] = [[PAL.red, PAL.gold], ['#4a7fd0', PAL.cream], [PAL.green, PAL.red], [PAL.mustard, PAL.red]][p.c], s = p.s;
  b.at(p.x, p.y, p.z, p.rot, () => { b.c(box).cbox(0, s / 2 - .04, 0, s, s, s * .9); b.c(rib).cbox(0, s / 2 - .04, 0, s + .02, s + .02, .07).cbox(0, s / 2 - .04, 0, .07, s + .02, s * .9 + .02).ball(0, s - .02, 0, .07, 5, 3); });
}
// the fishermen's things: a bucket each to sit on, a hole each in the ice, a sled with a crate and a thermos
function buildFishing(b, W) {
  const y = ICE.y;
  for (const [i, f] of W.fishers.entries()) {
    b.c(i ? PAL.bucketB : PAL.bucket).lathe(f.x, y, f.z, [[0, 0], [.16, 0], [.19, .38], [0, .38]], 8);
    const h = f.hole;
    b.set({ ol: false }).c(PAL.slush).lathe(h.x, y + .004, h.z, [[.32, 0], [.17, .012]], 10).c(PAL.hole).lathe(h.x, y + .006, h.z, [[.17, 0], [0, 0]], 10).set({ ol: true });
    for (let k = 0; k < 5; k++) { const a = k * 1.3 + i, r = .34 + (k % 2) * .08; b.c(PAL.slush).cbox(h.x + Math.cos(a) * r, y + .02, h.z + Math.sin(a) * r, .07, .04, .05); }
  }
  const s = W.sled;
  b.at(s.x, y, s.z, s.h, () => {
    b.c(PAL.red).cbox(0, .1, 0, .5, .16, .9); b.c(PAL.dark).cbox(-.2, .02, 0, .04, .04, .92).cbox(.2, .02, 0, .04, .04, .92);
    b.c(PAL.woodL).cbox(0, .3, .1, .38, .24, .42); b.c(PAL.green).cyl(.1, .18, -.25, .05, .05, .26, 6); b.c(PAL.cream).cyl(.1, .44, -.25, .04, .03, .04, 6);
  });
}
// a little pond hockey goal: a red frame, a white net (strands)
function buildGoal(b, g) {
  b.at(g.x, ICE.y, g.z, g.h, () => {
    b.c(PAL.goal);
    for (const s of [-1, 1]) { b.cyl(s * .62, 0, 0, .04, .04, .62, 6); b.zcyl(s * .62, .03, .27, .035, .27, 5); b.spike(s * .62, .62, 0, s * .62, .03, .54, .03, 4); }
    b.xcyl(0, .62, 0, .04, .66, 6); b.xcyl(0, .03, .54, .035, .62, 5);
    b.set({ ol: false }).c(PAL.net);
    for (let q = 1; q < 5; q++) { const t = q / 5; b.cbox(0, lerp(.62, .03, t), lerp(0, .54, t), 1.24, .014, .014); }
    for (let i = -3; i <= 3; i++) b.spike(i * .18, .62, 0, i * .18, .03, .54, .007, 3);
    for (const s of [-1, 1]) for (let q = 1; q < 3; q++) { const t = q / 3; b.spike(s * .62, .03, t * .54, s * .62, lerp(.62, .03, t), t * .54, .007, 3); }
    b.set({ ol: true });
  });
}

// ---- people, in parts (drawn into one batch each frame): a body, a head with a hat, mittens, skates or boots, legs
// for sitting; a hockey stick, a puck; a jigging rod and its line, a fish; birds (a body and two wings)
function buildPersonBody(b, o) {   // origin at the bottom of the coat, like the skater's
  const t = o.tall || 1, Y = v => v * t, sx = o.wide || 1;
  b.c(o.coat).lathe(0, 0, 0, [[0, Y(.12)], [.25, Y(.12)], [.29, Y(.2)], [.28, Y(.36)], [.24, Y(.52)], [.17, Y(.62)], [0, Y(.64)]], 7, sx, .92);
  b.c(o.trim).lathe(0, 0, 0, [[.255, Y(.11)], [.295, Y(.19)], [.25, Y(.21)]], 7, sx, .92);
  if (o.stripe) b.c(o.trim).lathe(0, 0, 0, [[.285, Y(.3)], [.285, Y(.38)], [.27, Y(.4)]], 7, sx * 1.01, .93);
  b.c(PAL.dark).cbox(0, Y(.44), -.265, .05, .05, .03).cbox(0, Y(.32), -.28, .05, .05, .03);
  b.c(o.scarf).lathe(0, 0, 0, [[0, Y(.57)], [.2, Y(.57)], [.215, Y(.63)], [.19, Y(.69)], [0, Y(.69)]], 7);
}
function buildPersonHead(b, o) {   // origin at the neck
  b.c(o.skin || PAL.skin).ball(0, .19, 0, .2, 8, 5);
  b.c(PAL.dark).cbox(-.075, .21, -.185, .04, .055, .03).cbox(.075, .21, -.185, .04, .055, .03);
  b.c(PAL.cheek).cbox(-.12, .15, -.165, .06, .03, .03).cbox(.12, .15, -.165, .06, .03, .03);
  if (o.hair) b.c(o.hair).lathe(0, 0, .03, [[.2, .1], [.215, .2], [.2, .32], [.12, .39], [0, .41]], 8);
  switch (o.hat) {
    case 'beanie': b.c(o.hatC).lathe(0, 0, 0, [[.215, .2], [.22, .27], [.19, .35], [.12, .4], [0, .42]], 8); b.c(o.hatT).lathe(0, 0, 0, [[.21, .17], [.225, .19], [.225, .25], [.21, .26], [0, .26]], 8); b.ball(0, .45, .02, .075, 6, 4); break;
    case 'tomte': b.c(o.hatC).lathe(0, 0, 0, [[.215, .2], [.2, .3], [.14, .42], [.07, .52], [0, .58]], 8); b.c(o.hatT).lathe(0, 0, 0, [[.21, .17], [.225, .19], [.225, .25], [.21, .26], [0, .26]], 8); b.ball(0, .58, .04, .065, 6, 4); break;
    case 'ushanka': b.c(o.hatC).lathe(0, 0, 0, [[.235, .2], [.245, .3], [.21, .38], [0, .41]], 8); b.c(o.hatT).cbox(0, .27, -.21, .3, .12, .06); b.c(o.hatC).cbox(-.22, .13, .02, .06, .17, .15).cbox(.22, .13, .02, .06, .17, .15); break;
    case 'cap': b.c(o.hatC).lathe(0, 0, 0, [[.215, .27], [.225, .32], [.16, .37], [0, .38]], 8); b.cbox(0, .29, -.22, .22, .03, .12); break;
    case 'muffs': b.c(o.hatC).ball(-.205, .19, .01, .07, 6, 3).ball(.205, .19, .01, .07, 6, 3); b.cbox(0, .4, .01, .3, .03, .05); break;
    case 'helmet': b.c(o.hatC).lathe(0, 0, .01, [[.225, .16], [.235, .28], [.19, .38], [0, .43]], 8); b.c(PAL.dark).cbox(0, .23, -.215, .26, .03, .03); break;
  }
  if (o.beard) { b.c(o.beard).lathe(0, .02, -.11, [[0, -.04], [.12, -.02], [.16, .06], [.15, .12], [0, .13]], 8, 1, .55); b.cbox(0, .13, -.2, .16, .035, .04); }
}
function buildMittenC(b, col) { b.c(col).ball(0, 0, 0, .065, 6, 3); }
function buildSkateC(b, boot, lace) {
  b.c(PAL.blade).cbox(0, .022, -.01, .018, .044, .3);
  b.c(PAL.iron).cbox(0, .052, -.12, .04, .02, .05).cbox(0, .052, .1, .04, .02, .05);
  b.c(boot).lathe(0, .058, -.02, [[0, 0], [.075, 0], [.08, .05], [.065, .13], [.055, .17], [0, .17]], 6, 1, 1.4);
  b.c(lace).cbox(0, .14, -.07, .05, .02, .05);
}
function buildBoots(b, col) { for (const s of [-1, 1]) { b.c(col).cbox(s * .1, .07, -.03, .13, .14, .22); b.c(PAL.dark).cbox(s * .1, .01, -.03, .14, .03, .23); } }
// legs for sitting: origin at the seat (the hips), thighs forward, shins down to the ground `seat` below
function buildSeatLegs(b, o) {
  const s = o.seat;
  for (const x of [-.11, .11]) {
    b.c(o.legs).cbox(x, .06, -.16, .15, .14, .36).cbox(x, (-s + .12) / 2 + .02, -.3, .13, s - .06, .13);
    b.c(o.boots).cbox(x, -s + .07, -.34, .14, .14, .23); b.c(PAL.dark).cbox(x, -s + .01, -.34, .15, .03, .24);
  }
}
function buildStick(b, col) {   // origin at the top hand, the shaft down -z, the blade to the right at the end
  b.c(col).cbox(0, 0, -.47, .04, .03, .94); b.c(PAL.trim).cbox(0, 0, -.02, .05, .04, .08);
  b.c(PAL.dark).cbox(.07, -.01, -.95, .2, .09, .035);
}
function buildPuck(b) { b.c(PAL.dark).cyl(0, 0, 0, .06, .06, .035, 8); }
function buildRod(b) { b.c(PAL.woodL).cbox(0, 0, 0, .04, .04, .15); b.c(PAL.dark).cbox(0, 0, -.3, .014, .014, .46); b.c(PAL.red).cbox(0, 0, -.1, .06, .06, .05); }
function buildLine(b) { b.set({ ol: false }).c(PAL.trim).cbox(0, -.5, 0, .01, 1, .01).set({ ol: true }); }   // one metre, scaled to fit
function buildFish(b) {   // a perch: green-gold with dark bars, an orange tail. Origin at its middle, nose to -z
  b.c('#9aa65a').lathe(0, -.06, 0, [[0, 0], [.04, .02], [.055, .06], [.04, .1], [0, .12]], 6, .5, 1.9);
  b.c(PAL.dark).cbox(0, .02, -.03, .055, .03, .025).cbox(0, .02, .04, .05, .03, .025);
  b.c(PAL.carrot).spike(0, 0, .1, 0, 0, .2, .05, 4);
}
function buildBirdBody(b, o) {   // origin on the ground between the feet, facing -z
  const s = o.s;
  b.c(o.back).lathe(0, .07 * s, .01 * s, [[0, 0], [.07 * s, .02 * s], [.085 * s, .07 * s], [.06 * s, .12 * s], [0, .14 * s]], 6, 1, 1.45);
  b.c(o.belly).ball(0, .12 * s, -.05 * s, .066 * s, 6, 4);
  b.c(o.head).ball(0, .21 * s, -.08 * s, .058 * s, 6, 4);
  if (o.cap) b.c(o.cap).ball(0, .245 * s, -.08 * s, .042 * s, 6, 3);
  b.c(PAL.dark).cbox(-.05 * s, .22 * s, -.1 * s, .012 * s, .02 * s, .02 * s).cbox(.05 * s, .22 * s, -.1 * s, .012 * s, .02 * s, .02 * s);
  b.c(o.beak).spike(0, .205 * s, -.13 * s, 0, .195 * s, -.19 * s, .022 * s, 4);
  b.c(o.tail).cbox(0, .15 * s, .15 * s, .055 * s, .018 * s, .14 * s);
  b.set({ ol: false }).c(PAL.dark).cbox(-.022 * s, .04 * s, 0, .012 * s, .08 * s, .012 * s).cbox(.022 * s, .04 * s, 0, .012 * s, .08 * s, .012 * s).set({ ol: true });
}
function buildBirdWing(b, o, side) {   // origin at the shoulder, out to the side
  const s = o.s;
  b.c(o.wing).cbox(side * .075 * s, 0, .015 * s, .15 * s, .016 * s, .1 * s);
  b.c(o.tip).cbox(side * .17 * s, 0, .03 * s, .05 * s, .014 * s, .08 * s);
}

// ---- the evening's things
// a snow lantern (a little pyramid of snowballs with a candle inside), built on the ice by the picnic
function buildSnowLantern(b, o) {
  const { x, z } = o, y = ICE.y;
  for (const [n, r, yy, s] of [[9, .34, .1, .12], [7, .26, .3, .11], [5, .16, .48, .1], [1, 0, .62, .1]])
    for (let i = 0; i < n; i++) { const a = i / n * TAU + yy * 3; b.c(i & 1 ? PAL.snow : PAL.snowSide).ball(x + Math.cos(a) * r, y + yy, z + Math.sin(a) * r, s, 6, 4); }
  b.set({ col: P('win'), mat: GRP.wish, ol: false }).ball(x, y + .22, z, .13, 6, 4).set({ mat: 0, ol: true });
  return [x, y + .5, z];
}
// the dog's kennel: a little red house with a dark doorway toward the pond
function buildKennel(b, k) {
  b.at(k.x, k.y, k.z, k.h, () => {
    b.c(PAL.falu).cbox(0, .28, 0, .72, .56, .84); b.c(PAL.falu).gable(-.36, -.42, .42, .56, .3, -1).gable(.36, -.42, .42, .56, .3, 1);
    b.c(PAL.roof).roof(-.46, .46, -.5, .5, .54, .32, .06); b.c(PAL.snow).roof(-.48, .48, -.52, .52, .6, .32, .05);
    b.c(PAL.dark).face(-.17, 0, .17, .38, -.425); b.c(PAL.trim).cbox(0, .02, -.44, .5, .04, .03);
    b.c(PAL.bucketB).cyl(.5, 0, -.5, .1, .12, .07, 7);
  });
}
// the dog: a cheerful orange spets with a cream chest and a curled tail. In parts: body, head (origin at the neck), one leg
// (origin at the hip, the paw on the ground .3 below), the tail (origin at its root)
const DOG = { coat: '#d98a3a', coatD: '#b86e2a', cream: '#f2e2c4' };
function buildDogBody(b) {
  b.c(DOG.coat).cbox(0, .37, .02, .26, .23, .58); b.c(DOG.coatD).cbox(0, .49, .04, .2, .03, .46);
  b.c(DOG.cream).cbox(0, .33, -.25, .22, .22, .12); b.c(PAL.red).cbox(0, .47, -.27, .24, .05, .06);
}
function buildDogHead(b) {
  b.c(DOG.coat).cbox(0, .07, -.07, .22, .2, .2);
  b.c(DOG.cream).cbox(0, .02, -.2, .11, .09, .12).cbox(0, -.005, -.1, .17, .06, .1);
  b.c(PAL.dark).cbox(0, .055, -.265, .05, .04, .03).cbox(-.06, .1, -.175, .03, .04, .02).cbox(.06, .1, -.175, .03, .04, .02);
  b.c(DOG.coatD); for (const s of [-1, 1]) b.spike(s * .07, .15, -.04, s * .085, .28, -.05, .045, 3);
}
function buildDogLeg(b) { b.c(DOG.coat).cbox(0, -.13, 0, .075, .28, .08); b.c(DOG.cream).cbox(0, -.285, -.015, .085, .04, .11); }
function buildDogTail(b) { b.c(DOG.coat).spike(0, 0, 0, 0, .2, .06, .07, 4); b.c(DOG.cream).ball(0, .2, .03, .065, 5, 3); }
// a wooden sled for the hill: two runners curled up at the front, slats to sit on. Origin on the ground, front to -z
function buildSled(b, col) {
  b.c(PAL.iron); for (const s of [-1, 1]) { b.cbox(s * .2, .02, .05, .03, .03, .85); b.spike(s * .2, .02, -.37, s * .2, .2, -.5, .02, 3); }
  b.c(col).cbox(0, .14, .05, .48, .05, .78); b.c(PAL.woodD); for (const s of [-1, 1]) for (const zz of [-.25, .3]) b.cbox(s * .2, .08, zz, .04, .12, .04);
  b.c(PAL.cream).cbox(0, .17, -.33, .5, .025, .06);
}
// a mug of cocoa, for carrying (origin at its bottom)
function buildMug(b) { b.c(PAL.cream).cyl(0, 0, 0, .075, .085, .15, 8); b.c(PAL.red).cyl(0, .05, 0, .087, .084, .035, 8, ''); b.c('#7a4426').cyl(0, .137, 0, .066, .066, .014, 8, 't'); b.c(PAL.cream).cbox(.1, .075, 0, .035, .08, .025); }
