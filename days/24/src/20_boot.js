// ---- start
initGL(); buildModels(); aliveModels(); initInput(); { const W = buildWorld(); uploadStatic(0, W[0]); uploadStatic(1, W[1], 420); uploadStatic(2, W[2], 4000); uploadStatic(3, W[3], 40); uploadStatic(4, W[4], 40); }
window.addEventListener('resize', resize);
if (DEV && window.devHook) window.devHook();
$('go').addEventListener('click', () => startGame()); $('again').addEventListener('click', () => startGame()); $('inv').addEventListener('click', flipInv); $('mute').addEventListener('click', toggleMute);
requestAnimationFrame(frame);
