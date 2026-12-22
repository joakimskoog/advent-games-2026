// =====================================================================================
//  Drawing the stall. The camera never moves: the core (counter, floor, stations) is placed by resize() and the
//  market fills the rest of the screen. Back to front: the old town houses and the moon, the Christmas tree and its
//  lights, the string lights, the huts, people passing, the line waiting, the customers (their hearts and their order
//  bubbles), the counter, the stall's posts, the elf, the racks, the table and the gift on it, the bin, the queue's
//  numbered badges, the fold bar, particles and pops, the snow (outside only), the valance with its bulbs.
//  The light: the hour's ambient (a last blue of dusk at four, deep night by eight) and the pools: the lamp over the
//  table, two lamps at the counter, the tree, the huts' counters, the bulbs, and flashes for good moments.
// =====================================================================================
const VIEW = { flashes: [], taps: [], walkers: [], cust: {}, bellT: 0, hover: null, binLumps: 0, glowT: 0 };
const sx = x => Math.round(x - CAM.x), sy = y => Math.round(y - CAM.y);
const nightK = () => sat(((S.H ? S.H.h : 16) - 16 + (S.H ? S.t / S.H.len : 0)) / 4);
function camPlace() { CAM.x = -R.coreX; CAM.y = -R.coreY; }

// ---- where things are (stall px): the targets you tap
function rackRowY(i) { return ROW0 + i * ROW_H; }
function targetBox(k, v) {
  if (k === 'toy') return [COLS.toys[0], rackRowY(v), 34, ROW_H];
  if (k === 'paper') return [COLS.paper[0], rackRowY(v), 34, ROW_H];
  if (k === 'ribbon') return [COLS.ribbon[0], rackRowY(v), 34, ROW_H];
  if (k === 'bin') return [COLS.bin[0], ROW0, 34, 3 * ROW_H];
  if (k === 'give') return [SLOT_X[v] - 22, COUNTER_Y - 34, 44, 34];
  return [COLS.table[0], ROW0, 36, 3 * ROW_H];
}
const KIND_OF = { toys: 'toy', paper: 'paper', ribbon: 'ribbon' };
// what a tap at (wx, wy) in stall px means: generous, so a thumb can't miss
// The racks' tap zones are bigger than they look: the top row reaches up into the floor, the bottom row down past the
// stall's edge, and empty (locked) rows belong to the last stocked one, so a thumb a little off still gets something.
function hitAt(wx, wy) {
  if (wx < -14 || wx > CW + 14 || wy > CH + 44) return null;
  if (wy < COUNTER_Y + 8) {
    if (wy < -10) return null;
    const i = clamp(Math.floor(wx / (CW / 3)), 0, 2);
    return { k: 'give', v: i };
  }
  if (wy < ROW0 - 16) return null;
  const x = clamp(wx, 0, CW - 1);
  for (const c in COLS) if (x >= COLS[c][0] - 1 && x <= COLS[c][1]) {
    if (c === 'bin') return { k: 'bin' };
    if (c === 'table') return { k: 'table' };
    const k = KIND_OF[c], list = avail(S, k), row = clamp(Math.floor((wy - ROW0) / ROW_H), 0, list.length - 1);
    return { k, v: list[row], row };
  }
  return null;
}

// ---- lights for this frame (view px)
function sceneLights(t) {
  const L = [], add = (x, y, r, k, c) => { if (k > 0.01) L.push([x - CAM.x, y - CAM.y, r, k, c[0], c[1], c[2]]); };
  const fl = 1 + 0.03 * Math.sin(t * 9) + 0.02 * Math.sin(t * 5.3 + 1), n = nightK();
  add(TABLE_X, ROW0 - 22, 100 * fl, 0.72, [1, 0.8, 0.56]);
  add(18, COUNTER_Y - 10, 66, 0.42 + 0.12 * n, [1, 0.82, 0.6]);
  add(CW - 18, COUNTER_Y - 10, 66, 0.42 + 0.12 * n, [1, 0.82, 0.6]);
  add(TABLE_X, 14, 78, 0.26 + 0.14 * n, [1, 0.86, 0.6]);
  add(-46, HORIZON + 4, 56, 0.55, [1, 0.72, 0.42]); add(CW + 46, HORIZON + 4, 56, 0.55, [1, 0.72, 0.42]);
  for (const [k, c] of [[0.18, [1, 0.45, 0.4]], [0.5, [0.5, 1, 0.55]], [0.82, [0.5, 0.65, 1]]]) L.push([R.Vw * k, 14, 46, 0.3, c[0], c[1], c[2]]);
  for (const q of VIEW.flashes) add(q.x, q.y, q.r, q.k * sat(q.life / q.max), q.c);
  return L.slice(0, NLIGHT);
}

// ---- the square behind the stall
const HOUSE_SEQ = [3, 0, 5, 2, 6, 1, 4, 0, 2, 5, 3, 6, 1];
function drawMarket(t) {
  const n = nightK(), dim = tint(0.62 - 0.1 * n, 0.64 - 0.1 * n, 0.82 - 0.08 * n);
  spr(SPR.moon, sx(CW - 26), sy(-110 + 6 * n), tint(1, 1, 0.95), FX_EMIT);
  // the houses round the square: a row, repeating, wide enough for any screen
  let x = -30 - 6 * 30;
  for (let i = 0; x < CAM.x + R.Vw + 40; i++) {
    const v = HOUSE_SEQ[((i % HOUSE_SEQ.length) + HOUSE_SEQ.length) % HOUSE_SEQ.length], s = SPR.house[v];
    if (x + s.w > CAM.x - 4) { spr(s, sx(x), sy(HORIZON + 2), dim); spr(SPR.houseLit[v], sx(x), sy(HORIZON + 2), tint(1, 0.95, 0.85, 0.9), FX_EMIT); }
    x += s.w - 1;
  }
  // the tree, its twinkling lights and its star
  const tx = 60, ty = HORIZON + 10;
  spr(SPR.tree, sx(tx), sy(ty), tint(0.78, 0.82, 0.9));
  const LC = [C.red, C.gold, C.blueL, C.greenL];
  for (const l of SPR.treeLights) {
    const k = 0.55 + 0.45 * Math.sin(t * 2.2 + l.ph);
    rect(sx(tx + l.x), sy(ty + l.y), 1, 1, scaleA(LC[l.c], 0.6 + 0.4 * k), FX_EMIT);
    if (k > 0.75) glow(sx(tx + l.x) + 0.5, sy(ty + l.y) + 0.5, 2.5, scaleA(LC[l.c], 0.35));
  }
  spr(SPR.star, sx(tx), sy(ty - 92), WHITE, FX_EMIT); glow(sx(tx), sy(ty - 92), 9 + Math.sin(t * 3), tint(1, 0.85, 0.4, 0.5));
  // string lights across the square, between the huts
  for (let k = -3; k <= 3; k++) {
    const x0 = TABLE_X + k * 70 - 35, x1 = x0 + 70, y0 = 22, sag = 9;
    if (x1 < CAM.x - 10 || x0 > CAM.x + R.Vw + 10) continue;
    for (let i = 0; i <= 35; i++) {
      const u = i / 35, xx = lerp(x0, x1, u), yy = y0 + sag * 4 * u * (1 - u);
      rect(sx(xx), sy(yy), 2, 1, tint(0.12, 0.1, 0.16, 0.8));
      if (i % 5 === 2) { const c = LC[(i / 5 + k + 8) % 4 | 0], on = 0.6 + 0.4 * Math.sin(t * 1.6 + i + k * 2); rect(sx(xx), sy(yy + 1), 2, 2, scaleA(c, on), FX_EMIT); glow(sx(xx) + 1, sy(yy + 2), 3, scaleA(c, 0.3 * on)); }
    }
  }
  // the huts, their lit counters
  for (const [hx, v] of [[-150, 1], [-96, 2], [-42, 0], [CW + 42, 1], [CW + 96, 0], [CW + 150, 2]]) {
    if (hx + 24 < CAM.x || hx - 24 > CAM.x + R.Vw) continue;
    spr(SPR.hut[v], sx(hx), sy(HORIZON + 14), dim); spr(SPR.hutLit[v], sx(hx), sy(HORIZON + 14), WHITE, FX_EMIT);
  }
  // Santa's sleigh: flying in over the roofs when the square goes quiet, and off into the sky at closing time
  const F = VIEW.sleigh;
  if (F) {
    const u = (G.t - F.t0) / F.dur;
    if (u >= 1) VIEW.sleigh = null;
    else {
      const left = CAM.x - 40, right = CAM.x + R.Vw + 40, top = F.up ? Math.max(-R.coreY + 22, HORIZON - 90) : HORIZON - 34, low = HORIZON - 4;
      const x = F.up ? lerp(left, right, u) : lerp(right, left, u), y = F.up ? lerp(low, top, easeOut(u)) : lerp(top, low, easeIn(u));
      const yy = y + Math.sin(u * 18) * 1.5;
      spr(SPR.sleigh, sx(x), sy(yy), tint(0.95, 0.95, 1), FX_EMIT, !F.up);
      glow(sx(x) + (F.up ? 24 : -24), sy(yy) - 5, 5, tint(1, 0.3, 0.25, 0.6));
      if (Math.random() < 0.6) part({ x: x + (F.up ? -26 : 26), y: yy + vr(-3, 5), vy: vr(2, 8), life: vr(0.5, 1), c: Math.random() < 0.5 ? C.goldL : C.white, emit: true });
    }
  }
  // people out on the square
  for (const w of VIEW.walkers) spr(SPR.walker[w.v][Math.abs(Math.floor(w.x / 3)) % 2], sx(w.x), sy(w.y), tint(0.6, 0.62, 0.78), 0, w.dir < 0);
}
function walkersUpdate(dt) {
  const W = VIEW.walkers;
  if (W.length < 5 && Math.random() < dt * 0.5) { const dir = Math.random() < 0.5 ? 1 : -1, span = R.Vw / 2 + 30; W.push({ x: TABLE_X - dir * span, dir, sp: vr(10, 16), y: HORIZON + 8 + Math.floor(vr(0, 8)), v: Math.floor(vr(0, 6)) }); }
  for (const w of W) w.x += w.dir * w.sp * dt;
  VIEW.walkers = W.filter(w => Math.abs(w.x - TABLE_X) < R.Vw / 2 + 40);
  VIEW.walkers.sort((a, b) => a.y - b.y);
}

// ---- customers: where each one stands (sliding in and out), their face, hearts and order
function custX(c, i) {
  const base = SLOT_X[i];
  if (c.st === 'in') return base + c.look.from * 30 * (1 - easeOut(c.t));
  if (c.st === 'out') return base + (c.happy ? -c.look.from : c.look.from) * 34 * easeIn(c.t);
  return base;
}
function custSprite(c) { return c.kind === 'santa' ? SPR.santa : c.kind === 'kid' ? SPR.kid[c.id % SPR.kid.length] : SPR.adult[(c.id * 7 + c.look.coat) % SPR.adult.length]; }
function faceOf(c, V, t) {
  if (c.st === 'out') return c.happy ? 'joy' : 'cross';
  if (V.moodT > 0) return V.mood > 0 ? 'joy' : 'cross';
  const h = hearts(c);
  if ((t + c.id * 1.7) % 3.6 < 0.12) return 'blink';
  return h >= 3 ? 'happy' : h === 2 ? 'calm' : 'worry';
}
function drawCustomers(t) {
  for (let i = 0; i < 3; i++) {
    const c = S.slots[i]; if (!c) continue;
    const V = VIEW.cust[c.id] || (VIEW.cust[c.id] = { moodT: 0, mood: 0, pop: 0 });
    const P = custSprite(c), x = custX(c, i), bob = c.st === 'wait' ? (Math.sin(t * (c.kind === 'kid' ? 5 : 2.2) + c.id) > 0.6 ? 1 : 0) : (Math.sin(c.t * 18) > 0 ? 1 : 0);
    const by = COUNTER_Y + 6 + bob, headY = by - P.s.ay + P.hy;
    ALPHA = c.st === 'in' ? sat(c.t * 1.6) : c.st === 'out' ? sat(1.4 - c.t * 1.4) : 1;
    spr(P.s, sx(x), sy(by));
    spr((c.kind === 'santa' ? SPR.faceSanta : SPR.face)[faceOf(c, V, t)], sx(x), sy(headY));
    ALPHA = 1;
  }
}
// hearts and the order bubble, over everything at the back (so they're never hidden)
function readyGift() {
  if (S.table && done(S.table)) return S.table;
  const c = S.elf && S.elf.carry; return c && c.t === 'gift' && done(c.item) ? c.item : null;
}
function drawOrders(t) {
  const it = readyGift();
  for (let i = 0; i < 3; i++) {
    const c = S.slots[i]; if (!c || c.st === 'out') continue;
    const V = VIEW.cust[c.id] || { pop: 1 }, P = custSprite(c), x = Math.round(custX(c, i)), by = COUNTER_Y + 6, top = by - P.s.ay;
    const a = c.st === 'in' ? sat(c.t * 2 - 0.4) : 1; if (a <= 0) continue;
    ALPHA = a;
    // hearts: patience. They blink when only one is left.
    const h = hearts(c), hy = top - 5, low = h <= 1 && Math.sin(t * 10) > 0;
    for (let k = 0; k < 3; k++) spr(SPR.heart, sx(x - 9 + k * 9), sy(hy), k < h ? (low ? tint(1, 0.7, 0.7) : tint(1, 0.32, 0.4)) : tint(0.24, 0.2, 0.32), FX_EMIT);
    // the bubble: a line for each gift, the toy and the wrapped box with its ribbon; a tick on the ones done
    const n = c.lines.length, bw = 36, bh = n * 16 + 4, bx = clamp(x - bw / 2, -4, CW + 4 - bw), byy = Math.max(-R.coreY + 2, hy - 6 - bh - (V.pop > 0 ? Math.round(V.pop * 3) : 0));
    const ink = C.ink, paper = col('#fffaf0'), sel = VIEW.hover && VIEW.hover.k === 'give' && VIEW.hover.v === i;
    // a finished gift that's for them: the bubble glows gold and the line it's for lights up
    const mine = it && c.lines.findIndex(l => matches(it, l)), forMe = mine != null && mine >= 0, pulse = 0.7 + 0.3 * Math.sin(t * 6);
    if (forMe) { const g = tint(1, 0.62 + 0.25 * pulse, 0.2 + 0.2 * pulse); rect(sx(bx - 1), sy(byy - 3), bw + 2, 2, g, FX_EMIT); rect(sx(bx - 1), sy(byy + bh + 1), bw + 2, 2, g, FX_EMIT); glow(sx(bx + bw / 2), sy(byy + bh / 2), 30, scaleA(col('#ffb040'), 0.35 * pulse)); rect(sx(bx - 3), sy(byy - 1), 2, bh + 2, g, FX_EMIT); rect(sx(bx + bw + 1), sy(byy - 1), 2, bh + 2, g, FX_EMIT); }
    rect(sx(bx + 1), sy(byy), bw - 2, bh, sel ? col('#fff2b8') : paper, FX_EMIT); rect(sx(bx), sy(byy + 1), bw, bh - 2, sel ? col('#fff2b8') : paper, FX_EMIT);
    rect(sx(bx + 1), sy(byy - 1), bw - 2, 1, ink, FX_EMIT); rect(sx(bx + 1), sy(byy + bh), bw - 2, 1, ink, FX_EMIT);
    rect(sx(bx - 1), sy(byy + 1), 1, bh - 2, ink, FX_EMIT); rect(sx(bx + bw), sy(byy + 1), 1, bh - 2, ink, FX_EMIT);
    rect(sx(bx), sy(byy), 1, 1, ink, FX_EMIT); rect(sx(bx + bw - 1), sy(byy), 1, 1, ink, FX_EMIT); rect(sx(bx), sy(byy + bh - 1), 1, 1, ink, FX_EMIT); rect(sx(bx + bw - 1), sy(byy + bh - 1), 1, 1, ink, FX_EMIT);
    // Santa's bubble: a gold frame and his tip on it
    if (c.kind === 'santa') {
      if (!forMe) { const g = col('#ffcc4d'); rect(sx(bx - 1), sy(byy - 2), bw + 2, 1, g, FX_EMIT); rect(sx(bx - 1), sy(byy + bh + 1), bw + 2, 1, g, FX_EMIT); rect(sx(bx - 2), sy(byy), 1, bh, g, FX_EMIT); rect(sx(bx + bw + 1), sy(byy), 1, bh, g, FX_EMIT); }
      spr(SPR.coin, sx(bx + bw + 8), sy(byy + 6), WHITE, FX_EMIT); drawText('+10', sx(bx + bw + 8), sy(byy + 12), col('#ffd86a'), 1);
    }
    const tx = clamp(x, bx + 4, bx + bw - 6);
    rect(sx(tx - 2), sy(byy + bh), 5, 1, paper, FX_EMIT); rect(sx(tx - 1), sy(byy + bh + 1), 3, 1, paper, FX_EMIT); rect(sx(tx), sy(byy + bh + 2), 1, 1, paper, FX_EMIT);
    rect(sx(tx - 3), sy(byy + bh), 1, 1, ink, FX_EMIT); rect(sx(tx + 3), sy(byy + bh), 1, 1, ink, FX_EMIT); rect(sx(tx - 2), sy(byy + bh + 1), 1, 1, ink, FX_EMIT); rect(sx(tx + 2), sy(byy + bh + 1), 1, 1, ink, FX_EMIT);
    rect(sx(tx - 1), sy(byy + bh + 2), 1, 1, ink, FX_EMIT); rect(sx(tx + 1), sy(byy + bh + 2), 1, 1, ink, FX_EMIT); rect(sx(tx), sy(byy + bh + 3), 1, 1, ink, FX_EMIT);
    c.lines.forEach((l, k) => {
      const ly = byy + 3 + k * 16 + 14, la = a * (l.done ? 0.3 : 1);
      if (forMe && k === mine) rect(sx(bx + 1), sy(ly - 14), bw - 2, 15, col('#ffd86a'), FX_EMIT);
      ALPHA = la;
      spr(SPR.toy[l.toy], sx(bx + 10), sy(ly), WHITE, FX_EMIT);
      spr(SPR.boxS[l.paper], sx(bx + 26), sy(ly), WHITE, FX_EMIT); spr(SPR.bowS[l.ribbon], sx(bx + 26), sy(ly - 1), WHITE, FX_EMIT);
      ALPHA = a;
      if (l.done) spr(SPR.tick, sx(bx + 18), sy(ly - 6), tint(0.4, 0.85, 0.45), FX_EMIT);
    });
    ALPHA = 1;
  }
}
// the line waiting behind (small, further off, between the second and third place)
function drawLine(t) {
  S.line.forEach((c, k) => {
    const s = SPR.walker[(c.id * 5) % 6][0], x = 118 + k * 9, y = HORIZON + 16 - k * 2 + (Math.sin(t * 2 + k) > 0.8 ? 1 : 0);
    spr(s, sx(x), sy(y), c.kind === 'santa' ? tint(1, 0.5, 0.5) : tint(0.72, 0.74, 0.88));
  });
}

// ---- the stall itself
function drawCounter(t) {
  const x0 = POST_L - 2, x1 = POST_R + 2;
  rect(sx(x0), sy(COUNTER_Y + 4), x1 - x0, 10, C.plank); for (let x = x0 + 4; x < x1; x += 9) rect(sx(x), sy(COUNTER_Y + 4), 1, 10, C.plankD);
  rect(sx(x0), sy(COUNTER_Y + 4), x1 - x0, 1, C.plankD); rect(sx(x0), sy(COUNTER_Y + 13), x1 - x0, 1, C.woodDD);
  rect(sx(x0), sy(COUNTER_Y), x1 - x0, 4, C.woodL); rect(sx(x0), sy(COUNTER_Y), x1 - x0, 1, C.cream); rect(sx(x0), sy(COUNTER_Y + 3), x1 - x0, 1, C.wood);
  for (let x = x0; x < x1; x += 16) spr(SPR.garland, sx(x), sy(COUNTER_Y + 4));
  spr(SPR.tin, sx(7), sy(COUNTER_Y + 1));
  const ring = VIEW.bellT > 0 ? Math.round(Math.sin(VIEW.bellT * 40) * 1) : 0;
  spr(SPR.bell, sx(CW - 6) + ring, sy(COUNTER_Y + 1));
  // the posts of the opening
  for (const [a, b] of [[POST_L, 0], [CW, POST_R]]) { rect(sx(a), CAM.y > -999 ? 0 : 0, b - a, sy(FLOOR_Y), C.wood); rect(sx(a), 0, 1, sy(FLOOR_Y), C.woodL); rect(sx(b - 1), 0, 1, sy(FLOOR_Y), C.woodDD); }
  // a wreath and a lantern on each side wall (seen when the screen is wide)
  for (const s of [-1, 1]) {
    const wx = s < 0 ? POST_L - 30 : POST_R + 30;
    spr(SPR.wreath, sx(wx), sy(18)); spr(SPR.lantern, sx(wx), sy(44)); spr(SPR.lanternLit, sx(wx), sy(48), WHITE, FX_EMIT); glow(sx(wx), sy(51), 10, tint(1, 0.8, 0.5, 0.35));
  }
}
function drawStations(t) {
  const hv = VIEW.hover;
  // the toy shelf
  spr(SPR.shelf, sx(COLS.toys[0]), sy(ROW0 - 2));
  avail(S, 'toy').forEach((k, i) => { const y = rackRowY(i) + 16; spr(SPR.toy[k], sx(colX('toys') - 6), sy(y), tint(0.85, 0.85, 0.85)); spr(SPR.toy[k], sx(colX('toys') + 6), sy(y)); });
  // the paper stand
  spr(SPR.paperStand, sx(COLS.paper[0]), sy(ROW0 - 2));
  avail(S, 'paper').forEach((k, i) => spr(SPR.roll[k], sx(colX('paper')), sy(rackRowY(i) + 7)));
  // the ribbon board
  spr(SPR.ribbonBoard, sx(COLS.ribbon[0]), sy(ROW0 - 2));
  avail(S, 'ribbon').forEach((k, i) => { spr(SPR.ribbonTail[k], sx(colX('ribbon') + 3), sy(rackRowY(i) + 10)); spr(SPR.spool[k], sx(colX('ribbon')), sy(rackRowY(i) + 7)); });
  // the table and what's on it
  spr(SPR.table, sx(TABLE_X), sy(ROW0 - 2));
  if (S.table) drawGift(S.table, TABLE_X, ROW0 + 12, t);
  // the bin (botched gifts peek over its rim)
  for (let k = 0; k < Math.min(3, VIEW.binLumps); k++) spr(SPR.lump[['kraft', 'stripes', 'dots'][k]], sx(colX('bin') - 7 + k * 7), sy(ROW0 + 10));
  spr(SPR.bin, sx(colX('bin')), sy(ROW0 + 8));
  // the hovered target (mouse), and taps flashing
  if (hv && hv.k !== 'give' && hv.k !== 'table' && (hv.k === 'bin' || avail(S, hv.k).includes(hv.v))) outlineBox(targetBox(hv.k, hv.row != null ? hv.row : 0), tint(1, 0.9, 0.5, 0.8));
  for (const q of VIEW.taps) outlineBox(q.box, scaleA(q.c, sat(q.life / 0.3)));
}
function outlineBox([x, y, w, h], c) { rect(sx(x), sy(y), w, 1, c, FX_EMIT); rect(sx(x), sy(y + h - 1), w, 1, c, FX_EMIT); rect(sx(x), sy(y), 1, h, c, FX_EMIT); rect(sx(x + w - 1), sy(y), 1, h, c, FX_EMIT); }
// a gift at any stage: the toy; on its sheet; one flap folded, two; wrapped; with its ribbon; crumpled
function drawGift(g, x, y, t, fx = 0) {
  if (g.botch) { spr(SPR.lump[g.paper || 'kraft'], sx(x), sy(y), WHITE, fx); return; }
  if (!g.paper) { spr(SPR.toy[g.toy], sx(x), sy(y), WHITE, fx); return; }
  if (!g.folded) {
    spr(SPR.sheet[g.paper], sx(x), sy(y), WHITE, fx);
    spr(SPR.toy[g.toy], sx(x), sy(y - 2), WHITE, fx);
    if (g.fold >= 1) spr(SPR.flapL[g.paper], sx(x - 9), sy(y), WHITE, fx);
    if (g.fold >= 2) spr(SPR.flapR[g.paper], sx(x + 9), sy(y), WHITE, fx);
    return;
  }
  spr(SPR.box[g.paper], sx(x), sy(y), WHITE, fx);
  if (g.ribbon) spr(SPR.bow[g.ribbon], sx(x), sy(y), WHITE, fx);
}
function drawElf(t) {
  const e = S.elf, A = S.cur, working = (A && A.ph === 'work') || S.fold;
  const walking = A && A.ph === 'walk', frame = walking ? 1 + Math.floor(e.walk / 5) % 2 : 0;
  const busy = working && Math.floor(t * 8) % 2 === 0;
  const up = !!e.carry || busy, view = walking ? e.face : (e.y < WORK_Y - 4 ? 2 : 0);
  const s = (up ? SPR.elfUp : SPR.elf)[view][frame], flip = view === 1 && e.fx < 0, hop = walking && frame === 1 ? -1 : 0;
  spr(s, sx(e.x), sy(e.y + hop), WHITE, 0, flip);
  const c = e.carry; if (!c) return;
  // what the elf carries: held up in front, or over its head walking to the counter
  const ix = e.x + (view === 1 ? e.fx * 6 : 0), iy = view === 2 ? e.y - 22 : e.y - 8 + hop;
  if (c.t === 'toy') spr(SPR.toy[c.v], sx(ix), sy(iy));
  else if (c.t === 'paper') spr(SPR.roll[c.v], sx(ix), sy(iy - 5));
  else if (c.t === 'ribbon') spr(SPR.spool[c.v], sx(ix), sy(iy - 5));
  else drawGift(c.item, ix, iy + 2, t);
}
// numbered badges on what the elf is going to do (1 is what it's doing now)
function badgeAt(a) {
  if (a.k === 'toy' || a.k === 'paper' || a.k === 'ribbon') { const i = avail(S, a.k).indexOf(a.v), b = targetBox(a.k, Math.max(0, i)); return [b[0] + b[2] - 5, b[1] + 4]; }
  if (a.k === 'give') return [SLOT_X[a.v] + 13, COUNTER_Y - 2];
  if (a.k === 'bin') return [colX('bin') + 10, ROW0 + 6];
  return [TABLE_X + 14, ROW0 + 2];
}
function drawBadges(t) {
  const list = (S.cur && S.cur.a.k !== 'back' ? [S.cur.a] : []).concat(S.q), seen = {};
  list.forEach((a, i) => {
    let [x, y] = badgeAt(a); const key = Math.round(x) + ',' + Math.round(y); const n = seen[key] = (seen[key] || 0) + 1; x -= (n - 1) * 7;
    const now = i === 0 && S.cur;
    spr(SPR.badge, sx(x), sy(y), now ? tint(1, 0.78, 0.25) : tint(0.22, 0.2, 0.42), FX_EMIT);
    drawText(String(i + 1), sx(x) + 0.5, sy(y) - 3, WHITE, 1);
  });
}
// the fold: a bar on the counter's face above the elf, the green zone, the marker, a pip for each fold
function drawFold(t) {
  const f = S.fold; if (!f) return;
  // wide and tall enough to follow on a phone: it spans most of the counter
  const w = 96, h = 9, x0 = TABLE_X - w / 2, y0 = COUNTER_Y - 2, zw = foldZone(S) * w, m = foldPos(f), zx = x0 + f.zone * w - zw / 2;
  rect(sx(x0 - 2), sy(y0 - 2), w + 4, h + 4, C.ink, FX_EMIT);
  rect(sx(x0), sy(y0), w, h, col('#2a2450'), FX_EMIT);
  rect(sx(zx), sy(y0), zw, h, col('#3fbf5a'), FX_EMIT); rect(sx(zx), sy(y0), zw, 1, col('#8fef8a'), FX_EMIT); rect(sx(zx), sy(y0 + h - 1), zw, 1, col('#2a8a40'), FX_EMIT);
  rect(sx(x0 + m * w - 2), sy(y0 - 4), 4, h + 8, C.ink, FX_EMIT); rect(sx(x0 + m * w - 1), sy(y0 - 3), 2, h + 6, WHITE, FX_EMIT);
  for (let k = 0; k < TUNE.fold.hits; k++) spr(SPR.badge, sx(x0 + w + 9 + k * 10), sy(y0 + 4), k < f.hits ? tint(0.4, 0.9, 0.45) : tint(0.25, 0.22, 0.38), FX_EMIT);
  for (let k = 0; k < f.miss; k++) drawText('X', sx(x0 - 8 - k * 6), sy(y0 + 1), tint(1, 0.5, 0.45), 1);
  if (f.hits === 0 && f.miss === 0 && f.t < 2.5 && Math.sin(t * 8) > -0.3) drawText('TAP!', sx(x0 - 20), sy(y0 + 1), tint(1, 0.9, 0.5), 1);
}
// The first gift ever is guided: a bouncing arrow and a pulsing frame on what to tap next, until it's handed over
function guideTarget() {
  if (G.mode !== 'play' || G.bot || S.hour !== 0 || P.best[0] > 0 || S.stats.gifts > 0 || S.fold || S.q.length) return null;
  const c = S.slots.find(c => c && c.st === 'wait' && c.lines.some(l => !l.done)); if (!c) return null;
  const line = c.lines.find(l => !l.done), T = projected(S).T;
  if (T && T.botch) return { k: 'bin' };
  if (!T) return { k: 'toy', v: line.toy };
  if (T.toy !== line.toy) return { k: 'bin' };
  if (!T.paper) return { k: 'paper', v: line.paper };
  if (!T.folded) return null;
  if (!T.ribbon) return { k: 'ribbon', v: line.ribbon };
  if (S.cur && S.cur.a.k === 'give') return null;
  const i = S.slots.findIndex(c2 => atCounter(c2) && c2.lines.some(l => matches(T, l)));
  return i >= 0 ? { k: 'give', v: i } : { k: 'bin' };
}
// a gold arrow, its tip at (x, y), pointing down (or up), bobbing
function arrow(x, y, up, t) {
  const d = up ? 1 : -1, tipY = y + d * Math.round(Math.abs(Math.sin(t * 5)) * 3), cx = Math.round(x);
  const row = (r, w, c) => rect(sx(cx - (w - 1) / 2), sy(tipY + d * r), w, 1, c, FX_EMIT);
  for (let r = -1; r <= 9; r++) row(r, r < 0 ? 1 : r <= 4 ? 2 * r + 3 : 5, C.ink);
  for (let r = 0; r <= 8; r++) row(r, r <= 3 ? 2 * r + 1 : 3, col('#ffd86a'));
}
function drawGuide(t) {
  const g = guideTarget(); if (!g) return;
  const k = 0.5 + 0.5 * Math.sin(t * 7), pulse = tint(1, 0.6 + 0.3 * k, 0.15 + 0.3 * k);
  if (g.k === 'give') { arrow(SLOT_X[g.v], COUNTER_Y + 14, true, t); return; }
  const row = g.k === 'bin' ? 0 : Math.max(0, avail(S, g.k).indexOf(g.v)), b = targetBox(g.k, row);
  outlineBox(b, pulse); outlineBox([b[0] + 1, b[1] + 1, b[2] - 2, b[3] - 2], pulse);
  arrow(b[0] + b[2] / 2, b[1] - 3, false, t);
}
function drawValance(t) {
  const n = Math.ceil(R.Vw / 12) + 1;
  for (let i = 0; i < n; i++) spr(SPR.valance, i * 12 - 4, -1);
  for (let i = 0; i < n * 2; i++) {
    const x = i * 6 - 2, y = 12 + (i % 2), cs = [C.red, C.gold, C.greenL, C.blueL], c = cs[i % 4], on = 0.65 + 0.35 * Math.sin(t * 2 + i * 1.3);
    rect(x, y - 1, 1, 1, C.ink2); rect(x, y, 2, 2, scaleA(c, on), FX_EMIT); if (on > 0.85) glow(x + 1, y + 1, 3, scaleA(c, 0.35));
  }
}
function drawScene(t) {
  drawMarket(t);
  drawLine(t);
  drawCustomers(t);
  drawCounter(t);
  drawSnow(0, 0.05, sy(COUNTER_Y), sx(POST_L), sx(POST_R));
  drawElf(t);
  drawStations(t);
  drawParts();
  drawBadges(t);
  drawGuide(t);
  drawFold(t);
  drawSnow(1, 0.05, sy(COUNTER_Y - 2), sx(POST_L), sx(POST_R));
  drawValance(t);
  drawOrders(t);
  drawPops();
}
