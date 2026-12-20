// ---- start: paint the art, lay out the first sack, waiting behind the start card
function boot() {
  initGL(); buildArt(); uploadAtlas();
  loadProgress();
  loadLevel(firstToPlay());
  resize(); layout();
  G.vis = S.L.pieces.map((p, j) => { const [x, y] = trayXY(j); return { x, y, cs: TC, pop: 1, hop: 0, flash: 0 }; });
  snowInit(G.snow);
  initInput();
  const relayout = () => { resize(); layout(); PARTS.length = 0; };
  window.addEventListener('resize', () => { relayout(); setTimeout(relayout, 250); });
  if (DEV && window.devHook) window.devHook();
  requestAnimationFrame(frame);
}
boot();
