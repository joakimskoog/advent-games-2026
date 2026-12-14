// =====================================================================================
//  Input. Keyboard: WASD or arrows walk (up = up the screen), E or Space interact, Esc closes
//  a caption or pauses. Touch: a floating stick (put a thumb down anywhere on the left part of
//  the screen and drag; it is screen-relative, so it never depends on which way you face), a
//  big round action button bottom right that shows the verb, and a pause button top right.
// =====================================================================================
const IN = {
  keys: Object.create(null), act: false, esc: false, touch: false, enabled: false, stick: null, sx: 0, sy: 0, R: 56,
  init() {
    this.touch = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints > 0 && !(typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches));
    addEventListener('keydown', e => {
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys[e.code] = true;
      if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') this.act = true;
      if (e.code === 'Escape' || e.code === 'KeyP') this.esc = true;
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = Object.create(null); this.release(); });
    const pad = document.getElementById('pad'), base = document.getElementById('stick'), knob = document.getElementById('knob');
    this.base = base; this.knob = knob;
    const down = e => {
      if (e.pointerType === 'mouse' && !this.touch) return;
      this.touch = true; document.body.classList.add('touch');
      const id = e.target.closest && e.target.closest('.btn') ? e.target.closest('.btn').id : '';
      if (id === 'b-act') { e.preventDefault(); this.act = true; flash(e.target.closest('.btn')); return; }
      if (id === 'b-pause') { e.preventDefault(); this.pause = true; return; }
      if (this.stick || e.clientX > innerWidth * .62) return;
      e.preventDefault();
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY };
      base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.classList.add('on'); this.moveKnob(0, 0);
    };
    const move = e => {
      const s = this.stick; if (!s || e.pointerId !== s.id) return; e.preventDefault();
      let dx = e.clientX - s.x, dy = e.clientY - s.y; const l = Math.hypot(dx, dy), R = this.R;
      if (l > R * 1.6) { s.x = e.clientX - dx / l * R * 1.6; s.y = e.clientY - dy / l * R * 1.6; base.style.left = s.x + 'px'; base.style.top = s.y + 'px'; dx = e.clientX - s.x; dy = e.clientY - s.y; }   // the base follows a long drag
      const m = Math.min(1, Math.hypot(dx, dy) / R), a = Math.atan2(dy, dx);
      this.sx = m < .12 ? 0 : Math.cos(a) * m; this.sy = m < .12 ? 0 : -Math.sin(a) * m;
      this.moveKnob(Math.cos(a) * m * R, Math.sin(a) * m * R);
    };
    const up = e => { if (this.stick && e.pointerId === this.stick.id) this.release(); };
    pad.addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: false });
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    pad.addEventListener('contextmenu', e => e.preventDefault());
    function flash(el) { el.classList.add('down'); setTimeout(() => el.classList.remove('down'), 140); }
  },
  moveKnob(x, y) { this.knob.style.transform = `translate(${x}px, ${y}px)`; },
  release() { this.stick = null; this.sx = this.sy = 0; if (this.base) this.base.classList.remove('on'); },
  // this frame's stick: x right, y up the screen
  move() {
    if (!this.enabled) return { sx: 0, sy: 0 };
    const k = this.keys; let x = 0, y = 0;
    if (k.KeyA || k.ArrowLeft) x -= 1; if (k.KeyD || k.ArrowRight) x += 1; if (k.KeyW || k.ArrowUp) y += 1; if (k.KeyS || k.ArrowDown) y -= 1;
    if (x || y) { const l = Math.hypot(x, y); return { sx: x / l, sy: y / l }; }
    return { sx: this.sx, sy: this.sy };
  },
  takeAct() { const a = this.act; this.act = false; return a && this.enabled; },
  takeEsc() { const a = this.esc; this.esc = false; return a; },
  takePause() { const a = this.pause; this.pause = false; return a; },
};
