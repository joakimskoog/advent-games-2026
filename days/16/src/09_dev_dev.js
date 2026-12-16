// Dev links (dev.html only; the release build drops this file):
//   ?skip=1   skip the start card        ?bot=1   a player who rings every bell on time (?bot=ok: ordinary timing,
//   ?bot=sloppy: sloppy timing, ?bot=masher: mashes 8 presses a second)       ?hud=1  perf overlay
//   ?at=verse | last | end   start the song at the verse, the last chorus, or the last bars (the take-off soon)
//   ?at=fail   a run that stumbles into the snowdrift      ?at=results   a perfect run's results card
//   ?at=sheet  the whole scene with the team flying, both lanes lit and bells on the tracks (the locked art reference)
//   ?side=land|port   force a layout      ?offset=ms   calibration (added to every press)
window.devHook = () => {
  window.dev = { G, S, LAY, R, SPR, SONG, PARTS, press, pressLane, startGame, startRun, showResults, songNow, beginTakeoff };
  if (PARAMS.has('offset')) TUNE.offset = +PARAMS.get('offset') / 1000;
  const at = PARAMS.get('at');
  if (PARAMS.has('skip') || at || PARAMS.has('bot')) startGame();
  const bot = PARAMS.get('bot');
  const botOf = k => ({ k, list: k === 'masher' ? playerPresses('masher', 7, { rate: 8 }) : k === 'ok' ? playerPresses('human', 7, { sigma: 0.05, laneErr: 0.02, extra: 0.02 }) : k === 'sloppy' ? playerPresses('human', 7, { sigma: 0.085, laneErr: 0.05, extra: 0.05 }) : playerPresses('perfect'), i: 0 });
  if (bot) G.bot = botOf(bot === '1' ? 'perfect' : bot);
  if (at) {
    const from = { verse: SECTIONS[1].at - 2, last: SECTIONS[2].at - 2, end: SONG_END - 12 }[at];
    if (from != null) { startRun(from); G.bot = botOf(bot && bot !== '1' ? bot : 'perfect'); }
    else if (at === 'fail') { G.bot = botOf('masher'); }
    else if (at === 'results') { startRun(SONG_END - 2); G.bot = botOf('perfect'); }
    else if (at === 'sheet') {
      startRun(SECTIONS[2].at + 4); G.bot = null; S.harmony = 1;
      setTimeout(() => { G.team.alt = 26; G.team.fly = false; for (const L of G.lanes) { L.hold = 1; L.hit = 0.7; } G.team.pairs[0].ring = 1; G.aur = 1; G.clock.audio = false; G.clock.p0 = performance.now(); G.clock.from = beatT(SECTIONS[2].at + 6); G.fast = 0.0001; }, 400);
    }
  }
  if (PARAMS.has('hud')) {
    $('perf').classList.add('on');
    setInterval(() => { const p = stats().perf; $('perf').textContent = `${p.fps} fps ${p.frameMs} ms (worst ${p.worstMs}) cpu ${p.cpuMs} | ${p.drawCalls} dc ${p.quads} q ${p.particles} p | ${p.res} x${p.dps} | ${stats().clock}`; }, 500);
  }
};
// the dev bot: plays its list of presses on the song clock, through pressLane like a real press
function devBot(now) {
  const b = G.bot;
  if (G.mode === 'results') return;
  while (b.i < b.list.length && b.list[b.i].t <= now) {
    const p = b.list[b.i++]; if (now - p.t > 0.05) continue;
    G.lanes[p.lane].hold++; pressLane(p.lane, p.t);
    const k = p.lane; setTimeout(() => { G.lanes[k].hold = Math.max(0, G.lanes[k].hold - 1); }, 90);
  }
}
