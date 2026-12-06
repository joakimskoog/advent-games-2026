// Boot: touch devices get "Tap to start" and swipe instructions; then the first board and the frame loop.
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) {
  $('go').textContent = 'Tap to start';
  $('ctl').innerHTML = '<b>Swipe anywhere</b> to slide the tiles · <b>&#x21bb;</b> restarts';
  $('mute').title = 'Sound on/off';
}
layout(); initSnow(); newGame();
if (window.devHook) window.devHook();
requestAnimationFrame(loop);
