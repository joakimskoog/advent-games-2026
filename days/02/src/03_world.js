// =====================================================================================
//  The slope: one hand-shaped run from the summit to the village square
// =====================================================================================
// Each section: length (m), average drop per metre, hill amplitude (m), hill wavelength (m).
const SECTIONS = [
  { name: 'Summit',          len: 40,  drop: .04, amp: 0,   wl: 60 },
  { name: 'First glide',     len: 220, drop: .24, amp: 2.2, wl: 52 },
  { name: 'Little kickers',  len: 260, drop: .30, amp: 4.5, wl: 62 },
  { name: 'The long drop',   len: 170, drop: .38, amp: 2.0, wl: 95 },
  { name: 'Rolling meadow',  len: 300, drop: .27, amp: 6.5, wl: 66 },
  { name: 'Big air',         len: 300, drop: .30, amp: 7.5, wl: 92 },
  { name: 'Forest run',      len: 240, drop: .22, amp: 4.0, wl: 58 },
  { name: 'Final plunge',    len: 110, drop: .42, amp: 1.5, wl: 60 },
  { name: 'Village square',  len: 140, drop: .00, amp: 0,   wl: 70 },
];
const STEP = .25;
function buildSlope() {
  let total = 0; const starts = [];
  for (const s of SECTIONS) { starts.push(total); total += s.len; }
  const n = Math.ceil(total / STEP) + 1, ys = new Float32Array(n);
  const param = (x, k) => { // blend section parameters over 45 m around each boundary
    let i = 0; while (i < SECTIONS.length - 1 && x >= starts[i + 1]) i++;
    let v = SECTIONS[i][k];
    if (i < SECTIONS.length - 1) v = lerp(v, SECTIONS[i + 1][k], sstep(starts[i + 1] - 45, starts[i + 1], x));
    return v;
  };
  let base = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    const x = i * STEP, drop = param(x, 'drop'), amp = param(x, 'amp'), wl = param(x, 'wl');
    ys[i] = base + amp * (Math.cos(ph) - 1) * .5 * 2;
    base -= drop * STEP; ph += TAU / wl * STEP;
  }
  // light smoothing so blends never leave a crease
  for (let pass = 0; pass < 3; pass++) for (let i = 2; i < n - 2; i++) ys[i] = (ys[i - 2] + 2 * ys[i - 1] + 3 * ys[i] + 2 * ys[i + 1] + ys[i + 2]) / 9;
  const finish = total - 120;
  const at = x => ys[Math.round(x / STEP)];
  // gaps: a straight run-up, a frozen creek you have to jump, then a steeper landing hill that blends back into the slope
  const gaps = GAPS.map(g => {
    // `drop` lowers the far bank; a creek with `to` lands on a short ramp that meets the slope exactly at `to` (the last one drops you into the square)
    const a0 = g.x - 34, y0 = at(a0), lip = y0 - RUNUP * 34, far = lip - RUNUP * g.w * .3 - (g.drop || 0), x1 = g.x + g.w, b1 = g.to || x1 + 80, land = clamp((far - at(b1)) / (b1 - x1), .3, .65), bl = g.to ? x1 + (b1 - x1) * .55 : x1 + 42;
    for (let i = Math.round(a0 / STEP); i <= Math.round(b1 / STEP); i++) {
      const x = i * STEP;
      if (x < g.x) ys[i] = lerp(ys[i], y0 - RUNUP * (x - a0), sstep(a0, a0 + 20, x));
      else if (x <= x1) ys[i] = lip - DEPTH;
      else ys[i] = lerp(far - land * (x - x1), ys[i], sstep(bl, b1, x));
    }
    return { x0: g.x, x1, w: g.w, lip, far, bottom: lip - DEPTH };
  });
  return { ys, n, len: total, finish, starts, gaps };
}
const GAPS = [{ x: 205, w: 6 }, { x: 430, w: 8 }, { x: 625, w: 9 }, { x: 860, w: 9 }, { x: 1105, w: 11 }, { x: 1230, w: 10 }, { x: 1430, w: 8 }, { x: 1586, w: 13, to: 1640, drop: 3 }];
const RUNUP = .2, DEPTH = 9; // run-up grade and creek depth (m); the landing hill's grade meets the slope 80 m on
const SLOPE = buildSlope();
// presents hanging in the air, each on the arc of a good jump (x, height above the snow or the creek's lip)
const PICKUPS = [[91.4, 2.48], [204.6, 3.67], [263.7, 2.72], [430, 3.67], [471.5, 3.93], [625, 3.69], [667.1, 3.99], [859.7, 3.68], [905.2, 3.93], [1045.8, 3.58], [1105, 3.52], [1163.1, 3.78], [1229.7, 3.68], [1429.7, 3.69], [1586, 2.7]]
  .map(([x, h]) => { const g = gapAt(x); return { x, y: (g ? g.lip : groundY(x)) + h }; });
function gapAt(x, pad = 0) { for (const g of SLOPE.gaps) if (x >= g.x0 - pad && x <= g.x1 + pad) return g; return null; }
function groundY(x) {
  const f = clamp(x, 0, SLOPE.len - .001) / STEP, i = Math.floor(f), t = f - i, ys = SLOPE.ys, g = gapAt(x, STEP);
  if (g) return x < g.x0 ? ys[i] : x > g.x1 ? ys[i + 1] : g.bottom; // sheer creek walls, no ramp into them
  return lerp(ys[i], ys[Math.min(i + 1, SLOPE.n - 1)], t) + (x < 0 ? -x * .04 : 0);
}
// slope of the snow under x, never mixing in a creek wall
function groundSlope(x) {
  let a = x - .6, b = x + .6; const g = gapAt(a) || gapAt(b);
  if (g && !gapAt(x)) { if (x < g.x0) b = Math.min(b, g.x0 - .01); else a = Math.max(a, g.x1 + .01); }
  return (groundY(b) - groundY(a)) / (b - a);
}
function sectionAt(x) { let i = 0; while (i < SECTIONS.length - 1 && x >= SLOPE.starts[i + 1]) i++; return SECTIONS[i]; }
// pine trees along the run, placed once (behind the sled line and a few in front)
const TREES = (() => {
  const r = new RNG(1225), out = []; let x = 8;
  while (x < SLOPE.len - 20) {
    const fin = x > SLOPE.finish - 40 || gapAt(x, 3);
    if (!fin && r.next() < .72) out.push({ x, s: r.range(.75, 1.5), d: r.range(.4, 2.4), front: r.next() < .12, hue: r.next() });
    x += r.range(4, 15) * (sectionAt(x).name === 'Forest run' ? .45 : 1);
  }
  return out;
})();
