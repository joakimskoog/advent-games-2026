// =====================================================================================
//  The static world, built once from the run's height function: terrain (a run-space grid,
//  fine on the piste, coarse on the mountain sides), kickers, the forest, rocks, marker poles,
//  fences, the start gate, the finish arch, the lodge and its Christmas tree, the Christmas
//  lights, and the far peaks. Written in chunks down the run so the renderer can cull them.
// =====================================================================================
const CHUNK = 40;
const U_IN = []; for (let u = -48; u <= 48; u += 2) U_IN.push(u);
const U_OUT = [51, 55, 60, 67, 76, 88, 104, 125, 152, 190, 240];
const BULBS = [];
// chunked writer: items go into the chunk of their z; each set is written chunk by chunk
function chunked() { return { items: [] }; }
function addItem(set, z, fn) { set.items.push({ z, fn }); }
function writeChunks(set) {
  set.items.sort((a, b) => a.z - b.z);
  const d = [], chunks = []; let i = 0;
  const b = new MB(d);
  while (i < set.items.length) {
    const c0 = Math.floor((set.items[i].z - RUN.z0) / CHUNK), first = d.length / STRIDE;
    while (i < set.items.length && Math.floor((set.items[i].z - RUN.z0) / CHUNK) === c0) { b.m = M4.make(); b.st.length = 0; b.ol = 0; set.items[i].fn(b); i++; }
    const n = d.length / STRIDE - first; if (!n) continue;
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let k = first * STRIDE; k < d.length; k += STRIDE) for (let j = 0; j < 3; j++) { const v = d[k + j]; if (v < mn[j]) mn[j] = v; if (v > mx[j]) mx[j] = v; }
    chunks.push({ first, count: n, c: V.lerp(mn, mx, 0.5), r: V.dist(mn, mx) / 2 });
  }
  return { f32: new Float32Array(d), chunks };
}

// ---- terrain colour per triangle: piste snow, bank snow, rocky steeps
const _sn = C.snow, _snP = C.snowP, _snB = C.snowB;
function terrainCol(cx, cz, ny, d) {
  const n = hash2(Math.floor(cx * 3.1), Math.floor(cz * 3.7)) * 0.012;
  if (ny < 0.62 && d > 18) return V.lerp(C.rock, C.rockD, sat(0.5 + n * 30));
  let c = d < 0 ? _sn : d < 10 ? _snP : _snB;
  if (ny < 0.8 && d > 8) c = V.lerp(c, [0.86, 0.89, 0.96], 0.6);
  return [c[0] + n, c[1] + n, c[2] + n * 0.5];
}
function terrainRows(nearSet, farSet) {
  const zs = []; for (let z = RUN.z0; z <= RUN.end + 0.01; z += 2) zs.push(z);
  const us = [...U_OUT.map(u => -u).reverse(), ...U_IN, ...U_OUT];
  const inLo = U_OUT.length, inHi = U_OUT.length + U_IN.length - 1;
  const P = zs.map(z => { const c = clX(z); return us.map(u => [c + u, snowH(c + u, z), z]); });
  for (let r = 0; r < zs.length - 1; r++) {
    const z = zs[r], W = halfW(z + 1);
    const rowFn = (lo, hi) => b => {
      for (let i = lo; i < hi; i++) {
        const a = P[r][i], bb = P[r][i + 1], c = P[r + 1][i], e = P[r + 1][i + 1];
        const um = (us[i] + us[i + 1]) / 2, d = Math.abs(um) - W;
        // alternate the diagonal so the facets don't all lean the same way
        const flipD = ((i + r) & 1) === 0;
        const t1 = flipD ? [a, c, bb] : [a, c, e], t2 = flipD ? [bb, c, e] : [a, e, bb];
        for (const [p, q, s] of [t1, t2]) {
          const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = s[0] - p[0], vy = s[1] - p[1], vz = s[2] - p[2];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.hypot(nx, ny, nz) || 1;
          b.wtri(p, q, s, terrainCol((p[0] + q[0] + s[0]) / 3, (p[2] + q[2] + s[2]) / 3, ny / nl, d));
        }
      }
    };
    addItem(nearSet, z, rowFn(inLo, inHi));
    addItem(farSet, z, rowFn(0, inLo)); addItem(farSet, z, rowFn(inHi, us.length - 1));
  }
}
// ---- a kicker: its ramp, sides and back face follow the same function as the physics
function kickerMesh(b, k) {
  const hw = k.w / 2 + 1.2, NA = 12, NB = 3, NC = 8, pts = [];
  const along = []; for (let i = 0; i <= NA; i++) along.push(k.len * i / NA); for (let i = 1; i <= NB; i++) along.push(k.len + k.back * i / NB);
  const across = []; for (let j = 0; j <= NC; j++) across.push(-hw + 2 * hw * j / NC);
  // extra columns at the flat top's edges so the sides read as walls
  across.splice(1, 0, -k.w / 2 - 0.1); across.splice(across.length - 1, 0, k.w / 2 + 0.1); across.sort((a, c) => a - c);
  for (const a of along) { const z = k.z0 + a, c = clX(z) + k.u; pts.push(across.map(v => [c + v, snowH(c + v, z) + kickerH(k, a, v) - (Math.abs(v) > k.w / 2 + 0.6 ? 0.06 : 0), z])); }
  for (let i = 0; i < along.length - 1; i++) for (let j = 0; j < across.length - 1; j++) {
    const a = pts[i][j], bb = pts[i][j + 1], c = pts[i + 1][j], e = pts[i + 1][j + 1];
    const lip = i === NA - 1 && Math.abs(across[j] + across[j + 1]) / 2 < k.w / 2, back = i >= NA;
    const col = lip ? C.blue : back ? [0.83, 0.88, 0.97] : (i & 1 ? C.packed : [0.9, 0.94, 1.0]);
    b.wtri(a, c, bb, col); b.wtri(bb, c, e, col);
  }
  // candy-striped posts at the lip corners, a little flag on each
  const zl = k.z, cl = clX(zl) + k.u, ph = k.big ? 2.6 : 1.4;
  for (const s of [-1, 1]) {
    const x = cl + s * (k.w / 2 + 0.5), y = snowH(x, zl);
    b.line(0.03);
    for (let i = 0; i < 5; i++) b.at(x, y + i * ph / 5, zl, 0, 0, 0, () => b.col(i & 1 ? 'white' : 'red').cyl(k.big ? 0.13 : 0.07, k.big ? 0.13 : 0.07, ph / 5, 6));
    b.line(0).at(x, y + ph - 0.35, zl, s > 0 ? 0 : PI, 0, 0, () => b.t(0.25, 0, 0).col(k.big ? 'gold' : 'orange').box(0.5, 0.32, 0.03));
    if (k.big) for (let i = 0; i < 10; i++) BULBS.push(x, y + 0.3 + i * 0.24, zl, (i * 0.37 + s) % 1, 0.22);
  }
}
// ---- a pine: trunk, three tiers, a snow cap. far ones are a single cone
function pine(b, t) {
  const y = snowH(t.x, t.z) - 0.2, s = t.s;
  if (t.far) { b.at(t.x, y, t.z, wr(0, TAU), 0, 0, () => { b.col(wrnd() < 0.5 ? 'pine' : 'pineD').cyl(1.7 * s, 0, 5.2 * s, 5); b.at(0, 3.6 * s, 0, 0, 0, 0, () => b.col('snowP').cyl(0.58 * s, 0, 1.7 * s, 5)); }); return; }
  b.at(t.x, y, t.z, wr(0, TAU), 0, 0, () => {
    b.col('trunk').cyl(0.2 * s, 0.14 * s, 1.0 * s, 5);
    const tiers = [[0.7, 1.55, 1.55], [1.55, 1.2, 1.35], [2.35, 0.85, 1.2]];
    tiers.forEach(([h, r, l], i) => { b.at(0, h * s, 0, i * 0.7, 0, 0, () => b.col(i === 1 ? 'pineL' : 'pine').cyl(r * s, 0, l * s, 6)); });
    b.at(0, 3.0 * s, 0, 0.3, 0, 0, () => b.col('snow').cyl(0.42 * s, 0, 0.58 * s, 6));
    // snow resting on the lower tiers
    b.at(0, 1.62 * s, 0, 0.2, 0, 0, () => b.col('snowP').cyl(0.62 * s, 0, 0.55 * s, 6));
  });
}
function rock(b, r) {
  const y = snowH(r.x, r.z) - r.r * 0.3;
  b.at(r.x, y, r.z, wr(0, TAU), 0, 0, () => {
    b.col('rock').sph(r.r, r.r * 0.72, r.r * 0.9, 6, 4, 0.22);
    b.at(0, r.r * 0.45, 0, 0, 0, 0, () => b.col('snow').sph(r.r * 0.78, r.r * 0.32, r.r * 0.7, 6, 3, 0.15));
  });
}
function pole(b, p) {
  const y = snowH(p.x, p.z);
  b.at(p.x, y, p.z, 0, 0, 0, () => { b.col('orange').cyl(0.05, 0.05, 1.3, 4); b.at(0, 1.3, 0, 0, 0, 0, () => b.col('blue').cyl(0.06, 0.06, 0.32, 4)); });
}
// an arch over the run: two posts, a beam, a checker banner
function arch(b, z, half, h, colA, colB, bulbs) {
  const c = clX(z);
  for (const s of [-1, 1]) {
    const x = c + s * half, y = snowH(x, z) - 0.3;
    for (let i = 0; i < 6; i++) b.at(x, y + i * h / 6, z, 0, 0, 0, () => b.col(i & 1 ? colB : colA).cyl(0.42, 0.42, h / 6, 8));
    b.at(x, y + h, z, 0, 0, 0, () => b.col(colA).sph(0.55, 0.45, 0.55, 8, 4));
  }
  const y0 = Math.max(snowH(c - half, z), snowH(c + half, z)) - 0.3 + h;
  b.at(c, y0 - 0.3, z, 0, 0, 0, () => b.col(colA).box(half * 2, 0.6, 0.6));
  const n = Math.round(half * 2 / 0.8);
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) b.at(c - half + (i + 0.5) * half * 2 / n, y0 - 0.85 - j * 0.5, z, 0, 0, 0, () => b.col((i + j) & 1 ? 'ink' : 'white').box(half * 2 / n, 0.5, 0.08));
  if (bulbs) for (let i = 0; i <= 40; i++) { const t = i / 40; BULBS.push(c - half + t * half * 2, y0 + 0.08 + Math.sin(t * PI * 6) * 0.08, z - 0.36, (i * 0.618) % 1, 0.3); }
}
// the lodge: a big-roofed A-frame with warm windows, a deck and string lights
function lodge(b, x, z, ry, big) {
  const y = snowH(x, z) - 0.4, w = big ? 12 : 7, d = big ? 9 : 6, h = big ? 4 : 2.8;
  b.at(x, y, z, ry, 0, 0, () => {
    b.at(0, h / 2, 0, 0, 0, 0, () => b.col('wood').box(w, h, d));
    for (let i = 0; i < (big ? 4 : 2); i++) b.at(-w / 2 + (i + 0.5) * w / (big ? 4 : 2), h * 0.55, -d / 2 - 0.02, 0, 0, 0, () => b.col('window', 1).box(1.2, 1.3, 0.1));
    b.at(0, h, 0, 0, 0, 0, () => { b.col('roof').roof(w + 1.6, big ? 5.5 : 3.4, d + 1.4); b.at(0, 0.25, 0, 0, 0, 0, () => b.col('snow').roof(w + 1.9, big ? 5.5 : 3.4, d + 1.2)); });
    b.at(w * 0.3, h + 2.5, d * 0.2, 0, 0, 0, () => b.col('stone').box(1, 4, 1));
    if (big) { b.at(0, h + 1.6, -d / 2 - 0.75, 0, 0, 0, () => b.col('window', 1).box(1.8, 1.8, 0.1)); b.at(0, 0.25, -d / 2 - 1.6, 0, 0, 0, () => b.col('woodD').box(w, 0.5, 3)); }
  });
  if (big) {
    const cs = Math.cos(ry), sn = Math.sin(ry), loc = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    for (let i = 0; i <= 30; i++) { const t = i / 30, lx = (t - 0.5) * (w + 1.6); BULBS.push(...loc(lx, h + 5.5 * (1 - Math.abs(t - 0.5) * 2) + 0.2, -d / 2 - 0.8), (i * 0.41) % 1, 0.26); }
  }
}
// the Christmas tree by the lodge, with lights spiralling up it and a gold star
function xmasTree(b, x, z) {
  const y = snowH(x, z) - 0.2, s = 3.4;
  pine(b, { x, z, s, far: false });
  b.at(x, y + 3.3 * s, z, 0, 0, 0, () => b.col('gold', 1.2).sph(0.55, 0.55, 0.2, 5, 3));
  for (let i = 0; i < 150; i++) { const t = i / 150, h = 0.9 + t * 2.3, r = (1.6 - t * 1.05) * s * 0.92, a = t * TAU * 6.5;
    BULBS.push(x + Math.cos(a) * r, y + h * s, z + Math.sin(a) * r, (i * 0.618) % 1, 0.3); }
}
function fence(b, s) {
  for (let z = FENCE_Z0; z < FENCE_Z1; z += 4) {
    const x0 = clX(z) + s * FENCE_U, x1 = clX(z + 4) + s * FENCE_U, y0 = snowH(x0, z), y1 = snowH(x1, z + 4);
    b.at(x0, y0, z, 0, 0, 0, () => b.col('metal').cyl(0.05, 0.05, 1.1, 4));
    const mid = [(x0 + x1) / 2, (y0 + y1) / 2 + 0.6, z + 2], dz = 4, dy = y1 - y0;
    b.at(mid[0], mid[1], mid[2], Math.atan2(x1 - x0, dz), -Math.atan2(dy, dz), 0, () => b.col('orange').box(0.05, 0.75, Math.hypot(dz, dy)));
  }
}
function startArea(b) {
  arch(b, RUN.start - 6, 7, 4.2, 'blue', 'white', false);
  lodge(b, clX(RUN.start - 24) - 16, RUN.start - 26, -PI / 2 + 0.25, false);
}
// ---- the far peaks: a ring of big faceted cones with snow caps (their own buffer, lightly hazed)
function farPeaks() {
  const b = new MB(), cz = 900;
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * TAU + wr(-0.05, 0.05), R0 = wr(1500, 2600), x = Math.sin(a) * R0 * 1.1, z = cz + Math.cos(a) * R0;
    const top = wr(150, 720) + (z < 600 ? 160 : 0), base = -900, h = top - base, r = h * wr(0.5, 0.8), cap = wr(0.32, 0.45), seg = 6 + Math.floor(wr(0, 3));
    b.at(x, base, z, wr(0, TAU), 0, 0, () => {
      b.col(wrnd() < 0.5 ? '#8e9fc4' : '#7f90b8').cyl(r, r * cap, h * (1 - cap), seg);
      b.at(0, h * (1 - cap), 0, 0, 0, 0, () => b.col('#f2f6ff').cyl(r * cap, 0, h * cap, seg));
    });
  }
  return b.done();
}
function buildWorld() {
  placeThings();
  const near = chunked(), far = chunked();
  terrainRows(near, far);
  for (const k of KICKERS) addItem(near, k.z, b => kickerMesh(b, k));
  for (const t of TREES) addItem(t.far ? far : near, t.z, b => pine(b, t));
  for (const r of ROCKS) addItem(near, r.z, b => rock(b, r));
  for (const p of POLES) addItem(near, p.z, b => pole(b, p));
  addItem(near, RUN.start, startArea);
  addItem(near, RUN.finish, b => arch(b, RUN.finish, 11, 5.5, 'red', 'white', true));
  addItem(near, FENCE_Z0, b => { fence(b, -1); fence(b, 1); });
  addItem(near, 1836, b => lodge(b, clX(1836) + 26, 1840, PI / 2 - 0.15, true));
  addItem(near, 1800, b => lodge(b, clX(1800) - 30, 1812, -PI / 2 + 0.3, false));
  addItem(near, 1858, b => lodge(b, clX(1858) - 34, 1866, -PI / 2, false));
  addItem(near, 1826, b => xmasTree(b, clX(1826) - 18, 1826));
  return { near: writeChunks(near), far: writeChunks(far), peaks: farPeaks() };
}
