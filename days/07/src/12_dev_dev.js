// Dev links (dev.html only; the release build drops this file):
//   ?skip=1  skip the start card     ?seed=N  fixed randomness     ?god=1  no damage     ?hud=1  perf overlay
//   ?at=yard|woods|square|storm      start at that stage
//   ?at=boss|phase2|phase3           Krampus, from the start or a later phase
//   ?at=payoff                       the last hit on the heart: the payoff wave
//   ?at=results                      straight to the results card
//   ?s=<metres>                      start anywhere on the rail
//   ?fast=N                          run N game steps a frame (bots and soaks)
//   ?trailer=1[&dry=1]               the trailer reel (13_trailer_dev.js; tools/trailer.mjs records it)
window.devHook = () => {
  window.dev = { G, R, ENCS, SECTIONS, RAIL, startBoss, beginPayoff, railAt, sAt, jump: devJump };
  if (PARAMS.get('trailer') === '1') { setupTrailer(); return; }
  const at = PARAMS.get('at');
  if (PARAMS.has('skip') || at || PARAMS.has('s')) { startGame(); devJump(at); }
  if (PARAMS.has('god')) G.god = true;
  if (PARAMS.has('fast')) G.fast = clamp(+PARAMS.get('fast') | 0, 1, 8);
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms cpu ${p.cpuMs} | ${p.drawCalls} dc ${(p.tris / 1000).toFixed(1)}k tri ${p.sprites} spr | x${p.dpr} s=${stats().s}`; }, 500);
  }
};
function devJump(at) {
  if (PARAMS.has('s')) { G.s = +PARAMS.get('s'); G.encI = ENCS.findIndex(e => e.s >= G.s); if (G.encI < 0) G.encI = ENCS.length; }
  const sec = SECTIONS.find(s => s.id === at);
  if (sec && at !== 'boss') { G.s = sec.s + 0.01; G.encI = ENCS.findIndex(e => e.s >= sec.s); if (G.encI < 0) G.encI = ENCS.length; return; }
  if (!['boss', 'phase2', 'phase3', 'payoff', 'results'].includes(at)) return;
  G.s = RAIL.len; G.encI = ENCS.length; G.sec = 4; startBoss(); G.boss.rise = 1; G.boss.state = 'fight'; G.boss.st = 0; G.bossCam = 1;
  if (at !== 'boss') { G.boss.horns = [0, 0]; G.boss.phase = 2; G.boss.lantern_on = 1; }
  if (at === 'phase3' || at === 'payoff' || at === 'results') { G.boss.lantern = 0; G.boss.phase = 3; G.boss.plates = 1; G.boss.claw = 8; }
  if (at === 'payoff' || at === 'results') setTimeout(() => { G.boss.heart = 0; addScore(5000, G.boss.p, 'KRAMPUS DEFEATED!', 'w'); beginPayoff(); if (at === 'results') { G.payoff.t = 12; G.payoff.wave = 480; } }, 200);
}
