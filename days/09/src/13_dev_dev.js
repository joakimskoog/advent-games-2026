// Dev links (dev.html only; the release build drops this file):
//   ?skip=1  skip the start card     ?seed=N  fixed randomness     ?hud=1  perf overlay     ?fast=N  N sim steps a frame
//   ?bot=good|cautious|greedy|flat|masher   the autopilot plays (with ?skip or ?at)
//   ?at=ridge|garden|glade|chute|lodge|bigone   start at a section (bigone: the run-in to the Big One at speed)
//   ?at=payoff   just before the Big One's lip, with the good bot      ?at=results   straight to the results card
//   ?z=<metres>[&u=<metres>]   start anywhere down the run      ?trailer=1[&dry=1]   the trailer reel (14_trailer_dev.js)
window.devHook = () => {
  window.dev = { G, R, IN, KICKERS, BIG, RUN, SECTIONS, startAt, newBot, groundH, clX, halfW, predictLanding };
  if (PARAMS.has('seed')) rnd = mulberry32(+PARAMS.get('seed'));
  if (PARAMS.has('fast')) G.fast = clamp(+PARAMS.get('fast') | 0, 1, 8);
  const at = PARAMS.get('at');
  if (PARAMS.has('skip') || at || PARAMS.has('z')) {
    startGame();
    const sec = SECTIONS.find(s => s.id === at);
    if (sec) startAt(sec.z + 2, 0, 12);
    else if (at === 'bigone') startAt(BIG.z0 - 90, 0, 18);
    else if (at === 'payoff') { startAt(BIG.z0 - 34, 0, 18.5); IN.bot = newBot('good', 1); }
    else if (at === 'results') { startAt(RUN.finish - 3, 0, 8); G.S.score = 41250; G.S.best = { name: 'Backside 900', pts: 2140 }; G.S.bigAir = 3.1; G.S.bestCombo = 12600; G.S.cleans = 14; G.S.landings = 16; G.S.bails = 1; G.runT = 131; }
    else if (PARAMS.has('z')) startAt(+PARAMS.get('z'), +(PARAMS.get('u') || 0), 12);
  }
  const b = PARAMS.get('bot'); if (b && SKILLS[b]) IN.bot = newBot(b, +(PARAMS.get('seed') || 1));
  if (PARAMS.get('trailer') === '1') setupTrailer();
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf, s = stats(); $('perf').textContent = `${p.fps} fps ${p.frameMs} ms cpu ${p.cpuMs} | ${p.drawCalls} dc ${(p.tris / 1000).toFixed(1)}k tri ${p.sprites} spr | x${p.dpr} | z ${s.z} ${s.kmh} km/h`; }, 400);
  }
};
function startAt(z, u, speed) {
  resetRun(z, u);
  const P = G.P, h = P.h; P.v = [Math.sin(h) * speed, 0, Math.cos(h) * speed];
  for (const k of ['carve', 'kick', 'air', 'chain']) G.taught[k] = z > KICKERS[0].z;
  G.taught.carve = true;
}
