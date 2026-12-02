// =====================================================================================
//  Scene drawing: flat colour shapes, soft gradients, layered silhouettes (Alto-like)
// =====================================================================================
const PAL = {
  skyTop: hex('#1d2350'), skyMid: hex('#4a3f86'), skyLow: hex('#c98aa6'), horizon: hex('#f3bfa4'),
  far: hex('#9a8fcf'), mid: hex('#6f68ae'), near: hex('#4c4a8c'), hill: hex('#3a3c7a'), pine: hex('#27305f'), pineLit: hex('#3c4a86'),
  snowTop: hex('#f4f2ff'), snow: hex('#c9cdf0'), snowDeep: hex('#7d82c4'), rim: hex('#ffffff', .9),
  wood: hex('#b0683a'), woodDark: hex('#7a4026'), runner: hex('#d8d3e6'), coat: hex('#d2423d'), skin: hex('#f2c7a5'), hat: hex('#2f7d5b'), scarf: hex('#f2c14e'),
  aurora: hex('#5ef2b4'), aurora2: hex('#7fd0ff'), auroraPink: hex('#e58bdc'), star: hex('#fffbe8'), moon: hex('#fff1d6'),
  ink: hex('#141838'), ice: hex('#5d8fd0'), iceLit: hex('#bfe6ff'), tree: hex('#1f5a48'), treeLit: hex('#2c7a5e'), light: [hex('#ffd36b'), hex('#ff7a6b'), hex('#8fe3ff'), hex('#ffffff')], house: hex('#5a3f6e'), window: hex('#ffcf7a'),
};
const PRESENTS = [ // slot positions in sled space (metres), box size, colours
  [-.28, .48, .52, .42, '#e0473f', '#ffe08a'], [.26, .48, .5, .46, '#3f8fd9', '#ffffff'], [.74, .48, .42, .38, '#f2c14e', '#d2423d'],
  [-.18, .92, .46, .4, '#58b37b', '#ffffff'], [.32, .96, .48, .46, '#b55bd1', '#ffe08a'], [.74, .88, .34, .32, '#ffffff', '#e0473f'],
  [.02, 1.36, .44, .44, '#ff8a5b', '#3f8fd9'], [.46, 1.34, .36, .34, '#e0473f', '#58b37b'], [.82, 1.24, .3, .3, '#3f8fd9', '#f2c14e'],
  [.2, 1.78, .38, .36, '#f2c14e', '#b55bd1'], [.6, 1.68, .3, .28, '#58b37b', '#ffe08a'], [.38, 2.12, .28, .26, '#ffffff', '#3f8fd9'],
].map(p => ({ x: p[0], y: p[1], w: p[2], h: p[3], c: hex(p[4]), r: hex(p[5]) }));

const STARS = (() => { const r = new RNG(9); return Array.from({ length: 150 }, () => ({ x: r.next(), y: r.range(.35, 1), s: r.range(.6, 1.8), p: r.range(0, TAU) })); })();
const FLAKES = (() => { const r = new RNG(31); return Array.from({ length: 160 }, () => ({ x: r.next(), y: r.next(), z: r.range(.35, 1), p: r.range(0, TAU) })); })();

function drawSky(G, W, H, t, glow) {
  G.screen();
  const y1 = H * .62, y2 = H * .3;
  G.quad(0, y1, W, y1, W, H, 0, H, PAL.skyMid, PAL.skyMid, PAL.skyTop, PAL.skyTop);
  G.quad(0, y2, W, y2, W, y1, 0, y1, PAL.skyLow, PAL.skyLow, PAL.skyMid, PAL.skyMid);
  G.quad(0, 0, W, 0, W, y2, 0, y2, PAL.horizon, PAL.horizon, PAL.skyLow, PAL.skyLow);
  G.setBlend(true);
  for (const s of STARS) { const a = (.35 + .4 * Math.sin(t * 1.7 + s.p * 3)) * sstep(.35, .6, s.y), x = s.x * W, y = s.y * H, r = s.s; G.quad(x - r, y, x, y - r, x + r, y, x, y + r, alpha(PAL.star, a)); }
  const mx = W * .78, my = H * .8, mr = Math.min(W, H) * .045;
  for (let i = 4; i >= 1; i--) G.circle(mx, my, mr * (1 + i * .9), alpha(PAL.moon, .05), alpha(PAL.moon, 0), 32);
  G.setBlend(false); G.circle(mx, my, mr, PAL.moon, PAL.moon, 36);
  // northern lights: ribbons of vertical gradient quads, brightening on the way down
  G.setBlend(true);
  const ribbons = [[.74, .15, PAL.aurora, .42, 0], [.66, .11, PAL.aurora2, .28, 2.1], [.82, .08, PAL.auroraPink, .2, 4.2]];
  for (const [by, hh, col, a0, ph] of ribbons) {
    const n = 56; let px, pb, pt, pa;
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = u * W, w = Math.sin(u * 5.2 + t * .55 + ph) * .5 + Math.sin(u * 11.3 - t * .8 + ph) * .3 + Math.sin(u * 23 + t * 1.6) * .08;
      const rays = .55 + .45 * Math.sin(u * 47 - t * 2.2 + ph) * Math.sin(u * 13 + t * .9), pulse = .75 + .25 * Math.sin(t * .7 + ph);
      const b = H * (by + w * .07), tp = b + H * hh * (.7 + .7 * noise1(u * 6 + t * .6 + ph, 5)) * (.8 + .4 * rays), a = a0 * glow * pulse * rays * (.5 + .7 * noise1(u * 9 - t * .9 + ph, 7)) * sstep(0, .15, u) * sstep(1, .85, u);
      if (i) G.quad(px, pb, x, b, x, tp, px, pt, alpha(col, pa), alpha(col, a), alpha(col, 0), alpha(col, 0));
      px = x; pb = b; pt = tp; pa = a;
    }
  }
  G.setBlend(false);
  drawSkyLife(G, W, H, t, mx, my, mr);
}
// ---- background life: shooting stars, Santa's sleigh, a train, reindeer, cabins, village lights -------------
function drawSkyLife(G, W, H, t, mx, my, mr) {
  G.setBlend(true);
  for (let lane = 0; lane < 2; lane++) { // shooting stars, one every few seconds
    const per = 3.7 + lane * 2.3, k = Math.floor(t / per + lane * .5), age = t - (k - lane * .5) * per, d = .9;
    if (age > d) continue;
    const u = age / d, x0 = W * (.1 + .8 * hash1(k, 61 + lane)), y0 = H * (.72 + .24 * hash1(k, 62 + lane)), ang = -.35 - .5 * hash1(k, 63 + lane), len = Math.min(W, H) * .45;
    const hx = x0 + Math.cos(ang) * len * u * (hash1(k, 64) < .5 ? 1 : -1), hy = y0 + Math.sin(ang) * len * u, tx = lerp(x0, hx, .45), ty = lerp(y0, hy, .45), a = Math.sin(u * PI);
    G.line(tx, ty, hx, hy, 1.6, alpha(PAL.star, 0), alpha(PAL.star, a)); G.circle(hx, hy, 3, alpha(PAL.star, a), alpha(PAL.star, 0), 10);
  }
  G.setBlend(false);
  const per = 26, age = t % per - 4, dur = 11; // Santa's sleigh crosses in front of the moon
  if (age > 0 && age < dur) {
    const u = age / dur, sx = lerp(-W * .15, W * 1.15, u), sy = my - mr * .2 + (sx - mx) * -.12 + Math.sin(u * TAU * 1.5) * mr * .4, sc = mr * .1, ink = PAL.ink;
    G.setBlend(true); for (let i = 1; i < 14; i++) { const v = u - i * .006; G.circle(lerp(-W * .15, W * 1.15, v) - sc * 3, sy - sc + (i * (i % 2 ? 1 : -1)) * .3 + i * .5, sc * .5 * (1 - i / 14), alpha(PAL.light[0], .7 * (1 - i / 14)), alpha(PAL.light[0], 0), 6); } G.setBlend(false);
    G.quad(sx - sc * 3, sy - sc, sx + sc * .5, sy - sc, sx + sc, sy + sc * 1.2, sx - sc * 3, sy + sc * .8, ink); G.line(sx - sc * 3.6, sy - sc * 1.5, sx + sc * 1.4, sy - sc * 1.5, sc * .3, ink);
    G.circle(sx - sc * 2, sy + sc * 1.6, sc * .9, ink, ink, 8);
    for (let r = 0; r < 4; r++) { const rx = sx + sc * (3.5 + r * 2.8), ry = sy + sc * (.4 + r * .25), leg = Math.sin(t * 14 + r * 1.3) * sc * .6;
      G.line(sx + sc, sy, rx, ry + sc * .2, sc * .12, ink); G.circle(rx, ry, sc * .7, ink, ink, 8); G.circle(rx + sc * .9, ry + sc * .5, sc * .35, ink, ink, 6);
      G.line(rx + sc * .9, ry + sc * .7, rx + sc * .5, ry + sc * 1.5, sc * .12, ink); G.line(rx + sc * .9, ry + sc * .7, rx + sc * 1.4, ry + sc * 1.4, sc * .12, ink);
      G.line(rx - sc * .4, ry - sc * .4, rx - sc * .6 + leg, ry - sc * 1.4, sc * .15, ink); G.line(rx + sc * .4, ry - sc * .4, rx + sc * .6 - leg, ry - sc * 1.4, sc * .15, ink); }
    const nx = sx + sc * 13.2, ny = sy + sc * 1.72; // the lead reindeer's nose, at the tip of its head
    G.setBlend(true); G.circle(nx, ny, sc * .55, alpha(PAL.light[1], .85), alpha(PAL.light[1], 0), 8); G.setBlend(false); G.circle(nx, ny, sc * .16, PAL.light[1], PAL.light[1], 6);
  }
}
// the warm glow of the village on the horizon, nearer and brighter the further down you are
function drawVillageGlow(G, W, H, cam, t, prog) {
  const by = layerBase(H, cam, .1, H * .26), cx = W * lerp(1.05, .62, prog), cy = by + H * .02, s = lerp(.35, 1, prog), a = lerp(.35, 1, prog);
  G.setBlend(true);
  G.circle(cx, cy, H * .22 * s, alpha(PAL.light[0], .22 * a), alpha(PAL.light[0], 0), 32);
  for (let i = 0; i < 34; i++) { const x = cx + (hash1(i, 81) - .5) * W * .22 * s, y = cy + (hash1(i, 82) - .3) * H * .06 * s, c = PAL.light[i % 4 === 3 ? 0 : i % 4], tw = .6 + .4 * Math.sin(t * (1.5 + hash1(i, 83) * 2) + i);
    G.circle(x, y, (2 + 3 * s) * 1.8, alpha(c, .25 * tw * a), alpha(c, 0), 8); G.circle(x, y, .8 + 1.4 * s, alpha(c, tw * a), alpha(c, tw * a), 6); }
  G.setBlend(false);
}
// a little train with lit windows on a long viaduct, peeking between the near hills
function drawTrain(G, W, H, cam, t) {
  const f = .15, k = cam.ppm * .8, y = layerBase(H, cam, f, H * .3), loop = W / k + 60, L = cam.x * f - W / 2 / k - 30 + ((t * 7) % loop), x0 = W / 2 + (L - cam.x * f) * k, car = 2.6 * k, hgt = .9 * k;
  G.rect(0, y - 1, W, Math.max(1.5, k * .08), PAL.mid);
  for (let x = -((cam.x * f * k) % (6 * k)); x < W; x += 6 * k) G.rect(x, y - H, Math.max(1.5, k * .12), H, PAL.mid);
  for (let c = 0; c < 6; c++) { const cx = x0 - c * (car + k * .25);
    if (cx < -car || cx > W + car) continue;
    G.rect(cx - car, y, car, hgt, PAL.near);
    if (c === 0) { G.rect(cx - car * .35, y + hgt, car * .2, hgt * .6, PAL.near); G.setBlend(true); G.circle(cx + 2, y + hgt * .4, hgt * 1.4, alpha(PAL.light[0], .35), alpha(PAL.light[0], 0), 12); G.setBlend(false); }
    else for (let w = 0; w < 3; w++) G.rect(cx - car + car * (.15 + w * .3), y + hgt * .35, car * .16, hgt * .35, PAL.window);
  }
  G.setBlend(true);
  for (let i = 0; i < 8; i++) { const age = ((t * .9 + i / 8) % 1), sx = x0 - car * .25 - age * k * 4, sy = y + hgt * 1.6 + age * k * 2.5; G.circle(sx, sy, k * (.3 + age * .9), alpha(PAL.snowTop, .35 * (1 - age)), alpha(PAL.snowTop, 0), 10); }
  G.setBlend(false);
}
// reindeer herds running along the near ridge every so often
function drawReindeer(G, W, H, cam, t) {
  const f = .22, k = cam.ppm * .9, by = layerBase(H, cam, f, H * .16), per = 19, age = t % per, dur = 13;
  if (age > dur) return;
  const span = W / k, lead = cam.x * f - span / 2 - 6 + (age / dur) * (span + 20), col = PAL.near;
  for (let r = 0; r < 5; r++) {
    const ux = lead - r * 2.2 - hash1(r, 91) * 1.2, sx = W / 2 + (ux - cam.x * f) * k, gy = by + ridge(ux * .02, 37, 1.1) * H * .18, s = k * .55, ph = t * 11 + r * 1.9;
    const bob = Math.abs(Math.sin(ph)) * s * .25, y = gy + s * .9 + bob;
    G.quad(sx - s, y, sx + s, y, sx + s * .9, y + s * .6, sx - s * .9, y + s * .55, col);
    G.line(sx + s * .8, y + s * .4, sx + s * 1.25, y + s * 1.1, s * .25, col); G.circle(sx + s * 1.35, y + s * 1.1, s * .25, col, col, 6);
    G.line(sx + s * 1.3, y + s * 1.3, sx + s * 1.1, y + s * 1.9, s * .08, col); G.line(sx + s * 1.25, y + s * 1.6, sx + s * 1.5, y + s * 1.9, s * .08, col);
    const a = Math.sin(ph) * s * .5;
    G.line(sx - s * .7, y, sx - s * .7 - a, y - s * .9 + bob, s * .14, col); G.line(sx + s * .7, y, sx + s * .7 + a, y - s * .9 + bob, s * .14, col);
  }
}
// cabins on the nearest hills: lit windows, twinkling eave lights, chimney smoke
function drawCabins(G, W, H, cam, t) {
  const f = .42, k = cam.ppm * 1.1, by = layerBase(H, cam, f, H * .04), span = W / k, u0 = cam.x * f - span / 2 - 6;
  for (let m = Math.floor(u0 / 23); m * 23 < u0 + span + 12; m++) {
    if (hash1(m, 71) < .35) continue;
    const ux = m * 23 + hash1(m, 72) * 10, sx = W / 2 + (ux - cam.x * f) * k, gy = by + ridge(ux * .02, 51, 1) * H * .14 - k * .3, w = k * 2.2, h = k * 1.4;
    G.rect(sx - w / 2, gy, w, h, PAL.hill); G.tri(sx - w * .62, gy + h, sx + w * .62, gy + h, sx, gy + h + w * .45, PAL.snow);
    G.rect(sx + w * .2, gy + h * .9, w * .12, h * .6, PAL.hill);
    G.rect(sx - w * .3, gy + h * .3, w * .18, h * .3, PAL.window); G.rect(sx + w * .1, gy + h * .3, w * .18, h * .3, PAL.window);
    G.setBlend(true);
    G.circle(sx, gy + h * .45, w * .7, alpha(PAL.window, .18), alpha(PAL.window, 0), 14);
    for (let i = 0; i < 7; i++) { const lx = sx - w * .6 + i * w * .2, ly = gy + h - (i % 2) * k * .06, c = PAL.light[(((i + m) % 4) + 4) % 4], tw = .5 + .5 * Math.sin(t * 3 + i * 2.1 + m); G.circle(lx, ly, k * .09 + 1, alpha(c, tw), alpha(c, tw * .2), 6); }
    for (let i = 0; i < 6; i++) { const age = (t * .35 + i / 6 + hash1(m, 73)) % 1, px = sx + w * .26 + Math.sin(age * 5 + m) * k * .3 + age * k * 1.2, py = gy + h * 1.5 + age * k * 3; G.circle(px, py, k * (.18 + age * .5), alpha(PAL.snowTop, .3 * (1 - age)), alpha(PAL.snowTop, 0), 10); }
    G.setBlend(false);
  }
}
function ridge(u, seed, sharp) { const n = fbm1(u, 4, seed); return Math.pow(n, sharp) + .25 * Math.abs(Math.sin(u * 1.7 + seed)); }
const layerBase = (H, cam, f, base) => base + sat((cam.y0 - cam.y) / 430) * H * .12 * (1 - f);
function drawLayer(G, W, H, cam, f, base, height, scale, seed, col, sharp, trees) {
  const k = cam.ppm * scale, n = Math.ceil(W / 7), fog = mix(col, PAL.horizon, .45), by = layerBase(H, cam, f, base);
  let px, py;
  for (let i = 0; i <= n; i++) {
    const sx = i / n * W, u = (cam.x * f + (sx - W / 2) / k) * .02, sy = by + ridge(u, seed, sharp) * height;
    if (i) G.quad(px, py, sx, sy, sx, -10, px, -10, col, col, fog, fog);
    px = sx; py = sy;
  }
  if (trees) { // silhouette pines on the near ridge
    const span = W / k, u0 = cam.x * f - span / 2 - 4;
    for (let m = Math.floor(u0 / 3); m * 3 < u0 + span + 8; m++) {
      if (hash1(m, seed) < .45) continue; const ux = m * 3 + hash1(m, seed + 1) * 2, sx = W / 2 + (ux - cam.x * f) * k;
      const sy = by + ridge(ux * .02, seed, sharp) * height - 2, h = (6 + hash1(m, seed + 2) * 10) * k * .25, w = h * .32;
      G.tri(sx - w, sy, sx + w, sy, sx, sy + h, col); G.tri(sx - w * .75, sy + h * .35, sx + w * .75, sy + h * .35, sx, sy + h * 1.15, col);
    }
  }
}
function pine(G, x, y, h, c, lit) {
  const w = h * .3;
  G.rect(x - h * .03, y, h * .06, h * .15, PAL.woodDark);
  for (let i = 0; i < 3; i++) { const b = y + h * (.12 + i * .26), tw = w * (1 - i * .24), th = h * (.42 - i * .04); G.tri(x - tw, b, x + tw, b, x, b + th, c); G.tri(x, b, x + tw, b, x, b + th, lit); }
}
function drawSlope(G, W, H, cam, t, celebration) {
  const x0 = cam.x - W / 2 / cam.ppm - 2, x1 = cam.x + W / 2 / cam.ppm + 2, yb = cam.y - H / 2 / cam.ppm - 2, step = Math.max(.4, (x1 - x0) / 140);
  for (const tr of TREES) if (tr.x > x0 - 6 && tr.x < x1 + 6) pine(G, tr.x, groundY(tr.x) - tr.d * .6, 5.5 * tr.s, mix(PAL.pine, PAL.hill, tr.hue * .5), mix(PAL.pineLit, PAL.hill, tr.hue * .4));
  drawVillage(G, x0, x1, t, celebration);
  const xs = []; for (let x = x0; x <= x1 + step; x += step) xs.push(x);
  for (const g of SLOPE.gaps) if (g.x1 > x0 - 1 && g.x0 < x1 + 1) xs.push(g.x0 - .001, g.x0, g.x1, g.x1 + .001);
  xs.sort((a, b) => a - b);
  let px = xs[0], py = groundY(px);
  for (let j = 1; j < xs.length; j++) {
    const x = xs[j], y = groundY(x);
    G.quad(px, py, x, y, x, y - 1.2, px, py - 1.2, PAL.snowTop, PAL.snowTop, PAL.snow, PAL.snow);
    G.quad(px, py - 1.2, x, y - 1.2, x, yb, px, yb, PAL.snow, PAL.snow, PAL.snowDeep, PAL.snowDeep);
    G.line(px, py + .03, x, y + .03, .08, PAL.rim);
    px = x; py = y;
  }
  for (const g of SLOPE.gaps) if (g.x1 > x0 - 6 && g.x0 < x1 + 1) drawCreek(G, g, t);
}
// a frozen creek: shadowed walls, a strip of blue ice at the bottom, icicles, and a red marker pole before it
function drawCreek(G, g, t) {
  G.setBlend(true);
  G.quad(g.x0, g.bottom, g.x1, g.bottom, g.x1, g.far, g.x0, g.lip, alpha(PAL.ink, .85), alpha(PAL.ink, .85), alpha(PAL.ink, .15), alpha(PAL.ink, .15));
  G.setBlend(false);
  G.quad(g.x0, g.bottom, g.x1, g.bottom, g.x1, g.bottom + 1.1, g.x0, g.bottom + 1.1, PAL.ice, PAL.ice, PAL.iceLit, PAL.iceLit);
  G.setBlend(true);
  for (let i = 0; i < 4; i++) { const u = (i + .5) / 4, x = lerp(g.x0, g.x1, u) + Math.sin(t * 1.3 + i * 2) * .4; G.line(x - .6, g.bottom + 1.05, x + .6, g.bottom + 1.05, .07, alpha(PAL.snowTop, .5 + .3 * Math.sin(t * 3 + i))); }
  G.setBlend(false);
  for (let i = 0; i < 5; i++) { const y = g.lip - .3 - i * .2, l = .7 + hash1(i, g.x0) * .9; G.tri(g.x0, y + .25, g.x0, y - .05, g.x0 + .22, y - l * .3, PAL.iceLit); const fy = g.far - .3 - i * .2; G.tri(g.x1, fy + .25, g.x1, fy - .05, g.x1 - .22, fy - l * .3, PAL.iceLit); }
  const px = g.x0 - 3, py = groundY(px), fl = Math.sin(t * 6) * .12;
  for (let i = 0; i < 5; i++) G.rect(px - .06, py + i * .5, .12, .5, i % 2 ? PAL.snowTop : PAL.coat);
  G.tri(px + .06, py + 2.5, px + .06, py + 2, px + 1 + fl, py + 2.3 + fl * .5, PAL.coat);
}
// presents hanging in the air under little balloons, bobbing
function drawPickups(G, s, x0, x1, t) {
  for (let i = 0; i < PICKUPS.length; i++) {
    const p = PICKUPS[i]; if (s.got[i] || p.x < x0 - 3 || p.x > x1 + 3) continue;
    const y = p.y + Math.sin(t * 2 + i * 1.7) * .15, sw = Math.sin(t * 1.6 + i) * .08, st = PRESENTS[(i * 5) % PRESENTS.length];
    G.setBlend(true); G.circle(p.x, y, 1.3, alpha(PAL.light[0], .22 + .08 * Math.sin(t * 3 + i)), alpha(PAL.light[0], 0), 20); G.setBlend(false);
    G.line(p.x, y + .3, p.x + sw * 4, y + 1.25, .04, PAL.snowTop);
    G.circle(p.x + sw * 4, y + 1.55, .36, [PAL.coat, PAL.light[0], PAL.light[2]][i % 3], PAL.coat, 16);
    drawPresent(G, { w: .62, h: .56, c: st.c, r: st.r }, frame(p.x, y, sw, 1));
  }
}
function drawVillage(G, x0, x1, t, c) {
  const tx = VILLAGE_TREE_X; if (x1 < SLOPE.finish - 30 || x0 > SLOPE.len) return;
  const gy = groundY(tx);
  const lightAge = c?.litAt != null ? c.age - c.litAt : -1;
  for (const [hx, hw, hh] of [[-34, 7, 5], [-24, 6, 6.5], [22, 8, 5.5], [33, 6, 7]]) {
    const x = tx + hx, y = groundY(x) - .6;
    G.rect(x - hw / 2, y, hw, hh, PAL.house); G.tri(x - hw / 2 - .6, y + hh, x + hw / 2 + .6, y + hh, x, y + hh + hw * .45, PAL.snowTop);
    G.rect(x - hw * .25 - .5, y + hh * .4, 1, 1.2, PAL.window); G.rect(x + hw * .25 - .5, y + hh * .4, 1, 1.2, PAL.window);
  }
  const lit = sstep(0, .7, lightAge);
  pine(G, tx, gy - .5, 16, mix(PAL.pine, PAL.tree, .35 + lit * .65), mix(PAL.pineLit, PAL.treeLit, .3 + lit * .7));
  for (let row = 0; row < 4; row++) {
    const y = gy + 2.35 + row * 2.6, w = 4.2 - row * .83, power = sstep(row * .13, row * .13 + .14, lightAge);
    for (let i = 0; i < 10; i++) {
      const u = i / 9, x = tx + lerp(-w, w, u), yy = y + (u - .5) * 1.25 - Math.sin(u * PI) * .58;
      const col = PAL.light[(row + i) % 4], twinkle = .85 + .15 * Math.sin(t * 3.1 + i * 2.7);
      if (i) G.line(x - 2 * w / 9, y + (u - 1 / 9 - .5) * 1.25 - Math.sin((u - 1 / 9) * PI) * .58, x, yy, .045, mix(PAL.treeLit, PAL.window, power * .57));
      if (power > 0) G.circle(x, yy, .49, alpha(col, .5 * power * twinkle), alpha(col, 0), 10);
      G.circle(x, yy, .12 + .055 * power, mix(PAL.treeLit, col, .22 + .78 * power * twinkle), null, 9);
    }
  }
  const sy = gy + 14.95, star = sstep(.34, .68, lightAge);
  G.setBlend(true);
  if (star > 0) {
    const flash = Math.exp(-Math.max(0, lightAge - .55) * 2.5);
    G.circle(tx, sy, 3.4 + 1.6 * flash, alpha(PAL.light[0], star * (.38 + .24 * flash)), alpha(PAL.light[0], 0), 24);
    G.circle(tx, gy + 6, 7.8, alpha(PAL.window, .13 * lit), alpha(PAL.window, 0), 28);
  }
  G.setBlend(false);
  const gold = mix(PAL.house, PAL.light[0], .45 + .55 * star);
  for (let i = 0; i < 10; i++) {
    const a = PI / 2 + i * TAU / 10, b = a + TAU / 10, r = i % 2 ? .48 : 1.17, rr = i % 2 ? 1.17 : .48;
    G.tri(tx, sy, tx + Math.cos(a) * r, sy + Math.sin(a) * r, tx + Math.cos(b) * rr, sy + Math.sin(b) * rr, gold);
  }
}
function drawPresent(G, p, fr) {
  const hw = p.w / 2, hh = p.h / 2, rb = p.w * .12;
  G.poly([-hw, -hh, hw, -hh, hw, hh, -hw, hh], p.c, fr);
  G.poly([-rb / 2, -hh, rb / 2, -hh, rb / 2, hh, -rb / 2, hh], p.r, fr);
  G.poly([-hw, -rb / 2, hw, -rb / 2, hw, rb / 2, -hw, rb / 2], p.r, fr);
  G.poly([0, hh, -p.w * .3, hh + p.h * .22, -p.w * .26, hh - p.h * .02], p.r, fr);
  G.poly([0, hh, p.w * .26, hh - p.h * .02, p.w * .3, hh + p.h * .22], p.r, fr);
}
const VILLAGERS = [-9.5, -7.7, -6, -4.4, -2.8, -1.25, .55, 2.3, 4.2, 6, 7.8, 9.55];
const COATS = ['#bf4f62', '#377f91', '#78468f', '#bd724a', '#25776a', '#5066a0'].map(col => hex(col));
const SKINS = ['#f2c7a5', '#c7845f', '#805042', '#f5d6ae'].map(col => hex(col));
function villager(i) {
  const x = i < VILLAGERS.length ? VILLAGE_TREE_X + VILLAGERS[i] : SLOPE.finish - 6 + (i - VILLAGERS.length) * 3.4;
  return { x, y: groundY(x), size: 1.01 + hash1(i, 88) * .36 };
}
function drawVillagers(G, s, t, c, x0, x1, gift) {
  for (let i = 0; i < VILLAGERS.length + 5; i++) {
    const { x, y, size: h } = villager(i);
    if (x < x0 - 2 || x > x1 + 2) continue;
    const giftAge = c?.giftsAt != null && i < c.delivered ? c.age - c.giftsAt - i * GIFT_BEAT - GIFT_FLIGHT : -1;
    const received = giftAge >= 0;
    const cheer = giftAge >= 0 && giftAge < .47 || (c?.finaleAt != null && c.age - c.finaleAt < 1.6);
    const wave = !!c && !s.stopped && x > s.x - 7 && x < s.x + 25;
    const reach = gift?.i === i;
    const bounce = (cheer ? .28 : wave ? .12 : 0) * Math.max(0, Math.sin(t * 13 + i * 1.2));
    const yy = y + bounce, coat = COATS[i % COATS.length], trim = PAL.light[i % PAL.light.length], skin = SKINS[i % SKINS.length];
    G.line(x - .16 * h, yy + .06, x - .14 * h, yy + .47 * h, .17 * h, PAL.ink);
    G.line(x + .16 * h, yy + .06, x + .14 * h, yy + .47 * h, .17 * h, PAL.ink);
    G.tri(x - .36 * h, yy + .31 * h, x + .36 * h, yy + .31 * h, x, yy + 1.19 * h, coat);
    for (const side of [-1, 1]) {
      const up = cheer ? 1.48 + .18 * Math.sin(t * 17 + i + side) : reach ? 1.16 : wave && (side < 0 || i % 2) ? 1.51 + .19 * Math.sin(t * 12 + i + side) : .58;
      const handX = x + side * h * (received && !cheer ? .22 : .51);
      G.line(x + side * .16 * h, yy + .93 * h, handX, yy + up * h, .155 * h, coat);
      G.circle(handX, yy + up * h, .085 * h, skin, null, 8);
    }
    G.line(x - .19 * h, yy + 1.02 * h, x + .21 * h, yy + 1.02 * h, .11 * h, trim);
    G.circle(x, yy + 1.25 * h, .2 * h, skin, null, 12);
    G.tri(x - .24 * h, yy + 1.33 * h, x + .24 * h, yy + 1.33 * h, x + (i % 2 ? -.12 : .12) * h, yy + 1.65 * h, coat);
    G.line(x - .22 * h, yy + 1.34 * h, x + .22 * h, yy + 1.34 * h, .07 * h, trim);
    if (received) {
      const scale = 1.3 + .55 * (1 - sat(giftAge / .33)), gy = yy + (cheer ? 1.82 : .76) * h;
      drawPresent(G, PRESENTS[c.total - 1 - i], frame(x, gy, .08 * Math.sin(i), scale));
      if (giftAge < .47) {
        for (let k = 0; k < 8; k++) {
          const a = k * TAU / 8, r = .48 + giftAge * 2.6;
          G.line(x + Math.cos(a) * r, gy + Math.sin(a) * r, x + Math.cos(a) * (r + .27), gy + Math.sin(a) * (r + .27), .045, alpha(trim, 1 - giftAge / .47));
        }
      }
    }
  }
}
function drawGiftHandoff(G, s, c, gift) {
  if (!gift) return;
  const { i, progress: u } = gift, p = PRESENTS[c.total - 1 - i], v = villager(i);
  const x = lerp(s.x + p.x, v.x, u), y = lerp(s.y + p.y, v.y + 1.82 * v.size, u) + Math.sin(u * PI) * 2.75;
  drawPresent(G, p, frame(x, y, .38 * Math.sin(u * TAU), lerp(1, 1.85, u)));
}
function drawFireworks(G, c) {
  if (!c || c.litAt === null) return;
  const gy = groundY(VILLAGE_TREE_X);
  const bursts = [[c.litAt, -.08, 16.5], [c.litAt + .23, -5.8, 15], [c.litAt + .45, 5.9, 15.9]];
  if (c.finaleAt !== null) bursts.push([c.finaleAt - .12, -6, 16.4], [c.finaleAt + .07, 6.7, 17.3], [c.finaleAt + .27, .6, 18.35]);
  G.setBlend(true);
  for (let i = 0; i < bursts.length; i++) {
    const [start, dx, dy] = bursts[i], a = c.age - start, x = VILLAGE_TREE_X + dx, y = gy + dy;
    if (a < 0 || a > 1.47) continue;
    const color = PAL.light[i % PAL.light.length];
    if (a < .38) {
      const u = a / .38, xx = x - dx * .78 * (1 - u), yy = gy + dy * (1 - (1 - u) ** 2);
      G.line(xx - dx * .04, yy - 1.1, xx, yy, .095, alpha(color, 0), color);
      G.circle(xx, yy, .45, color, alpha(color, 0), 10);
    } else {
      const u = (a - .38) / 1.09, fade = (1 - u) ** 1.45;
      G.circle(x, y, 2.3 * (1 - u) + .5, alpha(color, .7 * fade ** 4), alpha(color, 0), 18);
      for (let k = 0; k < 27; k++) {
        const angle = (k + hash1(k, i) * .65) * TAU / 27, r = (2.4 + hash1(k, i + 79) * 2.5) * (1 - (1 - u) ** 2);
        const px = x + r * Math.cos(angle), py = y + r * Math.sin(angle) - u * u * 2.3;
        const col = k % 5 === 0 ? PAL.light[3] : color, a0 = alpha(col, fade);
        G.line(px - Math.cos(angle) * .58, py - Math.sin(angle) * .58 + u * .27, px, py, .09, alpha(col, 0), a0);
        G.circle(px, py, .1 + hash1(k, 45) * .1, a0, alpha(col, 0), 7);
      }
    }
  }
  G.setBlend(false);
}
function drawSled(G, s, t, remaining) {
  // squash on landings, a crouch while a press waits for touchdown, a stretch while rising
  const crouch = Math.max(0, s.squash, s.buf > 0 && !s.grounded ? .7 : 0), rise = s.grounded ? 0 : sat(s.vy / 8);
  const sq = 1 - crouch * .24, st = 1 + Math.max(0, -s.squash) * .1 + rise * .1, ca = Math.cos(s.ang), sa = Math.sin(s.ang);
  const P = (lx, ly) => [s.x + lx * ca - ly * sq * st * sa, s.y + lx * sa + ly * sq * st * ca];
  const L = (a, b, c, d, w, col) => { const p = P(a, b), q = P(c, d); G.line(p[0], p[1], q[0], q[1], w, col); };
  // runners with curled front
  const run = [[-1.15, .06], [.85, .06], [1.12, .12], [1.28, .32], [1.2, .5], [1.05, .52]];
  for (let i = 1; i < run.length; i++) L(run[i - 1][0], run[i - 1][1], run[i][0], run[i][1], .1, PAL.runner);
  L(-.9, .08, -.9, .3, .09, PAL.woodDark); L(0, .08, 0, .3, .09, PAL.woodDark); L(.75, .08, .75, .3, .09, PAL.woodDark);
  G.poly([-1.15, .26, 1.05, .26, 1.08, .4, -1.15, .4], PAL.wood, frame(s.x, s.y, s.ang, 1));
  // rider at the back
  const sp = Math.hypot(s.vx, s.vy), fl = Math.sin(t * 14) * .08 * sp / 30;
  for (let i = 0; i < 4; i++) { const a = P(-.92 - i * .32, 1.32 + Math.sin(t * 9 + i) * .05 + fl * i), b = P(-.92 - (i + 1) * .32, 1.3 + Math.sin(t * 9 + i + 1) * .06 + fl * (i + 1)); G.line(a[0], a[1], b[0], b[1], .17 - i * .02, PAL.scarf); }
  G.poly([-1.05, .4, -.35, .4, -.45, .78, -.7, 1.35, -1.05, 1.3, -1.12, .8], PAL.coat, frame(s.x, s.y, s.ang, 1));
  G.poly([-.5, .4, .1, .4, .1, .58, -.5, .62], hex('#3b3f6e'), frame(s.x, s.y, s.ang, 1));
  L(-.75, 1.05, -.25, .8, .16, PAL.coat);
  const hd = P(-.85, 1.6); G.circle(hd[0], hd[1], .27, PAL.skin, PAL.skin, 16);
  G.poly([-1.12, 1.62, -.58, 1.62, -.85, 2.05], PAL.hat, frame(s.x, s.y, s.ang, 1));
  const pm = P(-.94, 2.05); G.circle(pm[0], pm[1], .1, PAL.snowTop, PAL.snowTop, 10);
  // presents still on board, wobbling with the landing spring
  // the stack leans back into the wind and sways with speed; a caught present snaps on with a pop
  const sp01 = sat(sp / TUNE.maxSpeed), pop = typeof game !== 'undefined' ? game.popT || 0 : 0;
  for (let i = 0; i < remaining; i++) {
    const p = PRESENTS[i], row = p.y > 1.9 ? 4 : p.y > 1.6 ? 3 : p.y > 1.2 ? 2 : p.y > .8 ? 1 : 0, h = row + 1;
    const wx = s.wob * .012 * h * (i % 2 ? 1 : -1) - sp01 * .022 * h + Math.sin(t * (5 + sp01 * 4) + row * .8) * .012 * sp01 * h;
    let c = P(p.x + wx * 3, p.y * sq * st), k = 1;
    if (i === s.presents - 1 && pop > 0 && game.popFrom) { const u = 1 - pop / .35, e = u * u * (3 - 2 * u); if (u < .45) { const v = u / .45; c = [lerp(game.popFrom.x, c[0], v * v), lerp(game.popFrom.y, c[1], v * v)]; } k = 1 + .45 * Math.sin(e * PI); }
    drawPresent(G, p, frame(c[0], c[1], s.ang + wx * h * .9, k));
  }
}
const FX = { parts: [], add(x, y, vx, vy, life, r, c) { if (this.parts.length < 400) this.parts.push({ x, y, vx, vy, life, max: life, r, c }); } };
function stepFX(s, dt, rng) {
  const sp = Math.hypot(s.vx, s.vy);
  if (s.grounded && !s.stopped) { const n = sp * dt * 1.4; for (let i = 0; i < n + (rng.next() < n % 1 ? 1 : 0); i++) FX.add(s.x - 1.1, s.y + .1, -s.vx * .1 + rng.range(-1, 1), rng.range(1, 3.5) + sp * .05, rng.range(.3, .7), rng.range(.08, .2), PAL.snowTop); }
  for (const p of FX.parts) { p.vy -= 9 * dt; p.vx *= .985; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  FX.parts = FX.parts.filter(p => p.life > 0);
}
function puff(s, n, power, rng) { for (let i = 0; i < n; i++) FX.add(s.x + rng.range(-1.2, 1.2), s.y + .1, rng.range(-3, 3) + s.vx * .2, rng.range(1, 4) * power, rng.range(.4, .9), rng.range(.12, .32), PAL.snowTop); }
function sparkle(s, rng) { for (let i = 0; i < 18; i++) { const a = rng.range(0, TAU), v = rng.range(2, 6); FX.add(s.x, s.y + 1.2, Math.cos(a) * v + s.vx * .5, Math.sin(a) * v + 2, rng.range(.4, .8), rng.range(.06, .12), PAL.light[i % 4]); } }
function drawFX(G) {
  for (const p of FX.parts) { const a = sat(p.life / p.max), r = p.r * (.6 + .4 * a); G.quad(p.x - r, p.y, p.x, p.y - r, p.x + r, p.y, p.x, p.y + r, alpha(p.c, a * .9)); }
}
function drawSnowfall(G, W, H, cam, t) {
  G.screen();
  for (const f of FLAKES) {
    const sx = ((f.x * W - cam.x * cam.ppm * .35 * f.z + Math.sin(t * .8 + f.p) * 18) % W + W) % W;
    const sy = ((f.y * H - t * 40 * f.z + cam.y * cam.ppm * .3 * f.z) % H + H) % H, r = 1.2 + f.z * 2.2;
    G.quad(sx - r, sy, sx, sy - r, sx + r, sy, sx, sy + r, alpha(PAL.snowTop, .35 + f.z * .45));
  }
}
function drawScene(G, s, cam, t, celebration) {
  const W = G.w, H = G.h, prog = sat(s.x / SLOPE.finish);
  G.begin(PAL.skyTop);
  drawSky(G, W, H, t, .65 + prog * .5);
  drawLayer(G, W, H, cam, .04, H * .34, H * .32, .5, 11, PAL.far, 1.6, false);
  drawLayer(G, W, H, cam, .1, H * .26, H * .24, .7, 23, PAL.mid, 1.3, false);
  drawVillageGlow(G, W, H, cam, t, prog);
  drawTrain(G, W, H, cam, t);
  drawLayer(G, W, H, cam, .22, H * .16, H * .18, .9, 37, PAL.near, 1.1, true);
  drawReindeer(G, W, H, cam, t);
  drawLayer(G, W, H, cam, .42, H * .04, H * .14, 1.1, 51, PAL.hill, 1, true);
  drawCabins(G, W, H, cam, t);
  G.view(cam.x, cam.y, cam.ppm);
  const x0 = cam.x - W / 2 / cam.ppm, x1 = cam.x + W / 2 / cam.ppm;
  drawSlope(G, W, H, cam, t, celebration);
  drawPickups(G, s, x0, x1, t);
  for (const p of s.lost) drawPresent(G, PRESENTS[p.slot], frame(p.x, p.y, p.a, 1));
  const gift = activeGift(celebration);
  if (x1 > SLOPE.finish - 8 && x0 < VILLAGE_TREE_X + 12) drawVillagers(G, s, t, celebration, x0, x1, gift);
  drawSled(G, s, t, s.presents - (celebration?.delivered || 0) - (gift ? 1 : 0));
  drawGiftHandoff(G, s, celebration, gift);
  if (celebration && !celebration.done) drawFireworks(G, celebration);
  drawFX(G);
  drawSnowfall(G, W, H, cam, t);
  G.flush();
}
