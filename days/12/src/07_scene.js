// =====================================================================================
//  Layout and drawing. Two scenes in game pixels: landscape (the giant cookie on the left, the
//  bakery on the right, 250x170, the upgrade cards beside it) and portrait (the counter in the
//  sky, the bakery across the middle, the giant cookie in front, 150x240, the cards below). resize() picks the orientation and the biggest whole-number pixels that
//  fit; layout() places everything, and the HTML counter, cards and results card over it.
//  Extra screen just shows more sky and snow.
// =====================================================================================
const SCN = { land: [250, 170], port: [150, 240] };
const LAY = { portrait: false, ox: 0, oy: 0, hor: 100, gy: 108, vx: 178, cookie: [60, 108], pile: [0, 0], moon: [0, 0], lamps: [], snowmen: [], hud: null, gold: null, res: null, safe: null, ui: null, scene: null };
const COOKIE_HIT = 47, GOLD_HIT = 17;
// the HTML around the scene, in CSS pixels: the cards beside it (landscape) or under it (portrait, two rows)
function uiSize(cw, ch, portrait) { return portrait ? { w: cw, h: clamp(ch * 0.27, 180, 236) } : { w: clamp(cw * 0.3, 220, 340), h: ch }; }
// where snowman bakers stand (feet), in the order they come out: the snow in front of the shop (landscape), beside the cookie (portrait)
const SNOWMEN = { land: [[200, 146], [221, 136], [239, 150], [189, 160], [211, 163], [231, 166]], port: [[137, 160], [13, 178], [140, 196], [14, 208], [136, 232], [15, 236]] };
function pickLayout(cw, ch, dpr, ins) {
  const force = DEV ? PARAMS.get('side') : null;
  const portrait = force ? force === 'port' : ch > cw * 1.05;
  const u = uiSize(cw, ch, portrait), [SW, SH] = portrait ? SCN.port : SCN.land;
  const aw = (cw - ins.l - ins.r - (portrait ? 0 : u.w)) * dpr, ah = (ch - ins.t - ins.b - (portrait ? u.h : 0)) * dpr;
  return { portrait, dps: Math.max(1, Math.floor(Math.min(aw / SW, ah / SH))) };
}
function layout() {
  const P = LAY.portrait, [SW, SH] = P ? SCN.port : SCN.land, ins = R.ins || { t: 0, r: 0, b: 0, l: 0 };
  const cw = window.innerWidth, ch = window.innerHeight, u = LAY.ui = uiSize(cw, ch, P);
  const l = ins.l / R.px, t = ins.t / R.px, r = (ins.r + (P ? 0 : u.w)) / R.px, b = (ins.b + (P ? u.h : 0)) / R.px;
  const ox = LAY.ox = Math.floor(l + (R.Vw - l - r - SW) / 2), oy = LAY.oy = Math.floor(t + (R.Vh - t - b - SH) / 2);
  LAY.safe = { l: ins.l / R.px, t, r: R.Vw - ins.r / R.px, b: R.Vh - ins.b / R.px };
  LAY.scene = { x: l, y: t, w: R.Vw - l - r, h: R.Vh - t - b };
  if (!P) {
    LAY.hor = oy + 100; LAY.gy = oy + 108; LAY.vx = ox + 184; LAY.cookie = [ox + 58, oy + 110];
    LAY.pile = [ox + 121, oy + 141]; LAY.moon = [ox + 234, oy + 17]; LAY.lamps = [LAY.vx + 62];
    LAY.sky = { y0: oy + 6, y1: oy + 34 };
    LAY.hud = { x: ox + 3, y: oy + 3, w: 116, h: 52 };
    LAY.gold = { x: ox + 118, y: oy + 22, w: 122, h: 52 };
  } else {
    LAY.hor = oy + 118; LAY.gy = oy + 125; LAY.vx = ox + 75; LAY.cookie = [ox + 75, oy + 186];
    LAY.pile = [ox + 17, oy + 148]; LAY.moon = [ox + 22, oy + 58]; LAY.lamps = [LAY.vx + 64];
    LAY.sky = { y0: oy + 50, y1: oy + 72 };
    LAY.hud = { x: ox + 2, y: oy + 2, w: 146, h: 42 };
    LAY.gold = { x: ox + 14, y: oy + 54, w: 122, h: 48 };
  }
  LAY.snowmen = SNOWMEN[P ? 'port' : 'land'].map(([x, y]) => [ox + x, oy + y]);
  placeHtml();
}
// the bakery's buildings: [name, x offset from the village centre]
const BUILDINGS = [['factory', 0], ['oven', -42], ['hut', 0], ['shop', 42]];   // drawn in this order
const bx = dx => LAY.vx + dx;
// light strings across the village, lit one by one as the delivery fills (LIGHTS): [x0, y0, x1, y1, sag] from the village centre and ground
const STRINGS = [[-58, -24, -24, -27, 5], [24, -27, 60, -24, 5], [-23, -27, 23, -27, 4], [-64, -44, 64, -44, 9]];
// what holds each string up: it hangs once that is built (lit or not)
const STRING_ON = ['oven', 'shop', 'hut', 'hut2'];
let STRING_BULBS = [];
function buildStrings() {
  const tall = G.built && G.built.hut2 != null;
  STRING_BULBS = STRINGS.map(([x0, y0, x1, y1, sag], si) => {
    if (tall && si === 2) { y0 = y1 = -47; }
    if (tall && si === 3) { y0 = -40; y1 = -42; sag = 12; }
    const n = Math.max(5, Math.round(Math.abs(x1 - x0) / 5)), pts = [], wire = [];
    for (let k = 0; k <= 40; k++) { const u = k / 40; wire.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + sag * Math.sin(u * PI)]); }
    for (let j = 0; j < n; j++) { const q = wire[Math.round((j + 0.5) / n * 40)]; pts.push({ x: Math.round(q[0]), y: Math.round(q[1]) + 1, c: (j + si * 2) % 5 }); }
    return { wire, pts };
  });
}
const MINI = ['#ff5a50', '#ffd04a', '#5ae07a', '#5aa8ff', '#ff7ad8'].map(h => ({ c: col(h), off: shade(col(h), 0.32), dim: shade(col(h), 0.78), rgb: rgbOf(h) }));
// the cookie pile: a mound that grows with every cookie ever baked; extra mounds appear in the payoff
const PILE = [];
function buildPile() {
  PILE.length = 0;
  const rows = [7, 6, 5, 4, 3, 2, 1];
  rows.forEach((n, r) => { for (let i = 0; i < n; i++) PILE.push({ x: Math.round((i - (n - 1) / 2) * 5.2 + (hash2(i, r, 2) - 0.5) * 2), y: -r * 3.6 - (hash2(r, i, 3) * 1.2), k: Math.floor(hash2(i, r, 5) * 3), m: 0 }); });
  // two more mounds for the payoff: in front of the shop and by the lamp
  for (const [mx, m] of [[1, 1], [2, 2]]) rows.slice(1).forEach((n, r) => { for (let i = 0; i < n; i++) PILE.push({ x: Math.round((i - (n - 1) / 2) * 5.2 + (hash2(i, r, 7 + m) - 0.5) * 2), y: -r * 3.6, k: Math.floor(hash2(i, r, 9 + m) * 3), m }); });
}
const PILE_MAIN = 28;
const pileWant = () => Math.round(PILE_MAIN * Math.pow(sat(Math.log10(E.baked + 1) / Math.log10(GOAL)), 1.6));
function pileAt(m) { const [px, py] = LAY.pile; return m === 0 ? [px, py] : m === 1 ? [bx(LAY.portrait ? 44 : 44), LAY.gy + 6] : [bx(LAY.portrait ? 0 : -22), LAY.gy + 9]; }
// the giant cookie and the golden one under a point
function overCookie(gx, gy) { const [cx, cy] = LAY.cookie; return Math.hypot(gx - cx, gy - cy) <= COOKIE_HIT; }
function overGold(gx, gy) { const g = G.gold; return !!g && !g.caught && Math.hypot(gx - g.x, gy - g.y) <= GOLD_HIT; }

// the HUD, the cards and the results card are HTML, placed over the scene in CSS pixels
function placeHtml() {
  const P = LAY.portrait, ins = R.ins || { t: 0, r: 0, b: 0, l: 0 }, cw = window.innerWidth, ch = window.innerHeight, u = LAY.ui;
  document.body.classList.toggle('port', P);
  const h = LAY.hud, hud = $('hud'), [x0, y0] = toCss(h.x, h.y), w = h.w * R.px, ht = h.h * R.px;
  Object.assign(hud.style, { left: x0 + 'px', top: y0 + 'px', width: w + 'px', height: ht + 'px' });
  hud.style.setProperty('--cv', Math.round(clamp(ht * (P ? 0.42 : 0.34), 22, 52)) + 'px');
  hud.style.setProperty('--cl', Math.round(clamp(ht * 0.16, 12, 19)) + 'px');
  // the cards: under the scene in two rows (3 + 2), or beside it: one column of wide cards when they get at least
  // 104 px of height each, else two columns of compact ones (a phone held sideways)
  const cards = $('cards'), n = UPS.length, W = cw - ins.l - ins.r, H = ch - ins.t - ins.b;
  if (P) Object.assign(cards.style, { left: ins.l + 'px', top: (ch - ins.b - u.h) + 'px', width: W + 'px', height: u.h + 'px' });
  else Object.assign(cards.style, { left: (cw - ins.r - u.w) + 'px', top: ins.t + 'px', width: u.w + 'px', height: H + 'px' });
  const colH = (H - 16 - 8 * (n - 1)) / n, mode = P ? 'g6' : colH >= 104 ? 'col' : 'g2';
  LAY.compact = mode !== 'col'; HUD.cache = {};
  cards.classList.toggle('grid', mode !== 'col'); cards.classList.toggle('g6', mode === 'g6'); cards.classList.toggle('g2', mode === 'g2');
  let k;
  if (mode === 'g6') { const cwid = ((W - 16 - 40) / 6) * 2 + 8, rh = (u.h - 14 - 8) / 2; k = Math.min(cwid / 118, rh / 92); }
  else if (mode === 'g2') { const cwid = (u.w - 24) / 2, rh = (H - 32) / 3; k = Math.min(cwid / 118, rh / 92); }
  else k = Math.min(u.w / 280, colH / 118);
  k = clamp(k, 0.8, mode === 'col' ? 1.35 : 1.3);
  cards.style.setProperty('--k', k.toFixed(3));
  // results: where the cards were (landscape), or from the cookie down (portrait), so the lit bakery stays in view
  const res = $('res'); let rr;
  if (P) { const top = toCss(0, LAY.cookie[1] - 34)[1]; rr = { x: ins.l, y: top, w: cw - ins.l - ins.r, h: ch - ins.b - top }; }
  else rr = { x: cw - ins.r - u.w, y: ins.t, w: u.w, h: ch - ins.t - ins.b };
  Object.assign(res.style, { left: rr.x + 'px', top: rr.y + 'px', width: rr.w + 'px', height: rr.h + 'px' });
  const q = Math.min(rr.w / 340, rr.h / 360);
  res.style.setProperty('--rh', Math.round(clamp(34 * q, 26, 50)) + 'px'); res.style.setProperty('--rt', Math.round(clamp(17 * q, 14, 22)) + 'px');
  res.style.setProperty('--rs', Math.round(clamp(14 * q, 12, 17)) + 'px'); res.style.setProperty('--rb', Math.round(clamp(25 * q, 19, 30)) + 'px');
}

// ---- drawing, back to front
const WARM = [1, 0.78, 0.45];
function drawScene() {
  const t = G.t;
  const snowLights = [];
  const [cx, cy] = LAY.cookie;
  if (E.frenzy > 0) snowLights.push([cx, cy, 60, [1, 0.85, 0.4], 0.5]);
  if (G.gold) snowLights.push([G.gold.x, G.gold.y, 26, [1, 0.88, 0.45], 0.7]);
  drawSnow(0, snowLights);
  drawBakery(t);
  drawStrings(t);
  drawExpress(t);
  drawPile(t);
  drawElves(t, false);
  drawSnowmen(t);
  drawCookie(t);
  drawElves(t, true);
  drawGold(t);
  drawSleigh(t);
  drawParts();
  drawSnow(1, snowLights);
  drawPops();
}
// a building pops up when it is built: squashes up from the snow with a bounce
function bldScale(name) {
  const at = G.built[name]; if (at == null) return null;
  const a = G.t - at; if (a >= 0.6) return [1, 1];
  if (a < 0) return null;
  const u = a / 0.6, s = u < 0.45 ? easeOut(u / 0.45) * 1.12 : 1 + 0.12 * Math.cos((u - 0.45) / 0.55 * PI * 1.5) * (1 - (u - 0.45) / 0.55);
  return [1 + (1 - s) * 0.3, s];
}
function drawBakery(t) {
  const gy = LAY.gy, lit = G.litK * (0.9 + 0.06 * Math.sin(t * 2.3) + 0.04 * Math.sin(t * 7.1));
  for (const [name0, dx] of BUILDINGS) {
    const name = name0 === 'hut' && G.built.hut2 != null && G.t >= G.built.hut2 ? 'hut2' : name0;
    const sc = bldScale(name); if (!sc) continue;
    const B = SPR.bld[name], x = bx(dx);
    if (sc[0] !== 1 || sc[1] !== 1) { sprXY(B.s, x, gy, sc[0], sc[1], B.s.ax, B.s.ay); sprXY(B.lit, x, gy, sc[0], sc[1], B.lit.ax, B.lit.ay, scaleA(WHITE, lit), FX_EMIT); continue; }
    spr(B.s, x, gy);
    const fl = name === 'oven' ? 0.8 + 0.2 * Math.sin(t * 13) * Math.sin(t * 5.3) : lit;
    spr(B.lit, x, gy, scaleA(WHITE, sat(fl)), FX_EMIT);
    if (name === 'oven') glow(x - 1, gy - 9, 12 + 2 * Math.sin(t * 9), scaleA(tint(1, 0.55, 0.2), 0.35 + 0.1 * Math.sin(t * 11)));
    if (G.payGlow > 0.02) glow(x, gy - B.H * 0.45, B.W * 0.55, scaleA(tint(1, 0.75, 0.4), 0.16 * G.payGlow));
  }
  // candy-cane lamps, once the bakery has a second floor
  if (G.built.hut2 != null && G.t >= G.built.hut2) for (const lx of LAY.lamps) {
    const B = SPR.bld.lamp; spr(B.s, lx, gy + 2); spr(B.lit, lx, gy + 2, WHITE, FX_EMIT); glow(lx + 4, gy - 25, 10, scaleA(tint(1, 0.8, 0.45), 0.4));
  }
}
// chimney tops of everything built (for smoke and flying cookies), in framebuffer pixels
function chimneys() {
  const out = [];
  for (const [name0, dx] of BUILDINGS) {
    const name = name0 === 'hut' && G.built.hut2 != null ? 'hut2' : name0;
    if (G.built[name] == null || G.t < G.built[name] + 0.4) continue;
    for (const [x, y] of SPR.bld[name].chim) out.push([bx(dx) + x, LAY.gy + y]);
  }
  return out;
}
function drawStrings(t) {
  const D = SPR.dot, gy = LAY.gy;
  STRING_BULBS.forEach((st, si) => {
    const hold = G.built[STRING_ON[si]]; if (hold == null || t < hold + 0.5) return;
    const on = G.strOn[si] == null ? null : Math.max(G.strOn[si], hold + 0.5);
    for (let k = 0; k < st.wire.length; k += 1) { const [x, y] = st.wire[k]; quad(Math.round(bx(x)), Math.round(gy + y), 1, 1, D.x, D.y, 1, 1, C.ink2); }
    st.pts.forEach((b, j) => {
      const x = bx(b.x), y = gy + b.y, m = MINI[b.c], at = on != null ? on + j * 0.05 : null;
      if (at == null || t < at) { quad(x, y, 2, 2, D.x, D.y, 1, 1, m.off); return; }
      const age = t - at, tw = 0.75 + 0.25 * Math.sin(t * (G.party ? 6 : 2.3) + j * 1.7 + si);
      const chase = G.party ? 0.5 + 0.5 * Math.sin(t * 8 - j * 0.9) : 1;
      quad(x, y, 2, 2, D.x, D.y, 1, 1, age < 0.2 || chase > 0.6 ? m.c : m.dim, FX_EMIT);
      quad(x, y, 1, 1, D.x, D.y, 1, 1, WHITE, FX_EMIT);
      glow(x + 1, y + 1, age < 0.2 ? 9 : 5, scaleA(m.c, (age < 0.2 ? 0.6 : 0.32) * tw * chase));
    });
  });
}
function drawPile(t) {
  const n = Math.min(PILE_MAIN, G.pileN);
  for (let i = 0; i < PILE.length; i++) {
    const c = PILE[i]; if (c.m === 0 ? i >= n : (G.pileExtra == null || t < G.pileExtra + (i - PILE_MAIN) * 0.04)) continue;
    const [px, py] = pileAt(c.m);
    spr(SPR.mini[c.k], px + c.x, py + c.y);
  }
  if (n > 0) { const top = PILE[n - 1], [px, py] = pileAt(0); if ((t * 0.7) % 2.4 < 0.25) spr(SPR.sparkle, px + top.x, py + top.y - 4, scaleA(WHITE, 0.7), FX_ADD); }
}
// the elves' path: from the bakery door down to the pile
const elfDoor = () => bx(0) + (G.built.hut2 != null ? SPR.bld.hut2.door[0] : SPR.bld.hut.door[0]);
const elfPileX = () => LAY.pile[0] + (elfDoor() > LAY.pile[0] ? 21 : -21);
function elfY(x) { const d = elfDoor(), p = elfPileX(), u = sat((x - d) / (p - d || 1)); return Math.round(lerp(LAY.gy + 4, LAY.pile[1] + 1, u)); }
// the elves: walking between the bakery door and the pile, carrying trays there, coming back for more; front: those nearer than the cookie
function drawElves(t, front) {
  const gy = LAY.gy;
  for (const e of G.elves) {
    if ((e.lane > 1) !== front) continue;
    let s;
    if (e.pose === 'cheer') s = SPR.elf.cheer; else if (e.pose === 'wave') s = SPR.elf['wave' + ((t * 4) | 0) % 2]; else s = SPR.elf[(e.carry ? 'carry' : 'walk') + (e.frame & 3)];
    const hop = e.hop > 0 ? Math.round(Math.sin(e.hop / 0.4 * PI) * 6) : 0;
    const fy = elfY(e.x) + e.lane * 2, y = fy - hop;
    const sh = SPR.dot; quad(Math.round(e.x) - 4, Math.round(fy), 9, 1, sh.x, sh.y, 1, 1, col('#0a1030', 0.35));
    spr(s, e.x, y, WHITE, 0, e.dir < 0);
  }
}
// the giant cookie: a soft shadow on the snow, a gentle bob, squash and stretch on every click, a glow in a frenzy
function drawCookie(t) {
  const [cx, cy0] = LAY.cookie, K = G.ck, bob = Math.round(Math.sin(t * 1.7) * 1.5);
  const cy = cy0 + bob, sq = K.q, base = K.s;
  const sx = base * (1 + sq * 0.75), sy = base * (1 - sq);
  // shadow: wider when the cookie squashes down
  const sh = SPR.glow32, sw = Math.round(84 * sx), shy = cy0 + 49;
  quad(Math.round(cx - sw / 2), shy - 5, sw, 10, sh.x, sh.y, sh.w, sh.h, col('#0a0c24', 0.55));
  if (E.frenzy > 0) { const p = 0.75 + 0.25 * Math.sin(t * 9); glow(cx, cy, 84, scaleA(tint(1, 0.8, 0.3), 0.75 * p)); glow(cx, cy, 62, scaleA(tint(1, 0.92, 0.6), 0.5 * p)); }
  else glow(cx, cy, 60, scaleA(tint(1, 0.72, 0.42), 0.09 + 0.03 * Math.sin(t * 1.3)));
  if (K.hover > 0.01) glow(cx, cy, 52, scaleA(tint(1, 0.9, 0.7), 0.12 * K.hover));
  const s = SPR.cookie;
  // the squash pivots a little below the middle so it feels planted
  sprXY(s, cx, cy + 10, sx, sy, s.ax, s.ay + 10, WHITE, K.flash > 0 ? FX(K.flash * 0.35) : 0);
  // a glint that sweeps across the icing now and then
  const g = (t * 0.45) % 3.2; if (g < 0.5) { const a = -0.9 + g / 0.5 * 1.8; spr(SPR.twinkle, cx + Math.round(a * 30), cy - Math.round(26 - Math.abs(a) * 8), scaleA(WHITE, Math.sin(g / 0.5 * PI) * 0.8), FX_ADD); }
  if (E.frenzy > 0) for (let k = 0; k < 8; k++) { const a = t * 1.6 + k * TAU / 8, r = 52 + 3 * Math.sin(t * 5 + k); spr(k % 2 ? SPR.sparkle : SPR.twinkle, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.92, scaleA(tint(1, 0.9, 0.5), 0.6 + 0.4 * Math.sin(t * 7 + k)), FX_ADD); }
  if (K.ring >= 0) { const u = K.ring / 0.3; sprS(SPR.ring, cx, cy, 2.6 + u * 1.2, scaleA(E.frenzy > 0 ? tint(1, 0.85, 0.4) : tint(1, 0.9, 0.75), (1 - u) * 0.35), FX_ADD); }
}
// the golden cookie: floats and pulses, sparkles, blinks out at the end of its life
function drawGold(t) {
  const g = G.gold; if (!g) return;
  const age = t - g.t0, left = g.life - age;
  if (!g.caught && left < 2.5 && Math.floor(t * 8) % 2 === 0) return;
  const inS = easeOut(age / 0.35), s = (g.caught ? 1 + (t - g.ct) * 3 : inS * (1 + 0.07 * Math.sin(t * 5))), y = g.y + Math.round(Math.sin(t * 2.2) * 2);
  const a = g.caught ? sat(1 - (t - g.ct) / 0.25) : 1;
  glow(g.x, y, 22 + 3 * Math.sin(t * 4), scaleA(tint(1, 0.85, 0.35), 0.45 * a));
  glow(g.x, y, 12, scaleA(tint(1, 0.95, 0.7), 0.5 * a));
  sprS(SPR.gold, g.x, y, s, scaleA(WHITE, a), FX_EMIT);
  if (!g.caught) for (let k = 0; k < 3; k++) { const ph = (t * 0.9 + k / 3) % 1, an = k * 2.1 + t * 0.8; spr(SPR.sparkle, g.x + Math.cos(an) * 15, y + Math.sin(an) * 13, scaleA(WHITE, Math.sin(ph * PI) * 0.85), FX_ADD); }
}
// Santa's sleigh in the payoff: four reindeer in pairs ahead of the sleigh, galloping, a sparkle trail
function drawSleigh(t) {
  const S = G.sleigh; if (!S) return;
  const dir = S.dir, f = ((t * 9) | 0) % 2;
  const sx = Math.round(S.x), sy = Math.round(S.y);
  const lead = (i, pair) => [sx + dir * (30 + pair * 20) + (i ? -dir * 3 : 0), sy - 8 + (i ? 2 : 0) + Math.round(Math.sin(t * 9 + pair + i) * 1)];
  // reins
  const D = SPR.dot;
  for (const pair of [0, 1]) { const [rx, ry] = lead(0, pair); for (let k = 0; k <= 10; k++) { const u = k / 10; quad(Math.round(sx + dir * 12 + (rx - dir * 2 - sx - dir * 12) * u), Math.round(sy - 12 + (ry - 7 - sy + 12) * u + Math.sin(u * PI) * 2), 1, 1, D.x, D.y, 1, 1, C.goldD); } }
  for (const pair of [1, 0]) for (const i of [1, 0]) { const [rx, ry] = lead(i, pair); spr(SPR.deer[(f + pair + i) % 2], rx, ry, i ? shade(WHITE, 0.82) : WHITE, 0, dir < 0); }
  spr(S.wave ? SPR.sleighWave : SPR.sleigh, sx, sy, WHITE, 0, dir < 0);
}

// snowman bakers: they pop up out of the snow, bob, and now and then toss a fresh cookie onto the pile
function drawSnowmen(t) {
  const list = G.snowmen.map(m => ({ m, p: LAY.snowmen[m.slot] })).filter(o => o.p).sort((a, b) => a.p[1] - b.p[1]);
  for (const { m, p: [x, y] } of list) {
    const a = G.t - m.t0; if (a < 0) continue;
    const sh = SPR.dot; quad(x - 6, y, 13, 1, sh.x, sh.y, 1, 1, col('#0a1030', 0.35));
    const s = SPR.snowman[m.toss > 0 ? 1 : 0], flip = x < LAY.cookie[0];
    if (a < 0.6) { const u = a / 0.6, k = u < 0.5 ? easeOut(u / 0.5) * 1.15 : 1 + 0.15 * Math.cos((u - 0.5) / 0.5 * PI * 1.5) * (1 - (u - 0.5) / 0.5); sprXY(s, x, y, 1 + (1 - k) * 0.3, k, s.ax, s.ay); continue; }
    spr(s, x, y - (m.toss > 0 ? 1 : 0), WHITE, 0, flip);
  }
}
// the Reindeer Express: reindeer leap off the bakery's roof with a sack of cookies and fly off over the hills, nose aglow
function drawExpress(t) {
  for (const f of G.express) {
    const [x, y] = expressAt(f), dir = f.dir, fr = ((t * 9 + f.ph) | 0) % 2, X = Math.round(x), Y = Math.round(y);
    spr(SPR.deer[fr], X, Y, WHITE, 0, dir < 0);
    spr(SPR.sack, X - dir * 3, Y - 10);
    const D = SPR.dot, nx = X + dir * 11 - (dir < 0 ? 1 : 0), ny = Y - 11;
    quad(nx, ny, 1, 1, D.x, D.y, 1, 1, C.red, FX_EMIT);
    glow(nx + 0.5, ny + 0.5, 4, scaleA(tint(1, 0.3, 0.25), 0.55 + 0.25 * Math.sin(t * 9 + f.ph)));
  }
}
function expressAt(f) {
  const u = sat(f.a / f.T), e = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
  return [bez(f.p0[0], f.p1[0], f.p2[0], f.p3[0], e), bez(f.p0[1], f.p1[1], f.p2[1], f.p3[1], e)];
}
