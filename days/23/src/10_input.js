// =====================================================================================
//  Input. Desktop: W A S D, mouse look (pointer lock, or the bare mouse), Shift to tiptoe, E / Space /
//  mouse button held to deliver. Keyboard alone: arrows walk and turn. Phone: a stick on the
//  left, swipe on the right to look, a Tiptoe switch and one big Hold button.
// =====================================================================================
const IN = {
  k: Object.create(null), lx: 0, ly: 0, locked: false, touch: false, stick: null, look: null, on: false, tipOn: false, actHeld: false, mouseHeld: false, skip: 0, mx: null, edge: 0,
  lock(c) { if (this.locked || this.touch || !c.requestPointerLock) return; try { const p = c.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(e => { if (e && e.name === 'NotSupportedError') { const q = c.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } }); } catch (e) {} },
  setTouch(v) { this.touch = v; document.body.classList.toggle('touch', v); },
  setTip(v) { this.tipOn = v; document.getElementById('tip').classList.toggle('on', v); },
  clear() { this.k = Object.create(null); this.actHeld = this.mouseHeld = false; this.lx = this.ly = 0; this.mx = null; this.edge = 0; this.endStick(); this.look = null; document.getElementById('act').classList.remove('down'); },
  endStick() { this.stick = null; for (const i of ['stick', 'knob']) document.getElementById(i).classList.remove('on'); },
  init(cv) {
    this.setTouch(matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches));
    addEventListener('keydown', e => { if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; this.k[e.code] = true; if (this.touch && /^(Key|Arrow)/.test(e.code)) this.setTouch(false); if (e.code === 'KeyC') this.setTip(!this.tipOn); if (this.onKey) this.onKey(e.code); if (this.on && !this.locked && e.code !== 'Escape' && e.code !== 'KeyP') this.lock(cv); });
    addEventListener('keyup', e => { this.k[e.code] = false; }); addEventListener('blur', () => { this.clear(); if (this.onBlur) this.onBlur(); });
    cv.addEventListener('mousedown', e => { if (!this.on || this.touch) return; this.lock(cv); this.mouseHeld = true; }); addEventListener('mouseup', () => { this.mouseHeld = false; }); document.addEventListener('mouseleave', () => { this.mx = null; this.edge = 0; });
    addEventListener('mousemove', e => { if (!this.on || this.touch) return; if (this.locked) { if (this.skip > 0) { this.skip--; return; } if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return; this.lx += e.movementX * .0019; this.ly += e.movementY * .0019; } else { if (this.mx) { this.lx += (e.clientX - this.mx[0]) * .003; this.ly += (e.clientY - this.mx[1]) * .003; } this.mx = [e.clientX, e.clientY]; const z = Math.min(70, innerWidth * .08); this.edge = e.clientX > innerWidth - z ? 1 : e.clientX < z ? -1 : 0; } });
    document.addEventListener('pointerlockchange', () => { const w = this.locked; this.locked = document.pointerLockElement === cv; this.skip = 1; this.mx = null; this.edge = 0; if (w && !this.locked) { this.mouseHeld = false; if (this.onUnlock) this.onUnlock(); } });
    const L = document.getElementById('touch'), sb = document.getElementById('stick'), kn = document.getElementById('knob'), mv = (el, x, y) => { el.style.transform = `translate(${x}px, ${y}px)`; };
    addEventListener('touchstart', () => { if (!this.touch) this.setTouch(true); }, { passive: true });
    L.addEventListener('pointerdown', e => { if (!this.on) return; e.preventDefault(); if (e.clientX < innerWidth * .46 && !this.stick) { this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }; mv(sb, e.clientX, e.clientY); mv(kn, e.clientX, e.clientY); sb.classList.add('on'); kn.classList.add('on'); } else if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { L.setPointerCapture(e.pointerId); } catch (err) {} });
    L.addEventListener('pointermove', e => { const s = this.stick, l = this.look; if (s && s.id === e.pointerId) { const dx = e.clientX - s.ox, dy = e.clientY - s.oy, d = Math.hypot(dx, dy) || 1, m = Math.min(d, 58); s.x = dx / d * m / 58; s.y = dy / d * m / 58; mv(kn, s.ox + s.x * 58, s.oy + s.y * 58); } else if (l && l.id === e.pointerId) { this.lx += (e.clientX - l.x) * .0068; this.ly += (e.clientY - l.y) * .0052; l.x = e.clientX; l.y = e.clientY; } });
    const end = e => { if (this.stick && this.stick.id === e.pointerId) this.endStick(); if (this.look && this.look.id === e.pointerId) this.look = null; }; L.addEventListener('pointerup', end); L.addEventListener('pointercancel', end);
    const a = document.getElementById('act'), t = document.getElementById('tip'); a.addEventListener('pointerdown', e => { e.preventDefault(); this.actHeld = true; a.classList.add('down'); try { a.setPointerCapture(e.pointerId); } catch (err) {} }); for (const v of ['pointerup', 'pointercancel']) a.addEventListener(v, () => { this.actHeld = false; a.classList.remove('down'); }); t.addEventListener('pointerdown', e => { e.preventDefault(); this.setTip(!this.tipOn); });
    for (const el of [a, t, L]) el.addEventListener('contextmenu', e => e.preventDefault());
  },
  // Without the pointer lock (the browser can refuse it) the mouse still looks, and at the edge of the window the view keeps turning.
  // this tick's wishes; arrows turn, so the whole game plays on the keyboard alone
  read() {
    const k = this.k; let mx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), my = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0); const s = this.stick; if (s) { const d = Math.hypot(s.x, s.y); if (d > .14) { mx += s.x; my -= s.y; } }
    return { mx, my, tip: this.tipOn !== !!(k.ShiftLeft || k.ShiftRight), act: !!(k.KeyE || k.Space || k.Enter) || this.actHeld || this.mouseHeld, turn: (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), edge: this.locked ? 0 : this.edge };
  },
  takeLook() { const r = [this.lx, this.ly]; this.lx = this.ly = 0; return r; },
};
