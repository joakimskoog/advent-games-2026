// =====================================================================================
//  Particles, pops, glows and the falling snow. Particles live in framebuffer pixels (cleared on
//  resize); snow is stored in screen fractions, so a resize never misplaces it, in two layers:
//  far flakes fall behind the bakery, near flakes in front. Flakes near a light catch its colour.
//  Kinds: px (a coloured pixel), puff (soft round), glow (additive light), spark (additive
//  ember), twinkle (a four-point star that pulses), crumb (a cookie crumb that bounces on the
//  snow and settles), sprite (any atlas sprite, e.g. a flying cookie).
// =====================================================================================
const PARTS = [], POPS = [], SNOW = [], PMAX = 1200;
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
    // crumbs land on the snow (floor), bounce once, then rest and fade
    if (p.floor != null && p.y > p.floor && p.vy > 0) { p.y = p.floor; if (p.vy > 40) { p.vy *= -0.35; p.vx *= 0.5; } else { p.vy = 0; p.vx *= 0.3; p.g = 0; } }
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
// a word or number that floats up and fades; free: may overlap others (the +N of every click), else it steps above recent ones
function pop(text, x, y, c = WHITE, k = 2, life = 1.1, free = false, vy = -14) {
  if (!free) for (const q of POPS) if (!q.free && q.t < 0.5 && q.life - q.t > 0.2 && Math.abs(q.y - y) < 8 * k && Math.abs(q.x - x) < 40) y = q.y - 7 * k;
  if (free) { let n = 0; for (const q of POPS) if (q.free) n++; if (n >= 26) { const i = POPS.findIndex(q => q.free); if (i >= 0) POPS.splice(i, 1); } }
  if (POPS.length < 48) POPS.push({ text, x, y, vy, t: 0, life, c, k, fade: free ? 0.35 : 0.3, free });
}

// ---- snow in screen fractions (0..1), two layers: 0 far (behind the tree), 1 near (in front)
function snowFlake(v, layer) { return { u: Math.random(), v, sp: layer ? vr(0.07, 0.12) : vr(0.035, 0.065), ph: vr(0, TAU), sw: vr(0.003, 0.01), s: layer && Math.random() < 0.35 ? 2 : 1, a: layer ? vr(0.7, 1) : vr(0.35, 0.7), layer }; }
function snowInit(n) { SNOW.length = 0; for (let i = 0; i < n; i++) SNOW.push(snowFlake(Math.random(), i % 3 ? 0 : 1)); }
// want: how many flakes; a flake that falls out of the screen comes back at the top while there are not too many
function updateSnow(dt, want, wind) {
  let n = 0;
  for (const f of SNOW) {
    f.v += f.sp * dt; f.ph += dt * 1.3; f.u += (Math.sin(f.ph) * f.sw + wind * (f.layer ? 0.03 : 0.015)) * dt * 3;
    if (f.v > 1.02) { if (n >= want) continue; Object.assign(f, snowFlake(vr(-0.06, 0), f.layer)); }
    if (f.u < -0.02) f.u += 1.04; if (f.u > 1.02) f.u -= 1.04;
    SNOW[n++] = f;
  }
  SNOW.length = n;
  while (SNOW.length < want) SNOW.push(snowFlake(vr(-0.3, 0), SNOW.length % 3 ? 0 : 1));
}
// lights: [x, y, radius, [r, g, b], strength] that tint nearby flakes
function drawSnow(layer, lights) {
  const D = SPR.dot;
  for (const f of SNOW) {
    if (f.layer !== layer) continue;
    const x = Math.round(f.u * R.Vw), y = Math.round(f.v * R.Vh);
    let r = 0.93, g = 0.96, b = 1, a = f.a;
    for (const l of lights) {
      const dx = x - l[0], dy = y - l[1], d2 = dx * dx + dy * dy, rr = l[2] * l[2];
      if (d2 < rr) { const k = (1 - d2 / rr) * l[4]; r = lerp(r, l[3][0], k); g = lerp(g, l[3][1], k); b = lerp(b, l[3][2], k); a = Math.min(1, a + k * 0.6); }
    }
    quad(x, y, f.s, f.s, D.x, D.y, 1, 1, tint(r, g, b, a), FX_EMIT);
  }
}

function drawParts() {
  const D = SPR.dot;
  for (const p of PARTS) {
    const a = sat(p.life / p.max * 1.6);
    if (p.k === 'px' || p.k === 'spark') {
      let c = p.c;
      if (p.add) c = scaleA(c, p.k === 'spark' ? sat(p.life / p.max * 2) : 1); else if (a < 1) c = scaleA(c, a);
      quad(Math.round(p.x), Math.round(p.y), p.s, p.s, D.x, D.y, 1, 1, c, p.add ? FX_ADD : FX_EMIT);
    } else if (p.k === 'twinkle') {
      const s = p.s > 1 ? SPR.twinkle : SPR.sparkle, k = sat(p.life / p.max * 2) * (0.6 + 0.4 * Math.sin(p.t * 18));
      spr(s, p.x, p.y, scaleA(p.c, k), FX_ADD);
    } else if (p.k === 'puff') {
      const s = SPR['puff' + clamp(p.s, 2, 4)]; spr(s, p.x, p.y, scaleA(p.c, a * 0.9));
    } else if (p.k === 'crumb') {
      const fade = p.life < 0.5 ? p.life / 0.5 : 1;
      quad(Math.round(p.x), Math.round(p.y), p.s, p.s, D.x, D.y, 1, 1, scaleA(p.c, fade), 0);
    } else if (p.k === 'sprite') {
      spr(p.spr, p.x, p.y, scaleA(WHITE, p.life < 0.25 ? p.life / 0.25 : 1), p.emit ? FX_EMIT : 0);
    } else if (p.k === 'glow') {
      const s = p.s >= 24 ? SPR.glow32 : p.s >= 12 ? SPR.glow16 : SPR.glow8, k = p.s / (s.w / 2), w = s.w * k * (0.6 + 0.4 * a);
      quad(Math.round(p.x - w / 2), Math.round(p.y - w / 2), Math.round(w), Math.round(w), s.x, s.y, s.w, s.h, scaleA(p.c, a), FX_ADD);
    }
  }
}
// premultiply-friendly alpha scale of a packed colour
const scaleA = (c, a) => ((((c >>> 24) * sat(a)) & 255) << 24 | (c & 0xffffff)) >>> 0;
// a glow sprite at any size (additive): size is the radius in game pixels
function glow(x, y, size, c) {
  const s = size >= 24 ? SPR.glow32 : size >= 12 ? SPR.glow16 : SPR.glow8, w = Math.round(size * 2);
  quad(Math.round(x - w / 2), Math.round(y - w / 2), w, w, s.x, s.y, s.w, s.h, c, FX_ADD);
}
function textW(str, k = 1) { let w = 0; for (const ch of str) w += 4 * k; return w; }
function drawText(str, x, y, c = WHITE, k = 1) {
  const w = textW(str, k); let cx = Math.round(x - w / 2);
  for (const ch of str) { const g = GLYPH[ch]; if (g) quad(cx, Math.round(y), g.w * k, g.h * k, g.x, g.y, g.w, g.h, c, FX_EMIT); cx += 4 * k; }
  return w;
}
function drawPops() {
  for (const q of POPS) {
    const a = q.t < q.life - q.fade ? 1 : sat((q.life - q.t) / q.fade), s = q.t < 0.12 ? 0.7 + q.t / 0.12 * 0.3 : 1;
    const k = q.k, w = textW(q.text, k), x = clamp(q.x, w / 2 + 2, R.Vw - w / 2 - 2);
    drawText(q.text, x, q.y - (1 - s) * (q.free ? 2 : 6), scaleA(q.c, a), k);
  }
}
