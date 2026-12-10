// Dev only: the trailer (dev.html?trailer=1). The game plays a scripted reel of about 9 s in real time, with its own
// sound, and films itself: tab capture for the picture, the game's audio graph for the sound, MediaRecorder for the
// file (tools/trailer.mjs drives it; no ffmpeg). Everything on screen is the real game: the script only picks which
// cards to flip and when, and puts the title over the board once it is cleared.
//   0.0  a board with five pairs found, their ornaments already on the tree (fade in from black)
//   0.35 three quick pairs: gingerbread, stocking, present; each flies to the tree with its line of Jingle Bells,
//        the streak pops "2 IN A ROW!", "3 IN A ROW!"
//   ~2.7 the last pair starts the payoff, and the cleared board becomes the title card: "Day 10 / Jingle Match"
//        while the strands switch on beside it on the beat
//   ~7.3 the star bursts alight; a moment on the lit tree, then fade to black (picture and sound)
// &dry=1 plays the reel without recording (tools/trailer.mjs --stills screenshots it).
const TR = { veil: null, text: null, black: null, out: false };
const TR_FADE_IN = 0.3, TR_FADE_OUT = 0.5, TR_HOLD = 1.0, TR_TITLE_AFTER = 0.8, TR_MAX = 12;
// [seconds, icon, which of its two cards]
const TR_FLIPS = [[0.35, 'ginger', 0], [0.6, 'ginger', 1], [1.0, 'stocking', 0], [1.25, 'stocking', 1], [1.65, 'gift', 0], [1.9, 'gift', 1]];
const trNow = () => performance.now() / 1000;
function trBoard() {
  deal(1010); G.round = 1;
  for (const v of V) Object.assign(v, { deal: 1, gather: 0, f: 0, pop: 0, popD: 0, hopT: -1, hop: 0 });
  G.seq = null; G.busy = false;
  matchUpTo(5); B.moves = 7; B.bestStreak = 1;
  MOTES.length = 0; POPS.length = 0; PARTS.length = 0;
}
// the title sits on the cleared board like the results card does, so the tree lighting up beside it stays in view
function trTitle() {
  const [x, y] = toCss(LAY.bx, LAY.by), w = BOARD.W * R.px, h = BOARD.H * R.px, m = w * 0.05;
  Object.assign(TR.text.style, { left: x + m + 'px', top: y + m + 'px', width: w - 2 * m + 'px', height: h - 2 * m + 'px' });
  const f = Math.min(w * 0.235, h * 0.2);
  TR.text.innerHTML = `<p class="day" style="margin:0 0 ${f * 0.22}px;font-size:${f * 0.27}px;letter-spacing:.4em;padding-left:.4em">Day 10</p>`
    + `<h1 style="margin:0;font-weight:900;font-size:${f}px;line-height:.98;color:#fff4dc;letter-spacing:.01em;text-shadow:0 ${f * 0.045}px 0 #8e1c2b,0 ${f * 0.09}px 0 #1a1030,0 0 ${f * 0.4}px rgba(255,204,77,.45)">Jingle<br>Match</h1>`;
  TR.text.style.transition = 'opacity .55s, transform 1.6s cubic-bezier(.2,.7,.2,1)'; TR.text.style.opacity = 1; TR.text.style.transform = 'scale(1)';
  sfx('sparkle', 0);
}
// plays the reel; resolves when it ends. window.trailerCuts logs when each beat of it happened (s)
function trPlay() {
  return new Promise(done => {
    const t0 = trNow(), cuts = window.trailerCuts = [['board', 0]];
    let k = 0, winT = 0, titled = false, starT = 0, end = TR_MAX;
    TR.black.style.transition = `opacity ${TR_FADE_IN}s`; TR.black.style.opacity = 0;
    const tick = () => {
      const s = trNow() - t0;
      while (k < TR_FLIPS.length && s >= TR_FLIPS[k][0]) {
        const [, icon, n] = TR_FLIPS[k++], c = B.cards.filter(q => q.icon === icon)[n];
        tryFlip(c.i); if (n) cuts.push([icon, +s.toFixed(2)]);
      }
      if (!winT && G.pay) { winT = s; cuts.push(['win', +s.toFixed(2)]); }
      if (winT && !titled && s >= winT + TR_TITLE_AFTER) { titled = true; trTitle(); cuts.push(['title', +s.toFixed(2)]); }
      if (!starT && G.pay && G.pay.star) { starT = s; end = s + TR_HOLD + TR_FADE_OUT; cuts.push(['star', +s.toFixed(2)]); }
      if (s >= end - TR_FADE_OUT && !TR.out) {
        TR.out = true; TR.black.style.transition = `opacity ${TR_FADE_OUT}s`; TR.black.style.opacity = 1;
        if (AU.ctx) { const c = AU.ctx.currentTime; AU.master.gain.setValueAtTime(AU.master.gain.value, c); AU.master.gain.linearRampToValueAtTime(0, c + TR_FADE_OUT); }
      }
      if (s >= end) { cuts.push(['end', +s.toFixed(2)]); return done(); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
function setupTrailer() {
  IN.touch = false; G.kbd = false; G.hover = -1;
  startGame(); trBoard();
  showResults = () => {};   // the reel ends on the lit tree, before the results card
  for (const id of ['hud', 'card', 'res', 'perf']) $(id).style.display = 'none';
  document.body.style.cursor = 'none'; $('gl').style.cursor = 'none';
  const layer = (css, z) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;pointer-events:none;z-index:${z};` + css; document.body.append(e); return e; };
  TR.text = layer('box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0;transform:scale(.92);'
    + 'background:rgba(30,12,24,.86);border-radius:3vmin;box-shadow:0 0 0 .5vmin #1a1030,0 0 0 1vmin rgba(255,204,77,.55),0 1.5vmin 6vmin rgba(0,0,0,.5);backdrop-filter:blur(4px)', 21);
  TR.black = layer('inset:0;background:#000;opacity:1', 22);
  if (PARAMS.get('dry') === '1') { audioUnlock(); window.trailerReady = true; trPlay().then(() => { window.trailerDone = { dry: true }; }); return; }
  const btn = document.createElement('button');
  btn.textContent = 'Record trailer';
  btn.style.cssText = 'position:fixed;z-index:23;left:50%;top:50%;transform:translate(-50%,-50%);font:800 28px "Trebuchet MS",sans-serif;color:#1a1030;background:#ffcc4d;border:0;border-radius:999px;padding:.5em 1.4em;cursor:pointer';
  document.body.append(btn);
  btn.onclick = async () => {
    btn.remove(); audioUnlock();
    const cap = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: innerWidth * devicePixelRatio }, height: { ideal: innerHeight * devicePixelRatio }, cursor: 'never' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
    // the recording gets the mix a little louder than the speakers, through a limiter so nothing clips
    const c = AU.ctx, tap = c.createMediaStreamDestination(), lift = c.createGain(), lim = c.createDynamicsCompressor();
    lift.gain.value = 1.5; lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
    AU.master.connect(lift); lift.connect(lim); lim.connect(tap);
    const stream = new MediaStream([...cap.getVideoTracks(), ...tap.stream.getAudioTracks()]);
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6, audioBitsPerSecond: 192e3 }), chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const t0 = trNow();
    rec.onstop = () => {
      const settings = cap.getVideoTracks()[0].getSettings(); cap.getTracks().forEach(t => t.stop());
      const name = `jingle-match_trailer_${innerWidth > innerHeight ? '16x9' : innerWidth < innerHeight ? 'vertical' : 'square'}_${settings.width}x${settings.height}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type })); a.download = name; a.click();
      window.trailerDone = { name, type, settings, secs: +(trNow() - t0).toFixed(2), cuts: window.trailerCuts };
    };
    const frames = n => new Promise(r => { const f = () => --n ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); });
    await frames(20);
    rec.start(); await frames(6);
    await trPlay();
    await frames(3); rec.stop();
  };
}
