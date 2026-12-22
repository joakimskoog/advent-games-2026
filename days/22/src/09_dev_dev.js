// Dev links (dev.html only; the release build drops this file):
//   ?skip=1   skip the start card            ?fresh=1  forget saved progress first        ?hour=N  start at hour N (0..3)
//   ?bot=think|human|sloppy|glance|lazy|masher|idle   a player from 02_logic.js plays
//   ?fast=N   run N times faster             ?t=S      fast-forward the first S seconds with the planner
//   ?at=order|fold|ready|botch|busy|quiet|santa|result|lost|won|wonsad|cover   a moment of the evening (cover: the calendar picture)
//   ?hud=1    perf overlay
window.devHook = () => {
  window.dev = { G, S, P, VIEW, CAM, R, SPR, TUNE, HOURS, step, newHour, startHour, showResult, showWon, makeBot, enqueue, foldTap };
  if (PARAMS.has('fresh')) { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} P.best = [0, 0, 0, 0]; P.reached = 0; P.wins = 0; P.tries = 0; controlsText(); }
  const at = PARAMS.get('at'), bot = PARAMS.get('bot'), hour = PARAMS.has('hour') ? clamp(+PARAMS.get('hour') | 0, 0, 3) : 0;
  if (PARAMS.has('fast')) G.fast = clamp(+PARAMS.get('fast') || 1, 0.1, 30);
  if (PARAMS.has('skip') || at || bot || PARAMS.has('t') || PARAMS.has('hour')) startGame(hour);
  // fast-forward with the planner (events handled, so the view's state stays right)
  const ff = s => { const b = makeBot('think', 1); let n = 0; while (S.t < s && !S.done && n++ < 60 * 200) { step(S, 1 / 60, b(S)); handleEvents(); } PARTS.length = 0; POPS.length = 0; G.q = G.q.filter(e => e.tag === 'keep'); };
  if (PARAMS.has('t')) ff(+PARAMS.get('t'));
  if (bot) G.bot = makeBot(bot, 1);
  const still = () => ({ acts: [], tap: 0 });
  const serve = (i, c) => { c.st = 'wait'; c.t = 0; c.slot = i; S.slots[i] = c; VIEW.cust[c.id] = { moodT: 0, mood: 0, pop: 0 }; };
  const mk = (lines, kind = 'adult', p = 1) => { const c = makeCustomer(S, kind); c.lines = lines.map(([toy, paper, ribbon]) => ({ toy, paper, ribbon, done: false })); c.p = c.pmax * p; return c; };
  if (at === 'order') { ff(2); G.bot = still; }
  if (at === 'fold' || at === 'cover') {
    startHour(at === 'cover' ? 3 : 1); G.bot = still; S.t = 20;
    serve(0, mk([['teddy', 'stripes', 'gold'], ['horse', 'stars', 'plum']], 'adult', 0.8)); S.slots[0].lines[0].done = true; S.slots[0].got = 1;
    serve(1, mk([['train', 'dots', 'silver']], 'kid', 0.55));
    serve(2, mk([['horse', 'stars', 'gold'], ['teddy', 'dots', 'silver'], ['train', 'stripes', 'plum']], 'santa', 0.95));
    S.line = [makeCustomer(S), makeCustomer(S)];
    S.table = { toy: 'horse', paper: 'stars', folded: false, ribbon: null, botch: false, neat: false, fold: 2 };
    S.fold = { t: 0.37, hits: 2, miss: 0, zone: 0.62, last: 0.1, idle: 0 }; S.cur = { a: { k: 'paper', v: 'stars' }, legs: [], li: 0, ph: 'fold', w: 0 };
    S.elf.x = TABLE_X; S.elf.y = WORK_Y; S.coins = 31;
    if (at === 'cover') { G.fold = null; S.fold = null; S.cur = null; S.table.fold = 0; S.table.folded = true; S.table.ribbon = null; S.elf.carry = { t: 'ribbon', v: 'plum' }; S.coins = 44; S.elf.x = TABLE_X + 12; S.elf.face = 0; }
    $('tip').classList.add('hide'); G.tipT = 0; $('toast').className = 'hide'; G.toastT = 0;
  }
  if (at === 'ready') { ff(8); G.bot = still; }
  if (at === 'botch') { ff(3); S.table = { toy: 'teddy', paper: 'dots', folded: false, ribbon: null, botch: true, neat: false, fold: 1 }; S.fold = null; S.cur = null; S.q = []; G.bot = still; }
  if (at === 'santa' || at === 'quiet') { startHour(3); ff(at === 'santa' ? HOURS[3].santa + 2 : HOURS[3].quiet - 0.5); G.bot = at === 'santa' ? still : makeBot('think', 1); }
  if (at === 'result' || at === 'lost') { ff(at === 'result' ? HOURS[0].len - 0.1 : 5); if (at === 'lost') { S.t = HOURS[0].len - 0.05; S.coins = 12; } G.bot = still; }
  if (at === 'won' || at === 'wonsad') { G.evening = [3, 2, 3, 1]; G.santa = at === 'won' ? 2 : 1; showWon(); }
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms (worst ${p.worstMs}) cpu ${p.cpuMs} | ${p.drawCalls} dc ${p.quads} q ${p.particles} p | ${p.res} x${p.dps}`; }, 500);
  }
};
