// Dev links (dev.html only; the release build drops this file and 09b_routes_dev.js):
//   ?skip=1   skip the start card      ?street=N   start at street N (1-6)      ?fresh=1   forget saved progress first
//   ?bot=route   plays the route finder's fast route (tools/route.mjs), street after street
//   ?bot=masher  random runs and jumps (a new choice every 0.1 to 0.4 s)      ?bot=right  holds right and mashes jump
//   ?at=done  the current street finished by its route, its results card      ?at=fin  the last street finished: the bell finale
//   ?at=sheet a street mid-run with two presents delivered (the locked art reference)
//   ?side=land|port   force a layout      ?hud=1  perf overlay
window.devHook = () => {
  window.dev = { G, P, LAY, R, CAM, SPR, STREETS, PARTS, goStreet, startGame, doRestart, openStreets, stepWorld, ROUTES };
  if (PARAMS.has('fresh')) { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} P.best = STREETS.map(() => null); P.stars = STREETS.map(() => 0); P.fin = false; P.last = 0; }
  const at = PARAMS.get('at'), bot = PARAMS.get('bot'), lv = PARAMS.has('street') ? clamp((+PARAMS.get('street') | 0) - 1, 0, STREETS.length - 1) : null;
  if (at === 'fin') STREETS.forEach((s, i) => { if (i < STREETS.length - 1) { P.best[i] = s.gold; P.stars[i] = 3; } });
  if (PARAMS.has('skip') || at || bot || lv != null) {
    startGame();
    if (lv != null) goStreet(lv); else if (at === 'fin') goStreet(STREETS.length - 1);
  }
  if (bot) G.bot = { k: bot, i: 0, f: 0, a: 0, rnd: mulberry32(7) };
  if (at === 'done' || at === 'fin') { G.bot = { k: 'route', i: 0, f: 0, a: 0, once: true }; }
  if (at === 'sheet') {
    G.bot = { k: 'route', i: 0, f: 0, a: 0, stopAt: 2, once: true };
  }
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms (worst ${p.worstMs}) cpu ${p.cpuMs} | ${p.drawCalls} dc ${p.quads} q ${p.particles} p | ${p.res} x${p.dps}`; }, 500);
  }
};
// the bots' input for one fixed step
function devInput() {
  const b = G.bot, W = G.W;
  if (G.mode !== 'play') {
    if (G.mode === 'done' && !b.once && !$('res').classList.contains('hide')) { primary(); b.i = 0; b.f = 0; }
    return { dir: 0, jump: false };
  }
  if (b.k === 'route') {
    if (b.street !== W.i) { b.street = W.i; b.i = 0; b.f = 0; }
    if (b.stopAt != null && W.delivered >= b.stopAt && W.p.grounded) return { dir: 0, jump: false };
    const r = ROUTES[W.i] || ''; const a = +(r[b.i] || 0);
    if (++b.f >= 6) { b.f = 0; b.i++; }
    return ACT[a];
  }
  if (b.k === 'masher' || b.k === 'right') {
    if (--b.f <= 0) { b.f = 6 + Math.floor(b.rnd() * 18); b.a = b.k === 'right' ? (b.rnd() < 0.5 ? 5 : 2) : Math.floor(b.rnd() * 6); }
    return ACT[b.a];
  }
  return { dir: 0, jump: false };
}
