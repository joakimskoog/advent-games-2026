// =====================================================================================
//  The scene, back to front: sky (shader), far and near mountains, the forest, the snowfield,
//  lamp posts and pines, both workshops with their lights, the lane, shadows, units sorted by
//  depth, shots, particles, glows, text pops, falling snow, the foreground and the minimap.
//  Layout: the ground line (LAY.gy) sits above the button dock; portrait gets a tall sky.
// =====================================================================================
const LAY = { gy: 130, hor: 120, mapY: 4, mapW: 100, portrait: false };
const CAM = { x: 0, vx: 0, shake: 0 };
const BASES = [{ x: 34, spr: null }, { x: 566, spr: null }];
const SNOW = [];
function layout() {
  const css = 1 / R.px, W = window.innerWidth, H = window.innerHeight;
  LAY.portrait = H > W;
  const dock = LAY.portrait ? 206 : H < 500 ? 98 : 136;
  const uiTop = R.Vh - dock * css;
  LAY.gy = Math.round(LAY.portrait ? uiTop - 34 : Math.min(uiTop - 15, R.Vh * 0.76));
  LAY.hor = LAY.gy - 8;
  LAY.mapW = Math.round(LAY.portrait ? R.Vw * 0.78 : Math.min(R.Vw * 0.3, 130));
  LAY.mapY = Math.round(LAY.portrait ? (H < 700 ? 54 : 62) * css : 12 * css);
  if (!SNOW.length) for (let i = 0; i < 110; i++) SNOW.push({ x: Math.random() * 600, y: Math.random() * 600, z: Math.random() });
}
function camClamp(x) {
  const pad = 8, over = R.Vw - FIELD.W;
  if (over > -pad * 2) return -over / 2;
  return clamp(x, -pad, FIELD.W - R.Vw + pad);
}
const UNIT_H = { elf: 21, snowman: 26, reindeer: 25, santa: 31 };
// how high Santa's sleigh flies, and where it is t seconds after he was called (it passes over his landing spot at SLEIGH.over)
const SLEIGH = { over: 0.35, speed: 210 };
const sleighAlt = () => Math.round(Math.min(LAY.gy - 26, LAY.gy * 0.55, 90));

function drawScene(dt) {
  const gy = LAY.gy, cam = Math.round(CAM.x + (CAM.shake ? vr(-1, 1) * CAM.shake : 0)), t = G.vt;
  // far world: three parallax layers, tiled every 320 px
  const tile = (s, par, bottom) => { const off = ((-cam * par) % s.w + s.w) % s.w; for (let x = off - s.w; x < R.Vw; x += s.w) quad(Math.round(x), bottom - s.h + 1, s.w, s.h, s.x, s.y, s.w, s.h); };
  tile(SPR.mtnFar, 0.12, gy - 10); tile(SPR.mtnNear, 0.25, gy - 6);
  rect(0, gy - 6, R.Vw, 6, C.snowDD);
  tile(SPR.forest, 0.5, gy - 3);
  // snowfield behind the lane, the lane, the foreground
  rect(0, gy - 3, R.Vw, 4, C.snowD);
  rect(0, gy + 1, R.Vw, FIELD.depth + 6, C.snowS);
  rect(0, gy + FIELD.depth + 7, R.Vw, R.Vh - gy, col('#dde7fb'));
  rect(0, gy + FIELD.depth + 7, R.Vw, 1, C.snowD);
  for (let x = ((-cam) % 9 + 9) % 9; x < R.Vw; x += 9) { rect(x, gy + 4 + ((x + cam) * 7 & 3), 2, 1, C.snowD); rect(x + 4, gy + 9 + ((x + cam) * 3 & 3), 1, 1, C.snowD); }
  // props behind the lane
  for (const px of [100, 190, 300, 410, 500]) { const sx = px - cam; if (sx > -10 && sx < R.Vw + 10) spr(SPR.lamp, sx, gy); }
  for (const [px, k] of [[80, 0], [140, 1], [232, 0], [262, 1], [350, 0], [372, 1], [455, 0], [520, 1], [-20, 0], [628, 1]]) { const sx = px - cam; if (sx > -12 && sx < R.Vw + 12) spr(SPR.pine, sx, gy - 1 - k); }
  // workshops
  drawBase(0, cam, gy); drawBase(1, cam, gy);
  drawSleighs(cam, gy);
  // units (by depth), with shadows
  const list = G.units.slice().sort((a, b) => a.y - b.y);
  for (const u of list) {
    const sx = u.x - cam; if (sx < -30 || sx > R.Vw + 30) continue;
    const k = u.state === 'drop' ? sat((u.t - SLEIGH.over) / (SANTA.drop - SLEIGH.over)) : u.left ? sat(1 - u.t * 3) : 1, w = Math.round((UNITS[u.type].w + 4) * (0.4 + 0.6 * k));
    quad(Math.round(sx - w / 2), gy + 2 + Math.round(u.y), w, 3, SPR.shadow.x, SPR.shadow.y, SPR.shadow.w, SPR.shadow.h, tint(0.1, 0.06, 0.25, u.state === 'die' && !u.left ? 0.15 : 0.32 * k));
  }
  for (const u of list) drawUnit(u, cam, gy);
  // shots and their shadows
  for (const s of G.shots) {
    const sx = s.x - cam, sy = gy + 3 + s.y;
    quad(Math.round(sx - 2), Math.round(sy - 1), 4, 2, SPR.shadow.x, SPR.shadow.y, SPR.shadow.w, SPR.shadow.h, tint(0.1, 0.06, 0.25, 0.3));
    const S = SPR[s.kind === 'snow' ? 'snowball' : s.kind === 'ice' ? 'shard' : s.kind];
    spr(S, sx, sy - s.z, WHITE, 0, s.team === 1);
  }
  drawParts(cam, gy);
  // lights: windows, bulbs and lamps (additive)
  drawLights(cam, gy, t);
  drawPops(cam, gy);
  drawSnow(dt, cam);
  // foreground drifts, candy canes and little pines (parallax 1.3)
  const fy = gy + FIELD.depth + 9, fcam = cam * 1.3;
  for (let i = -1; i < 16; i++) { const wx = i * 48, sx = wx - fcam; if (sx < -40 || sx > R.Vw + 40) continue; spr(SPR.drift, sx, fy + 3 + (i & 1)); if (i % 3 === 0) spr(SPR.cane, sx + 14, fy + 2); if (i % 4 === 1) spr(SPR.pine, sx - 10, fy + 6); }
  if ((G.mode === 'play' || G.mode === 'over') && !G.noMap) drawMinimap(cam);
  if (G.mode === 'play') drawAlerts(cam);
}

function drawBase(team, cam, gy) {
  const B = team ? SPR.fortress : SPR.workshop, b = BASES[team], hp = G.side[team] ? G.side[team].hp / BASE.hp : 1;
  if (b.gone) return;
  let sx = b.x - cam + (b.shake > 0 ? Math.round(vr(-1, 1) * 1.5) : 0);
  const sy = gy + 5 + Math.round(b.sink || 0);
  if (sx < -60 || sx > R.Vw + 60) return;
  const s = hp > 0.66 ? B.s : hp > 0.33 ? B.cracks[0] : B.cracks[1];
  const fl = b.flash > 0 ? b.flash : 0;
  if (b.sink) {
    // collapsing: clip the sprite above the ground line
    const vis = Math.max(0, s.h - Math.round(b.sink));
    quad(Math.round(sx) - s.ax, sy - s.ay, s.w, vis, s.x, s.y, s.w, vis, WHITE, FX(fl));
  } else spr(s, sx, sy, WHITE, FX(fl));
  // its cannons, with a little recoil when they fire
  const side = G.side[team]; if (!side || b.sink) return;
  const dir = team ? -1 : 1, cs = SPR['cannon' + team];
  side.cannons.forEach((c, i) => {
    const kick = c.cd > BASE.rate - 0.14 ? 1 : 0, x = cannonX(team, i) - b.x + sx, sl = cslot(team, i), y = gy + 3 - sl.z;
    if (sl.ledge) spr(SPR['ledge' + team], x, y + 6, WHITE, 0, team === 1);
    spr(cs, x - dir * kick, y, WHITE, 0, team === 1);
  });
}
function drawUnit(u, cam, gy) {
  const sx = u.x - cam; if (sx < -30 || sx > R.Vw + 30) return;
  const set = SPR[u.type + u.team], d = UNITS[u.type], flip = u.team === 1;
  let s = set.walk[0], dy = 0, a = 1, rot = 0;
  if (u.state === 'drop') {
    // Santa jumps out of the sleigh as it passes overhead and drops onto the lane
    if (u.t < SLEIGH.over) return;
    const k = (u.t - SLEIGH.over) / (SANTA.drop - SLEIGH.over); s = set.atk[0]; dy = -Math.round(sleighAlt() * (1 - k * k));
  } else if (u.left) {
    // his visit is over: up he goes, back to the sleigh
    s = set.atk[0]; dy = -Math.round(u.t * u.t * 170 + u.t * 20); a = sat(1.6 - u.t * 2);
  } else if (u.state === 'walk') {
    const stride = u.type === 'elf' ? 3.2 : u.type === 'snowman' ? 6 : u.type === 'santa' ? 4.5 : 6.5;
    const f = Math.floor(u.anim / stride) % 4;
    s = set.walk[f];
    if (u.type === 'snowman') { const ph = (u.anim / 12) % 1; dy = -Math.round(Math.sin(ph * PI) * 4); s = set.walk[dy > -1 ? 1 : dy < -3 ? 2 : 0]; }
  } else if (u.state === 'fight' || u.state === 'idle') {
    if (u.state === 'fight' && u.swing < 0.4) s = set.atk[Math.min(2, Math.floor(u.swing / 0.13))];
    else s = set.walk[u.type === 'snowman' ? 0 : ((G.vt * 2 + u.id) | 0) % 2 ? 0 : 2];
  } else if (u.state === 'cheer') {
    const ph = (u.anim * 0.18 + u.id * 0.37) % 1; dy = -Math.round(Math.abs(Math.sin(ph * PI)) * 7);
    s = dy < -3 ? set.atk[0] : set.walk[1];
  } else if (u.state === 'die') {
    if (u.t < 0) s = set.walk[0];
    else { a = sat(1 - u.t / 0.6); rot = (u.team ? 1 : -1) * Math.min(1.3, u.t * 4); s = set.walk[0]; dy = Math.round(u.t * 6); }
  }
  const fx = FX(u.flash * 0.9);
  const y = gy + 3 + Math.round(u.y) + dy;
  const c = a < 1 ? scaleA(WHITE, a) : WHITE;
  if (rot) quadR(Math.round(sx) + (flip ? -1 : 1) * 0, y - s.h / 2, s.w, s.h, rot, s.x, s.y, s.w, s.h, c, fx, flip);
  else spr(s, sx, y, c, fx, flip);
  // health bar once hurt
  if (u.state !== 'die' && u.state !== 'cheer' && u.state !== 'drop' && u.hp < u.max) {
    const w = u.type === 'santa' ? 18 : 10, hy = y - UNIT_H[u.type] - 2, k = sat(u.hp / u.max);
    rect(Math.round(sx - w / 2) - 1, hy - 1, w + 2, 3, C.ink);
    rect(Math.round(sx - w / 2), hy, Math.max(1, Math.round(w * k)), 1, u.team ? (k > 0.4 ? C.cyan : C.purpleL) : (k > 0.4 ? C.greenL : C.gold));
  }
  // a little sparkle on a reindeer that has its charge ready
  if (u.type === 'reindeer' && u.charged && u.state === 'walk' && ((G.vt * 8 + u.id) | 0) % 4 === 0) spr(SPR.plus, sx + (flip ? -14 : 14), y - 18, u.team ? tint(0.6, 1, 1) : tint(1, 0.9, 0.4));
}
// Santa's sleigh crossing the sky, with a trail of sparkles (the sparkles are spawned in game.js)
function drawSleighs(cam, gy) {
  for (const sl of G.sleighs) {
    const x = sl.x + (sl.t - SLEIGH.over) * SLEIGH.speed - cam, y = gy - sleighAlt() - Math.max(0, sl.t - SLEIGH.over) * 26 + Math.sin(sl.t * 9) * 1.5;
    if (x < -70 || x > R.Vw + 40) continue;
    spr(SPR.sleigh[((sl.t * 8) | 0) % 2], x, Math.round(y));
  }
}
function drawLights(cam, gy, t) {
  const G16 = SPR.glow16, G8 = SPR.glow8, G32 = SPR.glow32;
  const glow = (s, x, y, r, c) => quad(Math.round(x - r), Math.round(y - r), r * 2, r * 2, s.x, s.y, s.w, s.h, c, FX_ADD);
  for (const team of [0, 1]) {
    const B = team ? SPR.fortress : SPR.workshop, b = BASES[team]; if (b.gone) continue;
    const ox = b.x - cam - B.s.ax, oy = gy + 5 - B.s.ay + Math.round(b.sink || 0);
    if (ox < -100 || ox > R.Vw + 30) continue;
    const hp = G.side[team] ? G.side[team].hp / BASE.hp : 1, dim = b.sink ? 0.4 : 1;
    for (const [wx, wy, r] of B.windows) { const fl = 0.85 + 0.15 * Math.sin(t * 7 + wx); glow(G16, ox + wx, oy + wy, r * 1.5, team ? tint(0.5, 0.25, 0.9, 0.5 * fl * dim) : tint(1, 0.75, 0.3, 0.45 * fl * dim)); }
    B.lamps.forEach(([lx, ly], i) => {
      if (team && hp < 0.4 && ((t * 9 + i * 3) | 0) % 5 === 0) return;      // a hurt fortress flickers
      const on = ((t * 2.2 + i * 0.5) | 0) % 2 === 0;
      const c = team ? (i % 2 ? [0.5, 1, 1] : [0.75, 0.5, 1]) : [[1, 0.25, 0.25], [0.3, 1, 0.4], [1, 0.85, 0.3], [0.4, 0.6, 1]][i % 4];
      const k = (on ? 1 : 0.55) * dim;
      if (!team) rect(ox + lx, oy + ly, 1, 1, tint(c[0] * 0.6 + 0.4 * k, c[1] * 0.6 + 0.4 * k, c[2] * 0.6 + 0.4 * k));
      glow(G8, ox + lx + 0.5, oy + ly + 0.5, team ? 6 : 4, tint(c[0], c[1], c[2], 0.55 * k));
    });
  }
  for (const px of [100, 190, 300, 410, 500]) { const sx = px - cam; if (sx > -20 && sx < R.Vw + 20) { glow(G16, sx + 0.5, gy - 21.5, 9, tint(1, 0.8, 0.45, 0.5)); glow(G32, sx, gy - 4, 14, tint(1, 0.75, 0.4, 0.12)); } }
}
function drawSnow(dt, cam) {
  const D = SPR.dot;
  for (const f of SNOW) {
    f.y += (10 + f.z * 16) * dt; f.x += (8 * (0.5 + f.z) + Math.sin(G.vt * 0.8 + f.z * 9) * 6) * dt;
    if (f.y > R.Vh) { f.y -= R.Vh + 4; f.x = Math.random() * (R.Vw + 40); }
    const sx = ((f.x - cam * (0.6 + f.z * 0.5)) % (R.Vw + 40) + R.Vw + 40) % (R.Vw + 40) - 20, sy = f.y;
    const big = f.z > 0.75, a = 0.5 + f.z * 0.5;
    quad(Math.round(sx), Math.round(sy), big ? 2 : 1, big ? 2 : 1, D.x, D.y, 1, 1, tint(0.95, 0.97, 1, a));
  }
}
// your workshop under attack while you are looking elsewhere: a blinking arrow at the screen edge
function drawAlerts(cam) {
  const s0 = G.side[0]; if (!s0 || G.t - (s0.hitAt || -9) > 1.6) return;
  if (FIELD.youFront - cam > 6 || ((G.vt * 4) | 0) % 2) return;
  const y = LAY.gy - 34, c = C.red, x = 3;
  for (let i = 0; i < 6; i++) rect(x + i, y - i, 2, i * 2 + 1, C.ink);
  for (let i = 0; i < 5; i++) rect(x + 1 + i, y - i + 1, 1, i * 2 - 1 > 0 ? i * 2 - 1 : 1, c);
  rect(x + 7, y - 2, 6, 5, C.ink); rect(x + 7, y - 1, 5, 3, c);
  drawText('HELP', x + 20, y - 10, tint(1, 0.6, 0.6));
}
function drawMinimap(cam) {
  const w = LAY.mapW, x0 = Math.round((R.Vw - w) / 2), y0 = LAY.mapY, h = 8;
  rect(x0 - 2, y0 - 2, w + 4, h + 4, tint(0.05, 0.04, 0.16, 0.75));
  rect(x0 - 1, y0 + h - 2, w + 2, 2, tint(0.6, 0.7, 0.9, 0.35));
  const mx = x => x0 + Math.round(x / FIELD.W * (w - 1));
  rect(x0 - 1, y0, 3, h, C.red); rect(x0 + w - 2, y0, 3, h, C.ice2);
  for (const u of G.units) { if (u.state === 'die' || u.state === 'drop') continue; if (u.type === 'santa') { rect(mx(u.x) - 1, y0 + 1, 3, 4, C.red); continue; } rect(mx(u.x), y0 + 1 + (u.team ? 3 : 1) + (u.type === 'reindeer' ? 1 : 0), 1, 2, u.team ? C.cyan : C.gold); }
  // the view, as brackets
  const a = mx(clamp(cam, 0, FIELD.W)), b = mx(clamp(cam + R.Vw, 0, FIELD.W)), wc = tint(1, 1, 1, 0.8);
  rect(a, y0 - 2, 1, h + 4, wc); rect(b, y0 - 2, 1, h + 4, wc); rect(a, y0 - 2, 2, 1, wc); rect(b - 1, y0 - 2, 2, 1, wc); rect(a, y0 + h + 1, 2, 1, wc); rect(b - 1, y0 + h + 1, 2, 1, wc);
}
