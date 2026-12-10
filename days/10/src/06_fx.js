// =====================================================================================
//  Particles, pops, ornament motes and the snow outside. Particles live in framebuffer
//  pixels (cleared on resize); motes and snow are stored against the layout (card index,
//  tree slot, window-relative position), so a resize mid-flight never misplaces them.
//  Kinds: px (a coloured pixel), puff (soft round), glow (additive light), spark (additive
//  ember), twinkle (a four-point star that pulses).
// =====================================================================================
const PARTS = [], POPS = [], MOTES = [], SNOW = [], PMAX = 1200;
function part(o) {
  if (PARTS.length >= PMAX) return null;
  const p = Object.assign({ k: 'px', x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 1, max: 1, c: WHITE, s: 1, add: false, t: 0 }, o);
  p.max = p.life; PARTS.push(p); return p;
}
function updateParts(dt) {
  let n = 0;
  for (const p of PARTS) {
    p.t += dt; p.life -= dt; if (p.life <= 0) continue;
    p.vy += p.g * dt;
    if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    PARTS[n++] = p;
  }
  PARTS.length = n;
  n = 0;
  for (const q of POPS) { q.t += dt; q.y += q.vy * dt; q.vy *= Math.exp(-3 * dt); if (q.t < q.life) POPS[n++] = q; }
  POPS.length = n;
}
// ---- recipes
function burst(x, y, n, cols, sp = 40, up = 30, g = 120, life = 0.6) {
  for (let i = 0; i < n; i++) part({ x: x + vr(-2, 2), y: y + vr(-2, 2), vx: vr(-sp, sp), vy: vr(-up - sp * 0.5, -up * 0.2), g, life: vr(life * 0.6, life * 1.2), c: cols[i % cols.length], s: Math.random() < 0.3 ? 2 : 1, drag: 1.5 });
}
function sparkles(x, y, n, cols, sp = 30, life = 0.8) {
  for (let i = 0; i < n; i++) { const a = vr(0, TAU), v = vr(sp * 0.3, sp); part({ k: Math.random() < 0.35 ? 'twinkle' : 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, drag: 2.5, g: 14, life: vr(life * 0.6, life * 1.2), c: cols[i % cols.length], add: true, s: Math.random() < 0.5 ? 2 : 1 }); }
}
function poof(x, y, n = 6, c = WHITE, size = 3) {
  for (let i = 0; i < n; i++) part({ k: 'puff', x: x + vr(-4, 4), y: y + vr(-3, 2), vx: vr(-14, 14), vy: vr(-16, -4), drag: 3, life: vr(0.35, 0.7), c, s: size - (Math.random() < 0.5 ? 1 : 0) });
}
function flash(x, y, size, c, life = 0.2) { part({ k: 'glow', x, y, life, c, s: size, add: true }); }
function pop(text, x, y, c = WHITE, k = 2, life = 1.1) {
  for (const q of POPS) if (q.t < 0.5 && q.life - q.t > 0.2 && Math.abs(q.y - y) < 8 * k && Math.abs(q.x - x) < 40) y = q.y - 7 * k;
  if (POPS.length < 12) POPS.push({ text, x, y, vy: -14, t: 0, life, c, k, fade: 0.3 });
}
// a new match's words replace the last one's: quick pairs would otherwise stack two wide names over each other
function cutPops() { for (const q of POPS) if (q.t < q.life - 0.15) { q.life = q.t + 0.15; q.fade = 0.15; } }

// ---- ornaments flying from a matched card to the tree: start at the card's centre, end at the icon's slot
function mote(icon, card, slot, delay = 0) { MOTES.push({ icon, card, slot, t: -delay, dur: 0.75, trail: 0 }); }
function motePos(m) {
  const [x0, y0] = cardCenter(m.card), [x1, y1] = slotPos(m.icon, m.slot), u = easeInOut(m.t / m.dur);
  const cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 34;
  const a = 1 - u; return [a * a * x0 + 2 * a * u * cx + u * u * x1, a * a * y0 + 2 * a * u * cy + u * u * y1];
}
function updateMotes(dt) {
  let n = 0;
  for (const m of MOTES) {
    m.t += dt;
    if (m.t >= m.dur) { landMote(m); continue; }
    if (m.t > 0) {
      m.trail -= dt;
      if (m.trail <= 0) { m.trail = 0.025; const [x, y] = motePos(m); part({ k: Math.random() < 0.3 ? 'twinkle' : 'spark', x: x + vr(-2, 2), y: y + vr(-2, 2), vx: vr(-6, 6), vy: vr(-4, 8), drag: 2, life: vr(0.3, 0.6), c: [tint(1, 0.9, 0.5), WHITE, tint(1, 0.7, 0.4)][(Math.random() * 3) | 0], add: true }); }
    }
    MOTES[n++] = m;
  }
  MOTES.length = n;
}

// ---- snow outside the window, in window-relative units (0..1)
function snowInit(n) { SNOW.length = 0; for (let i = 0; i < n; i++) SNOW.push(snowFlake(Math.random())); }
function snowFlake(v) { return { u: Math.random(), v, sp: vr(0.06, 0.13), ph: vr(0, TAU), sw: vr(0.004, 0.012), s: Math.random() < 0.22 ? 2 : 1, a: vr(0.55, 1) }; }
// want: how many flakes; a flake that falls out of the glass comes back at the top while there are not too many
function updateSnow(dt, want, wind) {
  let n = 0;
  for (const f of SNOW) {
    f.v += f.sp * dt; f.ph += dt * 1.3; f.u += (Math.sin(f.ph) * f.sw + wind * 0.05) * dt * 3;
    if (f.v > 1.02) { if (n >= want) continue; Object.assign(f, snowFlake(vr(-0.1, 0))); }
    if (f.u < -0.02) f.u += 1.04; if (f.u > 1.02) f.u -= 1.04;
    SNOW[n++] = f;
  }
  SNOW.length = n;
  while (SNOW.length < want) SNOW.push(snowFlake(vr(-1, 0)));   // more snow trickles in from above
}
function drawSnow() {
  const [gx, gy, gw, gh] = LAY.glass, D = SPR.dot;
  for (const f of SNOW) {
    const x = Math.round(gx + f.u * gw), y = Math.round(gy + f.v * gh);
    if (x < gx || y < gy || x + f.s > gx + gw || y + f.s > gy + gh) continue;
    quad(x, y, f.s, f.s, D.x, D.y, 1, 1, scaleA(tint(0.95, 0.97, 1), f.a));
  }
}

function drawParts() {
  const D = SPR.dot;
  for (const p of PARTS) {
    const a = sat(p.life / p.max * 1.6);
    if (p.k === 'px' || p.k === 'spark') {
      let c = p.c;
      if (p.add) c = scaleA(c, p.k === 'spark' ? sat(p.life / p.max * 2) : 1); else if (a < 1) c = scaleA(c, a);
      quad(Math.round(p.x), Math.round(p.y), p.s, p.s, D.x, D.y, 1, 1, c, p.add ? FX_ADD : 0);
    } else if (p.k === 'twinkle') {
      const s = p.s > 1 ? SPR.twinkle : SPR.sparkle, k = sat(p.life / p.max * 2) * (0.6 + 0.4 * Math.sin(p.t * 18));
      spr(s, p.x, p.y, scaleA(p.c, k), FX_ADD);
    } else if (p.k === 'puff') {
      const s = SPR['puff' + clamp(p.s, 2, 4)]; spr(s, p.x, p.y, scaleA(p.c, a * 0.9));
    } else if (p.k === 'glow') {
      const s = p.s >= 24 ? SPR.glow32 : p.s >= 12 ? SPR.glow16 : SPR.glow8, k = p.s / (s.w / 2), w = s.w * k * (0.6 + 0.4 * a);
      quad(Math.round(p.x - w / 2), Math.round(p.y - w / 2), Math.round(w), Math.round(w), s.x, s.y, s.w, s.h, scaleA(p.c, a), FX_ADD);
    }
  }
}
// premultiply-friendly alpha scale of a packed colour
const scaleA = (c, a) => ((((c >>> 24) * sat(a)) & 255) << 24 | (c & 0xffffff)) >>> 0;
// a glow sprite at any size (additive)
function glow(x, y, size, c) {
  const s = size >= 24 ? SPR.glow32 : size >= 12 ? SPR.glow16 : SPR.glow8, w = Math.round(size * 2);
  quad(Math.round(x - w / 2), Math.round(y - w / 2), w, w, s.x, s.y, s.w, s.h, c, FX_ADD);
}
function textW(str, k = 1) { let w = 0; for (const ch of str) w += 4 * k; return w; }
function drawText(str, x, y, c = WHITE, k = 1) {
  const w = textW(str, k); let cx = Math.round(x - w / 2);
  for (const ch of str) { const g = GLYPH[ch]; if (g) quad(cx, Math.round(y), g.w * k, g.h * k, g.x, g.y, g.w, g.h, c); cx += 4 * k; }
  return w;
}
function drawPops() {
  for (const q of POPS) {
    const a = q.t < q.life - q.fade ? 1 : sat((q.life - q.t) / q.fade), s = q.t < 0.12 ? 0.7 + q.t / 0.12 * 0.3 : 1;
    const k = q.k, w = textW(q.text, k), x = clamp(q.x, w / 2 + 2, R.Vw - w / 2 - 2);
    drawText(q.text, x, q.y - (1 - s) * 6, scaleA(q.c, a), k);
  }
}
