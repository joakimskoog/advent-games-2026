// =====================================================================================
//  Camera and input: drag (coasts on release), pinch, wheel, double-tap, WASD/arrows, Q/E.
//  The camera is a centre in world units and a zoom in CSS pixels per world unit.
// =====================================================================================
const Cam = { x: 800, y: 640, z: 1.5, vx: 0, vy: 0, tz: 0, ax: 0, ay: 0, w: 1, h: 1 };
const zDefault = () => Math.min(2, Math.max(1.6, Math.sqrt(Cam.w * Cam.h) / 520));
function camLimits() { const zmin = Math.max(Cam.w / WORLD.w, Cam.h / WORLD.h, .7); return [zmin, Math.max(zmin * 1.6, 4.6)]; }
function camClampPos(x, y, z) {
  const hw = Cam.w / 2 / z, hh = Cam.h / 2 / z;
  return [hw * 2 >= WORLD.w ? WORLD.w / 2 : clamp(x, hw, WORLD.w - hw), hh * 2 >= WORLD.h ? WORLD.h / 2 : clamp(y, hh, WORLD.h - hh)];
}
const s2w = (sx, sy) => [Cam.x + (sx - Cam.w / 2) / Cam.z, Cam.y + (sy - Cam.h / 2) / Cam.z];
function zoomAround(sx, sy, nz) { const [wx, wy] = s2w(sx, sy); Cam.z = nz; Cam.x = wx - (sx - Cam.w / 2) / nz; Cam.y = wy - (sy - Cam.h / 2) / nz; }
function zoomTo(sx, sy, tz) { Cam.tz = tz; Cam.ax = sx; Cam.ay = sy; }
function camView(margin = 40) { const hw = Cam.w / 2 / Cam.z, hh = Cam.h / 2 / Cam.z; return [Cam.x - hw - margin, Cam.y - hh - margin, Cam.x + hw + margin, Cam.y + hh + margin]; }
const Input = { ptrs: new Map(), drag: null, pinch: null, keys: new Set(), lastTap: null, onTap: null, enabled: false, taps: 0, pans: 0, zooms: 0 };
function setupInput(canvas) {
  // gesture timing uses the events' own timestamps, so a slow frame doesn't turn a flick into a stop
  const I = Input, ts = e => e.timeStamp / 1000;
  const startDrag = (p, t) => { I.drag = { id: p.id, lx: p.x, ly: p.y, samples: [[t, p.x, p.y]] }; };
  canvas.addEventListener('pointerdown', e => {
    if (!I.enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: ts(e), type: e.pointerType, multi: I.ptrs.size > 0 };
    I.ptrs.set(e.pointerId, p); Cam.vx = Cam.vy = 0; Cam.tz = 0;
    if (I.ptrs.size === 1) startDrag(p, ts(e));
    else if (I.ptrs.size === 2) {
      for (const q of I.ptrs.values()) q.multi = true;
      const [a, b] = [...I.ptrs.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      I.pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: Cam.z, w: s2w(mx, my) }; I.drag = null;
    }
    canvas.classList.add('drag');
  }, { passive: false });
  canvas.addEventListener('pointermove', e => {
    const p = I.ptrs.get(e.pointerId); if (!p) return; e.preventDefault();
    p.x = e.clientX; p.y = e.clientY;
    if (I.pinch && I.ptrs.size >= 2) {
      const [a, b] = [...I.ptrs.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, [zmin, zmax] = camLimits();
      const nz = clamp(I.pinch.z0 * Math.hypot(a.x - b.x, a.y - b.y) / I.pinch.d0, zmin * .8, zmax * 1.25);
      Cam.z = nz; Cam.x = I.pinch.w[0] - (mx - Cam.w / 2) / nz; Cam.y = I.pinch.w[1] - (my - Cam.h / 2) / nz;
      I.zooms++;
    } else if (I.drag && I.drag.id === e.pointerId) {
      let dx = (p.x - I.drag.lx) / Cam.z, dy = (p.y - I.drag.ly) / Cam.z; I.drag.lx = p.x; I.drag.ly = p.y;
      // rubber band: moving further past the edge of the page is resisted
      const [cx, cy] = camClampPos(Cam.x, Cam.y, Cam.z);
      if ((Cam.x - cx) * -dx > 0) dx *= .35; if ((Cam.y - cy) * -dy > 0) dy *= .35;
      Cam.x -= dx; Cam.y -= dy;
      I.drag.samples.push([ts(e), p.x, p.y]); if (I.drag.samples.length > 8) I.drag.samples.shift();
      if (Math.hypot(p.x - p.x0, p.y - p.y0) > 9) I.pans++;
    }
  }, { passive: false });
  const end = e => {
    const p = I.ptrs.get(e.pointerId); if (!p) return;
    I.ptrs.delete(e.pointerId);
    const moved = Math.hypot(p.x - p.x0, p.y - p.y0), tnow = ts(e), dur = tnow - p.t0;
    if (I.drag && I.drag.id === e.pointerId && e.type !== 'pointercancel') {
      const s = I.drag.samples, last = s[s.length - 1]; let first = s[0];
      for (const q of s) if (last[0] - q[0] < .1) { first = q; break; }
      const dt = last[0] - first[0];
      if (dt > .012 && tnow - last[0] < .08 && moved > 9) { Cam.vx = -(last[1] - first[1]) / dt / Cam.z; Cam.vy = -(last[2] - first[2]) / dt / Cam.z; const sp = Math.hypot(Cam.vx, Cam.vy) * Cam.z, mx = 3200; if (sp > mx) { Cam.vx *= mx / sp; Cam.vy *= mx / sp; } }
    }
    if (!p.multi && moved < 10 && dur < .5 && e.type !== 'pointercancel' && I.onTap) {
      const lt = I.lastTap;
      const dbl = p.type !== 'mouse' && lt && tnow - lt.t < .34 && Math.hypot(lt.x - p.x, lt.y - p.y) < 30;
      I.lastTap = dbl ? null : { t: tnow, x: p.x, y: p.y };
      I.taps++; I.onTap(p.x, p.y, dbl);
    }
    if (I.ptrs.size < 2) I.pinch = null;
    if (I.ptrs.size === 1) startDrag([...I.ptrs.values()][0], tnow); else if (!I.ptrs.size) { I.drag = null; canvas.classList.remove('drag'); }
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('lostpointercapture', end);
  canvas.addEventListener('wheel', e => {
    if (!I.enabled) return; e.preventDefault();
    const [zmin, zmax] = camLimits(), k = Math.exp(-e.deltaY * (e.deltaMode === 1 ? .06 : .0022) * (e.ctrlKey ? 2.5 : 1));
    zoomTo(e.clientX, e.clientY, clamp((Cam.tz || Cam.z) * k, zmin, zmax)); I.zooms++;
  }, { passive: false });
  addEventListener('keydown', e => { if (!I.enabled) return; const k = keyName(e); if (k) { I.keys.add(k); e.preventDefault(); } });
  addEventListener('keyup', e => { const k = keyName(e); if (k) I.keys.delete(k); });
  addEventListener('blur', () => I.keys.clear());
  for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault());
  addEventListener('touchmove', e => e.preventDefault(), { passive: false });
}
function keyName(e) {
  switch (e.code) {
    case 'KeyW': case 'ArrowUp': return 'up'; case 'KeyS': case 'ArrowDown': return 'down';
    case 'KeyA': case 'ArrowLeft': return 'left'; case 'KeyD': case 'ArrowRight': return 'right';
    case 'KeyQ': case 'Minus': case 'NumpadSubtract': return 'out'; case 'KeyE': case 'Equal': case 'NumpadAdd': return 'in';
    default: return null;
  }
}
function camUpdate(dt) {
  const [zmin, zmax] = camLimits(), I = Input, K = I.keys;
  if (Cam.tz) { const nz = damp(Cam.z, Cam.tz, 10, dt); zoomAround(Cam.ax, Cam.ay, nz); if (Math.abs(nz - Cam.tz) < .0015 * Cam.tz) { zoomAround(Cam.ax, Cam.ay, Cam.tz); Cam.tz = 0; } }
  const kx = (K.has('right') ? 1 : 0) - (K.has('left') ? 1 : 0), ky = (K.has('down') ? 1 : 0) - (K.has('up') ? 1 : 0), kz = (K.has('in') ? 1 : 0) - (K.has('out') ? 1 : 0);
  if (kx || ky) { const sp = 620 / Cam.z; Cam.vx = damp(Cam.vx, kx * sp, 8, dt); Cam.vy = damp(Cam.vy, ky * sp, 8, dt); I.pans++; }
  if (kz) { Cam.tz = 0; zoomAround(Cam.w / 2, Cam.h / 2, clamp(Cam.z * Math.exp(kz * 1.7 * dt), zmin, zmax)); I.zooms++; }
  if (!I.drag && !I.pinch) {
    Cam.x += Cam.vx * dt; Cam.y += Cam.vy * dt;
    if (!kx && !ky) { const k = Math.exp(-3.6 * dt); Cam.vx *= k; Cam.vy *= k; if (Math.hypot(Cam.vx, Cam.vy) * Cam.z < 4) Cam.vx = Cam.vy = 0; }
    if (!Cam.tz && (Cam.z < zmin - 1e-4 || Cam.z > zmax + 1e-4)) { const pv = I.lastPinchMid || [Cam.w / 2, Cam.h / 2]; zoomTo(pv[0], pv[1], clamp(Cam.z, zmin, zmax)); }
    const [cx, cy] = camClampPos(Cam.x, Cam.y, Cam.z);
    if (cx !== Cam.x) { Cam.x = damp(Cam.x, cx, 9, dt); if ((Cam.x - cx) * Cam.vx > 0) Cam.vx *= .6; }
    if (cy !== Cam.y) { Cam.y = damp(Cam.y, cy, 9, dt); if ((Cam.y - cy) * Cam.vy > 0) Cam.vy *= .6; }
  }
}
