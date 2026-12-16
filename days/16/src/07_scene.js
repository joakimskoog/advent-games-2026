// =====================================================================================
//  Layout and drawing. Two scenes in game pixels: landscape (300x180: the team and the workshop on
//  the left, the three bell tracks down the right) and portrait (144x280: the team across the sky and
//  runway at the top, the tracks filling the bottom half). resize() picks the one with the bigger
//  whole-number pixels inside the safe area; layout() places everything and the HTML HUD over it.
//  Extra screen shows more sky and snow. Touch: the screen's left, middle and right thirds are the
//  three bells, wherever the tracks are drawn.
// =====================================================================================
const SCN = { land: [300, 180], port: [144, 280] };
const LAY = { portrait: false, ox: 0, oy: 0, hor: 100, moon: [0, 0], team: [0, 0], gap: 30, houses: [], lanterns: [], cane: [0, 0], track: null, hud: null, res: null, safe: null };
function pickLayout(aw, ah) {
  const force = DEV ? PARAMS.get('side') : null;
  const sL = Math.min(aw / SCN.land[0], ah / SCN.land[1]), sP = Math.min(aw / SCN.port[0], ah / SCN.port[1]);
  const dL = Math.max(1, Math.floor(sL)), dP = Math.max(1, Math.floor(sP));
  const portrait = force ? force === 'port' : dP > dL || (dP === dL && ah > aw);
  return { portrait, dps: portrait ? dP : dL };
}
function layout() {
  const P = LAY.portrait, [SW, SH] = P ? SCN.port : SCN.land, ins = R.ins || { t: 0, r: 0, b: 0, l: 0 };
  const l = ins.l / R.px, t = ins.t / R.px, r = ins.r / R.px, b = ins.b / R.px;
  const ox = LAY.ox = Math.floor(l + (R.Vw - l - r - SW) / 2), oy = LAY.oy = Math.floor(t + (R.Vh - t - b - SH) / 2);
  LAY.safe = { l, t, r: R.Vw - r, b: R.Vh - b };
  if (!P) {
    LAY.hor = oy + 104; LAY.moon = [ox + 152, oy + 42];
    // the team: the sleigh's runner at x, then the rear pair, then the front pair (gap between pairs)
    LAY.team = [ox + 28, oy + 150]; LAY.gap = 31;
    LAY.houses = [['plaster', ox + 24, oy + 112, false], ['workshop', ox + 92, oy + 114, false], ['boards', ox + 158, oy + 110, true]];
    LAY.lanterns = [[ox + 8, oy + 168], [ox + 64, oy + 170], [ox + 120, oy + 170], [ox + 172, oy + 168]];
    LAY.cane = [ox + 140, oy + 118];
    // the tracks: two lanes down the right; the ring (hit line) near the bottom; bells appear at the top
    const tw = 34, gap = 5, tx = Math.min(LAY.safe.r - 3 * tw - 2 * gap - 6, ox + 184);
    LAY.track = { x: tx, w: tw, gap, top: Math.max(LAY.safe.t, oy) + 2, hit: Math.min(LAY.safe.b, oy + SH) - 30, bot: R.Vh };
    LAY.hud = { x: Math.max(l + 3, ox + 4), y: oy + 4, w: 124 };
    LAY.res = { x: Math.max(l + 3, ox + 8), y: oy + 6, w: tx - 14 - Math.max(l + 3, ox + 8), h: 168 };
  } else {
    LAY.hor = oy + 100; LAY.moon = [ox + 114, oy + 62];
    LAY.team = [ox + 18, oy + 142]; LAY.gap = 28;
    LAY.houses = [['workshop', ox + 44, oy + 103, false]];
    LAY.lanterns = [[ox + 4, oy + 148], [ox + 140, oy + 148]];
    LAY.cane = [ox + 132, oy + 108];
    const tw = 40, gap = 5, tx = ox + ((SW - 3 * tw - 2 * gap) >> 1);
    LAY.track = { x: tx, w: tw, gap, top: oy + 154, hit: Math.min(LAY.safe.b, oy + SH) - 26, bot: R.Vh };
    LAY.hud = { x: ox + 3, y: oy + 3, w: 138 };
    const y0 = oy + 92;
    LAY.res = { x: LAY.safe.l + 3, y: y0, w: LAY.safe.r - LAY.safe.l - 6, h: LAY.safe.b - 3 - y0 };
  }
  placeHtml();
}
// the centre of a lane, in framebuffer pixels
const laneX = k => LAY.track.x + k * (LAY.track.w + LAY.track.gap) + LAY.track.w / 2;
// how many seconds a bell takes to slide from the top of the track to its ring
const APPROACH = 1.55;
const bellY = (t, now) => LAY.track.hit - (t - now) / APPROACH * (LAY.track.hit - LAY.track.top);

// the HUD and results panel are HTML, placed over the scene in CSS pixels
function placeHtml() {
  const h = LAY.hud, hud = $('hud'), [x0, y0] = toCss(h.x, h.y), w = h.w * R.px;
  const hh = clamp(16 * R.px, 30, 52);
  Object.assign(hud.style, { left: x0 + 'px', top: y0 + 'px', width: w + 'px' });
  hud.style.setProperty('--hh', hh + 'px'); hud.style.setProperty('--hv', Math.round(hh * 0.56) + 'px'); hud.style.setProperty('--hl', Math.round(clamp(hh * 0.34, 12, 18)) + 'px');
  const q = LAY.res, [rx, ry] = toCss(q.x, q.y), rw = q.w * R.px, rh = q.h * R.px, res = $('res');
  Object.assign(res.style, { left: rx + 'px', top: ry + 'px', width: rw + 'px', height: rh + 'px' });
  const k = Math.min(rw / 330, rh / 330);
  res.style.setProperty('--rh', Math.round(clamp(34 * k, 24, 46)) + 'px'); res.style.setProperty('--rt', Math.round(clamp(18 * k, 14, 22)) + 'px');
  res.style.setProperty('--rs', Math.round(clamp(14 * k, 12, 17)) + 'px'); res.style.setProperty('--rb', Math.round(clamp(25 * k, 19, 30)) + 'px');
}

// ---- drawing, back to front
const WARM = [1, 0.78, 0.45];
function drawScene(now) {
  const t = G.t;
  drawSnow(0, []);
  // the village: the workshop and cottages, their windows warm, chimney smoke; the candy-cane pole
  LAY.houses.forEach((h, k) => {
    const H = HOUSES[h[0]], hx = h[1], hy = h[2], m = h[3];
    spr(H.s, hx, hy, WHITE, 0, m);
    H.wins.forEach(([wx, wy, ww, wh], j) => {
      const x = m ? hx - wx - ww + 1 : hx + wx, y = hy + wy, f = 0.9 + 0.1 * Math.sin(t * 3 + k + j) + G.winFlash * 0.6;
      spr(paintWinLit(ww, wh), x, y, WHITE, FX_EMIT);
      glow(x + ww / 2, y + wh / 2, 12 + G.winFlash * 10, scaleA(tint(1, 0.75, 0.4), 0.32 * f));
    });
    const cx = m ? hx - H.chim[0] : hx + H.chim[0], cy = hy + H.chim[1];
    if (Math.random() < 0.02) part({ k: 'puff', x: cx + vr(-1, 1), y: cy, vx: vr(2, 6), vy: vr(-7, -4), drag: 0.25, life: vr(2, 3.2), c: tint(0.62, 0.66, 0.8, 0.32), s: Math.random() < 0.5 ? 2 : 3 });
  });
  spr(SPR.cane, LAY.cane[0], LAY.cane[1]);
  for (const [lx, ly] of LAY.lanterns) { spr(SPR.lantern, lx, ly); quad(lx - 3, ly - 16, 7, 5, SPR.lanternLit.x, SPR.lanternLit.y, 7, 5, WHITE, FX_EMIT); glow(lx, ly - 14, 10, scaleA(tint(1, 0.78, 0.42), 0.45)); }
  drawTeam(t, now);
  drawParts();
  drawSnow(1, []);
  drawTrack(t, now);
  drawPops();
}
// the team: Santa's sleigh and three pairs of reindeer in harness. Each pair is one reindeer with its partner a shade
// darker just behind. Each lane's bells belong to a pair: left the rear pair, middle the middle, right the red-nosed
// leaders. They rise with harmony.
function drawTeam(t, now) {
  const T = G.team, x0 = LAY.team[0] + Math.round(T.dx), y0 = LAY.team[1], gap = LAY.gap, alt = Math.round(T.alt), bob = T.bob;
  const fly = T.alt > 3 || T.fly;
  const sx = x0 + 6, sy = y0 - alt + Math.round(Math.sin(T.ph * 0.5) * (fly ? 1.5 : 0));
  const pairX = [0, 1, 2].map(k => x0 + 44 + k * gap);
  // shadows on the snow (they shrink as the team rises)
  const sh = SPR.dot, sk = sat(1 - T.alt / 70);
  if (sk > 0.05) {
    const oval = (x, w) => { quad(x - (w >> 1) + 2, y0, w - 4, 1, sh.x, sh.y, 1, 1, col('#0a1030', 0.3 * sk)); quad(x - (w >> 1), y0 + 1, w, 1, sh.x, sh.y, 1, 1, col('#0a1030', 0.22 * sk)); };
    const w = Math.round(lerp(0.6, 1, sk) * 40); oval(sx, w); for (const px of pairX) oval(px + 2, Math.round(w * 0.6));
  }
  // the reins and traces: from Santa's hands to each pair's harness
  const rein = SPR.sleigh.sit.reins, hx = sx + rein[0], hy = sy + rein[1];
  const pairY = k => y0 - alt + Math.round(T.pairs[k].dy) + (fly ? Math.round(Math.sin(T.ph + k * 1.3) * 2) : 0);
  for (let k = 0; k < 3; k++) {
    const px = pairX[k] + 4, py = pairY(k) - 15;
    for (let i = 0; i <= 12; i++) { const u = i / 12, x = lerp(hx, px, u), y = lerp(hy, py, u) + Math.sin(u * PI) * 3; quad(Math.round(x), Math.round(y), 1, 1, sh.x, sh.y, 1, 1, onMoon(x, y) ? SIL : C.leather); }
  }
  // the pairs: far partner first (darker, up and right a little), then the near one
  for (let k = 0; k < 3; k++) {
    const Pp = T.pairs[k], set = k === 2 ? SPR.rudolph : SPR.deer, x = pairX[k], y = pairY(k);
    let pose = 'stand';
    if (Pp.trip > 0) pose = 'trip';
    else if (fly) pose = (Math.floor(T.ph * 1.6 + k) % 2) ? 'run1' : 'run2';
    else if (Pp.stomp > 0) pose = Pp.alt ? 'stomp2' : 'stomp';
    const farPose = pose === 'stomp' ? 'stomp2' : pose === 'stomp2' ? 'stomp' : pose;
    spr(SPR.deer[farPose], x + 4, y - 2, tint(0.66, 0.62, 0.72)); if (T.fly) sprOnMoon(SPR.deer[farPose], x + 4, y - 2);
    spr(set[pose], x, y); if (T.fly) sprOnMoon(set[pose], x, y);
    if (k === 2 && pose !== 'trip' && !onMoon(x + set[pose].nose[0], y + set[pose].nose[1])) { const s = set[pose]; glow(x + s.nose[0] + 1, y + s.nose[1], 7, scaleA(col('#ff3030'), 0.5 + 0.2 * Math.sin(t * 4))); }
    // the harness bell jingles on a hit
    if (Pp.ring > 0) spr(SPR.sparkle, x + 6, y - 8 - Math.round((1 - Pp.ring) * 4), scaleA(BELLC[k].c, Pp.ring), FX_ADD);
  }
  // the sleigh and Santa (bobbing on the beat, waving at a big combo)
  const sl = SPR.sleigh[T.wave > 0 ? 'wave' : 'sit']; spr(sl, sx, sy - (bob > 0.6 ? 1 : 0)); if (T.fly) sprOnMoon(sl, sx, sy - (bob > 0.6 ? 1 : 0));
  // the take-off: a trail of sparkles behind the runners
  if (fly && T.alt > 20 && Math.random() < 0.5) part({ k: Math.random() < 0.4 ? 'twinkle' : 'spark', x: sx - 20 + vr(-3, 3), y: sy - 2 + vr(-2, 2), vx: vr(-24, -8), vy: vr(-4, 6), drag: 1.5, life: vr(0.5, 1), c: [tint(1, 0.9, 0.5), WHITE, BELLC[0].c, BELLC[1].c, BELLC[2].c][(Math.random() * 5) | 0], add: true, s: Math.random() < 0.5 ? 2 : 1 });
}
// the moon's disc (the scene shader draws it with radius 13): a sprite over it is redrawn there as a dark silhouette,
// row by row, clipped to the disc (sprite pixels only: the atlas alpha keeps the outline exact)
const MOON_R = 13, SIL = col('#0c0c1c');
const onMoon = (x, y) => Math.hypot(x + 0.5 - LAY.moon[0], y + 0.5 - LAY.moon[1]) < MOON_R;
function sprOnMoon(s, x, y) {
  const x0 = Math.round(x) - s.ax, y0 = Math.round(y) - s.ay, [mx, my] = LAY.moon;
  if (x0 > mx + MOON_R || x0 + s.w < mx - MOON_R || y0 > my + MOON_R || y0 + s.h < my - MOON_R) return;
  for (let j = 0; j < s.h; j++) {
    const yy = y0 + j, dy = yy + 0.5 - my; if (Math.abs(dy) >= MOON_R) continue;
    const half = Math.sqrt(MOON_R * MOON_R - dy * dy), a = Math.max(x0, Math.ceil(mx - half)), b = Math.min(x0 + s.w, Math.floor(mx + half));
    if (b > a) quad(a, yy, b - a, 1, s.x + (a - x0), s.y + j, b - a, 1, SIL, FX_EMIT);
  }
}
// the two bell tracks: dark snowy ribbons with beat lines sliding down, the rings at the bottom, the bells
function drawTrack(t, now) {
  const TR = LAY.track, D = SPR.dot, top = TR.top, hit = TR.hit, inPlay = G.mode === 'play' || G.mode === 'fail';
  const fade = G.trackA;
  if (fade <= 0.01 || G.hideTrack) return;
  for (let k = 0; k < LANES; k++) {
    const x = Math.round(laneX(k) - TR.w / 2), lane = G.lanes[k], c = BELLC[k];
    rect(x, top, TR.w, TR.bot - top, col('#0a0e26', 0.55 * fade), FX_EMIT);
    rect(x, top, 1, TR.bot - top, scaleA(c.c, 0.35 * fade), FX_EMIT); rect(x + TR.w - 1, top, 1, TR.bot - top, scaleA(c.c, 0.35 * fade), FX_EMIT);
    // a lit lane while pressed
    if (lane.v > 0.02) rect(x + 1, top, TR.w - 2, TR.bot - top, scaleA(c.c, 0.14 * lane.v * fade), FX_ADD);
  }
  // beat lines: one per beat, the bar line brighter (they slide with the song)
  if (inPlay && now != null) {
    const b0 = Math.ceil((now - 0.3) / SPB), b1 = Math.floor((now + APPROACH * 1.05) / SPB);
    for (let b = b0; b <= b1; b++) {
      const y = Math.round(bellY(b * SPB, now)); if (y < top || y > TR.bot) continue;
      const bar = b % 4 === 0, a = (bar ? 0.3 : 0.12) * fade;
      for (let k = 0; k < LANES; k++) rect(laneX(k) - TR.w / 2 + 2, y, TR.w - 4, 1, col('#c4d2ee', a), FX_EMIT);
    }
  }
  // the rings (hit targets) and their pads
  for (let k = 0; k < LANES; k++) {
    const x = laneX(k), lane = G.lanes[k], c = BELLC[k], pulse = G.beatPulse;
    rect(x - TR.w / 2 + 1, hit, TR.w - 2, 1, scaleA(c.c, 0.5 * fade), FX_EMIT);
    if (lane.v > 0.02) sprS(SPR.disc, x, hit, 1 + lane.v * 0.12, scaleA(c.c, 0.7 * lane.v * fade), FX_ADD);
    const k2 = 1 + pulse * 0.06 + (lane.hit > 0 ? lane.hit * 0.25 : 0);
    sprS(SPR.target, x, hit, k2, scaleA(lane.hit > 0 ? WHITE : c.c, (0.75 + 0.25 * pulse) * fade), FX_EMIT);
    if (lane.hit > 0) { glow(x, hit, 22, scaleA(c.c, 0.55 * lane.hit)); sprS(SPR.ring, x, hit, 0.8 + (1 - lane.hit) * 0.9, scaleA(lane.perfect ? WHITE : c.c, lane.hit * 0.9), FX_ADD); }
    // the key under each ring on desktop
    if (G.showKeys && G.mode !== 'results') { const key = ['F', 'SPACE', 'J'][k], kw = textW(key) + 5; rect(x - kw / 2, hit + 15, kw, 9, col('#140c24', 0.72 * fade), FX_EMIT); drawText(key, x + 1, hit + 16, tint(1, 0.92, 0.6, fade), 1); }
  }
  // the bells, from the furthest to the nearest
  if (!inPlay || now == null) return;
  const N = S.notes, tMax = now + APPROACH * 1.08;
  for (let i = S.next; i < N.length; i++) {
    const n = N[i]; if (n.t > tMax) break;
    if (n.res && n.res !== 'miss') continue;
    const y = bellY(n.t, now); if (y > TR.bot + 8 || y < top - 4) continue;
    const kind = n.dbl ? 3 : n.lane, x = laneX(n.lane);
    let c = y < top + 10 ? tint(1, 1, 1, sat((y - top + 4) / 14)) : WHITE;
    if (n.res === 'miss') { const a = sat(1 - (now - n.t - TUNE.good) / 0.4); if (a <= 0) continue; c = tint(0.55, 0.55, 0.65, a); }
    // a soft glow under the near bells, a link between the two halves of a double
    if (!n.res && y > hit - 40) glow(x, y, 9, scaleA(BELLC[kind].c, 0.25));
    if (n.dbl && n.lane === n.pair[0] && !n.res) rect(laneX(n.pair[0]) + 6, Math.round(y), laneX(n.pair[1]) - laneX(n.pair[0]) - 12, 1, scaleA(BELLC[3].c, 0.7), FX_EMIT);
    spr(SPR.bell[kind], x, y, c, n.res ? 0 : FX_EMIT);
  }
}
