// =====================================================================================
//  Input. Keyboard: arrows or WASD steer (up climbs), Space drops. Mouse: move to steer, click drops.
//  Touch: a stick appears wherever the steering thumb lands; past its rim it follows the thumb, so turning back
//  always answers at once. DROP is the big button, and any second finger anywhere drops too.
//  C.x: -1 left .. 1 right, C.y: -1 dive .. 1 climb.
// =====================================================================================
const STICK = 58, IN = { touch: false, k: {}, mode: 'keys', mx: 0, my: 0, moved: 0, drop: 0, stick: null, inv: 1, sx: 0, sy: 0, bot: null };
const curve = v => { const a = Math.abs(v), d = .08; return a < d ? 0 : Math.sign(v) * Math.pow((Math.min(1, a) - d) / (1 - d), 1.35); };
function initInput() {
  const setTouch = on => { IN.touch = on; document.body.classList.toggle('touch', on); controlsText(); };
  setTouch(matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches);
  try { IN.inv = localStorage.getItem('d24-inv') === '1' ? -1 : 1; } catch (e) {}
  const btn = $('drop'), press = () => { IN.drop = 1; btn.classList.add('down'); setTimeout(() => btn.classList.remove('down'), 110); };
  const place = () => { const s = IN.stick, el = $('stick'); el.classList.toggle('on', !!s); if (s) { el.style.transform = `translate(${s.x0}px,${s.y0}px)`; $('knob').style.transform = `translate(${s.x - s.x0}px,${s.y - s.y0}px)`; } };
  window.addEventListener('pointerdown', e => {
    audioUnlock(); if (e.pointerType === 'touch') { if (!IN.touch) setTouch(true); } else if (IN.touch) setTouch(false);
    if (e.target.closest && e.target.closest('.cardx, #mute')) return;
    if (G.mode !== 'play') return;
    if (e.pointerType !== 'touch') { if (e.button === 0) { IN.drop = 1; } return; }
    if (e.target === btn || btn.contains(e.target) || IN.stick) { press(); return; }
    IN.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; place();
  }, { passive: true });
  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch') { IN.moved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); if (IN.moved > 40) IN.mode = 'mouse'; const k = Math.min(innerWidth, innerHeight) * .42; IN.mx = clamp((e.clientX - innerWidth / 2) / k, -1, 1); IN.my = clamp((innerHeight / 2 - e.clientY) / k, -1, 1); return; }
    const s = IN.stick; if (!s || e.pointerId !== s.id) return; s.x = e.clientX; s.y = e.clientY;
    const dx = s.x - s.x0, dy = s.y - s.y0, d = Math.hypot(dx, dy); if (d > STICK) { const k = (d - STICK) / d; s.x0 += dx * k; s.y0 += dy * k; } place();
  }, { passive: true });
  const up = e => { if (IN.stick && e.pointerId === IN.stick.id) { IN.stick = null; place(); } };
  window.addEventListener('pointerup', up, { passive: true }); window.addEventListener('pointercancel', up, { passive: true });
  const stop = e => { if (e.cancelable && !(e.target.closest && e.target.closest('button'))) e.preventDefault(); };
  for (const ev of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, stop, { passive: false });
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('blur', () => { IN.k = {}; IN.stick = null; place(); });
  const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
  window.addEventListener('keydown', e => {
    audioUnlock(); const k = KEYS[e.code]; if (k) { IN.k[k] = true; IN.mode = 'keys'; IN.moved = 0; e.preventDefault(); return; }
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (e.repeat) return; if (G.mode === 'play') { if (e.code === 'Space') IN.drop = 1; } else { const b = document.querySelector('.cardx:not(.hide) .big'); if (b) b.click(); } }
    else if (e.code === 'KeyR' && !e.repeat && G.mode === 'play') startGame(); else if (e.code === 'KeyM' && !e.repeat) toggleMute(); else if (e.code === 'KeyI' && !e.repeat) flipInv();
  });
  window.addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) IN.k[k] = false; });
}
function flipInv() { IN.inv = -IN.inv; try { localStorage.setItem('d24-inv', IN.inv < 0 ? '1' : '0'); } catch (e) {} controlsText(); }
function toggleMute() { AU.mute = !AU.mute; if (AU.master) AU.master.gain.value = AU.mute ? 0 : .8; $('mute').classList.toggle('off', AU.mute); }
function controlsText() {
  const u = IN.inv > 0;
  $('ctl').innerHTML = IN.touch ? `<b>Drag</b> anywhere to steer, <b>${u ? 'up' : 'down'}</b> to climb, <b>${u ? 'down' : 'up'}</b> to dive<br><b>DROP</b> (or a second finger) lets a present go`
    : `<b>Arrows</b> or <b>WASD</b> steer, <b>${u ? '↑' : '↓'}</b> climbs, <b>${u ? '↓' : '↑'}</b> dives, <b>Space</b> drops<br>or steer with the <b>mouse</b> and <b>click</b> to drop`;
  $('go').textContent = IN.touch ? 'Tap to fly' : 'Press Space to fly'; $('inv').textContent = u ? 'Up climbs · change' : 'Up dives · change';
}
function readInput() {
  let x = (IN.k.r ? 1 : 0) - (IN.k.l ? 1 : 0), y = (IN.k.u ? 1 : 0) - (IN.k.d ? 1 : 0);
  if (IN.touch) { const s = IN.stick; x = s ? curve((s.x - s.x0) / (STICK * .84)) : 0; y = s ? curve((s.y0 - s.y) / (STICK * .84)) : 0; }
  else if (IN.mode === 'mouse' && !x && !y) { x = curve(IN.mx); y = curve(IN.my); }
  const o = { x, y: y * IN.inv, drop: !!IN.drop }; IN.drop = 0; return o;
}
