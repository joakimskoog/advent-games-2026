// =====================================================================================
//  Input. Keyboard: W/Up gas, S/Down brake then reverse, A D/Left Right steer, Space handbrake,
//  E (or Enter) collect / deliver, R reset. Touch: screen-fixed buttons; every finger is
//  hit-tested against them on every move, so a thumb can slide from Left to Right (or Gas to
//  Brake) without lifting. Buttons never depend on which way the van faces.
// =====================================================================================
const IN = {
  keys: Object.create(null), act: false, reset: false, touch: false, enabled: false, pointers: new Map(), held: new Set(), rects: [],
  init() {
    this.touch = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints > 0 && !(typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches));
    addEventListener('keydown', e => {
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys[e.code] = true;
      if (e.code === 'KeyE' || e.code === 'Enter') this.act = true;
      if (e.code === 'KeyR') this.reset = true;
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = Object.create(null); this.pointers.clear(); this.refresh(); });
    const layer = document.getElementById('pad');
    const down = e => {
      if (e.pointerType === 'mouse' && !this.touch) return;
      this.touch = true; document.body.classList.add('touch');
      e.preventDefault(); this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
      const hit = this.hit(e.clientX, e.clientY);
      if (hit === 'act') this.act = true; if (hit === 'reset') this.reset = true;
      this.refresh();
    };
    const move = e => { if (!this.pointers.has(e.pointerId)) return; e.preventDefault(); this.pointers.set(e.pointerId, [e.clientX, e.clientY]); this.refresh(); };
    const up = e => { if (!this.pointers.has(e.pointerId)) return; this.pointers.delete(e.pointerId); this.refresh(); };
    layer.addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: false });
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    layer.addEventListener('contextmenu', e => e.preventDefault());
    this.measure(); addEventListener('resize', () => this.measure());
  },
  measure() {
    this.rects = [];
    for (const el of document.querySelectorAll('#pad .btn')) { const r = el.getBoundingClientRect(); if (r.width) this.rects.push({ id: el.dataset.k, el, r }); }
  },
  hit(x, y) {
    let best = null, bd = 1e9;
    for (const b of this.rects) {
      if (b.el.classList.contains('off')) continue;
      const r = b.r, pad = b.id === 'act' || b.id === 'reset' ? 6 : 14;
      if (x < r.left - pad || x > r.right + pad || y < r.top - pad || y > r.bottom + pad) continue;
      const d = Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2); if (d < bd) { bd = d; best = b.id; }
    }
    return best;
  },
  refresh() {
    if (!this.rects.length) this.measure();
    const now = new Set(); for (const [, [x, y]] of this.pointers) { const h = this.hit(x, y); if (h) now.add(h); }
    for (const b of this.rects) b.el.classList.toggle('down', now.has(b.id));
    this.held = now;
  },
  // this frame's driving inputs
  drive() {
    if (!this.enabled) return { throttle: 0, brake: 0, steer: 0, hb: false };
    const k = this.keys, h = this.held;
    const gas = k.KeyW || k.ArrowUp || h.has('gas'), brk = k.KeyS || k.ArrowDown || h.has('brake');
    let steer = 0; if (k.KeyA || k.ArrowLeft || h.has('left')) steer -= 1; if (k.KeyD || k.ArrowRight || h.has('right')) steer += 1;
    return { throttle: gas ? 1 : 0, brake: brk ? 1 : 0, steer, hb: !!(k.Space || h.has('hb')) };
  },
  takeAct() { const a = this.act; this.act = false; return a && this.enabled; },
  takeReset() { const a = this.reset; this.reset = false; return a && this.enabled; },
};
