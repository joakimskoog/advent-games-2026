// =====================================================================================
//  The village that wakes up: something for every house (it rises when the house is lit), the bridges, the two
//  garlanded trees of each gate, and the northern lights.
// =====================================================================================
const POPS = ['snowman', 'lights', 'kids', 'gifts', 'tree', 'deer', 'kids', 'lights', 'snowman', 'candy', 'tree', 'lights', 'bonfire', 'bunting'];
const POPW = [];                                    // where the waving children stand: { i, p, ry }
const HOUSE_XZ = (H, lx, lz) => [H.x + lx * H.c + lz * H.s, H.z - lx * H.s + lz * H.c];
const flatAt = (x, z, r, g) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * .7, r * .7], [-r * .7, -r * .7]].every(([a, b]) => Math.abs(groundH(x + a, z + b) - g) < .15 && !houseAt(x + a, z + b, 1.2));
// the yard spot for house i's pop-up: beside the front door if the ground is flat there
function popSpot(H) {
  const w = H.w / 2, d = H.d / 2, sd = H.i % 2 ? -1 : 1;
  for (const [lx, lz] of [[sd * (w + 6.5), d + 2.5], [-sd * (w + 6.5), d + 2.5], [sd * (w + 7), -1], [-sd * (w + 7), -1], [0, d + 8], [sd * (w + 6), -d - 3], [0, -d - 8]]) { const [x, z] = HOUSE_XZ(H, lx, lz); if (flatAt(x, z, 4.4, H.base)) return { x, z, ry: Math.atan2(x - H.x, z - H.z) }; }
  const [x, z] = HOUSE_XZ(H, 0, d + 8); return { x, z, ry: H.h };
}
// the nearest other house on the same island, for the string of lights to run to
const NEXT = HOUSES.map(H => { let best = null, bd = 64; for (const Q of HOUSES) if (Q.i !== H.i && Math.abs(Q.base - H.base) < .1) { const d = Math.hypot(Q.x - H.x, Q.z - H.z); if (d < bd) { bd = d; best = Q; } } return best; });
const BULB = [[1, .34, .24], [1, .74, .32], [.45, .95, .55], [.45, .72, 1], [1, .55, .62]];
function bulbString(b, p0, p1, h, sag, n, off = 0) {   // lights hung between two points, sagging
  const at = u => [lerp(p0[0], p1[0], u), h - sag * 4 * u * (1 - u), lerp(p0[1], p1[1], u)], q = []; for (let i = 0; i <= n; i++) q.push(at(i / n)); b.col('black').tube(q, .035, 3, [0, 1, 0]);
  for (let i = 1; i < n; i++) b.col(BULB[(i + off) % 5], 4.2).gem(q[i][0], q[i][1] - .24, q[i][2], .2);
}
// poles along the way from this house to the next, hung with bulbs between them
function lightsPlan(H, i, sp) {
  const Q = NEXT[i], dir = Q ? V.norm([Q.x - H.x, 0, Q.z - H.z]) : [Math.cos(sp.ry - 1.1), 0, Math.sin(sp.ry - 1.1)];
  const a0 = [H.x + dir[0] * 9, H.z + dir[2] * 9], len = Q ? Math.hypot(Q.x - H.x, Q.z - H.z) - 18 : 16, n = Math.max(2, Math.round(len / 9)), pole = [];
  for (let j = 0; j <= n; j++) pole.push([a0[0] + dir[0] * len * j / n, a0[1] + dir[2] * len * j / n]); return pole;
}
// the ground each pop-up, bridge and gate takes, so that no tree grows there: [x, z, radius]
function wakeSpots() {
  const o = []; for (const H of HOUSES) { const sp = popSpot(H); o.push([sp.x, sp.z, 8]); const f = HOUSE_XZ(H, 0, H.d / 2 + 5); o.push([f[0], f[1], 5]); if (POPS[H.i] === 'lights') for (const q of lightsPlan(H, H.i, sp)) o.push([q[0], q[1], 3.2]); }
  for (const B of BRIDGES) for (let u = 0; u <= 1; u += .1) o.push([lerp(B.a[0], B.b[0], u), lerp(B.a[1], B.b[1], u), 7]);
  for (const G of GATES) for (const s of [-1, 0, 1]) o.push([G.x + G.ux * s * TUNE.GATE_GAP / 2, G.z + G.uz * s * TUNE.GATE_GAP / 2, 7]); return o;
}
function popup(b, H, i) {
  const k = POPS[i], sp = popSpot(H), g = k === 'lights' ? H.base : snowH(sp.x, sp.z) - .05; b.ext(g, 400 + i).glow(H.i, .5);
  const at = fn => b.at(sp.x, g, sp.z, sp.ry, 0, 0, fn, 1.7);
  if (k === 'snowman') { const sc = i === 0 ? 'red' : 'blue';
    at(() => { b.col('snow').ell(0, 1.15, 0, 1.4, 1.3, 1.4, 14, 10); b.ell(0, 3.05, 0, 1.0, .95, 1.0, 12, 9); b.ell(0, 4.5, 0, .72, .7, .72, 12, 9); const c = []; for (let q = 0; q <= 12; q++) { const a = q / 12 * TAU; c.push([Math.cos(a) * .62, 3.92, Math.sin(a) * .62]); } b.col(sc).tube(c, .2, 7, [0, 1, 0]).tube([[.45, 3.9, .5], [.6, 3.4, .85], [.62, 2.8, .92]], [.17, .16, .14], 6);
      b.col('black').lathe([[.95, 5.0], [.95, 5.08], [.58, 5.12], [.55, 5.95], [0, 5.97]], 14); b.col(sc).lathe([[.6, 5.12], [.59, 5.34]], 12); b.col('ochre').tube([[0, 4.5, .62], [0, 4.46, 1.4]], [.12, .01], 6);
      for (const s of [-1, 1]) { b.col('black').ell(s * .25, 4.7, .64, .08, .08, .05, 6, 4); b.col('woodD').tube([[s * .8, 3.2, 0], [s * 1.7, 3.7, .1], [s * 2.2, 4.2, .1]], [.07, .05, .02], 5, [0, 0, 1]); } b.col('black'); for (let q = 0; q < 3; q++) b.ell(0, 2.6 + q * .42, .93 + q * .02, .09, .09, .06, 6, 4); }); }
  else if (k === 'kids') { const cols = i === 2 ? [['red', 'gold'], ['blue', 'red']] : [['green', 'red'], ['gold', 'blue']];
    at(() => cols.forEach(([c, h], j) => b.at(j ? 1.25 : -1.2, 0, j ? .3 : 0, j ? -.3 : .25, 0, 0, () => { b.col(c).lathe([[.3, .25], [.66, .32], [.58, .9], [.4, 1.45], [.15, 1.6]], 11); b.col('black').ell(-.2, .16, .08, .16, .16, .24, 7, 5).ell(.2, .16, .08, .16, .16, .24, 7, 5); b.col('skin').ell(0, 1.86, .03, .36, .36, .35, 10, 8); const q = []; for (let a = 0; a <= 10; a++) q.push([Math.cos(a / 10 * TAU) * .32, 1.52, Math.sin(a / 10 * TAU) * .32]); b.col('white').tube(q, .13, 6, [0, 1, 0]); b.col(h).lathe([[.40, 1.96], [.38, 2.16], [.2, 2.45], [.02, 2.55]], 10); b.col('white').ell(0, 2.6, 0, .13, .13, .13, 7, 5); }, j ? 1.03 : 1.2))); POPW.push({ i, p: [sp.x, g, sp.z], ry: sp.ry, c: cols[0][0] }); }
  else if (k === 'gifts') at(() => { const bx = (x, y, z, w, h, d, c, r, ry) => b.at(x, y, z, ry, 0, 0, () => gift(b, w, h, d, c, r)); bx(0, 0, 0, 2.6, 1.9, 2.6, 'red', 'gold', .2); bx(.3, 1.9, -.1, 1.8, 1.5, 1.8, 'green', 'white', -.3); bx(-.1, 3.4, 0, 1.2, 1.1, 1.2, 'blue', 'white', .5); bx(2.7, 0, .9, 1.3, 1.1, 1.3, 'gold', 'red', .9); bx(-2.4, 0, 1.1, 1.5, 1.3, 1.5, 'pink', 'white', -.5); });
  else if (k === 'tree') at(() => { const h = 9, w = 3.1; fir(b, h, w, 5, 13, .55, i, 'pine2'); for (let j = 0; j < 34; j++) { const f = (j + .5) / 34, y = .9 + f * 7.2, r = w * Math.pow(1 - f * .93, .92) * .86, a = j * 2.4; b.col(BULB[j % 3 ? 1 : j % 5], 4.2).gem(Math.cos(a) * r, y, Math.sin(a) * r, .15); } b.at(0, h + .75, 0, 0, 0, 0, () => b.col([1, .75, .3], 4.6).star(1.1, .32)); });
  else if (k === 'deer') at(() => { const one = s => { b.mesh(M.deer, s); for (let q = 0; q < 4; q++) b.at((q % 2 ? .2 : -.2) * s, .95 * s, (q < 2 ? .62 : -.72) * s, 0, 0, 0, () => b.mesh(M.leg, s)); }; one(1.25); b.at(2.6, 0, 1.2, -.7, 0, 0, () => one(.75)); });
  else if (k === 'candy') at(() => { b.col('white'); for (let q = 0; q < 4; q++) b.at(-3 + q * 2, 0, q % 2 * .8, q * .5, 0, 0, () => { const p = []; for (let j = 0; j <= 12; j++) p.push([0, j * .33, 0]); for (let j = 1; j <= 8; j++) { const a = j / 8 * PI; p.push([.6 - Math.cos(a) * .6, 3.96 + Math.sin(a) * .7, 0]); } b.tube(p, .22, 8, [0, 0, 1], (pt, u, v) => (Math.floor(v * 20 + u * 2) % 4 + 4) % 4 < 2 ? 'red' : 'white'); }); });
  else if (k === 'bonfire') at(() => { for (let q = 0; q < 6; q++) { const a = q * 1.05; b.col('woodD').tube([[Math.cos(a) * 1.5, .12, Math.sin(a) * 1.5], [Math.cos(a) * -.2, 1.0, Math.sin(a) * -.2]], [.2, .16], 6); } for (let q = 0; q < 5; q++) { const a = q * 1.26, s = q ? .75 : 1.25; b.col(q ? [1, .36, .10] : [1, .68, .26], 3.4); b.at(Math.cos(a) * (q ? .42 : 0), .2, Math.sin(a) * (q ? .42 : 0), 0, 0, 0, () => b.lathe([[.1, 0], [.42 * s, .5 * s], [.26 * s, 1.3 * s], [0, 2.2 * s]], 7)); } for (const s of [-1, 1]) b.at(s * 3, .45, 1, 0, 0, 0, () => { b.col('wood').tube([[-.2, 0, -1], [.2, 0, 1]], .42, 9); b.col('snow').ell(0, .36, 0, .4, .14, 1.0, 8, 5); }); });
  else if (k === 'bunting') at(() => { const hh = 5.4; for (const s of [-1, 1]) b.at(s * 4, 0, 0, 0, 0, 0, () => { b.col('wood').tube([[0, 0, 0], [0, hh, 0]], .14, 6); b.at(0, hh, 0, 0, 0, 0, () => lantern(b, 1.3)); }); const y = u => hh - .2 - 1.1 * 4 * u * (1 - u), q = []; for (let j = 0; j <= 10; j++) q.push([lerp(-4, 4, j / 10), y(j / 10), 0]); b.col('black').tube(q, .03, 3, [0, 1, 0]);
    for (let j = 0; j < 9; j++) { const u = (j + .5) / 9, x = lerp(-4, 4, u); if (j % 2) b.col(BULB[j % 5], 4.2).gem(x, y(u) - .22, 0, .18); else b.col(['red', 'gold', 'green', 'blue', 'pink'][j >> 1]).tri([x - .38, y(u), 0], [x + .38, y(u), 0], [x, y(u) - .9, .05]); } b.at(-6, 0, 1.5, 0, 0, 0, () => { b.col('wood').box(.28, 2.6, .28); b.at(0, 2.6, 0, 0, 0, 0, () => { b.col('redD').box(1.2, .9, 1.8, P.red); b.col('snow').ell(0, .95, 0, .66, .2, .95, 9, 6); }); }); });
  else if (k === 'lights') { const pole = lightsPlan(H, i, sp), hh = 4.6; pole.forEach((q, j) => { b.at(q[0], g - .4, q[1], 0, 0, 0, () => { b.col('wood').tube([[0, 0, 0], [0, hh + .4, 0]], .13, 6); b.at(0, hh + .4, 0, 0, 0, 0, () => lantern(b, 1.5)); }); LAMPS.push([q[0], g + hh + .4, q[1], 2.2, 1, .5, .16, 400 + i]); if (j) bulbString(b, pole[j - 1], q, g + hh, 1.1, 9, j); }); }
  b.ext(-999).glow(0, 0);
}
// an old stone bridge with a snowy back and lanterns along both sides. bow(t, h): along the arch, h metres out from its underside
function bridge(b, B) {
  const ry = Math.atan2(-B.dz, B.dx), n = 34, W = BRIDGE_W, T = BRIDGE_THICK, u0 = t => (1 - Math.cos(clamp(t, 0, 1) * PI)) / 2, at = t => { const u = u0(t); return [u * B.L, bridgeUnder(u)]; };
  const bow = (t, h) => { const p = at(t), a = at(t - .004), c = at(t + .004), l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, low = 1 - sstep(0, .05, Math.min(t, 1 - t)); return [p[0] - (c[1] - a[1]) / l * h, p[1] + (c[0] - a[0]) / l * h - low * 4]; }; b.ext(-999);
  b.at(B.a[0], 0, B.a[1], ry, 0, 0, () => {
    for (let j = 0; j < n; j++) { const t0 = j / n, t1 = (j + 1) / n, q = (h, z) => { const a = bow(t0, h), c = bow(t1, h); return [[a[0], a[1], z], [c[0], c[1], z]]; }, c = V.mul(P.stone, .9 + .14 * hash2(j, 4)), d = V.mul(P.stoneD, .9 + .14 * hash2(j, 5)); const [a, e] = q(0, -W), [f, g] = q(0, W); b.quad(a, e, g, f, P.stoneD);
      for (const s of [-1, 1]) { const [k, l] = q(0, s * W), [m, o] = q(T + .55, s * W), [x, y] = q(T + .55, s * (W - .5)), [z, v] = q(T - .2, s * (W - .5)); b.quad(k, l, o, m, d, c); b.quad(x, y, v, z, c); }
      if (j % 4 === 2 && j > 4 && j < n - 5) for (const s of [-1, 1]) { const m = bow((t0 + t1) / 2, T + .5), z = s * (W - .25); b.at(m[0], m[1], z, 0, 0, 0, () => { b.col('black').tube([[0, 0, 0], [0, 1.5, 0]], .07, 5); b.at(0, 1.5, 0, 0, 0, 0, () => lantern(b, 1.25)); }); LAMPS.push([...M4.pt(b.m, m[0], m[1] + 1.85, z), 1.9, 1, .5, .16, -1]); } }
    b.col('snow').surf(4, n, (u, v) => { const a = u * 2 - 1, p = bow(v, T + .12 * (1 - a * a)); return [p[0], p[1], a * (W - .5)]; }); for (const s of [-1, 1]) b.surf(4, n, (u, v) => { const a = u * PI, p = bow(v, T + .5 + .24 * Math.sin(a)); return [p[0], p[1], s * (W - .25) + Math.cos(a) * .34]; });
  });
}
function gateTrees(b, G) {
  b.ext(-999); const h = 19, w = 5.2, gap = TUNE.GATE_GAP / 2;
  for (const s of [-1, 1]) { const x = G.x + G.ux * s * gap, z = G.z + G.uz * s * gap; b.at(x, G.g - .3, z, s, 0, 0, () => { fir(b, h, w, 6, 15, .75, s + 7, s > 0 ? 'pine' : 'pine2'); for (let j = 0; j < 40; j++) { const f = (j + .5) / 40, r = w * Math.pow(1 - f * .93, .92) * .88, a = j * 2.4; b.col([1, .72, .34], 4.0).gem(Math.cos(a) * r, 1.6 + f * h * .84, Math.sin(a) * r, .16); } b.at(0, h + 1.2, 0, 0, 0, 0, () => b.col([1.9, 1.10, .34], -1).star(1.5, .45, .5, [1.25, .62, .16])); }); LAMPS.push([x, G.g + h + .9, z, 5, .9, .5, .17, -1]); }
  bulbString(b, [G.x - G.ux * (gap - 1.6), G.z - G.uz * (gap - 1.6)], [G.x + G.ux * (gap - 1.6), G.z + G.uz * (gap - 1.6)], G.g + 15.4, 2.6, 18);
}
// the northern lights: great curtains, far away and high up
function aurora(b) {
  const strip = (pts, up, kind, id, col, m) => { const n = pts.length - 1, fade = i => sstep(0, .14, i / n) * sstep(0, .14, 1 - i / n); let en = 1; b.ext(kind, id).col(col); let L = 0; for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], l = V.dist(p, q), a = up(i), c = up(i + 1), vv = (o, d, t, u) => { b.g = [u, t]; b.v(V.mad(o, d, t), [0, 1, 0], b.c, en); };
    for (let k = 0; k < m; k++) { const t0 = k / m, t1 = (k + 1) / m; const A = (t) => { en = fade(i); vv(p, a, t, L); }, B = (t) => { en = fade(i + 1); vv(q, c, t, L + l); }; A(t0); B(t0); B(t1); A(t0); B(t1); A(t1); } L += l; } b.g = [0, 0]; };
  for (const [a0, a1, r, y, h, col, wob] of [[-1.5, 1.3, 640, 150, 330, [.14, .85, .45], 90], [.2, 3.2, 820, 210, 380, [.10, .75, .55], 120], [2.4, 5.0, 700, 170, 320, [.16, .80, .42], 100], [-1.0, .9, 470, 230, 300, [.12, .70, .60], 70]]) { const p = [], n = 64; for (let i = 0; i <= n; i++) { const u = i / n, a = lerp(a0, a1, u), q = r + wob * Math.sin(u * 9 + r) + wob * .5 * Math.sin(u * 21 + a0); p.push([Math.sin(a) * q, y + 26 * Math.sin(u * 6 + r), Math.cos(a) * q]); } strip(p, () => [0, h, 0], 0, 3, col, 6); }
}
