// ---- start
function boot() {
  initGL(); initInput();
  const world = buildWorld(); addProps(); uploadStatic(world);
  uploadLights(new Float32Array(BULBS));
  spawnProps();
  window.addEventListener('resize', () => { resize(); hud.dirty = true; });
  $('go').addEventListener('click', startGame);
  $('contB').addEventListener('click', continueRun);
  $('again').addEventListener('click', startGame);
  if (DEV && window.devHook) window.devHook();
  requestAnimationFrame(frame);
}
boot();
