// ---- start: paint the art, the first street waiting behind the start card
function boot() {
  initGL(); buildArt();
  loadProgress();
  initInput();
  G.W = makeWorld(firstToPlay()); paintStreetArt(G.W); uploadAtlas(); G.vis.lit = G.W.houses.map(() => 0);
  resize(); layout(); camUpdate(0, true);
  snowInit(G.snow);
  const relayout = () => { resize(); layout(); };
  window.addEventListener('resize', () => { relayout(); setTimeout(relayout, 250); });
  if (DEV && window.devHook) window.devHook();
  requestAnimationFrame(frame);
}
boot();
