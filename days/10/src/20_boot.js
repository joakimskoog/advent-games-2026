// ---- start: paint the art, lay out the room, stack the deck in the middle of the board behind the start card
function boot() {
  initGL(); buildArt(); uploadAtlas();
  resize(); layout();
  deal(1); resetView(); snowInit(G.snow);
  initInput();
  sprToCanvas(SPR.restart, $('restartI'));
  const relayout = () => { resize(); layout(); PARTS.length = 0; };
  window.addEventListener('resize', () => { relayout(); setTimeout(relayout, 250); });
  $('go').addEventListener('click', startGame);
  $('again').addEventListener('click', () => { if (G.resT > 0.6) restartGame(); });
  if (DEV && window.devHook) window.devHook();
  requestAnimationFrame(frame);
}
boot();
