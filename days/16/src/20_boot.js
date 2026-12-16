// ---- start: paint the art, lay out the runway, the team idling behind the start card
function boot() {
  initGL(); buildArt(); uploadAtlas();
  loadBest();
  resize(); layout();
  snowInit(G.snow);
  initInput();
  const relayout = () => { resize(); layout(); PARTS.length = 0; };
  window.addEventListener('resize', () => { relayout(); setTimeout(relayout, 250); });
  if (DEV && window.devHook) window.devHook();
  requestAnimationFrame(frame);
}
boot();
