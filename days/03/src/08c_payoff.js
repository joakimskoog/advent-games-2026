// =====================================================================================
//  The payoff, on the last page: Santa stays put and whistles for his sleigh. Night falls,
//  the windows and lanterns light up, the camera pulls back to the whole page in a
//  storybook frame, everyone looks up and waves, and the sleigh lands, takes him aboard
//  and flies off across the moon. Everything is a function of the time since the whistle
//  (Payoff.p), so a dev link can jump to any moment.
// =====================================================================================
const NIGHT_TINT = [.36, .42, .76];
// seconds after the whistle: the sleigh arrives (from..land), he climbs in, it lifts off, the end card
const PAY = { arrive: 1.4, land: 5.2, board: 6.2, seat: 6.8, lift: 7.6, gone: 13.2, card: 13.8, nightIn: [1, 5.5], wave: 3, pull: [.8, 5.2], frame: [2.2, 4.8] };
const Payoff = { on: false, t0: 0, p: 0, night: 0, wave: 0, frame: 0, sx: 0, sy: 0, cam0: null, done: false, said: 0 };
const NIGHT_SKY = [hex('#1f2a55'), hex('#34437a'), hex('#5a5f8e')];
const LAMP = hex('#ffd98a'), LAMP_HOT = hex('#fff1c4'), MOON = hex('#fbf2d2');
const SAY_AT = [[.15, 'santa', 'Fweeet! Dasher! Dancer! Time to go!'], [3, 'folk', 'Look! Up there!'], [4.2, 'folk', 'Santa\'s sleigh!'], [5.4, 'kid', 'Reindeer!'],
  [6.9, 'santa', 'Ho ho ho! Merry Christmas, everyone!'], [9.3, 'folk', 'Goodbye, Santa!'], [10.5, 'kid', 'God jul!'], [11.7, 'folk', 'Merry Christmas!']];
const easeOut = u => 1 - (1 - u) * (1 - u);
const bez = (a, c, e, s) => { const v = 1 - s; return [v * v * a[0] + 2 * v * s * c[0] + s * s * e[0], v * v * a[1] + 2 * v * s * c[1] + s * s * e[1]]; };
// where he parks: just to Santa's left, nose to the left
const payLand = () => [Payoff.sx - 40, Payoff.sy + 2];
const payMoon = () => { const m = Payoff.page && Payoff.page.moon || [330, 120]; return [m[0], m[1] + 40 * (1 - Payoff.night)]; };
// the sleigh at time p: [x, y, scale, flying] or null before it arrives
function sleighAt(p) {
  const L = payLand();
  if (p < PAY.arrive) return null;
  if (p < PAY.land) { const u = easeOut((p - PAY.arrive) / (PAY.land - PAY.arrive)), [x, y] = bez([WORLD.w + 220, 40], [L[0] + 300, L[1] - 360], L, u); return [x, y, lerp(.6, 1, u), 1]; }
  if (p < PAY.lift) return [L[0], L[1], 1, 0];
  const u = Math.pow(Math.min(1, (p - PAY.lift) / (PAY.gone - PAY.lift)), 1.5), M = payMoon();
  if (u < .6) { const [x, y] = bez(L, [L[0] - 30, M[1] + 60], [M[0], M[1] + 4], u / .6); return [x, y, lerp(1, .45, u / .6), 1]; }
  const s = (u - .6) / .4; return [lerp(M[0], -320, s), lerp(M[1] + 4, -160, s), lerp(.45, .25, s), 1];
}
function payDrawSantaSitting(b, t, x, y, s) {
  b.at(x, y, s * SANTA_S, -1);
  drawPerson(b, SANTA_F, { bob: 3.5, ll: 3, rl: 3, lf: 3, rf: 4.5, ra: 2.5 + Math.sin(t * 8) * .35, la: .5, mouth: 1 });
  b.reset();
}
function payDrawSleigh(b, t, p) {
  const r = sleighAt(p); if (!r) return;
  const [x, y, s, fly] = r, f = -1, seated = p >= PAY.seat;
  // a trail of gold sparkles behind it while it flies
  if (fly) { b.flags = FLAG.lit; for (let k = 1; k <= 26; k++) { const q = sleighAt(p - k * .045); if (!q || !q[3]) break; const a = 1 - k / 27, j = hash1(k + Math.floor(p * 22), 7) - .5; b.dot(q[0] + 30 * q[2] + j * 5, q[1] - 6 * q[2] + j * 4, (.7 + a) * q[2], withA(k % 3 ? LAMP : P.white, a * .9)); } b.flags = 0; }
  const gallop = fly ? poseAt(t, 7, 2) : null, bobY = fly ? Math.sin(t * 14) * 1.2 * s : 0;
  const deer = [[47, 4, 0], [76, -6, 1.7]].map(([dx, dy, ph]) => ({ x: x + dx * f * s, y: y + dy * s + (fly ? Math.sin(t * 14 + ph) * 1.5 * s : 0), flip: f, s, fly, phase: ph, pose: gallop, rt: -99, dur: 1 }));
  for (const d of deer.slice().reverse()) drawReindeer(b, t, d);
  // reins from the dash to each reindeer's harness
  for (const d of deer) b.seg(x + 22 * f * s, y - 12 * s + bobY, d.x + 4 * f * s, d.y - 18 * s, .35 * s, .35 * s, P.woodDk, 0);
  if (seated) payDrawSantaSitting(b, t, x + 10 * f * s, y - 10 * s + bobY, s);
  drawSleigh(b, t, { x, y: y + bobY, flip: f, s, fly });
}
function payDrawSanta(b, t, p) {
  if (p >= PAY.seat) return;
  const L = payLand(), sx = Payoff.sx, sy = Payoff.sy;
  if (p < PAY.board) {
    const q = p < 1.2 ? { ra: 2.1, la: .3, mouth: 1, bob: .5 } : SANTA_WAVE[poseAt(t, 3, 2)];
    b.shadow(sx - 4, sy + .5, 8.5, 2.4, .5); b.at(sx, sy, SANTA_S, -1); drawPerson(b, SANTA_F, q); b.reset();
    return;
  }
  // the hop into the sleigh
  const u = (p - PAY.board) / (PAY.seat - PAY.board), x = lerp(sx, L[0] - 10, u), y = lerp(sy, L[1] - 10, u) - Math.sin(u * PI) * 22;
  b.at(x, y, SANTA_S, -1); drawPerson(b, SANTA_F, { ra: 2.6, la: 2.4, mouth: 1, lf: 2, rf: -2 }); b.reset();
}
function drawPayoffObj(b, t) {
  const p = Payoff.p;
  if (p >= PAY.board && p < PAY.seat) { payDrawSleigh(b, t, p); payDrawSanta(b, t, p); }
  else { payDrawSanta(b, t, p); payDrawSleigh(b, t, p); }
}
// ---- night: a deep sky, stars and the moon over the backdrop, then lamplight on the buildings
const STARS = (() => { const r = new RNG(1225), a = []; for (let i = 0; i < 90; i++) a.push([r.range(-100, WORLD.w + 100), Math.pow(r.next(), 1.4) * 240 - 30, r.range(.6, 1.6), r.range(0, TAU)]); return a; })();
function drawNightSky(b, t) {
  const k = Payoff.night; if (k <= 0) return;
  const W = WORLD.w, [mx, my] = payMoon();
  b.flags = FLAG.lit; b.alpha = k;
  b.box(W / 2, 40, W / 2 + 400, 260, 0, NIGHT_SKY[0], 0);
  b.wash(SHAPE.box, W / 2, 205, W / 2 + 400, 40, NIGHT_SKY[1], 30);
  b.wash(SHAPE.box, W / 2, 248, W / 2 + 400, 16, withA(NIGHT_SKY[2], .45), 30);
  for (const [x, y, r, ph] of STARS) { if (Math.hypot(x - mx, y - my) < 46) continue; b.alpha = k * (.55 + .45 * Math.sin(t * 2.1 + ph)); b.dot(x, y, r, P.white); if (r > 1.35) b.glow(x, y, r * 4, LAMP_HOT, .35, 1); }
  b.alpha = k;
  b.glow(mx, my, 120, MOON, .22, 1); b.glow(mx, my, 50, MOON, .35, 1);
  b.ell(mx, my, 24, 24, MOON, 0);
  b.wash(SHAPE.ell, mx - 7, my - 5, 6, 5, withA(hex('#e6dbb8'), .8), 2); b.wash(SHAPE.ell, mx + 8, my + 6, 4, 3.4, withA(hex('#e6dbb8'), .7), 1.5); b.wash(SHAPE.ell, mx + 4, my - 10, 2.6, 2.2, withA(hex('#e6dbb8'), .6), 1);
  b.flags = 0; b.alpha = 1;
  const L = Payoff.page; if (L && L.night) { L.night(b, k, t); b.reset(); }
}
// a light: a lit pane (or flame) plus a warm pool, fading in with the night
function lightObj(x, y, z, draw) { const o = addObj({ x, y, z, anim: true, draw: (b, t) => { if (Payoff.night > .01) { b.flags = FLAG.lit; b.alpha = sstep(.3, .9, Payoff.night); draw(b, t); b.reset(); } } }); o.rel = [-70, -90, 70, 50]; return o; }
function addNightLights() {
  for (const o of Scene.objs.slice()) {
    if (o.kind === 'cottage' && o.windows) {
      const wy = o.y - 4 - o.h * .55;
      o.windows.forEach((dx, i) => lightObj(o.x + dx, wy, o.z + .02, (b, t) => {
        const fl = .9 + .1 * Math.sin(t * 5 + dx);
        b.box(o.x + dx, wy, 5.4, 6, .3, withA(LAMP, .82 * fl), 0);
        if ((o.deco ? o.deco[i] : 0) === 1) for (let j = -3; j <= 3; j++) b.dot(o.x + dx + j * 1.25, wy + 2.2 - (3 - Math.abs(j)) * .85, .55, LAMP_HOT);
        b.box(o.x + dx, wy, .55, 6, 0, withA(P.white, .7), 0); b.box(o.x + dx, wy, 5.4, .55, 0, withA(P.white, .7), 0);
        b.glow(o.x + dx, wy + 2, 30, LAMP, .4 * fl, 1);
      }));
      if (o.ajar) { const dx = o.x + o.door, dy = o.y - 4; lightObj(dx, dy, o.z + .02, b => { b.box(dx, dy - 8, 3, 5.5, .3, withA(LAMP, .6), 0); b.glow(dx, dy - 4, 24, LAMP, .35, 1); }); }
    } else if (o.draw === drawLantern) lightObj(o.x, o.y - 40, o.z + .02, (b, t) => { b.ell(o.x, o.y - 40, 2.1, 3, LAMP_HOT, 0); b.glow(o.x, o.y - 40, 30, LAMP, .5 + .05 * Math.sin(t * 7 + o.x), 1); });
    else if (o.kind === 'lantern') lightObj(o.x, o.y - 7, o.z + .02, (b, t) => { b.glow(o.x, o.y - 7, 30, LAMP, .55 + .08 * Math.sin(t * 9 + o.x), 1); b.dot(o.x, o.y - 7, 1.6, LAMP_HOT); });
    else if (o.draw === drawBonfire) lightObj(o.x, o.y - 10, o.z + .02, (b, t) => { b.glow(o.x, o.y - 10, 70, LAMP, .45 + .06 * Math.sin(t * 11), 1); b.glow(o.x, o.y - 8, 18, LAMP_HOT, .5, 1); });
  }
}
// ---- the storybook frame round the whole page, drawn over everything once the camera pulls back
function drawFrame(b, t) {
  const k = Payoff.frame; if (k <= 0) return;
  const W = WORLD.w, H = WORLD.h, m = 12, band = 14, red = hex('#a8483a'), gold = P.ochre, green = hex('#3f6b45');
  b.flags = FLAG.lit; b.alpha = k;
  // paper beyond the frame hides the painted margins
  const o = m + band, F = 5000;
  b.box(W / 2, -o - F, W / 2 + F, F, 0, P.paper, 0); b.box(W / 2, H + o + F, W / 2 + F, F, 0, P.paper, 0);
  b.box(-o - F, H / 2, F, H / 2 + o, 0, P.paper, 0); b.box(W + o + F, H / 2, F, H / 2 + o, 0, P.paper, 0);
  // a red ribbon border with a gold rule inside it
  const edge = (x, y, hx, hy, c, k2) => b.box(x, y, hx, hy, 0, c, k2);
  for (const [d, hw, c, ink] of [[m + band / 2, band / 2, red, 1], [3, 1.4, gold, 0]]) {
    edge(W / 2, -d, W / 2 + d + hw, hw, c, ink); edge(W / 2, H + d, W / 2 + d + hw, hw, c, ink);
    edge(-d, H / 2, hw, H / 2 + d - hw, c, ink); edge(W + d, H / 2, hw, H / 2 + d - hw, c, ink);
  }
  // little gold stars stitched along the ribbon
  const star = (x, y, r) => { b.tri(x, y + r * .25, r, r * .75, .1, gold, 0); b.tri(x, y - r * .25, r, r * .75, .1, gold, 0, PI); };
  const d = m + band / 2;
  for (let x = 80; x < W - 40; x += 120) { star(x, -d, 3.4); star(x, H + d, 3.4); }
  for (let y = 100; y < H - 40; y += 120) { star(-d, y, 3.4); star(W + d, y, 3.4); }
  // holly in each corner
  const holly = (x, y, a) => {
    for (let i = 0; i < 3; i++) { const aa = a + (i - 1) * .9, lx = x + Math.cos(aa) * 13, ly = y + Math.sin(aa) * 13; b.ell(lx, ly, 12, 5.2, green, 1, aa); b.seg(x, y, lx + Math.cos(aa) * 8, ly + Math.sin(aa) * 8, .4, .3, shade(green, .7), 0); }
    for (const [bx, by] of [[-3, -2], [3, -2], [0, 3]]) b.ell(x + bx, y + by, 3.6, 3.6, P.red, 1);
  };
  holly(-d, -d, PI / 4); holly(W + d, -d, PI * 3 / 4); holly(-d, H + d, -PI / 4); holly(W + d, H + d, -PI * 3 / 4);
  // a bow at the top
  const bx = W / 2, by = -d;
  b.seg(bx - 2, by + 4, bx - 16, by + 30, 3.4, 2.4, red, 1); b.seg(bx + 2, by + 4, bx + 18, by + 28, 3.4, 2.4, red, 1);
  b.ell(bx - 17, by - 3, 16, 9, red, 1, -.25); b.ell(bx + 17, by - 3, 16, 9, red, 1, .25);
  b.ell(bx - 16, by - 3, 8, 4, shade(red, .8), 0, -.25); b.ell(bx + 16, by - 3, 8, 4, shade(red, .8), 0, .25);
  b.ell(bx, by, 6, 6.5, shade(red, 1.08), 1);
  b.flags = 0; b.alpha = 1;
}
// ---- the run
function payoffStart(t) {
  const o = Santa.obj;
  Object.assign(Payoff, { on: true, t0: t, p: 0, sx: o.x, sy: o.y, cam0: [Cam.x, Cam.y, Cam.z], done: false, said: 0, page: LEVELS[game.level] });
  Payoff.obj = addObj({ id: 'payoff', x: 0, y: 0, z: 6000, anim: true, draw: drawPayoffObj }); Payoff.obj.rel = [-4000, -4000, 4000, 4000];
  addNightLights();
  Scene.sky = drawNightSky; Scene.over = drawFrame;
  // the people who call out: those nearest Santa, so the bubbles stay near the action
  Payoff.voices = Scene.objs.filter(f => f.spec && (f.kind === 'person' || f.kind === 'kid') && !f.hidden).sort((a, c) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(c.x - o.x, c.y - o.y)).slice(0, 8);
  Snd.whistle();
}
function payoffStep(t, dt) {
  if (!Payoff.on) return;
  const p = Payoff.p = t - Payoff.t0;
  Payoff.night = sstep(PAY.nightIn[0], PAY.nightIn[1], p);
  Payoff.wave = p >= PAY.wave ? 1 : 0;
  Payoff.frame = sstep(PAY.frame[0], PAY.frame[1], p);
  G.tint = [NIGHT_TINT[0], NIGHT_TINT[1], NIGHT_TINT[2], Payoff.night * .78];
  // the camera pulls back to the whole page with a margin for the frame
  const [x0, y0, z0] = Payoff.cam0, zf = Math.min(Cam.w / (WORLD.w + 110), Cam.h / (WORLD.h + 110)), e = sstep(PAY.pull[0], PAY.pull[1], p);
  Cam.z = Math.exp(lerp(Math.log(z0), Math.log(zf), e)); Cam.x = lerp(x0, WORLD.w / 2, e); Cam.y = lerp(y0, WORLD.h / 2, e); Cam.vx = Cam.vy = 0;
  // lines and sounds, each once
  while (Payoff.said < SAY_AT.length && p >= SAY_AT[Payoff.said][0]) {
    const [, who, line] = SAY_AT[Payoff.said++];
    // one line at a time: zoomed out to the whole page, the voices stand close together
    for (const bb of Scene.bubbles) bb.until = Math.min(bb.until, Scene.t);
    if (who === 'santa') { const r = sleighAt(p), x = p >= PAY.seat && r ? r[0] - 10 : Payoff.sx, y = p >= PAY.seat && r ? r[1] - 10 : Payoff.sy; say(x, y - 44, line, 'santa', 2.4); }
    else { const v = Payoff.voices.filter(f => who === 'kid' ? f.kind === 'kid' : f.kind !== 'kid'), f = v[Payoff.said % Math.max(1, v.length)] || Payoff.voices[0]; if (f) say(f.x, f.y - (f.kind === 'kid' ? 26 : 34), line, '', 1.8); }
  }
  for (const [at, fn] of [[PAY.arrive + .4, () => Snd.sleighBells(PAY.land - PAY.arrive, .03)], [PAY.seat, () => Snd.hoho()], [PAY.lift, () => { Snd.sleighBells(4.5, .035); Snd.musicBox(.07); }]])
    if (p >= at && p - dt < at) fn();
}
function payoffReset() {
  Object.assign(Payoff, { on: false, p: 0, night: 0, wave: 0, frame: 0, obj: null, voices: [], page: null });
  Scene.sky = Scene.over = null; G.tint = [1, 1, 1, 0];
}
