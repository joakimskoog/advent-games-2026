// Dev links (dev.html only; the release build drops this file):
//   ?skip=1   skip the start card          ?seed=N   the first deal's shuffle       ?fast=N   run the clock N times faster
//   ?bot=1    a perfect-memory bot plays at a human pace (?bot=random: a blind tapper)   ?hud=1  perf overlay
//   ?at=last  one pair left                ?at=win   the last pair is found: the payoff   ?at=results  straight to the results
//   ?at=sheet every card face up and the tree fully decorated and lit (the locked art reference)
//   ?at=miss  a miss showing               ?side=land|port   force a layout
//   ?trailer=1  the self-recording trailer (src/10_trailer_dev.js; &dry=1 plays it unrecorded)
window.devHook = () => {
  window.dev = { G, B, V, LAY, R, SPR, TREE, PARTS, flip, hideOpen, startGame, restartGame, beginPayoff, showResults, matchUpTo };
  if (PARAMS.has('trailer')) return setupTrailer();
  if (PARAMS.has('fast')) G.fast = clamp(+PARAMS.get('fast'), 0.1, 16);
  const at = PARAMS.get('at');
  if (PARAMS.has('skip') || at || PARAMS.has('bot')) startGame();
  if (PARAMS.has('bot')) G.bot = { b: makeBot(PARAMS.get('bot') === 'random' ? 'random' : 'perfect', 5), wait: 0.8 };
  if (at) {
    const id = setInterval(() => {
      if (G.busy || G.mode !== 'play') return;
      clearInterval(id);
      if (at === 'last') matchUpTo(7);
      else if (at === 'win' || at === 'results') {
        matchUpTo(7); const left = B.cards.filter(c => !c.matched).map(c => c.i); flip(left[0]); flip(left[1]);
        if (at === 'results') { const f = G.fast; G.fast = 8; const w = setInterval(() => { if (G.mode === 'results') { G.fast = f; clearInterval(w); } }, 30); }
      } else if (at === 'sheet') {
        matchUpTo(8, true); B.done = true; G.mode = 'over';
        for (const c of B.cards) { c.matched = false; c.up = true; }
        G.lights = [G.t - 9, G.t - 9, G.t - 9, G.t - 9]; G.starLit = G.t - 9; G.glow = 1; G.dim = G.dimTo = 1.06;
      } else if (at === 'miss') {
        const a = B.cards[0], b = B.cards.find(c => c.icon !== a.icon); flip(a.i); flip(b.i); G.hideAt = 1e9;
      }
    }, 30);
  }
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms (worst ${p.worstMs}) cpu ${p.cpuMs} | ${p.drawCalls} dc ${p.quads} q ${p.particles} p | ${p.res} x${p.dps}`; }, 500);
  }
};
// match the first n icons' pairs at once, ornaments already on the tree
function matchUpTo(n, quiet) {
  for (const icon of ICONS.slice(0, n)) {
    const two = B.cards.filter(c => c.icon === icon);
    for (const c of two) { c.matched = true; c.up = true; V[c.i].f = 1; V[c.i].pop = 1; V[c.i].popD = 0; }
    B.pairs++; B.moves++; B.order.push(icon);
    G.deco[icon] = [G.t - 2, G.t - 2];
  }
  B.streak = 0; B.bestStreak = Math.max(B.bestStreak, 2); G.timing = true; G.playT = 31;
}
// the dev bot: one card every half second or so, and it lets a miss show before playing on
function devBot(dt) {
  const b = G.bot; b.wait -= dt;
  if (b.wait > 0 || G.mode !== 'play' || G.busy || B.done) return;
  botStep(b.b);
  b.wait = B.open.length === 1 ? 0.45 : B.open.length === 2 ? MISS_HOLD + 0.25 : 0.7;
}
