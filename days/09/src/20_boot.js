// ---- start
function boot() {
  initGL(); buildModels(); initInput();
  const W = buildWorld();
  uploadStatic(0, W.near.f32, W.near.chunks); uploadStatic(1, W.far.f32, W.far.chunks); uploadFar(W.peaks); uploadBulbs(new Float32Array(BULBS));
  window.addEventListener('resize', resize);
  $('go').addEventListener('click', startGame);
  $('again').addEventListener('click', startGame);
  $('dayN').textContent = 'Day ' + DAY; $('resDay').textContent = 'Day ' + DAY + ' · Results';
  resetAttract();
  if (DEV && window.devHook) window.devHook();
  requestAnimationFrame(frame);
}
boot();
