// Dev links (dev.html only; the release build drops this file):
//   ?skip=1   skip the start card      ?level=N   start at sleigh N (1-8)      ?fresh=1   forget saved progress first
//   ?seed=N   the presents' order (each retry adds one)
//   ?bot=player   aims like a good player, waiting for the pile to settle, sleigh after sleigh
//   ?bot=masher   drops the moment a present reaches the hook      ?bot=center  drops whenever the hook is over the middle
//   ?at=done  the sleigh loaded by the bot, its results card       ?at=fin  the last sleigh loaded: the finale
//   ?at=sheet a sleigh part loaded, the pile over the line (the locked art reference)
//   ?side=land|port   force a layout      ?hud=1  perf overlay
window.devHook = () => {
  window.dev = { G, P, LAY, R, CAM, SPR, LEVELS, PARTS, goLevel, startGame, doRestart, openLevels, stepWorld, landingPath, surfaceUnder };
  if (PARAMS.has('fresh')) { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} P.stars = LEVELS.map(() => 0); P.fin = false; P.last = 0; }
  const at = PARAMS.get('at'), bot = PARAMS.get('bot'), lv = PARAMS.has('level') ? clamp((+PARAMS.get('level') | 0) - 1, 0, LEVELS.length - 1) : null;
  if (at === 'fin') LEVELS.forEach((s, i) => { if (i < LEVELS.length - 1) P.stars[i] = 3; });
  if (PARAMS.has('skip') || at || bot || lv != null) {
    startGame();
    if (lv != null) goLevel(lv); else if (at === 'fin') goLevel(LEVELS.length - 1);
  }
  if (bot) G.bot = { k: bot, rnd: mulberry32(7) };
  if (at === 'done' || at === 'fin' || at === 'sheet') G.bot = { k: 'player', once: true, rnd: mulberry32(7), stopAt: at === 'sheet' ? 4 : null };
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms (worst ${p.worstMs}) cpu ${p.cpuMs} | ${p.drawCalls} dc ${p.quads} q ${p.particles} p | ${p.res} x${p.dps}`; }, 500);
  }
};
// the bots' drop for one fixed step (the player bot is tools/sim.mjs's, on the world's own landing path)
function devInput() {
  const b = G.bot, W = G.W;
  if (G.mode !== 'play') {
    // after a fail the bot always tries again (so ?at=done and ?at=fin get there); after a load it goes on unless once
    if ((G.mode === 'fail' && !b.stay) || (G.mode === 'done' && !b.once)) { if (!$('res').classList.contains('hide')) primary(); }
    return false;
  }
  if (!canDrop(W)) { b.cur = null; return false; }
  if (b.k === 'masher') return true;
  if (b.k === 'center') return Math.abs(W.hookX - SLEIGH_X) < 0.25;
  if (b.stopAt != null && W.dropped >= b.stopAt) return false;
  if (b.cur !== W.held) { b.cur = W.held; b.waited = 0; b.target = null; }
  b.waited += DT;
  if (!W.still && b.waited < 4) return false;
  if (b.target == null) b.target = devPick(W);
  const path = landingPath(W, 0.02), land = path[path.length - 1][0];
  return Math.abs(land - b.target) < 0.08;
}
function devPick(W) {
  const h = W.held, lim = Math.max(0, W.deckHW - h.hw * 0.7);
  let best = SLEIGH_X, bs = 1e9;
  for (let x = SLEIGH_X - lim; x <= SLEIGH_X + lim + 1e-6; x += 0.1) {
    const n = 7, ys = [];
    for (let k = 0; k < n; k++) ys.push(surfaceUnder(W, x - h.hw + (k + 0.5) * 2 * h.hw / n, 0.01));
    const rest = Math.min(...ys), gap = ys.reduce((a, y) => a + (y - rest), 0) / n;
    const s = gap * 3 + (12.2 - rest) * 0.6 + Math.abs(x - SLEIGH_X) * 0.5 + Math.max(0, Math.abs(x - SLEIGH_X) + h.hw - W.deckHW + 0.3) * 4;
    if (s < bs) { bs = s; best = x; }
  }
  return best;
}
