// =====================================================================================
//  Particles and pops. Positions are world x and y relative to the ground line (negative is
//  up), so a resize never moves them. Kinds: px (a coloured pixel), puff (soft round smoke or
//  snow), glow (additive light), gift (a present that bounces), chunk (a piece of a workshop),
//  spark (additive firework ember), rocket, and pixel-font text pops.
// =====================================================================================
const PARTS = [], POPS = [], PMAX = 1400;
function part(o) {
  if (PARTS.length >= PMAX) return null;
  const p = Object.assign({ k: 'px', x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 1, max: 1, c: WHITE, s: 1, rot: 0, vr: 0, bounce: 0, floor: 99, add: false, t: 0 }, o);
  p.max = p.life; PARTS.push(p); return p;
}
function updateParts(dt) {
  let n = 0;
  for (const p of PARTS) {
    p.t += dt; p.life -= dt;
    if (p.life <= 0) {
      if (p.k === 'rocket') fireworkBurst(p.x, p.y, p.c2);
      continue;
    }
    p.vy += p.g * dt;
    if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    if (p.y > p.floor) {
      p.y = p.floor;
      if (p.bounce && Math.abs(p.vy) > 12) { p.vy *= -p.bounce; p.vx *= 0.7; p.vr *= 0.6; if (p.k === 'gift' && Math.abs(p.vy) > 25) sfx('pop', 0.03); }
      else { p.vy = 0; p.vx *= 0.85; p.vr = 0; if (p.k === 'chunk' || p.k === 'gift') p.rot = Math.round(p.rot / (PI / 2)) * (PI / 2); }
    }
    if (p.k === 'rocket' && Math.random() < 0.7) part({ k: 'spark', x: p.x + vr(-0.5, 0.5), y: p.y + 2, vx: vr(-6, 6), vy: vr(5, 20), life: vr(0.25, 0.5), c: tint(1, 0.8, 0.5), g: 20, add: true });
    PARTS[n++] = p;
  }
  PARTS.length = n;
  n = 0;
  for (const q of POPS) { q.t += dt; q.y += q.vy * dt; q.vy *= Math.exp(-3 * dt); if (q.t < q.life) POPS[n++] = q; }
  POPS.length = n;
}
function pop(text, x, y, c = WHITE, icon = null) {
  for (const q of POPS) if (q.t < 0.45 && Math.abs(q.x - x) < 22) { if (q.text === text && text[0] !== '+') return; if (Math.abs(q.y - y) < 8) y = q.y - 8; }
  if (POPS.length < 40) POPS.push({ text, x, y, vy: -26, t: 0, life: 1.0, c, icon });
}

// ---- recipes
function burst(x, y, n, cols, sp = 40, up = 30, g = 160, life = 0.6, floor = 6) {
  for (let i = 0; i < n; i++) part({ x: x + vr(-2, 2), y: y + vr(-2, 2), vx: vr(-sp, sp), vy: vr(-up - sp * 0.5, -up * 0.3), g, life: vr(life * 0.6, life * 1.2), c: cols[i % cols.length], s: Math.random() < 0.3 ? 2 : 1, floor: floor + vr(0, 4), bounce: 0.3 });
}
function poof(x, y, n = 6, c = WHITE, size = 3) {
  for (let i = 0; i < n; i++) part({ k: 'puff', x: x + vr(-4, 4), y: y + vr(-3, 2), vx: vr(-14, 14), vy: vr(-18, -4), drag: 3, life: vr(0.35, 0.7), c, s: size - (Math.random() < 0.5 ? 1 : 0) });
}
function flash(x, y, size, c, life = 0.18) { part({ k: 'glow', x, y, life, c, s: size, add: true }); }
function fireworkBurst(x, y, c) {
  const n = 60, ring = Math.random() < 0.4;
  sfx('bang', 0.08);
  flash(x, y, 32, c, 0.35);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + vr(-0.08, 0.08), sp = ring ? 70 : vr(25, 80);
    part({ k: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 1.6, g: 26, life: vr(0.9, 1.6), c: Math.random() < 0.2 ? WHITE : c, add: true, s: Math.random() < 0.6 ? 2 : 1, twinkle: Math.random() < 0.4 });
  }
}
function rocket(x, y0, peakY, c) {
  const T = 0.9;
  sfx('launch', 0.1);
  part({ k: 'rocket', x, y: y0, vx: vr(-8, 8), vy: (peakY - y0) / T - 0.5 * 40 * T, g: 40, life: T, c: tint(1, 0.85, 0.6), c2: c, add: true });
}

function drawParts(camX, gy) {
  const D = SPR.dot;
  for (const p of PARTS) {
    const sx = p.x - camX, sy = gy + p.y, a = sat(p.life / p.max * 1.6);
    if (sx < -40 || sx > R.Vw + 40) continue;
    if (p.k === 'px' || p.k === 'spark' || p.k === 'rocket') {
      let c = p.c;
      if (p.twinkle && ((p.t * 14 + p.x) | 0) % 3 === 0) continue;
      if (p.add) c = scaleA(c, p.k === 'spark' ? sat(p.life / p.max * 2) : 1);
      else if (a < 1) c = scaleA(c, a);
      quad(Math.round(sx), Math.round(sy), p.s, p.s, D.x, D.y, 1, 1, c, p.add ? FX_ADD : 0);
    } else if (p.k === 'puff') {
      const s = SPR['puff' + clamp(p.s, 2, 4)]; spr(s, sx, sy, scaleA(p.c, a * 0.9));
    } else if (p.k === 'glow') {
      const s = p.s >= 24 ? SPR.glow32 : p.s >= 12 ? SPR.glow16 : SPR.glow8, k = p.s / (s.w / 2), w = s.w * k * (0.6 + 0.4 * a);
      quad(Math.round(sx - w / 2), Math.round(sy - w / 2), Math.round(w), Math.round(w), s.x, s.y, s.w, s.h, scaleA(p.c, a), FX_ADD);
    } else if (p.k === 'gift' || p.k === 'chunk') {
      const s = p.spr, src = p.src || [s.x, s.y, s.w, s.h];
      if (p.rot) quadR(sx, sy - src[3] / 2, src[2], src[3], p.rot, src[0], src[1], src[2], src[3], a < 1 ? scaleA(WHITE, a) : WHITE);
      else quad(Math.round(sx - src[2] / 2), Math.round(sy - src[3]), src[2], src[3], src[0], src[1], src[2], src[3], a < 1 ? scaleA(WHITE, a) : WHITE);
    }
  }
}
// premultiply-friendly alpha scale of a packed colour
const scaleA = (c, a) => ((((c >>> 24) * sat(a)) & 255) << 24 | (c & 0xffffff)) >>> 0;

function drawText(str, x, y, c = WHITE) {
  let w = 0; for (const ch of str) w += ch === ' ' ? 3 : 4;
  let cx = Math.round(x - w / 2);
  for (const ch of str) { const g = GLYPH[ch]; if (g) quad(cx, Math.round(y), g.w, g.h, g.x, g.y, g.w, g.h, c); cx += ch === ' ' ? 3 : 4; }
  return w;
}
function drawPops(camX, gy) {
  for (const q of POPS) {
    const a = q.t < q.life - 0.3 ? 1 : sat((q.life - q.t) / 0.3), sx = q.x - camX, sy = gy + q.y;
    const c = scaleA(q.c, a);
    const w = drawText(q.text, sx + (q.icon ? 4 : 0), sy, c);
    if (q.icon) spr(q.icon, Math.round(sx - w / 2 - 1), Math.round(sy + 3), scaleA(WHITE, a));
  }
}
