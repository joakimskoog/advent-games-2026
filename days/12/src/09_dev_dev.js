// Dev links (dev.html only; the release build drops this file):
//   ?skip=1   skip the start card          ?seed=N   the first game's golden cookies       ?fast=N   run the clock N times faster
//   ?bot=smart|cheap   a bot clicks (5 a second) and buys (best payback, or whichever lights up first) and catches golden cookies
//   ?at=cookies:N      start with N cookies in the jar      ?at=stage:N   the bakery grown to stage N (1 oven .. 4 factory) with its ovens, elves, snowmen and reindeer
//   ?at=gold    a golden cookie now      ?at=frenzy   a frenzy now (bakery at stage 2)      ?at=late   stage 4, 90% of the delivery baked
//   ?at=goal    the delivery done: the payoff     ?at=results   the payoff's results card      ?at=keep   keep baking after it
//   ?at=sheet   everything built and lit, every elf, Santa hovering (the locked art reference)
//   ?side=land|port   force a layout          ?hud=1   perf overlay
window.devHook = () => {
  window.dev = { G, E, LAY, R, SPR, PARTS, buy, click, bake, catchGold, startGame, newRun, beginPayoff, showResults, setup, spawnGold };
  if (PARAMS.has('fast')) G.fast = clamp(+PARAMS.get('fast'), 0.1, 16);
  const at = PARAMS.get('at');
  if (PARAMS.has('skip') || at || PARAMS.has('bot')) startGame();
  if (PARAMS.has('bot')) G.bot = makeBot(PARAMS.get('bot') === 'cheap' ? 'cheap' : 'smart', 5, 1);
  if (at) setTimeout(() => devAt(at), 60);
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms (worst ${p.worstMs}) cpu ${p.cpuMs} | ${p.drawCalls} dc ${p.quads} q ${p.particles} p | ${p.res} x${p.dps}`; }, 500);
  }
};
// grow the bakery straight to a moment: ovens, elves and canes bought, the buildings standing (no pop), cookies baked
function setup(ovens, elves, canes, baked, cookies = 0, snowmen = 0, deer = 0) {
  E.lv = [canes, ovens, elves, snowmen, deer]; E.stage = stageFor(ovens);
  const t = G.t - 5;
  ['oven', 'shop', 'hut2', 'factory'].slice(0, E.stage).forEach(n => { G.built[n] = t; });
  buildStrings();
  E.baked = 0; E.lights = 0; bake(baked); E.cookies = cookies || E.cookies;
  for (const e of E.ev) if (e.k === 'lights') G.strOn[e.n - 1] = t;
  E.ev = E.ev.filter(e => e.k === 'goal');
  G.elves = []; G.snowmen = []; G.shown = E.cookies;
  cardsUpdate(true);
}
function devAt(at) {
  const m = /^(cookies|stage):(\d+)$/.exec(at);
  if (m && m[1] === 'cookies') { bake(+m[2]); E.ev = E.ev.filter(e => e.k !== 'goal'); G.shown = 0; return; }
  if (m) { const s = +m[2]; setup([0, 3, 10, 25, 45][s] || 0, [0, 2, 5, 9, 14][s] || 0, [1, 2, 3, 4, 5][s] || 1, [400, 6000, 120000, 400000, 600000][s] || 0, 200, [0, 0, 3, 8, 12][s] || 0, [0, 0, 0, 3, 9][s] || 0); return; }
  if (at === 'gold') { setup(10, 5, 3, 120000, 500, 3); spawnGold({ life: 60, u: 0.5, v: 0.5 }); return; }
  if (at === 'frenzy') { setup(10, 5, 3, 120000, 500, 3); spawnGold({ life: 60, u: 0.5, v: 0.5 }); const r = E.rnd; E.rnd = () => 0.1; catchGoldAt(); E.rnd = r; return; }
  if (at === 'late') { setup(48, 16, 5, 900000, 20000, 13, 11); return; }
  if (at === 'goal' || at === 'results' || at === 'keep') {
    setup(52, 17, 5, GOAL - 1, 5000, 14, 12); E.t = 263; bake(10);
    if (at !== 'goal') { const f = G.fast; G.fast = 8; const w = setInterval(() => { if (G.mode === 'results') { G.fast = f; clearInterval(w); if (at === 'keep') setTimeout(keepBaking, 400); } }, 30); }
    return;
  }
  if (at === 'sheet') {
    setup(60, 18, 6, GOAL + 5, 90000, 14, 12); E.ev.length = 0; E.goalAt = 250;
    setMode('pay'); G.delivered = true; G.party = true; G.aur = G.aurTo = 1; G.warm = G.warmTo = 0.45; G.payGlow = G.payGlowTo = 1; G.litK = 1.15; G.pileExtra = G.t - 9;
    G.strOn = G.strOn.map(() => G.t - 9);
    G.pay = { t: PAY.arrive[1] + 0.5, song: true, ho: true, res: true, fly: 0 };
    const W = sleighPath(); G.sleigh = { x: W.H[0], y: W.H[1], dir: -1, phase: 'hover', wave: true };
    $('cards').classList.add('off');
    setInterval(() => { if (G.pay) G.pay.t = PAY.arrive[1] + 0.5; }, 200);
  }
}
// the dev bot: clicks the cookie, buys, and catches golden cookies like a quick player
function devBot(dt) {
  const b = G.bot;
  if (G.mode === 'results' && G.resT > 1.5) { primary(); return; }
  if (G.mode !== 'play') return;
  b.acc += b.rate * dt;
  while (b.acc >= 1) { b.acc -= 1; clickCookie(); }
  for (let k = 0; k < 4; k++) { const i = botPick(b); if (i < 0 || !canBuy(i)) break; buyCard(i); }
  if (G.gold && !G.gold.caught && G.t - G.gold.t0 > 0.8) catchGoldAt();
}
