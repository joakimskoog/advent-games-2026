// =====================================================================================
//  Input. Keyboard: A/D or left/right carve (and spin in the air), W/S or up/down flip in the air
//  (up: backflip, down: frontflip), Space pops: tap to hop, hold to charge, let go to pop; R restarts.
//  Touch: hold the left or right half of the screen to carve or spin (a small dead zone in the middle;
//  slide across to switch); in the air, swipe a finger up or down and hold it there to flip (that
//  finger then stops steering until it lifts or the rider lands; if it touched down in this air only
//  moments ago, the spin goes back to where it was when the finger touched, instead of finishing); the big JUMP button bottom right
//  charges and pops. Nothing needs two fingers at once (a spin and a flip together can use two).
//  The game smooths the raw steer value into a carve.
// =====================================================================================
const IN = { kl: false, kr: false, ku: false, kd: false, kj: false, tj: false, jumpEdge: false, restart: false, touch: false, ptr: new Map(), jumpPtr: null, steer: 0, any: false, bot: null };
const DEAD = 0.06, FLIP_DEAD = 24, SWIPE_UNDO = 300;   // flip swipe: CSS pixels, mostly vertical; ms
function initInput() {
  IN.touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  const setTouch = on => { IN.touch = on; document.body.classList.toggle('touch', on); applyControlsText(); };
  setTouch(IN.touch);
  const jb = $('jump');
  const side = x => { const f = x / window.innerWidth - 0.5; return f < -DEAD ? -1 : f > DEAD ? 1 : 0; };
  window.addEventListener('pointerdown', e => {
    audioUnlock();
    if (e.pointerType === 'touch') { if (!IN.touch) setTouch(true); }
    else if (IN.touch && e.pointerType === 'mouse') setTouch(false);
    if (e.target === jb || (e.target.closest && e.target.closest('.cardx'))) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    IN.ptr.set(e.pointerId, { side: side(e.clientX), x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, f: false, t0: performance.now(), air0: !!(G.P && !G.P.ground), spin0: G.P && G.P.air ? G.P.air.spin : 0 }); IN.any = true;
  }, { passive: true });
  window.addEventListener('pointermove', e => { const p = IN.ptr.get(e.pointerId); if (p) { p.side = side(e.clientX); p.x = e.clientX; p.y = e.clientY; } }, { passive: true });
  const up = e => { IN.ptr.delete(e.pointerId); };
  window.addEventListener('pointerup', up, { passive: true }); window.addEventListener('pointercancel', up, { passive: true });
  jb.addEventListener('pointerdown', e => { audioUnlock(); IN.tj = true; IN.jumpEdge = true; IN.jumpPtr = e.pointerId; IN.any = true; jb.classList.add('down'); try { jb.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); });
  const jup = e => { if (e.pointerId !== IN.jumpPtr) return; IN.tj = false; IN.jumpPtr = null; jb.classList.remove('down'); };
  jb.addEventListener('pointerup', jup); jb.addEventListener('pointercancel', jup); jb.addEventListener('lostpointercapture', jup);
  // the page is the game: no scrolling, pinch-zoom, long-press menus or double-tap zoom
  const stop = e => { if (e.cancelable && !(e.target.closest && e.target.closest('.cardx button'))) e.preventDefault(); };
  for (const ev of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, stop, { passive: false });
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('blur', () => { IN.kl = IN.kr = IN.ku = IN.kd = IN.kj = IN.tj = false; IN.ptr.clear(); });
  const key = (e, down) => {
    const c = e.code;
    if (c === 'ArrowLeft' || c === 'KeyA') IN.kl = down;
    else if (c === 'ArrowRight' || c === 'KeyD') IN.kr = down;
    else if (c === 'ArrowUp' || c === 'KeyW') { IN.ku = down; e.preventDefault(); }
    else if (c === 'ArrowDown' || c === 'KeyS') { IN.kd = down; e.preventDefault(); }
    else if (c === 'Space') {
      e.preventDefault();
      if (down && !e.repeat) { const b = document.querySelector('.cardx:not(.hide) button'); if (b && G.mode !== 'play') { b.click(); return; } IN.jumpEdge = true; }
      IN.kj = down;
    }
    else if (c === 'KeyR' && down && !e.repeat) IN.restart = true;
    else if (c === 'Enter' && down) { const b = document.querySelector('.cardx:not(.hide) button'); if (b) b.click(); }
    else return;
    IN.any = true;
  };
  window.addEventListener('keydown', e => { audioUnlock(); key(e, true); });
  window.addEventListener('keyup', e => key(e, false));
}
function applyControlsText() {
  $('ctl').innerHTML = IN.touch
    ? '<b>Hold left or right</b> to carve · <b>JUMP</b>: hold on a kicker, let go to pop<br>In the air <b>hold a side</b> to spin, <b>swipe up or down</b> to flip, <b>let go</b> to land straight'
    : '<b>A / D</b> or <b>← →</b> carve · <b>Space</b>: hold on a kicker, let go to pop<br>In the air <b>← →</b> spin, <b>↑ ↓</b> flip, <b>let go</b> to land straight · <b>R</b> restart';
  $('go').textContent = IN.touch ? 'Tap to start' : 'Press Space to start';
}
// the raw controls this frame: steer -1 (left) .. 1 (right), flip -1 (front) .. 1 (back), jump held, edges consumed
function readInput() {
  if (IN.bot) { const b = IN.bot; const o = { steer: b.steer, flip: b.flip || 0, jump: b.jump, jumpEdge: b.jump && !b.was, restart: false }; b.was = b.jump; IN.jumpEdge = false; IN.restart = false; return o; }
  let s = (IN.kr ? 1 : 0) - (IN.kl ? 1 : 0), f = (IN.ku ? 1 : 0) - (IN.kd ? 1 : 0);
  const ground = !G.P || G.P.ground, now = performance.now(); let undo = null;
  for (const p of IN.ptr.values()) {
    // on the snow a finger only steers, and its swipe anchor follows it; in the air a mostly vertical swipe flips
    if (ground) { p.f = false; p.air0 = false; p.x0 = p.x; p.y0 = p.y; }
    else {
      const dy = p.y0 - p.y, dx = p.x - p.x0;
      if (!p.f && Math.abs(dy) > FLIP_DEAD && Math.abs(dy) > 1.2 * Math.abs(dx)) { p.f = true; if (p.air0 && now - p.t0 < SWIPE_UNDO) undo = p.spin0; }
      if (p.f && Math.abs(dy) > FLIP_DEAD * 0.6) f += Math.sign(dy);
    }
    if (!p.f) s += p.side;
  }
  const o = { steer: clamp(s, -1, 1), flip: clamp(f, -1, 1), undoSpin: undo, jump: IN.kj || IN.tj, jumpEdge: IN.jumpEdge, restart: IN.restart };
  IN.jumpEdge = false; IN.restart = false;
  return o;
}
