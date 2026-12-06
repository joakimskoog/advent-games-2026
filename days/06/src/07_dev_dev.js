// Dev links (dev.html only; the release build drops this file):
//   ?skip=1  skip the start card      ?seed=N  fixed spawns      ?hud=1  perf overlay
//   ?at=tiles  every treasure on the board (lit tree)   ?at=near  two Santa Hats ready to merge (Left)
//   ?at=tree  every treasure up to the Santa Hat on the tree   ?at=over  game over after one Left move
//   ?side=land|port  force the tree beside or above the board
//   ?trailer=1  the trailer reel and its recorder (07_trailer_dev.js; &dry=1 plays it without recording)
window.devHook = () => {
  window.dev = { G, Logic, setGrid, doMove, settle, layout, TREE };
  if (PARAMS.has('seed')) G.rng = mulberry32(+PARAMS.get('seed'));
  const at = PARAMS.get('at');
  const presets = {
    tiles: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 0, 0, 0, 1],
    near: [10, 10, 0, 1, 9, 8, 2, 0, 3, 1, 0, 0, 1, 0, 0, 0],
    tree: [10, 9, 8, 7, 3, 4, 5, 6, 2, 1, 0, 0, 1, 0, 0, 0],
    over: [1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 7, 3, 4, 5, 5],
  };
  if (PARAMS.get('trailer') === '1') { setupTrailer(); return; }
  if (presets[at]) { setGrid(presets[at]); G.score = 0; }
  if (PARAMS.has('skip') || at) startGame();
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms ${p.drawCalls} dc ${p.quads} q ${p.art.join('x')} x${p.scale}`; }, 500);
  }
};
