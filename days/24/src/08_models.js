// =====================================================================================
//  The sleigh, the reindeer and the small things that move. Forward is +z; the camera sees them from behind.
// =====================================================================================
let NOSE = [0, 0, 0];             // where Rudolph's nose is, this frame
const M = {}, GIFTS = [['red', 'gold'], ['green', 'white'], ['blue', 'white'], ['gold', 'red']];
function gift(b, w, h, d, c, r) {
  b.col(mixc(c, 'black', .25)).box(w, h, d, C_(c)); b.col(r); b.at(0, -.01, 0, 0, 0, 0, () => { b.box(w + .05, h + .035, w * .18); b.box(w * .18, h + .035, d + .05); });
  for (const s of [-1, 1]) b.tube([[0, h, 0], [s * w * .2, h + w * .28, .02], [s * w * .36, h + w * .2, .03], [s * w * .22, h + w * .04, .02], [0, h, 0]], w * .055, 5, [0, 0, 1]);
}
function lantern(b, s = 1) { b.col('black').lathe([[.16 * s, 0], [.2 * s, .06 * s], [.17 * s, .08 * s]], 6); b.col('gold', 1.7).lathe([[.13 * s, .08 * s], [.16 * s, .3 * s], [.12 * s, .5 * s]], 6); b.col('black').lathe([[.2 * s, .5 * s], [.05 * s, .7 * s], [0, .72 * s]], 6); }
function deer(b, red) {
  const fur = p => mixc(p[1] < .95 ? 'furL' : 'fur', p[1] < .95 ? 'fur' : 'furD', p[1] < .95 ? (p[1] - .65) * 3.2 : (p[1] - 1.05) * 1.7);
  b.ell(0, 1.12, -.12, .37, .40, .98, 12, 9, fur); b.ell(0, 1.2, .62, .34, .43, .42, 10, 7, fur); b.ell(0, 1.17, -.75, .36, .41, .44, 10, 7, fur);
  b.ell(0, 1.28, -1.17, .1, .2, .1, 6, 5, p => p[2] < -1.18 ? 'white' : 'furL');                                      // tail
  b.tube([[0, 1.2, .66], [0, 1.55, 1.0], [0, 1.9, 1.24], [0, 2.08, 1.36]], [.33, .235, .175, .15], 9, [1, 0, 0], p => mixc('fur', 'furL', (1.7 - p[1]) * 1.2 * sat((p[2] - .75) * 2)));
  b.ell(0, 1.62, 1.18, .16, .3, .16, 7, 5, () => 'furL');                                                              // the pale ruff
  b.ell(0, 2.1, 1.48, .175, .18, .28, 9, 7, () => 'fur'); b.ell(0, 2.0, 1.75, .115, .11, .22, 8, 6, p => mixc('fur', 'furL', (p[2] - 1.6) * 4)); if (!red) b.col('black').ell(0, 2.03, 1.95, .055, .045, .04, 6, 4);
  for (const s of [-1, 1]) {
    b.col('black').ell(s * .145, 2.15, 1.6, .03, .04, .035, 5, 4); b.col('furL').tube([[s * .12, 2.2, 1.34], [s * .3, 2.3, 1.27], [s * .42, 2.3, 1.22]], [.05, .085, .01], 6, [0, 0, 1]);
    const A = [[s * .08, 2.22, 1.38], [s * .2, 2.5, 1.22], [s * .42, 2.8, 1.12], [s * .5, 3.12, 1.2], [s * .42, 3.4, 1.34]]; b.col('cream').tube(A, [.05, .045, .04, .032, .012], 5);
    b.tube([A[1], [s * .24, 2.66, 1.45], [s * .22, 2.78, 1.62]], [.036, .03, .01], 5); b.tube([A[2], [s * .66, 2.92, 1.08], [s * .8, 3.1, 1.12]], [.036, .028, .01], 5); b.tube([A[3], [s * .6, 3.26, 1.08], [s * .66, 3.42, 1.04]], [.028, .02, .008], 5);
  }
  const ring = (cy, cz, rx, ry, tilt, r0) => { const q = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU; q.push([Math.cos(a) * rx, cy + Math.sin(a) * ry, cz + Math.sin(a) * tilt]); } b.tube(q, r0, 5, [0, 0, 1]); };
  b.col('red'); ring(1.2, .52, .37, .45, .05, .05); ring(1.55, 1.02, .235, .2, -.18, .055); b.col('gold'); for (let i = 0; i < 5; i++) { const a = -PI / 2 + (i - 2) * .55; b.ell(Math.cos(a) * .25, 1.55 + Math.sin(a) * .22, 1.02 - Math.sin(a) * .2 + .03, .055, .055, .055, 6, 4); }
  b.surf(10, 5, (u, v) => { const a = lerp(-1.25, 1.25, u), z = lerp(-.42, .3, v); return [Math.sin(a) * .405, 1.12 + Math.cos(a) * .435, z]; }, (p, u, v) => v < .1 || v > .9 || u < .06 || u > .94 ? 'gold' : 'red');
}
function buildModels() {
  // the sleigh: a round-bottomed shell, high curled back, gold along the rim
  const HW = z => 1.12 - .16 * sat((z - .6) / 1.4) ** 2, RIM = z => { const t = (z + 2.15) / 4.15; return 1.12 + .66 * Math.pow(1 - sat(t / .55), 1.8) + .75 * Math.pow(sat((t - .62) / .38), 2.2); }, FL = z => .3 + .5 * Math.pow(sat((z - 1.1) / .95), 2) + .12 * Math.pow(sat((-z - 1.5) / .65), 2);
  const shell = (z, a, k = 1) => { const s = Math.sin(a), c = 1 - Math.cos(a); return [Math.sign(s) * Math.pow(Math.abs(s), .55) * HW(z) * k, FL(z) + (RIM(z) - FL(z)) * Math.pow(c, 1.25), z]; }, Z0 = -2.15, Z1 = 2.0;
  M.sleigh = own(mk(b => {
    b.surf(22, 18, (u, v) => shell(lerp(Z0, Z1, v), (u - .5) * PI), (p, u) => mixc('redD', 'red', p[1] * .9 - .1)); b.surf(14, 10, (u, v) => shell(lerp(Z0 + .06, Z1 - .06, v), (u - .5) * PI * .98, .93), () => 'redD');
    const back = (q, x) => { const z = Z0 - .22 * Math.sin(q * PI * .8) * (1 - x * x * .6), a = Math.acos(1 - Math.pow(clamp(q, 0, 1), .8)), w = Math.pow(Math.sin(a), .55) * HW(Z0), F = FL(Z0); return [x * w, F + (RIM(Z0) - F) * q + .30 * q * q * (1 - x * x), z]; };
    b.surf(12, 9, (u, v) => back(v, u * 2 - 1), p => mixc('redD', 'red', p[1] * .55)); b.surf(6, 4, (u, v) => { const p = shell(Z1, (u - .5) * PI, lerp(1, 0, v)); return [p[0], p[1], Z1 + .06 * Math.sin(v * 3)]; }, () => 'redD');
    b.col('gold'); const rim = []; for (let i = 0; i <= 10; i++) rim.push(shell(lerp(Z1, Z0, i / 10), -PI / 2)); for (let i = 1; i < 8; i++) rim.push(back(1, i / 4 - 1)); for (let i = 0; i <= 10; i++) rim.push(shell(lerp(Z0, Z1, i / 10), PI / 2)); b.tube(rim, .075, 6, [0, 1, 0]);
    for (const s of [-1, 1]) { b.tube(Array.from({ length: 9 }, (_, i) => shell(lerp(Z0 + .25, 1.7, i / 8), s * 1.12, 1.015)), .032, 5, [0, 1, 0]); const c = []; for (let i = 0; i < 9; i++) { const a = i / 8 * TAU * .8; c.push([s * (HW(1.95) - .02), 1.98 + Math.sin(a) * .2 * (1 - i / 14), 2.02 + .2 - Math.cos(a) * .2 * (1 - i / 14)]); } b.tube(c, .055, 5, [1, 0, 0]);
      b.col('goldD').tube([[s, -.02, -1.9], [s, -.14, -1.5], [s, -.16, 1.5], [s, -.10, 2.3], [s, .1, 2.8], [s, .42, 2.95], [s, .74, 2.74], [s, .74, 2.46], [s, .56, 2.42]], [.05, .065, .065, .065, .06, .055, .05, .045, .03], 6, [1, 0, 0]);
      for (const z of [-1.4, 0, 1.2]) b.tube([[s, -.14, z], [s * .98, .1, z + .1], [s * .84, .42, z]], .045, 5); }
    b.at(0, 1.08, -2.41, 0, .1, 0, () => { b.col('gold').star(.5, .13, .48, P.goldD); }); for (const s of [-1, 1]) b.at(s * .98, 1.82, -2.16, 0, 0, 0, () => lantern(b, .95));
    b.col('snow').surf(10, 3, (u, v) => { const p = back(1, (u * 2 - 1) * .93), w = Math.sin(v * PI); return [p[0], p[1] + .05 + .10 * w, p[2] + (v - .5) * .3]; });
  }));
  M.santa = own(mk(b => {
    const f = p => mixc('red', 'redD', .55 - (p[1] - .4) * .5);
    b.lathe([[.2, .3], [.74, .36], [.80, .7], [.72, 1.1], [.56, 1.5], [.34, 1.78], [.1, 1.85]], 14, f); b.col('white').lathe([[.74, .3], [.86, .36], [.88, .48], [.80, .58], [.7, .56]], 14); b.col('black').lathe([[.74, .92], [.80, .96], [.79, 1.08], [.72, 1.12]], 14);
    b.col('white'); const c = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * TAU; c.push([Math.cos(a) * .36, 1.72, Math.sin(a) * .34]); } b.tube(c, .15, 7, [0, 1, 0]);
    b.col('skin').ell(0, 2.08, .06, .35, .37, .35, 12, 9); b.col('white').ell(0, 1.88, .27, .38, .36, .22, 10, 8); b.ell(0, 2.02, -.08, .385, .28, .34, 10, 7); b.col('skin').ell(0, 2.08, .43, .08, .08, .08, 6, 5);
    const h = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU; h.push([Math.cos(a) * .37, 2.3 + Math.sin(a) * .035, Math.sin(a) * .37 + .02]); } b.col('white').tube(h, .115, 7, [0, 1, 0]);
    b.tube([[0, 2.3, .02], [0, 2.52, .0], [.03, 2.78, -.1], [.12, 2.92, -.32], [.24, 2.84, -.56], [.3, 2.66, -.66]], [.38, .33, .235, .16, .1, .06], 10, [1, 0, 0], p => mixc('red', 'redD', (-p[2] + .1) * .5)); b.col('white').ell(.31, 2.58, -.69, .15, .15, .15, 9, 7);
  }));
  M.arm = own(mk(b => { b.col('red').tube([[0, -.12, 0], [0, .1, 0], [0, .55, .02], [0, .86, .04]], [.08, .23, .2, .17], 9); b.col('white').ell(0, .88, .04, .2, .1, .2, 9, 6); b.col('green').ell(0, 1.04, .05, .15, .17, .16, 8, 6); }));
  GIFTS.forEach(([c, r], i) => M['gift' + i] = own(mk(b => b.at(0, -.5, 0, 0, 0, 0, () => gift(b, 1, 1, 1, c, r)))));
  M.deer = own(mk(b => deer(b))); M.rudolph = own(mk(b => deer(b, 1)));
  M.leg = own(mk(b => { b.tube([[0, .16, 0], [0, -.05, .02], [0, -.42, -.03], [0, -.82, .03], [0, -.9, .05]], [.15, .13, .068, .055, .06], 7, [1, 0, 0], p => mixc('fur', 'furD', -p[1] * 1.3)); b.col('black').lathe([[.085, -1.04], [.075, -.88], [.02, -.86]], 6); }));
  M.nose = own(mk(b => b.col([2.6, .30, .14], -1).ell(0, 0, 0, .1, .095, .09, 8, 6)));
  M.rein = own(mk(b => b.col('goldD').tube([[0, 0, -.5], [0, -.0, 0], [0, 0, .5]], .022, 4)));
  M.star = own(mk(b => b.col([1.9, 1.10, .34], -2).star(1.35, .46, .5, [1.25, .62, .16])));
  M.wave = own(mk(b => { b.col('white').tube([[0, 0, 0], [.5, .02, 0], [.95, 0, 0]], [.15, .13, .11], 6, [0, 1, 0]); b.col('red').ell(1.04, 0, 0, .13, .13, .13, 7, 5); }));
  M.ringBit = own(mk(b => { const n = 5, p = []; for (let i = 0; i <= n; i++) { const a = -.24 + i / n * .48; p.push([Math.cos(a) * 2.8, 0, Math.sin(a) * 2.8]); } b.col([.75, .85, 1.0], -1).tube(p, [.02, .12, .15, .15, .12, .02], 6, [0, 1, 0]); }));
  M.bird = own(mk(b => b.col('white').ell(0, 0, 0, .2, .18, .75, 7, 6))); M.wing = own(mk(b => b.col('snow2').surf(4, 2, (u, v) => [u * 1.9, .25 * Math.sin(u * PI) , lerp(-.32, .3, v) * (1 - u * .75) - u * .35])));
  for (const k of ['sleigh', 'santa', 'deer', 'rudolph', 'leg', 'star']) M[k].big = 1;       // these cast shadows and show in the water
  M.bit = mk(b => b.col('white').gem(0, 0, 0, .15));
}
const _A = M4.make(), _B = M4.make(), _C = M4.make();
// s: { p, h, pitch, bank, t, v, presents, wave }
function drawSleigh(s) {
  const root = _A, bob = Math.sin(s.t * 2.6) * .10; M4.trs(root, s.p[0], s.p[1] + bob, s.p[2], s.h, -s.pitch, s.bank); R.lamp = M4.pt(root, 0, 2.9, -1.2);
  putMesh(R.dyn, M.sleigh, root); M4child(_B, root, 0, .26, .5); putMesh(R.dyn, M.santa, _B);
  M4child(_B, root, .56, 1.82, .6, 0, 1.2 + Math.sin(s.t * 4) * .06, .12); putMesh(R.dyn, M.arm, _B); M4child(_B, root, -.56, 1.82, .6, 0, lerp(1.2, -.2, s.wave), lerp(-.12, .5 + Math.sin(s.t * 14) * .3, s.wave)); putMesh(R.dyn, M.arm, _B);
  const G0 = [[-.48, .8, -1.3, .1], [.5, .8, -1.35, -.12], [0, .75, -.72, .2], [-.42, 1.5, -1.3, .25], [.44, 1.48, -1.32, -.2], [.03, 2.14, -1.3, .15]];
  for (let i = 0; i < s.presents; i++) { const q = G0[i % 6]; M4child(_B, root, q[0], q[1] + .1, q[2], q[3], 0, 0, .82); putMesh(R.dyn, M['gift' + i % 4], _B); }
  for (const x of [-1, 1]) spr(M4.pt(root, x * .98, 2.12, -2.16), 1.5, .7, .34, .10, 0, 0);
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? .95 : -.95, row = i >> 1, ph = s.t * (5.6 + s.v * .08) + row * 1.1 + (i % 2) * .5, z = 4.5 + row * 3.5, up = Math.sin(ph) * .13;
    M4child(_B, root, x, up - .25, z, s.lead * (row + 1) * -.12, Math.cos(ph) * .06, 0); putMesh(R.dyn, i === 3 ? M.rudolph : M.deer, _B);
    for (let k = 0; k < 4; k++) { const f = k < 2, a = Math.sin(ph + (f ? 0 : 2.4) + (k % 2) * .5) * .7 + (f ? -.4 : .3); M4child(_C, _B, k % 2 ? .2 : -.2, .86, f ? .62 : -.72, 0, a, 0); putMesh(R.dyn, M.leg, _C); }
    if (i === 3) { M4child(_C, _B, 0, 2.03, 1.97); putMesh(R.dyn, M.nose, _C); NOSE = M4.pt(_C, 0, 0, .1); }
    for (const q of [-1, 1]) { M4child(_C, root, x + q * .33, .92 + up * .5, 2 + (z - 2) / 2 - .3, 0, -.01, 0); for (let k = 8; k < 11; k++) _C[k] *= z - 2.2; putMesh(R.dyn, M.rein, _C); }
  }
  return root;
}
