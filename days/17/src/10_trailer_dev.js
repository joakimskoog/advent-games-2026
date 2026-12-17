// Dev only: the trailer (dev.html?trailer=1). The game plays a scripted reel of 9.8 s in real time, with its own sound,
// and films itself: tab capture for the picture, the game's audio graph for the sound, MediaRecorder for the file
// (tools/trailer.mjs drives it; no ffmpeg). Everything on screen is the real game: the solver's own moves, sent the way a
// player's arrow keys would be, with the HUD and buttons hidden and the rink filling the frame. The music box plays
// "We Wish You a Merry Christmas" under it all.
//   0.0  Three Wise Gifts, the last five moves: a slide, then three pushes in a row, three presents onto three stars, "DELIVERED!"
//   2.8  Christmas Eve, the last five moves: long slides across the big rink, the last push home; the presents lift off
//        and shoot up into the sky as stars
//   6.6  the finale: the rink fades, the view tilts up, the stars fall into the Christmas tree; "Day 17 / Good Slidings"
// &dry=1 plays it without recording (tools/trailer.mjs --stills screenshots it).
const TR = { text: null, veil: null, black: null, out: false, moves: [], gap: 0 };
const TR_LEN = 9.8, TR_FADE_IN = 0.3, TR_FADE_OUT = 0.5, TR_TITLE = 7.0;
const trNow = () => performance.now() / 1000;
// a shot: level i with all but its last n moves already made; those n are played at a brisk player's pace
function trShot(i, n) {
  goLevel(i); G.board.t = 9; G.marks = [];
  const path = solve(S.L).path, pre = path.slice(0, path.length - n);
  pre.forEach(d => doMove(d)); S.ev.length = 0; goSnap(); S.moves = pre.length; HUD.cache = {};
  G.vis.elf.dir = pre.length ? pre[pre.length - 1] : 2;
  TR.moves = path.slice(path.length - n); TR.gap = 0.12;
}
// the next scripted move, as soon as the last slide has settled (and a breath after it)
function trMoves(dt) {
  if (!TR.moves.length || G.mode !== 'play') return;
  if (G.anim) { TR.gap = 0.07; return; }
  if ((TR.gap -= dt) > 0) return;
  tryMove(TR.moves.shift());
}
const TR_REEL = [
  [0, () => trShot(9, 5)],
  [2.8, () => trShot(11, 5)],
  [6.6, () => beginFinale()],
];
function trTitle() {
  TR.text.innerHTML = `<p style="margin:0 0 1.4vmin;font-weight:800;font-size:min(4vmin,4.6vw);letter-spacing:.42em;padding-left:.42em;color:#ffcc4d;text-shadow:0 2px 0 #140c24">DAY 17</p>`
    + `<h1 style="margin:0;font-weight:900;font-size:min(13vmin,14vw);line-height:.95;color:#fff2d6;text-wrap:balance;text-shadow:0 .05em 0 #2a6ea8,0 .1em 0 #140c24,0 0 34px rgba(140,210,255,.45)">Good Slidings</h1>`;
  TR.text.style.transition = 'opacity .6s, transform 1.6s cubic-bezier(.2,.7,.2,1)'; TR.text.style.opacity = 1; TR.text.style.transform = 'none';
  TR.veil.style.transition = 'opacity .8s'; TR.veil.style.opacity = 1;
}
// plays the reel; resolves when it ends. window.trailerCuts logs when each beat happened (s)
function trPlay() {
  return new Promise(done => {
    const t0 = trNow(), queue = TR_REEL.slice(), cuts = window.trailerCuts = [];
    let titled = false, last = t0;
    const cut = () => { const [, f] = queue.shift(); f(); cuts.push([S.lvl + 1, G.mode, +(trNow() - t0).toFixed(2)]); };
    cut();
    TR.black.style.transition = `opacity ${TR_FADE_IN}s`; TR.black.style.opacity = 0;
    const tick = () => {
      const now = trNow(), s = now - t0, dt = Math.min(0.1, now - last); last = now;
      while (queue.length && queue[0][0] <= s) cut();
      trMoves(dt);
      if (!titled && s >= TR_TITLE) { titled = true; trTitle(); cuts.push(['title', +s.toFixed(2)]); }
      if (s >= TR_LEN - TR_FADE_OUT && !TR.out) {
        TR.out = true; TR.black.style.transition = `opacity ${TR_FADE_OUT}s`; TR.black.style.opacity = 1;
        if (AU.ctx) { const c = AU.ctx.currentTime, g = AU.master.gain; g.cancelScheduledValues(c); g.setValueAtTime(g.value, c); g.linearRampToValueAtTime(0, c + TR_FADE_OUT); }
      }
      if (s >= TR_LEN) { cuts.push(['end', +s.toFixed(2)]); return done(); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
function setupTrailer() {
  // the rink fills the frame (no HUD or buttons to leave room for); the finale's tree sits under the title
  const css0 = cssLayout, layout0 = layout;
  cssLayout = (cw, ch, ins, portrait) => {
    const c = css0(cw, ch, ins, portrait), m = Math.round(Math.min(c.W, c.H) * 0.05);
    c.area = { x: c.l + m, y: c.t + m, w: c.W - 2 * m, h: c.H - 2 * m }; c.tipR = 0; return c;
  };
  layout = () => {
    layout0();
    const c = LAY.css, g = v => v / R.px, top = c.t + c.H * (c.W > c.H ? 0.36 : 0.3), h = c.t + c.H * 0.96 - top;
    const th = Math.min(g(h), g(c.W * 0.9) / 0.8);
    LAY.tree = { cx: Math.round(g(c.l + c.W / 2)), top: Math.round(g(top + h / 2) - th / 2), h: th };
    LAY.finMoon = [Math.round(R.Vw - 24), Math.round(g(c.t + c.H * 0.45))];      // (beside the tree, clear of the title)
  };
  // a little quicker than the game: snappier slides, and the tree's stars falling faster
  SPEED.elf = 15; SPEED.gift = 16; FIN.start = 0.3; FIN.step = 0.05; FIN.fall = 0.45;
  P.best = LEVELS.map((l, i) => i < LEVELS.length - 1 ? l.par : null); P.stars = LEVELS.map(() => 3); P.fin = true; saveProgress = () => {};
  IN.touch = false; document.body.classList.remove('touch'); document.body.style.cursor = 'none';
  const layer = (css, z) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;pointer-events:none;z-index:${z};` + css; document.body.append(e); return e; };
  // a soft dark sky behind the title, so it reads at a glance
  TR.veil = layer('left:0;right:0;top:0;height:42%;opacity:0;background:linear-gradient(rgba(8,8,26,.6),rgba(8,8,26,.25) 60%,rgba(8,8,26,0))', 60);
  TR.text = layer('left:0;right:0;top:7%;display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 4vw;opacity:0;transform:translateY(-2vmin) scale(.92);font-family:"Trebuchet MS","Segoe UI",sans-serif', 61);
  TR.black = layer('inset:0;background:#000;opacity:1', 62);
  const style = document.createElement('style'); style.textContent = '#hud,#bar,#tip,#res,#lv,#card,#perf{display:none!important}'; document.head.append(style);
  const begin = () => {
    AU.musicOn = true; startGame();
    if (AU.music) AU.music.t0 = AU.ctx.currentTime + 0.05;      // the carol from the first frame
    layout();
    return trPlay();
  };
  if (PARAMS.get('dry') === '1') { window.trailerReady = true; begin().then(() => { window.trailerDone = { dry: true, cuts: window.trailerCuts }; }); return; }
  const btn = document.createElement('button');
  btn.textContent = 'Record trailer';
  btn.style.cssText = 'position:fixed;z-index:63;left:50%;top:50%;transform:translate(-50%,-50%);font:800 28px "Trebuchet MS",sans-serif;color:#140c24;background:#ffcc4d;border:0;border-radius:999px;padding:.5em 1.4em;cursor:pointer';
  document.body.append(btn);
  btn.onclick = async e => {
    e.stopPropagation(); btn.remove(); audioUnlock();
    const cap = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: innerWidth * devicePixelRatio }, height: { ideal: innerHeight * devicePixelRatio }, cursor: 'never' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
    // the recording gets the mix a little louder than the speakers, through a limiter so nothing clips
    const c = AU.ctx, tap = c.createMediaStreamDestination(), lift = c.createGain(), lim = c.createDynamicsCompressor();
    lift.gain.value = 1.5; lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
    AU.master.connect(lift); lift.connect(lim); lim.connect(tap);
    const stream = new MediaStream([...cap.getVideoTracks(), ...tap.stream.getAudioTracks()]);
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6, audioBitsPerSecond: 192e3 }), chunks = [];
    rec.ondataavailable = ev => ev.data.size && chunks.push(ev.data);
    const t0 = trNow();
    rec.onstop = () => {
      const settings = cap.getVideoTracks()[0].getSettings(); cap.getTracks().forEach(t => t.stop());
      const name = `good-slidings_trailer_${innerWidth > innerHeight ? '16x9' : innerWidth < innerHeight ? 'vertical' : 'square'}_${settings.width}x${settings.height}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type })); a.download = name; a.click();
      window.trailerDone = { name, type, settings, secs: +(trNow() - t0).toFixed(2), cuts: window.trailerCuts };
    };
    const frames = n => new Promise(r => { const f = () => --n ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); });
    await frames(20);
    rec.start(); await frames(6);
    await begin();
    await frames(3); rec.stop();
  };
}
