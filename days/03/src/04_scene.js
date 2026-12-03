// =====================================================================================
//  Scene: the backdrop plus objects drawn in order of their base y (lower on the page is
//  in front). Still objects are baked once; animated ones, and still ones reacting to a
//  poke, are redrawn each frame. Particles (snow puffs, snowballs) sit on top.
// =====================================================================================
const Scene = { objs: [], byId: {}, backdrop: null, fx: [], bubbles: [], lights: [] };
const BAKE = new Brush(4096);
// a fresh page: no objects, no particles, no speech bubbles
function sceneReset(seed) {
  Scene.objs.length = 0; Scene.byId = {}; Scene.later = []; Scene.fx.length = 0; Scene.rng = new RNG(seed);
  for (const b of Scene.bubbles) if (b.el) b.el.remove();
  Scene.bubbles.length = 0;
}
// o: { id, x, y, z?, draw(b, t, o), anim?, dur?, poke?(o, wx, wy, t), hit?: [x0, y0, x1, y1] relative to (x, y), kind? }
function addObj(o) {
  if (o.z == null) o.z = o.y;
  o.rt = -99; o.busy = -1; o.dur = o.dur || 1;
  BAKE.clear(); BAKE.reset(); BAKE.bounds(); o.draw(BAKE, 0, o);
  o.rel = [BAKE.bx0 - o.x, BAKE.by0 - o.y, BAKE.bx1 - o.x, BAKE.by1 - o.y];
  if (!o.anim) o.chunk = BAKE.bake();
  Scene.objs.push(o); if (o.id) Scene.byId[o.id] = o;
  return o;
}
// redraw a still object's baked look after its settings change (a door set ajar)
function rebake(o) { if (o.anim) return; BAKE.clear(); BAKE.reset(); BAKE.bounds(); o.draw(BAKE, 0, o); o.chunk = BAKE.bake(); }
const objBB = o => [o.x + o.rel[0] - (o.anim ? 12 : 0), o.y + o.rel[1] - (o.anim ? 12 : 0), o.x + o.rel[2] + (o.anim ? 12 : 0), o.y + o.rel[3] + (o.anim ? 12 : 0)];
// world-space hit box: explicit hit (relative) or the drawn bounds, shrunk a little
function objHit(o) { if (o.hit) return [o.x + o.hit[0], o.y + o.hit[1], o.x + o.hit[2], o.y + o.hit[3]]; const b = objBB(o), m = o.anim ? 13 : 2; return [b[0] + m, b[1] + m, b[2] - m, b[3] - m]; }
// reaction progress 0..1 while a poke animation runs, else -1
const reactK = (o, t) => { const k = (t - o.rt) / o.dur; return k >= 0 && k < 1 ? k : -1; };
function pokeObj(o, wx, wy, t) {
  const r = o.poke ? o.poke(o, wx, wy, t) : false;
  if (r !== false) { o.rt = t; o.busy = Math.max(o.busy, t + o.dur); }
  return r;
}
// a house's true outline: walls below, a roof narrowing from the eaves (eaveY, half width rb) up to
// roofY (half width rt). The air beside a sloped roof is not the house, so folk there can be poked.
function houseHit(wx, wy, tol, x, hw, top, bottom, roofY, eaveY, rb, rt) {
  if (wy > bottom + tol || wy < roofY - tol) return false;
  if (wy >= top - tol && Math.abs(wx - x) <= hw + tol) return true;
  if (wy > eaveY + tol) return false;
  const k = clamp((wy - roofY) / (eaveY - roofY), 0, 1);
  return Math.abs(wx - x) <= lerp(rt, rb, k) + tol;
}
// the front-most object under a world point (tol in world units widens the boxes for fingers).
// o.shape(o, wx, wy, tol), when given, narrows the box to the object's real outline.
function pickObj(wx, wy, tol) {
  let best = null;
  for (const o of Scene.objs) {
    if (!o.poke || o.hidden) continue; const h = objHit(o);
    if (wx < h[0] - tol || wx > h[2] + tol || wy < h[1] - tol || wy > h[3] + tol) continue;
    if (o.shape && !o.shape(o, wx, wy, tol)) continue;
    // a point inside the box (not only inside the tolerance) wins over a nearer miss
    const inside = o.shape ? o.shape(o, wx, wy, 0) : wx >= h[0] && wx <= h[2] && wy >= h[1] && wy <= h[3];
    const score = (inside ? 1e6 : 0) + o.z + (o.pickBias || 0);
    // equal scores: the later object is drawn on top (the depth sort is stable), so it wins
    if (!best || score >= best.score) best = { o, score };
  }
  return best && best.o;
}
// ---- particles: soft watercolour blobs that drift, fall and fade
function puff(x, y, n, o = {}) {
  const rng = Scene.rng;
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, TAU), sp = rng.range(.3, 1) * (o.speed || 30);
    Scene.fx.push({ x: x + rng.range(-1, 1) * (o.spread || 4), y: y + rng.range(-1, 1) * (o.spread || 4) * .6, vx: Math.cos(a) * sp + (o.vx || 0), vy: Math.sin(a) * sp * .7 + (o.vy || -12),
      r: rng.range(.6, 1) * (o.r || 3), g: o.g ?? 30, life: rng.range(.7, 1.2) * (o.life || 1), age: 0, c: o.c || P.snow, grow: o.grow ?? 1.2, ink: o.ink || 0, drag: o.drag ?? 1.5 });
  }
}
function stepFX(dt) {
  const fx = Scene.fx;
  for (let i = fx.length - 1; i >= 0; i--) {
    const p = fx[i]; p.age += dt; if (p.age >= p.life) { fx.splice(i, 1); continue; }
    p.vy += p.g * dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt;
  }
}
function drawFX(b) {
  b.reset();
  for (const p of Scene.fx) {
    const k = p.age / p.life, r = p.r * (1 + k * p.grow), a = (1 - k) * (1 - k) * (p.c.length > 3 ? p.c[3] : 1);
    if (p.ink) b.ell(p.x, p.y, r, r, withA(p.c, Math.min(1, a * 1.5)), p.ink);
    else b.wash(SHAPE.ell, p.x, p.y, r, r, withA(p.c, a), r * .5);
  }
}
// ---- speech bubbles: DOM labels pinned to a world point
function say(wx, wy, text, cls = '', dur = 1.8) {
  const host = document.getElementById('bubbles'); if (!host) return;
  for (const b of Scene.bubbles) if (Math.abs(b.wx - wx) < 30 && Math.abs(b.wy - wy) < 30) b.until = 0;
  const el = document.createElement('div'); el.className = 'bubble ' + cls; el.textContent = text; host.appendChild(el);
  Scene.bubbles.push({ el, wx, wy, until: Scene.t + dur, born: Scene.t });
}
function placeBubbles(cam, W, H) {
  for (let i = Scene.bubbles.length - 1; i >= 0; i--) {
    const b = Scene.bubbles[i];
    if (Scene.t > b.until + .3) { b.el.remove(); Scene.bubbles.splice(i, 1); continue; }
    const sx = (b.wx - cam.x) * cam.z + W / 2, sy = (b.wy - cam.y) * cam.z + H / 2;
    const half = b.el.offsetWidth / 2 + 8;
    b.el.style.left = clamp(sx, half, W - half) + 'px'; b.el.style.top = Math.max(sy, b.el.offsetHeight + 8) + 'px';
    b.el.style.opacity = Scene.t > b.until ? 0 : Scene.t - b.born < .02 ? 0 : 1;
  }
}
// ---- the frame: backdrop, visible objects by depth, particles
function drawScene(b, t, view) {
  b.clear(); b.reset(); b.chunk(Scene.backdrop);
  if (Scene.sky) { Scene.sky(b, t); b.reset(); }
  const vis = Scene.vis || (Scene.vis = []); vis.length = 0;
  for (const o of Scene.objs) {
    if (o.hidden) continue; const bb = objBB(o);
    if (bb[2] < view[0] || bb[0] > view[2] || bb[3] < view[1] || bb[1] > view[3]) continue;
    vis.push(o);
  }
  vis.sort((a, c) => a.z - c.z);
  for (const o of vis) {
    if (o.anim || o.live || t < o.busy) { b.reset(); o.draw(b, t, o); }
    else b.chunk(o.chunk);
  }
  drawFX(b);
  if (Scene.over) { b.reset(); Scene.over(b, t); b.reset(); }
  Scene.visible = vis.length;
}
