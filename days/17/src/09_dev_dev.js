// Dev links (dev.html only; the release build drops this file):
//   ?skip=1   skip the start card      ?level=N   start at level N (1-12)      ?fresh=1   forget saved progress first
//   ?bot=1    a player who plays the fewest-moves answer, level after level (4 moves a second)
//   ?bot=masher   mashes random arrows (8 a second), never undoes
//   ?at=done  the current level solved, its results card    ?at=stuck  a few moves into a position that can't be won, a hint asked for
//   ?at=fin   every level but the last delivered, then the last solved: the star-tree finale
//   ?at=sheet the rink with every effect on (the locked art reference)
//   ?side=land|port   force a layout      ?hud=1  perf overlay
//   ?trailer=1  the trailer (src/10_trailer_dev.js, tools/trailer.mjs; add &dry=1 to play it without recording)
window.devHook = () => {
  window.dev = { G, S, P, LAY, R, SPR, LEVELS, PARTS, tryMove, goLevel, startGame, doUndo, doRestart, doHint, openLevels, solve, saveProgress };
  if (PARAMS.get('trailer') === '1') return setupTrailer();
  if (PARAMS.has('fresh')) { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} P.best = LEVELS.map(() => null); P.stars = LEVELS.map(() => 0); P.fin = false; P.last = 0; }
  const at = PARAMS.get('at'), bot = PARAMS.get('bot'), lv = PARAMS.has('level') ? clamp((+PARAMS.get('level') | 0) - 1, 0, LEVELS.length - 1) : null;
  if (at === 'fin') { LEVELS.forEach((l, i) => { if (i < LEVELS.length - 1) { P.best[i] = l.par; P.stars[i] = 3; } }); P.fin = false; P.best[LEVELS.length - 1] = null; }
  if (PARAMS.has('skip') || at || bot || lv != null) {
    startGame();
    if (lv != null) goLevel(lv); else if (at === 'fin') goLevel(LEVELS.length - 1);
  }
  if (bot) G.bot = { k: bot, acc: 0 };
  if (at === 'done' || at === 'fin') G.bot = { k: 'fast', acc: 0, once: true };
  if (at === 'stuck') { stuckPath(S.L).forEach(d => doMove(d)); S.ev.length = 0; goSnap(); doHint(); }
  if (at === 'sheet') {
    goLevel(lv != null ? lv : 9); G.board.t = 9;
    setTimeout(() => {
      const r = solve(S.L); r.path.slice(0, Math.floor(r.path.length * 0.6)).forEach(d => doMove(d)); S.ev.length = 0; goSnap();
      G.hint = solve(S.L, { elf: S.elf, boxes: S.boxes }).path[0];
      G.marks.push({ x0: 1, y0: 1, x1: 4, y1: 1, t: 1, two: true });
    }, 300);
  }
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms (worst ${p.worstMs}) cpu ${p.cpuMs} | ${p.drawCalls} dc ${p.quads} q ${p.particles} p | ${p.res} x${p.dps}`; }, 500);
  }
};
// the fewest moves from the start to a position that can't be won (breadth-first)
function stuckPath(L) {
  const s0 = { elf: L.elf, boxes: L.boxes.slice(), path: [] }, seen = new Set([stateKey(s0.elf, s0.boxes)]); let q = [s0];
  while (q.length) {
    const nq = [];
    for (const st of q) for (let d = 0; d < 4; d++) {
      const r = step(L, st, d); if (!r) continue; const k = stateKey(r.elf, r.boxes); if (seen.has(k)) continue; seen.add(k);
      const ns = { elf: r.elf, boxes: r.boxes, path: st.path.concat(d) };
      if (!isWon(L, r.boxes) && solve(L, ns) === null) return ns.path;
      nq.push(ns);
    }
    q = nq;
  }
  return [];
}
// put the visible pieces where the state says (after dev moves that skipped the animation)
function goSnap() {
  G.vis.elf.x = S.elf % S.L.w; G.vis.elf.y = (S.elf / S.L.w) | 0;
  S.boxes.forEach((b, j) => { G.vis.gifts[j].x = b % S.L.w; G.vis.gifts[j].y = (b / S.L.w) | 0; });
}
let mashRnd = mulberry32(7);
function devBot(dt) {
  const b = G.bot; b.acc += dt;
  const rate = b.k === 'masher' ? 8 : b.k === 'fast' ? 30 : 4;
  if (b.acc < 1 / rate) return; b.acc = 0;
  if (G.mode === 'done') { if (!b.once && !G.q.some(e => e.win)) primary(); return; }
  if (G.mode !== 'play' || G.anim) return;
  if (b.k === 'masher') { tryMove(Math.floor(mashRnd() * 4)); return; }
  const r = solve(S.L, { elf: S.elf, boxes: S.boxes }); if (r && r.path.length) tryMove(r.path[0]);
}
