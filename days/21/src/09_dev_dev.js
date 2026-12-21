// Dev links (dev.html only; the release build drops this file):
//   ?skip=1   skip the start card            ?fresh=1  forget saved progress first        ?seed=N  another forest
//   ?bot=think|human|sloppy|reckless|branches|idle|masher   a player from 02_world.js plays the night
//   ?fast=N   run the night N times faster   ?t=S      fast-forward the first S seconds with the planner
//   ?at=outside|chop|storm|great|aurora|low|cold|lost|dawn|won|inside|fire|cover   a moment of the night (cover: the calendar picture)
//   ?hud=1    perf overlay
window.devHook = () => {
  window.dev = { G, S, W, P, VIEW, CAM, R, SPR, TUNE, step, newNight, setGoal, snapshot, restore, startNight, retryWatch, beginDawn, showLost, makeBot };
  if (PARAMS.has('fresh')) { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} P.best = 0; P.wins = 0; P.tries = 0; }
  const at = PARAMS.get('at'), bot = PARAMS.get('bot'), seed = PARAMS.has('seed') ? +PARAMS.get('seed') : null;
  if (PARAMS.has('fast')) G.fast = clamp(+PARAMS.get('fast') || 1, 0.1, 30);
  if (PARAMS.has('skip') || at || bot || PARAMS.has('t')) {
    startGame();
    if (seed != null) { newNight(seed); G.snaps = [snapshot(S)]; resetView(); }
  }
  // fast-forward with the planner (events handled, so checkpoints and fx state stay right)
  const ff = s => { const b = makeBot('think', 1); let n = 0; while (S.t < s && !S.dead && !S.won && n++ < 60 * 400) { step(S, 1 / 60, b(S)); handleEvents(); } S.goal = null; PARTS.length = 0; POPS.length = 0; VIEW.prints.length = 0; resetView(); };
  if (PARAMS.has('t')) ff(+PARAMS.get('t'));
  if (bot) G.bot = makeBot(bot, 1);
  const tree = i => { const t = S.trees[i]; S.p.x = t.x - 9; S.p.y = t.y + 3; S.p.face = 1; S.p.fx = 1; };
  const nearest = () => { let b = -1, bd = 1e9; S.trees.forEach((t, i) => { if (!t.s) { const d = Math.hypot(t.x - CX, t.y - CY); if (d < bd) { bd = d; b = i; } } }); return b; };
  if (at === 'outside') { S.p.x = CX + 40; S.p.y = CAB.y1 + 50; S.t = 40; S.carry.b = 1; resetView(); }
  if (at === 'chop') { ff(36); const i = nearest(); tree(i); S.carry = { b: 1, l: 0 }; S.trees[i].chop = 1.6; resetView(); G.bot = () => ({ act: true }); }
  if (at === 'storm') { ff(TUNE.storms[0][0] + 3); S.p.x = CX + 70; S.p.y = CAB.y1 + 40; S.warmth = 60; resetView(); G.bot = () => ({}); }
  if (at === 'great') { ff(TUNE.storms[2][0] + 6); S.box = { l: 4, b: 0 }; resetView(); G.bot = () => ({}); }
  if (at === 'fire') { ff(60); S.p.x = CX + 150; S.p.y = CY + 60; S.carry = { b: 0, l: 2 }; S.warmth = 40; resetView(); G.bot = () => ({}); G.fireReq = true; G.bot = null; }
  if (at === 'aurora') { ff(272); S.p.x = CX - 60; S.p.y = CAB.y1 + 30; resetView(); G.bot = () => ({}); }
  if (at === 'low') { ff(30); S.fuel = 18; S.p.x = CX - 10; S.p.y = 372; resetView(); G.bot = () => ({}); }
  if (at === 'cold') { ff(50); S.p.x = CX + 140; S.p.y = CY + 110; S.warmth = 18; resetView(); G.bot = () => ({}); }
  if (at === 'inside') { ff(130); S.p.x = CX + 6; S.p.y = 360; S.up = { axe: 1 }; S.box = { l: 3, b: 0 }; S.carry = { l: 0, b: 0 }; S.fuel = 100; resetView(); G.bot = () => ({}); }
  if (at === 'built') { ff(130); S.up = { axe: 1, stove: 1, warm: 1 }; S.p.x = CX - 14; S.p.y = 368; S.p.face = 0; S.box = { l: 2, b: 2 }; resetView(); G.bot = () => ({}); }
  if (at === 'lost') { ff(90); S.fuel = 0.5; S.box = { l: 0, b: 0 }; S.carry = { l: 0, b: 0 }; G.bot = () => ({}); }
  if (at === 'dawn' || at === 'won') { ff(TUNE.night - 4); S.p.x = CX - 4; S.p.y = CAB.y1 + 14; resetView(); G.bot = () => ({}); }
  if (at === 'cover') { ff(276); S.goal = null; S.p.x = CX - 22; S.p.y = CAB.y1 + 46; S.p.face = 1; S.p.fx = -1; S.carry = { b: 0, l: 4 }; S.up = { axe: 1, stove: 1, warm: 1 }; S.fires = [{ x: CX + 34, y: CAB.y1 + 62, life: 60 }]; S.fuel = 80; S.warmth = 70; resetView(); VIEW.sled = { x: S.p.x + 20, y: S.p.y + 3 }; G.bot = () => ({}); VIEW.cover = 1; }
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms (worst ${p.worstMs}) cpu ${p.cpuMs} | ${p.drawCalls} dc ${p.quads} q ${p.particles} p | ${p.res} x${p.dps}`; }, 500);
  }
};
