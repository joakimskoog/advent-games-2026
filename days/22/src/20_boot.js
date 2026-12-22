// ---- start: paint the art, set up the first hour behind the start card
function boot() {
  initGL(); buildArt(); uploadAtlas();
  loadProgress();
  newHour(0, SEED);
  resize();
  snowInit(46);
  initInput();
  $('coinI').src = ICON.coin;
  $('toys').innerHTML = TOYS.map(k => `<img alt="" src="${ICON[k]}">`).join('') + `<img alt="" src="${ICON.box}">`;
  controlsText();
  const relayout = () => { resize(); camPlace(); hudPlace(); };
  hudPlace(); if (document.fonts) document.fonts.ready.then(hudPlace);
  window.addEventListener('resize', () => { relayout(); setTimeout(relayout, 250); });
  if (DEV && window.devHook) window.devHook();
  requestAnimationFrame(frame);
}
boot();
