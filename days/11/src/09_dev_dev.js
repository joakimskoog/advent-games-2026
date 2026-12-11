// Dev links (dev.html only; the release build drops this file):
//   ?skip=1   skip the start card          ?seed=N   the first run's sequence        ?fast=N   run the clock N times faster
//   ?bot=1    a perfect bot plays at a human pace (?bot=sloppy: a person who slips past 6 lights)   ?hud=1  perf overlay
//   ?at=round5  straight to round 5 (4 strands lit; round20: the tree lit, 7 golden balls)    ?at=last  round 12, the last before the payoff
//   ?at=perfect  round 24 cleared: a perfect tree and its results card
//   ?at=win   round 8 cleared: the payoff   ?at=results  the payoff's results card   ?at=keep  keep going after the payoff
//   ?at=over  a wrong bulb in round 4      ?at=sheet  the whole scene lit, every bulb on (the locked art reference)
//   ?side=land|port   force a layout          ?trailer=1  the self-recording trailer (src/10_trailer_dev.js, tools/trailer.mjs)
window.devHook = () => {
  window.dev = { G, S, BL, LAY, R, SPR, TREE, PARTS, press, startGame, startRun, beginPayoff, showResults, jumpTo, lightBulb };
  if (PARAMS.has('trailer')) return setupTrailer();
  if (PARAMS.has('fast')) G.fast = clamp(+PARAMS.get('fast'), 0.1, 16);
  const at = PARAMS.get('at');
  if (PARAMS.has('skip') || at || PARAMS.has('bot')) startGame();
  if (PARAMS.has('bot')) G.bot = { b: makeBot(PARAMS.get('bot') === 'sloppy' ? 'span' : 'perfect', 5, 6), wait: 0.5 };
  if (at) {
    const id = setInterval(() => {
      if (G.mode !== 'play') return;
      clearInterval(id);
      const m = /^round(\d+)$/.exec(at);
      if (m) jumpTo(+m[1]);
      else if (at === 'last') jumpTo(GOAL);
      else if (at === 'perfect') { jumpTo(PERFECT); G.seq = null; nextRound(); beginInput(); for (const b of S.seq) press(b); }
      else if (at === 'win' || at === 'results' || at === 'keep') {
        jumpTo(GOAL); G.seq = null; nextRound(); beginInput(); for (const b of S.seq) press(b);
        if (at !== 'win') { const f = G.fast; G.fast = 8; const w = setInterval(() => { if (G.mode === 'results') { G.fast = f; clearInterval(w); if (at === 'keep') keepGoing(); } }, 30); }
      } else if (at === 'over') {
        jumpTo(4); G.fast = 4;
        const w = setInterval(() => { if (S.phase === 'input') { clearInterval(w); G.fast = 1; press((S.seq[0] + 1) % NB); } }, 20);
      } else if (at === 'sheet') {
        jumpTo(GOAL); G.seq = null; nextRound(); beginInput(); for (const b of S.seq) press(b); S.ev.length = 0; setMode('pay'); G.treeLit = true;
        const t = G.t - 9; G.strand.fill(t); G.full.fill(t); G.balls.fill(t); G.starLit = t; G.lamps = t; LAY.houses.forEach((h, i) => { G.win[i] = t; });
        G.glow = G.glowTo = 1; G.warm = G.warmTo = 1; G.dim = G.dimTo = 1.04;
        for (const L of BL) L.until = 1e9;
      }
    }, 30);
  }
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms (worst ${p.worstMs}) cpu ${p.cpuMs} | ${p.drawCalls} dc ${p.quads} q ${p.particles} p | ${p.res} x${p.dps}`; }, 500);
  }
};
// skip ahead: n - 1 rounds already repeated (their strands lit), round n about to play
function jumpTo(n) {
  newRun(S.seed || 1);
  for (let k = 1; k < n; k++) { nextRound(); beginInput(); for (const b of S.seq) press(b); }
  S.ev.length = 0; G.q = [];
  for (let k = 0; k < Math.min(n - 1, GOAL); k++) G.strand[k] = G.t - 2;
  if (n - 1 >= GOAL) {
    // past the goal: the tree already lit, a ball for every round past it
    const t = G.t - 30; G.treeLit = true; G.full.fill(t); G.starLit = t; G.lamps = t; LAY.houses.forEach((h, i) => { G.win[i] = t; });
    G.glow = G.glowTo = 1; G.warm = G.warmTo = 1; G.focus = G.focusTo = 0.55;
    for (let k = 0; k < Math.min(n - 1 - GOAL, G.balls.length); k++) G.balls[k] = t;
  }
  G.seq = { k: 'next', t: 0, wait: 0.3 };
}
// the dev bot: watches the playback, then repeats it at about three presses a second
function devBot(dt) {
  const b = G.bot; b.wait -= dt;
  if (G.mode === 'results' && G.resT > 1.5) { primary(); return; }
  if (b.wait > 0 || G.mode !== 'play' || S.phase !== 'input') return;
  const i = botPick(b.b); if (pressBulb(i)) { BL[i].hold++; later(0.16, () => { BL[i].hold = Math.max(0, BL[i].hold - 1); }); }
  b.wait = 0.32;
}
