// =====================================================================================
//  Input. Keyboard: WASD or arrows skate (up = up the screen), Space held to crouch and let go
//  to jump, E to help whoever's asking, R for fresh ice, Esc to pause. Touch: a floating stick (put a thumb down anywhere
//  on the left part of the screen and drag; screen-relative, so it never depends on which way
//  you face), a big round jump button bottom right (hold, let go), a help button above it (only
//  there when someone near you needs a hand), a pause button and a fresh ice button top right.
// =====================================================================================
const IN = {
  keys: Object.create(null), esc: false, touch: false, enabled: false, stick: null, sx: 0, sy: 0, R: 56, btn: null, fresh: false, pause: false, talk: false, any: false,
  init() {
    this.touch = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints > 0 && !(typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches));
    addEventListener('keydown', e => {
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys[e.code] = true; this.any = true;
      if (e.code === 'KeyR') this.fresh = true;
      if (e.code === 'KeyE' && this.enabled) this.talk = true;
      if (e.code === 'Escape' || e.code === 'KeyP') this.esc = true;
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = Object.create(null); this.release(); this.btn = null; });
    const pad = document.getElementById('pad'), base = document.getElementById('stick'), knob = document.getElementById('knob'), jb = document.getElementById('b-jump');
    this.base = base; this.knob = knob;
    const down = e => {
      if (e.pointerType === 'mouse' && !this.touch) return;
      this.touch = true; document.body.classList.add('touch'); this.any = true;
      const id = e.target.closest && e.target.closest('.btn') ? e.target.closest('.btn').id : '';
      if (id === 'b-jump') { e.preventDefault(); this.btn = e.pointerId; jb.classList.add('down'); return; }
      if (id === 'b-pause') { e.preventDefault(); this.pause = true; return; }
      if (id === 'b-help') { e.preventDefault(); this.talk = true; flash(e.target.closest('.btn')); return; }
      if (id === 'b-fresh') { e.preventDefault(); this.fresh = true; flash(e.target.closest('.btn')); return; }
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
    const up = e => { if (this.stick && e.pointerId === this.stick.id) this.release(); if (e.pointerId === this.btn) { this.btn = null; jb.classList.remove('down'); } };
    pad.addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: false });
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    pad.addEventListener('contextmenu', e => e.preventDefault());
    function flash(el) { el.classList.add('down'); setTimeout(() => el.classList.remove('down'), 140); }
  },
  moveKnob(x, y) { this.knob.style.transform = `translate(${x}px, ${y}px)`; },
  release() { this.stick = null; this.sx = this.sy = 0; if (this.base) this.base.classList.remove('on'); },
  // this frame's stick (x right, y up the screen) and whether the jump button is held
  read() {
    if (!this.enabled) return { sx: 0, sy: 0, jump: false };
    const k = this.keys; let x = 0, y = 0;
    if (k.KeyA || k.ArrowLeft) x -= 1; if (k.KeyD || k.ArrowRight) x += 1; if (k.KeyW || k.ArrowUp) y += 1; if (k.KeyS || k.ArrowDown) y -= 1;
    const jump = !!(k.Space || k.KeyJ || k.ShiftLeft || k.ShiftRight) || this.btn !== null;
    if (x || y) { const l = Math.hypot(x, y); return { sx: x / l, sy: y / l, jump }; }
    return { sx: this.sx, sy: this.sy, jump };
  },
  takeEsc() { const a = this.esc; this.esc = false; return a; },
  takePause() { const a = this.pause; this.pause = false; return a; },
  takeTalk() { const a = this.talk; this.talk = false; return a && this.enabled; },
  takeFresh() { const a = this.fresh; this.fresh = false; return a && this.enabled; },
};
