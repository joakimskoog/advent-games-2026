// Dev links (dev.html only; the release build drops this file):
//   ?skip=1   skip the start card        ?seed=N  fixed battle randomness   ?god=1  your workshop can't fall
//   ?hud=1    perf overlay               ?rich=1  lots of candy             ?fast=N run N battle steps a frame (soaks)
//   ?bot=1    a bot commands your side   ?santa=1 Santa ready to call   ?cannons=N  both workshops get N cannons
//   ?at=mid   90 s into a bot battle     ?at=fury  Jack out of patience     ?at=win  the payoff   ?at=lose  defeat
//   ?at=results  straight to the victory card   ?trailer=1  the self-recording trailer reel (npm run trailer)
window.devHook = () => {
  if (PARAMS.has('trailer')) { window.dev = { G, R, CAM, LAY, SPR }; setupTrailer(); return; }
  window.dev = { G, R, CAM, LAY, BASES, SPR, PARTS, FIELD, UNITS, deploy, callSanta, spawn, startGame, endBattle, tryDeploy, trySanta };
  if (PARAMS.has('seed')) G.seed = +PARAMS.get('seed') | 0;
  const at = PARAMS.get('at');
  if (PARAMS.has('skip') || at) startGame();
  if (PARAMS.has('fast')) G.fast = clamp(+PARAMS.get('fast') | 0, 1, 16);
  if (PARAMS.has('rich')) G.side[0].candy = 9999;
  if (PARAMS.has('santa')) G.side[0].santa = SANTA.full;
  if (PARAMS.has('cannons')) for (const s of G.side) while (s.cannons.length < +PARAMS.get('cannons')) s.cannons.push({ cd: 1 });
  if (PARAMS.has('bot')) G.bot0 = true;
  if (at === 'mid' || at === 'fury') {
    G.bot0 = true; G.fast = 16;
    const until = at === 'mid' ? 90 : 1e9;
    const id = setInterval(() => { if (G.t >= until || (at === 'fury' && G.ai.fury) || G.over) { G.fast = PARAMS.has('fast') ? G.fast : 1; G.bot0 = PARAMS.has('bot'); clearInterval(id); } }, 16);
  }
  if (at === 'win' || at === 'results' || at === 'lose') {
    G.bot0 = true;
    for (let i = 0; i < 6; i++) { spawn(0, ORDER[i % 3]).x = 400 + i * 14; spawn(1, ORDER[(i + 1) % 3]).x = 470 + i * 10; }
    CAM.x = camClamp(FIELD.W);
    setTimeout(() => { if (at === 'lose') { G.side[0].hp = 0; endBattle(1); } else { G.side[1].hp = 0; endBattle(0); } }, 400);
    if (at === 'results') setTimeout(() => { G.payoff.t = 5.5; }, 600);
  }
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms (worst ${p.worstMs}) cpu ${p.cpuMs} | ${p.drawCalls} dc ${p.quads} q ${p.particles} p | ${p.res} x${p.dps}`; }, 500);
  }
};
