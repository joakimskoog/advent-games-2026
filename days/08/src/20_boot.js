// ---- start: paint the art, build the HUD icons, run a quiet bot battle behind the start card
function boot() {
  initGL(); buildArt(); uploadAtlas(); initInput(); layout();
  for (const k of ORDER) sprToCanvas(SPR[k + '0'].walk[0], $('b_' + k).querySelector('canvas'));
  sprToCanvas(SPR.cannon0, $('b_cannon').querySelector('canvas')); sprToCanvas(SPR.candy, $('candyI')); sprToCanvas(SPR.santa0.walk[0], $('santaI'));
  newBattle(77, { attract: true, bot0: true }); G.side[1].candy = 60;
  CAM.x = camClamp(0);
  window.addEventListener('resize', () => { resize(); layout(); });
  $('go').addEventListener('click', startGame);
  $('again').addEventListener('click', () => { if (G.resT > 0.8) startGame(); });
  if (DEV && window.devHook) window.devHook();
  requestAnimationFrame(frame);
}
boot();
