// ---- start: paint the art, lay out the night, waiting behind the start card
function boot() {
  initGL(); buildArt(); uploadAtlas();
  loadProgress();
  newNight(SEED);
  resize();
  snowInit(90);
  initInput();
  camUpdate(0, true);
  const relayout = () => { resize(); camUpdate(0, true); };
  window.addEventListener('resize', () => { relayout(); setTimeout(relayout, 250); });
  if (DEV && window.devHook) window.devHook();
  requestAnimationFrame(frame);
}
boot();
