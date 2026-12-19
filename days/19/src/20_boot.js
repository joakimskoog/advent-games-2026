// ---- start: paint the art, the first sleigh waiting behind the start card
function boot() {
  initGL(); buildArt(); uploadAtlas();
  loadProgress();
  initInput();
  G.W = makeWorld(firstToPlay(), G.seedBase);
  resize(); layout();
  snowInit(G.snow);
  const relayout = () => { resize(); layout(); };
  window.addEventListener('resize', () => { relayout(); setTimeout(relayout, 250); });
  if (DEV && window.devHook) window.devHook();
  requestAnimationFrame(frame);
}
boot();
