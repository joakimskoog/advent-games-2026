// ---- start: paint the art, lay out the rink, the first level waiting behind the start card
function boot() {
  initGL(); buildArt(); uploadAtlas();
  loadProgress();
  loadLevel(firstToPlay()); G.walls = wallMasks(S.L);
  G.vis.gifts = S.boxes.map((b, j) => ({ x: b % S.L.w, y: (b / S.L.w) | 0, k: (j + S.lvl) % 4, hop: 0, wob: 0, gone: false })); G.vis.giftHome = S.boxes.map(() => true);
  G.vis.elf = { x: S.elf % S.L.w, y: (S.elf / S.L.w) | 0, dir: 2, squash: 0, push: 0, cheer: 0 };
  resize(); layout();
  snowInit(G.snow);
  initInput();
  const relayout = () => { resize(); layout(); PARTS.length = 0; };
  window.addEventListener('resize', () => { relayout(); setTimeout(relayout, 250); });
  if (DEV && window.devHook) window.devHook();
  requestAnimationFrame(frame);
}
boot();
