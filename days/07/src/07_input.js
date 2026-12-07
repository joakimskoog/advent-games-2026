// =====================================================================================
//  Input: point and shoot, the same on every screen. Desktop: the mouse is the light gun,
//  click to shoot, hold for rapid fire (R reloads early, for those who like to). Touch: tap a
//  target to shoot it, hold and slide to keep firing; the shot goes where the finger is.
//  Reloads are automatic; the shotgun and the star blast come out of presents.
// =====================================================================================
const IN = { ax: 0, ay: 0, fire: false, fireEdge: false, reload: false, touch: false, drag: null, fingers: new Map(), moved: false, any: false };
function initInput() {
  IN.ax = window.innerWidth / 2; IN.ay = window.innerHeight / 2;
  IN.touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  const setTouch = on => { IN.touch = on; document.body.classList.toggle('touch', on); applyControlsText(); };
  setTouch(IN.touch);
  const cv = $('gl');
  const onField = t => t === cv || (t.closest && t.closest('#pops, #hud, #cross'));
  window.addEventListener('pointerdown', e => {
    audioUnlock();
    if (e.pointerType === 'touch') { if (!IN.touch) setTouch(true); }
    else if (IN.touch && e.pointerType === 'mouse') setTouch(false);
    if (!onField(e.target)) return;
    if (e.pointerType !== 'touch') { IN.ax = e.clientX; IN.ay = e.clientY; IN.any = true; if (e.button === 0) { IN.fire = true; IN.fireEdge = true; } return; }
    // the newest finger is the trigger: aim jumps to it and it fires at once
    IN.fingers.set(e.pointerId, [e.clientX, e.clientY]);
    IN.drag = e.pointerId; IN.ax = e.clientX; IN.ay = e.clientY; IN.fire = true; IN.fireEdge = true; IN.any = true; IN.moved = true;
  }, { passive: true });
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') { if (!IN.fingers.has(e.pointerId)) return; IN.fingers.set(e.pointerId, [e.clientX, e.clientY]); if (e.pointerId !== IN.drag) return; }
    IN.ax = clamp(e.clientX, 2, window.innerWidth - 2); IN.ay = clamp(e.clientY, 2, window.innerHeight - 2); IN.moved = true;
  }, { passive: true });
  const up = e => {
    if (e.pointerType !== 'touch') { if (e.button === 0) IN.fire = false; return; }
    IN.fingers.delete(e.pointerId);
    if (e.pointerId !== IN.drag) return;
    // another finger still down takes over the trigger; otherwise stop firing
    const next = [...IN.fingers.keys()].pop();
    if (next === undefined) { IN.drag = null; IN.fire = false; } else { IN.drag = next; [IN.ax, IN.ay] = IN.fingers.get(next); }
  };
  window.addEventListener('pointerup', up, { passive: true }); window.addEventListener('pointercancel', up, { passive: true });
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('blur', () => { IN.fire = false; IN.drag = null; IN.fingers.clear(); });
  window.addEventListener('keydown', e => {
    audioUnlock();
    if (e.repeat) return;
    if (e.code === 'KeyR') IN.reload = true;
    else if (e.code === 'Space') e.preventDefault();
    else if (e.code === 'Enter') { const b = document.querySelector('.cardx:not(.hide) button'); if (b) b.click(); }
  });
}
function applyControlsText() {
  $('ctl').innerHTML = (IN.touch
    ? '<b>Tap</b> a target to shoot it · <b>hold</b> for rapid fire'
    : '<b>Mouse</b> to aim · <b>click</b> to shoot · <b>hold</b> for rapid fire')
    + '<br>Pop presents for a <b>shotgun</b>, a <b>star blast</b> or <b>hot cocoa</b>';
  $('go').textContent = IN.touch ? 'Tap to start' : 'Click to start';
}
// consume one-shot inputs
function takeInput() { const o = { fireEdge: IN.fireEdge, reload: IN.reload }; IN.fireEdge = IN.reload = false; return o; }
