// Dev links (dev.html only; the release build drops this file):
//   ?skip=1   skip the start card      ?level=N   start at sack N (1-6)      ?fresh=1   forget saved progress first
//   ?bot=1    a player who packs the perfect answer, a present every half second, sack after sack
//   ?bot=masher   drags random presents to random spots where they fit (3 a second), pulling one out when stuck
//   ?at=packed  every present in but the stuffer      ?at=done  the sack packed perfectly and tied, its card
//   ?at=fin   every sack but the last packed, then the last packed: the finale
//   ?at=sheet a sack part packed, a present held over it (the locked art reference)
//   ?side=land|port   force a layout      ?hud=1  perf overlay
window.devHook = () => {
  window.dev = { G, S, P, LAY, R, SPR, LEVELS, PARTS, goLevel, startGame, tieUp, openLevels, solveSack, saveProgress, putIn, takeOut, turnPiece, checkState, beginDrag, holdMove, drop };
  if (PARAMS.has('fresh')) { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} P.stars = LEVELS.map(() => 0); P.fin = false; P.last = 0; }
  const at = PARAMS.get('at'), bot = PARAMS.get('bot'), lv = PARAMS.has('level') ? clamp((+PARAMS.get('level') | 0) - 1, 0, LEVELS.length - 1) : null;
  if (at === 'fin') { LEVELS.forEach((l, i) => { if (i < LEVELS.length - 1) P.stars[i] = 1 + (i % 2); }); P.fin = false; P.stars[LEVELS.length - 1] = 0; }
  if (PARAMS.has('skip') || at || bot || lv != null) {
    startGame();
    if (lv != null) goLevel(lv); else if (at === 'fin') goLevel(LEVELS.length - 1);
  }
  if (bot) G.bot = { k: bot, acc: 0 };
  if (at === 'done' || at === 'fin') setTimeout(() => { packAnswer(true); checkState(); }, 700);
  if (at === 'packed') setTimeout(() => { packAnswer(false); checkState(); }, 700);
  if (at === 'sheet') {
    if (lv == null) goLevel(3);
    setTimeout(() => {
      const ans = solveSack(S.L, { cap: 1 }).first, st = stufferIdx(S.L);
      ans.filter(a => a.i !== st).slice(0, Math.ceil(ans.length * 0.4)).forEach(a => { S.rot[a.i] = a.rot; putIn(a.i, a.r, a.c, a.rot); });
      S.ev.length = 0;
      const rest = ans.filter(a => !S.at[a.i] && a.i !== st), h = rest[0];
      if (h) {
        S.rot[h.i] = h.rot;
        const [hy, hx] = [cellY(h.r) - 0.45 * TS, cellX(h.c) + 0.35 * TS];
        G.hold = { i: h.i, id: -1, u: 0.5, v: 0.5, gx: hx + 8, gy: hy + 8, touch: false, from: null, spot: null, x: 0, y: 0 };
        holdMove(hx + 8, hy + 8);
      }
    }, 900);
  }
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms (worst ${p.worstMs}) cpu ${p.cpuMs} | ${p.drawCalls} dc ${p.quads} q ${p.particles} p | ${p.res} x${p.dps}`; }, 500);
  }
};
// put every present where the answer has it (with or without the stuffer)
function packAnswer(withStuffer) {
  const ans = solveSack(S.L, { cap: 1 }).first, st = stufferIdx(S.L);
  emptySack();
  for (const a of ans) if (withStuffer || a.i !== st) { S.rot[a.i] = a.rot; putIn(a.i, a.r, a.c, a.rot); }
  S.ev.length = 0;
}
let mashRnd = mulberry32(7);
function devBot(dt) {
  const b = G.bot; b.acc += dt;
  const rate = b.k === 'masher' ? 3 : 2;
  if (b.acc < 1 / rate) return; b.acc = 0;
  if (G.mode === 'done') { if (!G.q.some(e => e.tag === 'win')) primary(); return; }
  if (G.mode !== 'play') return;
  if (b.k === 'masher') {
    const n = S.L.pieces.length, wait = [...Array(n).keys()].filter(i => !S.at[i]);
    if (!wait.length) return;
    const i = wait[Math.floor(mashRnd() * wait.length)]; S.rot[i] = Math.floor(mashRnd() * 4);
    const sp = spots(S.L, S.occ, i, S.rot[i]);
    if (sp.length) { const [r, c] = sp[Math.floor(mashRnd() * sp.length)]; putIn(i, r, c); placed(i); }
    else { const inn = [...Array(n).keys()].filter(j => S.at[j]); if (inn.length && mashRnd() < 0.5) takeOut(inn[Math.floor(mashRnd() * inn.length)]); sfx('back'); }
    S.ev.length = 0; checkState(); return;
  }
  // the answer player: one present at a time, from a perfect pack that keeps what's already in, if there is one
  let ans = solveSack(S.L, { cap: 1, occ0: S.occ }).first;
  if (!ans) { emptySack(); S.ev.length = 0; return; }
  const a = ans[0]; if (!a) return;
  S.rot[a.i] = a.rot; putIn(a.i, a.r, a.c, a.rot); placed(a.i); S.ev.length = 0; checkState();
}
