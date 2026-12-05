// =====================================================================================
//  The one hand-built map: a winding snowy road through toy town to the tree in the square.
//  Map space is landscape (u east, v south); the road comes in from below the bottom edge
//  at the left, so it never crosses the sky band on either orientation, and the bottom-right
//  corner stays free for the Next wave button.
//  Layout maps map space to the screen, transposing it on portrait screens.
// =====================================================================================
const MAP = {
  W: 1100, H: 760, ROAD: 66, PAD_R: 40,
  // road control points (Catmull-Rom); the first one is far below the screen so the parade walks on
  ctrl: [[150, 1300], [150, 760], [160, 560], [175, 330], [250, 160], [380, 120], [455, 230], [445, 420], [500, 590], [640, 620], [700, 470], [660, 300], [730, 150], [860, 140], [905, 260], [935, 360]],
  tree: [990, 395], plazaR: 118, clock: [1050, 215],
  pads: [[269, 311], [78, 421], [246, 557], [607, 439], [543, 250], [824, 289], [784, 498], [119, 219]],
};
// sampled road: points with cumulative length
const PATH = (() => {
  const c = MAP.ctrl, pts = [];
  for (let i = 0; i < c.length - 1; i++) {
    const p0 = c[Math.max(i - 1, 0)], p1 = c[i], p2 = c[i + 1], p3 = c[Math.min(i + 2, c.length - 1)];
    const n = i === 0 ? 24 : 18;
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c2, d) => .5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (-a + 3 * b - 3 * c2 + d) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  pts.push(c[c.length - 1].slice());
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, len, total: len[len.length - 1] };
})();
// where the road enters the visible map (the parade's first 540 units are below the screen)
PATH.edge = (() => { for (let i = 0; i < PATH.pts.length; i++) if (PATH.pts[i][1] <= MAP.H + 40) return PATH.len[i]; return 0; })();
// position and direction at arc length s; writes into out [x, y, dx, dy]
function pathAt(s, out) {
  const L = PATH.len, p = PATH.pts; s = clamp(s, 0, PATH.total);
  let lo = 0, hi = L.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; }
  const seg = L[hi] - L[lo] || 1, t = (s - L[lo]) / seg, a = p[lo], b = p[hi];
  out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; out[2] = (b[0] - a[0]) / seg; out[3] = (b[1] - a[1]) / seg;
  return out;
}
// distance from a point to the road centreline (for layout checks and prop placement)
function roadDist(x, y) {
  let best = 1e9; const p = PATH.pts;
  for (let i = 1; i < p.length; i++) {
    const ax = p[i - 1][0], ay = p[i - 1][1], bx = p[i][0], by = p[i][1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1), d = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (d < best) best = d;
  }
  return best;
}
// how much road (in units, visible part only) lies within range r of a point: a pad's coverage
function coverage(x, y, r) {
  let n = 0; const o = [0, 0, 0, 0];
  for (let s = PATH.edge; s < PATH.total; s += 4) { pathAt(s, o); if (Math.hypot(o[0] - x, o[1] - y) <= r) n += 4; }
  return n;
}

// ---- scenery: houses, pines and lamps, seeded and kept clear of the road, the pads and the square
const PROPS = (() => {
  const out = [], rng = new RNG(1224);
  const clear = (x, y, r) => roadDist(x, y) > MAP.ROAD / 2 + r && MAP.pads.every(p => Math.hypot(p[0] - x, p[1] - y) > MAP.PAD_R + r + 14)
    && Math.hypot(x - MAP.tree[0], y - MAP.tree[1]) > MAP.plazaR + r && Math.hypot(x - MAP.clock[0], y - MAP.clock[1]) > 70 + r
    && out.every(o => Math.hypot(o.x - x, o.y - y) > o.r + r + 6);
  // hand-placed houses first (the edges of town), then lamps along the road, then pines fill in
  const houses = [[60, 70, 0], [380, 690, 1], [560, 70, 2], [870, 690, 0], [1060, 600, 1], [-80, 620, 2], [1180, 380, 0], [-90, 300, 1], [700, 760, 2], [330, -10, 0], [1000, 40, 2]];
  for (const [x, y, k] of houses) if (clear(x, y, 52)) out.push({ kind: 'house', x, y, r: 52, k, seed: out.length * 13 + 5 });
  const o = [0, 0, 0, 0]; let side = 1;
  for (let s = PATH.edge + 90; s < PATH.total - 120; s += 300) {
    pathAt(s, o); side = -side; const x = o[0] - o[3] * 74 * side, y = o[1] + o[2] * 74 * side;
    if (clear(x, y, 12) && roadDist(x, y) > MAP.ROAD / 2 + 34) out.push({ kind: 'lamp', x, y, r: 12, seed: out.length * 7 + 1 });
  }
  for (let i = 0; i < 900 && out.length < 70; i++) {
    const x = rng.range(-260, MAP.W + 260), y = rng.range(-20, MAP.H + 200), r = rng.range(20, 30);
    if (clear(x, y, r)) out.push({ kind: 'pine', x, y, r, s: r / 25, seed: i * 31 + 7 });
  }
  return out;
})();

// ---- layout: map space to screen (CSS px); portrait screens transpose the map
const LAY = { portrait: false, s: 1, ox: 0, oy: 0, horizon: 0, W: 1, H: 1 };
let SX = 0, SY = 0;
function layout(W, H) {
  const pt = H > W * 1.05, mw = pt ? MAP.H : MAP.W, mh = pt ? MAP.W : MAP.H;
  const top = clamp(H * .1, 34, 110), side = clamp(W * .01, 4, 24), bottom = 6;
  const aw = W - side * 2, ah = H - top - bottom, s = Math.min(aw / mw, ah / mh);
  LAY.portrait = pt; LAY.s = s; LAY.W = W; LAY.H = H;
  LAY.ox = (W - mw * s) / 2; LAY.oy = top + (ah - mh * s) / 2;
  LAY.horizon = LAY.oy - 26 * s;
}
function toScr(u, v) { if (LAY.portrait) { SX = LAY.ox + v * LAY.s; SY = LAY.oy + u * LAY.s; } else { SX = LAY.ox + u * LAY.s; SY = LAY.oy + v * LAY.s; } }
// screen back to map space (taps)
function toMap(x, y) { const a = (x - LAY.ox) / LAY.s, b = (y - LAY.oy) / LAY.s; return LAY.portrait ? [b, a] : [a, b]; }
// a map-space direction as screen x sign (for facing)
const scrDX = (du, dv) => LAY.portrait ? dv : du;
const scrDY = (du, dv) => LAY.portrait ? du : dv;
