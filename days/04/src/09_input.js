// =====================================================================================
//  Input. Desktop: W A S D (or arrows), mouse look with pointer lock (drag-look when the
//  lock is refused), E to interact, Shift to run (chase only). Touch: a floating stick on
//  the left, swipe to look on the right, one contextual Interact button, Run for the chase.
// =====================================================================================
const IN = {
  keys: Object.create(null), lookX: 0, lookY: 0, act: false, run: false, locked: false, wasLocked: false, drag: null,
  touch: false, stick: null, look: null, sx: 0, sy: 0, runHeld: false, enabled: false,
  MOUSE: .0014, TOUCH: .0068, STICK_R: 58, SPIKE: 150, skip: 0,
  // pointer lock with raw mouse input where the browser has it (no acceleration, no spikes), plain lock where not
  lock(canvas) {
    if (this.locked || !canvas.requestPointerLock) return;
    const plain = () => { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} };
    try { const p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(plain); } catch (e) { plain(); }
  },
  init(canvas, layer) {
    this.touch = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
    addEventListener('keydown', e => {
      if (e.repeat) return;
      this.keys[e.code] = true; if (e.code === 'KeyE' || e.code === 'Enter') this.act = true;
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = Object.create(null); });
    // mouse: pointer lock when allowed, else drag to look
    canvas.addEventListener('mousedown', e => {
      if (!this.enabled || this.touch) return;
      this.lock(canvas);
      this.drag = { x: e.clientX, y: e.clientY };
    });
    addEventListener('mouseup', () => { this.drag = null; });
    addEventListener('mousemove', e => {
      if (!this.enabled || this.touch) return;
      if (this.locked) {
        // the first move after locking can carry the jump to the centre, and Chrome on Windows now and then reports one bogus
        // move of hundreds of pixels: either would spin you round, so both are dropped
        if (this.skip > 0) { this.skip--; return; }
        if (Math.abs(e.movementX) > this.SPIKE || Math.abs(e.movementY) > this.SPIKE) return;
        this.lookX += e.movementX * this.MOUSE; this.lookY += e.movementY * this.MOUSE;
      }
      else if (this.drag) { this.lookX += (e.clientX - this.drag.x) * this.MOUSE * 1.4; this.lookY += (e.clientY - this.drag.y) * this.MOUSE * 1.4; this.drag.x = e.clientX; this.drag.y = e.clientY; }
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas; this.skip = 1;
      if (this.locked) this.wasLocked = true; else if (this.wasLocked && this.onUnlock) this.onUnlock();
    });
    // touch: the layer over the canvas takes the stick and the look; buttons sit above it
    const kn = document.getElementById('knob'), base = document.getElementById('stick');
    layer.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      this.touch = true; if (!this.enabled) return; e.preventDefault();
      if (e.clientX < innerWidth * .45 && !this.stick) {
        this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0 };
        base.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; kn.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; base.classList.add('on'); kn.classList.add('on');
      } else if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { layer.setPointerCapture(e.pointerId); } catch (err) {}
    });
    layer.addEventListener('pointermove', e => {
      const s = this.stick, l = this.look;
      if (s && e.pointerId === s.id) {
        let dx = e.clientX - s.ox, dy = e.clientY - s.oy; const d = Math.hypot(dx, dy), R = this.STICK_R;
        if (d > R * 1.25) { s.ox += dx * (1 - R * 1.25 / d); s.oy += dy * (1 - R * 1.25 / d); dx = e.clientX - s.ox; dy = e.clientY - s.oy; base.style.transform = `translate(${s.ox}px, ${s.oy}px)`; }
        const dd = Math.hypot(dx, dy), m = Math.min(dd, R); s.dx = dd ? dx / dd * m / R : 0; s.dy = dd ? dy / dd * m / R : 0;
        kn.style.transform = `translate(${s.ox + s.dx * R}px, ${s.oy + s.dy * R}px)`;
      } else if (l && e.pointerId === l.id) {
        const dx = e.clientX - l.x, dy = e.clientY - l.y; l.x = e.clientX; l.y = e.clientY;
        const acc = 1 + Math.min(1, Math.abs(dx) / 30) * .5;               // quick flicks turn a little further
        this.lookX += dx * this.TOUCH * acc; this.lookY += dy * this.TOUCH;
      }
    });
    const end = e => {
      if (this.stick && e.pointerId === this.stick.id) { this.stick = null; base.classList.remove('on'); kn.classList.remove('on'); }
      if (this.look && e.pointerId === this.look.id) this.look = null;
    };
    layer.addEventListener('pointerup', end); layer.addEventListener('pointercancel', end);
    const act = document.getElementById('act'), run = document.getElementById('run');
    act.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.touch = e.pointerType !== 'mouse' || this.touch; this.act = true; act.classList.add('down'); });
    act.addEventListener('pointerup', () => act.classList.remove('down')); act.addEventListener('pointercancel', () => act.classList.remove('down'));
    run.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.runHeld = true; run.classList.add('down'); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) run.addEventListener(ev, () => { this.runHeld = false; run.classList.remove('down'); });
  },
  // movement axes this frame: strafe (right +), forward (+)
  axes() {
    const k = this.keys; let mx = 0, my = 0;
    if (k.KeyW || k.ArrowUp) my += 1; if (k.KeyS || k.ArrowDown) my -= 1; if (k.KeyD || k.ArrowRight) mx += 1; if (k.KeyA || k.ArrowLeft) mx -= 1;
    if (this.stick) { const s = this.stick, d = Math.hypot(s.dx, s.dy); if (d > .12) { const m = (d - .12) / .88 / d; mx += s.dx * m; my -= s.dy * m; } }
    this.run = !!(k.ShiftLeft || k.ShiftRight) || this.runHeld;
    return [mx, my];
  },
  takeLook() { const x = this.lookX, y = this.lookY; this.lookX = this.lookY = 0; return [x, y]; },
  takeAct() { const a = this.act; this.act = false; return a; },
};
