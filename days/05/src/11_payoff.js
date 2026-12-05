// =====================================================================================
//  The payoff (DESIGN.md): the last enemy pops in a burst of stars; the clock tower strikes
//  midnight twelve times while the camera leans in and the town tree lights from the bottom
//  up, one strike at a time; on the twelfth the star flares, the band swells into the last
//  "fa la la", we cut to the tree under the night sky, Santa's sleigh swoops across the moon
//  in silhouette, and an iris closes on "The End". Tap or click to skip ahead.
//  Driven by real time from the midnight event, not by the simulation.
// =====================================================================================
const PAY = { on: false, t: 0, x: 0, y: 0, bongs: 0, shot: false, finale: false, done: false, panel: false, bandAt: 0 };
const PT = { first: .8, gap: .5, cut: .8 + .5 * 11 + .25, sleigh0: 0, sleigh1: 0, iris0: 0, iris1: 0, end: 0, panel: 0 };
PT.sleigh0 = PT.cut + 1; PT.sleigh1 = PT.sleigh0 + 3.2; PT.iris0 = PT.sleigh1 - .4; PT.iris1 = PT.iris0 + 1.6; PT.end = PT.iris1 - .3; PT.panel = PT.end + 1.4;

function payoffStart(x, y) {
  Object.assign(PAY, { on: true, t: 0, x, y, bongs: 0, shot: false, finale: false, done: false, panel: false, bandAt: 0 });
  closeRing(false); Snd.hush(true); Snd.minor = false;
  vfxStars(x, y, 30, 24, 260, 1.6); vfxPuff(x, y, 20, 10, 22); G.shake = Math.max(G.shake, .8);
  document.body.classList.add('payoff'); MODE = 'payoff';
}
function payoffReset() {
  Object.assign(PAY, { on: false, t: 0, shot: false, done: false, panel: false });
  const cm = R.cam; cm.z = 1; cm.cx = cm.tx = 0; cm.cy = cm.ty = 0; R.noStatic = false; R.film.iris = -1; R.film.flash = 0;
  $('endCard').classList.remove('on'); document.body.classList.remove('payoff'); Snd.hush(false); Snd.minor = false;
}
// tap to skip: straight to the shot with the iris closed and the card up
function payoffSkip() {
  if (!PAY.on || PAY.panel || PAY.t < 1) return;   // not in the first second: a late Next wave press should not skip it
  playFinale();
  PAY.bongs = 12; U.treeLit = 1; PAY.t = Math.max(PAY.t, PT.panel - .01);
}
// where things sit in the payoff shot, for this screen
function payLayout() {
  const W = LAY.W, H = LAY.H, port = H > W * 1.05;
  if (port) { const ts = Math.min(H * .46 / 280, W * .8 / 170); return { port, W, H, hz: H * .5, tx: W * .5, ty: H * .7, ts, mx: W * .74, my: H * .15, mr: W * .15, ix: W * .5, iy: H * .4, ir: Math.max(W * .72, H * .32), houses: [[.08, .52, 0], [.95, .55, 1]] }; }
  const ts = Math.min(H * .68 / 280, W * .5 / 170);
  return { port, W, H, hz: H * .62, tx: W * .38, ty: H * .9, ts, mx: W * .66, my: H * .22, mr: H * .14, ix: W * .38, iy: H * .47, ir: W * .4, houses: [[.07, .7, 0], [.76, .72, 1], [.9, .7, 2]] };
}
function playFinale() { if (PAY.finale) return; PAY.finale = true; const d = Snd.finale(); PAY.bandAt = d && Snd.ctx ? Snd.ctx.currentTime + d : 0; }
function payoffStep(dt) {
  if (!PAY.on) return;
  PAY.t += dt; const t = PAY.t, F = R.film, cm = R.cam, L = payLayout();
  // the strikes: one a half second, each lighting another twelfth of the tree
  while (PAY.bongs < 12 && t >= PT.first + PAY.bongs * PT.gap) {
    Snd.bong(PAY.bongs); PAY.bongs++; U.bong = 1; U.treeLit = PAY.bongs / 12 * .93;
    G.fx.rings.push({ x: MAP.clock[0], y: MAP.clock[1] - 30, r: 150 + PAY.bongs * 6, t: 0 });
  }
  if (!PAY.shot && t >= PT.cut) {   // the star flares and we cut to the shot
    PAY.shot = true; U.treeLit = 1; F.flash = .95; R.noStatic = true;
    playFinale();
  }
  F.flash = Math.max(0, F.flash - dt * 1.6);
  if (!PAY.shot) {
    // the board camera leans toward the tree as the strikes go on
    toScr(MAP.tree[0], MAP.tree[1] - 120); const k = sstep(PT.first, PT.cut, t);
    cm.cx = SX; cm.cy = SY; cm.z = 1 + .55 * k; cm.tx = lerp(SX, LAY.W / 2, k * .8); cm.ty = lerp(SY, LAY.H * .5, k * .8);
    // never slide past the board's edge (on squarish screens the tree is near the edge and the void would show)
    cm.tx = clamp(cm.tx, LAY.W - cm.z * (LAY.W - cm.cx), cm.z * cm.cx); cm.ty = clamp(cm.ty, LAY.H - cm.z * (LAY.H - cm.cy), cm.z * cm.cy);
  } else {
    // the shot opens close on the star and pulls back to the whole sky
    const k = sstep(PT.cut, PT.cut + 2.2, t), sy = L.ty - 258 * L.ts;
    cm.cx = L.tx; cm.cy = sy; cm.z = lerp(2.2, 1, k); cm.tx = L.tx; cm.ty = lerp(L.H * .5, sy, k);
  }
  // the iris closes on the tree
  if (t >= PT.iris0) { const k = sstep(PT.iris0, PT.iris1, t); F.irisX = L.ix; F.irisY = L.iy; F.iris = lerp(Math.hypot(L.W, L.H), L.ir, k); }
  if (t >= PT.end && !$('endCard').classList.contains('on')) { const ec = $('endCard'); ec.style.left = (L.ix / L.W * 100) + '%'; ec.style.top = ((L.ty - 175 * L.ts) / L.H * 100) + '%'; ec.classList.add('on'); }
  if (t >= PT.panel && !PAY.panel) { PAY.panel = true; showEnd(L.port ? 'bottom' : 'right'); }
  // the band comes back softly once the finale has rung out (on the audio clock; if there was no sound, at the card)
  if (Snd.bandOff && (PAY.bandAt ? Snd.ctx && Snd.ctx.currentTime >= PAY.bandAt : PAY.panel)) { PAY.bandAt = 0; Snd.hush(false); }
}

// ---- the shot: the lit tree in the square under the night sky, the moon and the sleigh
const SKY_STARS = (() => { const r = new RNG(19), out = []; for (let i = 0; i < 70; i++) out.push([r.next(), r.next(), r.range(.6, 1.6), r.next() * TAU]); return out; })();
function drawPayoffShot() {
  R.b = R.dyn; R.dyn.reset(); gident(); R.boil = Math.floor(ANIM.t * 12);
  const L = payLayout(), W = L.W, H = L.H, s = L.ts, t = PAY.t;
  vgrad(-W, -H, W * 3, L.hz + H + 4, C.sky, C.skyLow);
  for (const [x, y, k, p] of SKY_STARS) { const tw = .5 + .5 * Math.sin(ANIM.t * 2.5 + p); star(x * W, y * L.hz * .95, k * 2.4 * (.7 + tw * .5), k * .8, 4, p, col(PAL.moon, .35 + .55 * tw)); }
  // the moon
  ellipse(L.mx, L.my, L.mr * 2.3, L.mr * 2.3, glow(PAL.moon, .14), 0); inkEllipse(L.mx, L.my, L.mr, L.mr, C.moon, R.ink * 1.3);
  ellipse(L.mx - L.mr * .3, L.my - L.mr * .22, L.mr * .2, L.mr * .16, col(PAL.snowShade, .8)); ellipse(L.mx + L.mr * .28, L.my + L.mr * .3, L.mr * .14, L.mr * .12, col(PAL.snowShade, .8));
  // Santa's sleigh across the moon, in silhouette, with a trail of sparkles
  const k = sat((t - PT.sleigh0) / (PT.sleigh1 - PT.sleigh0));
  if (k > 0 && k < 1) {
    const ks = sstep(0, 1, k), sx = lerp(L.mx - Math.max(W * .7, L.mr * 6), L.mx + Math.max(W * .55, L.mr * 5), ks), sy = L.my + L.mr * .35 - Math.sin(ks * PI) * L.mr * .7;
    for (let i = 1; i < 9; i++) { const kk = sstep(0, 1, Math.max(0, k - i * .025)), x = lerp(L.mx - Math.max(W * .7, L.mr * 6), L.mx + Math.max(W * .55, L.mr * 5), kk), y = L.my + L.mr * .35 - Math.sin(kk * PI) * L.mr * .7;
      R.seed = 80 + i; inkStar(x - 30 * L.mr / 110, y + 6, (7 - i * .6) * L.mr / 110 + 1, (3 - i * .25) * L.mr / 110 + .5, 5, ANIM.t * 4 + i, C.goldLight, R.ink * .6); }
    gsave(); gtrans(sx, sy); gscale(L.mr / 110 * 1.05); grot(-Math.cos(ks * PI) * .16); drawSleigh(); grestore();
  }
  // far hills and rooftops, the snow
  const r = new RNG(5);
  for (let i = 0; i < 7; i++) { const x = (i + .5) / 7 * W + r.range(-30, 30), w = r.range(.12, .2) * W; lumpy(x, L.hz + 4, w, H * .06, C.hill, 70 + i, .06, 0); }
  for (let i = 0; i < 18; i++) { const x = r.next() * W, w = r.range(16, 30) * s, h = r.range(14, 26) * s, y = L.hz + 2;
    rect(x - w / 2, y - h, w, h, col('#2a1f22')); P[0] = x - w * .62; P[1] = y - h; P[2] = x + w * .62; P[3] = y - h; P[4] = x; P[5] = y - h - w * .55; poly(P, 3, col('#2a1f22'));
    if (r.next() < .75) rect(x - w * .18, y - h * .7, w * .2, h * .25, col(PAL.window, .85)); }
  rect(-W, L.hz, W * 3, H * 2, C.snow); rect(-W, L.hz, W * 3, 3 * s, C.ink);
  for (let i = 0; i < 12; i++) { const x = r.next() * W, y = lerp(L.hz + 20, H, r.next()), w = r.range(40, 90) * s * .6; lumpy(x, y, w, w * .3, C.snowShade, 200 + i, .2, 0); }
  // houses either side, lamps, the square's cobbles
  for (const [x, y, kk] of L.houses) { gsave(); gtrans(W * x, H * y); gscale(s * .75); drawHouse({ seed: 3 + kk, k: kk }); grestore(); }
  ellipse(L.tx, L.ty + 6 * s, 150 * s, 30 * s, col(PAL.roadEdge, .6));
  for (const sx2 of [-1, 1]) { const lx = L.tx + sx2 * 120 * s; ellipse(lx, L.ty - 2 * s, 60 * s, 18 * s, glow(PAL.window, .22), 0); gsave(); gtrans(lx, L.ty); gscale(s * .9); drawLamp({ seed: 2 }); grestore(); }
  // the tree, lit, and the presents that were saved
  ellipse(L.tx + 8 * s, L.ty + 2 * s, 90 * s, 12 * s, C.shadow);
  gsave(); gtrans(L.tx, L.ty); gscale(s); R.seed = 900; drawTree(1, true); gtrans(0, 8); drawPresents(G.presents); grestore();
  // falling snow
  for (const f of VFX.snow) ellipse(f.x * W, f.y * H, 2.4 * f.s, 2.4 * f.s, col(PAL.cream, .85), col(PAL.cream, .85), 8);
  // the star's flare: a ring of stars bursting out of it at the cut
  const fb = (t - PT.cut) / 1.4;
  if (fb > 0 && fb < 1) { const sx = L.tx, sy = L.ty - 258 * s; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + .2, d = (30 + 220 * sstep(0, 1, fb)) * s * .6; R.seed = 90 + i;
    inkStar(sx + Math.cos(a) * d, sy + Math.sin(a) * d + fb * fb * 60 * s, 9 * s * .6 * (1 - fb * .7), 4 * s * .6 * (1 - fb * .7), 5, a + fb * 6, i % 3 ? C.goldLight : C.cream, R.ink * .8); } }
}
// the sleigh and three reindeer in silhouette (local units, the sleigh at 0,0 facing right)
function drawSleigh() {
  const run = ANIM.t * 9;
  for (let i = 0; i < 3; i++) {
    const x = 64 + i * 44, y = -12 - i * 7 + Math.sin(run + i) * 2, leg = Math.sin(run + i * 1.3) * 6;
    ellipse(x, y, 17, 7, C.ink); noodle(x + 12, y - 2, x + 18, y - 10, x + 20, y - 14, x + 24, y - 18, 3.2, C.ink, 0); ellipse(x + 26, y - 20, 6.5, 4.6, C.ink);
    line(x + 25, y - 24, x + 20, y - 34, 1.8, C.ink); line(x + 20, y - 34, x + 15, y - 36, 1.4, C.ink); line(x + 27, y - 24, x + 33, y - 34, 1.8, C.ink); line(x + 33, y - 34, x + 38, y - 35, 1.4, C.ink);
    for (const [lx, ph] of [[-11, 1], [-5, -1], [6, -1], [12, 1]]) line(x + lx, y + 4, x + lx + 4 + leg * ph * .5, y + 15, 3, C.ink);
    ellipse(x - 16, y - 2, 4, 3, C.ink);
  }
  if (true) { ellipse(64 + 2 * 44 + 27, -12 - 2 * 7 - 20, 2.4, 2.4, col('#e0453a')); ellipse(64 + 2 * 44 + 27, -12 - 2 * 7 - 20, 8, 8, glow('#e0453a', .5), 0); }
  line(28, -2, 160, -30, 1.5, C.ink);
  rrect(-42, -14, 66, 24, 9, C.ink); P[0] = -42; P[1] = -14; P[2] = -58; P[3] = -34; P[4] = -38; P[5] = -6; poly(P, 3, C.ink);
  noodle(-48, 16, -20, 18, 16, 18, 30, 8, 2.6, C.ink, 0);
  ellipse(-12, -24, 9, 11, C.ink); ellipse(-12, -37, 5.5, 5.5, C.ink); P[0] = -17; P[1] = -40; P[2] = -6; P[3] = -40; P[4] = -18; P[5] = -50; poly(P, 3, C.ink);
  lumpy(10, -18, 14, 10, C.ink, 3, .2, 0);
  noodle(-6, -26, 4, -34, 14, -30, 26, -20, 2.4, C.ink, 0);
}
