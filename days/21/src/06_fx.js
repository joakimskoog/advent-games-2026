// =====================================================================================
//  Particles, pops, glows and the falling snow. Particles and pops live in world pixels (the camera moves);
//  the falling snow is stored in screen fractions, in two layers, and drifts with the wind (sideways streaks in a
//  storm). Flakes are lit like everything else, so at night they only show where there's light: they glitter in
//  the lantern's pool. Kinds: px (a coloured pixel), puff (soft round), glow (additive light), spark (additive
//  ember), twinkle (a four-point star that pulses).
// =====================================================================================
const PARTS = [], POPS = [], FLAKES = [], PMAX = 1400;
const CAM = { x: 0, y: 0, fx: 0, fy: 0 };   // the view's top-left in world px (whole pixels), and its smooth float
function part(o) {
  if (PARTS.length >= PMAX) return null;
  const p = Object.assign({ k: 'px', x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 1, max: 1, c: WHITE, s: 1, add: false, emit: false, t: 0, wind: 0 }, o);
  p.max = p.life; PARTS.push(p); return p;
}
function updateParts(dt, wind = 0) {
  let n = 0;
  for (const p of PARTS) {
    p.t += dt; p.life -= dt; if (p.life <= 0) continue;
    p.vy += p.g * dt; p.vx += p.wind * wind * dt;
    if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    PARTS[n++] = p;
  }
  PARTS.length = n;
  n = 0;
  for (const q of POPS) { q.t += dt; q.y += q.vy * dt; q.vy *= Math.exp(-3 * dt); if (q.t < q.life) POPS[n++] = q; }
  POPS.length = n;
}
// ---- recipes (world px)
function burst(x, y, n, cols, sp = 40, up = 30, g = 120, life = 0.6) {
  for (let i = 0; i < n; i++) part({ x: x + vr(-2, 2), y: y + vr(-2, 2), vx: vr(-sp, sp), vy: vr(-up - sp * 0.5, -up * 0.2), g, life: vr(life * 0.6, life * 1.2), c: cols[i % cols.length], s: Math.random() < 0.3 ? 2 : 1, drag: 1.5 });
}
function sparkles(x, y, n, cols, sp = 30, life = 0.8) {
  for (let i = 0; i < n; i++) { const a = vr(0, TAU), v = vr(sp * 0.3, sp); part({ k: Math.random() < 0.35 ? 'twinkle' : 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, drag: 2.5, g: 14, life: vr(life * 0.6, life * 1.2), c: cols[i % cols.length], add: true, s: Math.random() < 0.5 ? 2 : 1 }); }
}
function poof(x, y, n = 6, c = WHITE, size = 3, sp = 14) {
  for (let i = 0; i < n; i++) part({ k: 'puff', x: x + vr(-4, 4), y: y + vr(-3, 2), vx: vr(-sp, sp), vy: vr(-sp - 2, -4), drag: 3, life: vr(0.35, 0.7), c, s: size - (Math.random() < 0.5 ? 1 : 0) });
}
function pop(text, x, y, c = WHITE, k = 1, life = 1.1) {
  for (const q of POPS) if (q.t < 0.5 && q.life - q.t > 0.2 && Math.abs(q.y - y) < 8 * k && Math.abs(q.x - x) < 40) y = q.y - 7 * k;
  if (POPS.length < 12) POPS.push({ text, x, y, vy: -14, t: 0, life, c, k, fade: Math.min(0.3, life * 0.35), screen: false });
}
// a pop pinned to the screen (screen px), for the big words
function popScreen(text, x, y, c = WHITE, k = 2, life = 2) { if (POPS.length < 12) POPS.push({ text, x, y, vy: -6, t: 0, life, c, k, fade: 0.5, screen: true }); }

// ---- snow in screen fractions (0..1), two layers: 0 far (fine, slow), 1 near (bigger, faster)
function snowFlake(v, layer) { return { u: Math.random(), v, sp: layer ? vr(0.09, 0.15) : vr(0.05, 0.08), ph: vr(0, TAU), sw: vr(0.003, 0.01), s: layer && Math.random() < 0.35 ? 2 : 1, a: layer ? vr(0.75, 1) : vr(0.45, 0.8), layer }; }
function snowInit(n) { FLAKES.length = 0; for (let i = 0; i < n; i++) FLAKES.push(snowFlake(Math.random(), i % 3 ? 0 : 1)); }
// want: how many flakes; wind: sideways push (a storm drives them nearly flat); fall: how fast they fall
function updateSnow(dt, want, wind, fall = 1, camDx = 0, camDy = 0) {
  let n = 0;
  for (const f of FLAKES) {
    const k = f.layer ? 1 : 0.6;
    f.v += f.sp * fall * dt - camDy / R.Vh * k; f.ph += dt * 1.3; f.u += (Math.sin(f.ph) * f.sw + wind * (f.layer ? 0.32 : 0.2)) * dt - camDx / R.Vw * k;
    if (f.v > 1.03 || f.v < -0.08 || f.u < -0.08 || f.u > 1.08) {
      if (n >= want) continue;
      // back in from the side the wind blows from, or the top
      if (Math.abs(wind) > 0.5 && Math.random() < 0.7) Object.assign(f, snowFlake(Math.random(), f.layer), { u: wind > 0 ? vr(-0.06, 0) : vr(1, 1.06) });
      else if (f.v < -0.08) Object.assign(f, snowFlake(vr(1, 1.03), f.layer));
      else Object.assign(f, snowFlake(vr(-0.06, 0), f.layer));
    }
    FLAKES[n++] = f;
  }
  FLAKES.length = n;
  while (FLAKES.length < want) FLAKES.push(snowFlake(vr(-0.2, 1), FLAKES.length % 3 ? 0 : 1));
}
function drawSnow(layer, wind) {
  const D = SPR.dot, streak = Math.min(6, Math.round(Math.abs(wind) * 4));
  for (const f of FLAKES) {
    if (f.layer !== layer) continue;
    const x = Math.round(f.u * R.Vw), y = Math.round(f.v * R.Vh), c = tint(0.95, 0.97, 1, f.a);
    if (streak > 1 && f.layer) quad(wind > 0 ? x - streak : x, y, streak, 1, D.x, D.y, 1, 1, c);
    else quad(x, y, f.s, f.s, D.x, D.y, 1, 1, c);
  }
}

function drawParts() {
  const D = SPR.dot, ox = CAM.x, oy = CAM.y;
  for (const p of PARTS) {
    const a = sat(p.life / p.max * 1.6), x = p.x - ox, y = p.y - oy;
    if (x < -20 || y < -20 || x > R.Vw + 20 || y > R.Vh + 20) continue;
    if (p.k === 'px' || p.k === 'spark') {
      let c = p.c;
      if (p.add) c = scaleA(c, p.k === 'spark' ? sat(p.life / p.max * 2) : 1); else if (a < 1) c = scaleA(c, a);
      quad(Math.round(x), Math.round(y), p.s, p.s, D.x, D.y, 1, 1, c, p.add ? FX_ADD : p.emit ? FX_EMIT : 0);
    } else if (p.k === 'twinkle') {
      const s = p.s > 1 ? SPR.twinkle : SPR.sparkle, k = sat(p.life / p.max * 2) * (0.6 + 0.4 * Math.sin(p.t * 18));
      spr(s, x, y, scaleA(p.c, k), FX_ADD);
    } else if (p.k === 'puff') {
      const s = SPR['puff' + clamp(Math.round(p.s * (p.grow ? 1 + p.t * p.grow : 1)), 2, 5)]; spr(s, x, y, scaleA(p.c, a * (p.fade || 0.9)), p.emit ? FX_EMIT : 0);
    } else if (p.k === 'glow') {
      const s = p.s >= 24 ? SPR.glow32 : p.s >= 12 ? SPR.glow16 : SPR.glow8, k = p.s / (s.w / 2), w = s.w * k * (0.6 + 0.4 * a);
      quad(Math.round(x - w / 2), Math.round(y - w / 2), Math.round(w), Math.round(w), s.x, s.y, s.w, s.h, scaleA(p.c, a), FX_ADD);
    }
  }
}
// premultiply-friendly alpha scale of a packed colour
const scaleA = (c, a) => ((((c >>> 24) * sat(a)) & 255) << 24 | (c & 0xffffff)) >>> 0;
// a glow sprite at any size (additive), screen px: size is the radius
function glow(x, y, size, c) {
  const s = size >= 24 ? SPR.glow32 : size >= 12 ? SPR.glow16 : SPR.glow8, w = Math.round(size * 2);
  quad(Math.round(x - w / 2), Math.round(y - w / 2), w, w, s.x, s.y, s.w, s.h, c, FX_ADD);
}
function textW(str, k = 1) { return str.length * 4 * k; }
function drawText(str, x, y, c = WHITE, k = 1) {
  const w = textW(str, k); let cx = Math.round(x - w / 2);
  for (const ch of str) { const g = GLYPH[ch]; if (g) quad(cx, Math.round(y), g.w * k, g.h * k, g.x, g.y, g.w, g.h, c, FX_EMIT); cx += 4 * k; }
  return w;
}
function drawPops() {
  for (const q of POPS) {
    const a = q.t < q.life - q.fade ? 1 : sat((q.life - q.t) / q.fade), s = q.t < 0.12 ? 0.7 + q.t / 0.12 * 0.3 : 1;
    const k = q.k, w = textW(q.text, k), sx = q.screen ? q.x : q.x - CAM.x, sy = q.screen ? q.y : q.y - CAM.y, x = clamp(sx, w / 2 + 2, R.Vw - w / 2 - 2);
    drawText(q.text, x, sy - (1 - s) * 6, scaleA(q.c, a), k);
  }
}
