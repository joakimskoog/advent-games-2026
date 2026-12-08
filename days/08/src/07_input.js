// =====================================================================================
//  Input. Keys 1 / 2 / 3 deploy, 4 builds a cannon, Space calls Santa. The buttons
//  react on pointerdown (no click delay on phones). The camera is yours alone: drag the field
//  (with a flick it glides on), scroll the wheel, hold the arrow keys or A / D, or tap / drag
//  the minimap to jump there. It never moves by itself during a battle.
// =====================================================================================
const IN = { touch: false, drag: null, dragX: 0, dragT: 0, vx: 0, map: false, keys: { l: false, r: false } };
const PAN_SPEED = 240;                       // game pixels a second for held keys
function onMinimap(gx, gy) { const w = LAY.mapW, x0 = (R.Vw - w) / 2; return G.mode === 'play' && gx > x0 - 6 && gx < x0 + w + 6 && gy > LAY.mapY - 8 && gy < LAY.mapY + 16; }
function mapJump(gx) { const w = LAY.mapW, x0 = (R.Vw - w) / 2; CAM.x = camClamp((gx - x0) / w * FIELD.W - R.Vw / 2); CAM.vx = 0; }
function initInput() {
  IN.touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
  const setTouch = on => { IN.touch = on; document.body.classList.toggle('touch', on); controlsText(); };
  setTouch(IN.touch);
  window.addEventListener('pointerdown', e => {
    audioUnlock();
    if (e.pointerType === 'touch' && !IN.touch) setTouch(true);
    else if (e.pointerType === 'mouse' && IN.touch) setTouch(false);
  }, { passive: true, capture: true });
  for (const k of ORDER) {
    const b = $('b_' + k);
    b.addEventListener('pointerdown', e => { e.preventDefault(); tryDeploy(k); });
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  $('santa').addEventListener('pointerdown', e => { e.preventDefault(); trySanta(); });
  $('b_cannon').addEventListener('pointerdown', e => { e.preventDefault(); tryBuild(); });
  $('b_cannon').addEventListener('contextmenu', e => e.preventDefault());
  // the camera: drag the field (flick to glide), or tap / drag the minimap
  const cv = $('gl');
  cv.addEventListener('pointerdown', e => {
    if (G.mode !== 'play') return;
    const [gx, gy] = toGame(e.clientX, e.clientY);
    IN.drag = e.pointerId; IN.dragX = e.clientX; IN.dragT = performance.now(); IN.vx = 0; CAM.vx = 0;
    IN.map = onMinimap(gx, gy); if (IN.map) mapJump(gx);
  });
  window.addEventListener('pointermove', e => {
    if (IN.drag !== e.pointerId) return;
    if (IN.map) { mapJump(toGame(e.clientX, e.clientY)[0]); return; }
    const now = performance.now(), d = -(e.clientX - IN.dragX) / R.px, dt = Math.max(1, now - IN.dragT) / 1000;
    CAM.x = camClamp(CAM.x + d); IN.vx = lerp(IN.vx, d / dt, 0.5); IN.dragX = e.clientX; IN.dragT = now;
  }, { passive: true });
  const up = e => { if (IN.drag !== e.pointerId) return; IN.drag = null; if (!IN.map && performance.now() - IN.dragT < 90) CAM.vx = clamp(IN.vx, -900, 900); IN.map = false; };
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  window.addEventListener('wheel', e => { if (G.mode !== 'play') return; CAM.x = camClamp(CAM.x + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / R.px * 0.6); CAM.vx = 0; }, { passive: true });
  window.addEventListener('keyup', e => { const k = e.key; if (k === 'ArrowLeft' || k === 'a' || k === 'A') IN.keys.l = false; if (k === 'ArrowRight' || k === 'd' || k === 'D') IN.keys.r = false; });
  window.addEventListener('blur', () => { IN.keys.l = IN.keys.r = false; });
  window.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { IN.keys.l = true; e.preventDefault(); return; }
    if (k === 'ArrowRight' || k === 'd' || k === 'D') { IN.keys.r = true; e.preventDefault(); return; }
    if (e.repeat) return;
    if (G.mode === 'card' && (k === 'Enter' || k === ' ')) { e.preventDefault(); startGame(); return; }
    if (G.mode === 'results' && (k === 'Enter') && G.resT > 1.2) { e.preventDefault(); startGame(); return; }
    if (G.mode !== 'play') return;
    if (k === '1' || k === '2' || k === '3') { e.preventDefault(); tryDeploy(ORDER[+k - 1]); }
    else if (k === '4') { e.preventDefault(); tryBuild(); }
    else if (k === ' ' || k === 'Spacebar') { e.preventDefault(); trySanta(); }
  });
  document.addEventListener('gesturestart', e => e.preventDefault());
}
function controlsText() {
  $('ctl').innerHTML = IN.touch
    ? 'Tap the <b>unit buttons</b> to send troops · <b>Cannon</b> defends your workshop<br>Tap <b>Santa</b> when he lights up to call him in · <b>drag</b> the field or tap the minimap to look around'
    : '<b>1</b> Elf · <b>2</b> Snowman · <b>3</b> Reindeer · <b>4</b> Cannon · <b>Space</b> Call Santa<br><b>←/→</b>, A/D, drag or scroll to move the camera · click the minimap to jump';
  $('go').textContent = IN.touch ? 'Tap to start' : 'Click to start';
}
